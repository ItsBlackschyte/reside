import { cors } from "hono/cors"

export interface CorsConfig {
  whitelist: string[]
}

export function corsMiddleware(config: CorsConfig = { whitelist: [] }) {
  return cors({
    origin(input) {
      if (!input) return

      if (input.startsWith("http://localhost:")) return input
      if (input.startsWith("http://127.0.0.1:")) return input
      if (input === "tauri://localhost" || input === "http://tauri.localhost") return input

      if (/^https:\/\/([a-z0-9-]+\.)*riside\.com$/.test(input)) {
        return input
      }
      if (/^https:\/\/([a-z0-9-]+\.)*opencode\.ai$/.test(input)) {
        return input
      }
      if (config.whitelist.includes(input)) {
        return input
      }

      return
    },
  })
}
