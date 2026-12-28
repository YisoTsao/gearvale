import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import atlas from '../src/data/atlas.json'
import fine from '../src/data/fine.json'
import { Clusters, detect, doors, type Lot, type XY } from '../src/sim/cluster'
import { ITEMS } from '../src/sim/data'
import { AREA, idx, inHome as inside, xOf, yOf } from '../src/sim/map'
import { Sim, spin, VER, type Save } from '../src/sim/sim'
import { alone, merged } from '../src/render/house'
import { put, road, run } from './helpers'

const rich = () => { const s = Sim.fresh(); s.tier = 3; s.stock.ingot = s.stock.tube = 5000; return s }
/** 以棟為單位擺房子，左下角在 x,y */
const homes = (s: Sim, L: XY[], x = 28, y = 22) => L.map(([a, b]) => put(s, 'house', x + a * 2, y + b * 2))
const shape = (s: Sim, id: number) => { const g = s.group(id); return g && [g.shape, g.look, g.rot, g.ids.length] }
const turn = (L: XY[]) => L.map(([x, y]): XY => [-y, x])
const L3: XY[] = [[0, 0], [1, 0], [0, 1]]
/** 不管建築群怎麼變都要成立的事 */
const sound = (s: Sim) => {
  const seen = new Set<number>(); for (const g of s.groups.all.values()) { expect(g.ids.length).toBeGreaterThan(1); expect(g.id).toBe(Math.min(...g.ids)); for (const i of g.ids) { expect(seen.has(i)).toBe(false); seen.add(i); expect(s.blds.get(i)?.kind).toBe('house'); expect(s.group(i)).toBe(g) } }
  // 和整張地圖從頭算一次的結果相同
  const all = new Clusters({ at: (x, y) => (inside(x, y) ? s.occ[idx(x, y)]! : 0), get: (i) => s.blds.get(i) }); all.update(s.blds.keys()); const flat = (c: Clusters) => [...c.all.values()].map((g) => [g.id, g.ids, g.shape, g.look, g.rot]).sort((a, b) => (a[0] as number) - (b[0] as number)); expect(flat(s.groups)).toEqual(flat(all))
  // 占用格子和建築一致
  const occ = new Int32Array(AREA); for (const b of s.blds.values()) for (let j = 0; j < b.n; j++) for (let i = 0; i < b.n; i++) { expect(occ[idx(b.x + i, b.y + j)]).toBe(0); occ[idx(b.x + i, b.y + j)] = b.id } expect(s.occ).toEqual(occ)
  for (const b of s.blds.values()) for (const i of ITEMS) { expect(b.res[i]).toBeGreaterThanOrEqual(0); expect(b.inc[i]).toBeGreaterThanOrEqual(0) }
}
/** 全鎮的貨：庫存、站台、路上、車廂、正在加工的原料（用存檔的算法） */
const goods = (s: Sim) => ITEMS.map((i) => s.save().blds.reduce((a, b) => a + b.inv[i] + (b.up?.[i] ?? 0), 0))

describe('形狀辨識', () => {
  const T: [string, XY[]][] = [['pair', [[0, 0], [1, 0]]], ['row', [[0, 0], [1, 0], [2, 0]]], ['corner', L3], ['square', [[0, 0], [1, 0], [0, 1], [1, 1]]], ['tee', [[0, 0], [1, 0], [2, 0], [1, 1]]], ['elbow', [[0, 0], [1, 0], [2, 0], [2, 1]]], ['elbow', [[0, 0], [1, 0], [2, 0], [0, 1]]], ['you', [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1]]], ['slab', [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]], ['nine', Array.from({ length: 9 }, (_, i): XY => [i % 3, Math.floor(i / 3)])], ['court', Array.from({ length: 9 }, (_, i): XY => [i % 3, Math.floor(i / 3)]).filter((c) => c.join() !== '1,1')], ['long', [[0, 0], [1, 0], [2, 0], [3, 0]]], ['mixed', [[0, 0], [1, 0], [1, 1], [2, 1]]]]
  it.each(T)('%s 四個方向、任何位置都認得', (name, L) => { let M = L; for (let r = 0; r < 4; r++) { expect(detect(M.map(([x, y]) => [x + 7, y - 3])).shape).toBe(name); M = turn(M) } })
  it('L 型四個方向各自對應不同的旋轉', () => { let M = L3; const R = []; for (let r = 0; r < 4; r++) { R.push(detect(M).rot); M = turn(M) } expect(R).toEqual([0, 1, 2, 3]) })
})

