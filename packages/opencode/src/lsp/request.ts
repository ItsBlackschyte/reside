import path from "path"
import type { LSPClient } from "./client"

export async function withFallback<T>(
  promise: Promise<T>,
  fallback: T,
): Promise<T> {
  try {
    return await promise
  } catch {
    return fallback
  }
}

export function fileToUri(file: string, root: string): string {
  const absolutePath = path.isAbsolute(file) ? file : path.join(root, file)
  return `file://${absolutePath}`
}

export function uriToFile(uri: string): string {
  return uri.replace("file://", "")
}
