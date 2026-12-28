import { Container, type ImageSource, Rectangle, RenderTexture, Sprite, Texture } from 'pixi.js'
import data from '../data/fine.json'
import type { Kind } from '../sim/data'
import { idx } from '../sim/map'
import { load, type Spr } from './assets'
import type { Scene } from './scene'
/** 民宅和工坊的圖。小圖和夜間燈光一開始就載入；三倍大的圖分成一組一組，畫面上用到才載入，沒用到就放掉。
 *  圖由 tools/art/fine_*.py 和 tools/pack_fine.py 產生 */
const Q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search)
/** 擺好的示範小鎮，不讀也不寫存檔 */ export const DEMO = Q.get('fine') === 'demo'
/** 完工預覽（src/sim/full.ts），一樣不碰存檔。單獨放出預覽版時用 VITE_FULL=1 建置 */ export const FULL = Q.has('full') || import.meta.env?.VITE_FULL === '1'
/** 不讀也不寫存檔 */ export const SHOWN = DEMO || FULL
type Frame = [number, number, number, number, number, number, number, number]
interface Pack { size: [number, number][]; frames: Record<string, Frame> }
const P = data as unknown as { pages: number; lights: number; frames: Record<string, Frame>; glow: Record<string, Frame>; packs: Record<string, Pack> }
/** 轉一個齒分成幾格 */
export const GEARS = 6
/** 大圖最多佔多少記憶體（位元組）：手機少一點 */
export const budget = (small: boolean) => (small ? 56e6 : 144e6)
const bytes = (p: Pack) => p.size.reduce((a, [w, h]) => a + w * h * 4, 0)
/** 決定要載入和放掉哪幾組。want 是畫面上每一組用了幾次，have 是已載入的組和多久沒用到（毫秒） */
export function plan(want: Map<string, number>, have: Map<string, number>, size: (g: string) => number, max: number, keep = 45000): { add: string[]; drop: string[] } {
  const on = new Set<string>(); let sum = 0; for (const [g] of [...want].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))) if (sum + size(g) <= max) { on.add(g); sum += size(g) }
  const drop: string[] = [], idle = [...have].filter(([g]) => !on.has(g)).sort((a, b) => a[1] - b[1]); for (const [g, t] of idle) if (t > keep || sum + size(g) > max) drop.push(g); else sum += size(g)
  return { add: [...on].filter((g) => !have.has(g)), drop }
}
type Tagged = Sprite & { gear?: boolean }
interface Live { src: ImageSource[]; spr: Record<string, Spr>; used: number }
const cut = (src: ImageSource[], [p, x, y, w, h, ax, ay, q]: Frame): Spr => ({ t: new Texture({ source: src[p]!, frame: new Rectangle(x, y, w, h) }), ax: ax / w, ay: ay / h, k: 0.5 / q })
export class Fine {
  private low: Record<string, Spr> = {}; private live = new Map<string, Live>(); /** 每張圖叫什麼名字、屬於哪一組 */ private name = new Map<Texture, string>(); private of = new Map<string, string>(); /** 每張圖的夜間燈光 */ private glow: Record<string, Spr> = {}
  private busy = false; private wait = 0; private retry = 0; private sharp = true; private max: number
  private rt: RenderTexture | null = null; /** 夜間燈光，疊在畫面最上面 */ readonly view = new Sprite(); private stage = new Container(); private pool: Sprite[] = []; private t = 0; /** 夜裡畫了幾張圖，量效能用 */ drawn = 0
  constructor(private s: Scene) { this.view.blendMode = 'add'; this.view.visible = false; this.max = budget(matchMedia('(pointer: coarse)').matches || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4) }
  async load() {
    const names = [...Array.from({ length: P.pages }, (_, i) => `x${i}.webp`), ...Array.from({ length: P.lights }, (_, i) => `xl${i}.webp`)], src = await Promise.all(names.map((n) => load(n))), L = src.slice(P.pages)
    for (const [n, f] of Object.entries(P.frames)) { const a = cut(src, f); this.low[n] = this.s.spr[n] = a; this.name.set(a.t, n) } for (const [n, f] of Object.entries(P.glow)) this.glow[n] = cut(L, f); for (const [g, p] of Object.entries(P.packs)) for (const n in p.frames) this.of.set(n, g)
  }
  /** 大圖目前佔多少記憶體 */ bytes() { let a = 0; for (const g of this.live.keys()) a += bytes(P.packs[g]!); return a } packs() { return [...this.live.keys()] }
  /** 這張圖有沒有夜間燈光 */ private lit(t: Texture) { const n = this.name.get(t); return n === undefined ? undefined : this.glow[n] }
  tick(dt: number, turning: (id: number) => boolean) {
    this.t += dt; const s = this.s, n = s.night; if (!s.lowMotion) for (const [id, c] of s.shapes()) for (const q of c.children as Tagged[]) if (q.gear && turning(id)) this.wear(q, s.spr[`gr_${Math.floor(this.t / 70 + id) % GEARS}`]!)
    if ((this.wait -= dt) <= 0) { this.wait = 400; this.survey() }
    this.view.visible = n > 0.01 && !s.far; if (n > 0.01) for (const [, c, g] of s.shapes()) g.alpha = this.view.visible && c.children.some((q) => q instanceof Sprite && this.name.has(q.texture)) ? 0 : 1 // 有燈光圖的不用原本那團光暈
    s.halos.visible = !this.view.visible // 路燈的光暈改在下面畫，才會被前面的房子擋住
    if (this.view.visible) this.lights(n)
  }
  private wear(q: Sprite, a: Spr) { if (q.texture === a.t) return; q.texture = a.t; q.anchor.set(a.ax, a.ay); q.scale.set(a.k) }
  // ---------- 用到才載入 ----------
  /** 看畫面上有哪些建築，缺的大圖去載，久沒用的放掉 */
  private survey() {
    const s = this.s, c = s.cam, X = s.w / 2 / c.z + 200, Y = s.h / 2 / c.z + 300, d = c.z * s.app.renderer.resolution; this.sharp = d > (this.sharp ? 0.7 : 0.85) // 縮得很小時，小圖就夠清楚
    const want = new Map<string, number>(); let show = false
    for (const [k, busy] of s.figures()) { if (busy) { show = true; continue } if (!this.sharp || Math.abs(k.x - c.x) > X || Math.abs(k.y - c.y) > Y) continue; for (const q of k.children) if (q instanceof Sprite) { const g = this.of.get(this.name.get(q.texture) ?? ''); if (g) want.set(g, (want.get(g) ?? 0) + 1) } }
    const have = new Map<string, number>(); for (const [g, l] of this.live) { if (want.has(g)) l.used = this.t; have.set(g, this.t - l.used) }
    const { add, drop } = plan(want, have, (g) => bytes(P.packs[g]!), this.max); if (!show) for (const g of drop) this.drop(g) // 施工演出中的牆面是裁過的圖，等演完再放
    if (this.live.size) this.dress(); if (add.length && !this.busy && this.t >= this.retry) void this.fetch(add[0]!)
  }
  /** 一次載一組，才不會卡住畫面。失敗就先用小圖，十秒後再試 */
  private async fetch(g: string) {
    this.busy = true; const p = P.packs[g]!
    try { const src = await Promise.all(p.size.map((_, i) => load(`x_${g}${i || ''}.webp`))), spr: Record<string, Spr> = {}; for (const [n, f] of Object.entries(p.frames)) { spr[n] = this.s.spr[n] = cut(src, f); this.name.set(spr[n]!.t, n) } this.live.set(g, { src, spr, used: this.t }); this.dress(); this.wait = 0 } catch { this.retry = this.t + 10000 } finally { this.busy = false }
  }
  /** 場上每一張圖換成目前最好的那張 */
  private dress() { for (const [k, busy] of this.s.figures()) if (!busy) for (const q of k.children) if (q instanceof Sprite) { const n = this.name.get(q.texture); if (n !== undefined) this.wear(q, this.s.spr[n]!) } }
  private drop(g: string) { const l = this.live.get(g)!; this.live.delete(g); for (const n in l.spr) this.s.spr[n] = this.low[n]!; this.dress(); for (const q of this.pool) q.texture = Texture.EMPTY; for (const a of Object.values(l.spr)) { this.name.delete(a.t); a.t.destroy() } for (const q of l.src) q.destroy() }
  // ---------- 夜晚 ----------
  /** 由遠到近再畫一次，一般的東西塗黑擋光，民宅和工坊用燈光圖；最後整張加到畫面上，前面的房子就會擋住後面的窗光 */
  private lights(n: number) {
    const s = this.s, w = Math.ceil(s.w / 2), h = Math.ceil(s.h / 2), c = s.cam, X = s.w / 2 / c.z + 160, Y = s.h / 2 / c.z + 260; if (!this.rt) { this.rt = RenderTexture.create({ width: w, height: h, resolution: s.app.renderer.resolution }); this.view.texture = this.rt; this.view.scale.set(2) } else if (this.rt.width !== w || this.rt.height !== h) this.rt.resize(w, h)
    let i = 0; const next = () => { const q = this.pool[i] ?? (this.pool[i] = this.stage.addChild(new Sprite())); i++; q.visible = true; return q }
    const put = (o: Sprite, x: number, y: number, kx: number, ky: number, id: number) => {
      if (!o.visible || o.texture === Texture.EMPTY) return; const m = this.name.get(o.texture); if (m?.endsWith('~')) return // 染色層和底下那張同形狀，不用再畫
      const low = m === undefined ? undefined : this.low[m], b = next(); b.texture = low?.t ?? o.texture; if (low) b.anchor.set(low.ax, low.ay); else b.anchor.copyFrom(o.anchor); b.scale.set((low ? low.k : o.scale.x) * kx, (low ? low.k : o.scale.y) * ky); b.position.set(x, y); b.alpha = o.alpha; b.blendMode = 'normal'; b.tint = 0
      const a = this.lit(o.texture); if (!a) return; // 每一戶點燈的時間不一樣，燈火會微微閃動
      const f = Math.max(0, Math.min(1, n * 2.2 - ((id * 37) % 100) / 85)) * (s.lowMotion ? 1 : 0.94 + 0.06 * Math.sin(this.t / 170 + id * 2.1) * Math.sin(this.t / 53 + id)); if (f <= 0) return; const v = Math.round(255 * f), q = next(); q.texture = a.t; q.anchor.set(a.ax, a.ay); q.scale.set(a.k * kx, a.k * ky); q.position.set(x, y); q.alpha = o.alpha; q.blendMode = 'normal'; q.tint = (v << 16) | (v << 8) | v
    }
    // 一圈光暈：畫在比它近的東西前面，所以會被擋住
    const halo = (x: number, y: number, kx: number, ky: number, a: number) => { const q = next(); q.texture = s.halo; q.anchor.set(0.5); q.scale.set(kx, ky); q.position.set(x, y); q.alpha = a * n; q.tint = 0xffd9a0; q.blendMode = 'add' }, lamp = s.spr.lamp?.t
    const own = new Map(Array.from(s.shapes(), ([id, k]) => [k, id])); for (const o of s.things()) { if (!o.visible || Math.abs(o.x - c.x) > X || o.y - c.y > Y || c.y - o.y > Y) continue; if (o instanceof Sprite) { put(o, o.x, o.y, 1, 1, 0); if (o.texture === lamp) { halo(o.x, o.y - 45, 1.3, 1.3, 0.75); halo(o.x, o.y, 3.6, 1.8, 0.4) } continue } const id = own.get(o as Container); if (id !== undefined && (o as Container).children.some((q) => q instanceof Sprite && this.name.has(q.texture))) halo(o.x, o.y + 6, 5.6, 2.9, 0.42); for (const q of (o as Container).children) if (q instanceof Sprite) put(q, o.x + q.x * o.scale.x, o.y + q.y * o.scale.y, o.scale.x, o.scale.y, id ?? 0) }
    for (let k = i; k < this.pool.length; k++) this.pool[k]!.visible = false; this.drawn = i; this.stage.scale.set(c.z / 2); this.stage.position.set((s.w / 2 - c.x * c.z) / 2, (s.h / 2 - c.y * c.z) / 2); s.app.renderer.render({ container: this.stage, target: this.rt, clear: true, clearColor: [0, 0, 0, 0] })
  }
}
/** 示範小鎮：四色民宅的四個方向、每一種工坊、五種融合住宅和一座融合工廠。每一排前面都留空地，才不會互相擋住 */
export function demo(s: Scene) {
  const m = s.sim, rich = () => { m.stock.ingot = m.stock.tube = 900 }; m.order = 9; m.tier = 9
  const street = (x0: number, x1: number, y: number) => { rich(); m.addRoad(Array.from({ length: x1 - x0 + 1 }, (_, i) => idx(x0 + i, y))) }
  const put = (k: Kind, x: number, y: number, f: number, v = 0, rot = 0) => { rich(); if (m.place(k, x, y, rot)) return 0; const id = m.occ[idx(x, y)]!, b = m.blds.get(id)!; if (k === 'house') b.v = v; for (let i = 1; i < f; i++) { rich(); m.addFloor(id) } return id }
  const homes = (v: number, f: number, L: [number, number][]) => { for (const [x, y] of L) put('house', x, y, 1, v); for (let i = 1; i < f; i++) for (const [x, y] of L) { rich(); m.addFloor(m.occ[idx(x, y)]!) } }
  street(1, 38, 1); street(1, 38, 6); street(1, 15, 11)
  for (let v = 0; v < 4; v++) put('house', 1 + v * 3, 2, 2, v, v)
  homes(0, 2, [[14, 2], [16, 2]]); homes(1, 2, [[20, 2], [22, 2], [20, 4]]); homes(2, 2, [[26, 2], [28, 2], [30, 2]]); homes(3, 2, [[34, 2], [36, 2], [34, 4], [36, 4]])
  put('cabin', 1, 7, 2); put('bike', 5, 7, 2); put('smelt', 9, 7, 2); put('gear', 1, 12, 2); put('tube', 4, 12, 2); put('tire', 7, 12, 2); put('wire', 10, 12, 2)
  homes(1, 2, [[14, 7], [16, 7], [18, 7], [14, 9], [16, 9]]); const f = [put('smelt', 23, 7, 2), put('smelt', 26, 7, 2), put('gear', 29, 7, 2)]; rich(); m.fuse('twin', f.slice(0, 2)); rich(); m.touch(); s.center(8, 8, 1)
}
