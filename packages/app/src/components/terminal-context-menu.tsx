import { createSignal, Show } from "solid-js"
import { Icon } from "@opencode-ai/ui/icon"
import { Button } from "@opencode-ai/ui/button"
import { useLanguage } from "@/context/language"

export interface TerminalContextMenuProps {
  x: number
  y: number
  onClear: () => void
  onSearch: () => void
  onClose: () => void
}

export function TerminalContextMenu(props: TerminalContextMenuProps) {
  const language = useLanguage()

  return (
    <div
      class="fixed z-50 min-w-40 py-1 bg-background-base border border-border-weak-base rounded-md shadow-lg"
      style={{ left: `${props.x}px`, top: `${props.y}px` }}
    >
      <button
        class="w-full flex items-center gap-2 px-3 py-1.5 text-13-regular text-text-strong hover:bg-surface-interactive-weak text-left"
        onClick={() => {
          props.onSearch()
          props.onClose()
        }}
      >
        <Icon name="magnifying-glass" size="small" />
        {language.t("terminal.search")}
      </button>
      <button
        class="w-full flex items-center gap-2 px-3 py-1.5 text-13-regular text-text-strong hover:bg-surface-interactive-weak text-left"
        onClick={() => {
          props.onClear()
          props.onClose()
        }}
      >
        <Icon name="trash" size="small" />
        {language.t("terminal.clear")}
      </button>
    </div>
  )
}
