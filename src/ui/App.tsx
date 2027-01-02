import { useEffect, useRef, useState } from 'react'
import { CAB, DEFS, isPort, USES, USE_IDS, VANS, DOCK, ITEMS, MAX_CABS, maxOf, type Item, type Kind } from '../sim/data'
import { LANGS, msg, t, time, tm, type Key } from '../i18n'
import { ckx, cky, xOf } from '../sim/map'
import { ORDERS, okey } from '../sim/orders'
import type { Who } from '../sim/cast'
import { LEARN, dock, type Bld } from '../sim/sim'
import { capTier, tierOf } from '../sim/hall'
import { AimBar, Aims } from './Aims'
import { Atlas, CityTag, Port, Tower } from './Atlas'
import { Board } from './Board'
import { Folk, Heart, Pantry } from './Folk'
import { Book, MarkUp } from './Book'
import { Flow, Stuck } from './Flow'
import { NEAR } from '../sim/flow'
import { Goals, Hall, HallUp, Ready } from './Hall'
import { HOUSE_INGOTS, game, tabTools, toolsNow, zoneKey } from './game'
import { SHARE, policiesOf, policyOf } from '../sim/zone'
import { DEMO, FULL } from '../render/fine'
import { Tour } from './Tour'
import { say, ui, type Tab, type Tool } from './store'

const bn = (k: string) => t(`b.${k}` as Key)
/** 數字一變就跳一下 */
const Num = ({ v }: { v: number }) => <span key={v} className="num">{v}</span>
const Lang = () => <div className="lang" role="group" aria-label={t('lang')}>{LANGS.map(([l, n]) => <button key={l} lang={l === 'zh' ? 'zh-Hant' : 'en'} className={ui.getState().lang === l ? 'on' : ''} aria-pressed={ui.getState().lang === l} onClick={() => game.setLang(l)}>{n}</button>)}</div>

