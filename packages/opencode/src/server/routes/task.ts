import { Hono } from "hono"
import { describeRoute, validator, resolver } from "hono-openapi"
import z from "zod"
import { Task } from "../../task"
import { Storage } from "../../storage/storage"
import { errors } from "../error"
import { lazy } from "../../util/lazy"

export const TaskRoutes = lazy(() =>
  new Hono()
    .get(
      "/config",
      describeRoute({
        summary: "List task configs",
        description: "Get a list of all available task configurations (e.g., npm scripts, custom tasks).",
        operationId: "task.config.list",
        responses: {
          200: {
            description: "List of task configurations",
            content: {
              "application/json": {
                schema: resolver(Task.Config.array()),
              },
            },
          },
        },
      }),
      async (c) => {
        const configs = await Task.listConfigs()
        return c.json(configs)
      },
    )
    .get(
      "/run",
      describeRoute({
        summary: "List running tasks",
        description: "Get a list of all currently running and recently finished tasks.",
        operationId: "task.run.list",
        responses: {
          200: {
            description: "List of task runs",
            content: {
              "application/json": {
                schema: resolver(Task.Run.array()),
              },
            },
          },
        },
      }),
      async (c) => {
        const runs = Task.listRuns()
        return c.json(runs)
      },
    )
    .get(
      "/run/:taskID",
      describeRoute({
        summary: "Get task run",
        description: "Get details about a specific task run.",
        operationId: "task.run.get",
        responses: {
          200: {
            description: "Task run details",
            content: {
              "application/json": {
                schema: resolver(Task.Run),
              },
            },
          },
          ...errors(404),
        },
      }),
      validator("param", z.object({ taskID: z.string() })),
      async (c) => {
        const { taskID } = c.req.valid("param")
        const run = Task.getRun(taskID)
        if (!run) {
          throw new Storage.NotFoundError({ message: "Task run not found" })
        }
        return c.json(run)
      },
    )
    .get(
      "/run/:taskID/output",
      describeRoute({
        summary: "Get task output",
        description: "Get the output from a specific task run.",
        operationId: "task.run.output",
        responses: {
          200: {
            description: "Task output",
            content: {
              "application/json": {
                schema: resolver(z.object({ output: z.string() })),
              },
            },
          },
          ...errors(404),
        },
      }),
      validator("param", z.object({ taskID: z.string() })),
      async (c) => {
        const { taskID } = c.req.valid("param")
        const output = Task.getRunOutput(taskID)
        if (output === undefined) {
          throw new Storage.NotFoundError({ message: "Task run not found" })
        }
        return c.json({ output })
      },
    )
    .post(
      "/run",
      describeRoute({
        summary: "Start task",
        description: "Start a new task run from a configuration.",
        operationId: "task.run.start",
        responses: {
          200: {
            description: "Task started",
            content: {
              "application/json": {
                schema: resolver(Task.Run),
              },
            },
          },
          ...errors(400),
        },
      }),
      validator(
        "json",
        z.object({
          configId: z.string().describe("The ID of the task configuration to run"),
        }),
      ),
      async (c) => {
        const { configId } = c.req.valid("json")
        const run = await Task.run(configId)
        return c.json(run)
      },
    )
    .post(
      "/run/:taskID/stop",
      describeRoute({
        summary: "Stop task",
        description: "Stop a running task.",
        operationId: "task.run.stop",
        responses: {
          200: {
            description: "Task stopped",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
          ...errors(404),
        },
      }),
      validator("param", z.object({ taskID: z.string() })),
      async (c) => {
        const { taskID } = c.req.valid("param")
        const stopped = await Task.stop(taskID)
        return c.json(stopped)
      },
    )
    .delete(
      "/run/:taskID",
      describeRoute({
        summary: "Clear task",
        description: "Clear a finished task run from history.",
        operationId: "task.run.clear",
        responses: {
          200: {
            description: "Task cleared",
            content: {
              "application/json": {
                schema: resolver(z.boolean()),
              },
            },
          },
          ...errors(404),
        },
      }),
      validator("param", z.object({ taskID: z.string() })),
      async (c) => {
        const { taskID } = c.req.valid("param")
        const cleared = await Task.clear(taskID)
        return c.json(cleared)
      },
    ),
)
