import { createMemo, For, Show, createSignal } from "solid-js"
import { Tabs } from "@opencode-ai/ui/tabs"
import { ResizeHandle } from "@opencode-ai/ui/resize-handle"
import { IconButton } from "@opencode-ai/ui/icon-button"
import { TooltipKeybind } from "@opencode-ai/ui/tooltip"
import { DragDropProvider, DragDropSensors, DragOverlay, SortableProvider, closestCenter } from "@thisbeyond/solid-dnd"
import type { DragEvent } from "@thisbeyond/solid-dnd"
import { ConstrainDragYAxis } from "@/utils/solid-dnd"
import { SortableTerminalTab } from "@/components/session"
import { Terminal } from "@/components/terminal"
import { useTerminal, type LocalPTY, type TerminalSplit } from "@/context/terminal"
import { useLanguage } from "@/context/language"
import { useCommand } from "@/context/command"
import { terminalTabLabel } from "@/pages/session/terminal-label"

function TerminalSplitContainer(props: {
  split: TerminalSplit
  terminals: LocalPTY[]
  activeId: string | undefined
  onCleanup: (pty: LocalPTY) => void
  onClone: (id: string) => void
}) {
  const [splitSize, setSplitSize] = createSignal(50)
  const isHorizontal = () => props.split.direction === "horizontal"

  return (
    <div
      class="size-full flex"
      style={{ "flex-direction": isHorizontal() ? "row" : "column" }}
    >
      <For each={props.terminals}>
        {(pty, index) => (
          <>
            <div
              class="relative overflow-hidden"
              style={{
                width: isHorizontal() ? `${index() === 0 ? splitSize() : 100 - splitSize()}%` : "100%",
                height: isHorizontal() ? "100%" : `${index() === 0 ? splitSize() : 100 - splitSize()}%`,
              }}
            >
              <Show when={pty.id} keyed>
                <Terminal
                  pty={pty}
                  onCleanup={props.onCleanup}
                  onConnectError={() => props.onClone(pty.id)}
                />
              </Show>
            </div>
            <Show when={index() === 0 && props.terminals.length > 1}>
              <div
                class="flex-shrink-0 bg-border-weak-base hover:bg-border-base transition-colors"
                style={{
                  width: isHorizontal() ? "4px" : "100%",
                  height: isHorizontal() ? "100%" : "4px",
                  cursor: isHorizontal() ? "col-resize" : "row-resize",
                }}
                onMouseDown={(e) => {
                  e.preventDefault()
                  const startX = e.clientX
                  const startY = e.clientY
                  const startSize = splitSize()
                  const targetEl = e.target as HTMLElement
                  const container = targetEl.parentElement
                  if (!container) return
                  
                  const handleMove = (moveE: MouseEvent) => {
                    if (isHorizontal()) {
                      const delta = moveE.clientX - startX
                      const containerWidth = container.clientWidth || 1
                      setSplitSize(Math.max(10, Math.min(90, startSize + (delta / containerWidth) * 100)))
                    } else {
                      const delta = moveE.clientY - startY
                      const containerHeight = container.clientHeight || 1
                      setSplitSize(Math.max(10, Math.min(90, startSize + (delta / containerHeight) * 100)))
                    }
                  }
                  
                  const handleUp = () => {
                    document.removeEventListener("mousemove", handleMove)
                    document.removeEventListener("mouseup", handleUp)
                  }
                  
                  document.addEventListener("mousemove", handleMove)
                  document.addEventListener("mouseup", handleUp)
                }}
              />
            </Show>
          </>
        )}
      </For>
    </div>
  )
}

