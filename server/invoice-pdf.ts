/**
 * A4 invoice (GstInvoice.dc.html) rendered with @react-pdf/renderer: a GST tax invoice, or a plain
 * invoice without GST when the seller has no GSTIN.
 * The design is 794 px wide (A4 at 96 dpi); A4 is 595 pt, so every design px × 0.75 = pt.
 * Fonts are bundled TTFs that include the ₹ glyph (U+20B9) — see server/fonts and the
 * `includeFiles` entry in vercel.json.
 *
 * Written with createElement (h) rather than JSX on purpose: Vercel transpiles each server
 * file on its own and runs it under plain Node, and a JSX setting it might not apply would
 * leave raw <Text> tags in the output and crash every /api route at load.
 */
import { Document, Font, Image, Page, Path, renderToBuffer, StyleSheet, Svg, Text, View } from '@react-pdf/renderer'
import type { Style } from '@react-pdf/types'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement as h, type ReactElement } from 'react'
import { isPending, type Cell, type InvoiceData } from './invoice-data.js'

const ROOT = process.cwd()
const asset = (p: string) => join(ROOT, 'server', p)

let fontsReady = false
function registerFonts() {
  if (fontsReady) return
  Font.register({
    family: 'Montserrat',
    fonts: [
      { src: asset('fonts/Montserrat-500.ttf'), fontWeight: 500 },
      { src: asset('fonts/Montserrat-700.ttf'), fontWeight: 700 },
      { src: asset('fonts/Montserrat-800.ttf'), fontWeight: 800 },
    ],
  })
  Font.register({ family: 'Playfair', fonts: [{ src: asset('fonts/PlayfairDisplay-800.ttf'), fontWeight: 800 }] })
  // Never break words with hyphens.
  Font.registerHyphenationCallback((word) => [word])
  fontsReady = true
}

const px = (v: number) => v * 0.75
const C = { ink: '#1E140D', head: '#2B1A10', k: '#6B4E1A', rule: '#CDBFA8', ph: '#9A5B12', foot: '#3E2E20', sub: '#5A4632', gold: '#C9962B' }

const s = StyleSheet.create({
  page: { paddingVertical: px(48), paddingHorizontal: px(52), fontFamily: 'Montserrat', fontWeight: 500, fontSize: px(11.5), color: C.ink, lineHeight: 1.6 },
  k: { fontWeight: 700, fontSize: px(10), letterSpacing: px(10) * 0.14, color: C.k, textTransform: 'uppercase', lineHeight: 1.3 },
  th: { fontWeight: 700, fontSize: px(10), color: C.head, paddingVertical: px(8), paddingHorizontal: px(6), letterSpacing: px(10) * 0.04, lineHeight: 1.2 },
  td: { fontSize: px(11.5), paddingVertical: px(9), paddingHorizontal: px(6), lineHeight: 1.45 },
  ph: { color: C.ph, fontWeight: 700 },
})

const COLS = [
  { key: 'n', w: 4, label: '#' },
  { key: 'description', w: 31, label: 'Description' },
  { key: 'hsn', w: 8, label: 'HSN' },
  { key: 'qty', w: 5, label: 'Qty', right: true },
  { key: 'mrp', w: 10, label: 'MRP', right: true },
  { key: 'discount', w: 10, label: 'Discount', right: true },
  { key: 'taxable', w: 12, label: 'Taxable value', right: true },
  { key: 'gst', w: 7, label: 'GST', right: true },
  { key: 'total', w: 13, label: 'Total', right: true },
] as const

type TextStyle = Style | Style[]

/** A Text; children may be strings, numbers, elements or false (skipped). */
const T = (style: TextStyle | undefined, ...children: (string | number | ReactElement | false | null | undefined)[]) =>
  h(Text, style === undefined ? null : { style }, ...children)

/** A cell value: a string, or a pending placeholder shown in the placeholder colour. */
function V(c: Cell, style?: TextStyle, key?: string | number) {
  const base = Array.isArray(style) ? style : style ? [style] : []
  return isPending(c) ? h(Text, { key, style: [...base, s.ph] }, c.pending) : h(Text, { key, style: base }, c)
}

