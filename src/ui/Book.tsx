// 小鎮年表：四個地標的修復狀況，和已經發生的事。只寫真的完成的，規則在 src/sim/marks.ts
import { t, type Key } from '../i18n'
import { MARKS, MARK_IDS, minute, type MarkId, type Note } from '../sim/marks'
import { ORDERS, okey } from '../sim/orders'
import { Face, I, Ico } from './App'
import { game } from './game'
import { ui } from './store'
/** 插圖：四個地標排成一列，上排待修、下排修好 */
const Pic = ({ m, on }: { m: MarkId; on: boolean }) => <i className="pic" aria-hidden="true" style={{ backgroundImage: 'url(./a/m_pic.webp)', backgroundPosition: `${(MARK_IDS.indexOf(m) * 100) / 3}% ${on ? 100 : 0}%` }} />
const when = (n: Note | undefined) => n ? t('an.at', { d: new Date(n.day).toLocaleDateString(ui.getState().lang === 'en' ? 'en' : 'zh-TW', { year: 'numeric', month: 'short', day: 'numeric' }), n: minute(n) }) : t('an.old')
function Mark({ m }: { m: MarkId }) {
  const b = game.world.home.board, q = MARKS[m], on = b.fixed(m), due = b.due(m), n = b.gave(m), busy = b.side?.mark === m && b.side.on
  return <div className={`mark ${on ? 'on' : due ? 'due' : ''}`}><Pic m={m} on={on} /><div><b>{on && <I n="ok" s={16} />}{t(`mk.${m}`)}</b>
    <small>{on ? when(b.log[m]) : due ? t(`mkw.${m}`) : t('an.wait', { o: `@${okey(q.from - 1, 't')}` })}</small>
    {due && <span className="ask"><Face w={q.by} s={26} /><Ico i={q.item} s={22} />{n}/{q.n}{busy && <em>{t('an.doing')}</em>}</span>}
    <span className="acts2">{due && !busy && <button className="yes" onClick={() => game.repair(m)}>{t(n ? 'an.go' : 'an.start')}</button>}<button className="no2" onClick={() => game.seeMark(m)}>{t('b2.see')}</button></span></div></div>
}
export function Book() {
  ui((q) => q.rev); if (!ui((q) => q.book)) return null; const s = game.world.home, b = s.board, off = () => ui.setState({ book: false })
  const L: { k: string; x: Key; n?: Note }[] = [...ORDERS.slice(0, s.order).map((_, i) => ({ k: `o${i}`, x: `an.o${i}` as Key, n: b.log[`o${i}`] })), ...MARK_IDS.filter((m) => b.fixed(m)).map((m) => ({ k: m, x: `an.${m}` as Key, n: b.log[m] }))].sort((p, q) => (p.n?.at ?? 0) - (q.n?.at ?? 0)), all = ORDERS.length + MARK_IDS.length
  return <div className="veil" onPointerDown={(e) => { if (e.target === e.currentTarget) off() }}><div className="p dlg book" role="dialog" aria-label={t('m.book')}><header><b>{t('m.book')}<em>{t('an.count', { n: L.length, m: all })}</em></b><button onClick={off} aria-label={t('u.close')}><I n="x" /></button></header>
    <div className="marks">{MARK_IDS.map((m) => <Mark key={m} m={m} />)}</div>
    {L.length ? <ol>{L.map((q) => <li key={q.k}><small>{when(q.n)}</small>{t(q.x)}</li>)}</ol> : <p className="keys">{t('an.none')}</p>}</div></div>
}
/** 地標修好的橫幅 */
export function MarkUp() { const q = ui((s) => s.mark); return q ? <div className="p banner" role="status"><small>{t('an.done')}</small><b>{t(`mk.${q.m}`)}</b><div className="re"><Face w={MARKS[q.m].by} s={72} /><span>{t(`mkr.${q.m}`)}</span></div><p><I n="plus" s={16} /><span><em>{t('o.get')}</em>{t(`v2.${q.g}`)}</span></p></div> : null }
