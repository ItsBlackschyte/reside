import { Hono } from "hono"
import { describeRoute, validator, resolver } from "hono-openapi"
import z from "zod"
import { Extension } from "../../extension"
import { lazy } from "../../util/lazy"

export const ExtensionRoutes = lazy(() =>
  new Hono()
    .get(
      "/list",
      describeRoute({
        summary: "List extensions",
        description: "Get all installed extensions.",
        operationId: "extension.list",
        responses: {
          200: {
            description: "Extensions",
            content: {
              "application/json": {
                schema: resolver(Extension.Manifest.array()),
              },
            },
          },
        },
      }),
      async (c) => {
        const extensions = await Extension.list()
        return c.json(extensions)
      },
    )
    .get(
      "/:id",
      describeRoute({
        summary: "Get extension",
        description: "Get an extension by ID.",
        operationId: "extension.get",
        responses: {
          200: {
            description: "Extension",
            content: {
              "application/json": {
                schema: resolver(Extension.Manifest),
              },
            },
          },
        },
      }),
      async (c) => {
        const id = c.req.param("id")
        const extension = await Extension.get(id)
        if (!extension) return c.json({ error: "Extension not found" }, 404)
        return c.json(extension)
      },
    )
    .post(
      "/install",
      describeRoute({
        summary: "Install extension",
        description: "Install a new extension.",
        operationId: "extension.install",
        responses: {
          200: {
            description: "Extension installed",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
        },
      }),
      validator("json", Extension.Manifest),
      async (c) => {
        const manifest = c.req.valid("json")
        await Extension.install(manifest)
        return c.json(true)
      },
    )
    .post(
      "/uninstall",
      describeRoute({
        summary: "Uninstall extension",
        description: "Uninstall an extension.",
        operationId: "extension.uninstall",
        responses: {
          200: {
            description: "Extension uninstalled",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
        },
      }),
      validator(
        "json",
        z.object({
          id: z.string(),
        }),
      ),
      async (c) => {
        const { id } = c.req.valid("json")
        await Extension.uninstall(id)
        return c.json(true)
      },
    )
    .post(
      "/enable",
      describeRoute({
        summary: "Enable extension",
        description: "Enable an extension.",
        operationId: "extension.enable",
        responses: {
          200: {
            description: "Extension enabled",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
        },
      }),
      validator(
        "json",
        z.object({
          id: z.string(),
        }),
      ),
      async (c) => {
        const { id } = c.req.valid("json")
        await Extension.enable(id)
        return c.json(true)
      },
    )
    .post(
      "/disable",
      describeRoute({
        summary: "Disable extension",
        description: "Disable an extension.",
        operationId: "extension.disable",
        responses: {
          200: {
            description: "Extension disabled",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
        },
      }),
      validator(
        "json",
        z.object({
          id: z.string(),
        }),
      ),
      async (c) => {
        const { id } = c.req.valid("json")
        await Extension.disable(id)
        return c.json(true)
      },
    )
    .get(
      "/themes/list",
      describeRoute({
        summary: "List themes",
        description: "Get all available themes.",
        operationId: "extension.themes.list",
        responses: {
          200: {
            description: "Themes",
            content: {
              "application/json": {
                schema: resolver(Extension.Theme.array()),
              },
            },
          },
        },
      }),
      async (c) => {
        const themes = await Extension.listThemes()
        return c.json(themes)
      },
    )
    .get(
      "/themes/:id",
      describeRoute({
        summary: "Get theme",
        description: "Get a theme by ID.",
        operationId: "extension.themes.get",
        responses: {
          200: {
            description: "Theme",
            content: {
              "application/json": {
                schema: resolver(Extension.Theme),
              },
            },
          },
        },
      }),
      async (c) => {
        const id = c.req.param("id")
        const theme = await Extension.getTheme(id)
        if (!theme) return c.json({ error: "Theme not found" }, 404)
        return c.json(theme)
      },
    )
    .post(
      "/themes/install",
      describeRoute({
        summary: "Install theme",
        description: "Install a custom theme.",
        operationId: "extension.themes.install",
        responses: {
          200: {
            description: "Theme installed",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
        },
      }),
      validator("json", Extension.Theme),
      async (c) => {
        const theme = c.req.valid("json")
        await Extension.installTheme(theme)
        return c.json(true)
      },
    )
    .post(
      "/themes/uninstall",
      describeRoute({
        summary: "Uninstall theme",
        description: "Uninstall a theme.",
        operationId: "extension.themes.uninstall",
        responses: {
          200: {
            description: "Theme uninstalled",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
        },
      }),
      validator(
        "json",
        z.object({
          id: z.string(),
        }),
      ),
      async (c) => {
        const { id } = c.req.valid("json")
        await Extension.uninstallTheme(id)
        return c.json(true)
      },
    )
    .get(
      "/keybindings/list",
      describeRoute({
        summary: "List keybindings",
        description: "Get all keybindings.",
        operationId: "extension.keybindings.list",
        responses: {
          200: {
            description: "Keybindings",
            content: {
              "application/json": {
                schema: resolver(Extension.Keybinding.array()),
              },
            },
          },
        },
      }),
      async (c) => {
        const keybindings = await Extension.listKeybindings()
        return c.json(keybindings)
      },
    )
    .post(
      "/keybindings/set",
      describeRoute({
        summary: "Set keybinding",
        description: "Set or update a keybinding.",
        operationId: "extension.keybindings.set",
        responses: {
          200: {
            description: "Keybinding set",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
        },
      }),
      validator(
        "json",
        z.object({
          command: z.string(),
          key: z.string(),
          when: z.string().optional(),
        }),
      ),
      async (c) => {
        const { command, key, when } = c.req.valid("json")
        await Extension.setKeybinding(command, key, when)
        return c.json(true)
      },
    )
    .post(
      "/keybindings/reset",
      describeRoute({
        summary: "Reset keybinding",
        description: "Reset a keybinding to default.",
        operationId: "extension.keybindings.reset",
        responses: {
          200: {
            description: "Keybinding reset",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
        },
      }),
      validator(
        "json",
        z.object({
          command: z.string(),
        }),
      ),
      async (c) => {
        const { command } = c.req.valid("json")
        await Extension.resetKeybinding(command)
        return c.json(true)
      },
    )
    .post(
      "/keybindings/reset-all",
      describeRoute({
        summary: "Reset all keybindings",
        description: "Reset all keybindings to defaults.",
        operationId: "extension.keybindings.resetAll",
        responses: {
          200: {
            description: "All keybindings reset",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
        },
      }),
      async (c) => {
        await Extension.resetAllKeybindings()
        return c.json(true)
      },
    ),
)