describe('民宅融合', () => {
  it('兩棟、直線三棟、L 型三棟、2x2 會變成四種不同的建築', () => {
    const f = (L: XY[]) => { const s = rich(), B = homes(s, L); sound(s); return shape(s, B[0]!.id) }
    expect(f([[0, 0], [1, 0]])).toEqual(['pair', 'pair', 0, 2]); expect(f([[0, 0], [0, 1]])).toEqual(['pair', 'pair', 1, 2]); expect(f([[0, 0], [1, 0], [2, 0]])).toEqual(['row', 'row', 0, 3]); expect(f(L3)).toEqual(['corner', 'corner', 0, 3]); expect(f([[0, 0], [1, 0], [0, 1], [1, 1]])).toEqual(['square', 'square', 0, 4])
  })
  it('蓋的順序不影響結果，只有角落碰到或隔著街道不算相鄰', () => {
    const s = rich(), [a, b] = homes(s, [[0, 0], [1, 1]]); expect(s.group(a!.id)).toBeUndefined(); homes(s, [[1, 0]]); expect(shape(s, b!.id)).toEqual(['corner', 'corner', 1, 3]); sound(s)
    const q = rich(), c = put(q, 'house', 28, 24); road(q, [30, 24], [30, 25]); put(q, 'house', 31, 24); expect(q.group(c.id)).toBeUndefined()
  })
  it('錯開一格也算共享邊界，用模組化街屋呈現', () => { const s = rich(), a = put(s, 'house', 28, 24); put(s, 'house', 30, 25); expect(shape(s, a.id)).toEqual(['mixed', 'block', 0, 2]); sound(s) })
  it('工坊不會跟民宅融合，民宅也不會和鎮公所融合', () => { const s = rich(), a = put(s, 'house', 28, 24); put(s, 'smelt', 30, 24); expect(s.group(a.id)).toBeUndefined() })
  it('樓層不一樣高就改用模組化外觀，一樣高時換回專屬造型', () => { const s = rich(), [a, b] = homes(s, [[0, 0], [1, 0]]); s.addFloor(a!.id, 'house'); expect(shape(s, a!.id)![1]).toBe('block'); s.addFloor(b!.id, 'house'); expect(shape(s, a!.id)![1]).toBe('pair'); s.undo(); expect(shape(s, a!.id)![1]).toBe('block') })
  it('融合只換外觀與出入口：送貨員、資源、街道都不變', () => { const s = rich(), [a] = homes(s, [[0, 0]]), g = goods(s), n = s.carriers.length; homes(s, [[1, 0]]); expect(s.carriers.length).toBe(n + 2); const h = goods(s); expect(h[ITEMS.indexOf('ingot')]).toBe(g[ITEMS.indexOf('ingot')]! - 10); expect(a!.x).toBe(28) })
  it('出入口共用：裡面那一棟沒臨街，送貨員也走得出來', () => {
    const s = Sim.fresh(); s.tier = 3; for (const b of [...s.blds.values()]) if (b.kind === 'house') { b.solo = true } s.stock.ingot = 500; const [a, b] = homes(s, [[0, 0], [0, 1]], 30, 20); expect(s.access(a!).length).toBeGreaterThan(0); expect(s.access(b!)).toEqual(expect.arrayContaining(s.access(a!))); expect(s.issues().some((q) => q.b === b!.id)).toBe(false)
    s.split(a!.id); expect(s.access(b!).length).toBe(0); expect(s.issues().some((q) => q.b === b!.id)).toBe(true)
  })
  it('門只開在臨街的那一面；沒有臨街時留一扇', () => {
    const s = rich(), [a, b] = homes(s, [[0, 0], [1, 0]]), D = () => s.doors([a!, b!]); expect(D()).toEqual([{ x: 28, y: 22, side: 3 }]); s.addRoad([idx(32, 23)]); expect(D()).toEqual([{ x: 31, y: 23, side: 0 }]); s.addRoad([idx(28, 21), idx(29, 21)]); expect(D()).toEqual([{ x: 28, y: 22, side: 3 }, { x: 31, y: 23, side: 0 }])
  })
})

