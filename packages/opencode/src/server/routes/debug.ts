import { Hono } from "hono"
import { describeRoute, validator, resolver } from "hono-openapi"
import z from "zod"
import { Debug } from "../../debug"
import { lazy } from "../../util/lazy"

export const DebugRoutes = lazy(() =>
  new Hono()
    .get(
      "/breakpoints",
      describeRoute({
        summary: "Get breakpoints",
        description: "Get all breakpoints.",
        operationId: "debug.breakpoints",
        responses: {
          200: {
            description: "Breakpoints",
            content: {
              "application/json": {
                schema: resolver(Debug.Breakpoint.array()),
              },
            },
          },
        },
      }),
      async (c) => {
        const breakpoints = Debug.getBreakpoints()
        return c.json(breakpoints)
      },
    )
    .post(
      "/breakpoint",
      describeRoute({
        summary: "Set breakpoint",
        description: "Set a breakpoint at a file and line.",
        operationId: "debug.breakpoint.set",
        responses: {
          200: {
            description: "Breakpoint set",
            content: {
              "application/json": {
                schema: resolver(Debug.Breakpoint),
              },
            },
          },
        },
      }),
      validator(
        "json",
        z.object({
          file: z.string(),
          line: z.number().int().min(1),
          condition: z.string().optional(),
        }),
      ),
      async (c) => {
        const { file, line, condition } = c.req.valid("json")
        const breakpoint = await Debug.setBreakpoint(file, line, condition)
        return c.json(breakpoint)
      },
    )
    .delete(
      "/breakpoint/:id",
      describeRoute({
        summary: "Remove breakpoint",
        description: "Remove a breakpoint.",
        operationId: "debug.breakpoint.remove",
        responses: {
          200: {
            description: "Breakpoint removed",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
        },
      }),
      async (c) => {
        const id = c.req.param("id")
        Debug.removeBreakpoint(id)
        return c.json(true)
      },
    )
    .post(
      "/clear-breakpoints",
      describeRoute({
        summary: "Clear all breakpoints",
        description: "Remove all breakpoints.",
        operationId: "debug.breakpoints.clear",
        responses: {
          200: {
            description: "Breakpoints cleared",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
        },
      }),
      async (c) => {
        Debug.clearBreakpoints()
        return c.json(true)
      },
    )
    .post(
      "/start",
      describeRoute({
        summary: "Start debugging",
        description: "Start a debug session.",
        operationId: "debug.start",
        responses: {
          200: {
            description: "Debugging started",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
        },
      }),
      validator("json", Debug.Configuration),
      async (c) => {
        const config = c.req.valid("json")
        await Debug.startDebugging(config)
        return c.json(true)
      },
    )
    .post(
      "/stop",
      describeRoute({
        summary: "Stop debugging",
        description: "Stop the current debug session.",
        operationId: "debug.stop",
        responses: {
          200: {
            description: "Debugging stopped",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
        },
      }),
      async (c) => {
        await Debug.stopDebugging()
        return c.json(true)
      },
    )
    .post(
      "/continue",
      describeRoute({
        summary: "Continue execution",
        description: "Continue execution.",
        operationId: "debug.continue",
        responses: {
          200: {
            description: "Continued",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
        },
      }),
      async (c) => {
        await Debug.continueExecution()
        return c.json(true)
      },
    )
    .post(
      "/step-over",
      describeRoute({
        summary: "Step over",
        description: "Step over the current line.",
        operationId: "debug.stepOver",
        responses: {
          200: {
            description: "Stepped over",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
        },
      }),
      async (c) => {
        await Debug.stepOver()
        return c.json(true)
      },
    )
    .post(
      "/step-into",
      describeRoute({
        summary: "Step into",
        description: "Step into the current function.",
        operationId: "debug.stepInto",
        responses: {
          200: {
            description: "Stepped into",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
        },
      }),
      async (c) => {
        await Debug.stepInto()
        return c.json(true)
      },
    )
    .post(
      "/step-out",
      describeRoute({
        summary: "Step out",
        description: "Step out of the current function.",
        operationId: "debug.stepOut",
        responses: {
          200: {
            description: "Stepped out",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
        },
      }),
      async (c) => {
        await Debug.stepOut()
        return c.json(true)
      },
    )
    .get(
      "/stack-trace",
      describeRoute({
        summary: "Get stack trace",
        description: "Get the current call stack.",
        operationId: "debug.stackTrace",
        responses: {
          200: {
            description: "Stack trace",
            content: {
              "application/json": {
                schema: resolver(Debug.StackFrame.array()),
              },
            },
          },
        },
      }),
      async (c) => {
        const frames = await Debug.stackTrace()
        return c.json(frames)
      },
    )
    .get(
      "/variables/:frameId",
      describeRoute({
        summary: "Get variables",
        description: "Get variables for a stack frame.",
        operationId: "debug.variables",
        responses: {
          200: {
            description: "Variables",
            content: {
              "application/json": {
                schema: resolver(Debug.Variable.array()),
              },
            },
          },
        },
      }),
      async (c) => {
        const frameId = parseInt(c.req.param("frameId"), 10)
        const variables = await Debug.variables(frameId)
        return c.json(variables)
      },
    )
    .get(
      "/configurations",
      describeRoute({
        summary: "Get launch configurations",
        description: "Get all launch configurations from .vscode/launch.json.",
        operationId: "debug.configurations",
        responses: {
          200: {
            description: "Launch configurations",
            content: {
              "application/json": {
                schema: resolver(Debug.LaunchConfigurations),
              },
            },
          },
        },
      }),
      async (c) => {
        const configs = await Debug.loadLaunchConfigurations()
        return c.json(configs)
      },
    )
    .get(
      "/status",
      describeRoute({
        summary: "Get debug status",
        description: "Check if a debug session is active.",
        operationId: "debug.status",
        responses: {
          200: {
            description: "Debug status",
            content: {
              "application/json": {
                schema: resolver(z.object({ active: z.boolean() })),
              },
            },
          },
        },
      }),
      async (c) => {
        return c.json({ active: Debug.isActive() })
      },
    ),
)
