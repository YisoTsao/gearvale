import { Scene, type Ghost, type Person, type Shade } from '../render/scene'
import { DECORS } from '../sim/decor'
import { DEFS, MARKS, PORTS, USES, HOUSE_INGOTS, STATION_TUBES, type Item, type Kind } from '../sim/data'
import { CH, WX, WY, ckAt, ckx, cky, idx, xOf, yOf } from '../sim/map'
import { ORDERS, okey } from '../sim/orders'
import { HILL, WIDE, areaTier } from '../sim/hall'
import type { Focus, Gift } from '../sim/board'
import { DEMO, FULL, SHOWN, demo } from '../render/fine'
import type { MarkId } from '../sim/marks'
import { line } from '../sim/cast'
import { spin, type Sim, type Bld, type Save, type Spot } from '../sim/sim'
import { detect, msg, setLang, tm, type Lang, type Msg } from '../i18n'
import { sound } from './audio'
import { claimWriter, keepBad, readSet, readSetSync, readSlots, writeSave, writeSet, type Settings } from './storage'
import { reward, say, markUp, toast, ui, type Tab, type Tool } from './store'
import { World, type CityId, type SiteId, type WorldEv } from '../sim/world'
import { TEND, TOWER, finish, fullWorld, tend } from '../sim/full'
import { NAMES, type PolicyId, type Zone } from '../sim/zone'

export const TOOLS: { tool: NonNullable<Tool>; key: string }[] = [{ tool: { k: 'road' }, key: '1' }, ...(['mine', 'smelt', 'gear', 'tube', 'rubber', 'tire', 'bike', 'house'] as const).map((kind, i) => ({ tool: { k: 'bld' as const, kind }, key: String(i + 2) }))]
/** 礦山開放後多出來的工具 */
export const MT_TOOLS: typeof TOOLS = ([['station', '0'], ['copper', 'C'], ['wire', 'V'], ['cabin', 'B']] as const).map(([kind, key]) => ({ tool: { k: 'bld' as const, kind }, key }))
/** 居民開口之後多出來的工具 */
export const FOLK_TOOLS: typeof TOOLS = ([['garden', 'Y'], ['shop', 'U']] as const).map(([kind, key]) => ({ tool: { k: 'bld' as const, kind }, key }))
/** 過橋之後多出來的工具 */
export const WILD_TOOLS: typeof TOOLS = ([['depot', 'T'], ['farm', 'F'], ['inn', 'I'], ['lab', 'L']] as const).map(([kind, key]) => ({ tool: { k: 'bld' as const, kind }, key }))
/** 工具變多之後分成幾類 */
export const TABS: Record<Exclude<Tab, 'deco'>, Kind[]> = { make: ['mine', 'smelt', 'gear', 'tube', 'rubber', 'tire', 'bike', 'copper', 'wire', 'cabin', 'farm', 'lab'], live: ['house', 'garden', 'shop', 'inn'], move: ['station', 'depot', ...PORTS], mark: [...MARKS, 'wonder'] }
export const tabTools = (tab: Tab): typeof TOOLS => { const all = toolsNow(); if (tab === 'deco') return [all[0]!, ...DECORS.map((d) => ({ tool: { k: 'deco' as const, d }, key: '' }))]; return [all[0]!, ...TABS[tab].filter((kind) => (kind !== 'station' && kind !== 'garden' && kind !== 'shop') || game.sim.geo.home).map((kind) => all.find((q) => q.tool.k === 'bld' && q.tool.kind === kind) ?? { tool: { k: 'bld' as const, kind }, key: '' })] }
/** 分區的名字：玩家取的，或名稱庫裡的 */
export const zoneKey = (z: Pick<Zone, 'id' | 'use' | 'name'>) => z.name || `@z.${z.use}.${(z.id - 1) % NAMES}`
export const toolsNow = () => { const s = game.sim; return [...TOOLS, ...(s.folk.open ? FOLK_TOOLS : []), ...(s.hill ? MT_TOOLS.filter((q) => q.key !== '0' || game.sim.geo.home) : []), ...(s.wide ? WILD_TOOLS : [])] }
type P2 = [number, number]
import { valleyTrial } from '../sim/trial'
export class Game {
  readonly trial = new URLSearchParams(location.search).get('valley') === '1'
  scene = new Scene(); world = World.fresh(); /** 正在看的城市 */ get sim(): Sim { return this.world.sim } private acc = 0; private uiAt = 0
  private ptr = new Map<number, { x: number; y: number; x0: number; y0: number; pan: boolean; moved: boolean; b: number }>(); private hover: P2 | null = null; private drag: P2 | null = null; private anchor: P2 | null = null; private plan: (() => Msg | null) | null = null; private fresh: P2[] = []; private prefs: Settings = { ver: 1 }; private hold = false; private busy: Promise<boolean> | null = null; private was: { o: number; ok: boolean[] } = { o: -1, ok: [] }; private keys = new Set<string>(); private pinch = 0; /** 下一棟的朝向 */ private rot = 0

