import { createSimpleContext } from "@opencode-ai/ui/context"
import { createResource, createSignal, batch } from "solid-js"
import { useSDK } from "./sdk"
import type { Extension } from "@opencode-ai/sdk/v2/types.gen"

export type ExtensionManifest = Extension.Manifest
export type ExtensionTheme = Extension.Theme
export type ExtensionKeybinding = Extension.Keybinding

export const { use: useExtension, provider: ExtensionProvider } = createSimpleContext({
  name: "Extension",
  gate: false,
  init: () => {
    const sdk = useSDK()
    const [refreshToken, setRefreshToken] = createSignal(0)
    const [currentThemeId, setCurrentThemeId] = createSignal<string>("riside-dark")

    const refresh = () => setRefreshToken((n) => n + 1)

    const [extensions] = createResource(refreshToken, async () => {
      try {
        const result = await sdk.client.extension.list()
        return result.data as ExtensionManifest[]
      } catch {
        return [] as ExtensionManifest[]
      }
    })

    const [themes] = createResource(refreshToken, async () => {
      try {
        const result = await sdk.client.extension.themes.list()
        return result.data as ExtensionTheme[]
      } catch {
        return [] as ExtensionTheme[]
      }
    })

    const [keybindings] = createResource(refreshToken, async () => {
      try {
        const result = await sdk.client.extension.keybindings.list()
        return result.data as ExtensionKeybinding[]
      } catch {
        return [] as ExtensionKeybinding[]
      }
    })

    const currentTheme = () => {
      const allThemes = themes() ?? []
      return allThemes.find((t) => t.id === currentThemeId())
    }

    const installExtension = async (manifest: ExtensionManifest) => {
      await sdk.client.extension.install(manifest)
      refresh()
    }

    const uninstallExtension = async (id: string) => {
      await sdk.client.extension.uninstall({ id })
      refresh()
    }

    const enableExtension = async (id: string) => {
      await sdk.client.extension.enable({ id })
      refresh()
    }

    const disableExtension = async (id: string) => {
      await sdk.client.extension.disable({ id })
      refresh()
    }

    const installTheme = async (theme: ExtensionTheme) => {
      await sdk.client.extension.themes.install(theme)
      refresh()
    }

    const uninstallTheme = async (id: string) => {
      await sdk.client.extension.themes.uninstall({ id })
      if (currentThemeId() === id) {
        setCurrentThemeId("riside-dark")
      }
      refresh()
    }

    const setTheme = (id: string) => {
      setCurrentThemeId(id)
    }

    const setKeybinding = async (command: string, key: string, when?: string) => {
      await sdk.client.extension.keybindings.set({ command, key, when })
      refresh()
    }

    const resetKeybinding = async (command: string) => {
      await sdk.client.extension.keybindings.reset({ command })
      refresh()
    }

    const resetAllKeybindings = async () => {
      await sdk.client.extension.keybindings.resetAll()
      refresh()
    }

    const getKeybindingForCommand = (command: string): ExtensionKeybinding | undefined => {
      return keybindings()?.find((kb) => kb.command === command)
    }

    return {
      extensions,
      themes,
      keybindings,
      currentThemeId,
      currentTheme,
      installExtension,
      uninstallExtension,
      enableExtension,
      disableExtension,
      installTheme,
      uninstallTheme,
      setTheme,
      setKeybinding,
      resetKeybinding,
      resetAllKeybindings,
      getKeybindingForCommand,
      refresh,
    }
  },
})
