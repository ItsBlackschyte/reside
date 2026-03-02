import { $ } from "bun"
import { z } from "zod"
import { Log } from "@/util/log"
import { Instance } from "@/project/instance"
import { Bus } from "@/bus"
import { BusEvent } from "@/bus/bus-event"
import path from "path"
import { spawn, ChildProcess } from "child_process"

const log = Log.create({ service: "debug" })

export namespace Debug {
  export const Breakpoint = z.object({
    id: z.string(),
    file: z.string(),
    line: z.number(),
    column: z.number().optional(),
    condition: z.string().optional(),
    hitCondition: z.string().optional(),
    verified: z.boolean().default(false),
    message: z.string().optional(),
  })

  export type Breakpoint = z.infer<typeof Breakpoint>

  export const StackFrame = z.object({
    id: z.number(),
    name: z.string(),
    source: z.object({
      path: z.string(),
      name: z.string(),
    }).optional(),
    line: z.number(),
    column: z.number(),
  })

  export type StackFrame = z.infer<typeof StackFrame>

  export const Variable = z.object({
    name: z.string(),
    value: z.string(),
    type: z.string().optional(),
    variablesReference: z.number().optional(),
  })

  export type Variable = z.infer<typeof Variable>

  export const Configuration = z.object({
    type: z.string(),
    name: z.string(),
    request: z.enum(["launch", "attach"]),
    program: z.string().optional(),
    args: z.array(z.string()).optional(),
    cwd: z.string().optional(),
    env: z.record(z.string(), z.string()).optional(),
    stopOnEntry: z.boolean().optional(),
    console: z.enum(["internalConsole", "integratedTerminal", "externalTerminal"]).optional(),
    preLaunchTask: z.string().optional(),
    postDebugTask: z.string().optional(),
  })

  export type Configuration = z.infer<typeof Configuration>

  export const Event = {
    BreakpointChanged: BusEvent.define("debug.breakpoint.changed", z.object({
      breakpoint: Breakpoint,
    })),
    Stopped: BusEvent.define("debug.stopped", z.object({
      reason: z.string(),
      threadId: z.number().optional(),
    })),
    Continued: BusEvent.define("debug.continued", z.object({})),
    Terminated: BusEvent.define("debug.terminated", z.object({})),
    Output: BusEvent.define("debug.output", z.object({
      category: z.enum(["console", "stdout", "stderr", "telemetry"]),
      output: z.string(),
    })),
  }

  const breakpoints = new Map<string, Breakpoint>()
  let breakpointIdCounter = 0
  let activeSession: DebugSession | null = null

  class DebugSession {
    private process: ChildProcess | null = null
    private seq = 1
    private pendingRequests = new Map<number, { resolve: Function; reject: Function }>()
    private buffer = ""

    constructor(
      public readonly config: Configuration,
      public readonly adapterPath: string,
    ) {}

    async start(): Promise<void> {
      const cwd = this.config.cwd ?? Instance.directory
      
      this.process = spawn(this.adapterPath, [], {
        cwd,
        env: { ...process.env, ...this.config.env } as NodeJS.ProcessEnv,
        stdio: ["pipe", "pipe", "pipe"],
      })

      if (!this.process) return

      this.process.stdout?.on("data", (data: any) => {
        this.buffer += data.toString()
        this.processBuffer()
      })

      this.process.stderr?.on("data", (data: any) => {
        log.error("adapter stderr", { data: data.toString() })
      })

      this.process.on("close", (code) => {
        log.info("adapter closed", { code })
        Bus.publish(Event.Terminated, {})
        activeSession = null
      })

      await this.sendRequest("initialize", {
        clientID: "riside",
        clientName: "RISIDE",
        adapterID: this.config.type,
        linesStartAt1: true,
        columnsStartAt1: true,
        pathFormat: "path",
        supportsVariableType: true,
        supportsVariablePaging: true,
        supportsRunInTerminalRequest: true,
        supportsMemoryReferences: true,
      })

      if (this.config.request === "launch") {
        await this.sendRequest("launch", this.config)
      } else {
        await this.sendRequest("attach", this.config)
      }
    }

