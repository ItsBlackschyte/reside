import { $ } from "bun"
import { z } from "zod"
import { Log } from "@/util/log"
import { Instance } from "@/project/instance"
import { Bus } from "@/bus"
import { BusEvent } from "@/bus/bus-event"

const log = Log.create({ service: "git" })

export namespace Git {
  export const StatusFile = z.object({
    path: z.string(),
    status: z.enum(["added", "modified", "deleted", "untracked", "staged", "unstaged"]),
    staged: z.boolean(),
    additions: z.number().optional(),
    deletions: z.number().optional(),
  })

  export type StatusFile = z.infer<typeof StatusFile>

  export const Branch = z.object({
    name: z.string(),
    current: z.boolean(),
    remote: z.string().optional(),
    upstream: z.string().optional(),
  })

  export type Branch = z.infer<typeof Branch>

  export const LogEntry = z.object({
    hash: z.string(),
    shortHash: z.string(),
    message: z.string(),
    author: z.string(),
    date: z.string(),
  })

  export type LogEntry = z.infer<typeof LogEntry>

  export const Event = {
    StatusChanged: BusEvent.define("git.status.changed", z.object({})),
  }

  export async function status(): Promise<StatusFile[]> {
    if (Instance.project.vcs !== "git") return []

    const result: StatusFile[] = []
    const dir = Instance.directory

    const stagedOutput = await $`git diff --name-status --cached`
      .cwd(dir)
      .quiet()
      .nothrow()
      .text()

    if (stagedOutput.trim()) {
      for (const line of stagedOutput.trim().split("\n")) {
        const [status, filepath] = line.split("\t")
        if (!filepath) continue
        result.push({
          path: filepath,
          status: status === "A" ? "added" : status === "D" ? "deleted" : "modified",
          staged: true,
        })
      }
    }

    const unstagedOutput = await $`git diff --name-status`
      .cwd(dir)
      .quiet()
      .nothrow()
      .text()

    if (unstagedOutput.trim()) {
      for (const line of unstagedOutput.trim().split("\n")) {
        const [status, filepath] = line.split("\t")
        if (!filepath) continue
        const existing = result.find((f) => f.path === filepath)
        if (existing) {
          existing.status = "modified"
        } else {
          result.push({
            path: filepath,
            status: status === "D" ? "deleted" : "modified",
            staged: false,
          })
        }
      }
    }

    const untrackedOutput = await $`git ls-files --others --exclude-standard`
      .cwd(dir)
      .quiet()
      .nothrow()
      .text()

    if (untrackedOutput.trim()) {
      for (const filepath of untrackedOutput.trim().split("\n")) {
        if (!filepath) continue
        result.push({
          path: filepath,
          status: "untracked",
          staged: false,
        })
      }
    }

    const numstatOutput = await $`git diff --numstat HEAD`
      .cwd(dir)
      .quiet()
      .nothrow()
      .text()

    if (numstatOutput.trim()) {
      for (const line of numstatOutput.trim().split("\n")) {
        const [added, deleted, filepath] = line.split("\t")
        const existing = result.find((f) => f.path === filepath)
        if (existing) {
          existing.additions = added === "-" ? 0 : parseInt(added, 10)
          existing.deletions = deleted === "-" ? 0 : parseInt(deleted, 10)
        }
      }
    }

    return result
  }

  export async function branches(): Promise<Branch[]> {
    if (Instance.project.vcs !== "git") return []

    const dir = Instance.directory
    const result: Branch[] = []

    const output = await $`git branch -a --format=%(refname:short)%00%(HEAD)%00%(upstream:short)`
      .cwd(dir)
      .quiet()
      .nothrow()
      .text()

    if (output.trim()) {
      for (const line of output.trim().split("\n")) {
        const [name, head, upstream] = line.split("\x00")
        if (!name) continue

        const isRemote = name.startsWith("origin/") || name.includes("/")
        result.push({
          name: name.replace(/^origin\//, ""),
          current: head === "*",
          remote: isRemote ? "origin" : undefined,
          upstream: upstream || undefined,
        })
      }
    }

    return result
  }

  export async function log(limit = 50): Promise<LogEntry[]> {
    if (Instance.project.vcs !== "git") return []

    const dir = Instance.directory
    const result: LogEntry[] = []

    const output = await $`git log --oneline --format=%H%x00%h%x00%s%x00%an%x00%ci -n ${limit}`
      .cwd(dir)
      .quiet()
      .nothrow()
      .text()

    if (output.trim()) {
      for (const line of output.trim().split("\n")) {
        const [hash, shortHash, message, author, date] = line.split("\x00")
        if (!hash) continue
        result.push({
          hash,
          shortHash,
          message,
          author,
          date,
        })
      }
    }

    return result
  }

  export async function stage(path: string): Promise<void> {
    if (Instance.project.vcs !== "git") return

    await $`git add ${path}`
      .cwd(Instance.directory)
      .quiet()
      .nothrow()

    Bus.publish(Event.StatusChanged, {})
  }

  export async function unstage(path: string): Promise<void> {
    if (Instance.project.vcs !== "git") return

    await $`git reset HEAD -- ${path}`
      .cwd(Instance.directory)
      .quiet()
      .nothrow()

    Bus.publish(Event.StatusChanged, {})
  }

  export async function commit(message: string): Promise<string | undefined> {
    if (Instance.project.vcs !== "git") return undefined

    const result = await $`git commit -m ${message}`
      .cwd(Instance.directory)
      .quiet()
      .nothrow()
      .text()

    Bus.publish(Event.StatusChanged, {})

    const match = result.match(/\[.* ([a-f0-9]+)\]/)
    return match?.[1]
  }

  export async function checkout(branch: string): Promise<void> {
    if (Instance.project.vcs !== "git") return

    await $`git checkout ${branch}`
      .cwd(Instance.directory)
      .quiet()
      .nothrow()

    Bus.publish(Event.StatusChanged, {})
  }

  export async function createBranch(name: string, from?: string): Promise<void> {
    if (Instance.project.vcs !== "git") return

    const base = from ? from : ""
    await $`git checkout -b ${name} ${base}`
      .cwd(Instance.directory)
      .quiet()
      .nothrow()

    Bus.publish(Event.StatusChanged, {})
  }

  export async function push(branch?: string, upstream?: string): Promise<void> {
    if (Instance.project.vcs !== "git") return

    const branchName = branch || (await currentBranch())
    if (!branchName) return

    if (upstream) {
      await $`git push -u ${upstream} ${branchName}`
        .cwd(Instance.directory)
        .quiet()
        .nothrow()
    } else {
      await $`git push`
        .cwd(Instance.directory)
        .quiet()
        .nothrow()
    }
  }

  export async function pull(): Promise<void> {
    if (Instance.project.vcs !== "git") return

    await $`git pull`
      .cwd(Instance.directory)
      .quiet()
      .nothrow()

    Bus.publish(Event.StatusChanged, {})
  }

  export async function discard(path: string): Promise<void> {
    if (Instance.project.vcs !== "git") return

    await $`git checkout -- ${path}`
      .cwd(Instance.directory)
      .quiet()
      .nothrow()

    Bus.publish(Event.StatusChanged, {})
  }

  export async function currentBranch(): Promise<string | undefined> {
    if (Instance.project.vcs !== "git") return undefined

    return await $`git rev-parse --abbrev-ref HEAD`
      .cwd(Instance.worktree)
      .quiet()
      .nothrow()
      .text()
      .then((x) => x.trim())
      .catch(() => undefined)
  }
}
