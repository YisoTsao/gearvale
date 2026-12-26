// 世界地圖：六座城市、三個外國港口、航線和路上的車船。城市以外的規則在 src/sim/world.ts
import { useState } from 'react'
import { ITEMS, TPS, isPort, type Item, type Kind, type Port as Mode } from '../sim/data'
import { t, type Key } from '../i18n'
import type { Bag, Bld } from '../sim/sim'
import { AID, CITIES, CITY_IDS, MODES, PARTNERS, PARTNER_IDS, SETTLE, SLOTS, TOP, WONDER, isCity, posOf, reaches, type City, type CityId, type PartnerId, type Route, type Ship, type SiteId } from '../sim/world'
import { tm } from '../i18n'
import { I, Ico, thumb } from './App'
import { game } from './game'
import { ui } from './store'

const vn = (s: SiteId) => t(`v.${s}` as Key), HUE: Record<Mode, string> = { coach: '#8a5a33', harbor: '#1f5f9c', rail: '#a83a2c', air: '#ffffff' }
const secs = (n: number) => Math.max(1, Math.ceil(n / TPS))
const Bags = ({ g }: { g: Bag }) => { const L = ITEMS.filter((i) => g[i] > 0); return L.length ? <>{L.map((i) => <span key={i} className="mini"><Ico i={i} s={22} />{g[i]}</span>)}</> : <em>{t('p.none')}</em> }
/** 不在起始小鎮時，提醒玩家現在在哪一座城市 */
export function CityTag() { ui((q) => q.rev); const w = game.world; return w.cities.length < 2 ? null : <button className="p ctag" onClick={() => game.atlas()}><I n="globe" s={18} />{vn(w.cur)}</button> }
/** 委託都完成後，左上角改放發展階段的目標 */
export function Goals({ open }: { open: boolean }) {
  const w = game.world, G = w.goals(), end = w.phase >= WONDER.length
  return <button className="p goal" onClick={() => ui.setState({ orderOpen: !open })} aria-expanded={open}><b><span className="ot">{t(`g.${w.stage}` as Key)}</span><em>{w.stage}/{TOP}</em></b><i className="bar"><i style={{ width: `${end ? 100 : (G.reduce((a, q) => a + q.now / q.goal, 0) / Math.max(1, G.length)) * 100}%` }} /></i>
    {open && <><small className="say">{end ? t('r.max') : w.stage < TOP ? t('r.next', { s: `@g.${w.stage + 1}` }) : t('o.world')}</small>{!end && G.map((q, i) => { const ok = q.now >= q.goal; return <small key={i} className={`stp ${ok ? 'ok' : 'now'}`}><i>{ok ? <I n="ok" s={13} /> : i + 1}</i><span>{t(`q.${w.stage}.${i}` as Key)}{q.goal > 1 && !ok ? ` ${q.now}/${q.goal}` : ''}</span></small> })}</>}</button>
}
export function StageUp() { const n = ui((q) => q.stage); return n ? <div className="p banner" role="status"><small>{t('r.stage', { n })}</small><b>{t(`g.${n}` as Key)}</b><p><I n="plus" s={16} /><span>{t(`r.get${n}` as Key)}</span></p></div> : null }

