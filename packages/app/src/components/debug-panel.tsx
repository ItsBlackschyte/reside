import { For, Show, createMemo } from "solid-js"
import { Icon } from "@opencode-ai/ui/icon"
import { Button } from "@opencode-ai/ui/button"
import { FileIcon } from "@opencode-ai/ui/file-icon"
import { useDebug, type DebugStackFrame, type DebugVariable } from "@/context/debug"
import { useLanguage } from "@/context/language"
import { getFilename, getDirectory } from "@opencode-ai/util/path"

function StackFrameItem(props: {
  frame: DebugStackFrame
  selected: boolean
  onClick: () => void
}) {
  return (
    <div
      class="flex items-center gap-2 px-3 py-1.5 cursor-pointer hover:bg-surface-interactive-weak"
      classList={{ "bg-surface-interactive-weak": props.selected }}
      onClick={props.onClick}
    >
      <Icon name="code" size="small" class="text-text-weak shrink-0" />
      <div class="flex-1 min-w-0">
        <div class="text-13-regular text-text-strong truncate">{props.frame.name}</div>
        <Show when={props.frame.source}>
          <div class="text-11-regular text-text-weak truncate">
            {props.frame.source?.name ?? ""}:{props.frame.line}
          </div>
        </Show>
      </div>
    </div>
  )
}

function VariableItem(props: {
  variable: DebugVariable
  depth?: number
}) {
  const depth = () => props.depth ?? 0

  return (
    <div
      class="flex items-center gap-2 px-3 py-0.5"
      style={{ "padding-left": `${12 + depth() * 16}px` }}
    >
      <span class="text-13-regular text-blue-400">{props.variable.name}</span>
      <span class="text-13-regular text-text-weak">=</span>
      <span class="text-13-regular text-text-strong truncate">{props.variable.value}</span>
      <Show when={props.variable.type}>
        <span class="text-11-regular text-text-weak truncate">({props.variable.type})</span>
      </Show>
    </div>
  )
}

function BreakpointItem(props: {
  breakpoint: { id: string; file: string; line: number; verified: boolean }
  onRemove: () => void
}) {
  return (
    <div class="flex items-center gap-2 px-3 py-1 group hover:bg-surface-interactive-weak">
      <Show
        when={props.breakpoint.verified}
        fallback={<Icon name="close" size="small" class="text-red-400" />}
      >
        <Icon name="check" size="small" class="text-green-400" />
      </Show>
      <FileIcon node={{ path: props.breakpoint.file, type: "file" }} class="shrink-0 size-4" />
      <div class="flex-1 min-w-0">
        <span class="text-13-regular text-text-strong truncate">{getFilename(props.breakpoint.file)}</span>
        <span class="text-11-regular text-text-weak ml-1">:{props.breakpoint.line}</span>
      </div>
      <Button
        variant="ghost"
        size="small"
        class="opacity-0 group-hover:opacity-100"
        onClick={props.onRemove}
      >
        <Icon name="close" size="small" />
      </Button>
    </div>
  )
}

export function DebugPanel() {
  const debug = useDebug()
  const language = useLanguage()

  const hasStackFrames = createMemo(() => debug.stackFrames()?.length ?? 0 > 0)
  const hasVariables = createMemo(() => debug.variables()?.length ?? 0 > 0)
  const hasBreakpoints = createMemo(() => debug.breakpoints()?.length ?? 0 > 0)

  return (
    <div class="flex flex-col h-full">
      <Show when={debug.active()}>
        <div class="shrink-0 flex items-center gap-1 px-3 py-2 border-b border-border-weak-base bg-surface-base">
          <Button variant="ghost" size="small" onClick={() => debug.continueExecution()}>
            <Icon name="arrow-right" size="small" />
          </Button>
          <Button variant="ghost" size="small" onClick={() => debug.stepOver()}>
            <Icon name="arrow-down-to-line" size="small" />
          </Button>
          <Button variant="ghost" size="small" onClick={() => debug.stepInto()}>
            <Icon name="arrow-down-to-line" size="small" class="rotate-[-45deg]" />
          </Button>
          <Button variant="ghost" size="small" onClick={() => debug.stepOut()}>
            <Icon name="arrow-down-to-line" size="small" class="rotate-[45deg]" />
          </Button>
          <div class="flex-1" />
          <Button variant="ghost" size="small" onClick={() => debug.stopDebugging()}>
            <Icon name="stop" size="small" class="text-red-400" />
          </Button>
        </div>
      </Show>

      <Show when={hasStackFrames()}>
        <div class="border-b border-border-weak-base">
          <div class="px-3 py-1.5 bg-surface-base text-12-medium text-text-weak">
            {language.t("debug.callStack")}
          </div>
          <div class="max-h-40 overflow-y-auto">
            <For each={debug.stackFrames()}>
              {(frame) => (
                <StackFrameItem
                  frame={frame}
                  selected={debug.currentFrameId() === frame.id}
                  onClick={() => debug.selectFrame(frame.id)}
                />
              )}
            </For>
          </div>
        </div>
      </Show>

      <Show when={hasVariables()}>
        <div class="border-b border-border-weak-base">
          <div class="px-3 py-1.5 bg-surface-base text-12-medium text-text-weak">
            {language.t("debug.variables")}
          </div>
          <div class="max-h-48 overflow-y-auto">
            <For each={debug.variables()}>
              {(variable) => <VariableItem variable={variable} />}
            </For>
          </div>
        </div>
      </Show>

      <div class="flex-1 overflow-y-auto">
        <div class="px-3 py-1.5 bg-surface-base text-12-medium text-text-weak sticky top-0">
          {language.t("debug.breakpoints")} ({debug.breakpoints()?.length ?? 0})
        </div>
        <Show
          when={hasBreakpoints()}
          fallback={
            <div class="px-3 py-4 text-13-regular text-text-weak text-center">
              {language.t("debug.noBreakpoints")}
            </div>
          }
        >
          <For each={debug.breakpoints()}>
            {(bp) => (
              <BreakpointItem
                breakpoint={bp}
                onRemove={() => debug.removeBreakpoint(bp.id)}
              />
            )}
          </For>
        </Show>
      </div>
    </div>
  )
}