describe('可逆的建築群', () => {
  const nine = Array.from({ length: 9 }, (_, i): XY => [i % 3, Math.floor(i / 3)])
  it('拆掉其中一棟：剩下的重新分群，人口與退款都對', () => { const s = rich(), B = homes(s, [[0, 0], [1, 0], [2, 0]]), n = s.carriers.length, g = s.stock.ingot; s.remove(B[1]!.id); expect(s.group(B[0]!.id)).toBeUndefined(); expect(s.group(B[2]!.id)).toBeUndefined(); expect([s.carriers.length, s.stock.ingot]).toEqual([n - 2, g + 10]); sound(s); s.undo(); expect(shape(s, B[0]!.id)).toEqual(['row', 'row', 0, 3]); expect(s.carriers.length).toBe(n); s.redo(); expect(s.group(B[0]!.id)).toBeUndefined(); sound(s) })
  it('3x3 拆掉中間變成庭院', () => { const s = rich(), B = homes(s, nine); expect(shape(s, B[0]!.id)![0]).toBe('nine'); s.remove(B[4]!.id); expect(shape(s, B[0]!.id)![0]).toBe('court'); sound(s) })
  it('拆分後保持獨立，新蓋的鄰居也不會硬融合；要求時再融合', () => { const s = rich(), B = homes(s, L3); expect(s.split(B[0]!.id)).toBe(null); expect(s.groups.all.size).toBe(0); const [d] = homes(s, [[1, 1]]); expect(s.group(d!.id)).toBeUndefined(); expect(s.canMerge(B[0]!)).toBe(true); expect(s.merge(B[0]!.id)).toBe(null); expect(shape(s, d!.id)).toEqual(['square', 'square', 0, 4]); s.undo(); expect(s.groups.all.size).toBe(0); s.undo(); s.undo(); expect(shape(s, B[0]!.id)![0]).toBe('corner'); sound(s) })
  it('整群搬移並轉向：形狀跟著轉，樓層、住戶、編號不變', () => {
    const s = rich(), B = homes(s, L3); for (const b of B) s.addFloor(b.id, 'house'); const n = s.carriers.length, ids = B.map((b) => b.id), at = () => B.map((b) => [b.x, b.y, b.rot]), was = at(); const L = spin(B, 1).map((b) => ({ id: b.id, x: b.x + 1, y: b.y + 6, rot: b.rot })); expect(s.relocate(L)).toBe(null)
    expect(shape(s, ids[0]!)).toEqual(['corner', 'corner', 1, 3]); expect(s.carriers.length).toBe(n); expect(B.every((b) => b.floors.length === 2 && b.rot === 1)).toBe(true); sound(s); const now = at(); s.undo(); expect(at()).toEqual(was); expect(shape(s, ids[0]!)).toEqual(['corner', 'corner', 0, 3]); s.redo(); expect(at()).toEqual(now); sound(s)
  })
  it('有一棟放不下就整群不搬，什麼都不變', () => { const s = rich(), B = homes(s, [[0, 0], [1, 0]]), was = JSON.stringify(s.save()); put(s, 'smelt', 33, 27); const mid = JSON.stringify(s.save().blds); expect(s.relocate(B.map((b) => ({ id: b.id, x: b.x + 2, y: b.y + 5, rot: 0 })))?.k).toBe('e.occ'); expect(JSON.stringify(s.save().blds)).toBe(mid); expect(was).not.toBe(''); sound(s) })
  it('往旁邊挪一格時，自己的舊位置不算擋路', () => { const s = rich(), B = homes(s, [[0, 0], [1, 0]]); expect(s.relocate(B.map((b) => ({ id: b.id, x: b.x + 1, y: b.y, rot: 0 })))).toBe(null); sound(s) })
  it('從建築群搬走一棟：原本那群縮小，新位置加入別群', () => { const s = rich(), A = homes(s, [[0, 0], [1, 0], [2, 0]]), [c] = homes(s, [[0, 0]], 28, 30); s.relocate([{ id: A[2]!.id, x: 30, y: 30, rot: 0 }]); expect(shape(s, A[0]!.id)![0]).toBe('pair'); expect(shape(s, c!.id)).toEqual(['pair', 'pair', 0, 2]); sound(s) })
  it('運作中的工坊搬家，貨不會不見也不會變多', () => {
    const s = rich(); put(s, 'mine', 4, 10); const f = put(s, 'smelt', 9, 12); road(s, [5, 11], [12, 19]); road(s, [10, 13], [12, 19]); for (let k = 0; k < 3000 && !s.carriers.some((c) => c.n > 0 && c.dst === f.id); k++) run(s, 0.05); expect(s.carriers.some((c) => c.n > 0 && c.dst === f.id)).toBe(true)
    const g = goods(s); expect(s.relocate([{ id: f.id, x: 11, y: 8, rot: 0 }])).toBe(null); expect(goods(s)).toEqual(g); sound(s); s.undo(); expect(goods(s)).toEqual(g); run(s, 30); sound(s); expect(s.relocate([{ id: 1, x: 5, y: 5, rot: 0 }])?.k).toBe('e.hallMove')
  })
  it('礦場只能搬到礦地，纜車站不能搬過河，搬了線會重接', () => { const s = rich(); s.order = 6; s.tier = 3; const m = put(s, 'mine', 4, 10); expect(s.relocate([{ id: m.id, x: 14, y: 8, rot: 0 }])?.k).toBe('e.soil1'); const a = put(s, 'station', 2, 20); put(s, 'station', -23, 12); const l = s.lines[0]!.len; expect(s.relocate([{ id: a.id, x: -20, y: 20, rot: 0 }])?.k).toBe('e.stSide'); expect(s.relocate([{ id: a.id, x: 8, y: 24, rot: 0 }])).toBe(null); expect(s.lines[0]!.len).toBeGreaterThan(l) })
  it('轉向四次回到原點，只有民宅能轉', () => { const s = rich(), [a] = homes(s, [[0, 0]]), m = put(s, 'mine', 4, 10); for (const r of [1, 2, 3, 0]) { s.rotate(a!.id); expect(a!.rot).toBe(r) } s.undo(); expect(a!.rot).toBe(3); s.redo(); expect(a!.rot).toBe(0); expect(s.rotate(m.id)?.k).toBe('e.noTurn') })
  it('拆掉再復原，腳踏車會還給原本的住戶', () => { const s = rich(), [a] = homes(s, [[0, 0]]); for (const c of s.carriers) c.bike = true; s.remove(a!.id); s.undo(); expect(s.carriers.filter((c) => c.home === a!.id && c.bike).length).toBe(2) })
  it('拆掉頂樓也能復原', () => { const s = rich(), [a] = homes(s, [[0, 0]]); s.addFloor(a!.id, 'house'); s.dropFloor(a!.id); expect(a!.floors.length).toBe(1); s.undo(); expect(a!.floors.length).toBe(2); s.undo(); expect(a!.floors.length).toBe(1); s.redo(); s.redo(); expect(a!.floors.length).toBe(1) })
  it('做了新動作之後，重做的紀錄就清掉', () => { const s = rich(), [a] = homes(s, [[0, 0]]); s.undo(); expect(s.canRedo).toBe(true); homes(s, [[3, 0]]); expect(s.canRedo).toBe(false); expect(s.redo()?.k).toBe('e.noRedo'); expect(s.blds.has(a!.id)).toBe(false) })
  it('亂蓋、亂拆、亂搬、亂轉、拆分融合、復原重做 2500 次，建築群和帳目都正確', () => {
    let r = 11; const R = (n: number) => (r = (r * 48271) % 2147483647) % n, s = rich(); let most = 0, cost = 0
    for (let k = 0; k < 2500; k++) {
      const x = 26 + R(12), y = 21 + R(16), H = [...s.blds.values()].filter((b) => b.kind === 'house'), h = H[R(H.length)]!, q = R(14)
      if (q < 6) s.place('house', x, y, R(4)); else if (q === 6) s.remove(h.id); else if (q === 7) s.rotate(h.id); else if (q === 8) { const ids = s.group(h.id)?.ids ?? [h.id], B = ids.map((i) => s.blds.get(i)!), X = R(9) - 4, Y = R(9) - 4; s.relocate(spin(B, R(4)).map((b) => ({ id: b.id, x: b.x + X, y: b.y + Y, rot: b.rot }))) } else if (q === 9) s.addFloor(h.id, 'house'); else if (q === 10) { if (R(3)) s.merge(h.id); else s.split(h.id) } else if (q === 11) s.undo(); else if (q === 12) s.redo(); else if (R(2)) s.dropFloor(h.id); else s.addRoad([idx(x, y)])
      expect(s.carriers.length).toBe([...s.blds.values()].filter((b) => b.kind === 'house').reduce((a, b) => a + b.floors.length * 2, 0)); most = Math.max(most, ...[...s.groups.all.values()].map((g) => g.ids.length)); cost = Math.max(cost, s.groups.ms); if (k % 10 === 0) { sound(s); run(s, 0.2) }
    }
    sound(s); console.log(`最大的建築群 ${most} 棟，單次重算最久 ${cost.toFixed(2)} ms`); expect(most).toBeGreaterThan(4)
  }, 30000)
})

