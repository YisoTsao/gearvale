import { AREA, BRIDGE, CH, CN, FIX, H, MT, N, OX, OY, PLAZA, SOIL, TREES, W, WX, WY, ck, cxOf, cyOf, idx, inHome, inTown, type Tree } from './map'
/** 地形。起始區照手繪底圖；新大陸由種子和座標算出來，同一個種子永遠一樣，所以不用存 */
const hash = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 2147483629); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
const mix = (a: number, b: number, t: number) => a + (b - a) * t, sm = (t: number) => t * t * (3 - 2 * t)
/** 平滑雜訊，0..1 */
export function noise(x: number, y: number, s: number): number { const i = Math.floor(x), j = Math.floor(y), u = sm(x - i), v = sm(y - j); return mix(mix(hash(i, j, s), hash(i + 1, j, s), u), mix(hash(i, j + 1, s), hash(i + 1, j + 1, s), u), v) }
const fbm = (x: number, y: number, s: number) => noise(x, y, s) * 0.55 + noise(x * 2.1, y * 2.1, s + 1) * 0.3 + noise(x * 4.3, y * 4.3, s + 2) * 0.15
/** 地貌：各種資源出現的機率（鐵、沃土、銅，剩下的是空地），和起點旁邊一定會有的四處資源 */
export type Bio = 'green' | 'autumn' | 'desert' | 'snow'
export const BIOS: Record<Bio, { mix: [number, number, number]; near: [1 | 2 | 3, 1 | 2 | 3, 1 | 2 | 3, 1 | 2 | 3]; wood: number }> = {
  green: { mix: [0.3, 0.25, 0.2], near: [1, 2, 3, 2], wood: 1 }, autumn: { mix: [0.45, 0.15, 0.1], near: [1, 2, 1, 1], wood: 1.3 },
  desert: { mix: [0.2, 0, 0.45], near: [3, 1, 3, 1], wood: 0.25 }, snow: { mix: [0.45, 0, 0.3], near: [1, 3, 1, 3], wood: 0.8 },
}
/** 每個區塊的礦脈或沃土。1 鐵、2 沃土、3 銅 */
export interface Vein { x: number; y: number; r: number; k: 1 | 2 | 3 }
/** 一個位置的地形值：water、soil 大於 0 就是；wood 0..1 是樹林密度 */
export interface Spot3 { water: number; soil: number; k: 0 | 1 | 2 | 3; wood: number }

