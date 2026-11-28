/** Small helpers for Web-standard (Request → Response) API handlers. */

export function json(data: unknown, init: ResponseInit & { cache?: string } = {}) {
  const { cache, headers, ...rest } = init
  return new Response(JSON.stringify(data), {
    ...rest,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': cache ?? 'no-store',
      'x-content-type-options': 'nosniff',
      ...headers,
    },
  })
}

export const badRequest = (message: string) => json({ error: message }, { status: 400 })
export const methodNotAllowed = () => json({ error: 'Method not allowed' }, { status: 405 })

/** Decoded path segment by index: /api/admin/orders/:id → index 3 is :id. */
export const pathSegment = (request: Request, index: number) => decodeURIComponent(new URL(request.url).pathname.split('/').filter(Boolean)[index] ?? '')

/** Last path segment of the request URL (for dynamic routes like /api/pincode/[pin]). */
export const lastSegment = (request: Request) => new URL(request.url).pathname.split('/').filter(Boolean).pop() ?? ''

/**
 * Logging without personal data: only an event name and non-identifying fields.
 * Never pass names, emails, phone numbers, addresses or GSTINs here.
 */
export function log(event: string, fields: Record<string, string | number | boolean | undefined> = {}) {
  console.log(JSON.stringify({ t: new Date().toISOString(), event, ...fields }))
}
