/** Injected by vite.config.ts from the SHIPPING_PAISE env value ('' = to be confirmed). */
declare const __SHIPPING_PAISE__: string
/** Injected by vite.config.ts: true when Shadowfax is configured (live courier rates per pincode). */
declare const __LIVE_SHIPPING__: boolean
/** Injected by vite.config.ts from WHATSAPP_ENABLED (true only when the WhatsApp Business API is live). */
declare const __WHATSAPP_ENABLED__: boolean
/** Cash on delivery offered at checkout (COD_ENABLED=true; the server checks it again). */
declare const __COD_ENABLED__: boolean
/** PAYMENTS_MODE=live at build time (real payments; the admin hides its TEST MODE strip). */
declare const __PAYMENTS_LIVE__: boolean
/** GST_REGISTERED at build time: false = no GSTIN (plain invoices, delivery within Gujarat only). */
declare const __GST_REGISTERED__: boolean
/** Injected by vite.config.ts: the Supabase project URL and public anon key ('' when not set for the build). */
declare const __SUPABASE_URL__: string
declare const __SUPABASE_ANON_KEY__: string