describe('存檔', () => {
  it('朝向、拆分狀態讀回相同，建築群算出一樣的結果', () => { const s = rich(), B = homes(s, [[0, 0], [1, 0], [2, 0], [0, 1]]); homes(s, L3, 28, 30); s.rotate(B[2]!.id); const [p] = homes(s, [[0, 0], [1, 0]], 4, 22); s.split(p!.id); const o = s.save(), q = Sim.load(JSON.parse(JSON.stringify(o)) as Save), f = (z: Sim) => [...z.groups.all.values()].map((g) => [g.id, g.ids, g.shape, g.look, g.rot, [...g.at]]).sort(); expect(o.ver).toBe(VER); expect(q.save().blds).toEqual(o.blds); expect(f(q)).toEqual(f(s)); expect(q.group(p!.id)).toBeUndefined(); sound(q) })
  it('上一版的真實存檔：建築、庫存、街道、送貨員都在，相鄰的民宅自動融合', () => {
    const o = JSON.parse(readFileSync(new URL('./fixtures/save-v3.json', import.meta.url), 'utf8')) as Save; expect(o.ver).toBe(3); const s = Sim.load(o), n = s.save(); expect(n.blds.map(({ rot: _r, solo: _s, ...b }) => b)).toEqual(o.blds.map((b) => ({ ...b, inv: { ...b.inv, food: 0, post: 0, chip: 0, goods: 0 }, up: { ...b.up, food: 0, post: 0, chip: 0, goods: 0 } }))); expect([n.road.map((i) => [xOf(i), yOf(i)]), n.order, n.got, n.carriers.length]).toEqual([o.road.map((i) => [(i % 74) - 34, Math.floor(i / 74)]), o.order, o.got, o.carriers.length]); expect([...s.groups.all.values()].map((g) => g.shape).sort()).toEqual(['corner', 'pair']); sound(s); run(s, 60); sound(s)
  })
})

