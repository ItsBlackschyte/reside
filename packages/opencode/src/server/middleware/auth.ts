import { Hono, type MiddlewareHandler } from "hono"
import { basicAuth } from "hono/basic-auth"
import { Flag } from "@/flag/flag"
import { Log } from "@/util/log"

const log = Log.create({ service: "server:auth" })

export function authMiddleware(): MiddlewareHandler {
  return async (c, next) => {
    const password = Flag.OPENCODE_SERVER_PASSWORD
    if (!password) return next()
    const username = Flag.OPENCODE_SERVER_USERNAME ?? "riside"
    return basicAuth({ username, password })(c, next)
  }
}
