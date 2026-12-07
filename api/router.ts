/**
 * The only Vercel function: every /api/* request is rewritten here (vercel.json) and
 * dispatched to its handler in routes/**. See server/router.ts for why.
 */
import { dispatch } from '../server/router.js'

const handle = (request: Request) => dispatch(request)

export { handle as DELETE, handle as GET, handle as HEAD, handle as OPTIONS, handle as PATCH, handle as POST, handle as PUT }