describe('畫面', () => {
  const has = new Set(Object.keys({ ...atlas.frames, ...fine.frames })), check = (s: Sim) => { let n = 0; for (const b of s.blds.values()) if (b.kind === 'house') { const g = s.group(b.id), lots = g?.ids.map((i) => s.blds.get(i)!) ?? [], m = g ? merged(b, g, lots, s.doors(lots)) : alone(b); for (const p of m.parts) { expect(has.has(p.n), p.n).toBe(true); n++ } } return n }
  it('每一種排列、方向、樓層要用的圖都存在', () => {
    const P: XY[][] = [[[0, 0]], [[0, 0], [1, 0]], [[0, 0], [1, 0], [2, 0]], L3, [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1]], Array.from({ length: 9 }, (_, i): XY => [i % 3, Math.floor(i / 3)])]
    for (const L of P) { let M = L; for (let r = 0; r < 4; r++) { for (const f of [1, 2, 3]) { const s = rich(), mx = Math.min(...M.map((c) => c[0])), my = Math.min(...M.map((c) => c[1])), B = homes(s, M.map(([x, y]) => [x - mx, y - my])); for (const b of B) { b.rot = r; for (let k = 1; k < f; k++) s.addFloor(b.id, 'house') } expect(check(s)).toBeGreaterThan(0) } M = turn(M) } }
    const s = rich(); let q = 3; const R = (n: number) => (q = (q * 48271) % 2147483647) % n; for (let k = 0; k < 900; k++) { s.place('house', 25 + R(13), 21 + R(16), R(4)); const H = [...s.blds.values()].filter((b) => b.kind === 'house'); if (R(3) === 0) s.addFloor(H[R(H.length)]!.id, 'house') } expect(check(s)).toBeGreaterThan(300)
  })
})

