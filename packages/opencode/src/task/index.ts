import { BusEvent } from "@/bus/bus-event"
import { Bus } from "@/bus"
import z from "zod"
import { Identifier } from "../id/id"
import { Log } from "../util/log"
import { Instance } from "../project/instance"
import path from "path"
import fs from "fs"
import { Pty } from "../pty"

export namespace Task {
  const log = Log.create({ service: "task" })

  export const Config = z.object({
    id: z.string(),
    name: z.string(),
    command: z.string(),
    type: z.enum(["npm", "custom"]),
    group: z.string().optional(),
  })

  export type Config = z.infer<typeof Config>

  export const Run = z.object({
    id: Identifier.schema("task"),
    configId: z.string(),
    name: z.string(),
    command: z.string(),
    status: z.enum(["running", "exited"]),
    exitCode: z.number().optional(),
    ptyId: z.string().optional(),
    output: z.string(),
    startedAt: z.number(),
    finishedAt: z.number().optional(),
  })

  export type Run = z.infer<typeof Run>

  export const Event = {
    Started: BusEvent.define("task.started", z.object({ run: Run })),
    Output: BusEvent.define("task.output", z.object({ id: Identifier.schema("task"), data: z.string() })),
    Exited: BusEvent.define("task.exited", z.object({ id: Identifier.schema("task"), exitCode: z.number() })),
  }

  interface ActiveRun {
    run: Run
    ptyId: string
    output: string[]
  }

  const runs = Instance.state(
    () => new Map<string, ActiveRun>(),
    async (activeRuns) => {
      for (const run of activeRuns.values()) {
        if (run.ptyId) {
          await Pty.remove(run.ptyId)
        }
      }
      activeRuns.clear()
    },
  )

  export function listRuns() {
    return Array.from(runs().values()).map((r) => r.run)
  }

  export function getRun(id: string) {
    return runs().get(id)?.run
  }

  export function getRunOutput(id: string) {
    return runs().get(id)?.output.join("") ?? ""
  }

  async function detectPackageManager(): Promise<"npm" | "yarn" | "pnpm" | "bun" | null> {
    const dir = Instance.directory
    if (fs.existsSync(path.join(dir, "bun.lockb"))) return "bun"
    if (fs.existsSync(path.join(dir, "pnpm-lock.yaml"))) return "pnpm"
    if (fs.existsSync(path.join(dir, "yarn.lock"))) return "yarn"
    if (fs.existsSync(path.join(dir, "package-lock.json"))) return "npm"
    return null
  }

  export async function listConfigs(): Promise<Config[]> {
    const configs: Config[] = []
    const dir = Instance.directory
    const pkgPath = path.join(dir, "package.json")

    if (fs.existsSync(pkgPath)) {
      try {
        const pkgContent = fs.readFileSync(pkgPath, "utf-8")
        const pkg = JSON.parse(pkgContent)
        const scripts = pkg.scripts ?? {}
        const pm = await detectPackageManager()

        for (const [name, command] of Object.entries(scripts) as [string, string][]) {
          let cmd: string
          if (pm === "bun") {
            cmd = `bun run ${name}`
          } else if (pm === "pnpm") {
            cmd = `pnpm run ${name}`
          } else if (pm === "yarn") {
            cmd = `yarn ${name}`
          } else {
            cmd = `npm run ${name}`
          }

          configs.push({
            id: `npm:${name}`,
            name,
            command: cmd,
            type: "npm",
            group: "package.json scripts",
          })
        }
      } catch (err) {
        log.error("failed to parse package.json", { error: err })
      }
    }

    return configs.sort((a, b) => {
      if (a.group !== b.group) return (a.group ?? "").localeCompare(b.group ?? "")
      return a.name.localeCompare(b.name)
    })
  }

  export async function run(configId: string): Promise<Run> {
    const configs = await listConfigs()
    const config = configs.find((c) => c.id === configId)
    if (!config) {
      throw new Error(`Task config not found: ${configId}`)
    }

    const id = Identifier.create("task", false)
    const pty = await Pty.create({
      command: config.command,
      title: `Task: ${config.name}`,
    })

    const run: Run = {
      id,
      configId: config.id,
      name: config.name,
      command: config.command,
      status: "running",
      ptyId: pty.id,
      output: "",
      startedAt: Date.now(),
    }

    const activeRun: ActiveRun = {
      run,
      ptyId: pty.id,
      output: [],
    }

    runs().set(id, activeRun)
    Bus.publish(Event.Started, { run })

    const unsub = Bus.subscribe(Pty.Event.Exited, async (event) => {
      if (event.properties.id !== pty.id) return
      unsub()

      activeRun.run.status = "exited"
      activeRun.run.exitCode = event.properties.exitCode
      activeRun.run.finishedAt = Date.now()
      activeRun.run.output = activeRun.output.join("")

      Bus.publish(Event.Exited, {
        id: run.id,
        exitCode: event.properties.exitCode,
      })
    })

    return run
  }

  export async function stop(id: string): Promise<boolean> {
    const activeRun = runs().get(id)
    if (!activeRun) return false
    if (activeRun.run.status !== "running") return false
    if (!activeRun.ptyId) return false

    await Pty.remove(activeRun.ptyId)
    return true
  }

  export async function clear(id: string): Promise<boolean> {
    const activeRun = runs().get(id)
    if (!activeRun) return false
    if (activeRun.run.status === "running") {
      if (activeRun.ptyId) {
        await Pty.remove(activeRun.ptyId)
      }
    }
    runs().delete(id)
    return true
  }
}
