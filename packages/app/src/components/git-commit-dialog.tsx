import { createSignal, Show } from "solid-js"
import { Button } from "@opencode-ai/ui/button"
import { Dialog } from "@opencode-ai/ui/dialog"
import { useLanguage } from "@/context/language"
import { useDialog } from "@opencode-ai/ui/context/dialog"
import { useGit } from "@/context/git"

export function GitCommitDialog(props: {
  onCommit: (message: string) => Promise<string | undefined>
}) {
  const language = useLanguage()
  const dialog = useDialog()
  const git = useGit()
  const [message, setMessage] = createSignal("")
  const [committing, setCommitting] = createSignal(false)

  const stagedCount = () => git.stagedFiles().length

  const handleSubmit = async (e: Event) => {
    e.preventDefault()
    const msg = message().trim()
    if (!msg) return

    setCommitting(true)
    try {
      await props.onCommit(msg)
      dialog.close()
    } finally {
      setCommitting(false)
    }
  }

  return (
    <Dialog class="pt-3 pb-0 !max-w-md" transition>
      <form onSubmit={handleSubmit}>
        <div class="px-4 pb-3 border-b border-border-weak-base">
          <div class="text-14-medium text-text-strong mb-1">
            {language.t("git.commit")}
          </div>
          <div class="text-12-regular text-text-weak">
            {stagedCount()} {language.t("git.staged").toLowerCase()} {language.t("git.changes").toLowerCase()}
          </div>
        </div>

        <div class="px-4 py-3">
          <textarea
            value={message()}
            onInput={(e) => setMessage(e.currentTarget.value)}
            placeholder={language.t("git.commitPlaceholder")}
            class="w-full h-24 px-3 py-2 text-13-regular bg-surface-base border border-border-weak-base rounded-md resize-none outline-none focus:border-border-base placeholder:text-text-weak"
            autofocus
          />
        </div>

        <div class="px-4 py-3 border-t border-border-weak-base flex justify-end gap-2">
          <Button variant="ghost" type="button" onClick={() => dialog.close()}>
            {language.t("common.cancel")}
          </Button>
          <Button
            variant="primary"
            type="submit"
            disabled={!message().trim() || committing()}
          >
            {committing() ? language.t("common.loading") : language.t("git.commit")}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