describe('速度', () => {
  it('10000 棟的邏輯世界：蓋一棟只重算碰得到的建築群', () => {
    const N = 512, grid = new Int32Array(N * N), B = new Map<number, Lot>(), land = { at: (x: number, y: number) => (x < 0 || y < 0 || x >= N || y >= N ? 0 : grid[y * N + x]!), get: (i: number) => B.get(i) }, c = new Clusters(land), add = (id: number, x: number, y: number) => { B.set(id, { id, kind: 'house', x, y, n: 2, floors: [1], rot: 0, solo: false, v: 0 }); for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) grid[(y + j) * N + x + i] = id }
    let id = 1; for (let by = 0; id <= 10000; by++) for (let bx = 0; bx < 72 && id <= 10000; bx++) for (const [i, j] of [[0, 0], [1, 0], [0, 1]] as const) if (id <= 10000) add(id++, bx * 7 + i * 2, by * 7 + j * 2)
    const t = performance.now(); c.update(B.keys()); const full = performance.now() - t; expect(c.all.size).toBe(3333); let worst = 0, sum = 0; for (let k = 0; k < 500; k++) { const b = B.get(1 + ((k * 3 * 17) % 9990))!, x = Math.floor(b.x / 7) * 7 + 2, y = Math.floor(b.y / 7) * 7 + 2; if (land.at(x, y)) continue; add(id, x, y); c.update([id]); sum += c.ms; worst = Math.max(worst, c.ms); expect(c.touched).toBeLessThanOrEqual(4); id++ }
    console.log(`10000 棟全部分群 ${full.toFixed(1)} ms；新增一棟平均 ${((sum / 500) * 1000).toFixed(1)} µs，最久 ${worst.toFixed(2)} ms`); expect(doors([B.get(1)!], land, () => false).length).toBe(1)
  })
})

