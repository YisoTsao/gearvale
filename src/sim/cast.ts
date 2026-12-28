import type { Key } from '../i18n'
/** 有名字的鎮民：溫伯（鎮長）、小滴（鐘錶匠）、石叔（老礦工）、鈴鈴（送貨員，吉祥物）。名字 w.*、職稱 j.*、說的話 tk.* 都在字典裡 */
export type Who = 'wen' | 'di' | 'shi' | 'ling'
/** 街上的人幾句輪著說；到別的城市用最後一組 */
export const LINES = 3, AWAY = 10
/** 有名字的人說的話分四段：前三個委託、修好纜車之前、全部委託完成之前、之後 */
export const chapter = (order: number) => (order < 3 ? 0 : order < 6 ? 1 : order < 9 ? 2 : 3)
/** 這個人現在會說什麼：跟著完成了幾個委託改變；n 是第幾次說話 */
export const line = (who: Who | null, order: number, home: boolean, n: number): Key => (who ? `tk.${who}.${chapter(order)}` : `tk.${home ? Math.min(order, AWAY - 1) : AWAY}.${n % LINES}`) as Key
