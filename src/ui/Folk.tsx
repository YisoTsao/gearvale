// 居民面板：民宅想要什麼、供應夠不夠、幸福度帶來什麼，以及這批材料要先蓋哪一種。規則在 src/sim/folk.ts
import { t, type Key } from '../i18n'
import { DEFS, type Kind } from '../sim/data'
import { CHEER, JOY_SPEED, THANKS, WANTS, WANT_IDS, type Want } from '../sim/folk'
import { tierOf } from '../sim/hall'
import type { Bld } from '../sim/sim'
import { Face, I, Ico, Name, thumb } from './App'
import { game } from './game'
import { ui } from './store'

const MAKER: Record<Want, Kind> = { food: 'garden', goods: 'shop' }
const pct = (joy: number) => Math.round((JOY_SPEED * joy))
/** 頂欄的愛心：現在的幸福度 */
export function Heart() {
  ui((q) => q.rev); const on = ui((q) => q.folk), fresh = ui((q) => q.folkNew), f = game.sim.folk; if (!f.open) return null
  return <button className={`p heart ${on ? 'on' : ''} ${fresh ? 'new' : ''}`} aria-pressed={on} aria-label={t('fk.open', { n: Math.round(f.joy) })} title={t('fk.title')} onClick={() => game.folk(!on)}><I n="heart" s={20} /><span>{Math.round(f.joy)}</span></button>
}
/** 民宅面板：門口還剩多少 */
export function Pantry({ all }: { all: Bld[] }) {
  const f = game.sim.folk, L = all.filter((b) => f.counts(b)); if (!L.length) return null
  return <><div className="inv">{WANT_IDS.map((w) => { const n = L.reduce((a, b) => a + b.inv[w], 0); return <span key={w} className={n ? '' : 'no'}><Ico i={w} s={26} />{n}<small>/{L.reduce((a, b) => a + f.cap(b, w), 0)}</small></span> })}</div><button className="no2" onClick={() => game.folk(true)}><I n="heart" s={18} />{t('fk.see')}</button></>
}
/** 一種建物：花什麼、換到什麼 */
function Choice({ k, x }: { k: Kind; x: string }) {
  const s = game.sim, c = s.cost(k), no = s.stock.ingot < c.ingot || s.stock.tube < c.tube
  return <button className={`pick ${no ? 'poor' : ''}`} onClick={() => { game.folk(false); game.setTool({ k: 'bld', kind: k }) }}><img src={thumb(k)} width={46} height={38} alt="" draggable={false} /><span><b>{t(`b.${k}`)}</b><small>{x}</small></span><u>{(['ingot', 'tube'] as const).filter((i) => c[i]).map((i) => <span key={i} className={s.stock[i] < c[i] ? 'no' : ''}><Ico i={i} s={18} />{c[i]}</span>)}</u></button>
}
export function Folk() {
  const on = ui((q) => q.folk && !q.sel && !q.land && !q.zone && !q.zmap && !q.flow); ui((q) => q.rev); const s = game.sim, f = s.folk; if (!on || !f.open) return null
  const H = f.homes(), S = tierOf(s.tier).store, can = f.supply(), few = (w: Want) => H.filter((b) => !b.inv[w]).length, need = WANT_IDS.filter((w) => can[w] < f.demand(w)), L: [Kind, string][] = [...need.map((w): [Kind, string] => [MAKER[w], can[w] ? t('fk.moreOf', { i: `@i.${w}` }) : t('fk.gain', { n: pct(WANTS[w].joy) })]), ['house', t('fk.house')]]
  const fits = (g: Kind[]) => (['ingot', 'tube'] as const).every((i) => g.reduce((n, k) => n + s.cost(k)[i], 0) <= s.stock[i]), ok = L.map((q) => q[0]).filter((k) => fits([k])), one = ok.length > 1 && !ok.some((a) => ok.some((b) => a !== b && fits([a, b]))), mood: Key = f.joy >= 95 ? 'fk.say3' : can.food && f.met('food') > 0.5 ? 'fk.say2' : 'fk.say1'
  return <div className="p insp folk" aria-label={t('fk.title')}><header><b><I n="heart" s={20} />{t('fk.title')}</b><button onClick={() => game.folk(false)} aria-label={t('u.close')}><I n="x" /></button></header>
    <small className="say"><Face w="ling" /><span><Name w="ling" /><span className="says">{t(mood)}</span></span></small>
    <div className="joy"><b>{t('fk.joy')}<em className={f.joy >= 1 ? 'up' : ''}>{t('fk.fast', { n: pct(f.joy) })}</em><em>{Math.round(f.joy)}/100</em></b><i className="bar"><i style={{ width: `${f.joy}%` }} /><u style={{ left: `${CHEER}%` }} /></i><small className={f.happy ? 'up' : ''}>{t(f.happy ? 'fk.thanks' : 'fk.thanksAt', { n: CHEER, a: Math.round(S.ingot * THANKS), b: Math.round(S.tube * THANKS) })}</small></div>
    <h4>{t('fk.next')}</h4>{one && <p className="one">{t('fk.one')}</p>}
    {WANT_IDS.map((w) => { const n = few(w), low = need.includes(w), x = L.find((q) => q[0] === MAKER[w]); return <div key={w} className={`want ${n ? 'no' : ''}`}><Ico i={w} s={32} /><span><b>{t(`i.${w}`)}<em>{n ? t('fk.few', { n, m: H.length }) : <I n="ok" s={18} />}</em></b><small>{can[w] ? t('fk.rate', { a: Math.round(f.demand(w) * 10) / 10, b: Math.round(can[w] * 10) / 10 }) : t('fk.none', { a: Math.round(f.demand(w) * 10) / 10, b: `@b.${MAKER[w]}` })}</small>{low && can[w] > 0 && <small className="warn2">{t('fk.low')}</small>}</span>{x && <Choice k={x[0]} x={x[1]} />}</div> })}
    <Choice k="house" x={t('fk.house')} />
    <h4>{t('fk.first')}</h4><div className="two2" role="radiogroup" aria-label={t('fk.first')}>{([false, true] as const).map((v) => <button key={String(v)} role="radio" aria-checked={f.first === v} className={f.first === v ? 'yes' : 'no2'} onClick={() => game.folkFirst(v)}>{t(v ? 'fk.home' : 'fk.order')}</button>)}</div>
    <p className="keys">{t('fk.note')}</p></div>
}
