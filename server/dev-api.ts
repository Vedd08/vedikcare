/**
 * Local /api for `vite` and `vite preview`: serves the same Web-standard handlers in
 * api/** that Vercel deploys (file-based routes, [param] segments), so local development
 * and Playwright tests don't need a Vercel account. Not used in production.
 */
import { readdirSync, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join, relative, sep } from 'node:path'
import { createServer, loadEnv, type Plugin, type ViteDevServer } from 'vite'

type Route = { file: string; parts: string[] }

function scan(dir: string, root: string, out: Route[] = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) scan(full, root, out)
    else if (/\.ts$/.test(name) && !name.endsWith('.test.ts')) {
      const parts = relative(root, full).replace(/\.ts$/, '').split(sep)
      if (parts[parts.length - 1] === 'index') parts.pop()
      out.push({ file: full, parts })
    }
  }
  // Static segments win over [param] segments.
  return out.sort((a, b) => a.parts.filter((p) => p.startsWith('[')).length - b.parts.filter((p) => p.startsWith('[')).length)
}

function match(routes: Route[], pathname: string) {
  const segs = pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean)
  return routes.find((r) => r.parts.length === segs.length && r.parts.every((p, i) => p.startsWith('[') || p === segs[i]))
}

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
  const root = join(process.cwd(), 'api')
  let loader: ViteDevServer | null = null

  const middleware = (getLoader: () => Promise<ViteDevServer>) => async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    if (!url.pathname.startsWith('/api/')) return next()
    const route = match(scan(root, root), url.pathname)
    if (!route) return send(res, Response.json({ error: 'Not found' }, { status: 404 }))
    try {
      const mod = (await (await getLoader()).ssrLoadModule(route.file)) as Record<string, (r: Request) => Promise<Response>>
      const handler = mod[req.method ?? 'GET']
      if (!handler) return send(res, Response.json({ error: 'Method not allowed' }, { status: 405 }))
      const host = req.headers.host ?? 'localhost'
      await send(res, await handler(await toRequest(req, `http://${host}`)))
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