describe('顏色、整棟操作', () => {
  it('新蓋的民宅跟著旁邊那一棟的顏色，拆分後也不變', () => { for (let v = 0; v < 4; v++) { const s = rich(), [a] = homes(s, [[0, 0]]); a!.v = v; const [b, c] = homes(s, [[1, 0], [1, 1]]); expect([b!.v, c!.v, s.group(a!.id)!.v]).toEqual([v, v, v]); s.split(a!.id); expect([a!.v, b!.v]).toEqual([v, v]) } })
  it('搬過去的民宅換成那一群的顏色，復原後變回來；預覽的顏色和結果一樣', () => { const s = rich(), [a] = homes(s, [[0, 0]]), b = put(s, 'house', 34, 30); a!.v = 1; b.v = 2; const to = { id: b.id, x: 30, y: 22, rot: 0 }; expect(s.preview([{ ...b, ...to }])!.c.v).toBe(1); s.relocate([to]); expect([b.v, s.group(b.id)!.v]).toEqual([1, 1]); s.undo(); expect(b.v).toBe(2); const q = put(s, 'house', 20, 30); q.v = 3; s.relocate([{ id: a!.id, x: 22, y: 30, rot: 0 }]); expect(s.group(q.id)!.v).toBe(3) })
  it('加高、拆頂樓、拆除、轉向都是整棟一起，也一次復原', () => {
    const s = rich(), [a, b, c] = homes(s, L3), n = s.carriers.length, t = s.stock.tube, f = () => [a, b, c].map((q) => q!.floors.length); expect(s.raiseAll(b!.id)).toBeNull(); expect([f(), s.carriers.length, s.stock.tube]).toEqual([[2, 2, 2], n + 6, t - 18]); s.undo(); expect([f(), s.carriers.length, s.stock.tube]).toEqual([[1, 1, 1], n, t]); s.redo()
    s.addFloor(a!.id, 'house'); s.raiseAll(c!.id); expect(f()).toEqual([3, 3, 3]); expect(s.raiseAll(a!.id)!.k).toBe('e.cap'); s.lowerAll(a!.id); expect(f()).toEqual([2, 2, 2]); s.stock.tube = 17; expect(s.raiseAll(a!.id)).toMatchObject({ k: 'e.short.tube' }); expect(f()).toEqual([2, 2, 2]); s.stock.tube = 500
    expect(s.rotateAll(a!.id)).toBeNull(); expect(shape(s, a!.id)).toEqual(['corner', 'corner', 1, 3]); expect(s.removeAll(a!.id)).toBeNull(); expect(s.blds.has(a!.id) || s.blds.has(c!.id)).toBe(false); s.undo(); expect(shape(s, a!.id)).toEqual(['corner', 'corner', 1, 3]); sound(s)
  })
  it('不能拆光所有民宅：整棟都留著', () => { const s = Sim.fresh(); s.tier = 3; for (const b of [...s.blds.values()]) if (b.kind === 'house' && b.x === 12) s.remove(b.id); const [a, b] = [...s.blds.values()].filter((q) => q.kind === 'house'); s.stock.ingot = 99; const [p] = homes(s, [[0, 0], [1, 0]]); s.remove(a!.id); s.remove(b!.id); expect(s.removeAll(p!.id)!.k).toBe('e.lastHouse'); expect(shape(s, p!.id)![0]).toBe('pair'); sound(s) })
  it('每一種屋頂都有染色層', () => { const F = { ...atlas.frames, ...fine.frames } as Record<string, unknown>, L = Object.keys(F).filter((n) => /^(pair|row|corner|square)\d_\d\dr$|^o_(?!works).*d$/.test(n)); expect(L.length).toBeGreaterThan(20); for (const n of L) expect(F[`${n}~`], n).toBeTruthy() })
})

