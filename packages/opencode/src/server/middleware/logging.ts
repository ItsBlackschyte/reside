import { Log } from "@/util/log"
import type { MiddlewareHandler } from "hono"

const log = Log.create({ service: "server:request" })

export function loggingMiddleware(): MiddlewareHandler {
  return async (c, next) => {
    const skipLogging = c.req.path === "/log"
    if (!skipLogging) {
      log.info("request", {
        method: c.req.method,
        path: c.req.path,
      })
    }
    const timer = log.time("request", {
      method: c.req.method,
      path: c.req.path,
    })
    await next()
    if (!skipLogging) {
      timer.stop()
    }
  }
}
