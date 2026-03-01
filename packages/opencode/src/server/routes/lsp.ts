import { Hono } from "hono"
import { describeRoute, validator, resolver } from "hono-openapi"
import z from "zod"
import { LSP } from "../../lsp"
import { Storage } from "../../storage/storage"
import { errors } from "../error"
import { lazy } from "../../util/lazy"

export const LspRoutes = lazy(() =>
  new Hono()
    .get(
      "/",
      describeRoute({
        summary: "Get LSP status",
        description: "Get LSP server status for the current workspace.",
        operationId: "lsp.status",
        responses: {
          200: {
            description: "LSP server status",
            content: {
              "application/json": {
                schema: resolver(LSP.Status.array()),
              },
            },
          },
        },
      }),
      async (c) => {
        return c.json(await LSP.status())
      },
    )
    .post(
      "/hover",
      describeRoute({
        summary: "Get hover info",
        description: "Get hover information at a specific position in a file.",
        operationId: "lsp.hover",
        responses: {
          200: {
            description: "Hover information",
            content: {
              "application/json": {
                schema: resolver(z.any().nullable()),
              },
            },
          },
        },
      }),
      validator(
        "json",
        z.object({
          file: z.string().describe("The file path"),
          line: z.number().describe("The line number (0-based)"),
          character: z.number().describe("The character position (0-based)"),
        }),
      ),
      async (c) => {
        const { file, line, character } = c.req.valid("json")
        const result = await LSP.hover({ file, line, character })
        return c.json(result)
      },
    )
    .post(
      "/definition",
      describeRoute({
        summary: "Go to definition",
        description: "Get definition locations for a symbol at a specific position.",
        operationId: "lsp.definition",
        responses: {
          200: {
            description: "Definition locations",
            content: {
              "application/json": {
                schema: resolver(z.array(z.any())),
              },
            },
          },
        },
      }),
      validator(
        "json",
        z.object({
          file: z.string().describe("The file path"),
          line: z.number().describe("The line number (0-based)"),
          character: z.number().describe("The character position (0-based)"),
        }),
      ),
      async (c) => {
        const { file, line, character } = c.req.valid("json")
        const result = await LSP.definition({ file, line, character })
        return c.json(result)
      },
    )
    .post(
      "/references",
      describeRoute({
        summary: "Find references",
        description: "Find all references to a symbol at a specific position.",
        operationId: "lsp.references",
        responses: {
          200: {
            description: "Reference locations",
            content: {
              "application/json": {
                schema: resolver(z.array(z.any())),
              },
            },
          },
        },
      }),
      validator(
        "json",
        z.object({
          file: z.string().describe("The file path"),
          line: z.number().describe("The line number (0-based)"),
          character: z.number().describe("The character position (0-based)"),
        }),
      ),
      async (c) => {
        const { file, line, character } = c.req.valid("json")
        const result = await LSP.references({ file, line, character })
        return c.json(result)
      },
    )
    .post(
      "/implementation",
      describeRoute({
        summary: "Go to implementation",
        description: "Get implementation locations for a symbol at a specific position.",
        operationId: "lsp.implementation",
        responses: {
          200: {
            description: "Implementation locations",
            content: {
              "application/json": {
                schema: resolver(z.array(z.any())),
              },
            },
          },
        },
      }),
      validator(
        "json",
        z.object({
          file: z.string().describe("The file path"),
          line: z.number().describe("The line number (0-based)"),
          character: z.number().describe("The character position (0-based)"),
        }),
      ),
      async (c) => {
        const { file, line, character } = c.req.valid("json")
        const result = await LSP.implementation({ file, line, character })
        return c.json(result)
      },
    )
    .post(
      "/documentSymbol",
      describeRoute({
        summary: "Get document symbols",
        description: "Get all symbols in a document.",
        operationId: "lsp.documentSymbol",
        responses: {
          200: {
            description: "Document symbols",
            content: {
              "application/json": {
                schema: resolver(z.array(z.any())),
              },
            },
          },
        },
      }),
      validator(
        "json",
        z.object({
          uri: z.string().describe("The file URI"),
        }),
      ),
      async (c) => {
        const { uri } = c.req.valid("json")
        const result = await LSP.documentSymbol(uri)
        return c.json(result)
      },
    )
    .post(
      "/workspaceSymbol",
      describeRoute({
        summary: "Search workspace symbols",
        description: "Search for symbols across the workspace.",
        operationId: "lsp.workspaceSymbol",
        responses: {
          200: {
            description: "Workspace symbols",
            content: {
              "application/json": {
                schema: resolver(LSP.Symbol.array()),
              },
            },
          },
        },
      }),
      validator(
        "json",
        z.object({
          query: z.string().describe("The search query"),
        }),
      ),
      async (c) => {
        const { query } = c.req.valid("json")
        const result = await LSP.workspaceSymbol(query)
        return c.json(result)
      },
    )
    .post(
      "/diagnostics",
      describeRoute({
        summary: "Get diagnostics",
        description: "Get all diagnostics for the workspace or a specific file.",
        operationId: "lsp.diagnostics",
        responses: {
          200: {
            description: "Diagnostics",
            content: {
              "application/json": {
                schema: resolver(z.record(z.string(), z.array(z.any()))),
              },
            },
          },
        },
      }),
      validator(
        "json",
        z.object({
          file: z.string().optional().describe("Optional file path to get diagnostics for"),
        }).optional(),
      ),
      async (c) => {
        const body = c.req.valid("json")
        const all = await LSP.diagnostics()
        if (body?.file) {
          return c.json({ [body.file]: all[body.file] ?? [] })
        }
        return c.json(all)
      },
    )
    .post(
      "/touch",
      describeRoute({
        summary: "Touch file",
        description: "Notify LSP servers about a file (opens the file in LSP and optionally waits for diagnostics).",
        operationId: "lsp.touch",
        responses: {
          200: {
            description: "Success",
            content: {
              "application/json": {
                schema: resolver(z.object({ success: z.boolean() })),
              },
            },
          },
        },
      }),
      validator(
        "json",
        z.object({
          file: z.string().describe("The file path"),
          waitForDiagnostics: z.boolean().optional().describe("Whether to wait for diagnostics"),
        }),
      ),
      async (c) => {
        const { file, waitForDiagnostics } = c.req.valid("json")
        await LSP.touchFile(file, waitForDiagnostics ?? false)
        return c.json({ success: true })
      },
    )
    .post(
      "/completion",
      describeRoute({
        summary: "Get completions",
        description: "Get completion items at a specific position in a file.",
        operationId: "lsp.completion",
        responses: {
          200: {
            description: "Completion items",
            content: {
              "application/json": {
                schema: resolver(z.any().nullable()),
              },
            },
          },
        },
      }),
      validator(
        "json",
        z.object({
          file: z.string().describe("The file path"),
          line: z.number().describe("The line number (0-based)"),
          character: z.number().describe("The character position (0-based)"),
        }),
      ),
      async (c) => {
        const { file, line, character } = c.req.valid("json")
        const result = await LSP.completion({ file, line, character })
        return c.json(result)
      },
    ),
)