  async start(el: HTMLElement) {
    const early = readSetSync(); this.usePrefs(early ?? { ver: 1 }); if (!early) { const late = await readSet(); if (late) this.usePrefs(late) }
    const mine = this.trial || SHOWN || (await claimWriter(() => void this.takeOver())); if (!mine) ui.setState({ other: 'busy' }); const old = this.trial ? new World(valleyTrial()) : SHOWN ? null : await this.restore(); if (old) this.world = old; else if (FULL) this.world = fullWorld()
    this.scene.lowMotion = ui.getState().lowMotion; this.scene.trade = this.world; this.scene.wonder = this.world.phase; this.scene.clean = FULL; await this.scene.init(el, this.sim, (p) => ui.setState({ load: p })); this.scene.zoneName = (z) => tm(msg('z.label', { n: zoneKey(z), u: `@u.${z.use}` })); this.scene.onFrame = (dt) => this.tick(dt); this.home(); if (DEMO) { demo(this.scene); this.scene.center(9, 9, 1) } this.input(this.scene.app.canvas)
    setInterval(() => void this.save(), 20000); setInterval(() => { if (ui.getState().saveErr) void this.save() }, 5000)
    document.addEventListener('visibilitychange', () => { sound.hold(document.hidden); if (document.hidden) void this.save() }); for (const k of ['pointerdown', 'keydown'] as const) addEventListener(k, () => sound.wake(), true)
    addEventListener('beforeunload', (e) => { if (ui.getState().saveErr) e.preventDefault() }); ui.setState({ ready: true, intro: !old && !ui.getState().gate && !SHOWN })
  }
  // ---------- 設定 ----------
  private usePrefs(p: Settings) { this.prefs = p; const l = p.lang ?? detect(), u = ui.getState(), v = { lang: l, lowMotion: p.low ?? u.lowMotion, quick: p.quick ?? false, music: p.music ?? true, sfx: p.sfx ?? true }; setLang(l); sound.music = v.music; sound.sfx = v.sfx; sound.apply(); this.scene.lowMotion = v.lowMotion; this.scene.quick = v.quick; ui.setState(v) }
  setPref(p: Partial<Settings>) { this.usePrefs({ ...this.prefs, ...p }); void writeSet(this.prefs); void this.save(); if (p.lang) this.scene.relabel() }
  setLang(l: Lang) { this.setPref({ lang: l }) }
  home() { const s = this.scene; s.center(s.h > s.w ? 18 : 16, 17, s.w < 900 ? (s.h > s.w ? 0.62 : 0.55) : Math.min(1, s.w / 1500)) }
  look(x: number, y: number) { this.scene.center(x, y, Math.max(this.scene.minZ, 0.5)) }
  hill() { this.scene.center(-20, 18, Math.max(this.scene.cam.z, 0.55)) }
  /** 過橋看新大陸 */
  wild() { this.scene.center(WX + 14, 20, Math.min(0.7, Math.max(this.scene.cam.z, 0.5))) }
  /** 完工預覽：看展覽塔 */
  tower() { this.scene.center(TOWER.x + 2, TOWER.y + 2, 0.9) }
  /** 完工預覽：拉到最遠，看整座城市 */
  whole() { const s = this.scene, x = this.sim.geo.home ? 150 : 136; s.center(x, 4, s.minZ) }
  // ---------- 分區 ----------
  /** 分區圖：每一區的範圍和名字 */
  zoneMap(on = !ui.getState().zmap) { this.sim.zones(true); this.select(0); ui.setState({ zmap: on }); this.scene.zoneMap = on; if (on) this.setTool(null) }
  pickZone(id: number, go = false) { const z = this.sim.zone(id); if (!z) return; this.select(0); ui.setState({ zone: id }); this.scene.zoneSel = id; if (go) { const b = this.sim.blds.get(z.ids[z.ids.length >> 1]!); if (b) this.scene.center(b.x + b.n / 2, b.y + b.n / 2) } }
  setZone(p: { name?: string; policy?: PolicyId }) { this.sim.setZone(ui.getState().zone, p); if (p.policy) { sound.play('tick'); this.scene.touch() } this.bump() }
  buildMark() { const z = this.sim.zone(ui.getState().zone); if (z) { const id = z.id; this.setTool({ k: 'bld', kind: USES[z.use].mark }); this.scene.zoneSel = id } }
  /** 選一塊還沒開墾的地 */
  pickLand(k: number) { this.select(0); ui.setState({ land: k + 1 }); this.scene.lot(k) }
  openLand() { const k = ui.getState().land - 1; if (k < 0) return; if (this.act(this.sim.openLand(k), msg('t.opened'))) { sound.play('order'); this.select(0); this.scene.flash(WX + ckx(k) * CH, WY + cky(k) * CH, CH, 0xfff2c8); void this.save() } }
  private tick(dt: number) {
    const v = ui.getState(); this.acc += dt * (v.intro || v.gate ? 0 : v.speed); let n = 0; const t0 = performance.now(); while (this.acc >= 50 && n++ < 16) { this.acc -= 50; this.world.step(); if (FULL && this.world.tick % TEND === 0) tend(this.world) } if (n) this.scene.perf.sim = (performance.now() - t0) / n; if (n >= 16) this.acc = 0; this.flush(); this.follow(dt)
    if ((this.uiAt += dt) > 200) { this.uiAt = 0; this.bump() }
    const K = this.keys; if (K.size) { this.scene.stay(); const q = dt * 1.1; this.scene.pan((K.has('a') || K.has('arrowleft') ? q : 0) - (K.has('d') || K.has('arrowright') ? q : 0), (K.has('w') || K.has('arrowup') ? q : 0) - (K.has('s') || K.has('arrowdown') ? q : 0)) }
  }
  // ---------- 和鎮民說話 ----------
  private man: Person | null = null; private said = 0; private hush = 0; /** 對話泡泡的元素，每一格跟著人移動 */ bubble: HTMLElement | null = null
  talk(p: Person | null) { this.man = p; if (!p) { if (ui.getState().talk) ui.setState({ talk: null }); this.scene.talkAt(null); return } sound.play('tick'); this.select(0); this.hush = 5200; const n = this.said++; ui.setState({ talk: { who: p.who, k: line(p.who, this.sim.order, this.sim.geo.home, p.id + n), id: n } }) }
  /** 泡泡跟著人走，不超出畫面 */
  private follow(dt: number) { if (!this.man) return; const q = this.scene.talkAt(this.man), e = this.bubble; if (!q || (this.hush -= dt) < 0) { this.talk(null); return } if (e) { const w = e.offsetWidth / 2 + 8, x = Math.max(w, Math.min(this.scene.w - w, q.x)); e.style.transform = `translate(${Math.round(x)}px,${Math.round(Math.max(e.offsetHeight + 12, q.y))}px) translate(-50%,-100%)`; e.style.setProperty('--tip', `${Math.round(q.x - x)}px`) } }
  private flush() {
    const V = this.world.ev; if (V.length) { this.world.ev = []; this.news(V) }
    const E = this.sim.ev; if (!E.length) return; this.sim.ev = []; this.scene.events(E)
    for (const e of E) if (e.t === 'got') sound.play('got'); else if (e.t === 'news') { toast(e.m); sound.play(e.good ? 'order' : 'tick'); const j = ui.getState().job; if (j && !this.sim.board[j]) ui.setState({ job: '' }) } else if (e.t === 'folk') { toast(msg('n4.want')); sound.play('order'); ui.setState({ folkNew: true }) } else if (e.t === 'mark') { markUp(e.m, e.g); this.scene.seeMark(e.m, true); sound.play('order'); ui.setState({ job: '' }); void this.save() } else if (e.t === 'zone') { if (e.up) { const z = this.sim.zone(e.id); if (z) { say('z.new', { z: zoneKey(z) }); sound.play('order') } } else if (e.use) say('z.gone', { z: zoneKey({ id: e.id, use: e.use, name: e.name ?? '' }) }) } else if (e.t === 'order') { reward(e.i); sound.play('order'); void this.save(); if (e.i === 4 || e.i === ORDERS.length - 1) setTimeout(() => ui.setState({ finale: true }), 6800); if (!ui.getState().tool && !this.ptr.size) { const st = this.sim.lines[0] && this.sim.blds.get(this.sim.lines[0].b); this.scene.tour(...(e.i === 6 && st ? [st.x + 1, st.y + 1] as const : e.i === 8 ? [-9, 18] as const : [19, 19] as const)) } }
  }
  /** 測試用：快轉 */
  fast(sec: number) { for (let i = 0; i < sec * 20; i++) this.world.step(); this.flush(); this.bump() }
  bump() { ui.setState((s) => ({ rev: s.rev + 1 })); if (ui.getState().sel && !this.sim.blds.has(ui.getState().sel)) this.select(0); if (ui.getState().zone && !this.sim.zone(ui.getState().zone)) this.select(0); this.steps() }
  /** 做好的步驟被拆掉時，退回並提醒 */
  private steps() { const i = this.sim.order, o = ORDERS[i]; if (!o) return; const ok = o.steps.map((q) => q.ok(this.sim)); if (this.was.o === i) { const k = ok.findIndex((v, j) => !v && this.was.ok[j] && !o.steps[j]!.live); if (k >= 0 && this.sim.broken < 0) toast(msg('o.back', { s: `@${okey(i, k)}` }), true) } this.was = { o: i, ok } }

