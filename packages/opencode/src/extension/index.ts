import { z } from "zod"
import { Log } from "@/util/log"
import * as Manager from "./manager"
import * as ThemeModule from "./theme"
import * as KeybindingModule from "./keybinding"
import { 
  Manifest as ManifestSchema, 
  Theme as ThemeSchema, 
  Keybinding as KeybindingSchema, 
  Event as EventSchema, 
  getExtensionsDir as getExtensionsDirFn, 
  getThemesDir as getThemesDirFn, 
  getKeybindingsPath as getKeybindingsPathFn 
} from "./types"

const log = Log.create({ service: "extension" })

export namespace Extension {
  export const Manifest = ManifestSchema
  export type Manifest = z.infer<typeof ManifestSchema>
  
  export const Theme = ThemeSchema
  export type Theme = z.infer<typeof ThemeSchema>
  
  export const Keybinding = KeybindingSchema
  export type Keybinding = z.infer<typeof KeybindingSchema>
  
  export const Event = EventSchema
  export const getExtensionsDir = getExtensionsDirFn
  export const getThemesDir = getThemesDirFn
  export const getKeybindingsPath = getKeybindingsPathFn

  export const list = Manager.list
  export const get = Manager.get
  export const install = Manager.install
  export const uninstall = Manager.uninstall
  export const enable = Manager.enable
  export const disable = Manager.disable

  export const listThemes = async () => {
    const [baseThemes, extThemes] = await Promise.all([
      ThemeModule.listThemes(),
      ThemeModule.loadExtensionThemes(await Manager.list()),
    ])
    return [...baseThemes, ...extThemes]
  }
  export const getTheme = ThemeModule.getTheme
  export const installTheme = ThemeModule.installTheme
  export const uninstallTheme = ThemeModule.uninstallTheme

  export const listKeybindings = async () => {
    const [baseKbs, extKbs] = await Promise.all([
      KeybindingModule.listKeybindings(),
      KeybindingModule.loadExtensionKeybindings(await Manager.list()),
    ])
    return [...baseKbs, ...extKbs]
  }
  export const saveKeybindings = KeybindingModule.saveKeybindings
  export const setKeybinding = KeybindingModule.setKeybinding
  export const resetKeybinding = KeybindingModule.resetKeybinding
  export const resetAllKeybindings = KeybindingModule.resetAllKeybindings
}
