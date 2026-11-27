import { describe, expect, it } from 'vitest'
import { ratePct, splitInclusive } from '../../server/gst'
import { amountInWords, numberInWords } from '../../server/words'

describe('GST split on GST-inclusive prices', () => {
  it('Gujarat (seller state 24) → CGST + SGST, equal halves, parts add up exactly', () => {
    const s = splitInclusive(223920, 1800, '24')
    expect(s.intraState).toBe(true)
    // 223920 / 1.18 = 189762.71 → GST 34157 is odd → halves of 17079 each, taxable absorbs the paisa
    expect(s).toMatchObject({ taxablePaise: 189762, cgstPaise: 17079, sgstPaise: 17079, igstPaise: 0, gstPaise: 34158 })
    expect(s.taxablePaise + s.cgstPaise + s.sgstPaise).toBe(223920)
  })

  it('other state → IGST at the full rate', () => {
    const s = splitInclusive(223920, 1800, '27')
    expect(s.intraState).toBe(false)
    expect(s).toMatchObject({ taxablePaise: 189763, cgstPaise: 0, sgstPaise: 0, igstPaise: 34157 })
    expect(s.taxablePaise + s.igstPaise).toBe(223920)
  })

  it.each([
    [223920 * 5, 1800],
    [223920 * 3, 500],
    [223920 * 7, 1200],
    [4900, 1800],
    [1, 1800],
    [0, 1800],
  ])('always sums to the total (%i paise @ %i bp)', (total, bp) => {
    for (const pos of ['24', '29']) {
      const s = splitInclusive(total, bp, pos)
      expect(s.taxablePaise + s.cgstPaise + s.sgstPaise + s.igstPaise).toBe(total)
      expect(s.cgstPaise).toBe(s.sgstPaise)
      expect(s.taxablePaise).toBeGreaterThanOrEqual(0)
    }
  })

  it('0% rate → no tax', () => {
    expect(splitInclusive(223920, 0, '24')).toMatchObject({ taxablePaise: 223920, gstPaise: 0 })
  })

  it('formats rates', () => {
    expect(ratePct(1800)).toBe('18%')
    expect(ratePct(900)).toBe('9%')
    expect(ratePct(250)).toBe('2.5%')
  })
})

describe('amount in words (Indian numbering)', () => {
  it('matches the invoice design', () => {
    expect(amountInWords(223920)).toBe('Indian Rupees Two Thousand Two Hundred Thirty-Nine and Twenty Paise Only')
  })
  it.each([
    [0, 'Zero'],
    [7, 'Seven'],
    [19, 'Nineteen'],
    [40, 'Forty'],
    [99, 'Ninety-Nine'],
    [100, 'One Hundred'],
    [101, 'One Hundred One'],
    [1000, 'One Thousand'],
    [99999, 'Ninety-Nine Thousand Nine Hundred Ninety-Nine'],
    [100000, 'One Lakh'],
    [1250000, 'Twelve Lakh Fifty Thousand'],
    [10000000, 'One Crore'],
    [123456789, 'Twelve Crore Thirty-Four Lakh Fifty-Six Thousand Seven Hundred Eighty-Nine'],
    [1000000000, 'One Hundred Crore'],
  ])('%i → %s', (n, words) => {
    expect(numberInWords(n)).toBe(words)
  })
  it('handles whole rupees and paise-only amounts', () => {
    expect(amountInWords(279900)).toBe('Indian Rupees Two Thousand Seven Hundred Ninety-Nine Only')
    expect(amountInWords(5)).toBe('Indian Rupees Zero and Five Paise Only')
    expect(amountInWords(1119600)).toBe('Indian Rupees Eleven Thousand One Hundred Ninety-Six Only')
  })
})
