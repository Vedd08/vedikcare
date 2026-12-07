import { readdirSync, readFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { dispatch, matchRoute, routePath, ROUTES } from '../../server/router'

const root = join(process.cwd(), 'routes')
const files = (readdirSync(root, { recursive: true }) as string[])
  .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
  .map((f) => f.replace(/\.ts$/, '').split(sep).filter((p, i, a) => !(p === 'index' && i === a.length - 1)).join('/'))

describe('api router', () => {
  it('has every file in routes/ in its table, and nothing else', () => {
    expect(Object.keys(ROUTES).sort()).toEqual(files.sort())
  })

  it('lists only api/router.ts as a Vercel function', () => {
    const fns = (readdirSync(join(process.cwd(), 'api'), { recursive: true }) as string[]).filter((f) => /\.[cm]?[jt]s$/.test(f))
    expect(fns).toEqual(['router.ts'])
  })

  it('server code uses explicit .js on relative imports (Node ESM on Vercel needs it)', () => {
    // Vite and vitest resolve "./x" for us; Vercel runs the transpiled files under plain Node
    // ESM, where "./x" is ERR_MODULE_NOT_FOUND and every /api route fails to load.
    const dirs = ['api', 'routes', 'server', 'src/shared', 'src/content']
    const bad: string[] = []
    for (const dir of dirs) {
      for (const f of readdirSync(join(process.cwd(), dir), { recursive: true }) as string[]) {
        if (f.endsWith('.tsx')) bad.push(`${dir}/${f}: JSX file (Vercel may not compile JSX in server code; use createElement)`)
        if (!/\.tsx?$/.test(f) || f.endsWith('.d.ts')) continue
        const src = readFileSync(join(process.cwd(), dir, f), 'utf8')
        for (const m of src.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"](\.{1,2}\/[^'"]*)['"]/g)) {
          if (!/\.(js|json)$/.test(m[1])) bad.push(`${dir}/${f}: ${m[1]}`)
        }
      }
    }
    expect(bad).toEqual([])
  })

  it('prefers static segments over [param] ones', () => {
    expect(matchRoute('order/lookup')?.pattern).toBe('order/lookup')
    expect(matchRoute('order/abc123')?.pattern).toBe('order/[token]')
    expect(matchRoute('order/abc123/invoice')?.pattern).toBe('order/[token]/invoice')
    expect(matchRoute('admin/orders')?.pattern).toBe('admin/orders')
    expect(matchRoute('admin/orders/VC-1/status')?.pattern).toBe('admin/orders/[id]/status')
    expect(matchRoute('nope')).toBeUndefined()
    expect(matchRoute('')).toBeUndefined()
  })

  it('reads the path from the rewrite, or from the URL', () => {
    expect(routePath(new URL('https://x.in/api/router?__route=admin/orders/VC-1&days=7'))).toBe('admin/orders/VC-1')
    expect(routePath(new URL('https://x.in/api/router?__route=admin%2Forders%2FVC-1'))).toBe('admin/orders/VC-1')
    expect(routePath(new URL('https://x.in/api/pincode/411001'))).toBe('pincode/411001')
    expect(routePath(new URL('https://x.in/api/offers/'))).toBe('offers')
  })

  it('answers 404 for unknown paths and 405 for unknown methods', async () => {
    expect((await dispatch(new Request('https://x.in/api/router?__route=nope'))).status).toBe(404)
    expect((await dispatch(new Request('https://x.in/api/router?__route=offers', { method: 'DELETE' }))).status).toBe(405)
  })

  it('hands the handler its original URL without __route', async () => {
    // pincode/[pin] reads the last path segment; a bad PIN is rejected before any lookup.
    const res = await dispatch(new Request('https://x.in/api/router?__route=pincode/12'))
    expect(res.status).toBe(400)
  })
})
