// 委託板：主線下面的支線訂單和事件。規則在 src/sim/board.ts
import { t, type Key } from '../i18n'
import { FIX, TERMS, eventBy, gk, sideBy, type Event, type Gift, type Side } from '../sim/board'
import { TPS, type Item } from '../sim/data'
import { chainOf } from '../sim/flow'
import { Face, I, Ico, Name } from './App'
import { game } from './game'
import { ui } from './store'

/** 剩下的時間 */
const clock = (n: number) => { const s = Math.max(0, Math.ceil(n / TPS)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
/** 支線和主線共用哪些東西；只說最靠近成品的兩種 */
function fight(i: Item): Item[] { const m = game.sim.main; if (!m) return []; const A = chainOf(m.item), L = [...chainOf(i)].filter((k) => A.has(k)); return L.filter((k) => !L.some((q) => q !== k && chainOf(q).has(k))).slice(0, 2) }
/** 收貨中的單子：交付庫存、改變送貨順序 */
function Work({ k, q }: { k: 'side' | 'event'; q: Side | Event }) {
  const b = game.sim.board, on = b.focus === k, n = b.spare(k)
  return <>{n > 0 && <button className="give" onClick={() => game.giveJob(k)}><Ico i={q.item} s={22} /><span>{t('b2.give', { n })}</span></button>}
    <p className="keys">{t(on ? 'b2.isFirst' : b.focus === 'main' ? 'b2.isMain' : 'b2.first')}</p><div className="two2"><button className={on ? 'no2' : 'yes'} onClick={() => game.prefer(on ? 'main' : k)}>{t(on ? 'b2.main' : 'b2.first')}</button>{k === 'side' && <button className="no2" onClick={() => game.dropSide()}>{t('mark' in q && q.mark ? 'an.later' : 'b2.stop')}</button>}</div></>
}
function SideCard({ q }: { q: Side }) {
  const open = ui((s) => s.job === 'side'), F = fight(q.item), w = sideBy(q)
  return <div className={`p goal job ${q.on ? 'act' : ''}`}><button className="gh" aria-expanded={open} onClick={() => ui.setState({ job: open ? '' : 'side' })}><b><Ico i={q.item} s={26} /><span className="ot">{q.mark ? t(`mk.${q.mark}`) : t('b2.side')}{game.sim.board.focus === 'side' && <I n="up" s={15} />}</span><em>{q.on ? `${q.got}/${q.n}` : q.mark && q.got ? `${q.got}/${q.n}` : `×${q.n}`}</em></b>{q.on ? <><i className="bar"><i style={{ width: `${(q.got / q.n) * 100}%` }} /></i><small className="tm">{q.mark ? t('an.nolimit') : t('b2.left', { t: clock(q.left) })}</small></> : <small className="tm">{t('b2.prize', { g: `@${gk(q.gift)}` })}</small>}</button>
    {open && <><small className="say"><Face w={w} /><span><Name w={w} /><span className="says">{t(q.mark ? `mkw.${q.mark}` : (`so.${q.item}` as Key))}</span></span></small>{q.on && <small className="pz">{t('b2.prize', { g: `@${gk(q.gift)}` })}</small>}<small className="fight">{F.length ? t('b2.fight', { i: `@${F.map((i) => `i.${i}`).join('+')}` }) : t('b2.free')}</small>
      {q.on ? <Work k="side" q={q} /> : <><small>{q.mark ? t('an.keep') : t('b2.limit', { n: TERMS[q.gift].sec / 60 })}</small><div className="two2"><button className="yes" onClick={() => game.takeSide()}>{t('b2.take')}</button><button className="no2" onClick={() => game.dropSide()}>{t(q.mark ? 'an.later' : 'b2.other')}</button></div><small className="tm gone">{t('b2.gone', { t: clock(q.left) })}</small></>}</>}</div>
}
function EventCard({ q }: { q: Event }) {
  const open = ui((s) => s.job === 'event'), s = game.sim, b = s.board, on = q.soon <= 0, buy = q.t === 'fest' || q.t === 'night', w = eventBy(q), v = { i: `@i.${q.item}`, n: q.t === 'break' ? FIX : q.n }, L: Gift[] = ['brisk', 'deco']
  return <div className={`p goal job ev ${on ? 'act' : ''}`}><button className="gh" aria-expanded={open} onClick={() => ui.setState({ job: open ? '' : 'event' })}><b>{q.t === 'break' ? <I n="road" s={24} /> : <Ico i={q.item} s={26} />}<span className="ot">{t(`b2.${q.t}`)}{b.focus === 'event' && <I n="up" s={15} />}</span>{buy && <em>{on ? `${q.got}/${q.n}` : `×${q.n}`}</em>}</b>{buy && on && <i className="bar"><i style={{ width: `${(q.got / q.n) * 100}%` }} /></i>}<small className="tm">{on ? t('b2.left', { t: clock(q.left) }) : t('b2.in', { t: clock(q.soon) })}</small></button>
    {open && <><small className="say">{q.t === 'trader' ? <img className="face" src="./a/c_shang.webp" width={44} height={44} alt="" draggable={false} /> : <Face w={w} />}<span>{q.t === 'trader' ? null : <Name w={w} />}<span className="says">{t(`b2.${q.t}${on ? 'X' : 'W'}`, v)}</span></span></small>
      {buy && <small className="pz">{t('b2.prize', { g: `@${gk(q.gift)}` })}</small>}{buy && on && <Work k="event" q={q} />}
      {q.t === 'trader' && on && <>{L.map((g) => <button key={g} className="give" disabled={s.stock[q.item] < q.n || !b.can(g)} onClick={() => game.trade(g)}><span>{t(gk(g))}</span><Ico i={q.item} s={20} />{q.n}</button>)}<small className="tm">{t('b2.deals', { n: q.deals })}</small></>}
      {q.t === 'break' && <div className="two2"><button className="yes" disabled={s.stock.tube < FIX} onClick={() => game.mend()}>{t(on ? 'b2.fix' : 'b2.brace')} <Ico i="tube" s={20} />{s.stock.tube < FIX ? `${s.stock.tube}/${FIX}` : FIX}</button><button className="no2" onClick={() => game.seeBreak()}>{t('b2.see')}</button></div>}</>}</div>
}
/** 手機橫著拿的時候高度不夠：主線、事件、支線一次只展開一張，其他的縮成旁邊的小鈕 */
export const short = () => innerHeight <= 560
function Tab({ k, i, on, tx, name }: { k: '' | 'side' | 'event'; i: Item | null; on: boolean; tx: string; name: string }) { return <button className={`p tab ${k} ${on ? 'act' : ''}`} aria-label={`${name} ${tx}`} onClick={() => ui.setState({ job: k, ...(k ? {} : { orderOpen: true }) })}>{i ? <Ico i={i} s={24} /> : <I n="road" s={22} />}<span>{tx}</span></button> }
export function Board() {
  ui((q) => q.rev); const job = ui((q) => q.job), hide = ui((q) => q.sel > 0 && innerWidth <= 560), s = game.sim, b = s.board, e = b.event, d = b.side, m = s.main; if (!b.open || hide) return null
  const brisk = b.brisk > 0 && <div className="p chip" role="status" aria-label={t('b2.brisk', { t: clock(b.brisk) })}><I n="man" s={18} /><span>{short() ? clock(b.brisk) : t('b2.brisk', { t: clock(b.brisk) })}</span></div>
  if (!short()) return <>{e && <EventCard q={e} />}{d && <SideCard q={d} />}{brisk}</>
  return <>{job === 'event' && e && <EventCard q={e} />}{job === 'side' && d && <SideCard q={d} />}<div className="tabs2">{job && m && <Tab k="" i={m.item} on={b.focus === 'main'} tx={`${s.got}/${m.n}`} name={t('b2.mainJob')} />}{e && job !== 'event' && <Tab k="event" i={e.t === 'break' ? null : e.item} on={b.focus === 'event'} tx={clock(e.soon > 0 ? e.soon : e.left)} name={t(`b2.${e.t}`)} />}{d && job !== 'side' && <Tab k="side" i={d.item} on={b.focus === 'side'} tx={d.on ? `${d.got}/${d.n}` : `×${d.n}`} name={t('b2.side')} />}{brisk}</div></>
}
