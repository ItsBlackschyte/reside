import { useFile } from "@/context/file"
import { Collapsible } from "@opencode-ai/ui/collapsible"
import { ContextMenu } from "@opencode-ai/ui/context-menu"
import { Dialog } from "@opencode-ai/ui/dialog"
import { FileIcon } from "@opencode-ai/ui/file-icon"
import { Icon } from "@opencode-ai/ui/icon"
import { Button } from "@opencode-ai/ui/button"
import { TextField } from "@opencode-ai/ui/text-field"
import { Tooltip } from "@opencode-ai/ui/tooltip"
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  Match,
  on,
  onMount,
  Show,
  splitProps,
  Switch,
  untrack,
  type ComponentProps,
  type ParentProps,
} from "solid-js"
import { Dynamic } from "solid-js/web"
import type { FileNode } from "@opencode-ai/sdk/v2"
import { useDialog } from "@opencode-ai/ui/context/dialog"
import { useLanguage } from "@/context/language"

export type CreatingItem = {
  type: "file" | "folder"
  parentPath: string
} | null

function pathToFileUrl(filepath: string): string {
  const encodedPath = filepath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/")
  return `file://${encodedPath}`
}

type Kind = "add" | "del" | "mix"

type Filter = {
  files: Set<string>
  dirs: Set<string>
}

export function shouldListRoot(input: { level: number; dir?: { loaded?: boolean; loading?: boolean } }) {
  if (input.level !== 0) return false
  if (input.dir?.loaded) return false
  if (input.dir?.loading) return false
  return true
}

export function shouldListExpanded(input: {
  level: number
  dir?: { expanded?: boolean; loaded?: boolean; loading?: boolean }
}) {
  if (input.level === 0) return false
  if (!input.dir?.expanded) return false
  if (input.dir.loaded) return false
  if (input.dir.loading) return false
  return true
}

export function dirsToExpand(input: {
  level: number
  filter?: { dirs: Set<string> }
  expanded: (dir: string) => boolean
}) {
  if (input.level !== 0) return []
  if (!input.filter) return []
  return [...input.filter.dirs].filter((dir) => !input.expanded(dir))
}

