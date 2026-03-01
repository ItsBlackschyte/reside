import { createSimpleContext } from "@opencode-ai/ui/context"
import { createMemo, createResource, createSignal, batch } from "solid-js"
import { useSDK } from "./sdk"
import type { Debug } from "@opencode-ai/sdk/v2/types.gen"

export type DebugBreakpoint = Debug.Breakpoint
export type DebugStackFrame = Debug.StackFrame
export type DebugVariable = Debug.Variable
export type DebugConfiguration = Debug.Configuration

export const { use: useDebug, provider: DebugProvider } = createSimpleContext({
  name: "Debug",
  gate: false,
  init: () => {
    const sdk = useSDK()
    const [refreshToken, setRefreshToken] = createSignal(0)
    const [active, setActive] = createSignal(false)
    const [currentFrameId, setCurrentFrameId] = createSignal<number | null>(null)

    const refresh = () => setRefreshToken((n) => n + 1)

    const [breakpoints] = createResource(refreshToken, async () => {
      try {
        const result = await sdk.client.debug.breakpoints()
        return result.data as DebugBreakpoint[]
      } catch {
        return [] as DebugBreakpoint[]
      }
    })

    const [stackFrames] = createResource(active, async (isActive) => {
      if (!isActive) return [] as DebugStackFrame[]
      try {
        const result = await sdk.client.debug.stackTrace()
        return result.data as DebugStackFrame[]
      } catch {
        return [] as DebugStackFrame[]
      }
    })

    const [variables] = createResource(currentFrameId, async (frameId) => {
      if (frameId === null) return [] as DebugVariable[]
      try {
        const result = await sdk.client.debug.variables({ frameId })
        return result.data as DebugVariable[]
      } catch {
        return [] as DebugVariable[]
      }
    })

    const [configurations] = createResource(async () => {
      try {
        const result = await sdk.client.debug.configurations()
        return result.data
      } catch {
        return { version: "0.2.0", configurations: [] }
      }
    })

    const setBreakpoint = async (file: string, line: number, condition?: string) => {
      await sdk.client.debug.breakpoint.set({ file, line, condition })
      refresh()
    }

    const removeBreakpoint = async (id: string) => {
      await sdk.client.debug.breakpoint.remove({ id })
      refresh()
    }

    const clearBreakpoints = async () => {
      await sdk.client.debug.clearBreakpoints()
      refresh()
    }

    const startDebugging = async (config: DebugConfiguration) => {
      await sdk.client.debug.start(config)
      setActive(true)
    }

    const stopDebugging = async () => {
      await sdk.client.debug.stop()
      batch(() => {
        setActive(false)
        setCurrentFrameId(null)
      })
    }

    const continueExecution = async () => {
      await sdk.client.debug.continue()
    }

    const stepOver = async () => {
      await sdk.client.debug.stepOver()
    }

    const stepInto = async () => {
      await sdk.client.debug.stepInto()
    }

    const stepOut = async () => {
      await sdk.client.debug.stepOut()
    }

    const selectFrame = (frameId: number) => {
      setCurrentFrameId(frameId)
    }

    return {
      breakpoints,
      stackFrames,
      variables,
      configurations,
      active,
      currentFrameId,
      setBreakpoint,
      removeBreakpoint,
      clearBreakpoints,
      startDebugging,
      stopDebugging,
      continueExecution,
      stepOver,
      stepInto,
      stepOut,
      selectFrame,
      refresh,
    }
  },
})
