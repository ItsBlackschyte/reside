import { createSignal, onCleanup, onMount, Show } from "solid-js"
import { Icon } from "@opencode-ai/ui/icon"
import { Button } from "@opencode-ai/ui/button"
import { useLanguage } from "@/context/language"

export interface TerminalSearchProps {
  onSearch: (query: string, direction: "next" | "prev") => boolean
  onClose: () => void
  onClear: () => void
}

export function TerminalSearch(props: TerminalSearchProps) {
  const language = useLanguage()
  const [query, setQuery] = createSignal("")
  let inputRef: HTMLInputElement | undefined

  onMount(() => {
    inputRef?.focus()
  })

  const handleSearch = (direction: "next" | "prev") => {
    const q = query()
    if (!q) return
    props.onSearch(q, direction)
  }

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      props.onClose()
    } else if (e.key === "Enter") {
      handleSearch(e.shiftKey ? "prev" : "next")
    }
  }

  const handleClear = () => {
    setQuery("")
    props.onClear()
  }

  return (
    <div class="flex items-center gap-2 px-3 py-2 bg-background-stronger border-b border-border-weak-base">
      <Icon name="magnifying-glass" size="small" class="text-text-weak" />
      <input
        ref={inputRef}
        type="text"
        value={query()}
        onInput={(e) => setQuery(e.currentTarget.value)}
        onKeyDown={handleKeyDown}
        placeholder={language.t("terminal.search.placeholder")}
        class="flex-1 bg-transparent text-13-regular text-text-strong outline-none placeholder:text-text-weak"
      />
      <Show when={query()}>
        <div class="flex items-center gap-1">
          <Button variant="ghost" size="small" onClick={() => handleSearch("prev")}>
            <Icon name="chevron-grabber-vertical" size="small" class="rotate-90" />
          </Button>
          <Button variant="ghost" size="small" onClick={() => handleSearch("next")}>
            <Icon name="chevron-grabber-vertical" size="small" class="-rotate-90" />
          </Button>
          <Button variant="ghost" size="small" onClick={handleClear}>
            <Icon name="close" size="small" />
          </Button>
        </div>
      </Show>
      <Button variant="ghost" size="small" onClick={props.onClose}>
        <Icon name="close" size="small" />
      </Button>
    </div>
  )
}
