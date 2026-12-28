// 地標修復線：每個地標一張修復委託，走委託板的支線位置，但沒有期限，先放著進度也會留著。數字都是可以調的提案
import { TPS, type Item } from './data'
import type { Who } from './cast'
import type { Gift } from './board'
export type MarkId = 'mill' | 'view' | 'light' | 'mine'
/** from：完成第幾個委託後才輪到它；item 選那時已經會做、而且主線正好不要的東西 */
export interface Mark { by: Who; item: Item; n: number; from: number; gift: Gift }
export const MARKS: Record<MarkId, Mark> = {
  mill: { by: 'di', item: 'gear', n: 24, from: 4, gift: 'store' },
  view: { by: 'wen', item: 'tube', n: 36, from: 6, gift: 'men' },
  light: { by: 'ling', item: 'wire', n: 24, from: 8, gift: 'men' },
  mine: { by: 'shi', item: 'tube', n: 40, from: 9, gift: 'store' },
}
export const MARK_IDS = Object.keys(MARKS) as MarkId[]
/** 先放著之後，多久才會再自己拿出來問（秒）；年表和地圖上隨時可以開始 */
export const MARK_REST = 240
/** 年表的一則：遊戲跑到第幾步、哪一天（毫秒） */
export interface Note { at: number; day: number }
/** 遊戲時間第幾分鐘 */
export const minute = (n: Note) => Math.max(1, Math.round(n.at / TPS / 60))