function invoiceDocument(d: InvoiceData) {
  const meta: [string, string, boolean?][] = [
    ['Invoice no.', d.invoiceNo, true],
    ['Invoice date', d.invoiceDate],
    ['Order no.', d.orderNo],
    ['Payment', `${d.paymentLine}\n${d.paymentRef}`],
    ['Place of supply', d.placeOfSupply],
  ]
  const align = (c: (typeof COLS)[number]) => ('right' in c && c.right ? 'right' : 'left') as 'right' | 'left'

  return h(
    Document,
    { title: `${d.title} ${d.invoiceNo}`, author: 'VedikCare', creator: 'VedikCare', producer: 'VedikCare' },
    h(
      Page,
      { size: 'A4', style: s.page },
      d.draft &&
        h(
          View,
          { fixed: true, style: { position: 'absolute', top: 330, left: 0, right: 0, alignItems: 'center' } },
          T({ fontFamily: 'Montserrat', fontWeight: 800, fontSize: 64, color: '#B4372A', opacity: 0.13, transform: 'rotate(-28deg)', letterSpacing: 4 }, 'DRAFT — TEST'),
        ),

      // Header
      h(
        View,
        { style: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingBottom: px(16), borderBottomWidth: px(2), borderBottomColor: C.head } },
        h(
          View,
          { style: { flexDirection: 'row', alignItems: 'center', gap: px(10) } },
          h(Image, { src: readFileSync(asset('assets/logo-mark.png')), style: { height: px(46), width: px(46) * (326 / 220) } }),
          h(Image, { src: readFileSync(asset('assets/logo-wordmark.png')), style: { height: px(24), width: px(24) * (559 / 110) } }),
        ),
        h(
          View,
          { style: { alignItems: 'flex-end' } },
          T({ fontFamily: 'Playfair', fontWeight: 800, fontSize: px(26), color: C.head, lineHeight: 1 }, d.title),
          T({ fontWeight: 700, fontSize: px(10.5), color: C.sub, marginTop: px(4), lineHeight: 1.2 }, 'Original for recipient'),
          h(
            Svg,
            { width: px(110), height: px(12), viewBox: '0 0 230 26', style: { marginTop: px(4) } },
            h(Path, { d: 'M2 18 C 60 4, 150 2, 228 14', stroke: C.gold, strokeWidth: 5, strokeLinecap: 'round', fill: 'none' }),
          ),
        ),
      ),

      // Seller + invoice meta
      h(
        View,
        { style: { flexDirection: 'row', gap: px(22), marginTop: px(16) } },
        h(
          View,
          { style: { flex: 1.3 } },
          T(s.k, 'Sold by'),
          T({ fontWeight: 800, fontSize: px(12.5), marginTop: px(3) }, d.seller.name),
          T(undefined, d.seller.address),
          T(undefined, 'GSTIN: ', V(d.seller.gstin), ' · ', d.seller.stateLine),
          T(undefined, d.seller.fssai, ' · ', V(d.seller.email)),
        ),
        h(
          View,
          { style: { flex: 1 } },
          ...meta.map(([label, value, strong]) =>
            h(
              View,
              { key: label, style: { flexDirection: 'row', gap: px(10), marginBottom: px(3) } },
              T([s.k, { width: px(104), paddingTop: px(2) }], label),
              T([{ flex: 1 }, strong ? { fontWeight: 800 } : {}], value),
            ),
          ),
        ),
      ),

      // Bill to / Ship to
      h(
        View,
        { style: { flexDirection: 'row', gap: px(22), marginTop: px(16), paddingVertical: px(14), paddingHorizontal: px(16), borderWidth: 0.75, borderColor: C.rule, borderRadius: px(10) } },
        h(
          View,
          { style: { flex: 1 } },
          T(s.k, 'Bill to'),
          T({ fontWeight: 800, fontSize: px(12.5) }, d.billTo.name),
          ...d.billTo.lines.map((l, i) => h(Text, { key: i }, l)),
          T(undefined, d.billTo.contact),
          ...(d.billTo.gstin ? [T(undefined, d.billTo.gstin)] : []),
        ),
        h(
          View,
          { style: { flex: 1 } },
          T(s.k, 'Ship to'),
          T({ fontWeight: 800, fontSize: px(12.5) }, d.shipTo.name),
          ...d.shipTo.lines.map((l, i) => h(Text, { key: i }, l)),
          T(undefined, d.shipTo.contact),
        ),
      ),

      // Line items
      h(
        View,
        { style: { marginTop: px(20) } },
        h(
          View,
          { style: { flexDirection: 'row', borderBottomWidth: px(1.5), borderBottomColor: C.head } },
          ...COLS.map((c) => h(Text, { key: c.key, style: [s.th, { width: `${c.w}%`, textAlign: align(c) }] }, c.label)),
        ),
        ...d.rows.map((r, i) =>
          h(
            View,
            { key: i, style: { flexDirection: 'row', borderBottomWidth: 0.75, borderBottomColor: C.rule }, wrap: false },
            ...COLS.map((c) => {
              const st: Style[] = [s.td, { width: `${c.w}%`, textAlign: align(c) }]
              if (c.key === 'n') return h(Text, { key: c.key, style: st }, r.qty ? String(i + 1) : '')
              if (c.key === 'description')
                return h(View, { key: c.key, style: st }, T({ fontWeight: 800 }, r.description), r.detail ? T(undefined, r.detail) : null)
              return V(r[c.key] as Cell, [...st, c.key === 'total' ? { fontWeight: 800 } : {}], c.key)
            }),
          ),
        ),
      ),

      // Words + totals
      h(
        View,
        { style: { flexDirection: 'row', justifyContent: 'space-between', gap: px(24), marginTop: px(18) } },
        h(View, { style: { flex: 1 } }, T(s.k, 'Amount in words'), T(undefined, d.amountInWords), T([s.k, { marginTop: px(12) }], 'Tax note'), T(undefined, d.taxNote)),
        h(
          View,
          { style: { width: px(280), borderWidth: 0.75, borderColor: C.rule, borderRadius: px(10), paddingVertical: px(12), paddingHorizontal: px(14) } },
          ...d.totals.map((t, i) =>
            h(
              View,
              {
                key: i,
                style: [
                  { flexDirection: 'row', justifyContent: 'space-between', marginBottom: px(6) },
                  t.strong ? { borderTopWidth: px(1.5), borderTopColor: C.head, paddingTop: px(8), marginTop: px(2), marginBottom: 0 } : {},
                ],
              },
              V(t.label, t.strong ? { fontWeight: 800, fontSize: px(13) } : {}),
              V(t.value, t.strong ? { fontWeight: 800, fontSize: px(15) } : {}),
            ),
          ),
        ),
      ),

      // Footer
      h(
        View,
        { style: { marginTop: 'auto', paddingTop: px(16), borderTopWidth: 0.75, borderTopColor: C.rule, flexDirection: 'row', justifyContent: 'space-between', gap: px(20), fontSize: px(10.5), color: C.foot } },
        h(View, { style: { maxWidth: px(430) } }, ...d.footerLeft.map((l, i) => h(Text, { key: i }, l))),
        h(View, { style: { alignItems: 'flex-end' } }, T(undefined, 'Questions about this order?'), T(undefined, V(d.footerContact[0]), ' · ', V(d.footerContact[1]))),
      ),
      d.draft &&
        T(
          { marginTop: px(10), fontWeight: 700, fontSize: px(10), color: C.ph },
          'TEST MODE — not a valid tax invoice. Bracketed fields need the client’s GST details (GSTIN, HSN, rate) from their CA.',
        ),
    ),
  )
}

export async function renderInvoicePdf(d: InvoiceData): Promise<Uint8Array> {
  registerFonts()
  return new Uint8Array(await renderToBuffer(invoiceDocument(d)))
}
