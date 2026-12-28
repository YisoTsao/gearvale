// 鎮公所：等級、升級條件、下一級會開放什麼。規則在 src/sim/hall.ts 和 src/sim/world.ts
import { t, type Key } from '../i18n'
import { HELP, MAXT, WIDE, tierOf } from '../sim/hall'
import { WONDER } from '../sim/world'
import { I, Ico, thumb } from './App'
import { storeUp } from './Flow'
import { game } from './game'
import { ui } from './store'

/** 這一級的小鎮叫什麼 */
export const townKey = (n: number) => (n < WIDE ? `h.name.${n}` : `g.${n - WIDE + 1}`) as Key
/** 升到第 n 級除了新建物還多了什麼 */
function perks(n: number): string[] {
  const a = tierOf(n - 1), b = tierOf(n), L: string[] = []; if (b.cap > a.cap) L.push(t('h.cap', { n: b.cap }))
  if (n === 2) L.push(t('h.area2')); if (n === 3) L.push(t('h.area3')); if (n === WIDE) L.push(t('h.area4', { n: b.lots })); else if (b.lots > a.lots) L.push(b.lots > 99 ? t('h.lotsAll') : t('h.lots', { n: b.lots }))
  if (n > 1) L.push(storeUp(n - 1)); if (n === WIDE + 1) L.push(t('h.city')); L.push(t('h.help', { n: HELP })); return L
}
const Opens = ({ n }: { n: number }) => { const L = tierOf(n).opens; return L.length ? <div className="opens">{L.map((k) => <span key={k}><img src={thumb(k)} alt="" draggable={false} />{t(`b.${k}`)}</span>)}</div> : null }
/** 條件一條一條列，達成的打勾 */
const Needs = () => <>{game.world.goals().map((q, i) => { const ok = q.now >= q.goal; return <small key={q.k} className={`stp ${ok ? 'ok' : 'now'}`}><i>{ok ? <I n="ok" s={13} /> : i + 1}</i><span>{t(q.k)}{q.goal > 1 && !ok ? ` ${q.now}/${q.goal}` : ''}</span></small> })}</>
const Mats = () => { const S = game.world.home.stock; return <div className="mats">{game.world.fee().map(([i, n]) => <span key={i} className={S[i] < n ? 'no' : ''}><Ico i={i} s={22} />{Math.min(S[i], n)}/{n}</span>)}</div> }

/** 終局先說清楚：9 級開放環球展覽塔 */
const Final = () => <button className="final" onClick={() => game.aims(true)}><img src={thumb('wonder')} alt="" draggable={false} /><span><b>{t('h.last')}</b><small>{t('ai.look')}</small></span></button>
/** 鎮公所面板的升級區 */
export function Hall() {
  const s = game.sim, w = game.world, n = s.tier + 1, now = <p className="row">{t(townKey(s.tier))}<em>{t('h.now', { n: tierOf(s.tier).cap })}</em></p>
  if (!s.geo.home) return <div className="hall">{now}<p className="keys">{t('h.follow')}</p><button className="no2" onClick={() => game.seeHall()}>{t('h.see')}</button></div>
  if (s.tier >= MAXT) return <div className="hall">{now}<p className="keys">{t('h.max')}</p><Final /></div>
  return <div className="hall">{now}<h3>{t('h.next', { n, s: `@${townKey(n)}` })}</h3><h4>{t('h.need')}</h4><Needs /><h4>{t('h.cost')}</h4><Mats />
    <button className="add" disabled={!w.ready} onClick={() => game.upgradeHall()}><I n="up" s={18} />{t('h.do')}</button>
    <h4>{t('h.open')}</h4><Opens n={n} />{perks(n).map((x) => <span key={x} className="perk"><I n="ok" s={16} />{x}</span>)}<Final /></div>
}
/** 條件都到了：左上角提醒，點了就去鎮公所 */
export function Ready() { ui((q) => q.rev); const sel = ui((q) => q.sel); return game.world.ready && sel !== game.sim.hall.id ? <button className="p tip" onClick={() => game.seeHall()}><I n="up" s={20} />{t('h.ready')}</button> : null }
/** 委託都完成後，左上角改放升下一級的目標 */
export function Goals({ open }: { open: boolean }) {
  const w = game.world, G = w.goals(), n = w.home.tier, end = w.phase >= WONDER.length, F = w.fee().map(([i, m]) => Math.min(1, w.home.stock[i] / m)), all = [...G.map((q) => q.now / q.goal), ...F]
  return <button className="p goal" onClick={() => ui.setState({ orderOpen: !open, job: '' })} aria-expanded={open}><b><span className="ot">{t(townKey(n))}</span><em>{n}/{MAXT}</em></b><i className="bar"><i style={{ width: `${end ? 100 : (all.reduce((a, b) => a + b, 0) / Math.max(1, all.length)) * 100}%` }} /></i>
    {open && <><small className="say">{end ? t('r.max') : n < MAXT ? t('h.next', { n: n + 1, s: `@${townKey(n + 1)}` }) : t('o.world')}</small>{!end && <><Needs />{F.length > 0 && <Mats />}</>}</>}</button>
}
/** 升級完的橫幅 */
export function HallUp() { const n = ui((q) => q.stage); return n > 1 ? <div className="p banner" role="status"><small>{t('h.up', { n })}</small><b>{t(townKey(n))}</b><Opens n={n} />{perks(n).slice(0, 2).map((x) => <p key={x}><I n="plus" s={16} /><span>{x}</span></p>)}</div> : null }
