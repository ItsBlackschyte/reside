import { mkdir, readdir, readFile, writeFile, rm } from "fs/promises"
import path from "path"
import { Log } from "@/util/log"
import { Bus } from "@/bus"
import { Theme, getThemesDir, getExtensionsDir, Event, type Manifest } from "./types"

const log = Log.create({ service: "extension:theme" })

const DEFAULT_THEMES: Theme[] = [
  {
    id: "riside-dark",
    name: "RISIDE Dark",
    type: "dark",
    colors: {
      "editor.background": "#1e1e1e",
      "editor.foreground": "#d4d4d4",
      "activityBar.background": "#252526",
      "sideBar.background": "#252526",
    },
  },
  {
    id: "riside-light",
    name: "RISIDE Light",
    type: "light",
    colors: {
      "editor.background": "#ffffff",
      "editor.foreground": "#333333",
      "activityBar.background": "#f3f3f3",
      "sideBar.background": "#f3f3f3",
    },
  },
]

export async function listThemes(): Promise<Theme[]> {
  const themesDir = getThemesDir()
  const themes: Theme[] = [...DEFAULT_THEMES]

  try {
    await mkdir(themesDir, { recursive: true })
    const files = await readdir(themesDir)

    for (const file of files) {
      if (!file.endsWith(".json")) continue
      try {
        const content = await readFile(path.join(themesDir, file), "utf-8")
        const parsed = Theme.parse(JSON.parse(content))
        themes.push(parsed)
      } catch (e) {
        log.error("failed to load theme", { path: file, error: e })
      }
    }
  } catch {
    await mkdir(themesDir, { recursive: true })
  }

  return themes
}

export async function getTheme(id: string): Promise<Theme | undefined> {
  const themes = await listThemes()
  return themes.find((t) => t.id === id)
}

export async function installTheme(theme: Theme): Promise<void> {
  const themesDir = getThemesDir()
  await mkdir(themesDir, { recursive: true })
  const themePath = path.join(themesDir, `${theme.id}.json`)
  await writeFile(themePath, JSON.stringify(theme, null, 2))
  log.info("theme installed", { id: theme.id })
}

export async function uninstallTheme(id: string): Promise<void> {
  const themesDir = getThemesDir()
  const themePath = path.join(themesDir, `${id}.json`)
  try {
    await rm(themePath)
    log.info("theme uninstalled", { id })
  } catch {
    throw new Error(`Theme not found: ${id}`)
  }
}

export async function loadExtensionThemes(extensions: Manifest[]): Promise<Theme[]> {
  const themes: Theme[] = []

  for (const ext of extensions) {
    if (!ext.enabled) continue
    const themeContribs = ext.contributes?.themes
    if (!themeContribs) continue

    for (const themeContrib of themeContribs) {
      try {
        const themePath = path.join(getExtensionsDir(), ext.id, themeContrib.path)
        const content = await readFile(themePath, "utf-8")
        const parsed = Theme.parse(JSON.parse(content))
        themes.push(parsed)
      } catch (e) {
        log.error("failed to load extension theme", { extension: ext.id, theme: themeContrib.id, error: e })
      }
    }
  }

  return themes
}
