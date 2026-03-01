import { For, Show, createMemo } from "solid-js"
import { Icon } from "@opencode-ai/ui/icon"
import { Button } from "@opencode-ai/ui/button"
import { FileIcon } from "@opencode-ai/ui/file-icon"
import { useGit, type GitStatusFile } from "@/context/git"
import { useLanguage } from "@/context/language"
import { getFilename, getDirectory } from "@opencode-ai/util/path"

function StatusFileItem(props: {
  file: GitStatusFile
  onStage?: () => void
  onUnstage?: () => void
  onDiscard?: () => void
}) {
  const statusColor = () => {
    switch (props.file.status) {
      case "added":
      case "untracked":
        return "text-green-500"
      case "modified":
        return "text-yellow-500"
      case "deleted":
        return "text-red-500"
      default:
        return "text-text-weak"
    }
  }

  const statusLabel = () => {
    switch (props.file.status) {
      case "added":
        return "A"
      case "modified":
        return "M"
      case "deleted":
        return "D"
      case "untracked":
        return "U"
      default:
        return "?"
    }
  }

  return (
    <div class="flex items-center gap-2 px-3 py-1.5 hover:bg-surface-interactive-weak group">
      <span class={`text-11-medium ${statusColor()} w-4 text-center`}>{statusLabel()}</span>
      <FileIcon node={{ path: props.file.path, type: "file" }} class="shrink-0 size-4" />
      <div class="flex-1 min-w-0">
        <span class="text-13-regular text-text-strong truncate">{getFilename(props.file.path)}</span>
        <Show when={getDirectory(props.file.path)}>
          <span class="text-11-regular text-text-weak ml-1 truncate">{getDirectory(props.file.path)}</span>
        </Show>
      </div>
      <div class="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <Show when={!props.file.staged && props.onStage}>
          <Button variant="ghost" size="small" onClick={props.onStage}>
            <Icon name="plus" size="small" />
          </Button>
        </Show>
        <Show when={props.file.staged && props.onUnstage}>
          <Button variant="ghost" size="small" onClick={props.onUnstage}>
            <Icon name="close" size="small" />
          </Button>
        </Show>
        <Show when={!props.file.staged && props.onDiscard}>
          <Button variant="ghost" size="small" onClick={props.onDiscard}>
            <Icon name="close" size="small" />
          </Button>
        </Show>
      </div>
    </div>
  )
}

export function GitStatusPanel() {
  const git = useGit()
  const language = useLanguage()

  const staged = () => git.stagedFiles()
  const unstaged = () => git.unstagedFiles()

  return (
    <div class="flex flex-col h-full">
      <Show when={staged().length > 0}>
        <div class="border-b border-border-weak-base">
          <div class="flex items-center justify-between px-3 py-2 bg-surface-base">
            <span class="text-12-medium text-text-weak">
              {language.t("git.staged")} ({staged().length})
            </span>
            <Button
              variant="ghost"
              size="small"
              onClick={() => git.unstageAll()}
            >
              {language.t("git.unstageAll")}
            </Button>
          </div>
          <For each={staged()}>
            {(file) => (
              <StatusFileItem
                file={file}
                onUnstage={() => git.unstage(file.path)}
              />
            )}
          </For>
        </div>
      </Show>

      <Show when={unstaged().length > 0}>
        <div class="flex-1 overflow-y-auto">
          <div class="flex items-center justify-between px-3 py-2 bg-surface-base sticky top-0">
            <span class="text-12-medium text-text-weak">
              {language.t("git.changes")} ({unstaged().length})
            </span>
            <Button
              variant="ghost"
              size="small"
              onClick={() => git.stageAll()}
            >
              {language.t("git.stageAll")}
            </Button>
          </div>
          <For each={unstaged()}>
            {(file) => (
              <StatusFileItem
                file={file}
                onStage={() => git.stage(file.path)}
                onDiscard={() => git.discard(file.path)}
              />
            )}
          </For>
        </div>
      </Show>

      <Show when={staged().length === 0 && unstaged().length === 0}>
        <div class="flex-1 flex items-center justify-center text-text-weak text-14-regular">
          {language.t("git.noChanges")}
        </div>
      </Show>
    </div>
  )
}
