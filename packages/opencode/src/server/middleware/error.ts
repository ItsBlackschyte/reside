import { type ErrorHandler } from "hono"
import { HTTPException } from "hono/http-exception"
import { NamedError } from "@opencode-ai/util/error"
import { Storage } from "@/storage/storage"
import { Provider } from "@/provider/provider"
import { Log } from "@/util/log"
import type { ContentfulStatusCode } from "hono/utils/http-status"

const log = Log.create({ service: "server:error" })

export function errorMiddleware(): ErrorHandler {
  return (err, c) => {
    log.error("failed", {
      error: err,
    })
    if (err instanceof NamedError) {
      let status: ContentfulStatusCode
      if (err instanceof Storage.NotFoundError) status = 404
      else if (err instanceof Provider.ModelNotFoundError) status = 400
      else if (err.name.startsWith("Worktree")) status = 400
      else status = 500
      return c.json(err.toObject(), { status })
    }
    if (err instanceof HTTPException) return err.getResponse()
    const message = err instanceof Error && err.stack ? err.stack : err.toString()
    return c.json(new NamedError.Unknown({ message }).toObject(), {
      status: 500,
    })
  }
}
