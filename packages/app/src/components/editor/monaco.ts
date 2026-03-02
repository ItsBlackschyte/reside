import * as monaco from "monaco-editor"
import EditorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker"
import JsonWorker from "monaco-editor/esm/vs/language/json/json.worker?worker"
import CssWorker from "monaco-editor/esm/vs/language/css/css.worker?worker"
import HtmlWorker from "monaco-editor/esm/vs/language/html/html.worker?worker"
import TsWorker from "monaco-editor/esm/vs/language/typescript/ts.worker?worker"

const state = { ready: false }

type LSPClients = {
  hover: (file: string, line: number, character: number) => Promise<{ contents: unknown } | null>
  definition: (file: string, line: number, character: number) => Promise<{ uri: string; range: { start: { line: number; character: number }, end: { line: number; character: number } } }[]>
  references: (file: string, line: number, character: number) => Promise<{ uri: string; range: { start: { line: number; character: number }, end: { line: number; character: number } } }[]>
  completion: (file: string, line: number, character: number) => Promise<{ label: string; kind?: number; detail?: string; insertText?: string }[]>
}

const lspClient: { current: LSPClients | null } = { current: null }

export function setLSPClient(client: LSPClients | null) {
  lspClient.current = client
}

function pathFromUri(uri: monaco.Uri): string {
  const str = uri.toString()
  if (str.startsWith("file:///")) {
    return decodeURIComponent(str.slice(8))
  }
  return uri.path
}

function toMonacoLocation(loc: { uri: string; range: { start: { line: number; character: number }; end: { line: number; character: number } } }): monaco.languages.Location {
  const filePath = loc.uri.startsWith("file://") ? loc.uri.slice(7) : loc.uri
  return {
    uri: monaco.Uri.parse(`file:///${filePath.split("/").map(encodeURIComponent).join("/")}`),
    range: new monaco.Range(
      loc.range.start.line + 1,
      loc.range.start.character + 1,
      loc.range.end.line + 1,
      loc.range.end.character + 1,
    ),
  }
}

export function setupMonaco() {
  if (state.ready) return
  state.ready = true
  if (typeof self !== "object") return

  const root = self as typeof self & {
    MonacoEnvironment?: {
      getWorker: (moduleId: string, label: string) => Worker
    }
  }

  root.MonacoEnvironment = {
    getWorker(_moduleId, label) {
      if (label === "json") return new JsonWorker()
      if (label === "css" || label === "scss" || label === "less") return new CssWorker()
      if (label === "html" || label === "handlebars" || label === "razor") return new HtmlWorker()
      if (label === "typescript" || label === "javascript") return new TsWorker()
      return new EditorWorker()
    },
  }

  const languages = [
    "typescript", "javascript", "typescriptreact", "javascriptreact",
    "json", "jsonc", "css", "scss", "less", "html",
    "rust", "go", "python", "java", "c", "cpp",
    "markdown", "yaml", "toml", "shell", "sql", "xml", "plaintext",
  ]

  languages.forEach((lang) => {
    monaco.languages.registerHoverProvider(lang, {
      async provideHover(model, position) {
        if (!lspClient.current) return null
        const path = pathFromUri(model.uri)
        const result = await lspClient.current.hover(path, position.lineNumber - 1, position.column - 1)
        if (!result) return null
        const contents = result.contents
        let value: string
        if (typeof contents === "string") {
          value = contents
        } else if (Array.isArray(contents)) {
          value = contents.map((c) => (typeof c === "string" ? c : c.value)).join("\n\n")
        } else if (contents && typeof contents === "object" && "value" in contents) {
          value = (contents as { value: string }).value
        } else {
          return null
        }
        return {
          contents: [{ value: value, isTrusted: true }],
        }
      },
    })

    monaco.languages.registerDefinitionProvider(lang, {
      async provideDefinition(model, position) {
        if (!lspClient.current) return []
        const path = pathFromUri(model.uri)
        const result = await lspClient.current.definition(path, position.lineNumber - 1, position.column - 1)
        if (!result || !Array.isArray(result)) return []
        return result.map(toMonacoLocation)
      },
    })

    monaco.languages.registerReferenceProvider(lang, {
      async provideReferences(model, position) {
        if (!lspClient.current) return []
        const path = pathFromUri(model.uri)
        const result = await lspClient.current.references(path, position.lineNumber - 1, position.column - 1)
        if (!result || !Array.isArray(result)) return []
        return result.map(toMonacoLocation)
      },
    })

    monaco.languages.registerCompletionItemProvider(lang, {
      triggerCharacters: [".", "/", "@", "<", '"', "'", " "],
      async provideCompletionItems(model, position) {
        if (!lspClient.current) return { suggestions: [] }
        const path = pathFromUri(model.uri)
        const items = await lspClient.current.completion(path, position.lineNumber - 1, position.column - 1)
        if (!items || !Array.isArray(items)) return { suggestions: [] }
        const suggestions: monaco.languages.CompletionItem[] = items.map((item, idx) => ({
          label: item.label,
          kind: item.kind as monaco.languages.CompletionItemKind ?? monaco.languages.CompletionItemKind.Text,
          detail: item.detail,
          insertText: item.insertText ?? item.label,
          range: new monaco.Range(position.lineNumber, position.column, position.lineNumber, position.column),
          sortText: String(idx).padStart(5, "0"),
        }))
        return { suggestions }
      },
    })
  })
}

export { monaco }
