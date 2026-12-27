/** 座標系：小鎮是 0..39 見方，礦山在西邊河對岸（x 為負），新大陸在東邊過橋之後（x 從 72 開始）。
 *  所有城市共用同一組格子編號，陣列用 W×H 攤平；哪些格子真的能用，由 geo.ts 依地形決定 */
export const N = 40
/** 區塊邊長（格） */
export const CH = 32
/** 新大陸的左下角；區塊從這裡對齊，橋的那一列剛好在第 0 列區塊中間 */
export const WX = 72, WY = 4
export const W = 640, H = 512, OX = 56, OY = 252
export const AREA = W * H
export const MT = { x0: -33, y0: 5, x1: -10, y1: 32 }
export const idx = (x: number, y: number) => (y + OY) * W + x + OX
export const xOf = (i: number) => (i % W) - OX
export const yOf = (i: number) => ((i / W) | 0) - OY
/** 在哪個區塊；負座標也正確 */
export const cxOf = (x: number) => Math.floor((x - WX) / CH)
export const cyOf = (y: number) => Math.floor((y - WY) / CH)
/** 區塊編號。cx 從 -4 到 15，cy 從 -8 到 7 */
export const CW = W / CH, CN = CW * (H / CH)
export const ck = (cx: number, cy: number) => (cy + 8) * CW + cx + 4
export const ckAt = (x: number, y: number) => ck(cxOf(x), cyOf(y))
export const ckx = (k: number) => (k % CW) - 4
export const cky = (k: number) => ((k / CW) | 0) - 8
export const inMt = (x: number, y: number) => x >= MT.x0 && y >= MT.y0 && x <= MT.x1 && y <= MT.y1
export const inTown = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N
/** 手繪底圖裡可以蓋東西的格子（河谷不算） */
export const inHome = (x: number, y: number) => inTown(x, y) || inMt(x, y)
/** 0 小鎮和東邊的新大陸、1 礦山 */
export const side = (x: number) => (x < -5 ? 1 : 0)
/** 通往新大陸的橋：這一列一路接到第一個區塊 */
export const BRIDGE = { y: 19, x0: 40, x1: 71 }
/** 礦地與沃土中心、半徑（格）。和底圖 tools/art/town_ground.py 一致 */
export const ORE = [[6, 11, 4.3], [5, 30, 4.1], [-28, 27, 3.9]] as const
export const COPPER = [[-27, 12, 4.4], [-16, 28, 3.9]] as const
export const FER = [[32, 9, 4.6], [32, 30, 4.4]] as const
/** 起始區的土壤與固定格（新大陸的在 geo.ts） */
export const SOIL = new Uint8Array(AREA)
for (const [k, L] of [[1, ORE], [2, FER], [3, COPPER]] as const) for (const [cx, cy, r] of L) for (let y = 0; y < N; y++) for (let x = MT.x0; x < N; x++) if (inHome(x, y) && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r + 0.1) SOIL[idx(x, y)] = k
export const HALL = { x: 18, y: 22 }
export const PLAZA = { x0: 15, y0: 16, x1: 24, y1: 21 }
export const FOUNT = { x: 19, y: 18 }
/** 0 一般、1 廣場（可走）、2 噴水池、3 通往新大陸的橋（開放後可走） */
export const FIX = new Uint8Array(AREA)
for (let y = PLAZA.y0; y <= PLAZA.y1; y++) for (let x = PLAZA.x0; x <= PLAZA.x1; x++) FIX[idx(x, y)] = 1
for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) FIX[idx(FOUNT.x + x, FOUNT.y + y)] = 2
let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
export interface Tree { x: number; y: number; k: 't' | 'o' | 'f' | 'c' | 'p'; v: number; dx: number; dy: number }
/** 地面上的樹、礦石與膠樹苗；蓋東西時自動清掉 */
export const TREES: Tree[] = []
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = idx(x, y), q = rnd(), v = Math.floor(rnd() * 97), dx = rnd() * 0.5 - 0.25, dy = rnd() * 0.5 - 0.25; if (FIX[i] || (x >= 17 && x <= 22 && y >= 21 && y <= 26)) continue; const near = Math.max(Math.abs(x - 19.5), Math.abs(y - 19.5)); if (SOIL[i] === 1) { if (q < 0.42) TREES.push({ x, y, k: 'o', v, dx, dy }) } else if (SOIL[i] === 2) { if (q < 0.4) TREES.push({ x, y, k: 'f', v, dx, dy }) } else if (q < (near > 17 ? 0.2 : near > 12 ? 0.07 : 0.025)) TREES.push({ x, y, k: 't', v, dx, dy }) }
for (let y = MT.y0; y <= MT.y1; y++) for (let x = MT.x0; x <= MT.x1; x++) { const q = rnd(), v = Math.floor(rnd() * 97), dx = rnd() * 0.5 - 0.25, dy = rnd() * 0.5 - 0.25, so = SOIL[idx(x, y)], near = Math.min(x - MT.x0, MT.x1 - x, y - MT.y0, MT.y1 - y); if (so) { if (q < 0.42) TREES.push({ x, y, k: so === 3 ? 'c' : 'o', v, dx, dy }) } else if (q < (near < 3 ? 0.2 : 0.05)) TREES.push({ x, y, k: 'p', v, dx, dy }) }
