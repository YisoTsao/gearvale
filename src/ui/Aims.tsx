// 小鎮的目標：下一個大目標、最終目標、評級、成就和自由沙盒。規則在 src/sim/goal.ts
import { t, type Key } from '../i18n'
import { AXES, FEAT_IDS, finished, journey, nextAim, progress, rating, type Aim } from '../sim/goal'
import { TIERS, tierOf } from '../sim/hall'
import { WONDER } from '../sim/world'
import { I, thumb } from './App'
import { game } from './game'
import { townKey } from './Hall'
import { ui } from './store'

const aimText = (a: Aim) => a.k === 'hall' ? t('ai.hall', { n: a.n, s: `@${townKey(a.n)}` }) : a.k === 'tower' ? t('ai.tower', { n: a.n }) : a.k === 'feat' ? t('ai.feat', { f: `@ft.${a.id}` }) : t('ai.all')
/** 手機直向只有一小格，用短的 */
const aimShort = (a: Aim) => a.k === 'hall' ? t('ai.hallS', { n: a.n }) : a.k === 'tower' ? t('ai.towerS', { n: a.n }) : a.k === 'feat' ? t(`ft.${a.id}`) : t('ai.allS')
const Bar = ({ v }: { v: number }) => <i className="bar"><i style={{ width: `${Math.round(v * 100)}%` }} /></i>
/** 主畫面左上角一直看得到的兩個目標，點了打開面板 */
export function AimBar() {
  ui((q) => q.rev); const w = game.world, a = nextAim(w)
  return <button className="p aim" onClick={() => game.aims(true)} title={t('ai.open')} aria-label={`${t('ai.next')} ${aimText(a)}. ${t('ai.last')} ${t('ai.end')}. ${t('ai.open')}`}><I n="flag" s={20} /><span><b className="long">{aimText(a)}</b><b className="short">{aimShort(a)}</b><small>{finished(w) ? t('ai.lastDone') : <>{t('ai.last')}<i>{t('ai.end')}</i></>}</small></span></button>
}
function Next({ a }: { a: Aim }) {
  const L = a.k === 'hall' ? TIERS[a.n - 1]!.opens : []
  return <section className="aimc"><small>{t('ai.next')}</small><b>{aimText(a)}</b>{a.k !== 'all' && <Bar v={a.p} />}
    {a.k === 'hall' ? <><p>{L.length ? t('ai.unlock') : t('ai.more', { n: tierOf(a.n).cap })}</p>{L.length > 0 && <div className="opens">{L.map((k) => <span key={k}><img src={thumb(k)} alt="" draggable={false} />{t(`b.${k}`)}</span>)}</div>}<button className="yes" onClick={() => { game.aims(false); game.seeHall() }}>{t('ai.go')}</button></> : <p>{t(a.k === 'tower' ? 'ai.towerText' : a.k === 'feat' ? 'ai.featText' : 'ai.allText')}</p>}</section>
}
function Last() {
  const w = game.world, done = finished(w), j = journey(w)
  return <section className={`aimc last ${done ? 'done' : ''}`}><small>{t(done ? 'ai.lastDone' : 'ai.last')}</small><b>{done && <I n="ok" s={18} />}{t('ai.end')}</b><Bar v={j.now / j.goal} /><img src={thumb('wonder')} alt="" draggable={false} /><p>{t(done ? 'ai.endOk' : 'ai.endText')}</p>{!done && <em>{t('ai.left', { n: j.goal - j.now })}</em>}</section>
}
/** 九級一路排開：做到哪裡、每一級開放什麼 */
const Path = () => { const n = game.world.home.tier; return <><h3>{t('ai.path')}<em>{t('ai.at', { n })}</em></h3><ol className="path">{TIERS.map((q, i) => <li key={i} className={i + 1 < n ? 'ok' : i + 1 === n ? 'now' : ''}><i>{i + 1 < n ? <I n="ok" s={14} /> : i + 1}</i><b>{t(townKey(i + 1))}</b><small>{q.opens.length ? q.opens.map((k) => t(`b.${k}`)).join(' · ') : t('h.cap', { n: q.cap })}</small></li>)}</ol></> }
export const Stars = ({ n }: { n: number }) => <span className="stars" role="img" aria-label={t('rt.stars', { n })}>{[1, 2, 3, 4, 5].map((k) => <svg key={k} viewBox="0 0 24 24" width="22" height="22" className={k <= n ? 'on' : ''} aria-hidden><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z" /></svg>)}</span>
function Rate() {
  const r = rating(game.world)
  return <><h3>{t('rt.title')}<Stars n={r.stars} /><em>{t(`rt.${r.stars}` as Key)}</em></h3><div className="axes">{AXES.map((k) => <div key={k}><b>{t(`rt.${k}`)}<em>{r[k].v}</em></b><Bar v={r[k].v / 100} />{r[k].tip && <small>{t(r[k].tip!)}</small>}</div>)}</div><p className="keys">{t('rt.note')}</p></>
}
function Feats() {
  const w = game.world, n = FEAT_IDS.filter((id) => w.feats[id]).length
  return <><h3>{t('ft.title')}<em>{t('ft.count', { n, m: FEAT_IDS.length })}</em></h3><div className="feats">{FEAT_IDS.map((id) => {
    const q = w.feats[id], p = progress(w, id)
    return <div key={id} className={q ? 'on' : ''}><i>{q ? <I n="ok" s={16} /> : null}</i><span><b>{t(`ft.${id}`)}</b><small>{t(`fx2.${id}`)}</small>{!q && p.goal > 1 && <Bar v={p.p} />}</span><em>{q ? q.at < 0 ? t('ft.old') : new Date(q.day).toLocaleDateString(ui.getState().lang === 'en' ? 'en' : 'zh-TW', { month: 'short', day: 'numeric' }) : p.goal > 1 ? `${p.now}/${p.goal}` : ''}</em></div>
  })}</div></>
}
function Sand() {
  const w = game.world, on = w.home.free, ok = finished(w)
  return <><h3>{t('sb.title')}{on && <em>{t('sb.isOn')}</em>}</h3><p className="sand">{t(ok ? 'sb.note' : 'sb.lock')}</p>{ok && <button className={on ? 'no2' : 'yes'} onClick={() => game.sandbox(!on)}>{t(on ? 'sb.off' : 'sb.on')}</button>}</>
}
export function Aims() {
  const on = ui((q) => q.aims); ui((q) => q.rev); if (!on) return null; const off = () => game.aims(false), w = game.world
  return <div className="veil" onPointerDown={(e) => { if (e.target === e.currentTarget) off() }}><div className="p dlg aims" role="dialog" aria-label={t('ai.title')}><header><b>{t('ai.title')}</b><button onClick={off} aria-label={t('u.close')}><I n="x" /></button></header>
    <div className="two3"><Next a={nextAim(w)} /><Last /></div>{finished(w) && <Sand />}<Path /><Rate /><Feats />{w.phase < WONDER.length && <Sand />}</div></div>
}
