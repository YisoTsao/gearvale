import { DX, DY } from '../sim/data'
import type { Cluster, Door, Lot, XY } from '../sim/cluster'
/** 一張圖放在哪裡：相對於這一棟的中心（格），z 是高度 */
export interface Part { n: string; x: number; y: number; z: number }
export interface Model { parts: Part[]; /** 冒煙的位置 */ smoke: [number, number, number][]; /** 屋頂染成什麼顏色 */ tint?: number }
type House = Lot
/** 四種民宅顏色的屋頂：紅、藍、黃、綠，和 town_sprites.py 的 h0～h3 一致 */
const ROOFS = [0xf58062, 0x5595cd, 0xf8ba48, 0x49aa9e]
const FH = 0.92, BASE = 0.1, ROOF = 0.6
/** 八個鄰格的順序，要和 tools/art/merge_sprites.py 的 bits 一致 */
const BITS: XY[] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]
const turn = ([x, y]: XY, q: number): XY => { for (let k = 0; k < (q & 3); k++) [x, y] = [-y, x]; return [x, y] }
/** 標準方向時各棟的煙囪：離那一棟中心的位移，和離屋簷的高度 */
const SMOKE: Record<string, Record<string, [number, number, number]>> = { pair: { '0,0': [-0.35, 0.28, 1.3], '1,0': [0.35, 0.28, 1.3] }, row: { '0,0': [1, 0.2, 1.45], '1,0': [1, 0.2, 1.45] }, corner: { '1,0': [0.45, 0.3, 1.2], '0,1': [-0.3, 0.45, 1.2] } }
/** 工廠屋頂上熔鐵坊地標的兩根煙囪 */
const STACKS: [number, number, number][] = [[-0.72, 0.55, 2.7], [0.02, 0.55, 2.2]]
const ALONE: [number, number, number][] = [[-0.57, 0.22, 1.35], [-0.42, 0.3, 1.28], [0.42, 0.35, 1.31], [-0.35, 0.35, 1.24]]

/** 獨棟民宅：一樓、樓層、屋頂，轉向後換另一組圖 */
export function alone(b: House): Model {
  const r = b.rot ? `r${b.rot}` : '', h = `h${b.v}${r}`, f = b.floors.length, s = ALONE[b.v]!, [x, y] = turn([s[0], s[1]], b.rot)
  return { parts: [{ n: `g_${h}`, x: 0, y: 0, z: 0 }, ...Array.from({ length: f - 1 }, (_, i) => ({ n: `u2_${h}`, x: 0, y: 0, z: BASE + (i + 1) * FH })), { n: `r_${h}`, x: 0, y: 0, z: BASE + f * FH }], smoke: [[x, y, BASE + f * FH + s[2]]] }
}
/** 融合後，其中一棟該畫哪些圖。lots 是整群的成員，doors 是整群的門 */
export function merged(b: Lot, c: Cluster, lots: Lot[], doors: Door[]): Model {
  const cx = b.x + b.n / 2, cy = b.y + b.n / 2, P: Part[] = [], smoke: Model['smoke'] = [], f = b.floors.length, k = c.look, own = new Map<string, Lot>(), top = BASE + f * FH
  for (const q of lots) for (let j = 0; j < q.n; j++) for (let i = 0; i < q.n; i++) own.set(`${q.x + i},${q.y + j}`, q)
  const at = (x: number, y: number) => own.get(`${x},${y}`), add = (n: string, x: number, y: number, z: number) => P.push({ n, x: x - cx, y: y - cy, z })
  // 看得到的只有 +X 和 -Y 兩面牆；每一格一扇窗或一扇門
  const front = (x: number, y: number) => { for (const s of [0, 3]) if (!at(x + DX[s]!, y + DY[s]!)) add(`o_${k}${s}${doors.some((d) => d.x === x && d.y === y && d.side === s) ? 'd' : 'w'}`, x + 0.5, y + 0.5, 0) }
  const cells: XY[] = []; for (let j = b.n - 1; j >= 0; j--) for (let i = 0; i < b.n; i++) cells.push([b.x + i, b.y + j]); cells.sort((p, q) => p[0] - p[1] - q[0] + q[1])
  const J = c.look === 'works', K = J ? 'j' : 'k'
  if (c.look !== 'block' && !J) {
    const p = c.at.get(b.id)!, n = `${k}${c.rot}_${p[0]}${p[1]}`; add(`${n}g`, cx, cy, 0); for (const [x, y] of cells) front(x, y); for (let i = 1; i < f; i++) add(`${n}u`, cx, cy, BASE + i * FH); add(`${n}r`, cx, cy, top)
    // 把這一棟轉回標準方向，查煙囪的位置
    const L = [...c.at].map(([id, q]) => [id, turn(q, 4 - c.rot)] as const), mx = Math.min(...L.map((q) => q[1][0])), my = Math.min(...L.map((q) => q[1][1])), me = L.find((q) => q[0] === b.id)![1], s = SMOKE[c.look]?.[`${me[0] - mx},${me[1] - my}`]; if (s) { const [x, y] = turn([s[0], s[1]], c.rot); smoke.push([x, y, top + s[2]]) }
    return { parts: P, smoke, tint: ROOFS[c.v] }
  }
  for (const [x, y] of cells) {
    for (let i = 0; i < f; i++) { // 同一層樓隔壁也有房間就打通，沒有就砌外牆
      const h = (a: number, d: number) => (at(x + a, y + d)?.floors.length ?? 0) > i, X = !h(1, 0), Y = !h(0, -1), w = (X ? 1 : 0) + (Y ? 2 : 0) + (Y && !h(-1, 0) ? 4 : 0) + (X && !h(0, 1) ? 8 : 0); if (w) add(`${K}_${i ? 'u' : 'g'}${w}`, x + 0.5, y + 0.5, i ? BASE + i * FH : 0); if (!i) front(x, y)
    }
    const h = (a: number, d: number) => at(x + a, y + d)?.floors.length === f; let m = 0; BITS.forEach(([a, d], i) => { if (h(a, d) && (!(a && d) || (h(a, 0) && h(0, d)))) m |= 1 << i }); add(`${K}_r${m}`, x + 0.5, y + 0.5, top); if (J) continue
    const q = m === 255 && (x + y) & 1 ? 6 + ((x >> 1) + (y >> 1) & 1) : (((x * 7 + y * 5) % 11) + 11) % 11; if (q < 8 && (q < 6 || m === 255)) { add(`k_d${q}`, x + 0.5, y + 0.5, top + ROOF); if (q === 4) smoke.push([x + 0.5 - cx, y + 0.5 - cy, top + ROOF + 0.5]) }
  }
  if (J) { add(`jm_${b.kind}`, cx, cy, top + 0.33); if (b.kind === 'smelt') for (const s of STACKS) smoke.push([s[0], s[1], top + s[2]]) }
  return { parts: P, smoke, tint: ROOFS[c.v] }
}
