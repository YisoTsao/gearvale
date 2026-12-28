import { Container, Graphics, ImageSource, Matrix, Rectangle, Sprite, Text, Texture } from 'pixi.js'
import data from '../data/marks.json'
import { t as tr } from '../i18n'
import { MARKS, MARK_IDS, type MarkId } from '../sim/marks'
import type { Sim } from '../sim/sim'
import { load } from './assets'
/** 地標：待修和修好各一張小圖，直接蓋在底圖上。風車的葉片、燈塔的光是即時畫的。圖由 tools/art/marks.py 產生 */
const D = data as unknown as { k: number; f: Record<string, [number, number, number, number, number, number]> }
/** 世界像素：牌子的位置，和看它的時候鏡頭要對準哪一格 */
export const PLACE: Record<MarkId, { sign: [number, number]; at: [number, number] }> = { mill: { sign: [432, 385], at: [20.5, -7] }, view: { sign: [1158, -1169], at: [-14.2, 50.4] }, light: { sign: [2102, 470], at: [51, 15] }, mine: { sign: [-541, -1222], at: [-41.9, 26.2] } }
const ART: Record<MarkId, string[]> = { mill: ['mill', 'mill2'], view: ['view'], light: ['light'], mine: ['mine'] }
/** 風車葉片的軸心、燈塔的燈、夜裡的小燈：[x, y, 大小] */
const HUB = [[396.2, 417.8], [2978.6, 377.8]] as const, LAMP = [2102.4, 499.7] as const
const LIGHTS: Record<MarkId, [number, number, number][]> = { mill: [[402, 430, 1.4], [2985, 390, 1.4]], view: [[1158, -1084, 4]], light: [[LAMP[0], LAMP[1], 4.5]], mine: [[-531, -1103, 2], [-429, -1052, 2], [-555, -1128, 2], [-495, -1158, 2]] }
export class Marks {
  readonly art = new Container(); readonly glow = new Container(); readonly signs = new Container(); private src: ImageSource | null = null; private key = ''; private rotors: Container[] = []; private beam: Container | null = null; private pill = new Map<MarkId, Container>()
  /** 光束：從燈往外越來越寬、越來越淡 */
  private ray = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d')!, d = g.createImageData(256, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) { const w = 3 + x * 0.22, k = Math.max(0, 1 - Math.abs(y - 63.5) / w), a = k * k * (3 - 2 * k) * (1 - x / 256) ** 1.3; d.data.set([255, 226, 160, a * 170], (y * 256 + x) * 4) } g.putImageData(d, 0, 0); return Texture.from(c) })()
  constructor(private warm: Texture) { void load('m.webp').then((s) => { this.src = s; this.key = '' }).catch(() => {}) }
  private cut(n: string) { const [x, y, w, h] = D.f[n]!; return new Texture({ source: this.src!, frame: new Rectangle(x, y, w, h) }) }
  clear() { this.key = '?' }
  update(sim: Sim) {
    const b = sim.board, home = sim.geo.home; this.art.visible = this.glow.visible = this.signs.visible = home; if (!home || !this.src) return
    const key = MARK_IDS.map((m) => (b.fixed(m) ? 'x' : b.due(m) ? `${b.gave(m)}` : '-')).join(); if (key === this.key) return; this.key = key
    for (const c of [this.art, this.glow, this.signs]) for (const q of c.removeChildren()) q.destroy({ children: true }); this.rotors = []; this.beam = null; this.pill.clear()
    for (const m of MARK_IDS) {
      const on = b.fixed(m); for (const n of ART[m]) { const s = new Sprite(this.cut(`${n}${on ? 1 : 0}`)), f = D.f[`${n}${on ? 1 : 0}`]!; s.position.set(f[4], f[5]); s.scale.set(1 / D.k); this.art.addChild(s) }
      if (on) {
        // 葉片貼在朝左前方的牆面上：x 往右下、z 往上
        if (m === 'mill') for (const [x, y] of HUB) { const p = new Container(), r = new Sprite(this.cut('rotor')), k = (3.2 * 1.3) / r.texture.width; p.setFromMatrix(new Matrix(32 * k, 16 * k, 0, 39.2 * k, x, y)); r.anchor.set(0.5); p.addChild(r); this.art.addChild(p); this.rotors.push(r) }
        if (m === 'light') { const g = (this.beam = new Container()); g.position.set(...LAMP); g.scale.y = 0.5; for (const o of [0, Math.PI]) { const q = new Sprite(this.ray); q.anchor.set(0, 0.5); q.rotation = o; q.scale.set(2.6, 2.2); g.addChild(q) } this.glow.addChild(g) }
        for (const [x, y, k] of LIGHTS[m]) { const g = new Sprite(this.warm); g.anchor.set(0.5); g.position.set(x, y); g.scale.set(k, k * 0.75); this.glow.addChild(g) }
      } else if (b.due(m)) {
        const n = b.gave(m), x = new Text({ text: `${tr(`mk.${m}`)} ${n ? `${n}/${MARKS[m].n}` : tr('an.todo')}`, style: { fontFamily: 'PF, sans-serif', fontWeight: '800', fontSize: 14, fill: 0xffffff } }), w = x.width + 24, p = new Graphics(); p.moveTo(-7, -9).lineTo(0, 0).lineTo(7, -9).fill(0x9a5d08).roundRect(-w / 2, -37, w, 29, 10).fill(0x9a5d08).stroke({ width: 2, color: 0xfff9ea }); x.anchor.set(0.5); x.position.set(0, -22.5); const c = new Container(); c.addChild(p, x); this.signs.addChild(c); this.pill.set(m, c)
      }
    }
  }
  /** 每一幀：葉片轉、光束掃過海面、牌子跟著鏡頭 */
  tick(t: number, still: boolean, X: number, Y: number, z: number, bs: number) {
    for (const [i, r] of this.rotors.entries()) r.rotation = still ? 0.4 : t / 1591.5 + i
    if (this.beam) for (const [i, q] of this.beam.children.entries()) q.rotation = (still ? 2.4 : t / 2600) + i * Math.PI
    for (const [m, c] of this.pill) { const [x, y] = PLACE[m].sign; c.position.set(X + x * z, Y + y * z); c.scale.set(bs) }
  }
  /** 點到哪個地標：牌子或圖都算。u、v 是世界像素 */
  hit(px: number, py: number, u: number, v: number, pad: number): MarkId | null {
    if (!this.art.visible || !this.src) return null; for (const [m, c] of this.pill) { const r = c.getBounds(); if (px >= r.x - pad && px <= r.x + r.width + pad && py >= r.y - pad && py <= r.y + r.height + pad) return m }
    for (const m of MARK_IDS) for (const n of ART[m]) { const f = D.f[`${n}1`]!, w = f[2] / D.k, h = f[3] / D.k; if (u > f[4] + w * 0.25 && u < f[4] + w * 0.75 && v > f[5] + h * 0.08 && v < f[5] + h * 0.75) return m } return null
  }
}
