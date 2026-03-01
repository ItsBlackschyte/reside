export type DiffKind = "add" | "del" | "mix" | undefined

export function getDiffKindColor(kind: DiffKind): string | undefined {
  if (!kind) return undefined
  switch (kind) {
    case "add":
      return "color: var(--icon-diff-add-base)"
    case "del":
      return "color: var(--icon-diff-delete-base)"
    case "mix":
      return "color: var(--icon-warning-active)"
    default:
      return undefined
  }
}

export function getDiffKindBg(kind: DiffKind): string | undefined {
  if (!kind) return undefined
  switch (kind) {
    case "add":
      return "background: var(--diff-add-base)"
    case "del":
      return "background: var(--diff-delete-base)"
    case "mix":
      return "background: var(--warning-active)"
    default:
      return undefined
  }
}
