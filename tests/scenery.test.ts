import { describe, expect, it } from 'vitest'
import atlas from '../src/data/atlas.json'
import water from '../src/data/water.json'
import { Geo } from '../src/sim/geo'
import { CH, N, WX, WY } from '../src/sim/map'
const F = atlas.frames as unknown as Record<string, number[]>
describe('水景與人物', () => {
  it('人物、送貨員、騎車的人每個方向每一格都有圖，而且標了放大倍率', () => {
    for (const [n, c, f] of [['peep', 12, 10], ['cart', 4, 9], ['cyc', 4, 9], ['ride', 4, 9]] as const) for (let i = 0; i < c; i++) for (let d = 0; d < 4; d++) for (let k = 0; k < f; k++) { const q = F[`${n}${i}_${d}${k}`]; expect(q, `${n}${i}_${d}${k}`).toBeTruthy(); expect(q![7]).toBe(1.5) }
  })
  it('花草樹木都有圖', () => {
    for (const k of ['daisy', 'poppy', 'tulip', 'lavender', 'cosmos', 'bluebell', 'buttercup', 'mix', 'fern', 'mushroom', 'clover', 'hydrangea']) for (const s of [0, 1]) expect(F[`fl_${k}${s}`], k).toBeTruthy()
    for (const k of ['leaf1', 'leaf2', 'leaf3', 'pink', 'pine', 'snowpine', 'fall1', 'fall2', 'fall3']) for (const s of [0, 1, 2]) expect(F[`t_${k}_${s}`], k).toBeTruthy()
  })
  it('瀑布的水路一路往下，潟湖不佔可以蓋房子的地', () => {
    const L = water.fall as number[][]; for (let i = 1; i < L.length; i++) { expect(L[i]![3]!).toBeLessThanOrEqual(L[i - 1]![3]! + 1e-6); expect(L[i]![0]!).toBeGreaterThan(L[i - 1]![0]!) }
    const [x, , rx] = water.lagoon as [number, number, number]; expect(x - rx).toBeGreaterThan(N)
  })
  it('新大陸的水流：流向是合理的速度，離岸距離和水陸一致，有河也有沙灘', () => {
    const g = new Geo(7, true); let river = 0, beach = 0; for (let y = WY - 2 * CH; y < WY + 2 * CH; y += 2) for (let x = WX; x < WX + 4 * CH; x += 2) { const w = g.at(x + 0.5, y + 0.5).water; if (w < -0.4) continue; const q = g.flow(x + 0.5, y + 0.5, w); expect(Number.isFinite(q.d + q.fx + q.fy)).toBe(true); expect(Math.hypot(q.fx, q.fy)).toBeLessThanOrEqual(1.001); expect(q.d > 0).toBe(w > 0); if (w > 0) { if (q.beach > 0.7) beach++; if (q.beach < 0.1) river++ } }
    expect(river).toBeGreaterThan(20); expect(beach).toBeGreaterThan(20)
  })
})
