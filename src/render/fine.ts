import { Container, type ImageSource, Rectangle, RenderTexture, Sprite, Texture } from 'pixi.js'
import { load, type Spr } from './assets'
import type { Scene } from './scene'
/** 精緻版建築樣本。網址加 ?fine 才會載入，平常不下載也不佔記憶體；圖由 tools/art/fine_sprites.py 和 tools/pack_fine.py 產生 */
const Q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search)
export const FINE = Q.has('fine'), /** 擺好的示範小鎮，不讀也不寫存檔 */ DEMO = Q.get('fine') === 'demo'
type Frame = [number, number, number, number, number, number, number, number]
interface Pack { pages: number; lights: number; frames: Record<string, Frame>; glow: Record<string, Frame> }
/** 轉一個齒分成幾格 */
export const GEARS = 6
type Tagged = Sprite & { gear?: boolean }
export class Fine {
  on = true; private day: Record<string, Spr> = {}; private old: Record<string, Spr> = {}; /** 每張圖對應的夜間燈光圖 */ private lit = new Map<Texture, Spr>(); private src: ImageSource[] = []
  private rt: RenderTexture | null = null; private view = new Sprite(); private stage = new Container(); private pool: Sprite[] = []; private t = 0; /** 夜裡畫了幾張圖，量效能用 */ drawn = 0
  constructor(private s: Scene) { this.view.blendMode = 'add'; this.view.visible = false; this.s.app.stage.addChildAt(this.view, 2) }
  async load() {
    const P = (await import('../data/fine.json')).default as unknown as Pack, names = [...Array.from({ length: P.pages }, (_, i) => `x${i}.webp`), ...Array.from({ length: P.lights }, (_, i) => `xl${i}.webp`)]; this.src = await Promise.all(names.map((n) => load(n)))
    const cut = ([p, x, y, w, h, ax, ay, q]: Frame, o: number): Spr => ({ t: new Texture({ source: this.src[o + p]!, frame: new Rectangle(x, y, w, h) }), ax: ax / w, ay: ay / h, k: 0.5 / q })
    for (const [n, f] of Object.entries(P.frames)) { this.day[n] = cut(f, 0); const g = P.glow[n]; if (g) this.lit.set(this.day[n]!.t, cut(g, P.pages)); const o = this.s.spr[n]; if (o) this.old[n] = o }
    this.set(true)
  }
  /** 切換精緻版和原版，方便在同一個畫面比較 */
  set(on: boolean) { this.on = on; for (const [n, a] of Object.entries(this.day)) { const o = on ? a : this.old[n]; if (o) this.s.spr[n] = o; else delete this.s.spr[n] } this.s.redraw() }
  bytes() { return this.src.reduce((a, q) => a + q.width * q.height * 4, 0) }
  tick(dt: number, turning: (id: number) => boolean) {
    this.t += dt; const s = this.s, n = s.night; if (this.on && !s.lowMotion) for (const [id, c] of s.shapes()) for (const q of c.children as Tagged[]) if (q.gear && turning(id)) { const a = this.day[`gr_${Math.floor(this.t / 70 + id) % GEARS}`]!; q.texture = a.t; q.anchor.set(a.ax, a.ay) }
    this.view.visible = this.on && n > 0.01 && !s.far; if (n > 0.01) for (const [, c, g] of s.shapes()) g.alpha = this.view.visible && c.children.some((q) => q instanceof Sprite && this.lit.has(q.texture)) ? 0 : 1 // 有燈光圖的不用原本那團光暈
    s.halos.visible = !this.view.visible // 路燈的光暈改在下面畫，才會被前面的房子擋住
    if (this.view.visible) this.lights(n)
  }
  /** 夜晚：由遠到近再畫一次，一般的東西塗黑擋光，精緻建築用燈光圖；最後整張加到畫面上，前面的房子就會擋住後面的窗光 */
  private lights(n: number) {
    const s = this.s, w = Math.ceil(s.w / 2), h = Math.ceil(s.h / 2), c = s.cam, X = s.w / 2 / c.z + 160, Y = s.h / 2 / c.z + 260; if (!this.rt) { this.rt = RenderTexture.create({ width: w, height: h, resolution: s.app.renderer.resolution }); this.view.texture = this.rt; this.view.scale.set(2) } else if (this.rt.width !== w || this.rt.height !== h) this.rt.resize(w, h)
    let i = 0; const put = (o: Sprite, x: number, y: number, kx: number, ky: number, id: number) => {
      if (!o.visible || o.texture === Texture.EMPTY) return; const a = this.lit.get(o.texture), q = this.pool[i] ?? (this.pool[i] = this.stage.addChild(new Sprite())); i++; q.visible = true; q.texture = a?.t ?? o.texture; if (a) q.anchor.set(a.ax, a.ay); else q.anchor.copyFrom(o.anchor); q.scale.set((a ? a.k : o.scale.x) * kx, (a ? a.k : o.scale.y) * ky); q.position.set(x, y); q.alpha = o.alpha; q.blendMode = 'normal'
      // 每一戶點燈的時間不一樣，燈火會微微閃動
      const f = a ? Math.max(0, Math.min(1, n * 2.2 - ((id * 37) % 100) / 85)) * (s.lowMotion ? 1 : 0.94 + 0.06 * Math.sin(this.t / 170 + id * 2.1) * Math.sin(this.t / 53 + id)) : 0, v = Math.round(255 * f); q.tint = (v << 16) | (v << 8) | v
    }
    // 一圈光暈：畫在比它近的東西前面，所以會被擋住
    const halo = (x: number, y: number, kx: number, ky: number, a: number) => { const q = this.pool[i] ?? (this.pool[i] = this.stage.addChild(new Sprite())); i++; q.visible = true; q.texture = s.halo; q.anchor.set(0.5); q.scale.set(kx, ky); q.position.set(x, y); q.alpha = a * n; q.tint = 0xffd9a0; q.blendMode = 'add' }, lamp = s.spr.lamp?.t
    const own = new Map(Array.from(s.shapes(), ([id, k]) => [k, id])); for (const o of s.things()) { if (!o.visible || Math.abs(o.x - c.x) > X || o.y - c.y > Y || c.y - o.y > Y) continue; if (o instanceof Sprite) { put(o, o.x, o.y, 1, 1, 0); if (o.texture === lamp) { halo(o.x, o.y - 45, 1.3, 1.3, 0.75); halo(o.x, o.y, 3.6, 1.8, 0.4) } continue } const id = own.get(o as Container); if (id !== undefined && (o as Container).children.some((q) => q instanceof Sprite && this.lit.has(q.texture))) halo(o.x, o.y + 6, 5.6, 2.9, 0.42); for (const q of (o as Container).children) if (q instanceof Sprite) put(q, o.x + q.x * o.scale.x, o.y + q.y * o.scale.y, o.scale.x, o.scale.y, id ?? 0) }
    for (let k = i; k < this.pool.length; k++) this.pool[k]!.visible = false; this.drawn = i; this.stage.scale.set(c.z / 2); this.stage.position.set((s.w / 2 - c.x * c.z) / 2, (s.h / 2 - c.y * c.z) / 2); s.app.renderer.render({ container: this.stage, target: this.rt, clear: true, clearColor: [0, 0, 0, 0] })
  }
}
/** 示範小鎮：四種樣本各擺幾棟，留出間隔才不會融合 */
export function demo(s: Scene) {
  const m = s.sim; m.order = 5; m.tier = 5; const R = () => { m.stock.ingot = m.stock.tube = 900 }, at = (x: number, y: number) => (y + 252) * 640 + x + 56
  for (const y of [7, 13]) m.addRoad(Array.from({ length: 14 }, (_, x) => at(x + 1, y))); for (const x of [4, 10]) m.addRoad(Array.from({ length: 12 }, (_, y) => at(x, y + 2))); m.addRoad(Array.from({ length: 6 }, (_, x) => at(x + 14, 13)))
  const put = (k: 'house' | 'gear' | 'smelt', x: number, y: number, f: number, v = 0) => { R(); m.place(k, x, y); const b = [...m.blds.values()].at(-1)!; if (b.x !== x || b.y !== y) return; b.v = v; for (let i = 1; i < f; i++) { R(); m.addFloor(b.id) } }
  put('smelt', 5, 8, 2); put('gear', 8, 5, 2); put('house', 11, 5, 2, 0); put('house', 5, 5, 2, 1); put('house', 2, 5, 1, 0); put('gear', 2, 9, 1); put('house', 11, 9, 2, 1); put('house', 13, 11, 3, 0); put('smelt', 11, 14, 1); put('house', 7, 14, 3, 1); put('gear', 5, 14, 2); put('house', 2, 14, 2, 0)
  R(); m.touch()
}