/** 一條航線現在怎麼樣 */
function status(r: Route): string {
  const w = game.world, k = w.state(r), s = w.trip(r); if (k === 'go') return t('r.gone', { n: secs(s!.at - w.tick) }); if (k === 'back') return t('r.back', { n: secs(s!.end - w.tick) }); if (k === 'load') { const q = w.lot(r), b = w.city(r.from)!.sim.blds.get(r.port); return t('r.load', { a: Math.min(q.n, b?.up[q.item] ?? 0), b: q.n }) } return t(`r.${k}`)
}
function Line({ r, from }: { r: Route; from?: boolean }) {
  const w = game.world, item = w.trip(r)?.item ?? w.lot(r).item, bad = ['noport', 'off'].includes(w.state(r))
  return <div className="line"><img src={`./a/u_v_${r.mode}.webp`} alt={t(`b.${r.mode}`)} draggable={false} /><span><strong>{from ? `${vn(r.from)} → ${vn(r.to)}` : t('r.to', { c: `@v.${r.to}` })}</strong><small className={bad ? 'no' : ''}>{status(r)}</small></span><Ico i={item} s={26} />
    <button onClick={() => game.pauseRoute(r.id)} aria-label={t(r.on ? 'r.pause' : 'r.play')} title={t(r.on ? 'r.pause' : 'r.play')}><I n={r.on ? 'pause' : 'play'} s={18} /></button><button onClick={() => game.unroute(r.id)} aria-label={t('r.del')} title={t('r.del')}><I n="x" s={18} /></button></div>
}
/** 港站面板：待運、送達、這一站的航線 */
export function Port({ b }: { b: Bld }) {
  const w = game.world, R = w.routes.filter((r) => r.from === w.cur && r.port === b.id)
  return <><p className="row wrap">{t('r.ready')}<Bags g={b.up} /></p><p className="row wrap">{t('r.stock')}<Bags g={b.inv} /></p><p className="keys">{t('r.cap', { n: MODES[b.kind as Mode].cap })}</p>{R.length ? R.map((r) => <Line key={r.id} r={r} />) : <p className="row">{t('r.noRoute')}</p>}{R.length < SLOTS && <button className="add" onClick={() => game.atlas(true, b.id)}><I n="globe" s={20} />{t('r.new')}<span>{R.length}/{SLOTS}</span></button>}</>
}
/** 世界工程：這一期還要什麼 */
export function Tower({ b }: { b: Bld }) {
  const w = game.world, n = w.phase, q = WONDER[n]; if (!q) return <p className="row">{t('r.wdone')}</p>
  return <><p className="row"><strong>{t('r.phase', { n: n + 1, m: WONDER.length })}</strong></p><div className="inv">{(Object.entries(q.need) as [Item, number][]).map(([i, m]) => <span key={i} className={b.inv[i] < m ? '' : 'ok'}><Ico i={i} s={26} />{b.inv[i]}<small>/{m}</small></span>)}</div><p className="row">{t('r.aid', { k: AID, a: Math.min(q.aid, w.helpers()), b: q.aid })}</p><p className="keys">{t('r.aidHow')}</p></>
}