export default function FileTree(props: {
  path: string
  class?: string
  nodeClass?: string
  active?: string
  level?: number
  allowed?: readonly string[]
  modified?: readonly string[]
  kinds?: ReadonlyMap<string, Kind>
  draggable?: boolean
  tooltip?: boolean
  onFileClick?: (file: FileNode) => void
  selectedFolder?: string
  onFolderSelect?: (path: string) => void
  creatingItem?: CreatingItem
  onCreateSubmit?: (name: string, type: "file" | "folder") => void
  onCreateCancel?: () => void

  _filter?: Filter
  _marks?: Set<string>
  _deeps?: Map<string, number>
  _kinds?: ReadonlyMap<string, Kind>
}) {
  const file = useFile()
  const dialog = useDialog()
  const language = useLanguage()
  const level = props.level ?? 0
  const draggable = () => props.draggable ?? true
  const tooltip = () => props.tooltip ?? true

  const filter = createMemo(() => {
    if (props._filter) return props._filter

    const allowed = props.allowed
    if (!allowed) return

    const files = new Set(allowed)
    const dirs = new Set<string>()

    for (const item of allowed) {
      const parts = item.split("/")
      const parents = parts.slice(0, -1)
      for (const [idx] of parents.entries()) {
        const dir = parents.slice(0, idx + 1).join("/")
        if (dir) dirs.add(dir)
      }
    }

    return { files, dirs }
  })

  const marks = createMemo(() => {
    if (props._marks) return props._marks

    const out = new Set<string>()
    for (const item of props.modified ?? []) out.add(item)
    for (const item of props.kinds?.keys() ?? []) out.add(item)
    if (out.size === 0) return
    return out
  })

  const kinds = createMemo(() => {
    if (props._kinds) return props._kinds
    return props.kinds
  })

  const deeps = createMemo(() => {
    if (props._deeps) return props._deeps

    const out = new Map<string, number>()

    const visit = (dir: string, lvl: number): number => {
      const expanded = file.tree.state(dir)?.expanded ?? false
      if (!expanded) return -1

      const nodes = file.tree.children(dir)
      const max = nodes.reduce((max, node) => {
        if (node.type !== "directory") return max
        const open = file.tree.state(node.path)?.expanded ?? false
        if (!open) return max
        return Math.max(max, visit(node.path, lvl + 1))
      }, lvl)

      out.set(dir, max)
      return max
    }

    visit(props.path, level - 1)
    return out
  })

  createEffect(() => {
    const current = filter()
    const dirs = dirsToExpand({
      level,
      filter: current,
      expanded: (dir) => untrack(() => file.tree.state(dir)?.expanded) ?? false,
    })
    for (const dir of dirs) file.tree.expand(dir)
  })

  createEffect(
    on(
      () => props.path,
      (path) => {
        const dir = untrack(() => file.tree.state(path))
        if (!shouldListRoot({ level, dir })) return
        void file.tree.list(path)
      },
      { defer: false },
    ),
  )

  createEffect(() => {
    const dir = file.tree.state(props.path)
    if (!shouldListExpanded({ level, dir })) return
    void file.tree.list(props.path)
  })

  const trimName = (value: string) => value.trim().replace(/^\/+/, "")

  const joinPath = (dir: string, name: string) => {
    if (!dir) return name
    return `${dir}/${name}`
  }

  const getParent = (path: string) => {
    const idx = path.lastIndexOf("/")
    if (idx === -1) return ""
    return path.slice(0, idx)
  }

  const showInput = (input: {
    title: string
    placeholder?: string
    value?: string
    confirm: string
    onSubmit: (value: string) => void | Promise<void>
  }) => {
    dialog.show(() => {
      const [value, setValue] = createSignal(input.value ?? "")
      const submit = async (event?: Event) => {
        if (event) event.preventDefault()
        const next = trimName(value())
        if (!next) return
        await input.onSubmit(next)
        dialog.close()
      }

      return (
        <Dialog title={input.title} class="w-full max-w-[420px] mx-auto">
          <form onSubmit={submit} class="flex flex-col gap-4 p-6 pt-0">
            <TextField
              autofocus
              type="text"
              label={input.title}
              hideLabel
              placeholder={input.placeholder}
              value={value()}
              onChange={(next) => setValue(next)}
            />
            <div class="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={dialog.close}>
                {language.t("common.cancel")}
              </Button>
              <Button type="submit" variant="primary">
                {input.confirm}
              </Button>
            </div>
          </form>
        </Dialog>
      )
    })
  }

  const showDelete = (input: { name: string; onConfirm: () => void | Promise<void> }) => {
    dialog.show(() => {
      const submit = async (event?: Event) => {
        if (event) event.preventDefault()
        await input.onConfirm()
        dialog.close()
      }

      return (
        <Dialog title={language.t("fileTree.dialog.delete.title")} class="w-full max-w-[420px] mx-auto">
          <form onSubmit={submit} class="flex flex-col gap-4 p-6 pt-0">
            <div class="text-13-regular text-text-weak">
              {language.t("fileTree.dialog.delete.description", { name: input.name })}
            </div>
            <div class="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={dialog.close}>
                {language.t("common.cancel")}
              </Button>
              <Button type="submit" variant="primary">
                {language.t("fileTree.dialog.delete.confirm")}
              </Button>
            </div>
          </form>
        </Dialog>
      )
    })
  }

  const nodes = createMemo(() => {
    const nodes = file.tree.children(props.path)
    const current = filter()
    if (!current) return nodes

    const leaf = (path: string) => {
      const idx = path.lastIndexOf("/")
      return idx === -1 ? path : path.slice(idx + 1)
    }

    const out = nodes.filter((node) => {
      if (node.type === "file") return current.files.has(node.path)
      return current.dirs.has(node.path)
    })

    const seen = new Set(out.map((node) => node.path))

    for (const dir of current.dirs) {
      if (getParent(dir) !== props.path) continue
      if (seen.has(dir)) continue
      out.push({
        name: leaf(dir),
        path: dir,
        absolute: dir,
        type: "directory",
        ignored: false,
      })
      seen.add(dir)
    }

    for (const item of current.files) {
      if (getParent(item) !== props.path) continue
      if (seen.has(item)) continue
      out.push({
        name: leaf(item),
        path: item,
        absolute: item,
        type: "file",
        ignored: false,
      })
      seen.add(item)
    }

    return out.toSorted((a, b) => {
      if (a.type !== b.type) {
        return a.type === "directory" ? -1 : 1
      }
      return a.name.localeCompare(b.name)
    })
  })

  let inputRef: HTMLInputElement | undefined
  const [inputValue, setInputValue] = createSignal("")

  const showCreateInput = createMemo(() => {
    const item = props.creatingItem
    if (!item) return false
    return item.parentPath === props.path
  })

  createEffect(() => {
    if (showCreateInput()) {
      setInputValue("")
      setTimeout(() => inputRef?.focus(), 0)
    }
  })

  const handleCreateSubmit = () => {
    const name = inputValue().trim()
    if (!name) {
      props.onCreateCancel?.()
      return
    }
    const item = props.creatingItem
    if (item) {
      props.onCreateSubmit?.(name, item.type)
    }
  }

  const handleCreateKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault()
      handleCreateSubmit()
    }
    if (e.key === "Escape") {
      props.onCreateCancel?.()
    }
  }

  const Node = (
    p: ParentProps &
      ComponentProps<"div"> &
      ComponentProps<"button"> & {
        node: FileNode
        as?: "div" | "button"
      },
  ) => {
    const [local, rest] = splitProps(p, ["node", "as", "children", "class", "classList"])
    return (
      <Dynamic
        component={local.as ?? "div"}
        classList={{
          "w-full min-w-0 h-6 flex items-center justify-start gap-x-1.5 rounded-md px-1.5 py-0 text-left hover:bg-surface-raised-base-hover active:bg-surface-base-active transition-colors cursor-pointer": true,
          "bg-surface-base-active": local.node.path === props.active,
          "bg-surface-raised-base": local.node.type === "directory" && local.node.path === props.selectedFolder,
          ...(local.classList ?? {}),
          [local.class ?? ""]: !!local.class,
          [props.nodeClass ?? ""]: !!props.nodeClass,
        }}
        style={`padding-left: ${Math.max(0, 8 + level * 12 - (local.node.type === "file" ? 24 : 4))}px`}
        draggable={draggable()}
        onDragStart={(e: DragEvent) => {
          if (!draggable()) return
          e.dataTransfer?.setData("text/plain", `file:${local.node.path}`)
          e.dataTransfer?.setData("text/uri-list", pathToFileUrl(local.node.path))
          if (e.dataTransfer) e.dataTransfer.effectAllowed = "copy"

          const dragImage = document.createElement("div")
          dragImage.className =
            "flex items-center gap-x-2 px-2 py-1 bg-surface-raised-base rounded-md border border-border-base text-12-regular text-text-strong"
          dragImage.style.position = "absolute"
          dragImage.style.top = "-1000px"

          const icon =
            (e.currentTarget as HTMLElement).querySelector('[data-component="file-icon"]') ??
            (e.currentTarget as HTMLElement).querySelector("svg")
          const text = (e.currentTarget as HTMLElement).querySelector("span")
          if (icon && text) {
            dragImage.innerHTML = (icon as SVGElement).outerHTML + (text as HTMLSpanElement).outerHTML
          }

          document.body.appendChild(dragImage)
          e.dataTransfer?.setDragImage(dragImage, 0, 12)
          setTimeout(() => document.body.removeChild(dragImage), 0)
        }}
        {...rest}
      >
        {local.children}
        {(() => {
          const kind = kinds()?.get(local.node.path)
          const marked = marks()?.has(local.node.path) ?? false
          const active = !!kind && marked && !local.node.ignored
          const color =
            kind === "add"
              ? "color: var(--icon-diff-add-base)"
              : kind === "del"
                ? "color: var(--icon-diff-delete-base)"
                : kind === "mix"
                  ? "color: var(--icon-warning-active)"
                  : undefined
          return (
            <span
              classList={{
                "flex-1 min-w-0 text-12-medium whitespace-nowrap truncate": true,
                "text-text-weaker": local.node.ignored,
                "text-text-weak": !local.node.ignored && !active,
              }}
              style={active ? color : undefined}
            >
              {local.node.name}
            </span>
          )
        })()}
        {(() => {
          const kind = kinds()?.get(local.node.path)
          if (!kind) return null
          if (!marks()?.has(local.node.path)) return null

          if (local.node.type === "file") {
            const text = kind === "add" ? "A" : kind === "del" ? "D" : "M"
            const color =
              kind === "add"
                ? "color: var(--icon-diff-add-base)"
                : kind === "del"
                  ? "color: var(--icon-diff-delete-base)"
                  : "color: var(--icon-warning-active)"

            return (
              <span class="shrink-0 w-4 text-center text-12-medium" style={color}>
                {text}
              </span>
            )
          }

          if (local.node.type === "directory") {
            const color =
              kind === "add"
                ? "background-color: var(--icon-diff-add-base)"
                : kind === "del"
                  ? "background-color: var(--icon-diff-delete-base)"
                  : "background-color: var(--icon-warning-active)"

            return <div class="shrink-0 size-1.5 mr-1.5 rounded-full" style={color} />
          }

          return null
        })()}
      </Dynamic>
    )
  }

  return (
    <div class={`flex flex-col gap-0.5 ${props.class ?? ""}`}>
      <Show when={showCreateInput()}>
        <div
          class="w-full min-w-0 h-6 flex items-center gap-x-1.5 rounded-md px-1.5 py-0 bg-surface-base"
          style={`padding-left: ${Math.max(0, 8 + level * 12)}px`}
        >
          <Show when={props.creatingItem?.type === "folder"} fallback={<div class="w-4 shrink-0" />}>
            <Icon name="folder" class="text-icon-weak size-4" />
          </Show>
          <Show when={props.creatingItem?.type === "file"}>
            <div class="w-4 shrink-0" />
          </Show>
          <input
            ref={inputRef}
            type="text"
            value={inputValue()}
            onInput={(e) => setInputValue(e.currentTarget.value)}
            onKeyDown={handleCreateKeyDown}
            onBlur={() => {
              if (inputValue().trim()) {
                handleCreateSubmit()
              } else {
                props.onCreateCancel?.()
              }
            }}
            placeholder={props.creatingItem?.type === "folder" ? language.t("files.folderNamePlaceholder") : language.t("files.fileNamePlaceholder")}
            class="flex-1 min-w-0 bg-transparent text-12-medium text-text-strong outline-none placeholder:text-text-weaker"
          />
        </div>
      </Show>
      <For each={nodes()}>
        {(node) => {
          const expanded = () => file.tree.state(node.path)?.expanded ?? false
          const deep = () => deeps().get(node.path) ?? -1
          const base = () => (node.type === "directory" ? node.path : getParent(node.path))
          const openCreateFile = () => {
            showInput({
              title: language.t("fileTree.dialog.newFile.title"),
              placeholder: language.t("fileTree.dialog.newFile.placeholder"),
              confirm: language.t("fileTree.dialog.newFile.confirm"),
              onSubmit: (name) => file.createFile(joinPath(base(), name)),
            })
          }
          const openCreateFolder = () => {
            showInput({
              title: language.t("fileTree.dialog.newFolder.title"),
              placeholder: language.t("fileTree.dialog.newFolder.placeholder"),
              confirm: language.t("fileTree.dialog.newFolder.confirm"),
              onSubmit: (name) => file.createDir(joinPath(base(), name)),
            })
          }
          const openRename = () => {
            showInput({
              title: language.t("fileTree.dialog.rename.title"),
              placeholder: node.name,
              value: node.name,
              confirm: language.t("fileTree.dialog.rename.confirm"),
              onSubmit: (name) => file.renamePath(node.path, joinPath(getParent(node.path), name)),
            })
          }
          const openDelete = () => {
            showDelete({
              name: node.name,
              onConfirm: () => file.removePath(node.path, node.type === "directory"),
            })
          }
          const Menu = (p: ParentProps) => (
            <ContextMenu>
              <ContextMenu.Trigger class="w-full">{p.children}</ContextMenu.Trigger>
              <ContextMenu.Portal>
                <ContextMenu.Content>
                  <ContextMenu.Item onSelect={openCreateFile}>
                    <Icon name="plus" class="w-4 h-4 mr-2" />
                    <ContextMenu.ItemLabel>{language.t("fileTree.menu.newFile")}</ContextMenu.ItemLabel>
                  </ContextMenu.Item>
                  <ContextMenu.Item onSelect={openCreateFolder}>
                    <Icon name="folder-add-left" class="w-4 h-4 mr-2" />
                    <ContextMenu.ItemLabel>{language.t("fileTree.menu.newFolder")}</ContextMenu.ItemLabel>
                  </ContextMenu.Item>
                  <ContextMenu.Separator />
                  <ContextMenu.Item onSelect={openRename}>
                    <Icon name="edit" class="w-4 h-4 mr-2" />
                    <ContextMenu.ItemLabel>{language.t("common.rename")}</ContextMenu.ItemLabel>
                  </ContextMenu.Item>
                  <ContextMenu.Item onSelect={openDelete}>
                    <Icon name="trash" class="w-4 h-4 mr-2" />
                    <ContextMenu.ItemLabel>{language.t("common.delete")}</ContextMenu.ItemLabel>
                  </ContextMenu.Item>
                </ContextMenu.Content>
              </ContextMenu.Portal>
            </ContextMenu>
          )
          const Wrapper = (p: ParentProps) => {
            if (!tooltip()) return p.children

            const parts = node.path.split("/")
            const leaf = parts[parts.length - 1] ?? node.path
            const head = parts.slice(0, -1).join("/")
            const prefix = head ? `${head}/` : ""

            const kind = () => kinds()?.get(node.path)
            const label = () => {
              const k = kind()
              if (!k) return
              if (k === "add") return "Additions"
              if (k === "del") return "Deletions"
              return "Modifications"
            }

            const ignored = () => node.type === "directory" && node.ignored

            return (
              <Tooltip
                openDelay={2000}
                placement="bottom-start"
                class="w-full"
                contentStyle={{ "max-width": "480px", width: "fit-content" }}
                value={
                  <div class="flex items-center min-w-0 whitespace-nowrap text-12-regular">
                    <span
                      class="min-w-0 truncate text-text-invert-base"
                      style={{ direction: "rtl", "unicode-bidi": "plaintext" }}
                    >
                      {prefix}
                    </span>
                    <span class="shrink-0 text-text-invert-strong">{leaf}</span>
                    <Show when={label()}>
                      {(t: () => string) => (
                        <>
                          <span class="mx-1 font-bold text-text-invert-strong">•</span>
                          <span class="shrink-0 text-text-invert-strong">{t()}</span>
                        </>
                      )}
                    </Show>
                    <Show when={ignored()}>
                      <>
                        <span class="mx-1 font-bold text-text-invert-strong">•</span>
                        <span class="shrink-0 text-text-invert-strong">Ignored</span>
                      </>
                    </Show>
                  </div>
                }
              >
                {p.children}
              </Tooltip>
            )
          }

          return (
            <Switch>
              <Match when={node.type === "directory"}>
                <Collapsible
                  variant="ghost"
                  class="w-full"
                  data-scope="filetree"
                  forceMount={false}
                  open={expanded()}
                  onOpenChange={(open) => {
                    props.onFolderSelect?.(node.path)
                    open ? file.tree.expand(node.path) : file.tree.collapse(node.path)
                  }}
                >
                  <Menu>
                    <Collapsible.Trigger class="w-full">
                      <Wrapper>
                        <Node node={node}>
                          <div class="size-4 flex items-center justify-center text-icon-weak">
                            <Icon name={expanded() ? "chevron-down" : "chevron-right"} size="small" />
                          </div>
                        </Node>
                      </Wrapper>
                    </Collapsible.Trigger>
                  </Menu>
                  <Collapsible.Content class="relative pt-0.5">
                    <div
                      classList={{
                        "absolute top-0 bottom-0 w-px pointer-events-none bg-border-weak-base opacity-0 transition-opacity duration-150 ease-out motion-reduce:transition-none": true,
                        "group-hover/filetree:opacity-100": expanded() && deep() === level,
                        "group-hover/filetree:opacity-50": !(expanded() && deep() === level),
                      }}
                      style={`left: ${Math.max(0, 8 + level * 12 - 4) + 8}px`}
                    />
                    <FileTree
                      path={node.path}
                      level={level + 1}
                      allowed={props.allowed}
                      modified={props.modified}
                      kinds={props.kinds}
                      active={props.active}
                      draggable={props.draggable}
                      tooltip={props.tooltip}
                      onFileClick={props.onFileClick}
                      selectedFolder={props.selectedFolder}
                      onFolderSelect={props.onFolderSelect}
                      creatingItem={props.creatingItem}
                      onCreateSubmit={props.onCreateSubmit}
                      onCreateCancel={props.onCreateCancel}
                      _filter={filter()}
                      _marks={marks()}
                      _deeps={deeps()}
                      _kinds={kinds()}
                    />
                  </Collapsible.Content>
                </Collapsible>
              </Match>
              <Match when={node.type === "file"}>
                <Menu>
                  <Wrapper>
                    <Node node={node} as="button" type="button" onClick={() => props.onFileClick?.(node)}>
                      <div class="w-4 shrink-0" />
                      <FileIcon node={node} class="text-icon-weak size-4" />
                    </Node>
                  </Wrapper>
                </Menu>
              </Match>
            </Switch>
          )
        }}
      </For>
    </div>
  )
}