  // ---------- 存檔 ----------
  /** 讀出最新的一份。讀不到或打不開時開啟對話框讓玩家決定，絕不自己清空 */
  private async restore(): Promise<World | null> {
    let L; try { L = await readSlots() } catch { ui.setState({ gate: 'read' }); return null }
    for (const [k, q] of L.entries()) try { if (q.bad) throw 0; const o = JSON.parse(q.slot.json) as Save, s = World.load(o); if (k) { await keepBad(L[0]!.slot.json); toast(msg('s.backup'), true) } if (o.set && Object.keys(this.prefs).length < 2) this.usePrefs({ ...(o.set as Partial<Settings>), ver: 1 }); ui.setState({ savedAt: q.slot.at }); return s } catch { /* 換下一份 */ }
    if (L.length) ui.setState({ gate: 'bad' }); return null
  }
  private swap(w: World) { this.world = w; this.enter() }
  /** 換成目前這座城市的畫面 */
  private enter() { this.talk(null); ui.setState({ job: '' }); this.select(0); this.setTool(null); if (ui.getState().zmap) this.zoneMap(false); this.was.o = -1; this.scene.trade = this.world; this.scene.wonder = this.world.phase; this.scene.reset(this.sim); this.home() }
  // ---------- 世界地圖 ----------
  /** 打開世界地圖。port 是正要從哪個港站開航線 */
  atlas(on = !ui.getState().atlas, port = 0) { if (on && !this.world.open) return; this.setTool(null); this.select(0); if (on && ui.getState().zmap) this.zoneMap(false); ui.setState({ atlas: on, site: port ? '' : this.world.cur, port: port ? `${this.world.cur}:${port}` : '' }) }
  /** 到另一座城市；原本那座會繼續運作 */
  visit(id: CityId) { ui.setState({ atlas: false }); if (id === this.world.cur) return; const c = FULL && this.world.city(id); if (c) { finish(c.sim); this.world.rules() } this.world.view(id); this.enter(); sound.play('tick'); void this.save() }
  settle(id: CityId) { if (this.act(this.world.startCity(id), msg('r.sent'))) { sound.play('order'); void this.save() } }
  route(from: CityId, port: number, to: SiteId, item: Item) { if (this.act(this.world.addRoute(from, port, to, item), msg('r.opened'))) { sound.play('build'); ui.setState({ port: '' }) } }
  unroute(id: number) { this.world.delRoute(id); say('r.closed'); sound.play('del'); this.bump() }
  pauseRoute(id: number) { const r = this.world.routes.find((q) => q.id === id); if (r) { r.on = !r.on; sound.play('tick'); this.bump() } }
  private news(L: WorldEv[]) {
    for (const e of L) if (e.t === 'tier') { this.select(0); ui.setState({ stage: e.n }); setTimeout(() => ui.setState((s) => (s.stage === e.n ? { stage: 0 } : {})), 10000); sound.play('order'); void this.save(); if (this.world.cur === 'home') { if (e.n === HILL) setTimeout(() => this.hill(), 2500); else if (e.n === WIDE) setTimeout(() => this.wild(), 2500); else if (e.n === 2) this.scene.tour(33, 20) } } else if (e.t === 'city') { say('r.city', { c: `@v.${e.id}` }); sound.play('order'); void this.save() } else if (e.t === 'deal') { say('r.dealOk', { c: `@v.${e.id}`, i: `@i.${e.item}`, n: e.n }); sound.play('got') }
      else if (e.t === 'feat') { say('ft.new', { f: `@ft.${e.id}` }); sound.play('order'); void this.save() }
      else if (e.t === 'wonder') { this.scene.wonder = this.world.phase; this.scene.touch(); say('r.wonder', { n: e.n }); sound.play('order'); void this.save(); if (e.n >= 3) setTimeout(() => ui.setState({ finale: true, won: true, atlas: false }), 5000) }
  }
  async retryRead() { ui.setState({ gate: null }); const s = await this.restore(); if (s) { this.hold = false; this.swap(s); ui.setState({ intro: false, saveErr: false }) } else if (!ui.getState().gate) ui.setState({ intro: true }) }
  /** 讀不到存檔也想先玩：這段期間不寫入，免得蓋掉先前的小鎮 */
  playUnsaved() { this.hold = true; ui.setState({ gate: null, intro: true, saveErr: true }) }
  async keepAndNew() { try { const L = await readSlots(); if (L[0]) await keepBad(L[0].slot.json) } catch { /* 讀不到就沒有東西可留 */ } this.hold = false; ui.setState({ gate: null, intro: true }) }
  async keepCurrent() { this.hold = false; ui.setState({ gate: null }); await this.save() }
  /** 另一個分頁關掉了：如果它沒有存過更新的進度，就換這裡存 */
  private async takeOver() { try { const L = await readSlots(); ui.setState({ other: !L[0] || L[0].slot.at <= ui.getState().savedAt ? '' : 'newer' }) } catch { ui.setState({ other: '' }) } }
  save(force = false): Promise<boolean> { const run = () => this.write(force); return (this.busy = (this.busy ?? Promise.resolve(true)).then(run, run)) }
  private async write(force: boolean): Promise<boolean> {
    const u = ui.getState(); if (this.trial || SHOWN || u.other || u.gate || (!force && (!u.ready || u.intro))) return false
    try {
      if (this.hold) { const L = await readSlots(); if (L.length) { ui.setState({ gate: 'found' }); return false } this.hold = false }
      const at = await writeSave(JSON.stringify({ ...this.world.save(), set: { ...this.prefs } })); if (ui.getState().saveErr) say('s.back'); ui.setState({ savedAt: at, saveErr: false }); return true
    } catch { if (!ui.getState().saveErr) sound.play('err'); ui.setState({ saveErr: true }); return false }
  }
  async reset() { if (this.trial || FULL) { location.reload(); return } this.swap(World.fresh()); this.scene.dayT = 0; ui.setState({ intro: true, finale: false, reward: null, talk: null }); await this.save(true) }

