import { mkdir, readFile, writeFile, rm } from "fs/promises"
import path from "path"
import { Log } from "@/util/log"
import { Bus } from "@/bus"
import { Keybinding, getKeybindingsPath, Event, type Manifest } from "./types"

const log = Log.create({ service: "extension:keybinding" })

const DEFAULT_KEYBINDINGS: Keybinding[] = [
  { id: "kb-save", command: "workbench.action.files.save", key: "CmdOrCtrl+S" },
  { id: "kb-undo", command: "undo", key: "CmdOrCtrl+Z" },
  { id: "kb-redo", command: "redo", key: "CmdOrCtrl+Shift+Z" },
  { id: "kb-find", command: "actions.find", key: "CmdOrCtrl+F" },
  { id: "kb-replace", command: "editor.action.startFindReplaceAction", key: "CmdOrCtrl+H" },
  { id: "kb-goto-line", command: "editor.action.gotoLine", key: "CmdOrCtrl+G" },
  { id: "kb-command-palette", command: "workbench.action.showCommands", key: "CmdOrCtrl+Shift+P" },
  { id: "kb-quick-open", command: "workbench.action.quickOpen", key: "CmdOrCtrl+P" },
  { id: "kb-toggle-sidebar", command: "workbench.action.toggleSidebarVisibility", key: "CmdOrCtrl+B" },
  { id: "kb-toggle-terminal", command: "workbench.action.terminal.toggleTerminal", key: "CmdOrCtrl+`" },
  { id: "kb-new-file", command: "workbench.action.files.newFile", key: "CmdOrCtrl+N" },
  { id: "kb-close-editor", command: "workbench.action.closeActiveEditor", key: "CmdOrCtrl+W" },
]

export async function listKeybindings(): Promise<Keybinding[]> {
  const keybindingsPath = getKeybindingsPath()
  const keybindings: Keybinding[] = [...DEFAULT_KEYBINDINGS]

  try {
    const content = await readFile(keybindingsPath, "utf-8")
    const custom = JSON.parse(content) as Keybinding[]
    const customIds = new Set(custom.map((kb) => kb.command))

    for (const kb of keybindings) {
      if (customIds.has(kb.command)) {
        const customKb = custom.find((c) => c.command === kb.command)
        if (customKb) {
          kb.key = customKb.key
          kb.when = customKb.when
        }
      }
    }

    for (const kb of custom) {
      if (!keybindings.find((k) => k.command === kb.command)) {
        keybindings.push(kb)
      }
    }
  } catch {
    await saveKeybindings(keybindings)
  }

  return keybindings
}

export async function saveKeybindings(keybindings: Keybinding[]): Promise<void> {
  const keybindingsPath = getKeybindingsPath()
  await mkdir(path.dirname(keybindingsPath), { recursive: true })
  await writeFile(keybindingsPath, JSON.stringify(keybindings, null, 2))
  Bus.publish(Event.KeybindingsChanged, {})
}

export async function setKeybinding(command: string, key: string, when?: string): Promise<void> {
  const keybindings = await listKeybindings()
  const existing = keybindings.find((kb) => kb.command === command)

  if (existing) {
    existing.key = key
    existing.when = when
  } else {
    keybindings.push({
      id: `kb-${command.replace(/\./g, "-")}`,
      command,
      key,
      when,
    })
  }

  await saveKeybindings(keybindings)
}

export async function resetKeybinding(command: string): Promise<void> {
  const keybindingsPath = getKeybindingsPath()
  const keybindings = await listKeybindings()
  const index = keybindings.findIndex((kb) => kb.command === command)
  if (index >= 0) {
    keybindings.splice(index, 1)
    await saveKeybindings(keybindings)
  }
}

export async function resetAllKeybindings(): Promise<void> {
  const keybindingsPath = getKeybindingsPath()
  try {
    await rm(keybindingsPath)
  } catch {}
  Bus.publish(Event.KeybindingsChanged, {})
}

export async function loadExtensionKeybindings(extensions: Manifest[]): Promise<Keybinding[]> {
  const keybindings: Keybinding[] = []

  for (const ext of extensions) {
    if (!ext.enabled) continue
    const kbContribs = ext.contributes?.keybindings
    if (!kbContribs) continue

    for (const kbContrib of kbContribs) {
      keybindings.push({
        id: `ext-${ext.id}-${kbContrib.command}`,
        command: kbContrib.command,
        key: kbContrib.key,
        when: kbContrib.when,
      })
    }
  }

  return keybindings
}