    async stop(): Promise<void> {
      if (this.process) {
        await this.sendRequest("disconnect", { restart: false })
        this.process.kill()
        this.process = null
      }
    }

    async continue(): Promise<void> {
      await this.sendRequest("continue", { threadId: 1 })
      Bus.publish(Event.Continued, {})
    }

    async stepOver(): Promise<void> {
      await this.sendRequest("next", { threadId: 1 })
    }

    async stepInto(): Promise<void> {
      await this.sendRequest("stepIn", { threadId: 1 })
    }

    async stepOut(): Promise<void> {
      await this.sendRequest("stepOut", { threadId: 1 })
    }

    async stackTrace(threadId = 1): Promise<StackFrame[]> {
      const response = await this.sendRequest("stackTrace", { threadId, startFrame: 0, levels: 20 })
      return response.stackFrames ?? []
    }

    async scopes(frameId: number): Promise<Array<{ name: string; variablesReference: number }>> {
      const response = await this.sendRequest("scopes", { frameId })
      return response.scopes ?? []
    }

    async variables(variablesReference: number): Promise<Variable[]> {
      const response = await this.sendRequest("variables", { variablesReference })
      return response.variables ?? []
    }

    async setBreakpoint(file: string, line: number, condition?: string): Promise<Breakpoint> {
      const response = await this.sendRequest("setBreakpoints", {
        source: { path: file },
        breakpoints: [{ line, condition }],
      })
      
      const bp = response.breakpoints?.[0]
      if (!bp) {
        throw new Error("Failed to set breakpoint")
      }

      const breakpoint: Breakpoint = {
        id: `bp-${breakpointIdCounter++}`,
        file,
        line: bp.line ?? line,
        verified: bp.verified ?? false,
        message: bp.message,
        condition,
      }

      breakpoints.set(breakpoint.id, breakpoint)
      Bus.publish(Event.BreakpointChanged, { breakpoint })
      return breakpoint
    }

    private async sendRequest(command: string, args: any): Promise<any> {
      return new Promise((resolve, reject) => {
        const id = this.seq++
        const request = JSON.stringify({
          seq: id,
          type: "request",
          command,
          arguments: args,
        })
        
        const message = `Content-Length: ${request.length}\r\n\r\n${request}`
        
        this.pendingRequests.set(id, { resolve, reject })
        this.process?.stdin?.write(message)
      })
    }

    private processBuffer() {
      while (true) {
        const headerEnd = this.buffer.indexOf("\r\n\r\n")
        if (headerEnd === -1) break

        const header = this.buffer.slice(0, headerEnd)
        const contentLengthMatch = header.match(/Content-Length: (\d+)/)
        if (!contentLengthMatch) break

        const contentLength = parseInt(contentLengthMatch[1], 10)
        const contentStart = headerEnd + 4
        const contentEnd = contentStart + contentLength

        if (this.buffer.length < contentEnd) break

        const content = this.buffer.slice(contentStart, contentEnd)
        this.buffer = this.buffer.slice(contentEnd)

        try {
          const message = JSON.parse(content)
          this.handleMessage(message)
        } catch (e) {
          log.error("failed to parse message", { error: e })
        }
      }
    }

    private handleMessage(message: any) {
      if (message.type === "response") {
        const pending = this.pendingRequests.get(message.request_seq)
        if (pending) {
          this.pendingRequests.delete(message.request_seq)
          if (message.success) {
            pending.resolve(message.body)
          } else {
            pending.reject(new Error(message.message))
          }
        }
      } else if (message.type === "event") {
        this.handleEvent(message.event, message.body)
      }
    }

