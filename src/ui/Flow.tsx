// 物流面板：每種資源的產量、消耗、存量，和現在卡在哪裡。規則在 src/sim/flow.ts
import { t, type Key } from '../i18n'
import { ROOM } from '../sim/board'
import { TIERS } from '../sim/hall'
import { NEAR, flow, necks, type Neck } from '../sim/flow'
import { I, Ico } from './App'
import { game } from './game'
import { ui } from './store'

/** 一句話說明卡在哪、怎麼解 */
export function advice(q: Neck): string {
  const s = game.sim, b = s.blds.get(q.b), v = { i: `@i.${q.i}`, b: `@b.${q.k}`, a: s.stock[q.i], n: s.spare, m: s.tier + 1 }
  const e = q.why === 'cut' && b && s.trouble(b); if (e) return t(`d.${e.k}Long`, { b: `@b.${b.kind}`, s: `@b.${s.blds.get(e.at)?.kind}`, i: v.i })
  return t((q.why === 'men' ? 'f.short' : q.why === 'slow' && b && b.floors.length >= s.top(b.kind) ? 'f.slowMore' : `f.${q.why}`) as Key, v)
}
/** 第 n 級到下一級，倉庫上限怎麼變 */
export const storeUp = (n: number) => { const a = TIERS[n - 1]!.store, b = TIERS[n]?.store; const k = ROOM * game.world.home.board.gifts.store; return b ? t('h.store', { a: a.ingot + k, b: b.ingot + k, c: a.tube + k, d: b.tube + k }) : t('h.storeMax') }
/** 委託卡上的一行：點了打開物流面板 */
export function Stuck() { const q = necks(game.sim).find((n) => n.why !== 'give'); return q && q.why !== 'cut' && q.why !== 'none' ? <button className="why" onClick={() => game.flow(true)}><I n="flow" s={16} /><span>{advice(q)}</span></button> : null }
export function Flow() {
  const on = ui((q) => q.flow && !q.sel && !q.land && !q.zone && !q.zmap); ui((q) => q.rev); if (!on) return null
  const s = game.sim, f = flow(s), short = f.necks.some((q) => q.why === 'men'), bad = new Set(f.necks.filter((q) => q.why !== 'men').map((q) => q.i))
  return <div className="p insp flow" aria-label={t('f.title')}><header><b>{t('f.title')}</b><button onClick={() => game.flow(false)} aria-label={t('u.close')}><I n="x" /></button></header>
    {f.necks.length ? f.necks.map((q) => <button key={q.why + q.i} className="neck" onClick={() => (q.why === 'give' ? game.give() : q.b ? game.focus(q.b) : game.flow(true))}><Ico i={q.i} s={26} /><span>{advice(q)}</span>{q.why === 'give' ? <I n="ok" s={18} /> : q.b ? <I n="go" s={18} /> : null}</button>) : <p className="row">{t('f.fine')}</p>}
    <table><thead><tr><th /><th>{t('f.make')}</th><th>{t('f.use')}</th><th>{t('f.have')}</th></tr></thead><tbody>{f.rows.map((r) => <tr key={r.i} className={bad.has(r.i) ? 'no' : ''}><td><div><Ico i={r.i} s={24} /><span>{t(`i.${r.i}`)}</span></div></td><td>{r.make}</td><td>{r.use}</td><td className={r.store && r.have >= r.room * NEAR ? 'near' : ''}>{r.have}/{r.room}{r.full && <small>{t('f.full')}</small>}</td></tr>)}
      <tr className={short ? 'no' : ''}><td><div><I n="man" s={20} /><span>{t('r.men')}</span></div></td><td colSpan={3}>{t('f.men', { a: f.busy, b: f.men })}</td></tr></tbody></table>
    <p className="keys">{t('f.note')}</p><p className="keys">{storeUp(s.tier)}</p><button className="no2" onClick={() => game.seeHall()}><I n="up" s={18} />{t('h.see')}</button></div>
}