export function Atlas() {
  const site = ui((q) => q.site), port = ui((q) => q.port); ui((q) => q.rev); const w = game.world, [pc, pid] = port.split(':'), from = pc ? w.city(pc as CityId) : undefined, pb = from?.sim.blds.get(+pid!), goes = (s: SiteId) => !pb || !from || !isPort(pb.kind) || reaches(pb.kind, from.id, s)
  const at = (s: SiteId) => { const [x, y] = posOf(s); return { left: `${x}%`, top: `${y}%` } }, pick = (s: SiteId) => ui.setState({ site: s })
  // 航線畫成弧線，同一對城市的不同航線彎向不同邊；車船沿著同一條弧線走
  const arc = (a: SiteId, b: SiteId, m: Mode) => { const [x, y0] = posOf(a), [u, v0] = posOf(b), y = y0 * 0.625, v = v0 * 0.625, [p, q, r, s, f] = a < b ? [x, y, u, v, 1] : [u, v, x, y, 1], k = { coach: 0.05, rail: -0.12, harbor: 0.24, air: -0.26 }[m] * f; return { x, y, u, v, cx: (x + u) / 2 - (s - q) * k, cy: (y + v) / 2 + (r - p) * k } }
  const along = (s: Ship) => { const c = arc(s.from, s.to, s.mode), out = !s.done, q = out ? (w.tick - s.go) / (s.at - s.go) : s.route ? (s.end - w.tick) / (s.end - s.at) : 1, k = Math.max(0, Math.min(1, q)), o = 1 - k, x = o * o * c.x + 2 * o * k * c.cx + k * k * c.u, y = o * o * c.y + 2 * o * k * c.cy + k * k * c.v; return { x, y, left: (c.u > c.x) !== out } }
  const seen = new Set<string>(), L = w.routes.filter((r) => { const k = [r.from, r.to].sort().join() + r.mode; return seen.has(k) ? false : (seen.add(k), true) })
  return <div className="atlas" role="dialog" aria-label={t('r.map')}>
    <header><b><I n="globe" />{t('r.map')}</b><span className="p stg">{t('r.stage', { n: w.stage })}<strong>{t(`g.${w.stage}` as Key)}</strong></span><button className="p sq" onClick={() => game.atlas(false)} aria-label={t('u.close')}><I n="x" /></button></header>
    <div className="sea"><div className="wmap"><img className="bg" src="./a/worldmap.webp" alt="" draggable={false} />
      <svg viewBox="0 0 100 62.5" aria-hidden>{L.map((r) => { const c = arc(r.from, r.to, r.mode), d = `M${c.x} ${c.y}Q${c.cx} ${c.cy} ${c.u} ${c.v}`; return <g key={r.id} fill="none" strokeLinecap="round"><path d={d} stroke={r.mode === 'air' ? '#1d3f42' : '#fff9ea'} strokeWidth=".75" opacity=".55" /><path d={d} stroke={HUE[r.mode]} strokeWidth=".38" strokeDasharray={r.mode === 'rail' ? '.7 .7' : r.mode === 'air' ? '.2 1' : undefined} /></g> })}</svg>
      {w.ships.filter((s) => !(s.done && !s.route)).map((s) => { const q = along(s); return <img key={s.id} className="veh" src={`./a/u_v_${s.mode}.webp`} alt="" draggable={false} style={{ left: `${q.x}%`, top: `${q.y / 0.625}%`, transform: `translate(-50%,-60%) scaleX(${q.left ? -1 : 1})` }} /> })}
      {CITY_IDS.map((c) => { const own = w.city(c), here = c === w.cur, go = w.ships.some((s) => s.settle && s.to === c && !s.done); return <button key={c} data-site={c} style={at(c)} className={`pin ${own ? 'own' : 'new'} ${here ? 'here' : ''} ${site === c ? 'on' : ''} ${goes(c) ? '' : 'dim'}`} onClick={() => pick(c)}>{!own && <I n={go ? 'flag' : 'plus'} s={16} />}{vn(c)}</button> })}
      {PARTNER_IDS.map((p) => <button key={p} data-site={p} style={at(p)} className={`pin far ${site === p ? 'on' : ''} ${goes(p) ? '' : 'dim'}`} onClick={() => pick(p)}><Ico i={w.deal(p).item} s={18} />{vn(p)}</button>)}
    </div></div>
    <aside className="p">{port && !site ? <><p className="row"><strong>{t('r.new')}</strong></p>{pb && from && <p className="row"><img src={thumb(pb.kind)} width={48} height={38} alt="" />{t('r.from', { c: `@v.${from.id}` })}</p>}<p>{t('r.pick')}</p></> : site ? (isCity(site) ? (w.city(site) ? <Mine c={w.city(site)!} /> : <Empty id={site} />) : <Foreign id={site} />) : null}</aside>
  </div>
}
const Head = ({ s, sub }: { s: SiteId; sub: string }) => <><header><b>{vn(s)}</b></header><p className="keys">{sub}</p></>
function Mine({ c }: { c: City }) {
  const w = game.world, s = c.sim, R = w.routes.filter((r) => r.from === c.id || r.to === c.id), n = s.blds.size - 1
  return <><Head s={c.id} sub={t(`vd.${CITIES[c.id].bio}`)} />{c.id === w.cur ? <button className="add" onClick={() => game.atlas(false)}><I n="home" s={20} />{t('r.here')}</button> : <button className="add" onClick={() => game.visit(c.id)}><I n="home" s={20} />{t('r.go', { c: `@v.${c.id}` })}</button>}
    <p className="row">{t('r.stockAt')}<span className="mini"><Ico i="ingot" s={22} />{s.stock.ingot}</span><span className="mini"><Ico i="tube" s={22} />{s.stock.tube}</span></p><p className="row">{t('r.blds')}<em>{n}</em></p><p className="row">{t('r.men')}<em>{s.carriers.length}</em></p>
    <p className="keys">{s.focus ? t('r.focus', { u: `@u.${s.focus}` }) : t('r.noFocus')}</p>
    <div className="lines"><b>{t('r.routes')}</b>{R.length ? R.map((r) => <Line key={r.id} r={r} from />) : <p className="row">{t('r.noRoute')}</p>}</div><Open to={c.id} /></>
}
function Empty({ id }: { id: CityId }) {
  const w = game.world, e = w.canSettle(id), go = w.ships.find((s) => s.settle && s.to === id && !s.done)
  return <><Head s={id} sub={t(`vd.${CITIES[id].bio}`)} />{go ? <p className="row"><I n="flag" s={20} />{t('r.coming')}<em>{t('r.gone', { n: secs(go.at - w.tick) })}</em></p> : <><p className="row">{t('x.cost')}<em><span className="mini"><Ico i="ingot" s={22} />{SETTLE.ingot}</span><span className="mini"><Ico i="tube" s={22} />{SETTLE.tube}</span></em></p>{e ? <p className="warn">{tm(e)}</p> : <p className="keys">{t('r.foundHow')}</p>}<button className="add" disabled={!!e} onClick={() => game.settle(id)}><I n="flag" s={20} />{t('r.found')}</button></>}</>
}
function Foreign({ id }: { id: PartnerId }) {
  const w = game.world, d = w.deal(id), R = w.routes.filter((r) => r.to === id)
  return <><Head s={id} sub={t('r.foreign')} /><div className="deal"><b>{t('r.deal')}</b><p><span>{t('r.give')}</span><Ico i={d.item} s={34} /><strong>{t(`i.${d.item}`)}</strong><em>{d.got}/{d.n}</em></p><i className="bar"><i style={{ width: `${(d.got / d.n) * 100}%` }} /></i><p><span>{t('r.gets')}</span><Ico i={d.get} s={34} /><strong>{t(`i.${d.get}`)}</strong><em>{d.m}</em></p></div>
    <p className="row">{t('r.modes')}<em>{PARTNERS[id].modes.map((m) => t(`b.${m}`)).join(' / ')}</em></p><p className="row">{t('r.dealsN', { n: w.deals[id].done })}</p>
    <div className="lines"><b>{t('r.routes')}</b>{R.length ? R.map((r) => <Line key={r.id} r={r} from />) : <p className="row">{t('r.noRoute')}</p>}</div><Open to={id} /></>
}
/** 開一條到這裡的航線：選港站、選貨物 */
function Open({ to }: { to: SiteId }) {
  const want = ui((q) => q.port), w = game.world, L = w.cities.flatMap((c) => w.ports(c).filter((b) => reaches(b.kind as Mode, c.id, to)).map((b) => ({ c, b, k: `${c.id}:${b.id}` }))), [pick, setPick] = useState(''), [item, setItem] = useState<Item | ''>(''), cur = L.find((q) => q.k === (pick || want)) ?? L.find((q) => q.c.id === w.cur) ?? L[0]
  if (!L.length || !cur) return <p className="keys">{t('r.noPorts')}</p>; const own = isCity(to), S = cur.c.sim, make = ITEMS.filter((i) => [...S.blds.values()].some((b) => S.makes(b, i))), list = make.length ? ITEMS.filter((i) => make.includes(i) || cur.b.inv[i] > 0) : ITEMS.filter((i) => cur.b.inv[i] > 0), it = item && list.includes(item) ? item : '', e = w.canRoute(cur.c.id, cur.b.id, to, it || undefined)
  return <div className="open"><b>{t('r.new')}</b><div className="recs one" role="radiogroup" aria-label={t('r.port')}>{L.map(({ c, b, k }) => <button key={k} role="radio" aria-checked={k === cur.k} className={k === cur.k ? 'on' : ''} onClick={() => setPick(k)}><img src={thumb(b.kind)} alt="" draggable={false} />{t('r.slot', { c: `@v.${c.id}`, b: `@b.${b.kind as Kind}`, n: w.routes.filter((r) => r.from === c.id && r.port === b.id).length, m: SLOTS })}</button>)}</div>
    {own ? <><p className="keys">{t('r.item')}</p><div className="goods" role="radiogroup" aria-label={t('r.item')}>{list.map((i) => <button key={i} role="radio" aria-checked={i === it} className={i === it ? 'on' : ''} onClick={() => setItem(i)} title={t(`i.${i}`)}><Ico i={i} s={30} /></button>)}</div></> : <p className="keys">{t('r.order')}</p>}
    {e && <p className="warn">{tm(e)}</p>}<button className="add" disabled={!!e || (own && !it)} onClick={() => game.route(cur.c.id, cur.b.id, to, it || 'ore')}><I n="ok" s={20} />{t('r.do')}</button></div>
}
