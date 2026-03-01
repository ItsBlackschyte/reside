import { createSignal, type ParentProps } from "solid-js"
import { Dialog } from "@opencode-ai/ui/dialog"
import { TextField } from "@opencode-ai/ui/text-field"
import { Button } from "@opencode-ai/ui/button"
import { useDialog } from "@opencode-ai/ui/context/dialog"
import { useLanguage } from "@/context/language"

export interface DialogPromptOptions {
  title: string
  placeholder?: string
  value?: string
  confirm?: string
  cancel?: string
}

export function createDialogPrompt(dialog: ReturnType<typeof useDialog>) {
  return (options: DialogPromptOptions): Promise<string | null> => {
    return new Promise((resolve) => {
      dialog.show(() => {
        const language = useLanguage()
        const [value, setValue] = createSignal(options.value ?? "")

        const handleSubmit = () => {
          const result = value().trim()
          dialog.close()
          resolve(result || null)
        }

        const handleCancel = () => {
          dialog.close()
          resolve(null)
        }

        return (
          <Dialog.Overlay>
            <Dialog.Content>
              <Dialog.Header>
                <Dialog.Title>{options.title}</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body>
                <TextField
                  placeholder={options.placeholder}
                  value={value()}
                  onInput={setValue}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSubmit()
                    if (e.key === "Escape") handleCancel()
                  }}
                  autofocus
                />
              </Dialog.Body>
              <Dialog.Footer>
                <Button variant="ghost" onClick={handleCancel}>
                  {options.cancel ?? language.t("common.cancel")}
                </Button>
                <Button onClick={handleSubmit}>
                  {options.confirm ?? language.t("common.confirm")}
                </Button>
              </Dialog.Footer>
            </Dialog.Content>
          </Dialog.Overlay>
        )
      })
    })
  }
}

export interface DialogConfirmOptions {
  title: string
  description?: string
  confirm?: string
  cancel?: string
  destructive?: boolean
}

export function createDialogConfirm(dialog: ReturnType<typeof useDialog>) {
  return (options: DialogConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      dialog.show(() => {
        const language = useLanguage()

        const handleConfirm = () => {
          dialog.close()
          resolve(true)
        }

        const handleCancel = () => {
          dialog.close()
          resolve(false)
        }

        return (
          <Dialog.Overlay>
            <Dialog.Content>
              <Dialog.Header>
                <Dialog.Title>{options.title}</Dialog.Title>
              </Dialog.Header>
              {options.description && (
                <Dialog.Body>
                  <p class="text-13-regular text-text-weak">{options.description}</p>
                </Dialog.Body>
              )}
              <Dialog.Footer>
                <Button variant="ghost" onClick={handleCancel}>
                  {options.cancel ?? language.t("common.cancel")}
                </Button>
                <Button
                  variant={options.destructive ? "destructive" : "default"}
                  onClick={handleConfirm}
                >
                  {options.confirm ?? language.t("common.confirm")}
                </Button>
              </Dialog.Footer>
            </Dialog.Content>
          </Dialog.Overlay>
        )
      })
    })
  }
}
