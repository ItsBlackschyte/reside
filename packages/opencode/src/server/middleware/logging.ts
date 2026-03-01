import { Log } from "@/util/log"

const log = Log.create({ service: "server:request" })

export function loggingMiddleware() {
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
