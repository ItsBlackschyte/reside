import { Hono } from "hono"
import { describeRoute, validator, resolver } from "hono-openapi"
import z from "zod"
import { Git } from "../../git"
import { lazy } from "../../util/lazy"

export const GitRoutes = lazy(() =>
  new Hono()
    .get(
      "/status",
      describeRoute({
        summary: "Get git status",
        description: "Get the git status of all files in the project.",
        operationId: "git.status",
        responses: {
          200: {
            description: "Git status",
            content: {
              "application/json": {
                schema: resolver(Git.StatusFile.array()),
              },
            },
          },
        },
      }),
      async (c) => {
        const status = await Git.status()
        return c.json(status)
      },
    )
    .get(
      "/branches",
      describeRoute({
        summary: "List branches",
        description: "List all branches in the repository.",
        operationId: "git.branches",
        responses: {
          200: {
            description: "Branches",
            content: {
              "application/json": {
                schema: resolver(Git.Branch.array()),
              },
            },
          },
        },
      }),
      async (c) => {
        const branches = await Git.branches()
        return c.json(branches)
      },
    )
    .get(
      "/log",
      describeRoute({
        summary: "Get git log",
        description: "Get the commit history.",
        operationId: "git.log",
        responses: {
          200: {
            description: "Commit log",
            content: {
              "application/json": {
                schema: resolver(Git.LogEntry.array()),
              },
            },
          },
        },
      }),
      validator(
        "query",
        z.object({
          limit: z.coerce.number().int().min(1).max(500).optional(),
        }),
      ),
      async (c) => {
        const limit = c.req.valid("query").limit ?? 50
        const log = await Git.log(limit)
        return c.json(log)
      },
    )
    .post(
      "/stage",
      describeRoute({
        summary: "Stage file",
        description: "Stage a file for commit.",
        operationId: "git.stage",
        responses: {
          200: {
            description: "File staged",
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
          path: z.string(),
        }),
      ),
      async (c) => {
        const { path } = c.req.valid("json")
        await Git.stage(path)
        return c.json(true)
      },
    )
    .post(
      "/unstage",
      describeRoute({
        summary: "Unstage file",
        description: "Unstage a file.",
        operationId: "git.unstage",
        responses: {
          200: {
            description: "File unstaged",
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
          path: z.string(),
        }),
      ),
      async (c) => {
        const { path } = c.req.valid("json")
        await Git.unstage(path)
        return c.json(true)
      },
    )
    .post(
      "/commit",
      describeRoute({
        summary: "Commit changes",
        description: "Commit staged changes.",
        operationId: "git.commit",
        responses: {
          200: {
            description: "Commit created",
            content: {
              "application/json": {
                schema: resolver(z.object({ hash: z.string().optional() })),
              },
            },
          },
        },
      }),
      validator(
        "json",
        z.object({
          message: z.string().min(1),
        }),
      ),
      async (c) => {
        const { message } = c.req.valid("json")
        const hash = await Git.commit(message)
        return c.json({ hash })
      },
    )
    .post(
      "/checkout",
      describeRoute({
        summary: "Checkout branch",
        description: "Switch to a branch.",
        operationId: "git.checkout",
        responses: {
          200: {
            description: "Branch checked out",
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
          branch: z.string(),
        }),
      ),
      async (c) => {
        const { branch } = c.req.valid("json")
        await Git.checkout(branch)
        return c.json(true)
      },
    )
    .post(
      "/branch",
      describeRoute({
        summary: "Create branch",
        description: "Create a new branch.",
        operationId: "git.branch.create",
        responses: {
          200: {
            description: "Branch created",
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
          name: z.string().min(1),
          from: z.string().optional(),
        }),
      ),
      async (c) => {
        const { name, from } = c.req.valid("json")
        await Git.createBranch(name, from)
        return c.json(true)
      },
    )
    .post(
      "/push",
      describeRoute({
        summary: "Push changes",
        description: "Push changes to remote.",
        operationId: "git.push",
        responses: {
          200: {
            description: "Changes pushed",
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
          branch: z.string().optional(),
          upstream: z.string().optional(),
        }),
      ),
      async (c) => {
        const { branch, upstream } = c.req.valid("json")
        await Git.push(branch, upstream)
        return c.json(true)
      },
    )
    .post(
      "/pull",
      describeRoute({
        summary: "Pull changes",
        description: "Pull changes from remote.",
        operationId: "git.pull",
        responses: {
          200: {
            description: "Changes pulled",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
        },
      }),
      async (c) => {
        await Git.pull()
        return c.json(true)
      },
    )
    .post(
      "/discard",
      describeRoute({
        summary: "Discard changes",
        description: "Discard changes in a file.",
        operationId: "git.discard",
        responses: {
          200: {
            description: "Changes discarded",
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
          path: z.string(),
        }),
      ),
      async (c) => {
        const { path } = c.req.valid("json")
        await Git.discard(path)
        return c.json(true)
      },
    ),
)
