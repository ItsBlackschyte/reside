import { useDialog } from "@opencode-ai/ui/context/dialog"
import { Dialog } from "@opencode-ai/ui/dialog"
import { FileIcon } from "@opencode-ai/ui/file-icon"
import { Checkbox } from "@opencode-ai/ui/checkbox"
import { Button } from "@opencode-ai/ui/button"
import { getDirectory, getFilename } from "@opencode-ai/util/path"
import { useParams } from "@solidjs/router"
import { createMemo, createSignal, For, Show } from "solid-js"
import { useFile } from "@/context/file"
import { useLanguage } from "@/context/language"
import { useSDK } from "@/context/sdk"
import { Code } from "@opencode-ai/ui/code"

export function DialogContextBuilder(props: {
  onAddFiles: (paths: string[]) => void
}) {
  const language = useLanguage()
  const file = useFile()
  const dialog = useDialog()
  const params = useParams()
  const sdk = useSDK()
  const [selected, setSelected] = createSignal<Set<string>>(new Set())
  const [previewPath, setPreviewPath] = createSignal<string | null>(null)
  const [previewContent, setPreviewContent] = createSignal<string>("")
  const [previewLoading, setPreviewLoading] = createSignal(false)

  const files = createMemo(() => {
    const nodes = file.tree.children("")
    return nodes
      .filter((node) => node.type === "file")
      .map((node) => node.path)
      .sort((a, b) => a.localeCompare(b))
  })

  const toggleFile = (path: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(path)) {
        next.delete(path)
      } else {
        next.add(path)
      }
      return next
    })
  }

  const selectAll = () => {
    setSelected(new Set(files()))
  }

  const deselectAll = () => {
    setSelected(new Set<string>())
  }

  const handleAdd = () => {
    props.onAddFiles(Array.from(selected()))
    dialog.close()
  }

  const selectedCount = () => selected().size

  const estimateTokens = (text: string) => Math.ceil(text.length / 4)

  const estimatedContextSize = createMemo(() => {
    let total = 0
    for (const path of selected()) {
      const content = previewPath() === path ? previewContent() : ""
      if (content) {
        total += estimateTokens(content)
      }
    }
    return total
  })

  const loadPreview = async (path: string) => {
    setPreviewPath(path)
    setPreviewLoading(true)
    setPreviewContent("")
    try {
      const result = await sdk.client.file.read({ path })
      if (result.data?.content) {
        setPreviewContent(result.data.content.slice(0, 2000))
      }
    } catch (e) {
      console.error("Failed to load preview", e)
      setPreviewContent("")
    } finally {
      setPreviewLoading(false)
    }
  }

  return (
    <Dialog class="pt-3 pb-0 !max-h-[600px] !w-[700px]" transition>
      <div class="flex">
        <div class="flex-1 flex flex-col border-r border-border-weak-base">
          <div class="px-4 pb-3 border-b border-border-weak-base">
            <div class="text-14-medium text-text-strong mb-1">
              {language.t("context.builder.title")}
            </div>
            <div class="text-12-regular text-text-weak">
              {language.t("context.builder.description")}
            </div>
          </div>

          <div class="px-4 py-2 flex items-center justify-between border-b border-border-weak-base bg-surface-base">
            <div class="text-12-regular text-text-weak">
              {selectedCount()} {language.t("context.builder.selected")}
              <Show when={estimatedContextSize() > 0}>
                {" "}&bull; ~{estimatedContextSize().toLocaleString()} tokens
              </Show>
            </div>
            <div class="flex gap-2">
              <Button variant="ghost" size="small" onClick={selectAll}>
                {language.t("context.builder.selectAll")}
              </Button>
              <Button variant="ghost" size="small" onClick={deselectAll}>
                {language.t("context.builder.deselectAll")}
              </Button>
            </div>
          </div>

          <div class="flex-1 overflow-y-auto max-h-80">
            <For each={files()}>
              {(filePath) => (
                <div
                  class="flex items-center gap-3 px-4 py-2 hover:bg-surface-interactive-weak cursor-pointer"
                  classList={{ "bg-surface-interactive-weak": previewPath() === filePath }}
                  onClick={() => toggleFile(filePath)}
                  onMouseEnter={() => loadPreview(filePath)}
                >
                  <Checkbox
                    checked={selected().has(filePath)}
                    onChange={() => toggleFile(filePath)}
                  />
                  <FileIcon node={{ path: filePath, type: "file" }} class="shrink-0 size-4" />
                  <div class="flex items-center text-13-regular min-w-0">
                    <span class="text-text-weak whitespace-nowrap overflow-hidden overflow-ellipsis truncate min-w-0">
                      {getDirectory(filePath)}
                    </span>
                    <span class="text-text-strong whitespace-nowrap">{getFilename(filePath)}</span>
                  </div>
                </div>
              )}
            </For>
          </div>
        </div>

        <div class="w-72 flex flex-col bg-surface-base">
          <div class="px-3 py-2 border-b border-border-weak-base text-12-medium text-text-weak">
            {language.t("context.builder.preview")}
          </div>
          <div class="flex-1 overflow-auto p-3">
            <Show
              when={previewPath()}
              fallback={
                <div class="text-12-regular text-text-weak text-center py-8">
                  {language.t("context.builder.previewHint")}
                </div>
              }
            >
              <Show when={!previewLoading()} fallback={
                <div class="text-12-regular text-text-weak text-center py-8">
                  {language.t("common.loading")}
                </div>
              }>
                <Code
                  file={{ name: previewPath()!, contents: previewContent() }}
                  class="text-11-regular"
                  overflow="wrap"
                />
              </Show>
            </Show>
          </div>
        </div>
      </div>

      <div class="px-4 py-3 border-t border-border-weak-base flex justify-end gap-2">
        <Button variant="ghost" onClick={() => dialog.close()}>
          {language.t("common.cancel")}
        </Button>
        <Button variant="primary" onClick={handleAdd} disabled={selectedCount() === 0}>
          {language.t("context.builder.add")} ({selectedCount()})
        </Button>
      </div>
    </Dialog>
  )
}