describe('派人搭纜車', () => {
  const both = () => { const s = rich(); s.order = 6; s.tier = 3; put(s, 'station', 2, 20); road(s, [4, 21], [9, 19]); put(s, 'station', -23, 12); return s }
  it('兩邊都要接街道才派得過去', () => { const s = both(); expect(s.send(s.lines[0]!)!.k).toBe('e.goHill'); s.addRoad([idx(-20, 12), idx(-19, 12)]); expect(s.send(s.lines[0]!)).toBeNull(); expect(s.recall(s.lines[0]!)).toBeNull(); expect(s.recall(s.lines[0]!)!.k).toBe('e.goBack') })
  it('搭車過河，在山上搬貨，叫得回來，存檔也記得', () => {
    const s = both(), n = s.carriers.length, l = s.lines[0]!; s.addRoad(Array.from({ length: 9 }, (_, i) => idx(-20 + i, 12))); const c = put(s, 'copper', -28, 12); s.addRoad([...Array.from({ length: 5 }, (_, i) => idx(-24 - i, 11)), ...Array.from({ length: 5 }, (_, i) => idx(-23 + i, 11))]); s.send(l); s.send(l); const who = s.crew(l); let rode = 0; for (let i = 0; i < 90 * 20; i++) { s.step(); if (l.cabs.some((q) => q.who)) rode++ }
    expect(rode).toBeGreaterThan(20); expect(who.every((q) => xOf(q.b) < -5)).toBe(true); expect(s.carriers.length).toBe(n); run(s, 90); expect(s.order * 40 + s.got).toBeGreaterThan(6 * 40 + 8); expect(c.x).toBe(-28)
    const o = Sim.load(JSON.parse(JSON.stringify(s.save())) as Save); expect(o.crew(o.lines[0]!).length).toBe(2); expect(o.crew(o.lines[0]!).every((q) => xOf(q.b) < -5)).toBe(true)
    s.recall(l); s.recall(l); run(s, 120); expect(s.carriers.every((q) => xOf(q.b) >= 0)).toBe(true); expect(s.carriers.length).toBe(n)
  })
  it('人在車上或山上時拆掉車站：全部平安回家', () => { for (const sec of [6, 12, 20, 30, 60]) { const s = both(), n = s.carriers.length; s.addRoad([idx(-20, 12)]); s.send(s.lines[0]!); run(s, sec); s.remove(s.lines[0]!.b); expect(s.carriers.length).toBe(n); expect(s.carriers.every((q) => !q.post && q.st !== 'ride' && xOf(q.b) >= 0)).toBe(true); s.undo(); run(s, 20); sound(s) } })
  it('小鎮至少留 2 位', () => { const s = both(); s.addRoad([idx(-20, 12)]); const n = s.carriers.length; let k = 0; while (!s.send(s.lines[0]!)) k++; expect(k).toBe(n - 2) })
})

describe('一棟大房子最多 12 棟', () => {
  const sizes = (s: Sim) => [...s.groups.all.values()].map((g) => g.ids.length).sort((a, b) => b - a)
  it('第 13 棟開始新的一群，前面成形的不變；預覽和結果一致', () => {
    const s = rich(), B = homes(s, Array.from({ length: 12 }, (_, i) => [i % 4, Math.floor(i / 4)] as XY), 20, 26); expect(sizes(s)).toEqual([12]); const key = s.group(B[0]!.id)!.ids.join()
    const p = s.preview([{ id: -1, kind: 'house', x: 20, y: 32, n: 2, floors: ['house'], rot: 0, solo: false, v: 0 }]); expect(p).toBeNull(); const c = homes(s, [[0, 3], [1, 3]], 20, 26); expect(s.group(B[0]!.id)!.ids.join()).toBe(key); expect(s.group(c[0]!.id)!.ids).toHaveLength(2); expect(s.carriers.length).toBe(Sim.load(s.save()).carriers.length)
    s.remove(B[11]!.id); expect(sizes(s)[0]).toBe(12); expect([...s.groups.all.values()].flatMap((g) => g.ids).length).toBeLessThanOrEqual(13)
  })
  it('存檔再讀回來分法相同', () => { const s = rich(); homes(s, Array.from({ length: 30 }, (_, i) => [i % 6, Math.floor(i / 6)] as XY), 20, 26); const a = [...s.groups.all.values()].map((g) => g.ids.join()).sort(), n = Sim.load(s.save()); expect([...n.groups.all.values()].map((g) => g.ids.join()).sort()).toEqual(a); expect(Math.max(...sizes(s))).toBeLessThanOrEqual(12) })
})
