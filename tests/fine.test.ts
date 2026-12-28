import { describe, expect, test } from 'vitest'
import atlas from '../src/data/atlas.json'
import fine from '../src/data/fine.json'
import { GEARS, budget, plan } from '../src/render/fine'
const size = (g: string) => ({ a: 10, b: 20, c: 30 })[g] ?? 40
describe('建築大圖用到才載入', () => {
  test('畫面上有的才載入，已經載入的不重複', () => { const r = plan(new Map([['a', 3], ['b', 1]]), new Map([['a', 0]]), size, 100); expect(r).toEqual({ add: ['b'], drop: [] }) })
  test('記憶體有上限，先給用得最多的', () => { const r = plan(new Map([['a', 1], ['b', 9], ['c', 5]]), new Map(), size, 50); expect(r.add).toEqual(['b', 'c']) })
  test('剛離開畫面的先留著，太久沒用或放不下才放掉', () => { expect(plan(new Map(), new Map([['a', 1000]]), size, 100).drop).toEqual([]); expect(plan(new Map(), new Map([['a', 60000]]), size, 100).drop).toEqual(['a']); expect(plan(new Map([['c', 1]]), new Map([['a', 5], ['b', 900]]), size, 45).drop).toEqual(['b']) })
  test('手機的上限比較低', () => expect(budget(true)).toBeLessThan(budget(false)))
})
describe('圖集', () => {
  const F = fine.frames as Record<string, unknown>
  test('單棟的民宅和工坊都換新，舊圖已經拿掉', () => {
    const L = ['g_smelt', 'g_bike', 'g_cabin', 'r_smelt', 'r_bike', 'r_cabin', 'u3_smelt', 'u3_bike', 'u3_cabin', ...Array.from({ length: GEARS }, (_, i) => `gr_${i}`)]; for (const k of ['gear', 'tube', 'tire', 'wire']) L.push(`g_${k}`, `u2_${k}`, `u3_${k}`, `r_${k}`)
    for (let v = 0; v < 4; v++) for (const r of ['', 'r1', 'r2', 'r3']) for (const p of ['g', 'u2', 'r']) L.push(`${p}_h${v}${r}`)
    expect(L.filter((n) => !F[n])).toEqual([]); expect(Object.keys(atlas.frames).filter((n) => F[n])).toEqual([])
  })
  test('每張圖都屬於一組大圖', () => { const all = new Set(Object.values(fine.packs).flatMap((p) => Object.keys(p.frames))); expect(Object.keys(F).filter((n) => !all.has(n))).toEqual([]) })
})