export function TerminalPanel(props: {
  open: boolean
  height: number
  resize: (value: number) => void
  close: () => void
  terminal: ReturnType<typeof useTerminal>
  language: ReturnType<typeof useLanguage>
  command: ReturnType<typeof useCommand>
  handoff: () => string[]
  activeTerminalDraggable: () => string | undefined
  handleTerminalDragStart: (event: unknown) => void
  handleTerminalDragOver: (event: DragEvent) => void
  handleTerminalDragEnd: () => void
  onCloseTab: () => void
}) {
  const allTerminals = createMemo(() => props.terminal.all())
  const allSplits = createMemo(() => props.terminal.splits())

  const activeSplitGroup = createMemo(() => {
    const activeId = props.terminal.active()
    if (!activeId) return null
    const splits = allSplits()
    return splits.find((s) => s.terminals.includes(activeId)) || null
  })

  const splitTerminals = createMemo(() => {
    const split = activeSplitGroup()
    if (!split) return []
    return allTerminals().filter((t) => split.terminals.includes(t.id))
  })

  const nonSplitTerminals = createMemo(() => {
    const splits = allSplits()
    const splitIds = new Set(splits.flatMap((s) => s.terminals))
    return allTerminals().filter((t) => !splitIds.has(t.id))
  })

  return (
    <Show when={props.open}>
      <div
        id="terminal-panel"
        role="region"
        aria-label={props.language.t("terminal.title")}
        class="relative w-full flex flex-col shrink-0 border-t border-border-weak-base"
        style={{ height: `${props.height}px` }}
      >
        <ResizeHandle
          direction="vertical"
          size={props.height}
          min={100}
          max={window.innerHeight * 0.6}
          collapseThreshold={50}
          onResize={props.resize}
          onCollapse={props.close}
        />
        <Show
          when={props.terminal.ready()}
          fallback={
            <div class="flex flex-col h-full pointer-events-none">
              <div class="h-10 flex items-center gap-2 px-2 border-b border-border-weak-base bg-background-stronger overflow-hidden">
                <For each={props.handoff()}>
                  {(title) => (
                    <div class="px-2 py-1 rounded-md bg-surface-base text-14-regular text-text-weak truncate max-w-40">
                      {title}
                    </div>
                  )}
                </For>
                <div class="flex-1" />
                <div class="text-text-weak pr-2">
                  {props.language.t("common.loading")}
                  {props.language.t("common.loading.ellipsis")}
                </div>
              </div>
              <div class="flex-1 flex items-center justify-center text-text-weak">
                {props.language.t("terminal.loading")}
              </div>
            </div>
          }
        >
          <DragDropProvider
            onDragStart={props.handleTerminalDragStart}
            onDragEnd={props.handleTerminalDragEnd}
            onDragOver={props.handleTerminalDragOver}
            collisionDetector={closestCenter}
          >
            <DragDropSensors />
            <ConstrainDragYAxis />
            <div class="flex flex-col h-full">
              <Tabs
                variant="alt"
                value={props.terminal.active()}
                onChange={(id) => props.terminal.open(id)}
                class="!h-auto !flex-none"
              >
                <Tabs.List class="h-10">
                  <SortableProvider ids={allTerminals().map((t: LocalPTY) => t.id)}>
                    <For each={allTerminals()}>
                      {(pty) => (
                        <SortableTerminalTab
                          terminal={pty}
                          onClose={() => {
                            props.close()
                            props.onCloseTab()
                          }}
                        />
                      )}
                    </For>
                  </SortableProvider>
                  <div class="h-full flex items-center justify-center">
                    <TooltipKeybind
                      title={props.language.t("command.terminal.new")}
                      keybind={props.command.keybind("terminal.new")}
                      class="flex items-center"
                    >
                      <IconButton
                        icon="plus-small"
                        variant="ghost"
                        iconSize="large"
                        onClick={props.terminal.new}
                        aria-label={props.language.t("command.terminal.new")}
                      />
                    </TooltipKeybind>
                  </div>
                </Tabs.List>
              </Tabs>
              <div class="flex-1 min-h-0 relative">
                <Show when={activeSplitGroup()} keyed>
                  {(split) => (
                    <TerminalSplitContainer
                      split={split}
                      terminals={splitTerminals()}
                      activeId={props.terminal.active()}
                      onCleanup={props.terminal.update}
                      onClone={(id) => props.terminal.clone(id)}
                    />
                  )}
                </Show>
                <Show when={!activeSplitGroup()}>
                  <For each={nonSplitTerminals()}>
                    {(pty) => (
                      <div
                        id={`terminal-wrapper-${pty.id}`}
                        class="absolute inset-0"
                        style={{
                          display: props.terminal.active() === pty.id ? "block" : "none",
                        }}
                      >
                        <Show when={pty.id} keyed>
                          <Terminal
                            pty={pty}
                            onCleanup={props.terminal.update}
                            onConnectError={() => props.terminal.clone(pty.id)}
                          />
                        </Show>
                      </div>
                    )}
                  </For>
                </Show>
              </div>
            </div>
            <DragOverlay>
              <Show when={props.activeTerminalDraggable()}>
                {(draggedId) => {
                  const pty = createMemo(() => allTerminals().find((t: LocalPTY) => t.id === draggedId()))
                  return (
                    <Show when={pty()}>
                      {(t) => (
                        <div class="relative p-1 h-10 flex items-center bg-background-stronger text-14-regular">
                          {terminalTabLabel({
                            title: t().title,
                            titleNumber: t().titleNumber,
                            t: props.language.t as (
                              key: string,
                              vars?: Record<string, string | number | boolean>,
                            ) => string,
                          })}
                        </div>
                      )}
                    </Show>
                  )
                }}
              </Show>
            </DragOverlay>
          </DragDropProvider>
        </Show>
      </div>
    </Show>
  )
}
