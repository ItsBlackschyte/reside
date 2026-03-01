import { mkdir, readdir, readFile, writeFile, rm } from "fs/promises"
import path from "path"
import { Log } from "@/util/log"
import { Bus } from "@/bus"
import { Manifest, getExtensionsDir, Event } from "./types"

const log = Log.create({ service: "extension:manager" })

export async function list(): Promise<Manifest[]> {
  const extensionsDir = getExtensionsDir()
  const extensions: Manifest[] = []

  try {
    await mkdir(extensionsDir, { recursive: true })
    const dirs = await readdir(extensionsDir, { withFileTypes: true })

    for (const dir of dirs) {
      if (!dir.isDirectory()) continue
      const manifestPath = path.join(extensionsDir, dir.name, "extension.json")
      try {
        const content = await readFile(manifestPath, "utf-8")
        const parsed = Manifest.parse(JSON.parse(content))
        extensions.push(parsed)
      } catch (e) {
        log.error("failed to load extension manifest", { path: dir.name, error: e })
      }
    }
  } catch {
    await mkdir(extensionsDir, { recursive: true })
  }

  return extensions
}

export async function get(id: string): Promise<Manifest | undefined> {
  const extensionsDir = getExtensionsDir()
  const manifestPath = path.join(extensionsDir, id, "extension.json")
  try {
    const content = await readFile(manifestPath, "utf-8")
    return Manifest.parse(JSON.parse(content))
  } catch {
    return undefined
  }
}

export async function install(manifest: Manifest): Promise<void> {
  const extensionsDir = getExtensionsDir()
  const extensionDir = path.join(extensionsDir, manifest.id)
  const manifestPath = path.join(extensionDir, "extension.json")

  await mkdir(extensionDir, { recursive: true })
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2))

  Bus.publish(Event.Installed, { id: manifest.id })
  log.info("extension installed", { id: manifest.id })
}

export async function uninstall(id: string): Promise<void> {
  const extensionsDir = getExtensionsDir()
  const extensionDir = path.join(extensionsDir, id)

  try {
    await rm(extensionDir, { recursive: true, force: true })
    Bus.publish(Event.Uninstalled, { id })
    log.info("extension uninstalled", { id })
  } catch (e) {
    log.error("failed to uninstall extension", { id, error: e })
  }
}

export async function enable(id: string): Promise<void> {
  const extension = await get(id)
  if (!extension) throw new Error(`Extension not found: ${id}`)

  extension.enabled = true
  await install(extension)
  Bus.publish(Event.Enabled, { id })
}

export async function disable(id: string): Promise<void> {
  const extension = await get(id)
  if (!extension) throw new Error(`Extension not found: ${id}`)

  extension.enabled = false
  await install(extension)
  Bus.publish(Event.Disabled, { id })
}
