#!/usr/bin/env bun
import { promises as fs } from "fs"
import path from "path"

const ROOT = path.resolve(".")
const EXCLUDE = new Set([".git", "node_modules", "dist", "release", "build", "tmp", "CODE_INDEX.json", "code-index.json"])
const MAX_DEPTH = 6

type IndexNode =
  | { path: string; type: "file"; size: number; mtime: string }
  | { path: string; type: "dir"; children: IndexNode[] }

async function walk(dir: string, relative: string, depth: number): Promise<IndexNode[]> {
  if (depth > MAX_DEPTH) return []
  const entries = await fs.readdir(dir, { withFileTypes: true })
  const result: IndexNode[] = []

  for (const entry of entries) {
    if (EXCLUDE.has(entry.name)) continue
    const entryPath = path.join(dir, entry.name)
    const entryRelative = path.join(relative, entry.name)

    if (entry.isDirectory()) {
      const children = await walk(entryPath, entryRelative, depth + 1)
      result.push({ path: entryRelative, type: "dir", children })
    } else if (entry.isFile()) {
      const stat = await fs.stat(entryPath)
      result.push({
        path: entryRelative,
        type: "file",
        size: stat.size,
        mtime: stat.mtime.toISOString(),
      })
    }
  }

  result.sort((a, b) => a.path.localeCompare(b.path))
  return result
}

async function main() {
  const tree = await walk(ROOT, ".", 0)
  const payload = {
    generatedAt: new Date().toISOString(),
    root: ROOT,
    totalEntries: tree.length,
    tree,
  }

  const outputPath = path.join(ROOT, "CODE_INDEX.json")
  await fs.writeFile(outputPath, JSON.stringify(payload, null, 2))
  console.log(`Code index generated with ${payload.totalEntries} entries -> ${outputPath}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
