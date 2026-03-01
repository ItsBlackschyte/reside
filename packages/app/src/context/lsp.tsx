import { createStore, produce } from "solid-js/store"
import { createSimpleContext } from "@opencode-ai/ui/context"
import { batch, createEffect, createMemo, createRoot, onCleanup } from "solid-js"
import { useParams } from "@solidjs/router"
import { useSDK } from "./sdk"

export type Diagnostic = {
  range: {
    start: { line: number; character: number }
    end: { line: number; character: number }
  }
  message: string
  severity: 1 | 2 | 3 | 4 // Error, Warning, Info, Hint
  source?: string
  code?: string | number
}

export type Location = {
  uri: string
  range: {
    start: { line: number; character: number }
    end: { line: number; character: number }
  }
}

export type HoverInfo = {
  contents: string | { kind: string; value: string } | Array<string | { kind: string; value: string }>
  range?: {
    start: { line: number; character: number }
    end: { line: number; character: number }
  }
} | null

export type CompletionItem = {
  label: string
  kind?: number
  detail?: string
  documentation?: string | { kind: string; value: string }
  insertText?: string
}

export type LSPStatus = {
  id: string
  name: string
  root: string
  status: "connected" | "error"
}

const WORKSPACE_KEY = "__workspace__"

export function getWorkspaceLSPCacheKey(dir: string) {
  return `${dir}:${WORKSPACE_KEY}`
}

type LSPSession = ReturnType<typeof createWorkspaceLSPSession>

type LSPCacheEntry = {
  value: LSPSession
  dispose: VoidFunction
}

function createWorkspaceLSPSession(sdk: ReturnType<typeof useSDK>, dir: string) {
  const [store, setStore] = createStore<{
    statuses: LSPStatus[]
    diagnostics: Record<string, Diagnostic[]>
    loading: boolean
  }>({
    statuses: [],
    diagnostics: {},
    loading: false,
  })

  const unsubDiagnostics = sdk.event.on("lsp.client.diagnostics", (event) => {
    batch(() => {
      loadDiagnostics()
    })
  })

  const unsubUpdated = sdk.event.on("lsp.updated", (event) => {
    loadStatus()
  })

  onCleanup(() => {
    unsubDiagnostics()
    unsubUpdated()
  })

  const loadStatus = async () => {
    setStore("loading", true)
    try {
      const result = await sdk.client.lsp.status()
      setStore("statuses", result.data ?? [])
    } catch (e) {
      console.error("Failed to load LSP status", e)
    } finally {
      setStore("loading", false)
    }
  }

  const loadDiagnostics = async (file?: string) => {
    try {
      const result = await sdk.client.lsp.diagnostics({
        file,
      })
      setStore(
        "diagnostics",
        produce((draft) => {
          Object.assign(draft, result.data ?? {})
        }),
      )
    } catch (e) {
      console.error("Failed to load diagnostics", e)
    }
  }

  const hover = async (file: string, line: number, character: number): Promise<HoverInfo> => {
    try {
      const result = await sdk.client.lsp.hover({
        file,
        line,
        character,
      })
      return result.data as HoverInfo
    } catch (e) {
      console.error("Failed to get hover", e)
      return null
    }
  }

  const definition = async (file: string, line: number, character: number): Promise<Location[]> => {
    try {
      const result = await sdk.client.lsp.definition({
        file,
        line,
        character,
      })
      return (result.data as Location[]) ?? []
    } catch (e) {
      console.error("Failed to get definition", e)
      return []
    }
  }

  const references = async (file: string, line: number, character: number): Promise<Location[]> => {
    try {
      const result = await sdk.client.lsp.references({
        file,
        line,
        character,
      })
      return (result.data as Location[]) ?? []
    } catch (e) {
      console.error("Failed to get references", e)
      return []
    }
  }

  const implementation = async (file: string, line: number, character: number): Promise<Location[]> => {
    try {
      const result = await sdk.client.lsp.implementation({
        file,
        line,
        character,
      })
      return (result.data as Location[]) ?? []
    } catch (e) {
      console.error("Failed to get implementation", e)
      return []
    }
  }

  const completion = async (file: string, line: number, character: number): Promise<CompletionItem[]> => {
    try {
      const result = await sdk.client.lsp.completion({
        file,
        line,
        character,
      })
      const data = result.data as { items?: CompletionItem[] } | CompletionItem[] | null
      if (!data) return []
      if (Array.isArray(data)) return data
      if ("items" in data && Array.isArray(data.items)) return data.items
      return []
    } catch (e) {
      console.error("Failed to get completion", e)
      return []
    }
  }

  const touch = async (file: string, waitForDiagnostics = false) => {
    try {
      await sdk.client.lsp.touch({
        file,
        waitForDiagnostics,
      })
    } catch (e) {
      console.error("Failed to touch file", e)
    }
  }

  const getDiagnosticsForFile = (file: string): Diagnostic[] => {
    return store.diagnostics[file] ?? []
  }

  return {
    statuses: createMemo(() => store.statuses),
    diagnostics: createMemo(() => store.diagnostics),
    loading: createMemo(() => store.loading),
    loadStatus,
    loadDiagnostics,
    hover,
    definition,
    references,
    implementation,
    completion,
    touch,
    getDiagnosticsForFile,
  }
}

export const { use: useLSP, provider: LSPProvider } = createSimpleContext({
  name: "LSP",
  gate: false,
  init: () => {
    const sdk = useSDK()
    const params = useParams()
    const cache = new Map<string, LSPCacheEntry>()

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
      const key = getWorkspaceLSPCacheKey(dir)
      const existing = cache.get(key)
      if (existing) {
        cache.delete(key)
        cache.set(key, existing)
        return existing.value
      }

      const entry = createRoot((dispose) => ({
        value: createWorkspaceLSPSession(sdk, dir),
        dispose,
      }))

      cache.set(key, entry)
      prune()
      return entry.value
    }

    const workspace = createMemo(() => loadWorkspace(params.dir!))

    return {
      statuses: () => workspace().statuses(),
      diagnostics: () => workspace().diagnostics(),
      loading: () => workspace().loading(),
      loadStatus: () => workspace().loadStatus(),
      loadDiagnostics: (file?: string) => workspace().loadDiagnostics(file),
      hover: (file: string, line: number, character: number) => workspace().hover(file, line, character),
      definition: (file: string, line: number, character: number) => workspace().definition(file, line, character),
      references: (file: string, line: number, character: number) => workspace().references(file, line, character),
      implementation: (file: string, line: number, character: number) => workspace().implementation(file, line, character),
      completion: (file: string, line: number, character: number) => workspace().completion(file, line, character),
      touch: (file: string, waitForDiagnostics?: boolean) => workspace().touch(file, waitForDiagnostics),
      getDiagnosticsForFile: (file: string) => workspace().getDiagnosticsForFile(file),
    }
  },
})
