import { For, Show, createMemo } from "solid-js"
import { Icon } from "@opencode-ai/ui/icon"
import { Button } from "@opencode-ai/ui/button"
import { useExtension, type ExtensionManifest, type ExtensionTheme, type ExtensionKeybinding } from "@/context/extension"
import { useLanguage } from "@/context/language"

function ExtensionItem(props: {
  extension: ExtensionManifest
  onEnable: () => void
  onDisable: () => void
  onUninstall: () => void
}) {
  return (
    <div class="flex items-center gap-3 px-4 py-3 hover:bg-surface-interactive-weak border-b border-border-weak-base">
      <div class="size-10 rounded bg-surface-weak flex items-center justify-center text-text-weak">
        <Icon name="mcp" size="medium" />
      </div>
      <div class="flex-1 min-w-0">
        <div class="text-13-medium text-text-strong truncate">{props.extension.name}</div>
        <div class="text-12-regular text-text-weak truncate">
          {props.extension.description ?? "No description"}
        </div>
        <div class="text-11-regular text-text-weak">
          v{props.extension.version} {props.extension.author ? `by ${props.extension.author}` : ""}
        </div>
      </div>
      <div class="flex items-center gap-2">
        <Show
          when={props.extension.enabled}
          fallback={
            <Button variant="ghost" size="small" onClick={props.onEnable}>
              <Icon name="arrow-right" size="small" />
            </Button>
          }
        >
          <Button variant="ghost" size="small" onClick={props.onDisable}>
            <Icon name="stop" size="small" />
          </Button>
        </Show>
        <Button variant="ghost" size="small" onClick={props.onUninstall}>
          <Icon name="trash" size="small" />
        </Button>
      </div>
    </div>
  )
}

function ThemeItem(props: {
  theme: ExtensionTheme
  selected: boolean
  onSelect: () => void
  onUninstall: () => void
}) {
  const isDefault = () => props.theme.id === "riside-dark" || props.theme.id === "riside-light"

  return (
    <div
      class="flex items-center gap-3 px-4 py-2 cursor-pointer hover:bg-surface-interactive-weak"
      classList={{ "bg-surface-interactive-weak": props.selected }}
      onClick={props.onSelect}
    >
      <div
        class="size-6 rounded border border-border-weak-base"
        style={{
          background: props.theme.type === "dark"
            ? props.theme.colors["editor.background"] ?? "#1e1e1e"
            : props.theme.colors["editor.background"] ?? "#ffffff",
        }}
      />
      <div class="flex-1 min-w-0">
        <span class="text-13-regular text-text-strong truncate">{props.theme.name}</span>
        <span class="text-11-regular text-text-weak ml-2">{props.theme.type}</span>
      </div>
      <Show when={props.selected}>
        <Icon name="check" size="small" class="text-blue-400" />
      </Show>
      <Show when={!isDefault()}>
        <Button variant="ghost" size="small" onClick={(e: MouseEvent) => { e.stopPropagation(); props.onUninstall() }}>
          <Icon name="trash" size="small" />
        </Button>
      </Show>
    </div>
  )
}

function KeybindingItem(props: {
  keybinding: ExtensionKeybinding
  onEdit: () => void
  onReset: () => void
}) {
  return (
    <div class="flex items-center gap-3 px-4 py-2 hover:bg-surface-interactive-weak border-b border-border-weak-base">
      <div class="flex-1 min-w-0">
        <span class="text-13-regular text-text-strong truncate">{props.keybinding.command}</span>
        <Show when={props.keybinding.when}>
          <span class="text-11-regular text-text-weak ml-2 truncate">({props.keybinding.when})</span>
        </Show>
      </div>
      <div class="px-2 py-0.5 rounded bg-surface-weak text-11-regular text-text-strong font-mono">
        {props.keybinding.key}
      </div>
      <Button variant="ghost" size="small" onClick={props.onEdit}>
        <Icon name="edit" size="small" />
      </Button>
      <Button variant="ghost" size="small" onClick={props.onReset}>
        <Icon name="arrow-left" size="small" />
      </Button>
    </div>
  )
}

export function ExtensionPanel() {
  const extension = useExtension()
  const language = useLanguage()

  const enabledCount = createMemo(() => {
    return extension.extensions()?.filter((e) => e.enabled).length ?? 0
  })

  return (
    <div class="flex flex-col h-full">
      <div class="px-4 py-3 border-b border-border-weak-base">
        <h2 class="text-14-medium text-text-strong">{language.t("extension.title")}</h2>
      </div>

      <div class="border-b border-border-weak-base">
        <div class="px-4 py-2 bg-surface-base flex items-center justify-between">
          <span class="text-12-medium text-text-weak">
            {language.t("extension.extensions")} ({enabledCount()}/{extension.extensions()?.length ?? 0})
          </span>
        </div>
        <div class="max-h-48 overflow-y-auto">
          <Show
            when={extension.extensions()?.length}
            fallback={
              <div class="px-4 py-6 text-13-regular text-text-weak text-center">
                {language.t("extension.noExtensions")}
              </div>
            }
          >
            <For each={extension.extensions()}>
              {(ext) => (
                <ExtensionItem
                  extension={ext}
                  onEnable={() => extension.enableExtension(ext.id)}
                  onDisable={() => extension.disableExtension(ext.id)}
                  onUninstall={() => extension.uninstallExtension(ext.id)}
                />
              )}
            </For>
          </Show>
        </div>
      </div>

      <div class="border-b border-border-weak-base">
        <div class="px-4 py-2 bg-surface-base">
          <span class="text-12-medium text-text-weak">{language.t("extension.themes")}</span>
        </div>
        <div class="max-h-40 overflow-y-auto">
          <For each={extension.themes()}>
            {(theme) => (
              <ThemeItem
                theme={theme}
                selected={extension.currentThemeId() === theme.id}
                onSelect={() => extension.setTheme(theme.id)}
                onUninstall={() => extension.uninstallTheme(theme.id)}
              />
            )}
          </For>
        </div>
      </div>

      <div class="flex-1 overflow-y-auto">
        <div class="px-4 py-2 bg-surface-base sticky top-0 flex items-center justify-between">
          <span class="text-12-medium text-text-weak">{language.t("extension.keybindings")}</span>
          <Button variant="ghost" size="small" onClick={() => extension.resetAllKeybindings()}>
            {language.t("extension.resetAll")}
          </Button>
        </div>
        <For each={extension.keybindings()}>
          {(kb) => (
            <KeybindingItem
              keybinding={kb}
              onEdit={() => {
                const newKey = prompt(language.t("extension.enterKeybinding"), kb.key)
                if (newKey) {
                  extension.setKeybinding(kb.command, newKey, kb.when)
                }
              }}
              onReset={() => extension.resetKeybinding(kb.command)}
            />
          )}
        </For>
      </div>
    </div>
  )
}
