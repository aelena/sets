import { describe, it, expect } from 'vitest'
import { wrap, rowLayout, paginate, layoutList } from '../../src/lib/recapLayout.js'

const mono = px => text => text.length * px
const row = (line, k = 1) => rowLayout(line, { nameW: mono(22 * k), detailW: mono(19 * k), inner: 904, lineH: 66 * k, flameW: 56 * k })

describe('wrap', () => {
  it('breaks at spaces, and inside a word only when it is too wide on its own; no text is lost', () => {
    expect(wrap(mono(10), 'one two three', 80)).toEqual(['one two', 'three'])
    expect(wrap(mono(10), 'a abcdefghij b', 40)).toEqual(['a', 'abcd', 'efgh', 'ij b'])
    expect(wrap(mono(10), '', 40)).toEqual([])
  })
})

describe('rowLayout', () => {
  it('one line when it fits, else the sets go under the name, whole', () => {
    expect(row({ name: 'Plank', detail: '3×60s' })).toMatchObject({ stacked: false, h: 66 })
    const long = { name: 'Extensión en polea a una mano (agarre supino)', detail: '10 @7kg · 10 @8kg · 9 @9kg · 8 @10kg · 6 @12kg', best: true }
    const r = row(long)
    expect(r.stacked).toBe(true)
    expect(r.names.join(' ')).toBe(long.name)
    expect(r.details.join(' ').replaceAll('\u00a0', ' ')).toBe(long.detail)
    expect(r.details.every(d => !d.startsWith('@'))).toBe(true) // a set is not split from its kg
    expect(r.h).toBeGreaterThan(66 * 1.7)
  })
})

describe('paginate and layoutList', () => {
  const rows = n => k => Array.from({ length: n }, (_, i) => row({ name: `Ex ${i}`, detail: '4×10' }, k))
  it('keeps every row, in order, inside each page', () => {
    for (const n of [1, 6, 14, 30, 60]) {
      const { pages, scale } = layoutList(rows(n), 800, 1300)
      expect(pages.flat().map(r => r.name)).toEqual(rows(n)(1).map(r => r.name))
      pages.forEach((p, i) => expect(p.reduce((h, r) => h + r.h, 0)).toBeLessThanOrEqual(i ? 1300 : 800))
      expect(scale).toBeGreaterThanOrEqual(0.9)
    }
  })
  it('a short list grows, one that nearly fits shrinks a little, a long one takes more images', () => {
    expect(layoutList(rows(6), 800, 1300)).toMatchObject({ scale: 1.3, pages: { length: 1 } })
    expect(layoutList(rows(13), 800, 1300)).toMatchObject({ scale: 0.9, pages: { length: 1 } })
    expect(layoutList(rows(14), 800, 1300).pages).toHaveLength(2)
    expect(layoutList(rows(60), 800, 1300).pages.length).toBeGreaterThan(2)
  })
  it('a first image with no room left for the list passes it all on', () => {
    expect(paginate(rows(3)(1), 20, 1300).map(p => p.length)).toEqual([0, 3])
  })
})
