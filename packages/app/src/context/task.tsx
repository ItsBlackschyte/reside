import { createStore, produce } from "solid-js/store"
import { createSimpleContext } from "@opencode-ai/ui/context"
import { batch, createEffect, createMemo, createRoot, onCleanup } from "solid-js"
import { useParams } from "@solidjs/router"
import { useSDK } from "./sdk"
import { Persist, persisted } from "@/utils/persist"

export type TaskConfig = {
  id: string
  name: string
  command: string
  type: "npm" | "custom"
  group?: string
}

export type TaskRun = {
  id: string
  configId: string
  name: string
  command: string
  status: "running" | "exited"
  exitCode?: number
  ptyId?: string
  output: string
  startedAt: number
  finishedAt?: number
}

const WORKSPACE_KEY = "__workspace__"
const MAX_RUN_HISTORY = 50

export function getWorkspaceTaskCacheKey(dir: string) {
  return `${dir}:${WORKSPACE_KEY}`
}

type TaskSession = ReturnType<typeof createWorkspaceTaskSession>

type TaskCacheEntry = {
  value: TaskSession
  dispose: VoidFunction
}

function createWorkspaceTaskSession(sdk: ReturnType<typeof useSDK>, dir: string) {
  const [store, setStore] = createStore<{
    configs: TaskConfig[]
    runs: TaskRun[]
    loading: boolean
  }>({
    configs: [],
    runs: [],
    loading: false,
  })

  const unsubStarted = sdk.event.on("task.started", (event) => {
    batch(() => {
      setStore("runs", (runs) => [event.properties.run, ...runs])
    })
  })

  const unsubExited = sdk.event.on("task.exited", (event) => {
    batch(() => {
      setStore(
        "runs",
        (r) => r.id === event.properties.id,
        produce((run) => {
          if (run) {
            run.status = "exited"
            run.exitCode = event.properties.exitCode
            run.finishedAt = Date.now()
          }
        }),
      )
    })
  })

  onCleanup(() => {
    unsubStarted()
    unsubExited()
  })

  const loadConfigs = async () => {
    setStore("loading", true)
    try {
      const result = await sdk.client.task.config.list()
      setStore("configs", result.data ?? [])
    } catch (e) {
      console.error("Failed to load task configs", e)
    } finally {
      setStore("loading", false)
    }
  }

  const run = async (configId: string) => {
    const result = await sdk.client.task.run.start({ configId })
    return result.data
  }

  const stop = async (runId: string) => {
    await sdk.client.task.run.stop({ taskID: runId }).catch((e) => {
      console.error("Failed to stop task", e)
    })
  }

  const clear = async (runId: string) => {
    batch(() => {
      setStore("runs", (runs) => runs.filter((r) => r.id !== runId))
    })
    await sdk.client.task.run.clear({ taskID: runId }).catch((e) => {
      console.error("Failed to clear task", e)
    })
  }

  const clearAll = () => {
    setStore("runs", [])
  }

  const refresh = async () => {
    await loadConfigs()
  }

  return {
    configs: createMemo(() => store.configs),
    runs: createMemo(() => store.runs),
    loading: createMemo(() => store.loading),
    loadConfigs,
    run,
    stop,
    clear,
    clearAll,
    refresh,
  }
}

export const { use: useTask, provider: TaskProvider } = createSimpleContext({
  name: "Task",
  gate: false,
  init: () => {
    const sdk = useSDK()
    const params = useParams()
    const cache = new Map<string, TaskCacheEntry>()

    const disposeAll = () => {
      for (const entry of cache.values()) {
        entry.dispose()
      }
      cache.clear()
    }

    onCleanup(disposeAll)

    const prune = () => {
      while (cache.size > 5) {
        const first = cache.keys().next().value
        if (!first) return
        const entry = cache.get(first)
        entry?.dispose()
        cache.delete(first)
      }
    }

    const loadWorkspace = (dir: string) => {
      const key = getWorkspaceTaskCacheKey(dir)
      const existing = cache.get(key)
      if (existing) {
        cache.delete(key)
        cache.set(key, existing)
        return existing.value
      }

      const entry = createRoot((dispose) => ({
        value: createWorkspaceTaskSession(sdk, dir),
        dispose,
      }))

      cache.set(key, entry)
      prune()
      return entry.value
    }

    const workspace = createMemo(() => loadWorkspace(params.dir!))

    return {
      configs: () => workspace().configs(),
      runs: () => workspace().runs(),
      loading: () => workspace().loading(),
      loadConfigs: () => workspace().loadConfigs(),
      run: (configId: string) => workspace().run(configId),
      stop: (runId: string) => workspace().stop(runId),
      clear: (runId: string) => workspace().clear(runId),
      clearAll: () => workspace().clearAll(),
      refresh: () => workspace().refresh(),
    }
  },
})
