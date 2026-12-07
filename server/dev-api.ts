/**
 * Local /api for `vite` and `vite preview`: runs the same router Vercel deploys
 * (server/router.ts → handlers in routes/**), so local development and Playwright tests
 * don't need a Vercel account. Not used in production.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import { createServer, loadEnv, type Plugin, type ViteDevServer } from 'vite'

async function toRequest(req: IncomingMessage, origin: string) {
  const chunks: Buffer[] = []
  if (req.method !== 'GET' && req.method !== 'HEAD') for await (const c of req) chunks.push(c as Buffer)
  const headers = new Headers()
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v)
  return new Request(new URL(req.url ?? '/', origin), {
    method: req.method,
    headers,
    body: chunks.length ? Buffer.concat(chunks) : undefined,
  })
}

async function send(res: ServerResponse, response: Response) {
  res.statusCode = response.status
  response.headers.forEach((v, k) => res.setHeader(k, v))
  res.end(Buffer.from(await response.arrayBuffer()))
}

export function devApi(): Plugin {
  const router = join(process.cwd(), 'server', 'router.ts')
  let loader: ViteDevServer | null = null

  const middleware = (getLoader: () => Promise<ViteDevServer>) => async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    if (!url.pathname.startsWith('/api/')) return next()
    try {
      // Loaded through Vite on every request, so handler edits apply without a restart.
      const { dispatch } = (await (await getLoader()).ssrLoadModule(router)) as { dispatch: (r: Request) => Promise<Response> }
      const host = req.headers.host ?? 'localhost'
      await send(res, await dispatch(await toRequest(req, `http://${host}`)))
    } catch (err) {
      console.error('[dev-api]', url.pathname, err)
      send(res, Response.json({ error: 'Internal error' }, { status: 500 }))
    }
  }

  return {
    name: 'vedikcare-dev-api',
    config(_, { mode }) {
      // Server-side env (.env, .env.local) for the handlers — same names as on Vercel.
      const env = loadEnv(mode, process.cwd(), '')
      for (const [k, v] of Object.entries(env)) if (process.env[k] === undefined) process.env[k] = v
    },
    configureServer(server) {
      server.middlewares.use(middleware(async () => server))
    },
    configurePreviewServer(server) {
      server.middlewares.use(
        middleware(async () => {
          loader ??= await createServer({ server: { middlewareMode: true }, appType: 'custom', configFile: false, logLevel: 'error' })
          return loader
        }),
      )
    },
  }
}
