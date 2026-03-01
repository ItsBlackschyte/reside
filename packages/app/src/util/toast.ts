import { useNotification } from "@/context/notification"
import { useLanguage } from "@/context/language"

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  if (typeof err === "string") return err
  return String(err)
}

export function useToast() {
  const notification = useNotification()
  const language = useLanguage()

  return {
    success: (title: string, description?: string) => {
      notification.show({
        type: "success",
        title,
        description,
      })
    },
    error: (title: string, err?: unknown) => {
      notification.show({
        type: "error",
        title,
        description: err ? errorMessage(err) : undefined,
      })
    },
    warning: (title: string, description?: string) => {
      notification.show({
        type: "warning",
        title,
        description,
      })
    },
    info: (title: string, description?: string) => {
      notification.show({
        type: "info",
        title,
        description,
      })
    },
    requestFailed: (err: unknown) => {
      notification.show({
        type: "error",
        title: language.t("common.requestFailed"),
        description: errorMessage(err),
      })
    },
  }
}