export class Geo {
  /** 0 不能用、1 陸地、2 水 */
  readonly kind = new Uint8Array(AREA); readonly soil: Uint8Array; readonly fix: Uint8Array; private done = new Uint8Array(CN)
  /** 廣場和橋：固定可以走的格子 */ readonly paths: number[] = []
  /** x 方向從第幾個區塊開始；有手繪底圖的從 0（過橋），其他城市從 -2（包含起始區） */
  readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number
  constructor(readonly seed = 7, readonly home = true, readonly size = 8, readonly bio: Bio = 'green') {
    this.x0 = home ? 0 : -2; this.x1 = (home ? 0 : -2) + size - 1; this.y0 = -(size >> 1); this.y1 = this.y0 + size - 1; this.soil = home ? SOIL.slice() : new Uint8Array(AREA); this.fix = FIX.slice()
    if (home) { for (let y = 0; y < N; y++) for (let x = MT.x0; x < N; x++) if (inHome(x, y)) this.kind[idx(x, y)] = 1; for (let x = BRIDGE.x0; x <= BRIDGE.x1; x++) { this.kind[idx(x, BRIDGE.y)] = 1; this.fix[idx(x, BRIDGE.y)] = 3; this.paths.push(idx(x, BRIDGE.y)) } }
    for (let y = PLAZA.y0; y <= PLAZA.y1; y++) for (let x = PLAZA.x0; x <= PLAZA.x1; x++) if (this.fix[idx(x, y)] === 1) this.paths.push(idx(x, y))
  }
  /** 這個區塊在不在世界裡 */
  has(cx: number, cy: number) { return cx >= this.x0 && cx <= this.x1 && cy >= this.y0 && cy <= this.y1 }
  /** 可以走、可以蓋的格子 */
  inside(x: number, y: number): boolean { if (x < -OX || y < -OY || x >= W - OX || y >= H - OY) return false; const cx = cxOf(x), cy = cyOf(y); if (this.has(cx, cy) && !this.done[ck(cx, cy)]) this.make(cx, cy); return this.kind[idx(x, y)] === 1 }
  /** 起始區之外，要開墾才能用的地方 */
  wild(x: number, y: number) { return this.has(cxOf(x), cyOf(y)) }
  private make(cx: number, cy: number) {
    this.done[ck(cx, cy)] = 1; const X = WX + cx * CH, Y = WY + cy * CH
    for (let y = Y; y < Y + CH; y++) for (let x = X; x < X + CH; x++) { const i = idx(x, y), q = this.at(x + 0.5, y + 0.5); if (this.kind[i] === 1 && this.home) continue; this.kind[i] = q.water > 0 ? 2 : 1; this.soil[i] = q.water > 0 ? 0 : q.soil > 0 ? q.k : 0 }
  }
  /** 每個區塊最多一處資源。緊鄰起點的三塊一定有鐵、沃土、銅 */
  vein(cx: number, cy: number): Vein | null {
    const h = (n: number) => hash(cx, cy, this.seed * 31 + n), ax = this.home ? cx : cx + 2; if (!this.has(cx, cy)) return null; const B = BIOS[this.bio], [m1, m2, m3] = B.mix, near = ax === 0 && cy === 0 ? B.near[0] : ax === 1 && cy === 0 ? B.near[1] : ax === 0 && cy === 1 ? B.near[2] : ax === 0 && cy === -1 ? B.near[3] : 0, k = near || (h(1) < m1 ? 1 : h(1) < m1 + m2 ? 2 : h(1) < m1 + m2 + m3 ? 3 : 0); if (!k) return null
    const start = !this.home && ax === 0 && cy === 0; return { x: WX + cx * CH + (start ? 22 : 8 + h(2) * 16), y: WY + cy * CH + (start ? 5 : near ? 22 - h(3) * 3 : 8 + h(3) * 16), r: 4.2 + h(4) * 1.8, k: k as 1 | 2 | 3 }
  }
  /** 連續的地形值，畫面的著色器和格子的判斷用同一組數字，邊界才會一致 */
  at(x: number, y: number): Spot3 {
    const s = this.seed * 101, ax = this.home ? WX : WX - 2 * CH, cx = cxOf(x), cy = cyOf(y); let soil = -1, k: Spot3['k'] = 0
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const v = this.vein(cx + i, cy + j); if (!v) continue; const d = 1 - Math.hypot(x - v.x, y - v.y) / v.r + (noise(x * 0.35, y * 0.35, s + 9) - 0.5) * 0.4; if (d > soil) { soil = d; k = v.k } }
    // 蜿蜒的河：雜訊的等高線；湖：低窪處。入口和礦脈附近一定是陸地
    const n = fbm(x / 74, y / 74, s), lake = fbm(x / 38, y / 38, s + 40), river = 0.018 - Math.abs(n - 0.5) , pond = 0.27 - lake
    const gate = Math.max(1 - Math.hypot((x - ax - 12) / 30, (y - 20) / 22), this.home && Math.abs(y - 19.5) < 3 && x < WX + 20 ? 1 : 0, soil + 0.45), water = Math.max(river * 9, pond * 4) - Math.max(0, gate) * 1.4
    const w = fbm(x / 22, y / 22, s + 70), wood = Math.max(0, Math.min(1, (w - 0.46) * 5)) * (soil > -0.3 ? 0 : 1) * (gate > 0.2 ? 0.25 : 1) * BIOS[this.bio].wood
    return { water: Math.max(-1, Math.min(1, water)), soil: water > 0 ? -1 : Math.max(-1, soil), k, wood }
  }
  /** 只給畫面用：離岸大約幾格（正的在水裡）、像不像沙灘（湖邊是、河邊不是）、水往哪裡流 */
  flow(x: number, y: number, water: number): { d: number; beach: number; fx: number; fy: number } {
    const s = this.seed * 101, e = 0.5, n = (u: number, v: number) => fbm(u / 74, v / 74, s), l = (u: number, v: number) => fbm(u / 38, v / 38, s + 40), c = n(x, y), gx = (n(x + e, y) - n(x - e, y)) / (2 * e), gy = (n(x, y + e) - n(x, y - e)) / (2 * e), g = Math.hypot(gx, gy) + 1e-5
    const river = (0.018 - Math.abs(c - 0.5)) * 9, pond = (0.27 - l(x, y)) * 4, beach = Math.max(0, Math.min(1, (pond - river) * 2.2 + 0.45)), lx = (l(x + e, y) - l(x - e, y)) / (2 * e), ly = (l(x, y + e) - l(x, y - e)) / (2 * e), slope = mix(9 * g, 4 * (Math.hypot(lx, ly) + 0.002), beach) + 0.012
    const v = (1 - beach * 0.9) * Math.max(0, Math.min(1, water * 14 + 0.3)); return { d: water / slope, beach, fx: (-gy / g) * v, fy: (gx / g) * v }
  }
  /** 一個區塊的樹、礦石和膠樹苗。位置固定，要看的時候才算 */
  trees(cx: number, cy: number): Tree[] {
    const L: Tree[] = [], X = WX + cx * CH, Y = WY + cy * CH, s = this.seed * 57; for (let y = Y; y < Y + CH; y++) for (let x = X; x < X + CH; x++) {
      if (!this.inside(x, y) || this.fix[idx(x, y)] || (!this.home && inTown(x, y) && x > 14 && x < 25 && y > 14 && y < 27)) continue; const q = hash(x, y, s), v = Math.floor(hash(x, y, s + 1) * 97), dx = hash(x, y, s + 2) * 0.5 - 0.25, dy = hash(x, y, s + 3) * 0.5 - 0.25, o = this.soil[idx(x, y)]
      if (o) { if (q < 0.42) L.push({ x, y, k: o === 1 ? 'o' : o === 2 ? 'f' : 'c', v, dx, dy }) } else { const w = this.at(x + 0.5, y + 0.5).wood; if (q < 0.025 + w * 0.42) L.push({ x, y, k: w > 0.5 && v % 3 ? 'p' : 't', v, dx, dy }) }
    } return L
  }
  /** 起始區手工擺的樹 */
  get park(): readonly Tree[] { return this.home ? TREES : [] }
}
