// 完工預覽的導覽列：跳到每一座城市、每一個看點，切換日夜，收起介面看乾淨的畫面。只有網址加 ?full 才會出現
import { useState } from 'react'
import { t, type Key } from '../i18n'
import { CITY_IDS } from '../sim/world'
import { game } from './game'
import { ui } from './store'

const SPOTS: [Key, () => void][] = [['fl.town', () => game.home()], ['fl.hill', () => game.hill()], ['fl.wild', () => game.wild()], ['fl.tower', () => game.tower()]]
export function Tour() {
  ui((q) => q.rev); const cur = game.world.cur, bare = ui((q) => q.bare), [wait, setWait] = useState('')
  // 第一次去的城市要現場蓋，先讓按鈕換成「正在蓋」再開始算
  const go = (id: (typeof CITY_IDS)[number]) => { if (wait || id === cur) return; setWait(id); setTimeout(() => { game.visit(id); setWait('') }, 60) }
  if (bare) return <button className="p unbare" onClick={() => ui.setState({ bare: false })}>{t('fl.show')}</button>
  return <div className="tour"><div className="p" role="group" aria-label={t('fl.spots')}>
    {cur === 'home' && SPOTS.map(([k, f]) => <button key={k} onClick={f}>{t(k)}</button>)}{cur !== 'home' && <button onClick={() => game.home()}>{t('fl.center')}</button>}<button onClick={() => game.whole()}>{t('fl.all')}</button><i /><button onClick={() => game.scene.dusk()}>{t('fx.night')}</button><button onClick={() => { game.select(0); ui.setState({ bare: true }) }}>{t('fl.hide')}</button></div>
    <div className="p dark" role="group" aria-label={t('fl.cities')}>{CITY_IDS.map((c) => <button key={c} className={c === cur ? 'on' : ''} aria-pressed={c === cur} onClick={() => go(c)}>{wait === c ? t('fl.wait') : t(`v.${c}` as Key)}</button>)}</div></div>
}
