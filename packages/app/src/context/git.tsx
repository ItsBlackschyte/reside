import { createSimpleContext } from "@opencode-ai/ui/context"
import { createMemo, createResource, createSignal } from "solid-js"
import { useSDK } from "./sdk"
import type { GitStatusFile, GitBranch, GitLogEntry } from "@opencode-ai/sdk/v2/types.gen"

export type { GitStatusFile, GitBranch, GitLogEntry }

export const { use: useGit, provider: GitProvider } = createSimpleContext({
  name: "Git",
  gate: false,
  init: () => {
    const sdk = useSDK()
    const [refreshToken, setRefreshToken] = createSignal(0)

    const refresh = () => setRefreshToken((n) => n + 1)

    const [status] = createResource(refreshToken, async () => {
      try {
        const result = await sdk.client.git.status()
        const data = result.data
        if (Array.isArray(data)) return data as GitStatusFile[]
        return [] as GitStatusFile[]
      } catch {
        return [] as GitStatusFile[]
      }
    })

    const [branches] = createResource(refreshToken, async () => {
      try {
        const result = await sdk.client.git.branches()
        const data = result.data
        if (Array.isArray(data)) return data as GitBranch[]
        return [] as GitBranch[]
      } catch {
        return [] as GitBranch[]
      }
    })

    const currentBranch = createMemo(() => {
      const all = branches()
      if (!all || !Array.isArray(all)) return undefined
      return all.find((b) => b.current)
    })

    const hasChanges = createMemo(() => {
      const s = status()
      return Array.isArray(s) && s.length > 0
    })

    const stagedFiles = createMemo(() => {
      const s = status()
      if (!Array.isArray(s)) return []
      return s.filter((f) => f.staged)
    })

    const unstagedFiles = createMemo(() => {
      const s = status()
      if (!Array.isArray(s)) return []
      return s.filter((f) => !f.staged)
    })

    const stage = async (path: string) => {
      await sdk.client.git.stage({ path })
      refresh()
    }

    const unstage = async (path: string) => {
      await sdk.client.git.unstage({ path })
      refresh()
    }

    const commit = async (message: string) => {
      const result = await sdk.client.git.commit({ message })
      refresh()
      return result.data?.hash
    }

    const discard = async (path: string) => {
      await sdk.client.git.discard({ path })
      refresh()
    }

    const checkout = async (branch: string) => {
      await sdk.client.git.checkout({ branch })
      refresh()
    }

    const createBranch = async (name: string, from?: string) => {
      await sdk.client.git.branch({ name, from })
      refresh()
    }

    const push = async (branch?: string, upstream?: string) => {
      await sdk.client.git.push({ branch, upstream })
      refresh()
    }

    const pull = async () => {
      await sdk.client.git.pull()
      refresh()
    }

    const stageAll = async () => {
      const files = unstagedFiles()
      for (const file of files) {
        await stage(file.path)
      }
    }

    const unstageAll = async () => {
      const files = stagedFiles()
      for (const file of files) {
        await unstage(file.path)
      }
    }

    return {
      status,
      branches,
      currentBranch,
      hasChanges,
      stagedFiles,
      unstagedFiles,
      stage,
      unstage,
      commit,
      discard,
      checkout,
      createBranch,
      push,
      pull,
      stageAll,
      unstageAll,
      refresh,
    }
  },
})
