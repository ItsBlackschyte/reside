import { createMemo, For, Show } from "solid-js"
import { Icon } from "@opencode-ai/ui/icon"
import { Button } from "@opencode-ai/ui/button"
import { DropdownMenu } from "@opencode-ai/ui/dropdown-menu"
import { useGit } from "@/context/git"
import { useLanguage } from "@/context/language"
import { useDialog } from "@opencode-ai/ui/context/dialog"
import { GitCommitDialog } from "./git-commit-dialog"

export function GitStatusBar() {
  const git = useGit()
  const language = useLanguage()
  const dialog = useDialog()

  const changeCount = createMemo(() => {
    const status = git.status()
    if (!status) return 0
    return status.length
  })

  const currentBranch = createMemo(() => git.currentBranch())

  const hasStagedFiles = createMemo(() => git.stagedFiles().length > 0)

  return (
    <Show when={currentBranch()}>
      <div class="shrink-0 flex items-center h-7 px-3 border-b border-border-weak-base bg-surface-base text-11-regular">
        <DropdownMenu>
          <DropdownMenu.Trigger
            as={(props: any) => (
              <button
                class="flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-surface-interactive-weak transition-colors"
                {...props}
              >
                <Icon name="branch" size="small" class="text-text-weak" />
                <span class="text-text-strong truncate max-w-32">{currentBranch()?.name}</span>
              </button>
            )}
          />
          <DropdownMenu.Content>
            <For each={git.branches()}>
              {(branch) => (
                <DropdownMenu.Item
                  selected={branch.current}
                  onSelect={() => !branch.current && git.checkout(branch.name)}
                >
                  <DropdownMenu.ItemLabel>
                    <div class="flex items-center gap-2">
                      <Show when={branch.current}>
                        <Icon name="check" size="small" class="text-text-weak" />
                      </Show>
                      <span class={branch.current ? "text-text-strong" : ""}>{branch.name}</span>
                    </div>
                  </DropdownMenu.ItemLabel>
                </DropdownMenu.Item>
              )}
            </For>
          </DropdownMenu.Content>
        </DropdownMenu>

        <Show when={changeCount() > 0}>
          <div class="flex items-center gap-1 ml-2">
            <span class="text-text-weak">•</span>
            <span class="text-yellow-500">{changeCount()}</span>
            <span class="text-text-weak">{language.t("git.changes").toLowerCase()}</span>
          </div>
        </Show>

        <div class="flex-1" />

        <Show when={hasStagedFiles()}>
          <Button
            variant="ghost"
            size="small"
            class="text-11-regular h-5 px-1.5"
            onClick={() =>
              dialog.show(() => <GitCommitDialog onCommit={git.commit} />)
            }
          >
            <Icon name="check" size="small" class="mr-1" />
            {language.t("git.commit")}
          </Button>
        </Show>

        <Show when={changeCount() > 0}>
          <Button
            variant="ghost"
            size="small"
            class="text-11-regular h-5 px-1.5"
            onClick={() => git.stageAll()}
          >
            <Icon name="plus" size="small" class="mr-1" />
            {language.t("git.stageAll")}
          </Button>
        </Show>
      </div>
    </Show>
  )
}
