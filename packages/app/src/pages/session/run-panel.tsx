import { createMemo, For, Show, createEffect, on } from "solid-js"
import { Tabs } from "@opencode-ai/ui/tabs"
import { ResizeHandle } from "@opencode-ai/ui/resize-handle"
import { IconButton } from "@opencode-ai/ui/icon-button"
import { Button } from "@opencode-ai/ui/button"
import { TooltipKeybind } from "@opencode-ai/ui/tooltip"
import { useTask, type TaskConfig, type TaskRun } from "@/context/task"
import { useLanguage } from "@/context/language"
import { useCommand } from "@/context/command"
import { createStore } from "solid-js/store"

function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  const minutes = Math.floor(seconds / 60)
  if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`
  }
  return `${seconds}s`
}

function TaskConfigItem(props: {
  config: TaskConfig
  onRun: (configId: string) => void
  running: boolean
}) {
  return (
    <div class="flex items-center justify-between px-3 py-2 hover:bg-surface-base rounded-md group">
      <div class="flex flex-col min-w-0 flex-1">
        <span class="text-14-regular truncate">{props.config.name}</span>
        <span class="text-12-regular text-text-weak truncate">{props.config.command}</span>
      </div>
      <IconButton
        icon="plus-small"
        variant="ghost"
        size="small"
        disabled={props.running}
        onClick={() => props.onRun(props.config.id)}
        aria-label="Run task"
      />
    </div>
  )
}

function TaskRunItem(props: {
  run: TaskRun
  onStop: (runId: string) => void
  onClear: (runId: string) => void
}) {
  const status = createMemo(() => {
    if (props.run.status === "running") return "running"
    if (props.run.exitCode === 0) return "success"
    return "failed"
  })

  const statusIcon = createMemo(() => {
    switch (status()) {
      case "running":
        return "loading"
      case "success":
        return "check"
      case "failed":
        return "x"
    }
  })

  const duration = createMemo(() => {
    if (props.run.status === "running") {
      return formatDuration(Date.now() - props.run.startedAt)
    }
    if (props.run.finishedAt) {
      return formatDuration(props.run.finishedAt - props.run.startedAt)
    }
    return ""
  })

  return (
    <div class="flex items-center justify-between px-3 py-2 hover:bg-surface-base rounded-md group">
      <div class="flex items-center gap-2 min-w-0 flex-1">
        <div
          classList={{
            "text-text-weak": status() === "running",
            "text-success": status() === "success",
            "text-error": status() === "failed",
          }}
        >
          <Show when={status() === "running"} fallback={<span class="text-14-regular">{statusIcon()}</span>}>
            <span class="animate-spin">⏳</span>
          </Show>
        </div>
        <div class="flex flex-col min-w-0 flex-1">
          <span class="text-14-regular truncate">{props.run.name}</span>
          <span class="text-12-regular text-text-weak">{duration()}</span>
        </div>
      </div>
      <div class="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <Show when={props.run.status === "running"}>
          <IconButton
            icon="stop"
            variant="ghost"
            size="small"
            onClick={() => props.onStop(props.run.id)}
            aria-label="Stop task"
          />
        </Show>
        <Show when={props.run.status === "exited"}>
          <IconButton
            icon="close-small"
            variant="ghost"
            size="small"
            onClick={() => props.onClear(props.run.id)}
            aria-label="Clear task"
          />
        </Show>
      </div>
    </div>
  )
}

export function RunPanel(props: {
  open: boolean
  height: number
  resize: (value: number) => void
  close: () => void
  task: ReturnType<typeof useTask>
  language: ReturnType<typeof useLanguage>
  command: ReturnType<typeof useCommand>
}) {
  const [store, setStore] = createStore({
    tab: "configs" as "configs" | "runs",
  })

  createEffect(
    on(
      () => props.open,
      (open) => {
        if (open) {
          props.task.loadConfigs()
        }
      },
    ),
  )

  const hasRunningTasks = createMemo(() => props.task.runs().some((r) => r.status === "running"))

  const groupedConfigs = createMemo(() => {
    const configs = props.task.configs()
    const groups = new Map<string, TaskConfig[]>()
    for (const config of configs) {
      const group = config.group ?? "Other"
      const existing = groups.get(group)
      if (existing) {
        existing.push(config)
      } else {
        groups.set(group, [config])
      }
    }
    return groups
  })

  return (
    <Show when={props.open}>
      <div
        id="run-panel"
        role="region"
        aria-label={props.language.t("run.title")}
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
        <div class="flex flex-col h-full">
          <Tabs
            variant="alt"
            value={store.tab}
            onChange={(value) => setStore("tab", value as "configs" | "runs")}
            class="!h-auto !flex-none"
          >
            <Tabs.List class="h-10">
              <Tabs.Trigger value="configs" class="flex items-center gap-1.5">
                {props.language.t("run.tab.tasks")}
              </Tabs.Trigger>
              <Tabs.Trigger value="runs" class="flex items-center gap-1.5">
                {props.language.t("run.tab.history")}
                <Show when={props.task.runs().length > 0}>
                  <span class="text-xs text-text-weak">({props.task.runs().length})</span>
                </Show>
              </Tabs.Trigger>
              <div class="flex-1" />
              <TooltipKeybind
                title={props.language.t("run.refresh")}
                keybind={props.command.keybind("task.refresh")}
                class="flex items-center"
              >
                <IconButton
                  icon="arrow-down-to-line"
                  variant="ghost"
                  iconSize="large"
                  onClick={() => props.task.refresh()}
                  aria-label={props.language.t("run.refresh")}
                  disabled={props.task.loading()}
                />
              </TooltipKeybind>
            </Tabs.List>
          </Tabs>
          <div class="flex-1 min-h-0 overflow-auto">
            <Show when={store.tab === "configs"}>
              <Show
                when={props.task.configs().length > 0}
                fallback={
                  <div class="flex flex-col items-center justify-center h-full text-text-weak">
                    <span class="text-14-regular">{props.language.t("run.noTasks")}</span>
                  </div>
                }
              >
                <For each={Array.from(groupedConfigs().entries())}>
                  {([group, configs]) => (
                    <div class="py-1">
                      <div class="px-3 py-1 text-12-regular text-text-weak font-medium">{group}</div>
                      <For each={configs}>
                        {(config) => (
                          <TaskConfigItem
                            config={config}
                            onRun={(id) => props.task.run(id)}
                            running={hasRunningTasks()}
                          />
                        )}
                      </For>
                    </div>
                  )}
                </For>
              </Show>
            </Show>
            <Show when={store.tab === "runs"}>
              <Show
                when={props.task.runs().length > 0}
                fallback={
                  <div class="flex flex-col items-center justify-center h-full text-text-weak">
                    <span class="text-14-regular">{props.language.t("run.noHistory")}</span>
                  </div>
                }
              >
                <For each={props.task.runs()}>
                  {(run) => (
                    <TaskRunItem
                      run={run}
                      onStop={(id) => props.task.stop(id)}
                      onClear={(id) => props.task.clear(id)}
                    />
                  )}
                </For>
              </Show>
            </Show>
          </div>
        </div>
      </div>
    </Show>
  )
}
