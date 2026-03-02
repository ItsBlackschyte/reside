import { z } from "zod"
import { BusEvent } from "@/bus/bus-event"
import { Instance } from "@/project/instance"
import path from "path"

export const Manifest = z.object({
  id: z.string(),
  name: z.string(),
  version: z.string(),
  description: z.string().optional(),
  author: z.string().optional(),
  main: z.string().default("index.js"),
  icon: z.string().optional(),
  contributes: z.object({
    commands: z.array(z.object({
      id: z.string(),
      title: z.string(),
      category: z.string().optional(),
      icon: z.string().optional(),
      keybinding: z.string().optional(),
      when: z.string().optional(),
    })).optional(),
    themes: z.array(z.object({
      id: z.string(),
      label: z.string(),
      path: z.string(),
      uiTheme: z.string().optional(),
    })).optional(),
    keybindings: z.array(z.object({
      command: z.string(),
      key: z.string(),
      when: z.string().optional(),
    })).optional(),
    languages: z.array(z.object({
      id: z.string(),
      extensions: z.array(z.string()),
      aliases: z.array(z.string()).optional(),
    })).optional(),
    menus: z.object({
      editor: z.array(z.object({
        command: z.string(),
        group: z.string().optional(),
        when: z.string().optional(),
      })).optional(),
    }).optional(),
  }).optional(),
  extensionDependencies: z.array(z.string()).optional(),
  enabled: z.boolean().default(true),
})

export type Manifest = z.infer<typeof Manifest>

export const Theme = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(["light", "dark"]),
  colors: z.record(z.string(), z.string()),
  tokenColors: z.array(z.object({
    scope: z.union([z.string(), z.array(z.string())]),
    settings: z.object({
      foreground: z.string().optional(),
      background: z.string().optional(),
      fontStyle: z.string().optional(),
    }),
  })).optional(),
})

export type Theme = z.infer<typeof Theme>

export const Keybinding = z.object({
  id: z.string(),
  command: z.string(),
  key: z.string(),
  when: z.string().optional(),
  context: z.string().optional(),
})

export type Keybinding = z.infer<typeof Keybinding>

export const Event = {
  Installed: BusEvent.define("extension.installed", z.object({
    id: z.string(),
  })),
  Uninstalled: BusEvent.define("extension.uninstalled", z.object({
    id: z.string(),
  })),
  Enabled: BusEvent.define("extension.enabled", z.object({
    id: z.string(),
  })),
  Disabled: BusEvent.define("extension.disabled", z.object({
    id: z.string(),
  })),
  ThemeChanged: BusEvent.define("extension.theme.changed", z.object({
    themeId: z.string(),
  })),
  KeybindingsChanged: BusEvent.define("extension.keybindings.changed", z.object({})),
}

export function getExtensionsDir(): string {
  return path.join(Instance.directory, ".riside", "extensions")
}

export function getThemesDir(): string {
  return path.join(Instance.directory, ".riside", "themes")
}

export function getKeybindingsPath(): string {
  return path.join(Instance.directory, ".riside", "keybindings.json")
}
