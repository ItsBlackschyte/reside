import "monaco-editor/min/vs/editor/editor.main.css"
import { createEffect, createMemo, onCleanup, onMount } from "solid-js"
import { useTheme } from "@opencode-ai/ui/theme"
import { monoFontFamily, useSettings } from "@/context/settings"
import type { SelectedLineRange } from "@/context/file"
import { useLSP, type Diagnostic, type Location } from "@/context/lsp"
import { monaco, setupMonaco, setLSPClient } from "./monaco"

type EditorProps = {
  path: string
  value: string
  readOnly?: boolean
  scrollTop?: number
  scrollLeft?: number
  onChange?: (value: string) => void
  onSave?: () => void
  onSelection?: (range: SelectedLineRange | null) => void
  onScroll?: (top: number, left: number) => void
  onGoToDefinition?: (location: Location) => void
  class?: string
}

function lang(path: string) {
  const idx = path.lastIndexOf(".")
  if (idx === -1) return "plaintext"
  const ext = path.slice(idx + 1).toLowerCase()
  if (ext === "ts" || ext === "tsx") return "typescript"
  if (ext === "js" || ext === "jsx" || ext === "mjs" || ext === "cjs") return "javascript"
  if (ext === "json" || ext === "jsonc") return "json"
  if (ext === "md" || ext === "mdx") return "markdown"
  if (ext === "css" || ext === "scss" || ext === "less") return "css"
  if (ext === "html" || ext === "htm") return "html"
  if (ext === "yml" || ext === "yaml") return "yaml"
  if (ext === "toml") return "toml"
  if (ext === "rs") return "rust"
  if (ext === "go") return "go"
  if (ext === "py") return "python"
  if (ext === "java") return "java"
  if (ext === "c" || ext === "h") return "c"
  if (ext === "cpp" || ext === "hpp" || ext === "cc" || ext === "cxx") return "cpp"
  if (ext === "sh" || ext === "bash" || ext === "zsh") return "shell"
  if (ext === "sql") return "sql"
  if (ext === "xml") return "xml"
  return "plaintext"
}

function uri(path: string) {
  const parts = path.split("/").map((part) => encodeURIComponent(part))
  return monaco.Uri.parse(`file:///${parts.join("/")}`)
}

function toMonacoSeverity(severity: Diagnostic["severity"]): monaco.MarkerSeverity {
  switch (severity) {
    case 1:
      return monaco.MarkerSeverity.Error
    case 2:
      return monaco.MarkerSeverity.Warning
    case 3:
      return monaco.MarkerSeverity.Info
    case 4:
      return monaco.MarkerSeverity.Hint
    default:
      return monaco.MarkerSeverity.Error
  }
}

