import 'pixi.js/unsafe-eval'
import { Application, type BufferImageSource, Container, Graphics, type ImageSource, Rectangle, Sprite, Text, Texture } from 'pixi.js'
import { t as tr } from '../i18n'
import { DEFS, USES, DX, DY, type Craft, type Item, type Kind } from '../sim/data'
import { BRIDGE, CH, FOUNT, MT, N, PLAZA, TREES, WX, WY, ck, ckAt, ckx, cky, cxOf, idx, inMt, xOf, yOf, type Tree } from '../sim/map'
import { POWERED } from '../sim/orders'
import { boundsOf, HILL as HILL_AT, tierOf } from '../sim/hall'
import { noise, type Bio } from '../sim/geo'
import { policyOf, type Zone } from '../sim/zone'
import { Land, farChunk, veil } from './land'
import { Water, noiseTex } from './water'
import { dock, type Bld, type Carrier, type Ev, type FloorKind, type Sim } from '../sim/sim'
import type { Ship, World } from '../sim/world'
import type { Cluster, Lot } from '../sim/cluster'
import { alone, merged, type Model } from './house'
import { Perf } from './perf'
import { Fine } from './fine'
import { Show, edges, floor, type Part } from './show'
import { yards } from './yard'
import type { Who } from '../sim/cast'
import { Fair, TRADER } from './fair'
import { Marks, PLACE } from './marks'
import type { MarkId } from '../sim/marks'
import { A, bubbleTex, cloudTex, img, load, loadAll, softTex, starTex, type Spr } from './assets'

export const HX = 32, HY = 16, HZ = 39.2, FH = 0.92
export const MAXZ = 2
/** 縮到這麼小就改畫遠景色塊 */
export const FARZ = 0.34
/** 礦山高地的高度；整張底圖的大小與左上角（世界座標） */
export const HILL = 3
const elev = (x: number) => (x < -8.6 ? HILL : 0)
const GW = 5120, GH = 2880, GX = -1920, GY = -1800
/** 纜繩高度：站內、小鎮側支柱、礦山側支柱（都從 z=0 算起） */
const CZ = 2.35, PYA = 5.2, PYB = HILL + 3, PXA = -0.45, PXB = -8.95
/** 走一格腳步的毫秒數（每秒一格的速度時） */
const STEP = 58
/** 綠地以外的地貌長什麼樹；後三個是密林用的 */
const WOOD: Partial<Record<Bio, string[]>> = { autumn: ['t_fall1', 't_fall2', 't_fall3', 't_fall1', 't_pine', 't_fall3'], snow: ['t_snowpine', 't_pine', 't_snowpine', 't_snowpine', 't_snowpine', 't_pine'], desert: ['cactus', 'cactus', 'cactus', 'cactus', 'cactus', 'cactus'] }
/** 各種屋頂的煙囪口：離屋子中心的位移和離屋簷的高度 */
const CHIM: Record<string, [number, number, number][]> = { smelt: [[-0.8, 0.68, 2.1], [0.05, 0.68, 1.65]], gear: [[-0.57, 0.22, 1.35]], tire: [[-0.57, 0.22, 1.35]], bike: [[-0.87, 0.22, 1.66]] }
/** 預覽用的建築：還沒蓋下去，或正要搬過去 */
export type Shade = Lot
export type Ghost = { k: 'set'; set: Shade[]; ok: boolean; join: { c: Cluster; lots: Lot[] } | null } | { k: 'road'; path: number[]; ok: boolean } | { k: 'rect'; x0: number; y0: number; x1: number; y1: number } | null
const topOf = (k: Kind, f: number) => (k === 'station' ? 3.9 : DEFS[k].top ? DEFS[k].top! + (DEFS[k].rise ?? 0) * (f - 1) : k === 'mine' || k === 'copper' ? 2.6 + 0.75 * (f - 1) : k === 'rubber' ? 1.1 + 1.22 * (f - 1) : k === 'hall' ? [3.2, 4.6, 5, 6.5, 6.8][f - 1]! : 0.1 + f * FH + (k === 'smelt' ? 0.9 : 0.65))
const MEADOW: Record<Bio, string[]> = { green: ['daisy', 'poppy', 'tulip', 'lavender', 'cosmos', 'bluebell', 'buttercup', 'mix', 'hydrangea', 'clover', 'fern'], autumn: ['mushroom', 'cosmos', 'fern', 'buttercup', 'mix'], desert: ['buttercup', 'poppy'], snow: ['bluebell', 'daisy'] }
interface BV { c: Container; sh: Sprite | null; key: string; pop: number; bub: Container | null; bk: string; puff: number; glow: Sprite; bad: number; show: Show | null; /** 造型：變了才彈一下，只換門窗不彈 */ form: string; floors: number; /** 屬於哪一種融合造型 */ team: string; /** 沒變就不用重算造型 */ sig: string; g: Cluster | undefined; smoke: Model['smoke'] }
interface Tile { x: number; y: number; w: number; h: number; s: Sprite | null; src: ImageSource | null; on: boolean; /** 還沒載到清楚的圖塊前先墊著的那一塊 */ low: Sprite }
interface LV { key: string; g: Graphics; cabs: Map<number, { c: Container; it: Sprite; sh: Sprite; man: Sprite }>; roofs: Sprite[]; py: Sprite[]; pts: [number, number, number][]; pre: number[]; len: number }
interface CV { seen: number; c: Container; body: Sprite; it: Sprite; x: number; y: number; t: number }
/** 可以搭話的人：站在廣場的角色、送貨員、路人 */
export interface Person { who: Who | null; id: number; s: Container; /** 說話時停下腳步 */ w?: Walk }
interface Walk { s: Sprite; a: number; b: number; p: number; d: number; v: number; ride: boolean; o: number; stop: number; k: number }

/** 沙盒花圃一格裡三叢花的位置 */
const BED = [[0.28, 0.66], [0.72, 0.6], [0.5, 0.26]] as const
export class Scene {
  app = new Application(); spr!: Record<string, Spr>; sim!: Sim
  cam = { x: 1280, y: 0, z: 1 }; private t = 0; private moved = true; private topo = -1; private stage = -1; lowMotion = false; /** 快速建造：不播施工演出 */ quick = false; private calm = false; private star!: Texture; night = 0; /** 畫面的時刻（毫秒），跟著模擬的時鐘走 */ dayT = 0; private clockAt = 0; private fair!: Fair
  private world = new Container(); private ground = new Container(); private roadG = new Graphics(); private gridG = new Graphics(); private shL = new Container(); private objs = new Container({ sortableChildren: true }); private fx = new Container(); private over = new Graphics(); private linkL = new Container(); private ghostL = new Container(); private bubL = new Container(); private clouds = new Container()
  private dark = new Graphics(); private glowW = new Container(); private lampGlow = new Container(); private lampGlow2 = new Container(); private bldGlow = new Container()
  private bv = new Map<number, BV>(); private cv = new Map<number, CV>(); private walks: Walk[] = []; private trees: { s: Sprite; i: number }[] = []; private lamps = new Container(); private deco: Sprite[] = []; private spin!: Sprite; private puffs: { s: Sprite; life: number; vx: number; vy: number; k: number; r: number }[] = []; private hops: { s: Sprite; a: [number, number]; b: [number, number]; t: number }[] = []
  private links = new Map<string, number>(); private soft!: Texture; private warm!: Texture; private bubT: Texture[] = []; private sel = 0; private linkAt = 0; private bubAt = 0; private flags = new Graphics()
  private tiles: Tile[] = []; private lv = new Map<number, LV>(); private airS = new Container(); private airC = new Container(); private airR = new Container(); private mist = new Container(); private balloons: Sprite[] = []
  private pets: Walk[] = []; private jets: Sprite[] = []; private birds: { s: Sprite[]; x: number; y: number; vx: number; vy: number; wait: number }[] = []; private wing!: Texture; private hintL = new Container(); private hintG = new Graphics(); /** 夜裡再疊一層發亮的格子，不會被夜色壓暗 */ private hintN = new Graphics(); private ghostN = new Graphics()
  /** 區塊：near 是要畫細節的，far 是縮很小時只畫色塊的；離開畫面就卸下圖片，經濟資料一直留在模擬裡 */
  private land: Land | null = null; private near = new Set<number>(); private spans: { k: number; cx: number; cy: number; u0: number; u1: number; v0: number; v1: number }[] = []; private woods = new Map<number, { s: Sprite; i: number }[]>(); private wroad = new Map<number, { g: Graphics; h: number }>(); private wroadL = new Container(); private farL = new Container(); private farV = new Map<number, { g: Graphics; h: string }>(); private veilL = new Container(); private veilAt = ''; private dirty = false; far = false; private known = new Set<number>(); private rough = 0; private tuft!: ImageSource; private noise!: BufferImageSource; private water!: Water
  get geo() { return this.sim.geo } get open() { return this.sim.wide } /** 這棟有多高；鎮公所看等級的外觀 */ private tall(b: Bld) { return topOf(b.kind, b.kind === 'hall' ? this.hallLook : b.floors.length) } private get hallLook() { return tierOf(this.sim.tier).look }
  /** 世界工程蓋到第幾期 */ wonder = 0; /** 所有城市和運送單：畫港站的車船用 */ trade: World | null = null
  /** 除錯用：載入了幾個區塊、幾張遠景 */
  loaded() { return { near: this.near.size, far: this.farV.size, woods: this.woods.size } }
  perf = new Perf(this); private hid: number[] = []
  onFrame: (dt: number) => void = () => {}; onView: () => void = () => {}

