/** @jsxRuntime automatic */
/** @jsxImportSource react */
/**
 * A4 GST tax invoice (GstInvoice.dc.html) rendered with @react-pdf/renderer.
 * The design is 794 px wide (A4 at 96 dpi); A4 is 595 pt, so every design px × 0.75 = pt.
 * Fonts are bundled TTFs that include the ₹ glyph (U+20B9) — see server/fonts and the
 * `includeFiles` entry in vercel.json.
 */
import { Document, Font, Image, Page, Path, renderToBuffer, StyleSheet, Svg, Text, View } from '@react-pdf/renderer'
import type { Style } from '@react-pdf/types'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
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

function V({ c, style }: { c: Cell; style?: Style | Style[] }) {
  const base = Array.isArray(style) ? style : style ? [style] : []
  return isPending(c) ? <Text style={[...base, s.ph]}>{c.pending}</Text> : <Text style={base}>{c}</Text>
}

function InvoiceDocument({ d }: { d: InvoiceData }) {
  return (
    <Document title={`Tax Invoice ${d.invoiceNo}`} author="VedikCare" creator="VedikCare" producer="VedikCare">
      <Page size="A4" style={s.page}>
        {d.draft && (
          <View fixed style={{ position: 'absolute', top: 330, left: 0, right: 0, alignItems: 'center' }}>
            <Text style={{ fontFamily: 'Montserrat', fontWeight: 800, fontSize: 64, color: '#B4372A', opacity: 0.13, transform: 'rotate(-28deg)', letterSpacing: 4 }}>
              DRAFT — TEST
            </Text>
          </View>
        )}

        {/* Header */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingBottom: px(16), borderBottomWidth: px(2), borderBottomColor: C.head }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: px(10) }}>
            <Image src={readFileSync(asset('assets/logo-mark.png'))} style={{ height: px(46), width: px(46) * (326 / 220) }} />
            <Image src={readFileSync(asset('assets/logo-wordmark.png'))} style={{ height: px(24), width: px(24) * (559 / 110) }} />
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontFamily: 'Playfair', fontWeight: 800, fontSize: px(26), color: C.head, lineHeight: 1 }}>Tax Invoice</Text>
            <Text style={{ fontWeight: 700, fontSize: px(10.5), color: C.sub, marginTop: px(4), lineHeight: 1.2 }}>Original for recipient</Text>
            <Svg width={px(110)} height={px(12)} viewBox="0 0 230 26" style={{ marginTop: px(4) }}>
              <Path d="M2 18 C 60 4, 150 2, 228 14" stroke={C.gold} strokeWidth={5} strokeLinecap="round" fill="none" />
            </Svg>
          </View>
        </View>

        {/* Seller + invoice meta */}
        <View style={{ flexDirection: 'row', gap: px(22), marginTop: px(16) }}>
          <View style={{ flex: 1.3 }}>
            <Text style={s.k}>Sold by</Text>
            <Text style={{ fontWeight: 800, fontSize: px(12.5), marginTop: px(3) }}>{d.seller.name}</Text>
            <Text>{d.seller.address}</Text>
            <Text>
              GSTIN: <V c={d.seller.gstin} /> · {d.seller.stateLine}
            </Text>
            <Text>
              {d.seller.fssai} · <V c={d.seller.email} />
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            {(
              [
                ['Invoice no.', d.invoiceNo, true],
                ['Invoice date', d.invoiceDate],
                ['Order no.', d.orderNo],
                ['Payment', `${d.paymentLine}
${d.paymentRef}`],
                ['Place of supply', d.placeOfSupply],
              ] as [string, string, boolean?][]
            ).map(([label, value, strong]) => (
              <View key={label} style={{ flexDirection: 'row', gap: px(10), marginBottom: px(3) }}>
                <Text style={[s.k, { width: px(104), paddingTop: px(2) }]}>{label}</Text>
                <Text style={[{ flex: 1 }, strong ? { fontWeight: 800 } : {}]}>{value}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Bill to / Ship to */}
        <View style={{ flexDirection: 'row', gap: px(22), marginTop: px(16), paddingVertical: px(14), paddingHorizontal: px(16), borderWidth: 0.75, borderColor: C.rule, borderRadius: px(10) }}>
          <View style={{ flex: 1 }}>
            <Text style={s.k}>Bill to</Text>
            <Text style={{ fontWeight: 800, fontSize: px(12.5) }}>{d.billTo.name}</Text>
            {d.billTo.lines.map((l, i) => (
              <Text key={i}>{l}</Text>
            ))}
            <Text>{d.billTo.contact}</Text>
            <Text>{d.billTo.gstin}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.k}>Ship to</Text>
            <Text style={{ fontWeight: 800, fontSize: px(12.5) }}>{d.shipTo.name}</Text>
            {d.shipTo.lines.map((l, i) => (
              <Text key={i}>{l}</Text>
            ))}
            <Text>{d.shipTo.contact}</Text>
          </View>
        </View>

        {/* Line items */}
        <View style={{ marginTop: px(20) }}>
          <View style={{ flexDirection: 'row', borderBottomWidth: px(1.5), borderBottomColor: C.head }}>
            {COLS.map((c) => (
              <Text key={c.key} style={[s.th, { width: `${c.w}%`, textAlign: 'right' in c && c.right ? 'right' : 'left' }]}>
                {c.label}
              </Text>
            ))}
          </View>
          {d.rows.map((r, i) => (
            <View key={i} style={{ flexDirection: 'row', borderBottomWidth: 0.75, borderBottomColor: C.rule }} wrap={false}>
              {COLS.map((c) => {
                const st = [s.td, { width: `${c.w}%`, textAlign: ('right' in c && c.right ? 'right' : 'left') as 'right' | 'left' }]
                if (c.key === 'n') return <Text key={c.key} style={st}>{r.qty ? String(i + 1) : ''}</Text>
                if (c.key === 'description')
                  return (
                    <View key={c.key} style={st}>
                      <Text style={{ fontWeight: 800 }}>{r.description}</Text>
                      {r.detail && <Text>{r.detail}</Text>}
                    </View>
                  )
                const v = r[c.key] as Cell
                return <V key={c.key} c={v} style={[...st, c.key === 'total' ? { fontWeight: 800 } : {}]} />
              })}
            </View>
          ))}
        </View>

        {/* Words + totals */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: px(24), marginTop: px(18) }}>
          <View style={{ flex: 1 }}>
            <Text style={s.k}>Amount in words</Text>
            <Text>{d.amountInWords}</Text>
            <Text style={[s.k, { marginTop: px(12) }]}>Tax note</Text>
            <Text>{d.taxNote}</Text>
          </View>
          <View style={{ width: px(280), borderWidth: 0.75, borderColor: C.rule, borderRadius: px(10), paddingVertical: px(12), paddingHorizontal: px(14) }}>
            {d.totals.map((t, i) => (
              <View
                key={i}
                style={[
                  { flexDirection: 'row', justifyContent: 'space-between', marginBottom: px(6) },
                  t.strong ? { borderTopWidth: px(1.5), borderTopColor: C.head, paddingTop: px(8), marginTop: px(2), marginBottom: 0 } : {},
                ]}
              >
                <V c={t.label} style={t.strong ? { fontWeight: 800, fontSize: px(13) } : {}} />
                <V c={t.value} style={t.strong ? { fontWeight: 800, fontSize: px(15) } : {}} />
              </View>
            ))}
          </View>
        </View>

        {/* Footer */}
        <View style={{ marginTop: 'auto', paddingTop: px(16), borderTopWidth: 0.75, borderTopColor: C.rule, flexDirection: 'row', justifyContent: 'space-between', gap: px(20), fontSize: px(10.5), color: C.foot }}>
          <View style={{ maxWidth: px(430) }}>
            {d.footerLeft.map((l, i) => (
              <Text key={i}>{l}</Text>
            ))}
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text>Questions about this order?</Text>
            <Text>
              <V c={d.footerContact[0]} /> · <V c={d.footerContact[1]} />
            </Text>
          </View>
        </View>
        {d.draft && (
          <Text style={{ marginTop: px(10), fontWeight: 700, fontSize: px(10), color: C.ph }}>
            TEST MODE — not a valid tax invoice. Bracketed fields need the client’s GST details (GSTIN, HSN, rate) from their CA.
          </Text>
        )}
      </Page>
    </Document>
  )
}

export async function renderInvoicePdf(d: InvoiceData): Promise<Uint8Array> {
  registerFonts()
  return new Uint8Array(await renderToBuffer(<InvoiceDocument d={d} />))
}