  // ---------- 工具 ----------
  setTool(t: Tool) { if (FULL && t && t.k !== 'move') return; const no = t?.k === 'bld' && this.sim.lock(t.kind); if (no) { this.fail(no); if (!ui.getState().tool) return; t = null } this.fresh = []; this.rot = 0; this.anchor = this.drag = null; this.plan = null; ui.setState({ tool: t, pending: null }); if (t) { this.select(0); this.talk(null) } if (t?.k === 'bld') { const e = this.sim.short(t.kind); if (e) this.fail(e) } this.hover = ui.getState().touch && this.drops(t) ? this.scene.tileAt(this.scene.w / 2, this.scene.h * 0.42) : null; this.refresh() }
  select(id: number) { const b = this.sim.blds.get(id); ui.setState({ sel: b ? id : 0, fuse: -1, land: 0, zone: 0 }); this.scene.zoneSel = 0; this.scene.ghost(null); this.scene.lot(-1); this.scene.select(b ? id : 0) }
  fail(e: Msg) { toast(e, true); sound.play('err') }
  private act(e: Msg | null, ok?: Msg) { if (e) this.fail(e); else if (ok) toast(ok); this.bump(); this.refresh(); return !e }
  undo() { this.act(this.sim.undo(), msg('t.undone')) }
  redo() { this.act(this.sim.redo(), msg('t.redone')) }
  /** 點一下就放下的工具：建造與搬移 */
  private drops(t: Tool) { return t?.k === 'bld' || t?.k === 'move' || t?.k === 'deco' }
  /** 手上的東西能不能轉向 */
  canTurn() { const t = ui.getState().tool; return t?.k === 'move' ? t.ids.length > 1 || t.ids.every((i) => { const b = this.sim.blds.get(i); return b && this.sim.turns(b.kind) }) : t?.k === 'bld' && this.sim.turns(t.kind) }
  /** 轉向：拿著建築就轉手上的，否則轉選取的那棟 */
  turn() { const { tool, sel } = ui.getState(); if (tool) { if (this.canTurn()) { this.rot = (this.rot + 1) & 3; sound.play('tick'); this.refresh() } } else if (sel) { const e = this.sim.rotateAll(sel); this.act(e); if (!e) sound.play('tick') } }
  /** 拿起來，點到新位置才會真的搬；融合後的民宅整棟一起搬 */
  moveSel() { const b = this.sim.blds.get(ui.getState().sel); if (!b) return; if (b.kind === 'hall') { this.fail(msg('e.hallMove')); return } this.setTool({ k: 'move', ids: this.sim.members(b.id).map((q) => q.id) }) }
  splitSel() { const w = this.sim.recipe(ui.getState().sel); if (this.act(this.sim.split(ui.getState().sel), msg(w ? 't.unfused' : 't.split'))) sound.play('del') }
  mergeSel() { const id = ui.getState().sel; if (this.act(this.sim.merge(id))) { sound.play('build'); const g = this.sim.group(id); if (g) say('t.joined', { c: `@c.${g.shape}` }) } }
  /** 選到的建物升一級；只會加高自己，不會變成別種 */
  addFloor() { const b = this.sim.blds.get(ui.getState().sel); if (!b) return; const L = this.sim.lows(b.id), n = L[0]!.floors.length + 1; if (this.act(b.kind === 'house' ? this.sim.raiseAll(b.id) : this.sim.addFloor(b.id), msg('t.floorUpCost', { b: b.kind === 'house' ? this.label(b.id) : `@b.${b.kind}`, n, c: this.sim.lift(n) * L.length }))) sound.play('floor') }
  /** 升級鎮公所 */
  upgradeHall() { if (this.act(this.world.upgrade())) this.flush() }
  /** 去看起始小鎮的鎮公所 */
  seeHall() { if (this.world.cur !== 'home') this.visit('home'); this.setTool(null); const h = this.sim.hall; this.scene.center(h.x + 2, h.y + 2, Math.max(this.scene.cam.z, 0.7)); this.select(h.id) }
  dropFloor() { if (this.act(this.sim.blds.get(ui.getState().sel)?.kind === 'house' ? this.sim.lowerAll(ui.getState().sel) : this.sim.dropFloor(ui.getState().sel), msg('t.removed'))) sound.play('del') }
  removeSel() { const id = ui.getState().sel; if (this.act(this.sim.removeAll(id), msg('t.removed'))) { this.select(0); sound.play('del') } }
  /** 這棟叫什麼：融合後用整棟的名字 */
  label(id: number) { const g = this.sim.group(id); return g ? `@c.${g.shape}` : `@b.${this.sim.blds.get(id)?.kind}` }
  /** 面板列出的融合方案 */
  fuseList() { const b = this.sim.blds.get(ui.getState().sel); return b ? this.sim.options(b) : [] }
  /** 先看成果：地圖上換成融合後的樣子，還沒有真的融合 */
  showFuse(k: number) { ui.setState({ fuse: k }); const q = this.fuseList()[k]; if (!q) { this.scene.ghost(null); return } const lots = q.ids.map((i) => this.sim.blds.get(i)!); this.scene.ghost({ k: 'set', set: lots, ok: true, join: { c: this.sim.draft(q.r, q.ids), lots } }) }
  doFuse() { const q = this.fuseList()[ui.getState().fuse]; if (!q) return; ui.setState({ fuse: -1 }); this.scene.ghost(null); if (this.act(this.sim.fuse(q.r.id, q.ids), msg('t.fused', { c: `@c.${q.r.id}` }))) sound.play('order') }
  /** 從纜車站派人過河，或叫回來 */
  crew(on: boolean) { const l = this.sim.lineOf(ui.getState().sel); if (l && this.act(on ? this.sim.send(l) : this.sim.recall(l), msg(on ? 't.sent' : 't.recalled'))) sound.play('tick') }
  /** 物流面板 */
  flow(on: boolean) { if (on) { this.setTool(null); if (ui.getState().zmap) this.zoneMap(false); this.select(0); this.folk(false) } ui.setState({ flow: on }); this.bump() }
  /** 居民面板 */
  folk(on: boolean) { if (on) { this.setTool(null); if (ui.getState().zmap) this.zoneMap(false); this.select(0); ui.setState({ flow: false, folkNew: false }) } this.scene.homes = on; ui.setState({ folk: on }); this.bump() }
  folkFirst(on: boolean) { this.sim.folk.first = on; sound.play('tick'); this.bump(); void this.save() }
  /** 從庫存交付給委託 */
  give() { const n = this.sim.spare, i = ORDERS[this.sim.order]?.item; if (this.act(this.sim.give(), msg('t.gave', { n, i: `@i.${i}` }))) { sound.play('got'); this.flush(); void this.save() } }
  /** 從年表開始修一個地標 */
  repair(m: MarkId) { const e = this.sim.geo.home ? this.sim.board.repair(m) : msg('e.homeOnly'); if (this.act(e)) { ui.setState({ book: false, job: 'side' }); void this.save() } }
  seeMark(m: MarkId) { if (!this.sim.geo.home) return void toast(msg('e.homeOnly'), true); ui.setState({ book: false }); this.setTool(null); this.scene.stay(); this.scene.seeMark(m) }
  // ---------- 長期目標 ----------
  aims(on: boolean) { if (on) { this.setTool(null); this.talk(null) } ui.setState({ aims: on }); this.bump() }
  sandbox(on: boolean) { if (!this.act(this.world.sandbox(on), msg(on ? 'sb.started' : 'sb.ended'))) return; sound.play(on ? 'order' : 'tick'); this.setTool(null); ui.setState({ aims: !on, job: '', finale: false, won: false, tab: on ? 'deco' : ui.getState().tab === 'deco' ? 'make' : ui.getState().tab }); void this.save() }
  // ---------- 支線訂單和事件 ----------
  takeSide() { this.sim.board.accept(); sound.play('tick'); this.bump(); void this.save() }
  dropSide() { this.sim.board.drop(); ui.setState({ job: '' }); sound.play('del'); this.bump() }
  /** 送貨員先送哪一張 */
  prefer(k: Focus) { this.sim.board.prefer(k); sound.play('tick'); this.bump() }
  giveJob(k: 'side' | 'event') { const b = this.sim.board, n = b.spare(k), i = (k === 'side' ? b.side : b.event)?.item; if (this.act(b.give(k), msg('t.gave', { n, i: `@i.${i}` }))) { sound.play('got'); this.flush(); void this.save() } }
  trade(g: Gift) { if (this.act(this.sim.board.trade(g), msg(`v2.${g}`))) { sound.play('got'); this.flush(); void this.save() } }
  mend() { if (this.act(this.sim.board.mend())) { sound.play('build'); this.flush(); void this.save() } }
  /** 看看快塌的那段路 */
  seeBreak() { const e = this.sim.board.event; if (e?.t !== 'break') return; const x = xOf(e.cell), y = yOf(e.cell); this.setTool(null); this.scene.stay(); this.scene.center(x + 0.5, y + 0.5, Math.max(this.scene.cam.z, 0.8)); this.scene.flash(x, y, 1, 0xf0ae3c) }
  /** 鏡頭移到這一棟並選取，讓玩家找到出問題的地方 */
  focus(id: number) { const b = this.sim.blds.get(id); if (!b) return; this.setTool(null); this.scene.stay(); this.scene.center(b.x + b.n / 2, b.y + b.n / 2, Math.max(this.scene.cam.z, 0.7)); this.select(id); this.scene.flash(b.x, b.y, b.n, 0xf0ae3c); sound.play('tick') }
  toggleFirst() { const b = this.sim.blds.get(ui.getState().sel); if (b) { b.first = !b.first; this.bump() } }
  copySel() { const b = this.sim.blds.get(ui.getState().sel); if (b && b.kind !== 'hall') this.setTool({ k: 'bld', kind: b.kind }) }
  private refresh() {
    const { tool } = ui.getState(); let g: Ghost = null, m: Msg | null = null, ok = false, bad = false; this.plan = null; const s = this.sim, h = this.hover
    if (tool && h) {
      if (tool.k === 'bld') {
        const n = DEFS[tool.kind].size, x = h[0] - ((n - 1) >> 1), y = h[1] - ((n - 1) >> 1), why = s.canPlace(tool.kind, x, y)
        // 剛蓋好的那棟還在游標下面：這不是錯誤，等游標移開再預覽下一棟
        const mine = this.fresh.length > 0 && this.fresh.some(([a, b]) => a >= x && a < x + n && b >= y && b < y + n); if (this.fresh.length && !mine) this.fresh = []
        if (mine) m = msg('t.built', { b: `@b.${tool.kind}` }); else { ok = !why; bad = !!why; const S = this.shade(tool.kind, x, y), join = ok ? s.preview([S]) : null; m = why ?? (join ? msg('t.join', { c: `@c.${join.c.shape}`, n: join.lots.length }) : ok && s.mayFuse(S) ? msg('t.canFuse', { c: `@c.${s.mayFuse(S)!.id}` }) : this.tip(tool.kind, x, y)); g = { k: 'set', set: [S], ok, join }; if (ok) this.plan = () => { const e = s.place(tool.kind, x, y, S.rot); if (!e) { this.fresh = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) this.fresh.push([x + i, y + j]) } return e } }
      } else if (tool.k === 'deco') {
        const i = this.sim.geo.inside(...h) ? idx(...h) : -1, why = i < 0 ? msg('e.out') : s.canDecor(i), same = i >= 0 && s.decor.get(i) === tool.d; ok = !why && !same; bad = !!why; m = why ?? msg(same ? 't.decor' : 't.decorOk', { d: `@dc.${tool.d}` }); g = i < 0 ? null : { k: 'road', path: [i], ok: !why }; if (ok) this.plan = () => s.putDecor(i, tool.d)
      } else if (tool.k === 'move') {
        const B = tool.ids.map((i) => s.blds.get(i)).filter((b): b is Bld => !!b), L = spin(B, this.rot), X = Math.min(...L.map((b) => b.x)), Y = Math.min(...L.map((b) => b.y)), W = Math.max(...L.map((b) => b.x + b.n)) - X, H = Math.max(...L.map((b) => b.y + b.n)) - Y, dx = h[0] - ((W - 1) >> 1) - X, dy = h[1] - ((H - 1) >> 1) - Y
        const to: Spot[] = L.map((b) => ({ id: b.id, x: b.x + dx, y: b.y + dy, rot: this.sim.turns(B[0]!.kind) ? b.rot : 0 })), set: Shade[] = to.map((q, i) => ({ ...B[i]!, ...q })), why = s.canMove(to), join = why || B[0]!.kind !== 'house' ? null : s.preview(set); ok = !why; bad = !!why
        m = why ?? (join && join.lots.length > B.length ? msg('t.join', { c: `@c.${join.c.shape}`, n: join.lots.length }) : msg('t.moveOk')); g = { k: 'set', set, ok, join }; if (ok) this.plan = () => s.relocate(to)
      } else if (tool.k === 'road') { const a = this.drag ?? this.anchor, p = this.sim.geo.inside(...h) ? (a ? s.plan(idx(...a), idx(...h)) : !s.occ[idx(...h)] && !this.sim.geo.fix[idx(...h)] ? [idx(...h)] : []) : null; const n = p ? p.filter((i) => !s.walk(i)).length : 0; ok = !!a && n > 0; bad = !!a && !p; g = { k: 'road', path: p ?? (this.sim.geo.inside(...h) ? [idx(...h)] : []), ok: !bad }; m = bad ? s.noPath(idx(...a!), idx(...h)) : a ? (n ? msg(p && s.townRoad(p) ? 'v6.link' : 'v6.local', { n }) : p && p.length > 1 ? msg('t.roadSame') : msg('t.roadTo')) : msg('t.roadFrom'); if (ok && p) this.plan = () => {
        const err = s.addRoad(p)
        if (!err) say(p.some(i => s.walk(i) && s.access(s.hall).some(j => s.net(i) === s.net(j))) ? 'v6.done' : 'v6.gap')
        return err
      } }
      else { const a = this.drag ?? this.anchor ?? h, [L, R, D] = this.inRect(a, h); g = { k: 'rect', x0: a[0], y0: a[1], x1: h[0], y1: h[1] }; ok = L.length + R.length + D.length > 0; m = ok && !L.length && !R.length ? msg('t.delD', { n: D.length }) : ok ? msg(R.length ? (L.length ? 't.delBR' : 't.delB') : 't.delR', { b: R.length, r: L.length }) : msg('e.delNone'); if (ok) this.plan = () => { let e: Msg | null = null; for (const id of R) e = s.remove(id) ?? e; s.delRoad(L); s.delDecor(D); return e } }
    } else if (tool) { const e = tool.k === 'bld' ? s.short(tool.kind) : null; bad = !!e; m = e ?? (tool.k === 'road' ? msg('t.roadHow') : tool.k === 'del' ? msg('t.delHow') : tool.k === 'move' ? msg('t.moveHow') : tool.k === 'deco' ? msg('t.decor', { d: `@dc.${tool.d}` }) : msg(`n.${tool.kind}`)) }
    this.scene.ghost(g); const p = m ? { m, ok, bad } : null; if (JSON.stringify(p) !== JSON.stringify(ui.getState().pending)) ui.setState({ pending: p })
  }
  private shade(kind: Kind, x: number, y: number): Shade { return { id: -1, kind, x, y, n: DEFS[kind].size, floors: [kind], rot: this.sim.turns(kind) ? this.rot : 0, solo: false, v: (x * 7 + y * 3) & 3 } }
  /** 放下之前先說會接到誰 */
  private tip(k: Kind, x: number, y: number): Msg {
    const s = this.sim, n = DEFS[k].size, near = new Set<string>(); let road = false; if (k === 'house') { for (const i of this.edge(x, y, n)) if (s.walk(i)) road = true; return msg(road ? 't.house' : 't.houseRoad', { n: HOUSE_INGOTS }) }
    if (k === 'depot') return msg('t.depot', { n: this.sim.cost('depot').tube })
    if (DEFS[k].solo && !DEFS[k].out) return msg(`n.${k}`)
    if (k === 'station') { const m = x < -5 ? 1 : 0, lone = s.stations(1 - m).some((b) => !s.lineOf(b.id)); return msg(lone ? 't.stOk' : m ? 't.stTown' : 't.stMt', { n: STATION_TUBES }) }
    for (const i of this.edge(x, y, n)) { if (s.walk(i)) road = true; const b = s.blds.get(s.occ[i]!); if (!b || b.kind === 'house') continue; const o = DEFS[k].out; if ((o && b.kind !== 'hall' && s.cap(b, o)) || b.kind === 'station' || b.kind === 'depot' || DEFS[k].in.some(([it]) => s.makes(b, it))) near.add(`b.${b.kind}`) }
    return near.size ? msg('t.near', { b: `@${[...near].join('+')}` }) : road ? msg('t.byRoad') : msg('t.build', { b: `@b.${k}` })
  }
  private edge(x: number, y: number, n: number) { const L: number[] = []; for (let k = 0; k < n; k++) for (const [a, b] of [[x + k, y - 1], [x + n, y + k], [x + k, y + n], [x - 1, y + k]] as const) if (this.sim.geo.inside(a, b)) L.push(idx(a, b)); return L }
  private inRect(a: P2, b: P2): [number[], number[], number[]] { const L: number[] = [], D: number[] = [], R = new Set<number>(), s = this.sim; for (let y = Math.min(a[1], b[1]); y <= Math.max(a[1], b[1]); y++) for (let x = Math.min(a[0], b[0]); x <= Math.max(a[0], b[0]); x++) { if (!this.sim.geo.inside(x, y)) continue; const i = idx(x, y); if (s.road[i]) L.push(i); if (s.decor.has(i)) D.push(i); if (s.occ[i]! > 1) R.add(s.occ[i]!) } return [L, [...R], D] }
  commit() {
    const p = this.plan, t = ui.getState().tool, h = this.hover
    if (!p) { if (t?.k === 'bld' && h) { const n = DEFS[t.kind].size, x = h[0] - ((n - 1) >> 1), y = h[1] - ((n - 1) >> 1), e = this.sim.canPlace(t.kind, x, y); if (e) { this.fail(e); this.scene.flash(x, y, n, 0xc6492f) } } else { const q = ui.getState().pending; if (q?.bad) this.fail(q.m); else if (t?.k === 'road' && q) toast(q.m); else if (t?.k === 'del' && h) this.scene.flash(h[0], h[1], 1, 0xfff9ea) } return }
    this.plan = null; this.drag = this.anchor = null; const e = p(); if (ui.getState().touch) this.hover = null
    if (e) this.fail(e); else {
      sound.play(t?.k === 'del' ? 'del' : 'build'); if (t?.k === 'del') say('t.removed')
      if (t?.k === 'move') { this.bump(); this.setTool(null); this.select(t.ids[0]!); say('t.moved'); return }
      if (t?.k === 'bld') { const b = `@b.${t.kind}`, grp = t.kind === 'house' && h ? this.sim.group(this.sim.occ[idx(...h)]!) : undefined; if (t.kind === 'house' && this.sim.short('house')) { this.bump(); this.setTool(null); say('t.toolOff', { b, i: '@i.ingot', a: this.sim.stock.ingot }); return } if (grp) say('t.joined', { c: `@c.${grp.shape}` }); else say('t.built', { b }); if (t.kind === 'station') { this.bump(); this.setTool(null); return } }
    }
    this.bump(); this.refresh()
  }
  cancel() { if (this.drag || this.anchor) { this.drag = this.anchor = null; this.refresh() } else if (ui.getState().tool) this.setTool(null); else this.select(0) }

  // ---------- 輸入 ----------
  private aim(px: number, py: number): P2 { const t = this.scene.tileAt(px, py), k = ui.getState().tool; if (this.drops(k)) return t; const b = this.sim.blds.get(this.scene.pick(px, py)); return b && (k?.k === 'road' || !this.sim.occ[this.sim.geo.inside(...t) ? idx(...t) : 0]) ? [Math.min(b.x + b.n - 1, Math.max(b.x, t[0])), Math.min(b.y + b.n - 1, Math.max(b.y, t[1]))] : t }
  private move(px: number, py: number) { const t = this.aim(px, py); if (this.hover && t[0] === this.hover[0] && t[1] === this.hover[1]) return; this.hover = t; if (ui.getState().tool) this.refresh() }
  private gap() { const [a, b] = [...this.ptr.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0 }
  private input(c: HTMLCanvasElement) {
    c.style.touchAction = 'none'; c.addEventListener('contextmenu', (e) => e.preventDefault())
    c.addEventListener('pointerdown', (e) => {
      try { c.setPointerCapture(e.pointerId) } catch { /* 指標已離開 */ } this.scene.stay(); const touch = e.pointerType !== 'mouse'; if (touch !== ui.getState().touch) ui.setState({ touch }); const { tool } = ui.getState()
      this.ptr.set(e.pointerId, { x: e.offsetX, y: e.offsetY, x0: e.offsetX, y0: e.offsetY, b: e.button, pan: e.button !== 0 || !tool || (touch && this.drops(tool)), moved: false })
      if (this.ptr.size === 2) { for (const p of this.ptr.values()) { p.pan = true; p.moved = true } this.drag = null; this.pinch = this.gap(); this.refresh(); return }
      if (e.button === 0 && tool && !(touch && this.drops(tool))) { this.hover = this.aim(e.offsetX, e.offsetY); if (this.drops(tool)) { this.refresh(); this.commit(); return } if (!this.anchor) this.drag = this.hover; this.refresh() }
    })
    c.addEventListener('pointermove', (e) => {
      const p = this.ptr.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') this.move(e.offsetX, e.offsetY); return } const dx = e.offsetX - p.x, dy = e.offsetY - p.y; if (!p.moved && Math.hypot(e.offsetX - p.x0, e.offsetY - p.y0) < (e.pointerType === 'mouse' ? 4 : 10)) return; p.moved = true; p.x = e.offsetX; p.y = e.offsetY
      if (this.ptr.size === 2) { const g = this.gap(), [a, b] = [...this.ptr.values()]; this.scene.pan(dx / 2, dy / 2); if (this.pinch > 0 && g > 0) this.scene.zoomAt((a!.x + b!.x) / 2, (a!.y + b!.y) / 2, g / this.pinch); this.pinch = g; return }
      if (p.pan) this.scene.pan(dx, dy); else this.move(e.offsetX, e.offsetY)
    })
    const up = (e: PointerEvent) => {
      const p = this.ptr.get(e.pointerId); if (!p) return; const multi = this.ptr.size > 1; this.ptr.delete(e.pointerId); if (multi || e.type === 'pointercancel') { this.drag = null; this.refresh(); return } const touch = e.pointerType !== 'mouse', { tool } = ui.getState()
      if (p.pan) { if (p.moved) return; if (p.b === 2) this.cancel(); else if (this.drops(tool)) { this.hover = this.aim(e.offsetX, e.offsetY); this.refresh() } else if (p.b === 0) { if (this.scene.traderAt(e.offsetX, e.offsetY, touch ? 8 : 0)) { this.talk(null); this.select(0); sound.play('tick'); ui.setState({ job: 'event' }); return } if (!this.scene.markAt(e.offsetX, e.offsetY, touch ? 8 : 0)) { /* 不是地標 */ } else if (!this.scene.pick(e.offsetX, e.offsetY)) { this.talk(null); this.select(0); sound.play('tick'); ui.setState({ book: true }); return } const on = this.scene.bubbleAt(e.offsetX, e.offsetY), man = on ? null : this.scene.personAt(e.offsetX, e.offsetY, touch ? 10 : 2); this.talk(man); if (man) return; const id = on || this.scene.pick(e.offsetX, e.offsetY), q = this.scene.tileAt(e.offsetX, e.offsetY); sound.play('tick'); if (!id && this.sim.wide && this.sim.shut(...q)) this.pickLand(ckAt(...q)); else if (!id && this.sim.geo.inside(...q) && !this.sim.geo.wild(...q) && this.sim.shut(...q)) { this.select(0); toast(msg('e.area', { n: areaTier(...q) })) } else if (ui.getState().zmap && (id ? this.sim.zoneFor(id) : this.scene.zoneTile(...q))) this.pickZone((id ? this.sim.zoneFor(id) : this.scene.zoneTile(...q))!.id); else { this.select(id); if (!id) this.scene.flash(q[0], q[1], 1, 0xfff9ea) } } return }
      if (!tool || this.drops(tool)) return; const a = this.drag, own = (q: P2) => (this.sim.geo.inside(...q) ? this.sim.occ[idx(...q)]! : 0), far = a && this.hover && !(own(a) && own(a) === own(this.hover)) && (a[0] !== this.hover[0] || a[1] !== this.hover[1])
      // 拖曳：放開就完成。點一下：先記起點，再點終點
      if (tool.k === 'road') { if (a && !far) { this.anchor = a; this.drag = null; this.refresh() } else { this.commit(); this.drag = this.anchor = null } }
      else if (touch) { this.anchor = this.anchor ?? a; this.drag = null; this.refresh() } else { this.commit(); this.drag = null }
    }
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !this.ptr.size && !this.anchor) { this.hover = null; this.refresh() } })
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.scene.stay(); this.scene.zoomAt(e.offsetX, e.offsetY, Math.exp(-Math.max(-160, Math.min(160, e.deltaY * (e.deltaMode ? 30 : 1))) * 0.0016)) }, { passive: false })
    addEventListener('keydown', (e) => {
      const s = ui.getState(); if (e.target instanceof HTMLInputElement) return; const k = e.key.toLowerCase(); if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); if (k === 'y' || e.shiftKey) this.redo(); else this.undo(); return } if (e.ctrlKey || e.metaKey || e.altKey) return
      if (k === 'f3') { e.preventDefault(); this.scene.perf.toggle(); ui.setState({ debug: this.scene.perf.on }); return }
      if (s.intro || s.finale || s.menu || s.gate || s.story || s.book || s.aims) { if (k === 'escape' || (k === 'e' && s.aims)) ui.setState({ menu: false, finale: false, story: false, book: false, aims: false }); return }
      if (s.atlas) { if (k === 'escape' || k === 'o') this.atlas(false); return }
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { this.keys.add(k); if (k.startsWith('arrow')) e.preventDefault(); return } if (e.repeat) return
      if (k === 'escape') { this.cancel() } else if (k === 'q') this.copySel(); else if (k === 'x') this.setTool(s.tool?.k === 'del' ? null : { k: 'del' }); else if (k === 'z') { if (e.shiftKey) this.redo(); else this.undo() } else if (k === 'r') this.turn(); else if (k === 'g') this.moveSel(); else if ((k === 'delete' || k === 'backspace') && s.sel) this.removeSel()
      else if (k === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); ui.setState({ speed: s.speed ? 0 : 1 }) } else if (k === 'h') this.home(); else if (k === 'm') { if (this.sim.geo.home) this.hill() } else if (k === 'o' && this.world.open) this.atlas(); else if (k === 'p' && this.sim.hill) this.zoneMap(); else if (k === 'e') this.aims(true); else if (k === 'j') this.flow(!s.flow); else if (k === 'k' && this.sim.folk.open) this.folk(!s.folk); else if (k === 'n' && this.sim.wide && this.sim.geo.home) this.wild(); else { const t = toolsNow().find((q) => q.key.toLowerCase() === k); if (t) this.setTool(t.tool) }
    })
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase())); addEventListener('blur', () => { this.keys.clear(); this.ptr.clear(); this.drag = null })
  }
}
export const game = new Game()
export { HOUSE_INGOTS, STATION_TUBES }

