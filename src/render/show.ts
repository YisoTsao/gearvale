import { Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js'
import { DX, DY } from '../sim/data'
import type { Spr } from './assets'
/** 施工演出：鷹架升起、牆面由下往上長、屋頂落下、金色亮點。只存在畫面層，規則在按下去時就已經生效 */
export const SHOW_MS = 2000
const UP = 0.2, WALL = 0.65, LAND = 0.84
/** 一張圖和它的高度，top 以上算屋頂 */
export type Part = Sprite & { z?: number }
interface Wall { s: Part; t: Texture; ay: number; own: Texture; a: number; b: number }
interface Deck { g: Graphics; at: number }
interface Pole { s: Sprite; y: number; a: number }
const ease = (q: number) => { const k = Math.max(0, Math.min(1, q)); return k * k * (3 - 2 * k) }
/** 落地後輕輕彈兩下 */
const land = (q: number) => (q >= 1 ? 0 : q < 0.6 ? 1 - (q / 0.6) ** 2 : Math.abs(Math.sin(((q - 0.6) / 0.4) * Math.PI * 2)) * 0.1 * (1 - q) * 2.5)
export class Show {
  t = 0; done = false; private walls: Wall[] = []; private roof: { s: Part; y: number }[] = []; private poles: Pole[] = []; private decks: Deck[] = []; private hung = 0
  /** from 是已經蓋好的樓層數：全新的從 0 開始，加高時下面的樓層不動；和樓層一樣多就只換屋頂 */
  constructor(private c: Container, spr: Record<string, Spr>, edge: [number, number, number][], cells: Cell[], private from: number, floors: number, tall: number, base: number, fh: number, hz: number, private hang: boolean, private iso: (x: number, y: number, z: number) => [number, number]) {
    const top = base + floors * fh - 0.01, K = [...c.children] as Part[], n = Math.max(1, floors - from), single = K.length === 1
    for (const s of K) {
      if (!single && (s.z ?? 0) >= top) { this.roof.push({ s, y: s.y }); continue }
      const i = Math.max(0, Math.round(((s.z ?? 0) - base) / fh)); if (i < from && !single) continue
      const span = (WALL - UP) / n, a = UP + (single ? 0 : i - from) * span, f = s.texture.frame, own = new Texture({ source: s.texture.source, frame: new Rectangle(f.x, f.y, f.width, f.height) }); this.walls.push({ s, t: s.texture, ay: s.anchor.y, own, a, b: a + (single ? WALL - UP + 0.1 : span) }); s.visible = false
    }
    // 屋頂還沒蓋上時看得到裡面：地基和每一層的樓板，跟著牆一格一格鋪上去
    const deck = (z: number, col: number, line: number, when: (y: number) => number, last: boolean) => { let i = c.children.findIndex((s) => ((s as Part).z ?? 0) >= z - 0.01); if (i < 0) i = last ? c.children.length : 0; for (const [x, y, x0, y0, x1, y1] of cells) { const g = new Graphics(), p = (a: number, b: number) => this.iso(a, b, z); g.poly([...p(x0, y0), ...p(x1, y0), ...p(x1, y1), ...p(x0, y1)]).fill(col); for (let k = 1; k < 4; k++) g.moveTo(...p(x0, y0 + ((y1 - y0) * k) / 4)).lineTo(...p(x1, y0 + ((y1 - y0) * k) / 4)); g.stroke({ width: 1, color: line, alpha: 0.6 }); g.visible = false; c.addChildAt(g, i++); this.decks.push({ g, at: when((x - y) / tight) }) } }
    const tight = Math.max(1, ...cells.map((q) => Math.abs(q[0] - q[1]))); if (!from) deck(0, 0xd9cdb4, 0xb7a988, () => 0, false)
    if (!single) { if (from) deck(base + Math.min(from, floors) * fh, 0xd9a566, 0xa8743f, () => 0, true); for (let i = from; i < floors; i++) { const span = (WALL - UP) / n, a = UP + (i - from) * span; deck(base + (i + 1) * fh, 0xd9a566, 0xa8743f, (d) => a + span * (0.3 + (1 - d) * 0.15), true) } }
    this.hung = from ? (floors - Math.min(from, floors)) * fh * hz : 0
    for (let i = Math.max(0, Math.min(from, tall - 1)); i < tall; i++) for (const [x, y, side] of edge) { const q = spr[`sc_${side}`]; if (!q) continue; const s = new Sprite(q.t), [u, v] = this.iso(x, y, i * fh); s.anchor.set(q.ax, q.ay); s.scale.set(0.5); s.position.set(u, v); s.alpha = 0; c.addChild(s); this.poles.push({ s, y: v, a: ((i - from) / tall) * 0.08 }) }
    this.tick(0)
  }
  /** 往前走 dt 毫秒。回傳這一刻要放的特效 */
  tick(dt: number): 'dust' | 'spark' | null {
    const was = this.t; this.t = Math.min(1, was + dt / SHOW_MS); const t = this.t
    for (const p of this.poles) { const i = ease((t - p.a) / 0.12), o = ease((t - 0.87) / 0.12); p.s.alpha = i * (1 - o); p.s.y = p.y - (1 - i) * 22 + o * 10 }
    for (const d of this.decks) d.g.visible = t >= d.at
    for (const w of this.walls) { const q = (t - w.a) / (w.b - w.a); if (q <= 0) continue; w.s.visible = true; if (q >= 1) { if (w.s.texture !== w.t) { w.s.texture = w.t; w.s.anchor.y = w.ay } continue } const f = w.t.frame, h = Math.max(1, Math.round(f.height * q)); w.own.frame.y = f.y + f.height - h; w.own.frame.height = h; w.own.orig.height = h; w.own.updateUvs(); w.own.update(); w.s.texture = w.own; w.s.anchor.y = (w.ay * f.height - f.height + h) / h }
    // 加高和融合：舊屋頂先吊起來；全新的屋頂等牆蓋好才出現
    const lift = this.from ? ease(t / UP) : 1, fall = (t - WALL) / (LAND - WALL); for (const r of this.roof) { r.s.visible = !!this.from || this.hang || fall > 0; r.s.alpha = this.from || this.hang ? 1 : Math.min(1, fall * 5); r.s.y = r.y + (this.from ? this.hung * (1 - lift) : 0) - 40 * (fall < 0 ? lift : land(fall)) }
    const e = (t - LAND) / (1 - LAND), k = e > 0 ? Math.sin(e * Math.PI * 2) * 0.035 * (1 - e) : 0; this.c.scale.set(1 - k, 1 + k)
    if (t >= 1 && !this.done) this.end()
    const hit = (q: number) => was < q && t >= q; return hit(LAND - 0.07) ? 'spark' : hit(0.02) || hit(0.3) || hit(0.5) ? 'dust' : null
  }
  /** 立刻完成，也用在建築被拆掉之前 */
  end() { this.done = true; for (const w of this.walls) { w.s.texture = w.t; w.s.anchor.y = w.ay; w.s.visible = true; w.own.destroy(false) } for (const r of this.roof) { r.s.visible = true; r.s.alpha = 1; r.s.y = r.y } for (const p of this.poles) p.s.destroy(); for (const d of this.decks) d.g.destroy(); this.decks = []; this.walls = []; this.roof = []; this.poles = []; this.c.scale.set(1) }
}
/** 每一格的樓板：中心和四邊，外牆那一側往內縮 */
export type Cell = [number, number, number, number, number, number]
export function floor(b: { x: number; y: number; n: number }, same: (x: number, y: number) => boolean): Cell[] {
  const L: Cell[] = [], I = 0.12; for (let j = b.n - 1; j >= 0; j--) for (let i = 0; i < b.n; i++) { const own = (a: number, c: number) => (i + a >= 0 && i + a < b.n && j + c >= 0 && j + c < b.n) || same(b.x + i + a, b.y + j + c), x = i - b.n / 2, y = j - b.n / 2; L.push([x + 0.5, y + 0.5, x + (own(-1, 0) ? 0 : I), y + (own(0, -1) ? 0 : I), x + 1 - (own(1, 0) ? 0 : I), y + 1 - (own(0, 1) ? 0 : I)]) } return L
}
/** 哪幾格的外側要搭鷹架：看得到的 +X、-Y 兩面，隔壁是同一座就不搭 */
export function edges(b: { x: number; y: number; n: number }, same: (x: number, y: number) => boolean): [number, number, number][] {
  const L: [number, number, number][] = []; for (let k = 0; k < b.n; k++) for (const [x, y, s] of [[b.x + b.n - 1, b.y + k, 0], [b.x + k, b.y, 3]] as const) if (!same(x + DX[s]!, y + DY[s]!)) L.push([x + 0.5 - b.x - b.n / 2, y + 0.5 - b.y - b.n / 2, s]); return L
}
