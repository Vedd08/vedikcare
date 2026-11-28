/**
 * DEV ONLY — create (or reset the password of) an admin user in the LOCAL Supabase.
 *   npm run admin:create -- admin@vedikcare.test
 * The email must also be listed in ADMIN_EMAILS. For the live site, invite admins from the
 * Supabase dashboard instead (see README → "Adding admins on the live site").
 */
import { randomBytes } from 'node:crypto'
import { db, isLocalDatabase } from '../server/db'

if (!isLocalDatabase()) {
  console.error('✗ admin:create only runs against the local database. On the live site, invite admins from the Supabase dashboard.')
  process.exit(1)
}
const email = (process.argv[2] ?? '').trim().toLowerCase()
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: npm run admin:create -- you@example.com')
  process.exit(1)
}
const password = process.argv[3] ?? `Vc-${randomBytes(9).toString('base64url')}`

const { data: list } = await db().auth.admin.listUsers({ page: 1, perPage: 1000 })
const existing = list?.users.find((u) => u.email?.toLowerCase() === email)
const { error } = existing
  ? await db().auth.admin.updateUserById(existing.id, { password, email_confirm: true })
  : await db().auth.admin.createUser({ email, password, email_confirm: true })
if (error) {
  console.error('✗', error.message)
  process.exit(1)
}
const allow = (process.env.ADMIN_EMAILS ?? '').toLowerCase().split(',').map((s) => s.trim())
console.log(`\n✓ Local admin ${existing ? 'password reset' : 'created'}`)
console.log(`  Email:    ${email}`)
console.log(`  Password: ${password}`)
console.log(`  Sign in:  http://localhost:5199/admin/login`)
if (!allow.includes(email)) console.log(`\n⚠ Add ${email} to ADMIN_EMAILS in .env, or the dashboard will refuse it.`)