export const Ico = ({ i, s = 28 }: { i: Item; s?: number }) => <img src={`./a/i_${i}.webp`} width={s} height={s} alt={t(`i.${i}`)} title={t(`i.${i}`)} draggable={false} />
const P = { globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c-6 6-6 12 0 18M12 3c6 6 6 12 0 18', redo: 'M16 5l5 5-5 5M21 10H11a6 6 0 0 0 0 12h2', turn: 'M20 12a8 8 0 1 1-2.6-5.9M20 3v5h-5', undo: 'M8 5 3 10l5 5M3 10h10a6 6 0 0 1 0 12h-2', del: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', menu: 'M4 6h16M4 12h16M4 18h16', pause: 'M8 5v14M16 5v14', play: 'M7 4l12 8-12 8z', x: 'M5 5l14 14M19 5 5 19', go: 'M4 12h15M13 6l6 6-6 6', home: 'M4 11l8-7 8 7M6 10v10h12V10', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', road: 'M8 3 4 21M16 3l4 18M12 4v3M12 11v3M12 18v3', hill: 'M2 20 9 7l4 7 3-4 6 10zM7 11l2 2 2-2', man: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M5 21c0-5 3-7 7-7s7 2 7 7', ok: 'M5 13l5 5L20 6', up: 'M12 20V5M5 12l7-7 7 7', zone: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5', flow: 'M4 20v-7M10 20V4M16 20v-10M22 20H2', pin: 'M12 21c5-6 7-9 7-12a7 7 0 1 0-14 0c0 3 2 6 7 12M12 7v4', heart: 'M12 20C5 15 3 11 3 8a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 3-2 7-9 12', flag: 'M5 22V3M5 4h13l-3 4 3 4H5' }
export const I = ({ n, s = 22 }: { n: keyof typeof P; s?: number }) => <svg viewBox="0 0 24 24" width={s} height={s} fill={n === 'play' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={P[n]} /></svg>
const same = (a: Tool, b: Tool) => !!a && !!b && a.k === b.k && (a.k !== 'bld' || (b.k === 'bld' && a.kind === b.kind)) && (a.k !== 'deco' || (b.k === 'deco' && a.d === b.d))
const label = (q: NonNullable<Tool>) => (q.k === 'road' ? t('t.road') : q.k === 'bld' ? bn(q.kind) : q.k === 'deco' ? t(`dc.${q.d}`) : t(q.k === 'move' ? 'p.move' : 't.del'))

/** 角色的大頭照 */
export const Face = ({ w, s = 44 }: { w: Who; s?: number }) => <img className="face" src={`./a/c_${w}.webp`} width={s} height={s} alt="" draggable={false} />
export const Name = ({ w }: { w: Who }) => <b className="who">{t(`w.${w}`)}<i>{t(`j.${w}`)}</i></b>
/** 點鎮民時頭上的對話泡泡 */
function Talk() {
  const q = ui((s) => s.talk); if (!q) return null
  return <div key={q.id} className="p talk" role="status" ref={(e) => { game.bubble = e }}>{q.who && <Face w={q.who} s={56} />}<span>{q.who && <Name w={q.who} />}{t(q.k)}</span></div>
}
function Top() {
  ui((q) => q.rev); const s = game.sim, busy = s.busy, open = () => game.flow(!ui.getState().flow), bikes = s.carriers.filter((c) => c.bike).length
  return <button className="p stock" aria-label={t('u.stock')} onClick={open}>{(['ingot', 'tube'] as const).map((i) => { const a = s.stock[i], b = s.store(i); return <span key={i} className={a >= b ? 'full' : a >= b * NEAR ? 'near' : ''} title={`${t(`u.${i}`)}\n${t('u.cap', { a, b })}`}><Ico i={i} /><Num v={a} /><small>/{b}</small></span> })}<span title={t('u.men')}><I n="man" s={20} /><span>{busy}/<Num v={s.carriers.length} /></span></span>{(bikes > 0 || s.made.bike > 0) && <span title={t('u.bikes')}><Ico i="bike" /><Num v={bikes} /></span>}<I n="flow" s={18} /></button>
}
/** 做出這樣東西會用到的所有工坊：任務卡只提示和目前委託有關的斷點 */
function upstream(i: string, set = new Set<string>()) { for (const [k, d] of Object.entries(DEFS)) if (d.out === i && !set.has(k)) { set.add(k); for (const [j] of d.in) upstream(j, set) } return set }
function Order() {
  ui((q) => q.rev); const open = ui((q) => q.orderOpen && !q.job && !(q.sel && innerWidth <= 560)), s = game.sim, o = ORDERS[s.order]
  if (!o) return <Goals open={open} />
  const L0 = [...(o.tier ? [{ ok: s.tier >= o.tier, x: t('h.step', { n: o.tier }) }] : []), ...o.steps.map((q, k) => ({ ok: q.ok(s), x: t(okey(s.order, k)) }))], next = L0.findIndex((q) => !q.ok), L = s.issues(), chain = upstream(o.item), cut = L.find((q) => chain.has(s.blds.get(q.b)!.kind)) ?? (next < 0 ? L.find((q) => s.blds.get(q.b)!.kind !== 'house') : undefined), lone = L.filter((q) => s.blds.get(q.b)!.kind === 'house'), full = [...chain].map((k) => DEFS[k as Kind].out!).find((i) => i !== o.item && s.store(i) > 0 && s.stock[i] >= s.store(i)), name = (id: number) => `@b.${s.blds.get(id)?.kind}`
  return <div className="p goal"><button className="gh" onClick={() => ui.setState({ orderOpen: !open, job: '' })} aria-expanded={open}><b><Ico i={o.item} s={30} /><span className="ot">{t(okey(s.order, 't'))}</span><em><Num v={s.got} />/{o.n}</em></b><i className="bar"><i style={{ width: `${(s.got / o.n) * 100}%` }} /></i>
    {open && <><small className="say"><Face w={o.by} /><span><Name w={o.by} /><span className="says">{t(okey(s.order, 's'))}</span></span></small>{L0.map(({ ok, x }, k) => <small key={k} className={`stp ${ok ? 'ok' : k === next ? 'now' : ''}`}><i>{ok ? <I n="ok" s={13} /> : k + 1}</i><span>{x}</span></small>)}</>}</button>
    {s.spare > 0 && <button className="give" onClick={() => game.give()}><Ico i={o.item} s={22} /><span>{t(s.stock[o.item] >= s.store(o.item) ? 'o.giveFull' : 'o.give', { n: s.spare, i: `@i.${o.item}` })}</span></button>}
    {open && <>{cut && <button className="cut" onClick={() => game.focus(cut.b)}><span role="status">{t(`d.${cut.k}Long`, { b: name(cut.b), s: name(cut.at), i: `@i.${cut.item}` })}</span><I n="pin" s={18} /></button>}
      {lone.length > 0 && <button className="why" onClick={() => game.focus(lone[0]!.b)}><I n="pin" s={16} /><span>{t('o.lone', { n: lone.length })}</span></button>}
      {full && <button className="why" onClick={() => game.flow(true)}><Ico i={full} s={18} /><span>{t('o.full', { i: `@i.${full}`, a: s.stock[full], b: s.store(full) })}</span></button>}
      {s.order >= LEARN && !cut && s.board.focus === 'main' && s.spare < o.n - s.got && <Stuck />}</>}</div>
}
function Dock() {
  const tool = ui((q) => q.tool), touch = ui((q) => q.touch), tab = ui((q) => q.tab); ui((q) => q.rev); const many = game.sim.wide, shut = (q: NonNullable<Tool>) => (q.k === 'bld' ? game.sim.lock(q.kind) : null), all = many ? tabTools(tab) : toolsNow(), L = touch && !many ? [all[0]!, ...all.slice(9), ...all.slice(1, 9)] : all // 手機上新工具排前面，不用捲到底
  return <>{many && <div className="tabs" role="tablist">{(['make', 'live', 'move', 'mark', ...(game.sim.free ? ['deco'] : [])] as Tab[]).map((k) => <button key={k} role="tab" aria-selected={k === tab} className={k === tab ? 'on' : ''} onClick={() => ui.setState({ tab: k })}>{t(`k.${k}`)}</button>)}</div>}<div className="dock" role="toolbar" aria-label={t('u.build')}>{L.map(({ tool: q, key }) => <button key={key || label(q)} className={`${same(tool, q) ? 'on' : ''} ${shut(q) ? 'lock' : ''}`} aria-pressed={same(tool, q)} onClick={() => game.setTool(same(tool, q) ? null : q)} title={q.k === 'bld' ? tm(shut(q) ?? msg(`n.${q.kind}`)) : q.k === 'deco' ? t('t.decor', { d: `@dc.${q.d}` }) : t('t.roadNote')}>{q.k === 'bld' || q.k === 'deco' ? <img src={thumb(q.k === 'bld' ? q.kind : `d_${q.d}`)} alt="" draggable={false} /> : <I n="road" s={36} />}<span className="nm">{label(q)}</span>{q.k === 'bld' && !shut(q) && <Fee k={q.kind} />}{!touch && key && <kbd>{key}</kbd>}</button>)}
    <button className={tool?.k === 'del' ? 'on' : ''} aria-pressed={tool?.k === 'del'} onClick={() => game.setTool(tool?.k === 'del' ? null : { k: 'del' })}><I n="del" s={34} /><span className="nm">{t('t.del')}</span>{!touch && <kbd>X</kbd>}</button></div></>
}
/** 造價：缺的材料標紅 */
function Fee({ k }: { k: Kind }) { const c = game.sim.cost(k), L = (['ingot', 'tube'] as const).filter((i) => c[i]); return L.length ? <u className={L.some((i) => game.sim.stock[i] < c[i]) ? 'no' : ''}>{L.map((i) => <span key={i}><Ico i={i} s={16} />{c[i]}</span>)}</u> : null }
function Acts() {
  const tool = ui((q) => q.tool), p = ui((q) => q.pending), touch = ui((q) => q.touch); ui((q) => q.rev); const un = game.sim.canUndo && <button className="p sq" onClick={() => game.undo()} aria-label={t('u.undo')}><I n="undo" /></button>, re = game.sim.canRedo && <button className="p sq" onClick={() => game.redo()} aria-label={t('u.redo')}><I n="redo" /></button>; if (!tool) return un || re ? <div className="acts">{un}{re}</div> : null
  return <div className="acts">{p && <span className={`p hint ${p.bad ? 'no' : ''}`}>{tm(p.m)}</span>}{un}{re}{game.canTurn() && <button className="p sq" onClick={() => game.turn()} aria-label={t('u.rot')} title={t('u.rot')}><I n="turn" /></button>}<button className="p" onClick={() => game.cancel()}>{t('u.cancel')}</button>{touch && tool.k !== 'road' && <button className="p yes" disabled={!p?.ok} onClick={() => game.commit()}>{tool.k === 'del' ? t('u.okDel') : tool.k === 'move' ? t('u.okMove') : t('u.okBuild')}</button>}</div>
}
export const thumb = (k: string) => `./a/u_${k}.webp`
function Links({ b }: { b: Bld }) {
  const L = game.scene.hasLink(b), s = game.sim, near = new Set(s.near(b).map((q) => q.id)); const row = (out: boolean) => { const m = new Map<number, Set<Item>>(); for (const q of L) if (q.out === out) (m.get(q.other) ?? m.set(q.other, new Set()).get(q.other)!).add(q.item); return [...m].filter(([id]) => s.blds.has(id)) }
  const I2 = row(false), O = row(true); if (!I2.length && !O.length) return null; const R = (h: string, M: [number, Set<Item>][]) => M.map(([id, it]) => <p className="row" key={h + id}>{h} {bn(s.blds.get(id)!.kind)}{[...it].map((i) => <Ico key={i} i={i} s={22} />)}<em>{near.has(id) ? t('p.wall') : t('p.street')}</em></p>)
  return <div className="links">{R(t('p.from'), I2)}{R(t('p.to'), O)}</div>
}
function Inspector() {
  const sel = ui((q) => q.sel); ui((q) => q.rev); const s = game.sim, b = s.blds.get(sel); if (!b) return null; const work = !!DEFS[b.kind].out, zn = s.zoneFor(b.id)
  const need = work ? ITEMS.filter((i) => s.cap(b, i) > 0) : [], outs = work ? ITEMS.filter((i) => s.makes(b, i)) : [], lows = s.lows(b.id), all = s.members(b.id), plant = s.recipe(b.id), tall = plant ? [b] : all, lowest = Math.min(...tall.map((q) => q.floors.length)), highest = Math.max(...tall.map((q) => q.floors.length)), cut = s.issues().find((q) => q.b === b.id), nm = (id: number) => `@b.${s.blds.get(id)?.kind}`, road = s.access(b).length > 0, grp = s.group(b.id), name = grp ? t(`c.${grp.shape}`) : bn(b.kind)
  return <div className="p insp" aria-label={bn(b.kind)}>
    <header><b>{b.kind === 'hall' ? t('h.lv', { n: s.tier }) : highest > 1 && !plant ? t('p.floors', { b: name, n: highest }) : name}</b><button onClick={() => game.select(0)} aria-label={t('u.close')}><I n="x" /></button></header>
    {cut && b.kind !== 'house' ? <p className="warn">{t(`d.${cut.k}Long`, { b: nm(cut.b), s: nm(cut.at), i: `@i.${cut.item}` })}</p> : !road && !(dock(b) && s.near(b).some((q) => q.kind !== 'house')) && <p className="warn">{t(b.kind === 'house' ? 'd.house' : b.kind === 'station' ? 'd.station' : b.kind === 'depot' ? 'd.depot' : 'd.near')}</p>}
    {work && <div className="floors">{b.floors.map((k, i) => { const w = b.work[i]!, f = DEFS[k as Kind]; return <div key={i} className="fl"><b>{i + 1}F</b><Ico i={f.out!} s={30} /><span><strong>{bn(k)}</strong><i className={`st s${w.st}`}>{tm(s.why(w, b))}</i><i className="bar"><i style={{ width: `${w.on ? w.p * 100 : 0}%` }} /></i></span><em>{Math.round(f.rate * s.power * s.boost(b, f.out!) * 10) / 10}<small>{t('p.min')}</small></em></div> }).reverse()}</div>}
    {need.length > 0 && <div className="inv">{need.map((i) => <span key={i} className={b.work.some((w) => w.miss === i) ? 'no' : ''}><Ico i={i} s={26} />{b.inv[i]}<small>/{s.cap(b, i)}</small></span>)}</div>}
    {outs.some((i) => s.extra(b, i) > 0) && <p className="row">{t(s.jam(b) ? 'p.held' : 'p.wait')}{outs.map((i) => s.extra(b, i) > 0 && <span key={i} className="mini"><Ico i={i} s={24} />{s.extra(b, i)}</span>)}</p>}
    {b.kind === 'house' && <p className="row">{t('p.live', { n: s.carriers.filter((c) => all.some((q) => q.id === c.home)).length })}<em>{t('p.liveBike', { n: s.carriers.filter((c) => c.bike && all.some((q) => q.id === c.home)).length })}</em></p>}
    {b.kind === 'house' && <Pantry all={all} />}
    {b.kind === 'house' && !grp && !b.solo && <p className="keys">{t('p.joinHow')}</p>}
    {plant && <p className="row wrap">{t('x.in', { b: `@${all.map((q) => `b.${q.kind}`).join('+')}` })}</p>}
    {plant && <div className="parts" role="group">{all.map((q) => <button key={q.id} className={q.id === b.id ? 'on' : ''} aria-pressed={q.id === b.id} onClick={() => game.select(q.id)}><img src={thumb(q.kind)} alt="" draggable={false} />{bn(q.kind)}{q.floors.length > 1 && <small>{q.floors.length}F</small>}</button>)}</div>}
    {grp && !plant && <><p className="row">{t('p.group', { n: grp.ids.length })}</p><p className="keys">{t('p.joinFx')}</p><p className="keys">{t(grp.look === 'block' && ['pair', 'row', 'corner', 'square'].includes(grp.shape) ? 'p.high' : 'p.gate')}</p></>}
    {b.kind === 'hall' && <><Hall /><p className="row"><Ico i="ingot" />{t('p.ingot', { n: HOUSE_INGOTS })}<em>{s.stock.ingot}/{s.store('ingot')}</em></p><p className="row"><Ico i="tube" />{t('p.tube')}<em>{s.stock.tube}/{s.store('tube')}</em></p><p className="row"><Ico i="bike" />{t('p.menBike')}<em>{s.carriers.filter((c) => c.bike).length}</em></p><p className="row">{t('p.riders')}<em>{s.riders}</em></p></>}
    {b.kind === 'station' && <Station b={b} />}{b.kind === 'depot' && <Depot b={b} />}{isPort(b.kind) && <Port b={b} />}{b.kind === 'wonder' && <Tower b={b} />}
    {b.kind !== 'hall' && b.kind !== 'wonder' && maxOf(b.kind) > 1 && <Raise b={b} from={lowest} n={lows.length} plant={!!plant} />}
    <Links b={b} />
    <Fuse />
    {zn && <button className="no2" onClick={() => game.pickZone(zn.id)}><I n="zone" s={18} />{t('z.in', { z: zoneKey(zn) })}</button>}{!work && b.kind !== 'house' && b.kind !== 'hall' && !dock(b) && b.kind !== 'wonder' && <p className="keys">{t(`n.${b.kind}`)}</p>}
    {work && need.length > 0 && <label className="chk"><input type="checkbox" checked={b.first} onChange={() => game.toggleFirst()} />{t('p.first')}</label>}
    {b.kind !== 'hall' && <footer><button onClick={() => game.moveSel()}>{t('p.move')}</button>{s.turns(b.kind) && <button onClick={() => game.turn()}>{t('u.rot')}</button>}{grp && <button onClick={() => game.splitSel()}>{t('p.split')}</button>}</footer>}
    {s.canMerge(b) && <button className="no2" onClick={() => game.mergeSel()}>{t('p.merge')}</button>}
    {b.kind !== 'hall' && <footer>{highest > 1 && <button onClick={() => game.dropFloor()}>{t('p.drop')}</button>}{b.kind !== 'wonder' && <button onClick={() => game.copySel()}>{t('p.copy')}</button>}<button className="bad" onClick={() => game.removeSel()}>{t('p.del')}</button></footer>}
  </div>
}
/** 融合方案：先選一個看成果與前後比較，再確認 */
function Fuse() {
  const pick = ui((q) => q.fuse); ui((q) => q.rev); const s = game.sim, L = game.fuseList(); if (!L.length) return null
  return <div className="fuse"><b>{t('x.title')}</b>{L.map(({ r, ids }, k) => {
    const on = pick === k, B = ids.map((i) => s.blds.get(i)!), bad = s.canFuse(r, ids), fee = s.fee(r, ids), out = Object.keys(r.speed) as Item[]
    const rate = (i: Item, then: boolean) => Math.round(B.reduce((n, b) => n + b.floors.filter((f) => DEFS[f as Kind].out === i).length * DEFS[Object.keys(DEFS).find((q) => DEFS[q as Kind].out === i) as Kind].rate * s.power * (then ? r.speed[i]! : s.boost(b, i)), 0) * 10) / 10
    return <div key={r.id + ids.join()} className={`opt ${on ? 'on' : ''}`} ref={(e) => { if (e && on) e.scrollIntoView({ block: 'nearest' }) }}><button aria-expanded={on} onClick={() => game.showFuse(on ? -1 : k)}><strong>{t(`c.${r.id}`)}</strong><small>{t('x.with', { b: `@${B.map((b) => `b.${b.kind}`).join('+')}` })}</small></button>
      {on && <><table><thead><tr><th>{t('x.rate')}</th><th>{t('x.now')}</th><th>{t('x.then')}</th></tr></thead><tbody>{out.map((i) => <tr key={i}><td><Ico i={i} s={24} /></td><td>{rate(i, false)}</td><td className="up">{rate(i, true)}</td></tr>)}</tbody></table>
        <p className="row">{t(fee.tube < 0 ? 'x.back' : 'x.cost')}<em>{(['ingot', 'tube'] as const).filter((i) => fee[i]).map((i) => <span key={i} className={`mini ${s.stock[i] < fee[i] ? 'no' : ''}`}><Ico i={i} s={22} />{Math.abs(fee[i])}</span>)}{!fee.ingot && !fee.tube && t('x.free')}</em></p><p className="keys">{bad ? tm(bad) : t('x.note')}</p><button className="add" disabled={!!bad} onClick={() => game.doFuse()}>{t('x.do')}</button></>}</div>
  })}</div>
}
/** 分區面板：沒選就列出全部，選了就看名稱、統計、地標和政策 */
function Zones() {
  const id = ui((q) => q.zone), map = ui((q) => q.zmap), sel = ui((q) => q.sel || q.land); ui((q) => q.rev); const s = game.sim, z = s.zone(id); if (sel || (!z && !map)) return null
  if (!z) { const L = s.zones(); return <div className="p insp" aria-label={t('z.title')}><header><b>{t('z.title')}</b><button onClick={() => game.zoneMap(false)} aria-label={t('u.close')}><I n="x" /></button></header>
    {L.length ? L.map((q) => <button key={q.id} className="zrow" onClick={() => game.pickZone(q.id, true)}><i style={{ background: hex(USES[q.use].color) }} /><span><strong>{t('z.show', { n: zoneKey(q) })}</strong><small>{t(`u.${q.use}`)}</small></span><em>{q.ids.length}</em></button>) : <p className="row">{t('z.none')}</p>}
    <p className="keys">{t('z.how')}</p><p className="keys">{USE_IDS.map((u) => t('z.need', { z: `@u.${u}`, n: USES[u].need })).join(' · ')}</p></div> }
  const st = s.zoneStats(z), pc = (v: number) => `${v >= 1 ? '+' : '−'}${Math.round(Math.abs(v - 1) * 100)}%`, prod = s.zoneProd(z), pace = s.zonePace(z), share = policyOf(z.policy).load ?? SHARE, make = ITEMS.filter((i) => st.make[i] > 0), mark = USES[z.use].mark
  return <div className="p insp" aria-label={t(`u.${z.use}`)}><header><b><i className="dot" style={{ background: hex(USES[z.use].color) }} />{t(`u.${z.use}`)}</b><button onClick={() => game.select(0)} aria-label={t('u.close')}><I n="x" /></button></header>
    <input key={z.id} className="zname" maxLength={16} defaultValue={z.name} placeholder={t('z.show', { n: zoneKey({ ...z, name: '' }) })} aria-label={t('z.name')} onBlur={(e) => game.setZone({ name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
    <p className="row">{t('z.count', { n: z.ids.length })}{z.use === 'res' && <em>{t('z.folk', { n: st.folk })}</em>}{z.use === 'log' && <em>{t('z.vans', { n: st.vans })}</em>}</p>
    {make.length > 0 && <p className="row wrap">{t('z.make')}{make.map((i) => <span key={i} className="mini"><Ico i={i} s={24} />{Math.round(st.make[i] * 10) / 10}</span>)}</p>}
    <p className="keys">{[...(z.use === 'res' ? [t('z.pace', { n: pc(pace) })] : z.use === 'log' ? [t('z.vpace', { n: pc(pace) })] : [t('z.prod', { n: pc(prod) }), ...(share ? [t('z.load', { n: share })] : [])])].join(' · ')}</p>
    {z.mark ? <p className="row"><img src={thumb(mark)} width={40} height={32} alt="" draggable={false} />{t('z.mark', { b: `@b.${mark}` })}<em><I n="ok" s={18} /></em></p> : <><p className="keys">{t(`n.${mark}`)}</p><button className="add" onClick={() => game.buildMark()}><img src={thumb(mark)} width={34} height={28} alt="" draggable={false} />{t('z.build', { b: `@b.${mark}` })}<span>{(['ingot', 'tube'] as const).map((i) => { const c = s.cost(mark)[i]; return <span key={i} className={s.stock[i] < c ? 'no' : ''}><Ico i={i} s={20} />{c}</span> })}</span></button></>}
    <div className="pol" role="radiogroup" aria-label={t('z.policy')}><b>{t('z.policy')}</b>{policiesOf(z.use).map((p) => <button key={p.id} role="radio" aria-checked={z.policy === p.id} className={z.policy === p.id ? 'on' : ''} onClick={() => game.setZone({ policy: p.id })}><strong>{t(`y.${p.id}`)}</strong><small>{t(`yn.${p.id}`)}</small></button>)}</div></div>
}
export const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`
/** 還沒開墾的地：有什麼資源、要多少材料 */
function Land() {
  const l = ui((q) => q.land); ui((q) => q.rev); if (!l) return null; const s = game.sim, k = l - 1, v = s.geo.vein(ckx(k), cky(k)), f = s.landFee(), e = s.canOpen(k)
  return <div className="p insp" aria-label={t('l.title')}><header><b>{t('l.title')}</b><button onClick={() => game.select(0)} aria-label={t('u.close')}><I n="x" /></button></header>
    <p className="row">{t('l.has')}{v ? <><Ico i={v.k === 1 ? 'ore' : v.k === 2 ? 'rubber' : 'copper'} s={26} /><em>{t(v.k === 1 ? 'l.iron' : v.k === 2 ? 'l.farm' : 'l.copper')}</em></> : <em>{t('l.none')}</em>}</p>
    <p className="row">{t('x.cost')}<em>{(['ingot', 'tube'] as const).map((i) => <span key={i} className={`mini ${s.stock[i] < f[i] ? 'no' : ''}`}><Ico i={i} s={22} />{f[i]}</span>)}</em></p>{e ? <p className="warn">{tm(e)}</p> : <p className="keys">{t('l.note')}</p>}<button className="add" disabled={!!e} onClick={() => game.openLand()}><I n="flag" s={18} />{t('l.do')}</button>{s.wide && <p className="keys">{t('h.land', { a: s.open.size, b: tierOf(s.tier).lots > 99 ? '∞' : tierOf(s.tier).lots })}</p>}</div>
}
/** 升級：升了之後多什麼、要多少鋼管。只會加高這棟自己 */
function Raise({ b, from, n, plant }: { b: Bld; from: number; n: number; plant: boolean }) {
  const s = game.sim, lv = from + 1, mix = b.floors.some((k) => k !== b.kind); if (from >= maxOf(b.kind)) return <p className="keys">{t('p.maxed')}</p>
  const d = DEFS[b.kind], fee = s.lift(lv) * n, own = b.floors.filter((k) => k === b.kind).length, each = d.out ? d.rate * s.power * s.boost(b, d.out) : 0, r = (v: number) => Math.round(v * 10) / 10, w = game.world, cap = (k: number) => w.capOf({ kind: b.kind, floors: Array(k).fill(b.kind) }, b.kind as 'air')
  const gain = d.out ? <><Ico i={d.out} s={22} /><b>{r(own * each)}</b><I n="go" s={16} /><b className="up">{r((own + 1) * each)}</b><small>{t('p.min')}</small></> : b.kind === 'house' ? <b className="up">{t('p.fxMen', { n: 2 * n })}</b> : b.kind === 'depot' ? <b className="up">{t('p.fxVan', { a: VANS + from - 1, b: VANS + from })}</b> : <b className="up">{t('p.fxCap', { a: cap(from), b: cap(lv) })}</b>
  return <div className="raise">{s.top(b.kind) < lv ? <><p className="row fx">{gain}</p><button className="no2" onClick={() => game.seeHall()}><I n="up" s={18} />{t('p.capped', { n: capTier(lv) })}</button></> : <><p className="row fx">{gain}</p><button className={`add ${s.stock.tube < fee ? 'poor' : ''}`} onClick={() => game.addFloor()}><I n="up" s={18} />{plant ? t('x.floor', { b: `@b.${b.kind}`, n: lv }) : t('p.add', { n: lv })}<span><Ico i="tube" s={20} />{s.stock.tube < fee ? `${s.stock.tube}/${fee}` : fee}</span></button></>}{mix && <p className="keys">{t('p.old', { b: `@b.${b.kind}` })}</p>}</div>
}
function Depot({ b }: { b: Bld }) {
  const s = game.sim, bags = (g: typeof b.inv) => ITEMS.filter((i) => g[i] > 0).map((i) => <span key={i} className="mini"><Ico i={i} s={24} />{g[i]}</span>), up = bags(b.up), inv = bags(b.inv), D = s.depots(), mates = D.filter((d) => d !== b && s.joined(b, d)).length, out = s.vans.filter((c) => c.van === b.id && c.st !== 'idle').length
  return <><p className="row">{t('p.vans')}<em>{t('p.vansN', { n: out, m: VANS + b.floors.length - 1, c: s.vanLoad(b) })}</em></p><p className="row wrap">{t('p.ship')}{up.length ? up : <em>{t('p.none')}</em>}</p><p className="row wrap">{t('p.give')}{inv.length ? inv : <em>{t('p.none')}</em>}</p>{mates ? <p className="keys">{t('p.mates', { n: mates })}</p> : <p className="warn">{t('p.alone')}</p>}</>
}
function Station({ b }: { b: Bld }) {
  const s = game.sim, l = s.lineOf(b.id), far = b.x < -5, bags = (g: typeof b.inv) => ITEMS.filter((i) => g[i] > 0).map((i) => <span key={i} className="mini"><Ico i={i} s={24} />{g[i]}</span>); if (!l) return <p className="warn">{t(far ? 'p.stFar' : 'p.stHere')}</p>
  const n = s.quota(s.lines.indexOf(l)), up = bags(b.up), inv = bags(b.inv), crew = s.crew(l), there = crew.filter((c) => c.st !== 'ride' && c.a >= 0 && xOf(c.b) < -5).length
  return <><p className="row">{t(far ? 'p.toTown' : 'p.toMt')}<em>{t('p.cabs', { n: l.cabs.length, c: CAB })}</em></p><p className="row wrap">{t('p.up')}{up.length ? up : <em>{t('p.none')}</em>}</p><p className="row wrap">{t('p.in')}{inv.length ? inv : <em>{t('p.none')}</em>}</p>{ITEMS.some((i) => b.up[i] >= DOCK - 4) && <p className="warn">{t('p.few')}</p>}{n < MAX_CABS && <p className="keys">{t('p.moreCab', { n: MAX_CABS })}</p>}
    <div className="crew" role="group" aria-label={t('p.crew')}><p className="row"><I n="man" s={20} />{t('p.crew')}<em><button onClick={() => game.crew(false)} disabled={!crew.length} aria-label={t('p.recall')} title={t('p.recall')}><I n="minus" s={18} /></button><b>{crew.length}</b><button onClick={() => game.crew(true)} aria-label={t('p.send')} title={t('p.send')}><I n="plus" s={18} /></button></em></p><p className="keys">{crew.length ? t('p.crewNow', { n: there, m: crew.length - there }) : t('p.crewWhy')}</p></div></>
}
function Menu() {
  const o = ui((q) => q.menu), low = ui((q) => q.lowMotion), quick = ui((q) => q.quick), at = ui((q) => q.savedAt), touch = ui((q) => q.touch), [sure, setSure] = useState(false); useEffect(() => setSure(false), [o]); if (!o) return null
  const on = (k: 'music' | 'sfx') => <label className="chk"><input type="checkbox" checked={ui.getState()[k]} onChange={(e) => game.setPref({ [k]: e.target.checked })} />{t(`m.${k}`)}</label>
  return <div className="veil" onPointerDown={(e) => { if (e.target === e.currentTarget) ui.setState({ menu: false }) }}><div className="p dlg" role="dialog" aria-label={t('u.menu')}><header><b>{t('u.menu')}</b><button onClick={() => ui.setState({ menu: false })} aria-label={t('u.close')}><I n="x" /></button></header>
    <button className="big" onClick={() => void game.save().then((k) => k && say('m.saved'))}>{t('m.save')}<small>{at ? t('m.at', { t: time(at) }) : t('m.auto')}</small></button>
    <Lang /><div className="two">{on('music')}{on('sfx')}</div>
    <label className="chk"><input type="checkbox" checked={low} onChange={(e) => game.setPref({ low: e.target.checked })} />{t('m.low')}</label>
    <label className="chk"><input type="checkbox" checked={quick} onChange={(e) => game.setPref({ quick: e.target.checked })} />{t('m.quick')}</label>
    <p className="keys">{t(touch ? 'm.touch' : 'm.keys')}</p>
    <button className="big" onClick={() => { ui.setState({ menu: false }); game.aims(true) }}>{t('ai.title')}<small>{t('ai.open')}</small></button>
    <button className="big" onClick={() => ui.setState({ menu: false, book: true })}>{t('m.book')}<small>{t('m.bookNote')}</small></button>
    <button className="big" onClick={() => ui.setState({ menu: false, story: true })}>{t('m.story')}<small>{t('m.storyNote')}</small></button>
    <button className={`big ${sure ? 'bad' : ''}`} onClick={() => { if (sure) { ui.setState({ menu: false }); void game.reset() } else setSure(true) }}>{t(sure ? 'm.sure' : 'm.reset')}<small>{t(sure ? 'm.sureNote' : 'm.resetNote')}</small></button></div></div>
}
/** 開場三格漫畫：發生了什麼、鎮上變成怎樣、你是誰 */
const Panels = () => <div className="panels">{([1, 2, 3] as const).map((i) => <figure key={i} style={{ animationDelay: `${(i - 1) * 0.45}s` }}><img src={`./a/c_story${i}.webp`} alt="" draggable={false} /><figcaption><b>{t(`st.${i}`)}</b>{t(`st.${i}x`)}</figcaption></figure>)}</div>
/** 從選單重看：故事加上玩法說明 */
function Story() {
  if (!ui((q) => q.story)) return null; const C = [['smelt', 'g.a', 'g.aText'], ['house', 'g.b', 'g.bText'], ['bike', 'g.c', 'g.cText']] as const, off = () => ui.setState({ story: false })
  return <div className="veil" onPointerDown={(e) => { if (e.target === e.currentTarget) off() }}><div className="p dlg intro again" role="dialog" aria-label={t('m.story')}><header><b>{t('m.story')}</b><button onClick={off} aria-label={t('u.close')}><I n="x" /></button></header><Panels /><h2>{t('st.how')}</h2><div className="cards">{C.map(([k, h, x]) => <div key={k}><img src={thumb(k)} alt="" draggable={false} /><b>{t(h)}</b><small>{t(x)}</small></div>)}</div><button className="yes go" onClick={off}>{t('st.ok')}</button></div></div>
}
function Intro() {
  if (!ui((q) => q.intro)) return null
  return <div className="veil"><div className="p dlg intro" role="dialog" aria-label={t('title')}><Lang /><h1>{t('title')}</h1><Panels /><p>{t('g.text')}</p><button className="yes go" onClick={() => { ui.setState({ intro: false }); void game.save() }}>{t('g.go')}</button></div></div>
}
/** 讀檔出狀況時先問玩家，不會自己重來 */
function Gate() {
  const g = ui((q) => q.gate); if (!g) return null; const [h, x] = g === 'read' ? (['s.readT', 's.readX'] as const) : g === 'bad' ? (['s.badT', 's.badX'] as const) : (['s.foundT', 's.foundX'] as const)
  return <div className="veil"><div className="p dlg intro gate" role="alertdialog" aria-label={t(h)}><h1>{t(h)}</h1><p>{t(x)}</p><button className="yes go" onClick={() => void game.retryRead()}>{t(g === 'found' ? 's.useOld' : 's.retry')}</button><button className="big" onClick={() => { if (g === 'read') game.playUnsaved(); else if (g === 'bad') void game.keepAndNew(); else void game.keepCurrent() }}>{t(g === 'read' ? 's.play' : g === 'bad' ? 's.keep' : 's.useNew')}</button></div></div>
}
/** 存檔有問題時一直掛著，直到恢復 */
function SaveBar() {
  const e = ui((q) => q.saveErr), o = ui((q) => q.other), at = ui((q) => q.savedAt); if (!e && !o) return null
  return <div className="p savebar" role="alert"><span>{o ? t(o === 'busy' ? 's.other' : 's.newer') : at ? t('s.failAt', { t: time(at) }) : t('s.fail')}</span>{o !== 'busy' && <button onClick={() => (o ? location.reload() : void game.save())}>{t(o ? 's.reload' : 's.retry')}</button>}</div>
}
function Reward() {
  const i = ui((q) => q.reward), up = ui((q) => q.stage); if (i === null || up) return null
  return <div className="p banner" role="status"><small>{t('o.done')}</small><b>{t(okey(i, 't'))}</b><div className="re"><Face w={ORDERS[i]!.by} s={72} /><span><Name w={ORDERS[i]!.by} />{t(okey(i, 're'))}</span></div><p><I n="plus" s={16} /><span><em>{t('o.get')}</em>{t(okey(i, 'get'))}</span></p><p><I n="home" s={16} /><span><em>{t('o.chg')}</em>{t(okey(i, 'chg'))}</span></p></div>
}
function Finale() {
  const won = ui((q) => q.won); if (!ui((q) => q.finale)) return null; if (won) return <Won />; const s = game.sim, B = [...s.blds.values()].filter((b) => b.kind !== 'hall'), mins = Math.round(s.tick / 1200), end = s.order >= ORDERS.length, title = t(end ? 'f.end' : 'f.bike')
  return <div className="veil"><div className="p dlg intro" role="dialog" aria-label={title}><h1>{title}</h1><p>{t(end ? 'f.endText' : 'f.bikeText')}</p><div className="nums"><div><strong>{mins}</strong>{t('f.min')}</div><div><strong>{s.made.bike}</strong>{t('f.bikes')}</div><div><strong>{B.length}</strong>{t('f.blds')}</div>{end ? <div><strong>{s.made.cabin}</strong>{t('f.cabs')}</div> : <div><strong>{Math.max(...B.map((b) => b.floors.length))}</strong>{t('f.high')}</div>}</div><button className="yes go" onClick={() => { ui.setState({ finale: false }); if (!end) game.look(-14, 18) }}>{t(end ? 'f.more' : 'f.see')}</button></div></div>
}
function Won() {
  const w = game.world, N = [[Math.round(w.tick / 1200) + Math.round((w.home.tick - w.tick) / 1200), 'f.min'], [w.cities.length, 'f.cities'], [Object.values(w.trips).reduce((a, b) => a + b, 0), 'f.trips'], [w.dealsDone, 'f.deals']] as const
  return <div className="veil"><div className="p dlg intro" role="dialog" aria-label={t('f.world')}><h1>{t('f.world')}</h1><p>{t('f.worldText')}</p><div className="nums">{N.map(([v, k]) => <div key={k}><strong>{v}</strong>{t(k)}</div>)}</div><button className="yes go" onClick={() => game.sandbox(true)}>{t('sb.on')}</button><button className="big" onClick={() => ui.setState({ finale: false, won: false })}>{t('f.more')}</button><p className="keys">{t('sb.note')}</p></div></div>
}
/** 除錯面板（F3）：標籤是固定的技術名詞，不翻譯 */
function Debug() { const on = ui((q) => q.debug); ui((q) => q.rev); return on ? <pre className="dbg">{game.scene.perf.lines().map(([k, v]) => `${k.padEnd(18)}${v}`).join('\n')}</pre> : null }
/** 示範小鎮才有的按鈕：直接跳到晚上或白天 */
const Dusk = () => <div className="fines"><button className="p" onClick={() => game.scene.dusk()}>{t('fx.night')}</button></div>
function Departure() {
  const [open, show] = useState(game.trial)
  const s = game.sim, v = s.valley
  if (!s.geo.home || s.order < 3) return null
  const update = () => { game.bump(); void game.save() }
  const bikes = s.carriers.filter(c => c.bike && !c.post).length
  const station = open && v.station(s)
  const ready = station && bikes && s.stock.tube >= 2
  return <div style={{pointerEvents:'auto'}}>
    <button className="p" aria-expanded={open} onClick={() => show(!open)}>{t(open ? 'v6.close' : 'v6.title')} {v.leg === 'choose' ? '!' : v.leg !== 'ready' ? Math.ceil(v.left/20) : v.ticket ? '✓' : ''}</button>
    {open && <section className="p" style={{position:'fixed',top:'16%',left:'50%',transform:'translateX(-50%)',width:'min(360px,90vw)',maxHeight:'66dvh',overflowY:'auto',display:'grid',gap:8,padding:16,whiteSpace:'normal',background:'#fff4d9',color:'#423221',zIndex:20}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
        <strong>{t('v6.title')}</strong>
        <button className="p" onClick={() => show(false)}>{t('v6.close')}</button>
      </div>
      {game.trial && <small>{t('v6.demo')}</small>}
      {v.leg !== 'ready' && <progress style={{width:'100%',accentColor:'#287a68'}} value={v.progress} max={1}/>}
      {v.leg === 'ready' && v.auto && v.market && s.stock.food+s.hall.inc.food+v.rack>s.store('food') && <span>{t('v6.full')}</span>}
      {v.runs > 0 && <span>{t(v.runs >= 2 ? 'v6.regular' : 'v6.test')}</span>}
      {v.ticket && <button className="p" onClick={() => {show(false); game.focus(s.blds.has(v.ticket!.shop) ? v.ticket!.shop : s.hall.id)}}>
        {t('v6.ticket',{n:v.runs,f:v.food})} · {t(v.ticket.road === 'bank' ? 'v6.bank' : 'v6.hill')}
      </button>}
      {v.market && <span>✓ {t('v6.market')}</span>}
      {v.repair && <span>✓ {t('v6.repair')}</span>}
      {v.leg === 'ready' && !(v.market && v.repair) && <>
        <span>{t('v6.guide')}</span>
        <span>{t('v6.stock',{n:s.stock.tube,b:bikes,r:station ? '✓' : '×'})}</span>
        {([2,3] as const).map(n => <button className="p" key={n} aria-pressed={v.rack === n} onClick={() => {v.rack=n; update()}}>{v.rack === n && '✓ '}{t(n === 2 ? 'v6.rack' : 'v6.trailer')}</button>)}
        {(['hill','bank'] as const).map(r => <button className="p yes" key={r} disabled={!ready || r === 'hill' && v.rack === 3} onClick={() => {if(v.depart(s,r)) update()}}>{t(r === 'hill' ? 'v6.hill' : 'v6.bank')}</button>)}
      </>}
      {v.leg === 'choose' && <>
        <span>{t('v6.choose')}</span>
        {(['market','repair'] as const).map(k => !v[k] && <button className="p yes" key={k} onClick={() => {if(v.take(k)) update()}}>{t(k === 'market' ? 'v6.market' : 'v6.repair')}</button>)}
      </>}
      {v.leg !== 'ready' && v.leg !== 'choose' && <span>{v.waiting ? t('v6.waiting') : t(v.leg === 'out' ? 'v6.out' : v.leg === 'back' ? 'v6.back' : 'v6.service') + ' · ' + Math.ceil(v.left/20) + 's'}</span>}
      {(v.market || v.repair) && <button className="p" onClick={() => {v.auto=!v.auto; update()}}>{t(v.auto ? 'v6.stop' : 'v6.auto')}</button>}
    </section>}
  </div>
}

export function App() {
  const el = useRef<HTMLDivElement>(null), s = ui(), once = useRef(false); useEffect(() => { if (once.current) return; once.current = true; game.start(el.current!).catch((e) => ui.setState({ fatal: String(e?.message ?? e) })) }, [])
  return <><div ref={el} className="stage" />
    {!s.ready && <div className="boot"><img className="hero" src="./a/c_hero.webp" alt="" draggable={false} /><h1>{t('title')}</h1><p>{s.fatal || t('u.boot')}</p>{!s.fatal && <i className="bar"><i style={{ width: `${s.load * 100}%` }} /></i>}</div>}
    {FULL && s.ready && !s.atlas && <Tour />}{s.ready && !s.intro && !s.bare && <div className={`hud ${s.touch ? 'touch' : ''}`}>
      <div className="tl"><CityTag />{!FULL && <><div className="line1"><Top /><Heart /><AimBar /><Departure /></div><div className="jobs"><Order /><Board /></div><Ready /></>}</div>
      <div className="tr"><div className="top"><button className="p sq" onClick={() => ui.setState({ speed: s.speed ? 0 : 1 })} aria-label={t(s.speed ? 'u.pause' : 'u.resume')}><I n={s.speed ? 'pause' : 'play'} /></button>{[1, 2, 4].map((v) => <button key={v} className={`p sq ${s.speed === v ? 'on' : ''}`} aria-pressed={s.speed === v} onClick={() => ui.setState({ speed: v })}>{v}×</button>)}<button className="p sq" onClick={() => ui.setState({ menu: true })} aria-label={t('u.menu')}><I n="menu" /></button></div>
        <div className="zoom"><button className="p sq go2" onClick={() => game.home()} aria-label={t('u.home')}><I n="home" /></button>{game.sim.hill && game.sim.geo.home && <button className="p sq go2" onClick={() => game.hill()} aria-label={t('u.hill')}><I n="hill" /></button>}{game.sim.hill && <button className={`p sq go2 ${s.zmap ? 'on' : ''}`} onClick={() => game.zoneMap()} aria-pressed={s.zmap} aria-label={t('z.map')} title={t('z.map')}><I n="zone" /></button>}{game.world.open && <button className="p sq go2 map" onClick={() => game.atlas()} aria-label={t('r.map')} title={t('r.map')}><I n="globe" /></button>}{game.sim.wide && game.sim.geo.home && <button className="p sq go2" onClick={() => game.wild()} aria-label={t('u.wild')} title={t('u.wild')}><I n="flag" /></button>}<button className="p sq" onClick={() => game.scene.zoomAt(game.scene.w / 2, game.scene.h / 2, 0.75)} aria-label={t('u.out')}><I n="minus" /></button><button className="p sq" onClick={() => game.scene.zoomAt(game.scene.w / 2, game.scene.h / 2, 1.333)} aria-label={t('u.in')}><I n="plus" /></button></div></div>
      {DEMO && <Dusk />}<Inspector /><Land /><Zones /><Flow />{!FULL && <Folk />}<div className="bot">{!FULL && <><Acts /><Dock /></>}</div></div>}
    {s.ready && s.atlas && <Atlas />}{!s.finale && <Reward />}{!s.finale && <HallUp />}{!s.finale && !s.stage && s.reward === null && <MarkUp />}{s.debug && <Debug />}
    {s.ready && !s.intro && <Talk />}<Menu /><Story /><Book /><Aims />{s.ready && <Intro />}<Finale /><Gate />{s.ready && !s.intro && <SaveBar />}<div className="toasts" role="status">{s.toasts.map((q) => <div key={q.id} className={`p ${q.bad ? 'no' : ''}`}>{tm(q.m)}</div>)}</div></>
}

