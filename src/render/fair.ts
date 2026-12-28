import { Container, Graphics, Sprite, type Texture } from 'pixi.js'
import type { Sim } from '../sim/sim'
import { xOf, yOf } from '../sim/map'
/** 委託板在鎮上看得到的東西：獎勵的廣場裝飾、行商的攤子、夜市、遊行的氣球、塌掉的街道。只看 board 的狀態，不改規則 */
export interface Stage { mk: (n: string, x: number, y: number) => Sprite; px: (x: number, y: number, z?: number) => [number, number]; objs: Container; ground: Container; glow: Container; warm: Texture }
type Put = [string, number, number, number?]
/** 裝飾依序出現在廣場 */
const DECO: Put[] = [['prop_4', 16.1, 17.2], ['zd_tou', 20, 21.3], ['fl_hydrangea0', 18.1, 17.1], ['zd_com', 23.7, 17.3], ['fl_hydrangea1', 22.1, 20.9], ['zd_res', 24.2, 19.2], ['prop_3', 17.7, 20.6], ['zd_tec', 23.8, 21]]
/** 行商站的地方 */
export const TRADER = [18.2, 18.7] as const
const STALLS: Put[] = [['stall_2', 18.5, 16.5], ['stall_0', 21.5, 16.5], ['stall_1', 18.7, 21.2], ['stall_2', 21.4, 21.2], ['stall_1', 24.1, 18.2]]
const BALLOONS: Put[] = [['balloon_0', 17, 17, 0.42], ['balloon_1', 23, 17, 0.42], ['balloon_2', 22.8, 21, 0.42]]
export class Fair {
  private key = ''; private L: Container[] = []; private pit = new Graphics(); private man: Sprite | null = null
  constructor(private s: Stage) { s.ground.addChild(this.pit) }
  /** 換城市或讀檔後重畫 */
  clear() { this.key = ''; this.wipe() }
  private wipe() { for (const c of this.L) c.destroy(); this.L = []; this.man = null; this.pit.clear() }
  update(sim: Sim) {
    const b = sim.board, e = b.event, on = e && e.soon <= 0 ? e.t : '', key = sim.geo.home ? `${b.gifts.deco},${on},${e?.t === 'break' ? `${e.cell}${e.soon > 0}` : ''}` : '-'; if (key === this.key) return; this.key = key; this.wipe(); if (key === '-') return
    const put = ([n, x, y, k]: Put) => { const q = this.s.mk(n, x, y); if (k) q.scale.set(q.scale.x * k); this.s.objs.addChild(q); this.L.push(q); return q }, light = (x: number, y: number) => { const g = new Sprite(this.s.warm), [u, v] = this.s.px(x, y, 0.7); g.anchor.set(0.5); g.position.set(u, v); g.scale.set(3, 2); this.s.glow.addChild(g); this.L.push(g) }
    for (const q of DECO.slice(0, b.gifts.deco)) put(q); if (on === 'trader') { put(['stall_1', TRADER[0] - 0.7, TRADER[1] + 0.2]); put(['prop_1', TRADER[0] - 0.2, TRADER[1] + 0.9]); this.man = put(['s_shang8', ...TRADER]) } if (on === 'night') for (const q of STALLS) { put(q); light(q[1], q[2]) } if (on === 'fest') for (const q of BALLOONS) put(q)
    if (e?.t === 'break') this.hole(xOf(e.cell), yOf(e.cell), e.soon <= 0)
  }
  private hole(x: number, y: number, open: boolean) {
    const P = (L: number[]) => { const o: number[] = []; for (let k = 0; k < L.length; k += 2) o.push(...this.s.px(x + L[k]!, y + L[k + 1]!)); return o }, g = this.pit
    if (!open) { for (const L of [[0.1, 0.3, 0.4, 0.45, 0.55, 0.3, 0.9, 0.4], [0.4, 0.45, 0.35, 0.75, 0.5, 0.95], [0.55, 0.3, 0.6, 0.05], [0.62, 0.36, 0.75, 0.7, 0.92, 0.8]]) g.poly(P(L), false).stroke({ width: 2.4, color: 0x4a3b2a, cap: 'round', join: 'round' }); return }
    g.poly(P([0.03, 0.12, 0.35, 0, 0.8, 0.05, 1, 0.4, 0.95, 0.85, 0.6, 1, 0.2, 0.96, 0, 0.6])).fill(0x7a6244); g.poly(P([0.12, 0.2, 0.4, 0.1, 0.76, 0.14, 0.9, 0.42, 0.86, 0.78, 0.58, 0.9, 0.25, 0.86, 0.1, 0.58])).fill(0x3a2c20)
    // 兩道紅白路障，前後各一
    for (const [v, z] of [[0.98, 0], [0.02, 1]] as const) { const f = new Graphics(), A = this.s.px(x + 0.08, y + v), B = this.s.px(x + 0.92, y + v), at = (k: number, h: number) => [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k - h] as const; for (const k of [0.1, 0.9]) f.moveTo(...at(k, 0)).lineTo(...at(k, 21)).stroke({ width: 3, color: 0x5b4632, cap: 'round' }); for (let k = 0; k < 5; k++) f.poly([...at(k / 5, 11), ...at((k + 1) / 5, 11), ...at((k + 1) / 5, 20), ...at(k / 5, 20)]).fill(k % 2 ? 0xfff9ea : 0xc6492f); f.zIndex = x + 0.5 - (y + v) + (z ? 0.1 : -0.1); this.s.objs.addChild(f); this.L.push(f) }
  }
  /** 行商偶爾揮手 */
  wave(up: Sprite['texture'], down: Sprite['texture'], t: number) { const m = this.man; if (!m) return; const a = (t / 1000) % 6 < 1.4 ? up : down; if (m.texture !== a) m.texture = a }
  /** 點到行商了沒 */
  hit(px: number, py: number, z: number, pad: number) { const m = this.man; if (!m) return false; const q = m.getGlobalPosition(); return Math.abs(px - q.x) < 24 * z + pad && py > q.y - 50 * z - pad && py < q.y + 8 * z + pad }
}
