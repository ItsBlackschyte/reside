import { Instance } from "@/project/instance"
import { InstanceBootstrap } from "@/project/bootstrap"
import type { MiddlewareHandler } from "hono"

export function instanceMiddleware(): MiddlewareHandler {
  return async (c, next) => {
    if (c.req.path === "/log") return next()
    const raw = c.req.query("directory") || c.req.header("x-opencode-directory") || process.cwd()
    const directory = (() => {
      try {
        return decodeURIComponent(raw)
      } catch {
        return raw
      }
    })()
    return Instance.provide({
      directory,
      init: InstanceBootstrap,
      async fn() {
        return next()
      },
    })
  }
}