  async init(el: HTMLElement, sim: Sim, prog: (p: number) => void) {
    this.sim = sim; await this.app.init({ resizeTo: el, background: 0x7db354, antialias: true, autoDensity: true, resolution: Math.min(2, window.devicePixelRatio || 1), preference: 'webgl', powerPreference: 'high-performance' })
    el.appendChild(this.app.canvas); this.app.stage.eventMode = 'none'; const L = await loadAll(prog); this.spr = L.spr; this.fine = new Fine(this)
    this.ground.position.set(GX, GY); const k = GW / A.gw, q = L.g.width / A.gw
    for (let y = 0; y < A.gh; y += A.gc) for (let x = 0; x < A.gw; x += A.gc) { const low = new Sprite(new Texture({ source: L.g, frame: new Rectangle(x * q, y * q, Math.min(A.gc, A.gw - x) * q, Math.min(A.gc, A.gh - y) * q) })); low.position.set(x * k, y * k); low.scale.set(k / q); this.ground.addChild(low); this.tiles.push({ x: Math.max(0, x - 1) * k, y: Math.max(0, y - 1) * k, w: A.gc * k, h: A.gc * k, s: null, src: null, on: false, low }) }
    this.soft = softTex('255,255,255'); this.noise = noiseTex(); const [tf, fd, mk, sd] = await Promise.all([load('tufts.webp'), img('water.webp'), load('fall.webp', false), load('sand.webp', false), this.fine.load()]); this.tuft = tf; this.water = new Water(this.noise, fd, mk, sd, this.soft); this.warm = softTex('255,196,96'); this.star = starTex(); this.bubT = [bubbleTex(0), bubbleTex(1), bubbleTex(2)]
    this.world.addChild(this.water.river, this.ground, this.water.top, this.roadG, this.wroadL, this.farL, this.hintL, this.townL, this.gridG, this.shL, this.airS, this.objs, this.flags, this.airC, this.airR, this.signL, this.veilL, this.zoneL, this.lotG, this.fx, this.mist, this.clouds, this.over, this.linkL, this.ghostL, this.bubL); this.glowW.addChild(this.lampGlow, this.lampGlow2, this.bldGlow, this.hintN, this.ghostN); this.dark.blendMode = 'normal'; this.glowW.blendMode = 'normal'; this.world.removeChild(this.bubL); this.app.stage.addChild(this.world, this.fine.view, this.dark, this.glowW, this.bubL)
    this.raise(); for (const t of TREES) { const q = this.plant(t); if (q) this.trees.push(q) } const taken = new Set(this.trees.map((t) => t.i)); for (const [x0, y0, x1, y1] of [[0, 0, N - 1, N - 1], [MT.x0, MT.y0, MT.x1, MT.y1]] as const) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const q = taken.has(idx(x, y)) ? null : this.bloom(x, y); if (q) this.trees.push(q) }
    const F = FOUNT.x + 1, G = FOUNT.y + 1; this.objs.addChild(this.mk('fount', F, G)); this.spin = this.mk('spin_0', F, G); this.spin.zIndex += 0.1; this.objs.addChild(this.spin)
    for (const [x, y, s] of [[16.6, 21.55, 1], [23.4, 21.55, 1], [16.6, 16.45, 1], [23.4, 16.45, 1]] as const) { const b = this.mk('bench', x, y); b.scale.x *= s; this.objs.addChild(b) }
    this.lamps = new Container(); const ct = cloudTex(); for (let q = 0; q < 6; q++) { const s = new Sprite(ct); s.anchor.set(0.5); s.scale.set(3 + (q % 3)); s.alpha = 0.26; s.position.set(-1700 + q * 800, -1500 + ((q * 733) % 2300)); this.clouds.addChild(s) }
    for (let q = 0; q < 46; q++) { const s = new Sprite(this.soft), a = q % 8, b = Math.floor(q / 8), [u, v] = this.px(MT.x0 - 3 + a * 4.2 + (b % 2) * 2, MT.y0 - 2 + b * 5.6, 0.6); s.anchor.set(0.5); s.position.set(u, v); s.scale.set(9 + (q % 3), 5.4 + (q % 2)); s.tint = 0xf2f7f8; s.alpha = 0.72; this.mist.addChild(s) }
    for (let q = 0; q < 3; q++) { const s = this.mk(`balloon_${q}`, 0, 0); s.visible = false; this.mist.addChild(s); this.balloons.push(s) }
    this.hintL.addChild(this.hintG); this.lively(); const pit = new Container(); this.world.addChildAt(pit, this.world.getChildIndex(this.roadG) + 1); this.fair = new Fair({ mk: (n, x, y) => this.mk(n, x, y), px: (x, y, z) => this.px(x, y, z), objs: this.objs, ground: pit, glow: this.lampGlow2, warm: this.warm }); this.clockAt = this.sim.board.clock; this.dayT = this.clockAt * 50; this.marks = new Marks(this.warm); this.world.addChildAt(this.marks.art, this.world.getChildIndex(this.roadG)); this.glowW.addChild(this.marks.glow); this.bubL.addChildAt(this.marks.signs, 0)
    this.app.ticker.add((tk) => this.frame(Math.min(100, tk.deltaMS))); this.app.renderer.on('resize', () => { this.pan(0, 0) })
  }
  reset(sim: Sim) { this.sim = sim; this.fair.clear(); this.marks.clear(); this.clockAt = sim.board.clock; this.dayT = this.clockAt * 50; this.lead = -1; this.calm = true; this.cellAt = this.roadAt = this.townAt = ''; this.strip(); this.raise(); this.moved = true; for (const b of this.bv.values()) this.kill(b); this.bv.clear(); for (const c of this.cv.values()) c.c.destroy({ children: true }); this.cv.clear(); for (const L of this.fleet.values()) for (const s of L) s.destroy(); this.fleet.clear(); for (const l of this.lv.values()) this.unline(l); this.lv.clear(); for (const q of this.mist.children) q.alpha = 0.72;  this.links.clear(); this.topo = this.stage = -1; this.sel = 0; for (const w of [...this.walks, ...this.pets]) w.s.destroy(); this.walks = []; this.pets = [] }
  /** 一棵樹或一塊石頭 */
  private plant(t: Tree): { s: Sprite; i: number } | null { const n = t.k === 'o' ? `rock_${t.v % 3}` : t.k === 'f' ? `sap_${t.v % 3}` : t.k === 'c' ? `crock_${t.v % 3}` : t.k === 'p' ? `${WOOD[this.geo.bio]?.[(t.v % 3) + 3] ?? ['t_pine', 't_pine', 't_leaf2'][t.v % 3]}_${t.v % 3}` : `${WOOD[this.geo.bio]?.[t.v % 6] ?? ['t_leaf1', 't_leaf3', 't_pink', 't_leaf2', 't_leaf1', 't_pine'][t.v % 6]}_${t.v % 3}`; if (!this.spr[n]) return null; const s = this.mk(n, t.x + 0.5 + t.dx, t.y + 0.5 + t.dy); this.objs.addChild(s); return { s, i: idx(t.x, t.y) } }
  /** 花叢：成片長在一起，每一片以一兩種花為主；位置由座標決定，蓋東西時自動讓開 */
  private bloom(x: number, y: number): { s: Sprite; i: number } | null {
    const G = this.geo, i = idx(x, y); if (G.fix[i] || G.soil[i] || !G.inside(x, y)) return null; const h = (k: number) => { const v = Math.sin(x * 91.7 + y * 47.3 + k * 13.1) * 43758.5453; return v - Math.floor(v) }, m = noise(x * 0.17, y * 0.17, 77), dry = G.bio === 'desert' ? 0.12 : G.bio === 'snow' ? 0.1 : 1; if (h(1) > (0.05 + Math.max(0, m - 0.52) * 1.9) * dry) return null
    if (G.wild(x, y)) { const w = G.at(x + 0.5, y + 0.5).water; if (w > -0.6 && G.flow(x + 0.5, y + 0.5, w).d > -1.1) return null } // 浪會沖到的地方不長花
    const L = MEADOW[G.bio], a = Math.floor(noise(x * 0.09 + 40, y * 0.09, 78) * 19.9) % L.length, n = L[h(2) < 0.7 ? a : Math.floor(h(3) * L.length)]!, s = this.mk(`fl_${n}${h(4) < 0.5 ? 0 : 1}`, x + 0.5 + (h(5) - 0.5) * 0.6, y + 0.5 + (h(6) - 0.5) * 0.6); s.scale.set(s.scale.x * (0.85 + h(7) * 0.35)); this.objs.addChild(s); return { s, i }
  }
  /** 換一座城市或讀檔後，重新準備地面和區塊範圍 */
  private raise() {
    if (this.land) { this.world.removeChild(this.land.mesh); this.land.destroy() } const G = this.geo; this.land = new Land(G, this.tuft, this.noise, [GX, GY, GX + GW, GY + GH]); this.world.addChildAt(this.land.mesh, 2); this.ground.visible = this.water.river.visible = this.water.top.visible = G.home; for (const t of this.trees) t.s.visible = G.home; this.spans = []
    const add = (cx: number, cy: number) => { const X = WX + cx * CH, Y = WY + cy * CH; this.spans.push({ k: ck(cx, cy), cx, cy, u0: (X + Y) * HX, u1: (X + Y + 2 * CH) * HX, v0: (X - Y - CH) * HY - 170, v1: (X + CH - Y) * HY + 20 }) }; if (G.home) for (let cy = -1; cy <= 1; cy++) for (let cx = -4; cx < 0; cx++) add(cx, cy); for (let cy = G.y0; cy <= G.y1; cy++) for (let cx = G.x0; cx <= G.x1; cx++) add(cx, cy)
  }
  /** 清掉所有區塊的圖 */
  private strip() { for (const L of this.woods.values()) for (const q of L) q.s.destroy(); this.woods.clear(); for (const q of this.wroad.values()) q.g.destroy(); this.wroad.clear(); for (const q of this.farV.values()) q.g.destroy(); this.farV.clear(); this.veilL.removeChildren().forEach((q) => q.destroy({ children: true })); this.veilAt = ''; this.near.clear(); this.known.clear(); this.rough = 0 }
  private kill(b: BV) { b.show?.end(); b.c.destroy({ children: true }); b.sh?.destroy(); b.bub?.destroy({ children: true }); b.glow.destroy() }
  private mk(n: string, x: number, y: number, z = 0) { const a = this.spr[n]!, s = new Sprite(a.t); s.anchor.set(a.ax, a.ay); s.scale.set(a.k); const [u, v] = this.px(x, y, z); s.position.set(u, v); s.zIndex = x - y; return s }
  get w() { return this.app.screen.width } get h() { return this.app.screen.height }
  /** 地面座標轉畫面座標；礦山側自動墊高 */
  px(x: number, y: number, z = 0): [number, number] { return this.raw(x, y, z + (this.sim.geo.home ? elev(x) : 0)) }
  private raw(x: number, y: number, z: number): [number, number] { return [(x + y) * HX, (x - y) * HY - z * HZ] }
  toScreen(x: number, y: number, z = 0) { const [a, b] = this.px(x, y, z); return { x: (a - this.cam.x) * this.cam.z + this.w / 2, y: (b - this.cam.y) * this.cam.z + this.h / 2 } }
  private un(px: number, py: number, z: number): [number, number] { const a = ((px - this.w / 2) / this.cam.z + this.cam.x) / HX, b = ((py - this.h / 2) / this.cam.z + this.cam.y + z * HZ) / HY; return [(a + b) / 2, (a - b) / 2] }
  tileAt(px: number, py: number): [number, number] { const [u, v] = this.un(px, py, HILL); if (this.geo.home && u < -8 && v > MT.y0 - 3 && v < MT.y1 + 4) return [Math.floor(u), Math.floor(v)]; const [x, y] = this.un(px, py, 0); return [Math.floor(x), Math.floor(y)] }
  pick(px: number, py: number): number { for (let z = 6.9; z >= 0; z -= 0.12) for (const h of [HILL, 0]) { const [x, y] = this.un(px, py, z + h), a = Math.floor(x), b = Math.floor(y); if (!this.geo.inside(a, b) || (this.geo.home && inMt(a, b)) !== h > 0) continue; const q = this.sim.blds.get(this.sim.occ[idx(a, b)]!); if (q && z <= this.tall(q)) return q.id } return 0 }

  // ---------- 鏡頭 ----------
  /** 鏡頭能去的範圍：前期只在手繪底圖裡；過橋之後包含開墾過的地和外圍一圈 */
  private range(): [number, number, number, number] {
    const G = this.geo; let R: [number, number, number, number] = G.home ? [GX, GY, GX + GW, GY + GH] : [9e9, 9e9, -9e9, -9e9]; if (G.home && !this.open) return R
    for (const q of this.spans) { const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => this.sim.open.has(ck(q.cx + a!, q.cy + b!))); if (near) R = [Math.min(R[0], q.u0 - 200), Math.min(R[1], q.v0 - 200), Math.max(R[2], q.u1 + 200), Math.max(R[3], q.v1 + 200)] } return R
  }
  get minZ() { const [a, b, c, d] = this.range(); return this.geo.home && !this.open ? Math.max(0.42, this.w / GW, this.h / GH) : Math.max(0.1, Math.min(0.42, Math.min(this.w / (c - a), this.h / (d - b)))) }
  pan(dx: number, dy: number) { const c = this.cam; c.z = Math.max(c.z, this.minZ); c.x -= dx / c.z; c.y -= dy / c.z; const w = this.w / 2 / c.z, h = this.h / 2 / c.z; const [a, b, e, f] = this.range(); c.x = e - a < 2 * w ? (a + e) / 2 : Math.max(a + w, Math.min(e - w, c.x)); c.y = f - b < 2 * h ? (b + f) / 2 : Math.max(b + h, Math.min(f - h, c.y)); this.moved = true }
  zoomAt(px: number, py: number, f: number) { const c = this.cam, z = Math.max(this.minZ, Math.min(MAXZ, c.z * f)), ax = (px - this.w / 2) / c.z + c.x, ay = (py - this.h / 2) / c.z + c.y; c.z = z; c.x = ax - (px - this.w / 2) / z; c.y = ay - (py - this.h / 2) / z; this.pan(0, 0) }
  private fly: { a: [number, number, number]; b: [number, number, number]; t: number } | null = null
  /** 鏡頭帶去看一眼再回來；玩家一動手就停 */
  tour(x: number, y: number) { if (this.lowMotion) return; const [u, v] = this.px(x, y), c = this.cam, back = this.fly?.a ?? [c.x, c.y, c.z]; this.fly = { a: back as [number, number, number], b: [u, v, Math.max(c.z, 0.8)], t: 0 } }
  stay() { this.fly = null }
  private flying(dt: number) { const f = this.fly; if (!f) return; f.t += dt; const e = (q: number) => { const k = Math.max(0, Math.min(1, q)); return k * k * (3 - 2 * k) }, k = e(f.t / 900) - e((f.t - 3600) / 900), c = this.cam; c.x = f.a[0] + (f.b[0] - f.a[0]) * k; c.y = f.a[1] + (f.b[1] - f.a[1]) * k; c.z = f.a[2] + (f.b[2] - f.a[2]) * k; this.pan(0, 0); if (f.t > 4500) this.fly = null }
  private flashes: { g: Graphics; t: number }[] = []
  /** 點到空地或放不下時，格子閃一下 */
  flash(x: number, y: number, n: number, color: number) { const g = new Graphics(); this.poly(g, x, y, x + n, y + n).fill({ color, alpha: 0.35 }).stroke({ width: 3, color }); this.hintL.addChild(g); this.flashes.push({ g, t: 0 }) }
  /** 換語言後重畫地圖上的文字 */
  /** 民宅和工坊的圖 */ fine!: Fine
  /** 直接跳到夜晚或白天，給示範小鎮用 */ dusk() { this.dayT = this.night > 0.3 ? 0 : 184000 }
  get halos() { return this.lampGlow } get halo() { return this.warm }
  /** 每一棟建築的圖 */ *shapes(): Generator<[number, Container, Sprite]> { for (const [id, v] of this.bv) yield [id, v.c, v.glow] }
  /** 所有掛著建築圖的容器，和是不是正在演施工；也包含放下前的預覽 */ *figures(): Generator<[Container, boolean]> { for (const v of this.bv.values()) yield [v.c, !!v.show]; for (const c of this.ghostL.children) yield [c, false] }
  /** 地面上由遠到近的所有東西 */ things() { this.objs.sortChildren(); return this.objs.children }
  /** 外觀要重排，但建築沒變（例如換了政策） */
  touch() { this.dirty = true }
  relabel() { this.signK = '?'; this.marks.clear(); this.zoneTag++; this.townAt = ''; this.fence(); for (const v of this.bv.values()) { v.bk = ''; v.bub?.destroy({ children: true }); v.bub = null } this.bubbles() }
  center(x: number, y: number, z?: number) { this.fly = null; const [a, b] = this.px(x, y); this.cam.x = a; this.cam.y = b; if (z) this.cam.z = z; this.pan(0, 0) }

  // ---------- 地圖與建築 ----------
  private rebuild() {
    const t0 = performance.now(), s = this.sim; this.topo = s.topo; this.stage = s.order * 10 + s.tier; this.dirty = false; this.fence(); this.scan(); this.roads(); const by = s.byChunk(), here: Bld[] = []; for (const k of this.near) { const L = by.get(k); if (L) here.push(...L) } const Y = yards(s, here); for (const L of [this.trees, ...this.woods.values()]) for (const t of L) { const x = xOf(t.i), y = yOf(t.i), o = (a: number, b: number) => this.geo.inside(a, b) && s.occ[idx(a, b)]! > 0; t.s.visible = (L !== this.trees || this.geo.home) && !s.occ[t.i] && !s.road[t.i] && !s.decor.has(t.i) && !o(x - 1, y) && !o(x, y + 1) && !o(x - 1, y + 1) && !Y.has(t.i) }
    for (const [id, v] of this.bv) { const b = s.blds.get(id); if (b && this.near.has(ckAt(b.x, b.y))) continue; if (!b) this.puffAt(v.c.x, v.c.y, 8); this.kill(v); this.bv.delete(id) }
    const was = new Set(this.bv.keys()), first = !this.bv.size || this.calm; let left = first ? 900 : 60
    for (const b of here) {
      const g = s.group(b.id), sig = `${b.x},${b.y},${b.rot},${b.v},${b.floors.join()},${s.roads}${b.kind === 'wonder' ? `,w${this.wonder}` : b.kind === 'hall' ? `,h${this.hallLook}` : ''}`, h = this.bv.get(b.id); if (h && h.sig === sig && h.g === g) continue; const novel = !h && !this.known.has(b.id); if (!h && !novel && left-- <= 0) { this.dirty = true; continue }
      const m = b.kind === 'house' || g ? this.house(b) : null, key = `${b.x},${b.y}:${m ? `${m.tint}${m.parts.map((q) => q.n).join()}` : b.floors.join()}${b.kind === 'wonder' ? this.wonder : b.kind === 'hall' ? this.hallLook : ''}`, form = `${b.x},${b.y},${b.rot},${b.v},${b.floors.length},${g ? `${g.shape}${g.look}${g.rot}` : ''}${b.kind === 'wonder' ? this.wonder : b.kind === 'hall' ? this.hallLook : ''}`; let v = h; if (v?.key === key) { v.sig = sig; v.g = g; continue }
      const fresh = this.t > 500 && !this.calm && (v ? v.form !== form : novel), F = b.floors.length, old = v?.floors ?? 0, still = v?.form.startsWith(`${b.x},${b.y},${b.rot},`), team = `${g ? `${g.shape}${g.look}` : ''}`
      // 新蓋的從地基開始；加高只蓋上面幾層；民宅併進整棟時只換屋頂；其他（搬移、轉向、拆分）輕輕彈一下
      const from = !v ? 0 : still && old < F ? old : still && team && v.team !== team ? (s.recipe(b.id) ? 0 : F) : -1; if (v) this.kill(v)
      const [cx, cy] = [b.x + b.n / 2, b.y + b.n / 2], [sx, sy] = this.px(cx, cy), c = m ? this.stack(m) : this.body(b.kind, b.floors); c.position.set(sx, sy); c.zIndex = cx - cy; this.objs.addChild(c)
      const near = Math.abs(sx - this.cam.x) < this.w / 2 / this.cam.z + 120 && Math.abs(sy - this.cam.y) < this.h / 2 / this.cam.z + 160, play = fresh && from >= 0 && near && !this.quick && !this.lowMotion && this.busy() < 40
      const same = (x: number, y: number) => { const q = g && this.geo.inside(x, y) ? s.blds.get(s.occ[idx(x, y)]!) : undefined; return !!q && s.group(q.id) === g }, show = play ? new Show(c, this.spr, edges(b, same), floor(b, same), from, F, Math.max(F, Math.ceil(topOf(b.kind, F) / FH - 1)), 0.1, FH, HZ, !!g && g.look !== 'works' && g.ids.some((q) => q !== b.id && was.has(q)), (x, y, z) => this.raw(x, y, z)) : null; if (fresh && this.lowMotion) c.alpha = 0
      let sh: Sprite | null = null; const n = `sh${b.n}_${b.floors.length}`; if (this.spr[n] && (g || b.kind !== 'mine' && b.kind !== 'rubber' && b.kind !== 'copper') && b.kind !== 'station' && !DEFS[b.kind].solo) { sh = this.mk(n, cx, cy); this.shL.addChild(sh) }
      const glow = new Sprite(this.warm); glow.anchor.set(0.5); glow.position.set(sx, sy - 14 - b.floors.length * 14); glow.scale.set(b.n * 1.5, b.n * 1.1); this.bldGlow.addChild(glow)
      v = { c, sh, key, pop: fresh && !play && !this.quick && !this.lowMotion ? 0 : 1, show, team, sig, g, bub: null, bk: '', puff: Math.random(), glow, bad: 0, form, floors: b.floors.length, smoke: m?.smoke ?? [] }; this.bv.set(b.id, v); if (fresh && !this.quick) this.puffAt(sx, sy, 6)
    }
    this.calm = false; this.known = new Set(s.blds.keys())
    // 路燈、市集、旗桿
    this.lamps.destroy({ children: true }); this.lamps = new Container(); for (const q of this.deco) q.destroy(); this.deco = []; this.lampGlow.removeChildren().forEach((q) => q.destroy())
    const put = (n: string, x: number, y: number) => { const q = this.mk(n, x, y); this.objs.addChild(q); this.deco.push(q) }
    for (const q of Y.values()) { const n = `yd_${q.k}${q.v}`, x = q.x + 0.5, y = q.y + 0.5; put(n, x, y); for (const d of q.fence) { put(`fn_${q.k}${d}`, x, y); this.deco[this.deco.length - 1]!.zIndex += d === 0 || d === 3 ? 0.3 : -0.3 } }
    const lamp = (x: number, y: number) => { put('lamp', x, y); const [a, b] = this.px(x, y, 1.15), g = new Sprite(this.warm); g.anchor.set(0.5); g.position.set(a, b); g.scale.set(lit ? 1.6 : 1.5); if (lit) g.tint = 0xfff2cf; const h = new Sprite(this.warm); h.anchor.set(0.5); h.position.set(a, b + 45); h.scale.set(lit ? 3.7 : 3.4, lit ? 1.95 : 1.8); h.alpha = 0.6; this.lampGlow.addChild(g, h) }
    const mine = this.lanes();
    const lit = s.order >= POWERED; if (s.order > 0) { for (const [x, y] of [[15.2, 16.2], [24.8, 16.2], [15.2, 21.8], [24.8, 21.8]] as const) lamp(x, y); for (const i of mine) { const x = xOf(i), y = yOf(i); if ((x * 2 + y * 3) % 5) continue; for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) { const j = idx(x + dx, y + dy); if (this.geo.inside(x + dx, y + dy) && !s.walk(j)) { lamp(x + 0.5 + dx * 0.43, y + 0.5 + dy * 0.43); break } } } }
    for (const [i, k] of s.decor) { const x = xOf(i), y = yOf(i); if (!this.near.has(ckAt(x, y))) continue; if (k === 'lamp') lamp(x + 0.5, y + 0.5); else if (k === 'bloom' || k === 'tulip') for (const [dx, dy] of BED) put(`fl_${k === 'bloom' ? 'hydrangea' : 'tulip'}${dx > 0.5 ? 0 : 1}`, x + dx, y + dy); else put(k === 'bench' ? 'bench' : `t_${k === 'leaf' ? 'leaf1' : k}_${(x * 7 + y * 3) % 3}`, x + 0.5, y + 0.5) }
    const zc = this.zoneCells(here)
    // 路邊的花台、木箱、信箱、盆栽和水井；同一格的位置固定，不會每次重畫就換
    for (const i of mine) { const x = xOf(i), y = yOf(i), h = (((x * 7 + y * 11 + 500) % 9) + 9) % 9, zn = zc.get(i), lush = zn && policyOf(zn.policy).lush; if (h > (lush ? 6 : zn ? 4 : 3) || (x * 2 + y * 3) % 5 === 0) continue; const L = ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const).filter(([dx, dy]) => { const j = idx(x + dx, y + dy); return this.geo.inside(x + dx, y + dy) && !s.walk(j) && !s.occ[j] && !this.geo.fix[j] }), d = L[(x + y + 80) % (L.length || 1)]; if (d) put(zn && (h > 2 || h === 1) ? (h > 4 ? (h === 5 ? 'prop_0' : 'prop_3') : `zd_${zn.use}`) : `prop_${Math.min(h, 3)}`, x + 0.5 + d[0] * 0.72, y + 0.5 + d[1] * 0.72) }
    if (s.order > 1) for (const [x, y] of [[15.45, 16.5], [24.55, 16.5], [15.45, 21.5], [24.55, 21.5]] as const) put('prop_3', x, y)
    if (s.order > 3) for (const [x, y] of [[18.2, 21.6], [21.8, 21.6], [18.2, 16.4], [21.8, 16.4]] as const) put('prop_0', x, y)
    if (s.order > 2) for (const [x, y, k] of [[16.4, 18.3, 1], [22.9, 18.4, 2]] as const) put(`stall_${k}`, x, y)
    this.flags.clear(); if (s.order > 4) { const P = [[15.3, 16.6], [24.6, 16.6], [24.6, 21.6], [15.3, 21.6]] as const; for (const [x, y] of P) put('pole', x, y); const cs = [0xdb4f3f, 0xf0ae3c, 0x2f7168, 0x4f7fa8]; const line = (a: readonly [number, number], b: readonly [number, number]) => { const n = 14; let q = this.px(...a, 2.15); for (let k = 1; k <= n; k++) { const t = k / n, r = this.px(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 2.15 - 1.6 * t * (1 - t)); this.flags.moveTo(...q).lineTo(...r).stroke({ width: 1.2, color: 0xfff9ea }); this.flags.poly([q[0], q[1], r[0], r[1], (q[0] + r[0]) / 2, (q[1] + r[1]) / 2 + 13]).fill(cs[k % 4]!); q = r } }; line(P[0], P[1]); line(P[1], P[2]); line(P[2], P[3]); line(P[3], P[0]); line(P[0], P[2]); line(P[1], P[3]) }
    this.people(); this.drawOver(); this.cables(); this.perf.build = performance.now() - t0
  }
  /** 民宅的組成：獨棟用原本的圖，融合後依整群的排列決定 */
  private house(b: Bld): Model { const g = this.sim.group(b.id); if (!g) return alone(b); let q = this.sets.get(g); if (!q) { const lots = g.ids.map((i) => this.sim.blds.get(i)!); q = { topo: -1, lots, doors: [] }; this.sets.set(g, q) } if (q.topo !== this.sim.topo) { q.topo = this.sim.topo; q.doors = this.sim.doors(q.lots) } return merged(b, g, q.lots, q.doors) }
  private sets = new WeakMap<Cluster, { topo: number; lots: Bld[]; doors: ReturnType<Sim['doors']> }>()
  private stack(m: Model): Container { const c = new Container(); for (const q of m.parts) { const a = this.spr[q.n]; if (!a) continue; const s = new Sprite(a.t), [u, v] = this.raw(q.x, q.y, q.z); s.anchor.set(a.ax, a.ay); s.scale.set(a.k); s.position.set(u, v); (s as Part).z = q.z; c.addChild(s); const o = m.tint === undefined ? undefined : this.spr[`${q.n}~`]; if (o) { const r = new Sprite(o.t); r.anchor.set(o.ax, o.ay); r.scale.set(o.k); r.position.set(u, v); r.tint = m.tint!; (r as Part).z = q.z; c.addChild(r) } } return c }
  counts() { const c = this.cam, w = this.w / 2 / c.z + 160, h = this.h / 2 / c.z + 160; let visible = 0, sprites = 0; for (const v of this.bv.values()) { sprites += v.c.children.length; if (Math.abs(v.c.x - c.x) < w && Math.abs(v.c.y - c.y) < h) visible++ } return { visible, sprites, folk: this.walks.length + this.pets.length } }
  /** 把樓層和屋頂疊成一棟 */
  private townL = new Container(); /** 牌子在樹的上面，才不會被擋住 */ private signL = new Container(); private townAt = ''
  /** 小鎮裡等級還沒到的地方：薄霧、虛線邊界，和「幾級開放」的牌子 */
  private fence() {
    const n = this.geo.home ? this.sim.tier : 9, at = `${n}`; if (at === this.townAt) return; this.townAt = at; for (const L of [this.townL, this.signL]) L.removeChildren().forEach((c) => c.destroy({ children: true })); if (n >= HILL_AT) return; const b = boundsOf(n), g = new Graphics(), q = (x: number, y: number) => this.px(x, y), M = 39
    const R = [[b.x1 + 1, 0, M + 1, M + 1], [0, 0, b.x1 + 1, b.y0], [0, b.y1 + 1, b.x1 + 1, M + 1]].filter(([a, c, d, e]) => d! > a! && e! > c!); for (const [a, c, d, e] of R) g.poly([...q(a!, c!), ...q(d!, c!), ...q(d!, e!), ...q(a!, e!)]).fill({ color: 0xe9f3f2, alpha: 0.4 })
    const line = (x0: number, y0: number, x1: number, y1: number) => { const L = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), p = (t: number) => q(x0 + ((x1 - x0) * t) / L, y0 + ((y1 - y0) * t) / L); for (let t = 0; t < L; t++) g.moveTo(...p(t + 0.2)).lineTo(...p(Math.min(L, t + 0.75))) }; line(0, b.y0, b.x1 + 1, b.y0); line(0, b.y1 + 1, b.x1 + 1, b.y1 + 1); if (b.x1 < M) line(b.x1 + 1, b.y0, b.x1 + 1, b.y1 + 1); g.stroke({ width: 5, color: 0xfff9ea, cap: 'round', alpha: 0.9 }); this.townL.addChild(g)
    for (const [x, y, k] of [[b.x1 < M ? 34 : -1, 20, 2], [13, 2.5, 3], [13, 37.5, 3]] as const) if (x > 0 && k > n) { const c = new Container(), s = new Text({ text: tr('h.lv', { n: k }), style: { fontFamily: 'PF, sans-serif', fontWeight: '800', fontSize: 22, fill: 0xffffff } }), w = s.width + 32; s.anchor.set(0.5); s.position.set(0, -34); c.addChild(new Graphics().roundRect(-3, -16, 6, 18, 2).fill(0x8a5a36).roundRect(-w / 2, -54, w, 40, 12).fill(0x2f7168).stroke({ width: 3, color: 0xfff9ea }), s); c.position.set(...q(x, y)); this.signL.addChild(c) }
  }
  private body(k: Kind, floors: readonly FloorKind[], ghost = false): Container {
    const c = new Container(), add = (n: string, z = 0) => { const a = this.spr[n]!, s = new Sprite(a.t); s.anchor.set(a.ax, a.ay); s.scale.set(a.k); s.y = -z * HZ; (s as Part).z = z; c.addChild(s); return s }
    if (k === 'hall') add(this.hallLook === 3 ? 'hall' : `hall_${this.hallLook}`); else if (DEFS[k].solo) add(k === 'wonder' ? `wonder_${ghost || this.wonder > 2 ? 2 : this.wonder ? 1 : 0}` : floors.length > 1 ? `${k}_${floors.length}` : k); else if (k === 'station') { add('station'); if (ghost) add('stationT') } else if (k === 'mine' || k === 'rubber' || k === 'copper') add(`${k}_${floors.length}`)
    else { const n = DEFS[k].size; floors.forEach((f, i) => { add(i ? `u${n}_${f}` : `g_${f}`, i ? 0.1 + i * FH : 0); if (f === 'gear') { const q = add('gr_0', i ? 0.1 + i * FH : 0), o = n / 2 - 1; q.x += o * HX; q.y += o * HY; Object.assign(q, { gear: true }) } }); add(`r_${k}`, 0.1 + floors.length * FH) } return c
  }
  /** 街道依區塊分開畫，只重畫有變的那一塊 */
  private pool() {
    const s = this.sim, homeK = -1, tag = `${s.roads},${s.order > 2}`, stale = this.cellAt !== tag; if (stale) { this.cellAt = tag; this.cells = new Map() } const H = this.cells, of = (k: number) => { let q = H.get(k); if (!q) H.set(k, (q = { h: s.order > 2 ? 1 : 0, L: [] })); return q }
    if (stale) for (const i of s.paved) { const x = xOf(i), y = yOf(i), k = ckAt(x, y), mine = this.geo.home && cxOf(x) < 0 ? homeK : k; of(mine).L.push(i); for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const q = of(this.geo.home && cxOf(x + a) < 0 ? homeK : ckAt(x + a, y + b)); q.h = (q.h * 31 + i * 7 + a * 3 + b) | 0 } }
    return H
  }
  private roads() {
    const s = this.sim, H = this.pool(), homeK = -1, base = `${H.get(homeK)?.h ?? 0},${s.order},${this.geo.home}`; if (this.roadAt !== base || !this.geo.home) { this.roadAt = base; const L = H.get(homeK)?.L ?? []; if (this.geo.home && this.open) for (let x = 62; x <= BRIDGE.x1; x++) L.push(idx(x, BRIDGE.y)); this.pave(this.roadG.clear(), L, true) }
    for (const [k, q] of this.wroad) if (!this.near.has(k) || !H.has(k)) { q.g.destroy(); this.wroad.delete(k) }
    for (const k of this.near) { const q = H.get(k); if (!q || k < 0) continue; const o = this.wroad.get(k); if (o?.h === q.h) continue; const g = o?.g ?? new Graphics(); if (!o) this.wroadL.addChild(g); this.pave(g.clear(), q.L, false); this.wroad.set(k, { g, h: q.h }) }
  }
  private roadAt = ''; private cellAt = ''; private cells = new Map<number, { h: number; L: number[] }>()
  /** 載入範圍裡鋪了街道的格子 */
  private lanes() { const L = (this.cells.get(-1)?.L ?? []).filter((i) => this.near.has(ckAt(xOf(i), yOf(i)))); for (const k of this.near) { const q = k === -1 ? undefined : this.cells.get(k); if (q) L.push(...q.L) } return L }
  private pave(g: Graphics, cells: number[], plaza: boolean) {
    const s = this.sim, nice = s.order > 2, W = (x: number, y: number) => this.geo.inside(x, y) && s.walk(idx(x, y)), rnd = (x: number, y: number, k: number) => { const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v) }
    const q = (x0: number, y0: number, x1: number, y1: number, c: number, a = 1) => g.poly([...this.px(x0, y0), ...this.px(x1, y0), ...this.px(x1, y1), ...this.px(x0, y1)]).fill({ color: c, alpha: a })
    const T: [number, number][] = cells.map((i) => [xOf(i), yOf(i)]); T.sort((a, b) => a[0] - a[1] - b[0] + b[1])
    // 路緣：最底下一層投影，再來是淺色緣石
    for (const [x, y] of T) q(x - 0.09, y - 0.13, x + 1.13, y + 1.05, 0x2f5a3a, nice ? 0.3 : 0.14); if (plaza) q(PLAZA.x0 - 0.18, PLAZA.y0 - 0.26, PLAZA.x1 + 1.26, PLAZA.y1 + 1.14, 0x2f5a3a, 0.3)
    for (const [x, y] of T) q(x - 0.05, y - 0.05, x + 1.05, y + 1.05, nice ? 0xf6ecd6 : 0xb08a58, nice ? 1 : 0.55); if (plaza) q(PLAZA.x0 - 0.12, PLAZA.y0 - 0.12, PLAZA.x1 + 1.12, PLAZA.y1 + 1.12, 0xf6ecd6)
    const PAVE = [0xd8c7a3, 0xcebb95, 0xe2d4b4, 0xc9b999, 0xdccdb0]
    for (const [x, y] of T) {
      const e = 0.1, w = W(x - 1, y), o = W(x + 1, y), n = W(x, y + 1), f = W(x, y - 1), x0 = x + (w ? -0.01 : e), x1 = x + 1 - (o ? -0.01 : e), y0 = y + (f ? -0.01 : e), y1 = y + 1 - (n ? -0.01 : e)
      q(x0, y0, x1, y1, nice ? 0xb5a27d : 0xd2ab72); const run = (w || o) && !(n || f)
      if (nice) { // 錯縫石板，順著路的方向鋪
        for (let i = 0; i < 4; i++) { const off = i % 2 ? 0.17 : 0; for (let j = -1; j < 3; j++) { const a0 = i / 4 + 0.012, a1 = (i + 1) / 4 - 0.012, b0 = off + j / 3 + 0.012, b1 = off + (j + 1) / 3 - 0.012, c = PAVE[Math.floor(rnd(x, y, i * 5 + j) * 5)]!, u0 = Math.max(x0, x + (run ? b0 : a0)), u1 = Math.min(x1, x + (run ? b1 : a1)), v0 = Math.max(y0, y + (run ? a0 : b0)), v1 = Math.min(y1, y + (run ? a1 : b1)); if (u1 - u0 > 0.03 && v1 - v0 > 0.03) q(u0, v0, u1, v1, c) } }
        const l = 0xb9a680; for (let k = 1; k < 4; k++) { const t = k / 4; if (!w) q(x - 0.05, y + t, x + e, y + t + 0.02, l); if (!o) q(x + 1 - e, y + t, x + 1.05, y + t + 0.02, l); if (!f) q(x + t, y - 0.05, x + t + 0.02, y + e, l); if (!n) q(x + t, y + 1 - e, x + t + 0.02, y + 1.05, l) }
      } else { // 泥土路：車轍、碎石、路邊雜草
        for (const t of [0.3, 0.66]) if (run) q(x, y + t, x + 1, y + t + 0.07, 0xb98f58, 0.45); else if (!(w || o)) q(x + t, y, x + t + 0.07, y + 1, 0xb98f58, 0.45)
        for (let k = 0; k < 9; k++) { const [u, v] = this.px(x + 0.14 + rnd(x, y, k) * 0.72, y + 0.14 + rnd(y, x, k + 9) * 0.72), z = 1.2 + rnd(x, k, y) * 1.6; g.ellipse(u, v, z * 1.5, z).fill({ color: k % 3 ? 0xe9cfa0 : 0xa67f4c, alpha: 0.9 }) }
        for (const [dx, dy, ok] of [[-0.02, 0.5, w], [1.02, 0.5, o], [0.5, 1.02, n], [0.5, -0.02, f]] as const) if (!ok) for (let k = 0; k < 3; k++) { const t = rnd(x + dx, y + dy, k) - 0.5, [u, v] = this.px(x + dx + (dy === 0.5 ? 0 : t), y + dy + (dy === 0.5 ? t : 0)); g.moveTo(u, v).lineTo(u - 2, v - 5).moveTo(u, v).lineTo(u + 0.5, v - 6.5).moveTo(u, v).lineTo(u + 3, v - 4.5).stroke({ width: 1.1, color: k % 2 ? 0x5e9e45 : 0x8cc25a }) }
      }
    }
    // 廣場：滾邊、菱格地磚、環形拼花
    if (!plaza) return
    const { x0, y0, x1, y1 } = PLAZA; q(x0, y0, x1 + 1, y1 + 1, 0xc7b288); q(x0 + 0.1, y0 + 0.1, x1 + 0.9, y1 + 0.9, 0xe9dcbf); q(x0 + 0.34, y0 + 0.34, x1 + 0.66, y1 + 0.66, 0xb7664c); q(x0 + 0.46, y0 + 0.46, x1 + 0.54, y1 + 0.54, 0xcbb78e)
    const S = 0.5, X0 = x0 + 0.5, Y0 = y0 + 0.5, X1 = x1 + 0.5, Y1 = y1 + 0.5; for (let v = Y0, j = 0; v < Y1 - 0.01; v += S, j++) for (let u = X0, i = 0; u < X1 - 0.01; u += S, i++) { const d = (i + j) % 4 === 0 || (i - j + 40) % 4 === 0; q(u + 0.012, v + 0.012, u + S - 0.012, v + S - 0.012, d ? 0xd9b48c : PAVE[Math.floor(rnd(i, j, 3) * 3)]! + 0x080808) }
    const c = this.px(FOUNT.x + 1, FOUNT.y + 1), ring = (r: number, col: number) => g.ellipse(c[0], c[1], r, r / 2).fill({ color: col }); ring(122, 0xf6ecd6); ring(117, 0xb7664c); ring(106, 0xf6ecd6)
    for (let k = 0; k < 32; k++) { const a0 = (k / 32) * 6.2832, a1 = ((k + 1) / 32) * 6.2832, P = (r: number, a: number): [number, number] => [c[0] + Math.cos(a) * r, c[1] + (Math.sin(a) * r) / 2]; g.poly([...P(74, a0), ...P(103, a0), ...P(103, a1), ...P(74, a1)]).fill({ color: k % 2 ? 0x5fa396 : 0xe4d3ae }) } ring(76, 0xf6ecd6); ring(72, 0xc7b288)
  }

  // ---------- 底圖分塊：只留畫面附近的清楚圖塊 ----------
  /** 看得到哪些區塊；進來的先載入，離開夠遠才卸下 */
  private scan() {
    const c = this.cam, w = this.w / 2 / c.z, h = this.h / 2 / c.z, far = c.z < FARZ, hit = (q: { u0: number; u1: number; v0: number; v1: number }, m: number) => q.u1 > c.x - w - m && q.u0 < c.x + w + m && q.v1 > c.y - h - m && q.v0 < c.y + h + m; let change = far !== this.far; this.far = far; this.objs.visible = this.shL.visible = this.wroadL.visible = !far; if (far) this.farL.visible = true
    const now = new Set<number>(); if (!far) for (const q of this.spans) if (hit(q, this.near.has(q.k) ? 420 : 90)) now.add(q.k); for (const k of now) if (!this.near.has(k)) change = true; for (const k of this.near) if (!now.has(k)) change = true
    if (change) { this.near = now; this.dirty = true; for (const [k, L] of this.woods) if (!now.has(k)) { for (const q of L) q.s.destroy(); this.woods.delete(k) } this.sim.watch(now.size ? [...now] : []) } this.seen = this.spans.filter((q) => hit(q, 200))
  }
  private seen: Scene['spans'] = []; private farAt = ''
  /** 每一幀最多做一點：地形小圖、樹、遠景色塊，才不會卡住 */
  private stream() {
    if (!this.land) return; this.land.mesh.visible = !this.geo.home || this.open; if (!this.land.mesh.visible && !this.far) { if (this.dirty) this.topo = -1; return } let n = this.rough++ ? 3 : 40, put = false; for (const q of this.seen) if (n && this.land.fill(q.cx, q.cy)) { n--; put = true } if (put) this.land.push(); this.land.tick(this.lowMotion ? 0 : this.t / 1000, this.cam.z)
    let m = this.rough < 3 ? 12 : 1; if (!this.far) for (const q of this.seen) if (m && this.near.has(q.k) && !this.woods.has(q.k) && this.geo.has(q.cx, q.cy)) { m--; const L = this.geo.trees(q.cx, q.cy).map((t) => this.plant(t)).filter((t) => !!t), used = new Set(L.map((t) => t.i)); for (let y = WY + q.cy * CH, b = y + CH; y < b; y++) for (let x = WX + q.cx * CH, a = x + CH; x < a; x++) { const o = used.has(idx(x, y)) ? null : this.bloom(x, y); if (o) L.push(o) } this.woods.set(q.k, L); this.dirty = true }
    if (this.dirty) this.topo = -1; const key = `${[...this.sim.open].join()},${this.sim.order}`; if (key !== this.veilAt) { this.veilAt = key; this.veilL.removeChildren().forEach((q) => q.destroy({ children: true })); for (const q of this.spans) if (this.geo.has(q.cx, q.cy) && !this.sim.open.has(q.k)) this.veilL.addChild(veil(q.cx, q.cy, [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => this.sim.open.has(ck(q.cx + a!, q.cy + b!))), (x, y) => this.px(x, y))) }
    // 遠景：看得到的區塊，內容變了才重畫
    this.farL.visible = this.far; if (!this.far) return; const by = this.sim.byChunk(); let f = 6; const at = `${this.sim.topo}`; for (const q of this.seen) { if (!f) break; const o = this.farV.get(q.k); if (o && this.farAt === at) continue; const L = by.get(q.k) ?? [], h = `${this.sim.roads},${L.map((b) => `${b.id}.${b.floors.length}.${b.x}.${b.y}.${this.sim.group(b.id)?.v ?? b.v}.${this.sim.recipe(b.id) ? 1 : 0}`).join()}`; if (o?.h === h) continue; f--; o?.g.destroy(); const g = L.length || this.geo.has(q.cx, q.cy) || this.geo.home ? farChunk(this.sim, q.k, L, this.pool().get(this.geo.home && q.cx < 0 ? -1 : q.k)?.L ?? [], (x, y, z) => this.px(x, y, z)) : new Graphics(); g.zIndex = q.cx - q.cy; this.farL.addChild(g); this.farV.set(q.k, { g, h }) } if (f) this.farAt = at; this.farL.sortChildren()
  }
  private view() {
    this.scan(); if (!this.geo.home) return
    const c = this.cam, w = this.w / 2 / c.z, h = this.h / 2 / c.z, n = Math.round(A.gw / A.gc + 0.49), x0 = c.x - w - GX, x1 = c.x + w - GX, y0 = c.y - h - GY, y1 = c.y + h - GY
    this.tiles.forEach((t, k) => {
      const near = (m: number) => t.x < x1 + m && t.x + t.w > x0 - m && t.y < y1 + m && t.y + t.h > y0 - m
      if (!t.on && near(160)) { t.on = true; const rows = this.tiles.length / n, name = `g${k % n}_${Math.floor(k / n) % rows}.webp`; void load(name).then((s) => { if (!t.on) { s.destroy(); return } t.src = s; const q = GW / A.gw, a = t.x ? 1 : 0, b = t.y ? 1 : 0; t.s = new Sprite(new Texture({ source: s, frame: new Rectangle(a, b, Math.min(A.gc, s.width - a), Math.min(A.gc, s.height - b)) })); t.s.position.set(t.x + a * q, t.y + b * q); t.s.scale.set(q); /* 圖塊外圍多留的一格只給取樣用，不畫出來，不然半透明的影子會疊出一條線 */ this.ground.addChild(t.s); t.low.visible = false }, () => { t.on = false }) }
      else if (t.on && t.s && !near(900)) { t.on = false; t.s.destroy({ texture: true, textureSource: true }); t.s = t.src = null; t.low.visible = true }
    })
  }

  // ---------- 纜車 ----------
  private unline(l: LV) { l.g.destroy(); for (const c of l.cabs.values()) { c.c.destroy({ children: true }); c.sh.destroy() } for (const q of [...l.roofs, ...l.py]) q.destroy() }
  /** 站體屋頂疊在纜繩上面，車廂進站時會被屋頂遮住 */
  private cables() {
    this.airR.removeChildren().forEach((q) => q.destroy()); const s = this.sim; for (const b of [...s.stations(0), ...s.stations(1)]) this.airR.addChild(this.mk('stationT', b.x + 1.5, b.y + 1.5)); this.airR.children.sort((a, b) => a.y - b.y)
    for (const [id, l] of this.lv) { const L = s.lines.find((q) => q.a === id); if (!L || l.key !== `${L.a},${L.b}`) { this.unline(l); this.lv.delete(id) } }
    for (const L of s.lines) {
      if (this.lv.has(L.a)) continue; const a = s.blds.get(L.a)!, b = s.blds.get(L.b)!, ax = a.x + 1.5, ay = a.y + 1.5, bx = b.x + 1.5, by = b.y + 1.5, at = (x: number) => ay + ((by - ay) * (x - ax)) / (bx - ax), P: [number, number, number][] = [[ax, ay, CZ], [PXA, at(PXA), PYA + 0.2], [PXB, at(PXB), PYB + 0.2], [bx, by, HILL + CZ]], pts: [number, number, number][] = []
      P.forEach((p, k) => { if (!k) { pts.push(p); return } const o = P[k - 1]!, d = Math.hypot(p[0] - o[0], p[1] - o[1]); for (let j = 1; j <= 12; j++) { const t = j / 12; pts.push([o[0] + (p[0] - o[0]) * t, o[1] + (p[1] - o[1]) * t, o[2] + (p[2] - o[2]) * t - Math.min(1.1, d * 0.05) * 4 * t * (1 - t)]) } })
      const pre = [0]; for (let k = 1; k < pts.length; k++) pre.push(pre[k - 1]! + Math.hypot(pts[k]![0] - pts[k - 1]![0], pts[k]![1] - pts[k - 1]![1]))
      const l: LV = { key: `${L.a},${L.b}`, g: new Graphics(), cabs: new Map(), roofs: [], py: [], pts, pre, len: pre[pre.length - 1]! }, ux = (bx - ax) / Math.hypot(bx - ax, by - ay), uy = (by - ay) / Math.hypot(bx - ax, by - ay)
      for (const o of [-0.42, 0.42]) { pts.forEach((p, k) => { const q = this.raw(p[0] - uy * o, p[1] + ux * o, p[2]); if (k) l.g.lineTo(...q); else l.g.moveTo(...q) }); l.g.stroke({ width: 2.2, color: 0x2c4a50, cap: 'round', join: 'round' }) }
      const y1 = this.mk('pyA', PXA, at(PXA)), y2 = this.mk('pyB', PXB, at(PXB)); y2.y = this.raw(PXB, at(PXB), HILL)[1]; this.objs.addChild(y1, y2); l.py.push(y1, y2); this.airC.addChild(l.g); this.lv.set(L.a, l)
    }
  }
  private gondolas(dt: number) {
    const open = this.sim.hill; if (this.mist.children[0]!.visible || !open) this.mist.children.forEach((q, k) => { if (k >= this.mist.children.length - 3) return; if (open) { q.alpha -= dt / 3500; q.x -= dt * 0.03; q.visible = q.alpha > 0 } else q.visible = true })
    this.balloons.forEach((q, k) => { q.visible = this.sim.order > (k ? 8 : 6); if (q.visible) { const t = this.t / 1000, [u, v] = this.raw(-20 + k * 15 + Math.sin(t * 0.05 + k * 2) * 7, 30 - k * 9 + Math.cos(t * 0.04 + k) * 6, 8.5 + k * 1.4 + Math.sin(t * 0.3 + k) * 0.3); q.alpha = 1; q.position.set(u, v) } })
    for (const L of this.sim.lines) {
      const l = this.lv.get(L.a); if (!l) continue; for (const [id, c] of l.cabs) if (!L.cabs.some((q) => q.id === id)) { c.c.destroy({ children: true }); c.sh.destroy(); l.cabs.delete(id) }
      const ux = (l.pts[l.pts.length - 1]![0] - l.pts[0]![0]) / l.len, uy = (l.pts[l.pts.length - 1]![1] - l.pts[0]![1]) / l.len
      for (const q of L.cabs) {
        let c = l.cabs.get(q.id); if (!c) { const a = this.spr[`cab_${q.id % 4}`]!, b = new Sprite(a.t), it = new Sprite(), sh = new Sprite(this.soft), cc = new Container(); b.anchor.set(a.ax, a.ay); b.scale.set(0.5); it.anchor.set(0.5); it.scale.set(0.24); it.y = 21; const p0 = this.spr['peep0_08']!, man = new Sprite(p0.t); man.anchor.set(p0.ax, p0.ay); man.scale.set(p0.k * 0.84); man.y = 34; cc.addChild(b, man, it); sh.anchor.set(0.5); sh.tint = 0x123238; sh.scale.set(0.8, 0.42); sh.alpha = 0.55; this.airS.addChild(sh); this.airC.addChild(cc); c = { c: cc, it, sh, man }; l.cabs.set(q.id, c) }
        const go = q.p < 0.5, d = (go ? q.p * 2 : 2 - q.p * 2) * l.len; let k = 1; while (k < l.pre.length - 1 && l.pre[k]! < d) k++; const A0 = l.pts[k - 1]!, B0 = l.pts[k]!, t = (d - l.pre[k - 1]!) / (l.pre[k]! - l.pre[k - 1]!), o = go ? 0.42 : -0.42, x = A0[0] + (B0[0] - A0[0]) * t - uy * o, y = A0[1] + (B0[1] - A0[1]) * t + ux * o, z = A0[2] + (B0[2] - A0[2]) * t, sw = this.lowMotion ? 0 : Math.sin(this.t / 700 + q.id) * 0.04
        c.c.position.set(...this.raw(x, y, z)); c.c.rotation = sw; c.it.visible = q.n > 0; c.man.visible = q.who > 0; if (q.n) c.it.texture = this.spr[`i_${q.item}`]!.t; c.sh.visible = x > -1 || x < -9; if (c.sh.visible) c.sh.position.set(...this.px(x + z * 0.25, y + z * 0.35, 0))
      }
    }
  }

  // ---------- 生活細節：水花、河面波光、飛鳥、樹梢 ----------
  private lively() {
    for (let k = 0; k < 30; k++) { const q = new Sprite(this.soft); q.anchor.set(0.5); q.tint = k % 3 ? 0xdff4fb : 0xffffff; q.zIndex = FOUNT.x - FOUNT.y + 0.15; q.visible = false; this.objs.addChild(q); this.jets.push(q) }
    const g = new Graphics(); g.moveTo(0, 6).quadraticCurveTo(7, -3, 14, 5).quadraticCurveTo(21, -3, 28, 6).stroke({ width: 3, color: 0xffffff, cap: 'round', join: 'round' }); this.wing = this.app.renderer.generateTexture({ target: g, resolution: 2 }); g.destroy()
    for (let f = 0; f < 2; f++) { const L: Sprite[] = []; for (let k = 0; k < 7; k++) { const q = new Sprite(this.wing); q.anchor.set(0.5); q.visible = false; q.tint = f ? 0xf7f3e8 : 0x35525a; this.fx.addChild(q); L.push(q) } this.birds.push({ s: L, x: 0, y: 0, vx: 0, vy: 0, wait: 3000 + f * 14000 }) }
  }
  private alive(dt: number) {
    const on = !this.lowMotion, t = this.t / 1000, c = this.cam, near = c.z > 0.62; const [fx, fy] = this.px(FOUNT.x + 1, FOUNT.y + 1, 0.74), jet = on && near && this.sim.order > 0
    this.jets.forEach((q, k) => { q.visible = jet; if (!jet) return; const p = (t * 0.95 + k / 30 * 3.1) % 1, a = (k % 10) * 0.6283 + 0.3, r = 13 + p * 19; q.position.set(fx + Math.cos(a) * r, fy + (Math.sin(a) * r) / 2 - Math.sin(p * 2.6) * 9 + p * p * 17); q.scale.set(0.1 + p * 0.04, 0.13); q.alpha = p > 0.88 ? 0.3 : 0.95 })
    if (this.geo.home) this.water.tick(t, c.z, !on)
    if (on && c.z > 0.75) { const w = this.w / 2 / c.z + 80, h = this.h / 2 / c.z + 120; for (const L of [this.trees, ...this.woods.values()]) for (const q of L) { const o = q.s; if (o.visible && Math.abs(o.x - c.x) < w && Math.abs(o.y - c.y) < h) { const g = Math.sin(t * 0.55 - o.x * 0.004 + o.y * 0.003); o.skew.x = Math.sin(t * 1.5 + o.x * 0.013 + o.y * 0.02) * (0.014 + 0.018 * Math.max(0, g)) + 0.012 * g } } }
    if (on) for (const b of this.birds) {
      if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0) { const d = Math.random() < 0.5 ? 1 : -1; b.vx = d * (46 + Math.random() * 20); b.vy = -10 + Math.random() * 20; b.x = c.x - d * (this.w / 2 / c.z + 160); b.y = c.y + (Math.random() - 0.6) * (this.h / c.z) * 0.7 } continue }
      b.x += (b.vx * dt) / 1000; b.y += (b.vy * dt) / 1000; b.s.forEach((q, k) => { const r = Math.ceil(k / 2), sd = k % 2 ? 1 : -1, z = 0.42 + (k % 3) * 0.04; q.visible = true; q.position.set(b.x - Math.sign(b.vx) * r * 21, b.y + sd * r * 11 + Math.sin(t * 2 + k) * 3); q.scale.set(z, z * (0.35 + 0.75 * Math.abs(Math.sin(t * 5.5 + k * 0.8)))) })
      if (Math.abs(b.x - c.x) > this.w / 2 / c.z + 320) { b.wait = 14000 + Math.random() * 26000; for (const q of b.s) q.visible = false }
    } else for (const b of this.birds) for (const q of b.s) q.visible = false
    // 貓狗：跟著街道走，常常停下來
    for (const w of this.pets) { if (w.stop > 0) w.stop -= dt; this.step(w, dt, 0.35, 0.9); const fr = w.stop > 0 ? 1 : Math.floor(this.t / 150 + w.k) & 3, a = this.spr[`pet${w.k % 4}_${w.d}${fr}`]!; if (w.s.texture !== a.t) { w.s.texture = a.t; w.s.anchor.set(a.ax, a.ay) } w.s.visible = near }
  }
  /** 沿著街道往前走一步，到路口就挑方向；行人與貓狗共用 */
  private step(w: Walk, dt: number, rest: number, v: number) {
    const s = this.sim; if (w.stop <= 0) w.p += (dt / 1000) * v
    if (w.p >= 1) { w.p = 0; w.a = w.b; const x = xOf(w.a), y = yOf(w.a), L = [0, 1, 3, 2].map((q) => (w.d + q) % 4).filter((d) => this.geo.inside(x + DX[d]!, y + DY[d]!) && s.walk(idx(x + DX[d]!, y + DY[d]!))), P = L.filter((d) => d !== (w.d + 2) % 4); if (!w.ride && (this.geo.fix[w.a] === 1 || rest > 0.3) && Math.random() < rest) w.stop = 1500 + Math.random() * 5000; const M = P.length ? P : L; if (!M.length) return; w.d = Math.random() < 0.6 && M.includes(w.d) ? w.d : M[Math.floor(Math.random() * M.length)]!; w.b = idx(x + DX[w.d]!, y + DY[w.d]!) }
    const ax = xOf(w.a), ay = yOf(w.a), x = ax + (xOf(w.b) - ax) * w.p + 0.5 + DY[w.d]! * w.o, y = ay + (yOf(w.b) - ay) * w.p + 0.5 - DX[w.d]! * w.o, [u, h] = this.px(x, y + this.bend(x, y)); w.s.position.set(u, h); w.s.zIndex = x - y
  }

  // ---------- 鎮民 ----------
  private people() {
    const s = this.sim, want = this.lowMotion ? 6 : [8, 12, 20, 28, 36, 56, 56, 60, 66, 80][Math.min(9, s.order)]!, tiles = s.ways().filter((i) => this.near.has(ckAt(xOf(i), yOf(i)))); if (!tiles.length) return; while (this.walks.length > want) this.walks.pop()!.s.destroy()
    while (this.walks.length < want) { const k = this.walks.length, ride = k < Math.min(18, s.riders), a = tiles[Math.floor(Math.random() * tiles.length)]!, q = this.mk('peep0_08', 0, 0); this.objs.addChild(q); this.walks.push({ s: q, a, b: a, p: Math.random(), d: k % 4, v: 0.45 + Math.random() * 0.45, ride, o: Math.random() * 0.56 - 0.28, stop: 0, k }) }
    const pn = this.lowMotion ? 0 : Math.min(7, 2 + Math.floor(s.order * 0.7)); while (this.pets.length < pn) { const k = this.pets.length, a = tiles[Math.floor(Math.random() * tiles.length)]!, q = this.mk('pet0_01', 0, 0); this.objs.addChild(q); this.pets.push({ s: q, a, b: a, p: Math.random(), d: k % 4, v: 0.9, ride: false, o: k % 2 ? 0.36 : -0.36, stop: 0, k }) }
    for (const w of this.pets) if (!s.walk(w.a) || !s.walk(w.b) || !this.near.has(ckAt(xOf(w.a), yOf(w.a)))) { w.a = w.b = tiles[Math.floor(Math.random() * tiles.length)]!; w.p = 0 }
    this.walks.forEach((w, k) => { w.ride = k < Math.min(18, s.riders); if (!s.walk(w.a) || !s.walk(w.b) || !this.near.has(ckAt(xOf(w.a), yOf(w.a)))) { w.a = w.b = tiles[Math.floor(Math.random() * tiles.length)]!; w.p = 0 } })
  }
  private stroll(dt: number) {
    for (const w of this.walks) {
      if (w.stop > 0) w.stop -= dt; this.step(w, dt, 0.2, w.ride ? 1.8 : w.v)
      // 走路一輪八格，走得快腳步就快；停下來站著，偶爾揮揮手
      const id = w.k * 7 % 12, fr = w.stop > 0 ? (w.ride || (w.stop / 900 + w.k) % 4 > 1 ? 8 : 9) : Math.floor(this.t / (w.ride ? 62 : STEP / w.v / (id > 9 ? 1.3 : 1)) + w.k * 3) & 7, a = this.spr[w.ride ? `ride${w.k % 4}_${w.d}${fr}` : `peep${id}_${w.d}${fr}`]!
      if (w.s.texture !== a.t) { w.s.texture = a.t; w.s.anchor.set(a.ax, a.ay) } w.s.visible = this.cam.z > 0.4
    }
  }
  private stall = new Graphics()
  private bench = new Graphics()
  private cyclist = new Sprite()
  private parcel = new Graphics()
  private valleyCorner() {
    const s = this.sim, v = s.valley
    const { stall, bench, cyclist, parcel } = this
    if (!stall.parent) {
      this.objs.addChild(stall, bench, cyclist, parcel)
      for (const g of [stall, bench]) {
        const market = g === stall
        g.ellipse(0,0,41,15).fill({color:0x362539,alpha:0.22})
        for (const x of [-28,24]) g.rect(x,-48,4,46).fill(0x704433)
        g.poly([-32,-14,0,-25,32,-14,32,-4,0,8,-32,-4]).fill(0x99532d)
        g.poly([-32,-14,0,-25,32,-14,0,-2]).fill(0xf5bd72)
        for(let i=0;i<7;i++){
          const x=-35+i*10
          g.poly([x,-43,x+8,-61,x+18,-61,x+10,-43]).fill(i%2?0xffedba:market?0xc95036:0x286b77)
          g.roundRect(x,-44,10,8,3).fill(i%2?0xf7d597:market?0xa83925:0x174957)
        }
        if (market) for(let i=0;i<12;i++) g.circle(i%6*8-20,-14-Math.floor(i/6)*6,4).fill([0x92bb3d,0xed6f28,0xd54229][i%3]!)
        else for(const x of [-14,14]) g.circle(x,-19,11).stroke({width:4,color:0x293949}).circle(x,-19,3).fill(0xe9b340)
      }
      parcel.roundRect(-9,-10,18,14,2).fill(0xbd6536).rect(-2,-10,4,14).fill(0xffda86)
    }
    stall.visible = s.geo.home && v.market
    bench.visible = s.geo.home && v.repair
    stall.position.set(...this.px(16.5,20.5)); stall.zIndex = -4
    bench.position.set(...this.px(22.5,20.5)); bench.zIndex = 2
    cyclist.visible = parcel.visible = s.geo.home && !v.waiting && (v.leg === 'out' || v.leg === 'back' || v.leg === 'service')
    if (!cyclist.visible) return
    const p = v.progress
    const x = 16 + 7*(v.leg === 'back' ? 1-p : v.leg === 'service' ? Math.abs(2*p-1) : p)
    const [u,w] = this.px(x,17.5)
    const a = this.spr[`lcyc_${v.leg==='back'||v.leg==='service'&&p<0.5?2:0}${this.lowMotion?8:Math.floor(s.tick/2)%8}`]!
    cyclist.texture=a.t; cyclist.anchor.set(a.ax,a.ay); cyclist.scale.set(a.k*1.08)
    cyclist.position.set(u,w); parcel.position.set(u-13,w-20)
    cyclist.zIndex=x-17.5; parcel.zIndex=cyclist.zIndex+0.01
  }
  private carriers(dt: number) {
    this.valleyCorner()
    const s = this.sim, now = ++this.beat, show = (c: Carrier) => {
      if (s.valley.holds(c) || c.b < 0 || this.far || !this.near.has(ckAt(xOf(c.b), yOf(c.b)))) return
      let v = this.cv.get(c.id); if (!v) { v = { seen: now, c: new Container(), body: new Sprite(), it: new Sprite(), x: -999, y: 0, t: 0 }; v.it.anchor.set(0.5); v.it.scale.set(0.21); v.c.addChild(v.body, v.it); this.objs.addChild(v.c); this.cv.set(c.id, v) }
      v.seen = now; const base = s.blds.get(s.base(c)), home = c.st === 'idle' && c.a >= 0 && !!base && s.access(base).includes(c.a); v.c.visible = c.a >= 0 && c.st !== 'ride' && !home; if (!v.c.visible) { v.x = -999; if (c.id === this.lead) this.lead = -1; return } if (v.x < -900 && this.lead < 0 && this.geo.home && !c.van) this.lead = c.id
      const ax = xOf(c.a), ay = yOf(c.a), busy = c.wait || c.st === 'load' || c.st === 'unload' || c.st === 'idle', q = busy ? ((c.id % 5) - 2) * 0.15 : 0, tx = ax + ((xOf(c.b)) - ax) * c.p + 0.5 + DY[c.d]! * 0.2 + DX[c.d]! * q, ty = ay + ((yOf(c.b)) - ay) * c.p + 0.5 - DX[c.d]! * 0.2 + DY[c.d]! * q
      if (v.x < -900 || Math.abs(v.x - tx) + Math.abs(v.y - ty) > 6) { v.x = tx; v.y = ty } const k = Math.min(1, dt * 0.014); v.x += (tx - v.x) * k; v.y += (ty - v.y) * k; v.t = busy ? 0 : v.t + dt
      const a = this.spr[c.van ? `van${c.v & 3}_${c.d}${busy ? 0 : Math.floor(v.t / 110) & 1}` : `${c.id === this.lead ? (c.bike ? 'lcyc' : 'lcart') : `${c.bike ? 'cyc' : 'cart'}${c.v}`}_${c.d}${busy ? 8 : Math.floor(v.t / (c.bike ? 55 : 65)) & 7}`]!; if (v.body.texture !== a.t) { v.body.texture = a.t; v.body.anchor.set(a.ax, a.ay); v.body.scale.set(a.k * 1.08) }
      const [u, w] = this.px(v.x, v.y + this.bend(v.x, v.y)); v.c.position.set(u, w); v.c.zIndex = v.x - v.y; const n = c.n > 0; v.it.visible = n; if (n) { const o = c.van ? -0.2 : c.bike ? -0.5 : 0.24, [ix, iy] = this.raw(DX[c.d]! * o, DY[c.d]! * o, c.van ? 0.78 : 0.44); v.it.position.set(ix, iy); v.it.texture = this.spr[`i_${c.item}`]!.t }
    }
    for (const c of s.carriers) show(c); for (const c of s.vans) show(c); for (const [id, v] of this.cv) if (v.seen !== now) { v.c.destroy({ children: true }); this.cv.delete(id); if (id === this.lead) this.lead = -1 }
  }
  private beat = 0
  /** 哪一位送貨員是鈴鈴。鈴鈴回家休息時，下一個出門的人就是鈴鈴，街上才常常看得到；不會在路上突然換人 */
  private lead = -1
  // ---------- 有名字的鎮民 ----------
  private stars: { who: Who; s: Sprite; x: number; y: number }[] = []
  /** 溫伯在鎮公所前、小滴在噴泉邊、石叔在廣場前緣；偶爾揮手，正在說話時一直揮 */
  private stand() {
    if (!this.stars.length) for (const [who, x, y] of [['wen', 17.6, 21.5], ['di', 21.9, 17.7], ['shi', 19.9, 16.6]] as const) { const s = this.mk(`s_${who}8`, x, y); this.objs.addChild(s); this.stars.push({ who, s, x, y }) }
    this.stars.forEach((q, k) => { q.s.visible = this.geo.home && !this.far && this.cam.z > 0.3; const a = this.spr[`s_${q.who}${this.talking === q.s || (!this.lowMotion && (this.t / 1000 + k * 4.3) % 13 < 1.6) ? 9 : 8}`]!; if (q.s.texture !== a.t) { q.s.texture = a.t; q.s.anchor.set(a.ax, a.ay) } })
  }
  private talking: Container | null = null
  /** 腳踩在畫面上的哪裡；圖的外框含影子，不能拿來對位置 */
  private feet(p: Person) { return p.s.getGlobalPosition() }
  /** 這個位置有沒有人；被前面的建築擋住的不算。pad 是手指的誤差 */
  personAt(px: number, py: number, pad = 0): Person | null {
    if (this.far) return null; const L: Person[] = [...this.stars.map((q, id) => ({ who: q.who, id, s: q.s })), ...[...this.cv].filter(([id]) => this.sim.carriers.some((c) => c.id === id)).map(([id, v]) => ({ who: id === this.lead ? 'ling' as const : null, id, s: v.c })), ...this.walks.map((w) => ({ who: null, id: w.k, s: w.s, w }))]
    const front = this.bv.get(this.pick(px, py))?.c.zIndex ?? -1e9; const rank = (p: Person) => (p.who ? 1e6 : 0) + p.s.zIndex; let best: Person | null = null
    for (const p of L) { if (!p.s.visible || p.s.zIndex < front) continue; const q = this.feet(p), z = this.cam.z; if (Math.abs(px - q.x) < 17 * z + pad && py > q.y - 46 * z - pad && py < q.y + 7 * z + pad && (!best || rank(p) > rank(best))) best = p }
    return best
  }
  /** 修復線的地標 */ marks!: Marks
  markAt(px: number, py: number, pad = 0): MarkId | null { return this.marks.hit(px, py, this.cam.x + (px - this.w / 2) / this.cam.z, this.cam.y + (py - this.h / 2) / this.cam.z, pad) }
  seeMark(m: MarkId, back = false) { const [x, y] = PLACE[m].at; if (back) this.tour(x, y); else this.center(x, y, Math.max(0.7, Math.min(1, this.cam.z))) }
  /** 點到來訪的行商，或塌掉那段路的牌子 */
  traderAt(px: number, py: number, pad = 0) { if (this.sign && !this.far) { const r = this.sign.getBounds(); if (px >= r.x - pad && px <= r.x + r.width + pad && py >= r.y - pad && py <= r.y + r.height + pad) return true } return !this.far && this.fair.hit(px, py, this.cam.z, pad) }
  /** 說話的人頭頂在畫面上的位置；不在畫面上了就回傳 null。順便讓他停下來 */
  talkAt(p: Person | null): { x: number; y: number } | null { this.talking = p?.s ?? null; if (!p || p.s.destroyed || !p.s.visible || this.far) return null; if (p.w) p.w.stop = Math.max(p.w.stop, 300); const q = this.feet(p), y = q.y - 48 * this.cam.z; return q.x < 0 || q.x > this.w || q.y < 0 || y > this.h ? null : { x: q.x, y } }
  // ---------- 港站的車船 ----------
  private fleet = new Map<string, Sprite[]>()
  /** 每條航線的車船：在港站裝貨、出發、回來；別座城市來的也看得到。u 是離開港站多遠，0 是停好，1 是看不見 */
  private traffic() {
    const w = this.trade, now = new Set<string>(); if (w && !this.far && w.sim === this.sim) {
      const A = 90, ease = (t: number) => t * t, slots = new Map<number, number>(), draw = (key: string, b: Bld, u: number, out: boolean, v: number) => {
        if (u >= 1 || !this.near.has(ckAt(b.x, b.y))) return; const k = b.kind, slot = slots.get(b.id) ?? 0; slots.set(b.id, slot + 1); if (u === 0 && slot && k !== 'harbor') return; now.add(key)
        const names = k === 'rail' ? ['train0', 'train1', v & 1 ? 'train2' : 'train1'] : k === 'harbor' ? [`ship${v & 1}`] : k === 'air' ? [`plane${v & 1}`] : [`van${v & 3}`]; let L = this.fleet.get(key); if (!L) { L = names.map(() => { const s = new Sprite(); s.scale.set(0.5); this.objs.addChild(s); return s }); this.fleet.set(key, L) }
        const side = k === 'harbor' ? this.outlet(b) : 1, fly = k === 'air', go = fly ? 1 : side, face = out || fly ? go : -go, D = k === 'air' ? 11 : k === 'rail' ? 7 : 5, off = u * D * (fly && !out ? -1 : side), x0 = b.x + (k === 'air' ? 1.2 : 1.5), y0 = b.y + (k === 'harbor' ? -0.75 - slot * 0.85 : k === 'rail' ? 0.42 : k === 'air' ? 0.75 : 0.52), z = fly ? Math.max(0, u - 0.28) * 7 : k === 'harbor' ? -0.32 : k === 'coach' ? 0.1 : 0.14
        L.forEach((s, i) => { const x = x0 + off - face * (i - (k === 'rail' ? 0.9 : 0)) * 1.02, d = face > 0 ? 0 : 2, a = this.spr[k === 'coach' ? `${names[i]}_${d}${Math.floor(this.t / 110) & (u ? 1 : 0)}` : `${names[i]}_${d}`]!; if (s.texture !== a.t) { s.texture = a.t; s.anchor.set(a.ax, a.ay) } const bob = k === 'harbor' && !this.lowMotion ? Math.sin(this.t / 700 + v) * 0.03 : 0, [px, py] = this.px(x, y0, z + bob); s.position.set(px, py); s.zIndex = x - y0 + (fly ? z * 2 : 0); s.alpha = Math.max(0, Math.min(1, (k === 'rail' ? (1.9 - Math.abs(x - x0)) * 1.4 : (1 - u) * 3))) })
      }
      const mine = w.cur, port = (s: Ship) => { const r = w.routes.find((q) => q.id === s.route); return r && r.from === mine ? this.sim.blds.get(r.port) : [...this.sim.blds.values()].find((b) => b.kind === s.mode) }, T = w.tick
      for (const s of w.ships) {
        const b = s.from === mine || s.to === mine ? port(s) : undefined; if (!b) continue; const k = `s${s.id}`
        if (s.from === mine) { if (T - s.go < A) draw(k, b, ease((T - s.go) / A), true, s.route || s.id); else if (s.route && s.end - T < A) draw(k, b, ease((s.end - T) / A), false, s.route) }
        else if (s.at - T < A && T < s.at) draw(k, b, ease((s.at - T) / A), false, s.route || s.id); else if (T >= s.at) { const q = T - s.at - 40; if (q < A) draw(k, b, q < 0 ? 0 : ease(q / A), true, s.route || s.id) }
      }
      for (const r of w.routes) { const b = r.from === mine && r.on && !w.trip(r) ? this.sim.blds.get(r.port) : undefined; if (b) draw(`r${r.id}`, b, 0, true, r.id) }
    }
    for (const [k, L] of this.fleet) if (!now.has(k)) { for (const s of L) s.destroy(); this.fleet.delete(k) }
  }
  /** 河港旁邊哪一頭的水面比較長，船就往那邊開 */
  private outlet(b: Bld): 1 | -1 { let n = 0; for (let i = 0; i < 7; i++) { if (this.sim.wet(b.x + 3 + i, b.y - 1)) n++; if (this.sim.wet(b.x - 1 - i, b.y - 1)) n-- } return n >= 0 ? 1 : -1 }
  /** 橋面畫在格線旁邊半格，過橋的人車跟著靠過去 */
  private bend(x: number, y: number) { return this.geo.home && x > 42.5 && x < 62.5 && Math.abs(y - 19.5) < 0.9 ? -0.45 * Math.min(1, x - 42.5, 62.5 - x) : 0 }
  /** 收下模擬事件：隔牆直送、交貨、完成委託 */
  events(L: Ev[]) {
    for (const e of L) {
      if (e.t === 'wall') { this.links.set(`${e.a},${e.b},${e.item}`, this.t); const a = this.sim.blds.get(e.a), b = this.sim.blds.get(e.b); if (!a || !b || this.hops.length > 40 || this.cam.z < 0.5) continue; const lo = (p: number, q: number, n: number, m: number) => (Math.max(p, q) + Math.min(p + n, q + m)) / 2, x = lo(a.x, b.x, a.n, b.n), y = lo(a.y, b.y, a.n, b.n), dx = Math.sign(b.x + b.n / 2 - a.x - a.n / 2) * (a.x + a.n === b.x || b.x + b.n === a.x ? 1 : 0), dy = Math.sign(b.y + b.n / 2 - a.y - a.n / 2) * (dx ? 0 : 1); const s = new Sprite(this.spr[`i_${e.item}`]!.t); s.anchor.set(0.5); s.scale.set(0.26); this.fx.addChild(s); this.hops.push({ s, a: this.px(x - dx * 0.55, y - dy * 0.55, 1.05), b: this.px(x + dx * 0.55, y + dy * 0.55, 1.05), t: 0 }) }
      else if (e.t === 'got') { const [x, y] = this.px(20, 22, 0.9); this.pops(x, y, e.item, e.n) }
      else if (e.t === 'order') { const [x, y] = this.px(20, 19, 1.5); this.confetti(x, y, e.i === 4 || e.i === 8 ? 160 : 60) }
      else if (e.t === 'news' && e.good) { const [x, y] = this.px(20, 19, 1.5); this.confetti(x, y, 50) }
      else if (e.t === 'bike') { const v = this.cv.get(e.c); if (v) this.confetti(v.c.x, v.c.y - 20, 14) }
    }
    for (const c of this.sim.carriers) if (c.st === 'dst') this.links.set(`${c.src},${c.dst},${c.item}`, this.t)
  }
  private pops(x: number, y: number, it: Item, n: number) { for (let k = 0; k < Math.min(4, n); k++) { const s = new Sprite(this.spr[`i_${it}`]!.t); s.anchor.set(0.5); s.scale.set(0.24); this.fx.addChild(s); this.hops.push({ s, a: [x + 30 - k * 16, y + 16], b: [x + 14 - k * 10, y - 12], t: -k * 0.18 }); s.visible = false } }
  private puffAt(x: number, y: number, n: number) { if (this.lowMotion) return; for (let k = 0; k < n; k++) { const s = new Sprite(this.soft); s.anchor.set(0.5); s.tint = 0xf0dfba; s.position.set(x + (Math.random() - 0.5) * 90, y + (Math.random() - 0.5) * 44); s.scale.set(0.5); this.fx.addChild(s); this.puffs.push({ s, life: 0, vx: (Math.random() - 0.5) * 60, vy: -14, k: 0, r: 700 }) } }
  busy() { let n = 0; for (const v of this.bv.values()) if (v.show) n++; return n }
  /** 完工時的金色亮點 */
  private sparkle(v: BV, w: number, h: number) { for (let k = 0; k < 12; k++) { const s = new Sprite(this.star); s.anchor.set(0.5); s.scale.set(0); s.position.set(v.c.x + (Math.random() - 0.5) * w, v.c.y - Math.random() * h); this.fx.addChild(s); this.puffs.push({ s, life: -Math.random() * 0.35, vx: (Math.random() - 0.5) * 12, vy: -16, k: 4, r: 620 }) } }
  confetti(x: number, y: number, n: number) { if (this.lowMotion) return; for (let k = 0; k < n; k++) { const s = new Sprite(Texture.WHITE); s.anchor.set(0.5); s.tint = [0xdb4f3f, 0xf0ae3c, 0x3f8f80, 0x4f7fa8, 0xfff9ea][k % 5]!; s.setSize(7, 4); s.position.set(x + (Math.random() - 0.5) * 60, y); this.fx.addChild(s); const a = -Math.PI / 2 + (Math.random() - 0.5) * 2, v = 90 + Math.random() * 230; this.puffs.push({ s, life: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, k: 1, r: 2600 }) } }

  // ---------- 選取與預覽 ----------
  select(id: number) { this.sel = id; this.drawOver() }
  // ---------- 分區 ----------
  private zoneL = new Container(); private zoneAt = ''; /** 分區圖開著 */ zoneMap = false; private tags: Container[] = []; /** 特別標出的分區 */ zoneSel = 0
  /** 每一格屬於哪一區：建築本身和外圍一格 */
  private zoneCells(L: Iterable<Bld>): Map<number, Zone> { const M = new Map<number, Zone>(); for (const b of L) { const z = this.sim.zoneFor(b.id); if (z) for (let y = b.y - 1; y <= b.y + b.n; y++) for (let x = b.x - 1; x <= b.x + b.n; x++) { const i = idx(x, y); if (!M.has(i) || this.sim.occ[i] === b.id) M.set(i, z) } } return M }
  zoneTile(x: number, y: number): Zone | undefined { return this.geo.inside(x, y) ? this.zoneCells(this.sim.byChunk().get(ckAt(x, y)) ?? []).get(idx(x, y)) : undefined }
  /** 範圍色塊和名牌。分區圖打開、選到分區，或縮到遠景時才畫 */
  private zoning() { this.bubL.visible = !this.zoneMap;
    const s = this.sim, on = this.zoneMap || (this.far && !this.clean), key = on || this.zoneSel ? `${s.zoneV},${s.topo},${on},${this.zoneSel},${this.zoneTag}` : ''; if (key !== this.zoneAt) {
      this.zoneAt = key; this.zoneL.removeChildren().forEach((q) => q.destroy({ children: true })); this.tags = []; if (!key) return
      for (const z of s.zones()) {
        if (!on && z.id !== this.zoneSel) continue; const B = z.ids.map((i) => s.blds.get(i)).filter((b): b is Bld => !!b), C = this.zoneCells(B), color = USES[z.use].color, g = new Graphics(), hot = z.id === this.zoneSel; let mx = 0, my = 0
        const rows = new Map<number, number[]>(); for (const i of C.keys()) { const y = yOf(i), r = rows.get(y); if (r) r.push(xOf(i)); else rows.set(y, [xOf(i)]) }
        for (const [y, r] of rows) { r.sort((a, b) => a - b); for (let k = 0; k < r.length; ) { let e = k; while (r[e + 1] === r[e]! + 1) e++; this.poly(g, r[k]!, y, r[e]! + 1, y + 1); k = e + 1 } } g.fill({ color, alpha: hot ? 0.42 : 0.3 })
        for (const i of C.keys()) { const x = xOf(i), y = yOf(i); for (const [a, b, p, q] of [[0, -1, [x, y], [x + 1, y]], [1, 0, [x + 1, y], [x + 1, y + 1]], [0, 1, [x + 1, y + 1], [x, y + 1]], [-1, 0, [x, y + 1], [x, y]]] as const) if (!C.has(idx(x + a, y + b))) g.moveTo(...this.px(p[0], p[1])).lineTo(...this.px(q[0], q[1])) } g.stroke({ width: hot ? 5 : 3, color: hot ? 0xffffff : color, alpha: 0.95 })
        for (const b of B) { mx += b.x + b.n / 2; my += b.y + b.n / 2 } const [u, v] = this.px(mx / B.length, my / B.length), c = new Container(), x = new Text({ text: this.zoneName(z), style: { fontFamily: 'PF, sans-serif', fontWeight: '800', fontSize: 17, fill: 0xffffff } }), w = x.width + 26, p = new Graphics(); p.moveTo(-8, -10).lineTo(0, 0).lineTo(8, -10).fill(color).roundRect(-w / 2, -42, w, 33, 12).fill(color).stroke({ width: 2.5, color: 0xfff9ea }); x.anchor.set(0.5); x.position.set(0, -25.5); c.addChild(p, x); c.position.set(u, v); this.zoneL.addChildAt(g, 0); this.zoneL.addChild(c); this.tags.push(c)
      }
    }
    const k = Math.max(1, 0.85 / this.cam.z); for (const c of this.tags) c.scale.set(k)
  }
  /** 名牌上的字由介面提供，語言改變時 zoneTag 加一 */ zoneName = (z: Zone) => z.name || String(z.id); zoneTag = 0
  /** 框出選到的那塊未開墾地 */
  lot(k: number) { this.lotG.clear(); if (k < 0) return; const X = WX + ckx(k) * CH, Y = WY + cky(k) * CH; this.poly(this.lotG, X, Y, X + CH, Y + CH).fill({ color: 0xfff2c8, alpha: 0.28 }).stroke({ width: 6, color: 0xffffff }) }
  private lotG = new Graphics()
  private poly(g: Graphics, x0: number, y0: number, x1: number, y1: number) { return g.poly([...this.px(x0, y0), ...this.px(x1, y0), ...this.px(x1, y1), ...this.px(x0, y1)]) }
  /** 沿著整群的外圍描邊 */
  private rim(g: Graphics, L: Lot[], out: number, color: number) {
    const S = new Set<string>(); for (const b of L) for (let j = 0; j < b.n; j++) for (let i = 0; i < b.n; i++) S.add(`${b.x + i},${b.y + j}`)
    for (const [w, c] of [[7, out], [4, color]] as const) { for (const k of S) { const [x, y] = k.split(',').map(Number) as [number, number]; for (const [a, d, x0, y0, x1, y1] of [[1, 0, 1, 0, 1, 1], [0, 1, 0, 1, 1, 1], [-1, 0, 0, 0, 0, 1], [0, -1, 0, 0, 1, 0]] as const) if (!S.has(`${x + a},${y + d}`)) g.moveTo(...this.px(x + x0, y + y0)).lineTo(...this.px(x + x1, y + y1)) } g.stroke({ width: w, color: c, cap: 'round' }) }
  }
  drawOver() {
    const g = this.over.clear(); this.linkL.removeChildren().forEach((q) => q.destroy()); const b = this.sim.blds.get(this.sel); if (!b) return
    const group = this.sim.group(b.id); if (group) this.rim(g, group.ids.map((i) => this.sim.blds.get(i)!), 0xfff9ea, 0xf0ae3c)
    if (!group) { this.poly(g, b.x, b.y, b.x + b.n, b.y + b.n).stroke({ width: 5, color: 0xfff9ea }); this.poly(g, b.x, b.y, b.x + b.n, b.y + b.n).stroke({ width: 2.5, color: 0xf0ae3c }) } const seen = new Map<string, number>()
    for (const [k, t] of this.links) { if (this.t - t > 45000) { this.links.delete(k); continue } const [s, d, it] = k.split(',') as [string, string, Item]; if (+s !== b.id && +d !== b.id) continue; const A1 = this.sim.blds.get(+s), B1 = this.sim.blds.get(+d); if (!A1 || !B1) continue; const pair = `${s},${d}`, o = seen.get(pair) ?? 0; seen.set(pair, o + 1)
      const p = this.px(A1.x + A1.n / 2, A1.y + A1.n / 2, this.tall(A1) * 0.7), q = this.px(B1.x + B1.n / 2, B1.y + B1.n / 2, this.tall(B1) * 0.7), mx = (p[0] + q[0]) / 2, my = Math.min(p[1], q[1]) - 34 - Math.abs(p[0] - q[0]) * 0.1 - o * 26, col = +s === b.id ? 0xf0ae3c : 0x3fa26b; if (!o) for (const [w, c] of [[8, 0xfff9ea], [4, col]] as const) g.moveTo(...p).quadraticCurveTo(mx, my, ...q).stroke({ width: w, color: c, cap: 'round' })
      const ix = mx * 0.5 + (p[0] + q[0]) * 0.25, iy = my * 0.5 + (p[1] + q[1]) * 0.25 - o * 14; g.circle(ix, iy, 17).fill(0xfff9ea).stroke({ width: 3, color: col }); const i = new Sprite(this.spr[`i_${it}`]!.t); i.anchor.set(0.5); i.scale.set(0.26); i.position.set(ix, iy); this.linkL.addChild(i) }
  }
  ghost(q: Ghost) {
    this.ghostL.removeChildren().forEach((c) => c.destroy({ children: true })); for (const id of this.hid) { const v = this.bv.get(id); if (v) { v.c.visible = true; if (v.sh) v.sh.visible = true } } this.hid = []; this.ghostN.clear(); const g = this.gridG.clear(); if (!q) return; const top = new Graphics(), s = this.sim
    const grid = (cx: number, cy: number, r: number, soil = 0) => { const R = Math.ceil(soil ? 22 : r) + 1, X = Math.floor(cx), Y = Math.floor(cy); for (let y = Y - R; y <= Y + R; y++) for (let x = X - R; x <= X + R; x++) { if (!this.geo.inside(x, y) || s.shut(x, y)) continue; const i = idx(x, y); if (soil && this.geo.soil[i] === soil && !s.occ[i] && !s.road[i]) this.poly(g, x + 0.04, y + 0.04, x + 0.96, y + 0.96).fill({ color: 0xf0ae3c, alpha: 0.42 }); else if (Math.hypot(x - cx, y - cy) <= r && !s.occ[i] && !this.geo.fix[i] && !s.road[i]) this.poly(g, x, y, x + 1, y + 1).stroke({ width: 1, color: 0xffffff, alpha: 0.4 }) } }
    if (q.k === 'set') {
      const c = q.ok ? 0x3fa26b : 0xc6492f, f = q.set[0]!, L: Container[] = [], join = q.ok ? q.join : null, own = new Set(q.set.map((b) => b.id)), lots = join ? join.lots : [], doors = join ? s.doors(lots) : []; grid(f.x + f.n / 2, f.y + f.n / 2, 6, DEFS[f.kind].soil)
      for (const b of q.set) this.poly(top, b.x, b.y, b.x + b.n, b.y + b.n).fill({ color: c, alpha: 0.4 }).stroke({ width: 3, color: c })
      // 預覽融合後的樣子：連同會一起變化的鄰居都先換成新造型
      const show = [...q.set, ...(lots.filter((b) => !own.has(b.id)) as Shade[])], hide = (id: number) => { const v = this.bv.get(id); if (v) { v.c.visible = false; if (v.sh) v.sh.visible = false; this.hid.push(id) } }
      for (const b of show) { hide(b.id); const m = join && lots.some((o) => o.id === b.id) ? merged(b, join.c, lots, doors) : b.kind === 'house' ? alone(b) : null, o = m ? this.stack(m) : this.body(b.kind, b.floors as FloorKind[], true); o.position.set(...this.px(b.x + b.n / 2, b.y + b.n / 2)); o.zIndex = b.x + b.n / 2 - b.y - b.n / 2; o.alpha = own.has(b.id) ? 0.85 : 0.95; if (!q.ok) o.tint = 0xff9a86; L.push(o) }
      this.ghostL.addChild(top, ...L.sort((p, o) => p.zIndex - o.zIndex)); if (join) { const e = new Graphics(); this.rim(e, lots, 0xfff9ea, 0x3fa26b); this.ghostL.addChild(e) }
    }
    else if (q.k === 'road') { const e = q.path[q.path.length - 1]; if (e !== undefined) grid(xOf(e), yOf(e), 5); for (const i of q.path) this.tile(top, i, q.ok ? 0xf0ae3c : 0xc6492f, this.ghostN); this.ghostL.addChild(top) }
    else { this.poly(top, Math.min(q.x0, q.x1), Math.min(q.y0, q.y1), Math.max(q.x0, q.x1) + 1, Math.max(q.y0, q.y1) + 1).fill({ color: 0xc6492f, alpha: 0.35 }).stroke({ width: 3, color: 0xc6492f }); this.ghostL.addChild(top) }
  }
  /** 街道的提示格：深色外框、白邊、實心底色，在草地、礦地和夜裡都看得清楚 */
  private tile(g: Graphics, i: number, color: number, glow: Graphics) { const x = xOf(i), y = yOf(i); this.poly(g, x + 0.04, y + 0.04, x + 0.96, y + 0.96).fill({ color, alpha: 0.8 }).stroke({ width: 6, color: 0x1d3f42, alpha: 0.75 }); this.poly(g, x + 0.08, y + 0.08, x + 0.92, y + 0.92).stroke({ width: 3, color: 0xfff9ea }); this.poly(glow, x + 0.04, y + 0.04, x + 0.96, y + 0.96).fill({ color }).stroke({ width: 3, color: 0xfff9ea }) }
  /** 畫面上這一點是哪一棟的泡泡 */
  bubbleAt(px: number, py: number): number { for (const [id, v] of this.bv) if (v.bub) { const r = v.bub.getBounds(); if (px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height) return id } return 0 }
  /** 快塌或塌掉的街道、來訪的行商上面的牌子，不管被什麼擋住都看得到 */ private sign: Container | null = null; private signK = ''; private signAt: [number, number] = [0, 0]
  private warn() {
    const e = this.sim.board.event, soon = !!e && e.soon > 0, k = e?.t === 'break' ? `${e.cell},${soon}` : e?.t === 'trader' && !soon ? 'trader' : ''; if (k === this.signK) return; this.signK = k; this.sign?.destroy({ children: true }); this.sign = null; if (!e || !k) return
    const man = k === 'trader'; this.signAt = man ? [TRADER[0], TRADER[1]] : [xOf(e.cell) + 0.5, yOf(e.cell) + 0.5]; const col = man ? 0x2f7d6b : soon ? 0x9a5d08 : 0xc6492f, x = new Text({ text: tr(man ? 'd.trader' : soon ? 'd.loose' : 'd.broken'), style: { fontFamily: 'PF, sans-serif', fontWeight: '800', fontSize: 14, fill: 0xffffff } }), w = x.width + 24, p = new Graphics(); p.moveTo(-7, -9).lineTo(0, 0).lineTo(7, -9).fill(col).roundRect(-w / 2, -37, w, 29, 10).fill(col).stroke({ width: 2, color: 0xfff9ea }); x.anchor.set(0.5); x.position.set(0, -22.5); this.sign = new Container(); this.sign.addChild(p, x); this.bubL.addChild(this.sign)
  }
  /** 完工預覽：不畫缺料、堆滿這些提示，拉遠時也不貼分區名牌 */ clean = false
  /** 居民面板開著：缺東西的民宅頭上標出來 */ homes = false
  private bubbles() {
    if (this.clean) return; this.warn(); const s = this.sim, cut = new Map(s.issues().map((q) => [q.b, q])); if (s.big && this.cam.z > 0.5) { let n = 40; for (const id of this.bv.keys()) { const b = s.blds.get(id); if (!b || dock(b) || b.kind === 'hall') continue; const q = s.trouble(b); if (q) cut.set(id, q); if (!n--) break } } const g = this.hintG.clear(); this.hintN.clear(); let shown = 0
    // 建議鋪的格子：前幾個委託一直顯示，之後選到那棟才顯示
    for (const q of cut.values()) if (q.path.length && (s.order < 4 || q.b === this.sel || q.at === this.sel || q.to === this.sel) && shown++ < 3) for (const i of q.path) this.tile(g, i, 0xf0ae3c, this.hintN)
    for (const [id, v] of this.bv) {
      const b = s.blds.get(id); if (!b || b.kind === 'hall') continue; if (dock(b)) { v.bub?.destroy({ children: true }); v.bub = null; continue }
      // 整群共用出入口，泡泡掛在第一棟就好
      let q = b.kind !== 'house' || (s.group(b.id)?.id ?? b.id) === b.id ? cut.get(b.id) : undefined; if (q && q.k !== 'road' && s.broken >= 0) q = undefined; let k = ''; if (q) k = `!${q.k},${q.item ?? ''}`; else if (b.kind === 'house') { if (this.homes && s.folk.counts(b)) k = !b.inv.food ? 'food' : !b.inv.goods ? 'goods' : '' } else { const m = b.work.find((w) => w.st === 1 && w.miss), full = b.work.some((w) => w.st === 2); if (m) k = m.miss!; else if (full && b.work.every((w) => w.st !== 0)) { const j = s.jam(b); k = j?.k === 'store' ? `#${j.i}` : j ? 'ok' : 'full' } }
      v.bad = k ? v.bad + 400 : 0; if (k && v.bad < (q ? 900 : b.kind === 'house' ? 0 : 3000)) k = v.bub ? k : ''; if (k === v.bk) continue; v.bk = k; v.bub?.destroy({ children: true }); v.bub = null; if (!k || k === 'ok') continue
      const c = new Container(), item = q ? q.item : k[0] === '#' ? (k.slice(1) as Item) : null, col = q ? 0xc6492f : 0x9a5d08; if ((q && b.kind !== 'house') || k[0] === '#') { const x = new Text({ text: q ? tr(`d.${q.k}`, { i: `@i.${q.item}` }) : tr('d.store'), style: { fontFamily: 'PF, sans-serif', fontWeight: '800', fontSize: 14, fill: 0xffffff } }), w = x.width + (item ? 46 : 24), p = new Graphics(); p.moveTo(-7, -9).lineTo(0, 0).lineTo(7, -9).fill(col).roundRect(-w / 2, -37, w, 29, 10).fill(col).stroke({ width: 2, color: 0xfff9ea }); x.anchor.set(0.5); x.position.set(item ? 11 : 0, -22.5); c.addChild(p, x); if (item) { const i = new Sprite(this.spr[`i_${item}`]!.t); i.anchor.set(0.5); i.scale.set(0.25); i.position.set(-w / 2 + 18, -22.5); c.addChild(i) } }
      else { const bg = new Sprite(this.bubT[q ? 2 : k === 'full' ? 1 : 0]!); bg.anchor.set(0.5, 1); bg.scale.set(0.5); c.addChild(bg); if (!q && k !== 'full') { const i = new Sprite(this.spr[`i_${k}`]!.t); i.anchor.set(0.5); i.scale.set(0.31); i.y = -30; c.addChild(i) } } v.bub = c; this.bubL.addChild(c)
    }
  }

  // ---------- 每幀 ----------
  private frame(dt: number) { const t = performance.now(); this.draw(dt); this.perf.frame(this.app.ticker.elapsedMS, performance.now() - t) }
  private draw(dt: number) {
    this.t += dt; this.onFrame(dt); this.flying(dt); this.stream(); this.zoning(); this.hintG.alpha = this.lowMotion ? 1 : 0.86 + Math.sin(this.t / 260) * 0.14; this.hintN.alpha = this.hintG.alpha * this.night * 0.55; this.ghostN.alpha = this.night * 0.45; for (let k = this.flashes.length - 1; k >= 0; k--) { const f = this.flashes[k]!; f.t += dt / 380; f.g.alpha = 1 - f.t; if (f.t >= 1) { f.g.destroy(); this.flashes.splice(k, 1) } } if (this.sim.topo !== this.topo || this.sim.order * 10 + this.sim.tier !== this.stage) this.rebuild(); this.carriers(dt); this.stand(); this.fair.update(this.sim); this.fair.wave(this.spr.s_shang9!.t, this.spr.s_shang8!.t, this.t); this.traffic(); this.stroll(dt); this.gondolas(dt); this.alive(dt); const s = this.sim, c = this.cam
    if ((this.bubAt += dt) > 400) { this.bubAt = 0; this.bubbles() } if (this.sel && (this.linkAt += dt) > 700) { this.linkAt = 0; this.drawOver() }
    if (s.order > 1) { const a = this.spr[`spin_${Math.floor(this.t / 90) % 8}`]!; this.spin.texture = a.t; this.spin.anchor.set(a.ax, a.ay) }
    for (const v of this.bv.values()) if (v.pop < 1) { v.pop = Math.min(1, v.pop + dt / 420); const p = v.pop, e = 1 + Math.sin(p * Math.PI * 2.4) * 0.14 * (1 - p); v.c.scale.set(2 - e, e) }
    for (const [id, v] of this.bv) { if (v.c.alpha < 1) v.c.alpha = Math.min(1, v.c.alpha + dt / 260); if (!v.show) continue; const e = v.show.tick(dt), b = s.blds.get(id); if (b && e === 'dust') this.puffAt(v.c.x, v.c.y, 4); else if (b && e === 'spark') this.sparkle(v, b.n * 70, 30 + this.tall(b) * HZ); if (v.show.done) v.show = null }
    for (let k = this.hops.length - 1; k >= 0; k--) { const h = this.hops[k]!; h.t += dt / 620; if (h.t < 0) continue; h.s.visible = true; if (h.t >= 1) { h.s.destroy(); this.hops.splice(k, 1); continue } h.s.position.set(h.a[0] + (h.b[0] - h.a[0]) * h.t, h.a[1] + (h.b[1] - h.a[1]) * h.t - Math.sin(h.t * Math.PI) * 20); h.s.alpha = Math.min(1, (1 - h.t) * 5) }
    if (!this.lowMotion) {
      for (const q of this.clouds.children) { q.x += dt * 0.012; if (q.x > 3500) q.x = -2200 }
      if (c.z > 0.42) for (const [id, v] of this.bv) {
        const b = s.blds.get(id); if (!b) continue; const home = b.kind === 'house', ch = home || s.recipe(b.id) ? v?.smoke : CHIM[b.kind], big = b.kind === 'smelt'; if (!ch?.length || (!home && !b.work.some((w) => w.on))) continue; v.puff += dt / (big ? 380 : 1500); if (v.puff <= 1 || this.puffs.length >= 260) continue
        v.puff = Math.random() * 0.3; const o = ch[Math.floor(Math.random() * ch.length)]!, [x, y] = this.px(b.x + b.n / 2 + o[0], b.y + b.n / 2 + o[1], (ch === v.smoke ? 0 : 0.1 + b.floors.length * FH) + o[2]), p = new Sprite(this.soft); p.anchor.set(0.5); p.position.set(x, y); p.scale.set(0.1); this.fx.addChild(p); this.puffs.push({ s: p, life: 0, vx: 7 + Math.random() * 7, vy: big ? -24 : -15, k: big ? 2 : 3, r: big ? 2600 : 3000 })
      }
      if (s.order > 4 && Math.random() < dt / 2600) { const [x, y] = this.px(16 + Math.random() * 8, 17 + Math.random() * 4, 3.4); this.confetti(x, y, 26) }
    }
    for (let k = this.puffs.length - 1; k >= 0; k--) { const p = this.puffs[k]!; p.life += dt / p.r; if (p.life >= 1) { p.s.destroy(); this.puffs.splice(k, 1); continue } p.s.x += (p.vx * dt) / 1000; p.s.y += (p.vy * dt) / 1000; if (p.k === 4) { const q = Math.max(0, Math.sin(p.life * Math.PI)); p.s.scale.set(q * 0.55); p.s.rotation += dt * 0.002 } else if (p.k === 1) { p.vy += dt * 0.22; p.vx *= 0.985; p.s.rotation += dt * 0.008; p.s.alpha = Math.min(1, (1 - p.life) * 3) } else { p.s.scale.set((p.k ? (p.k === 3 ? 0.1 : 0.15) : 0.45) + p.life * (p.k === 3 ? 0.4 : 0.75)); p.s.alpha = (p.k === 3 ? 0.55 : 0.7) * (1 - p.life) } }
    // 點亮街道之後才有夜晚
    this.dayT += (s.board.clock - this.clockAt) * 50; this.clockAt = s.board.clock; const T = (this.dayT / 1000) % 260, n = s.order > 0 ? Math.max(0, Math.min(1, (T - 170) / 14, (252 - T) / 8)) : 0; this.night = n; this.dark.visible = this.glowW.visible = n > 0.01
    if (n > 0.01) { this.dark.clear().rect(0, 0, this.w, this.h).fill({ color: 0x182754, alpha: n * (this.lowMotion ? 0.23 : 0.38) }); this.lampGlow.alpha = this.lampGlow2.alpha = n; this.bldGlow.alpha = n * 0.5 }
    this.fine.tick(dt, (id) => !!s.blds.get(id)?.work.some((w) => w.on))
    const res = this.app.renderer.resolution, X = Math.round((this.w / 2 - c.x * c.z) * res) / res, Y = Math.round((this.h / 2 - c.y * c.z) * res) / res, bs = Math.max(0.75, Math.min(1.1, c.z)), bob = this.lowMotion ? 0 : Math.sin(this.t / 300) * 2
    for (const W of [this.world, this.glowW]) { W.scale.set(c.z); W.position.set(X, Y) }
    for (const [id, v] of this.bv) if (v.bub) { const b = s.blds.get(id); if (!b) continue; const q = this.toScreen(b.x + b.n / 2, b.y + b.n / 2, this.tall(b)); v.bub.position.set(q.x, q.y + bob); v.bub.scale.set(bs) }
    this.marks.update(s); this.marks.tick(this.t, this.lowMotion, X, Y, c.z, bs)
    if (this.sign) { const q = this.toScreen(...this.signAt, this.signK === 'trader' ? 1.1 : 0.5); this.sign.position.set(q.x, q.y + bob); this.sign.scale.set(bs) }
    if (this.moved) { this.moved = false; this.view(); this.onView() }
  }
  hasLink(b: Bld): { other: number; item: Item; out: boolean }[] { const L = []; for (const k of this.links.keys()) { const [s, d, it] = k.split(',') as [string, string, Item]; if (+s === b.id) L.push({ other: +d, item: it, out: true }); else if (+d === b.id) L.push({ other: +s, item: it, out: false }) } return L }
}
export type { Craft }

