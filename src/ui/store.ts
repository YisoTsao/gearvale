import { create } from 'zustand'
import { msg, type Key, type Lang, type Msg, type Vars } from '../i18n'
import type { Kind } from '../sim/data'
import type { Decor } from '../sim/decor'
import type { Who } from '../sim/cast'
import type { Gift } from '../sim/board'
import type { MarkId } from '../sim/marks'
import type { SiteId } from '../sim/world'
export type Tool = { k: 'deco'; d: Decor } | { k: 'road' } | { k: 'del' } | { k: 'bld'; kind: Kind } | { k: 'move'; ids: number[] } | null
/** gate：讀檔出狀況時擋在開場前面的對話框。read 讀不到、bad 打不開、found 恢復後發現先前的存檔 */
export type Gate = 'read' | 'bad' | 'found' | null
/** 工具列分類：工坊、生活、運輸、地標 */
export type Tab = 'make' | 'live' | 'move' | 'mark' | 'deco'
export interface UI {
  lang: Lang; ready: boolean; load: number; fatal: string; rev: number; sel: number; tool: Tool; speed: number; toasts: { id: number; m: Msg; bad: boolean }[]; reward: number | null; pending: { m: Msg; ok: boolean; bad: boolean } | null
  menu: boolean; intro: boolean; /** 從選單重看故事與玩法 */ story: boolean; /** 小鎮年表開著 */ book: boolean; /** 目標面板開著 */ aims: boolean; /** 剛修好的地標和獎勵 */ mark: { m: MarkId; g: Gift } | null; /** 正在說話的鎮民；who 是空的就是一般人 */ talk: { who: Who | null; k: Key; id: number } | null; finale: boolean; /** 結尾是世界工程完工 */ won: boolean; /** 世界地圖開著 */ atlas: boolean; /** 地圖上選到的地點 */ site: SiteId | ''; /** 正要從哪個港站開航線：城市:建築編號 */ port: string; /** 鎮公所剛升到第幾級，0 是沒有 */ stage: number; touch: boolean; savedAt: number; lowMotion: boolean; quick: boolean; music: boolean; sfx: boolean; orderOpen: boolean; /** 展開的是支線還是事件；空的就看主線 */ job: '' | 'side' | 'event'; /** 選到還沒開墾的區塊：區塊編號 + 1，0 是沒有 */ land: number; /** 看哪個分區，0 是沒有 */ zone: number; /** 分區圖開著 */ zmap: boolean; /** 物流面板開著 */ flow: boolean; /** 居民面板開著 */ folk: boolean; /** 居民剛開口，還沒看過面板 */ folkNew: boolean; /** 工具列分類 */ tab: Tab; /** 面板上正在看的融合方案，-1 是沒有 */ fuse: number
  gate: Gate; saveErr: boolean; debug: boolean; /** 完工預覽：介面收起來了 */ bare: boolean; other: '' | 'busy' | 'newer'
}
export const ui = create<UI>(() => ({ lang: 'en', ready: false, load: 0, fatal: '', rev: 0, sel: 0, tool: null, speed: 1, toasts: [], reward: null, pending: null, menu: false, intro: false, story: false, book: false, aims: false, mark: null, talk: null, finale: false, won: false, atlas: false, site: '', port: '', stage: 0, touch: matchMedia('(pointer: coarse)').matches, savedAt: 0, lowMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, quick: false, music: true, sfx: true, orderOpen: true, job: '', fuse: -1, land: 0, zone: 0, zmap: false, flow: false, folk: false, folkNew: false, tab: 'make', gate: null, saveErr: false, debug: false, bare: false, other: '' }))
let n = 0
export const toast = (m: Msg, bad = false) => { const id = ++n, key = JSON.stringify(m); ui.setState((s) => ({ toasts: [...s.toasts.filter((t) => JSON.stringify(t.m) !== key).slice(-2), { id, m, bad }] })); setTimeout(() => ui.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), bad ? 4600 : 3200) }
export const say = (k: Key, v?: Vars) => toast(msg(k, v))
let bt = 0
export const reward = (i: number) => { ui.setState({ reward: i }); clearTimeout(bt); bt = window.setTimeout(() => ui.setState({ reward: null }), 11000) }
let mt = 0
/** 地標修好的橫幅，幾秒後收起來 */
export const markUp = (m: MarkId, g: Gift) => { clearTimeout(mt); ui.setState({ mark: { m, g } }); mt = window.setTimeout(() => ui.setState({ mark: null }), 6500) }
