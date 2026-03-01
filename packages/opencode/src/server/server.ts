import { Hono } from "hono"
import { generateSpecs, openAPIRouteHandler, validator } from "hono-openapi"
import { proxy } from "hono/proxy"
import { websocket } from "hono/bun"
import z from "zod"
import { Log } from "@/util/log"
import { lazy } from "@/util/lazy"
import { MDNS } from "./mdns"

import { errorMiddleware, authMiddleware, corsMiddleware, loggingMiddleware, instanceMiddleware } from "./middleware"
import { GlobalRoutes } from "./routes/global"
import { AuthRoutes } from "./routes/auth"
import { ProjectRoutes } from "./routes/project"
import { SessionRoutes } from "./routes/session"
import { PtyRoutes } from "./routes/pty"
import { McpRoutes } from "./routes/mcp"
import { FileRoutes } from "./routes/file"
import { ConfigRoutes } from "./routes/config"
import { ExperimentalRoutes } from "./routes/experimental"
import { ProviderRoutes } from "./routes/provider"
import { QuestionRoutes } from "./routes/question"
import { PermissionRoutes } from "./routes/permission"
import { TaskRoutes } from "./routes/task"
import { TuiRoutes } from "./routes/tui"
import { LspRoutes } from "./routes/lsp"
import { GitRoutes } from "./routes/git"
import { DebugRoutes } from "./routes/debug"
import { ExtensionRoutes } from "./routes/extension"
import { AppRoutes } from "./routes/app"
import { EventRoutes } from "./routes/event"

// @ts-ignore
globalThis.AI_SDK_LOG_WARNINGS = false

export namespace Server {
  const log = Log.create({ service: "server" })

  let _url: URL | undefined
  let _corsWhitelist: string[] = []

  export function url(): URL {
    return _url ?? new URL("http://localhost:4096")
  }

  const app = new Hono()

  export const App: () => Hono = lazy(() =>
    app
      .onError(errorMiddleware())
      .use(authMiddleware())
      .use(loggingMiddleware())
      .use(corsMiddleware({ whitelist: _corsWhitelist }))
      .route("/global", GlobalRoutes())
      .route("/auth", AuthRoutes())
      .use(instanceMiddleware())
      .get(
        "/doc",
        openAPIRouteHandler(app, {
          documentation: {
            info: {
              title: "riside",
              version: "0.0.3",
              description: "RISIDE API",
            },
            openapi: "3.1.1",
          },
        }),
      )
      .use(validator("query", z.object({ directory: z.string().optional() })))
      .route("/project", ProjectRoutes())
      .route("/pty", PtyRoutes())
      .route("/config", ConfigRoutes())
      .route("/experimental", ExperimentalRoutes())
      .route("/session", SessionRoutes())
      .route("/permission", PermissionRoutes())
      .route("/question", QuestionRoutes())
      .route("/provider", ProviderRoutes())
      .route("/", FileRoutes())
      .route("/mcp", McpRoutes())
      .route("/task", TaskRoutes())
      .route("/tui", TuiRoutes())
      .route("/instance", AppRoutes())
      .route("/event", EventRoutes())
      .route("/lsp", LspRoutes())
      .route("/git", GitRoutes())
      .route("/debug", DebugRoutes())
      .route("/extension", ExtensionRoutes())
      .all("/*", async (c) => {
        const path = c.req.path
        const response = await proxy(`https://app.opencode.ai${path}`, {
          ...c.req,
          headers: {
            ...c.req.raw.headers,
            host: "app.opencode.ai",
          },
        })
        response.headers.set(
          "Content-Security-Policy",
          "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; media-src 'self' data:; connect-src 'self' data:",
        )
        return response
      }) as unknown as Hono,
  )

  export async function openapi() {
    const result = await generateSpecs(App() as Hono, {
      documentation: {
        info: {
          title: "riside",
          version: "1.0.0",
          description: "RISIDE API",
        },
        openapi: "3.1.1",
      },
    })
    return result
  }

  export function listen(opts: {
    port: number
    hostname: string
    mdns?: boolean
    mdnsDomain?: string
    cors?: string[]
  }) {
    _corsWhitelist = opts.cors ?? []

    const args = {
      hostname: opts.hostname,
      idleTimeout: 0,
      fetch: App().fetch,
      websocket: websocket,
    } as const

    const tryServe = (port: number) => {
      try {
        return Bun.serve({ ...args, port })
      } catch {
        return undefined
      }
    }

    const server = opts.port === 0 ? (tryServe(4096) ?? tryServe(0)) : tryServe(opts.port)
    if (!server) throw new Error(`Failed to start server on port ${opts.port}`)

    _url = server.url

    const shouldPublishMDNS =
      opts.mdns &&
      server.port &&
      opts.hostname !== "127.0.0.1" &&
      opts.hostname !== "localhost" &&
      opts.hostname !== "::1"

    if (shouldPublishMDNS) {
      MDNS.publish(server.port!, opts.mdnsDomain)
    } else if (opts.mdns) {
      log.warn("mDNS enabled but hostname is loopback; skipping mDNS publish")
    }

    const originalStop = server.stop.bind(server)
    server.stop = async (closeActiveConnections?: boolean) => {
      if (shouldPublishMDNS) MDNS.unpublish()
      return originalStop(closeActiveConnections)
    }

    return server
  }
}