export function Editor(props: EditorProps) {
  let root!: HTMLDivElement
  let editor: monaco.editor.IStandaloneCodeEditor | undefined
  let model: monaco.editor.ITextModel | undefined
  let ownsModel = false
  const settings = useSettings()
  const theme = useTheme()
  const lsp = useLSP()
  const state = { sync: false }
  const timer = { value: 0 }

  const langId = createMemo(() => lang(props.path))
  const doc = createMemo(() => uri(props.path))

  const updateTheme = () => {
    const mode = theme.mode()
    if (mode === "dark") {
      monaco.editor.setTheme("vs-dark")
      return
    }
    monaco.editor.setTheme("vs")
  }

  const updateDiagnostics = (diagnostics: Diagnostic[]) => {
    if (!model) return
    const markers: monaco.editor.IMarkerData[] = diagnostics.map((d) => ({
      severity: toMonacoSeverity(d.severity),
      message: d.message,
      startLineNumber: d.range.start.line + 1,
      startColumn: d.range.start.character + 1,
      endLineNumber: d.range.end.line + 1,
      endColumn: d.range.end.character + 1,
      source: d.source,
    }))
    monaco.editor.setModelMarkers(model, "lsp", markers)
  }

  onMount(() => {
    setupMonaco()

    setLSPClient({
      hover: lsp.hover,
      definition: lsp.definition,
      references: lsp.references,
      completion: lsp.completion,
    })

    const existingModel = monaco.editor.getModel(doc())
    if (existingModel) {
      model = existingModel
      ownsModel = false
    } else {
      model = monaco.editor.createModel(props.value ?? "", langId(), doc())
      ownsModel = true
    }
    editor = monaco.editor.create(root, {
      model,
      readOnly: props.readOnly ?? false,
      automaticLayout: true,
      scrollBeyondLastLine: false,
      minimap: { enabled: false },
      wordWrap: "on",
      fontFamily: monoFontFamily(settings.appearance.font()),
      fontSize: settings.appearance.fontSize(),
      lineNumbersMinChars: 3,
      renderWhitespace: "boundary",
      smoothScrolling: true,
      scrollbar: {
        verticalScrollbarSize: 10,
        horizontalScrollbarSize: 10,
      },
    })

    updateTheme()

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      props.onSave?.()
    })

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.F12, async () => {
      if (!editor || !lsp) return
      const position = editor.getPosition()
      if (!position) return
      const locations = await lsp.definition(props.path, position.lineNumber - 1, position.column - 1)
      if (locations.length > 0) {
        const loc = locations[0]
        const targetUri = monaco.Uri.parse(`file:///${loc.uri.split("/").map(encodeURIComponent).join("/")}`)
        const targetModel = monaco.editor.getModel(targetUri) || await monaco.editor.createModel("", undefined, targetUri)
        editor.setModel(targetModel)
        const range = loc.range
        editor.setSelection(new monaco.Selection(range.start.line + 1, range.start.character + 1, range.end.line + 1, range.end.character + 1))
        editor.revealLineInCenter(range.start.line + 1)
      }
    })

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyR, async () => {
      if (!editor || !lsp) return
      const position = editor.getPosition()
      if (!position) return
      const locations = await lsp.references(props.path, position.lineNumber - 1, position.column - 1)
      if (locations.length > 0) {
        const loc = locations[0]
        const targetUri = monaco.Uri.parse(`file:///${loc.uri.split("/").map(encodeURIComponent).join("/")}`)
        const targetModel = monaco.editor.getModel(targetUri) || await monaco.editor.createModel("", undefined, targetUri)
        editor.setModel(targetModel)
        const range = loc.range
        editor.setSelection(new monaco.Selection(range.start.line + 1, range.start.character + 1, range.end.line + 1, range.end.character + 1))
        editor.revealLineInCenter(range.start.line + 1)
      }
    })

    const scheduleSave = () => {
      if (!settings.general.autoSave()) return
      if (timer.value) clearTimeout(timer.value)
      timer.value = window.setTimeout(() => {
        props.onSave?.()
      }, 800)
    }

    const cleanup: monaco.IDisposable[] = []

    cleanup.push(
      editor.onDidChangeModelContent(() => {
        if (state.sync) return
        if (!model) return
        props.onChange?.(model.getValue())
        scheduleSave()
        lsp.touch(props.path)
      }),
    )

    cleanup.push(
      editor.onDidChangeCursorSelection(() => {
        if (!editor) return
        if (!props.onSelection) return
        const sel = editor.getSelection()
        if (!sel) {
          props.onSelection(null)
          return
        }
        if (sel.isEmpty()) {
          props.onSelection(null)
          return
        }
        props.onSelection({ start: sel.startLineNumber, end: sel.endLineNumber })
      }),
    )

    cleanup.push(
      editor.onDidScrollChange((event) => {
        props.onScroll?.(event.scrollTop, event.scrollLeft)
      }),
    )

    lsp.touch(props.path, false)

    onCleanup(() => {
      setLSPClient(null)
      if (timer.value) clearTimeout(timer.value)
      for (const item of cleanup) item.dispose()
      editor?.dispose()
      if (ownsModel) model?.dispose()
    })
  })

  createEffect(() => {
    if (!model) return
    const value = props.value ?? ""
    if (model.getValue() === value) return
    state.sync = true
    model.setValue(value)
    state.sync = false
  })

  createEffect(() => {
    if (!model) return
    monaco.editor.setModelLanguage(model, langId())
  })

  createEffect(() => {
    if (!editor) return
    editor.updateOptions({
      readOnly: props.readOnly ?? false,
    })
  })

  createEffect(() => {
    if (!editor) return
    editor.updateOptions({
      fontFamily: monoFontFamily(settings.appearance.font()),
      fontSize: settings.appearance.fontSize(),
    })
  })

  createEffect(() => {
    updateTheme()
  })

  createEffect(() => {
    if (!editor) return
    if (props.scrollTop !== undefined && editor.getScrollTop() !== props.scrollTop) {
      editor.setScrollTop(props.scrollTop)
    }
    if (props.scrollLeft !== undefined && editor.getScrollLeft() !== props.scrollLeft) {
      editor.setScrollLeft(props.scrollLeft)
    }
  })

  createEffect(() => {
    const diagnostics = lsp.getDiagnosticsForFile(props.path)
    updateDiagnostics(diagnostics)
  })

  return <div ref={root} class={`size-full ${props.class ?? ""}`} />
}