    private handleEvent(event: string, body: any) {
      switch (event) {
        case "stopped":
          Bus.publish(Event.Stopped, {
            reason: body.reason,
            threadId: body.threadId,
          })
          break
        case "output":
          Bus.publish(Event.Output, {
            category: body.category ?? "console",
            output: body.output,
          })
          break
        case "terminated":
          Bus.publish(Event.Terminated, {})
          activeSession = null
          break
      }
    }
  }

  export function getBreakpoints(): Breakpoint[] {
    return Array.from(breakpoints.values())
  }

  export function getBreakpoint(id: string): Breakpoint | undefined {
    return breakpoints.get(id)
  }

  export function removeBreakpoint(id: string): void {
    breakpoints.delete(id)
  }

  export function clearBreakpoints(): void {
    breakpoints.clear()
  }

  export async function startDebugging(config: Configuration): Promise<void> {
    if (activeSession) {
      await activeSession.stop()
    }

    const adapterPath = getDebugAdapterPath(config.type)
    if (!adapterPath) {
      throw new Error(`No debug adapter found for type: ${config.type}`)
    }

    activeSession = new DebugSession(config, adapterPath)
    await activeSession.start()
  }

  export async function stopDebugging(): Promise<void> {
    if (activeSession) {
      await activeSession.stop()
      activeSession = null
    }
  }

  export function isActive(): boolean {
    return activeSession !== null
  }

  export async function continueExecution(): Promise<void> {
    if (!activeSession) throw new Error("No active debug session")
    await activeSession.continue()
  }

  export async function stepOver(): Promise<void> {
    if (!activeSession) throw new Error("No active debug session")
    await activeSession.stepOver()
  }

  export async function stepInto(): Promise<void> {
    if (!activeSession) throw new Error("No active debug session")
    await activeSession.stepInto()
  }

  export async function stepOut(): Promise<void> {
    if (!activeSession) throw new Error("No active debug session")
    await activeSession.stepOut()
  }

  export async function stackTrace(): Promise<StackFrame[]> {
    if (!activeSession) return []
    return activeSession.stackTrace()
  }

  export async function variables(frameId: number): Promise<Variable[]> {
    if (!activeSession) return []
    const scopes = await activeSession.scopes(frameId)
    const allVariables: Variable[] = []
    for (const scope of scopes) {
      const vars = await activeSession.variables(scope.variablesReference)
      allVariables.push(...vars)
    }
    return allVariables
  }

  export async function setBreakpoint(
    file: string,
    line: number,
    condition?: string,
  ): Promise<Breakpoint> {
    if (activeSession) {
      return activeSession.setBreakpoint(file, line, condition)
    }

    const breakpoint: Breakpoint = {
      id: `bp-${breakpointIdCounter++}`,
      file,
      line,
      verified: true,
      condition,
    }
    breakpoints.set(breakpoint.id, breakpoint)
    Bus.publish(Event.BreakpointChanged, { breakpoint })
    return breakpoint
  }

  function getDebugAdapterPath(type: string): string | null {
    const adapterMap: Record<string, string> = {
      node: "node-debug-adapter",
      python: "python-debug-adapter",
      go: "go-debug-adapter",
      rust: "rust-debug-adapter",
    }
    
    const adapterName = adapterMap[type]
    if (!adapterName) return null
    
    return Bun.which(adapterName) ?? null
  }

  export const LaunchConfigurations = z.object({
    version: z.string().default("0.2.0"),
    configurations: z.array(Configuration),
  })

  export type LaunchConfigurations = z.infer<typeof LaunchConfigurations>

  export async function loadLaunchConfigurations(): Promise<LaunchConfigurations> {
    const configPath = path.join(Instance.directory, ".vscode", "launch.json")
    const file = Bun.file(configPath)
    
    if (!(await file.exists())) {
      return { version: "0.2.0", configurations: [] }
    }

    try {
      const content = await file.json()
      return LaunchConfigurations.parse(content)
    } catch (e) {
      log.error("failed to load launch.json", { error: e })
      return { version: "0.2.0", configurations: [] }
    }
  }
}
