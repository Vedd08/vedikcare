import type { z } from 'zod'

/** First message per top-level field, for forms ({ code: '3–20 letters or numbers' }). */
export function issuesByField(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? '_')
    if (!out[key]) out[key] = issue.message
  }
  return out
}
