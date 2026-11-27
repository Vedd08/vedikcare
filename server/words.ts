/**
 * Amount in words, Indian numbering (thousand, lakh, crore), with paise:
 *   223920 → "Indian Rupees Two Thousand Two Hundred Thirty-Nine and Twenty Paise Only"
 */
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

function below100(n: number) {
  if (n < 20) return ONES[n]
  return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '')
}

function below1000(n: number) {
  const h = Math.floor(n / 100)
  const r = n % 100
  return [h ? `${ONES[h]} Hundred` : '', r ? below100(r) : ''].filter(Boolean).join(' ')
}

/** Whole number in Indian words ("One Crore Twenty Lakh …"). */
export function numberInWords(n: number): string {
  if (!Number.isInteger(n) || n < 0) throw new Error('n must be a non-negative integer')
  if (n === 0) return 'Zero'
  const parts: string[] = []
  const crore = Math.floor(n / 1_00_00_000)
  const rest = n % 1_00_00_000
  if (crore) parts.push(`${numberInWords(crore)} Crore`)
  const lakh = Math.floor(rest / 1_00_000)
  const thousand = Math.floor((rest % 1_00_000) / 1000)
  const hundreds = rest % 1000
  if (lakh) parts.push(`${below100(lakh)} Lakh`)
  if (thousand) parts.push(`${below100(thousand)} Thousand`)
  if (hundreds) parts.push(below1000(hundreds))
  return parts.join(' ')
}

export function amountInWords(paise: number): string {
  if (!Number.isInteger(paise) || paise < 0) throw new Error('paise must be a non-negative integer')
  const rupees = Math.floor(paise / 100)
  const p = paise % 100
  const r = `Indian Rupees ${numberInWords(rupees)}`
  return p ? `${r} and ${below100(p)} Paise Only` : `${r} Only`
}
