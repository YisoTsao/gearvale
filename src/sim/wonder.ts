import type { Bag } from './sim'
/** 世界工程每一期的材料，以及要有幾座別的城市各送來 AID 個以上的貨 */
export const WONDER: { need: Partial<Bag>; aid: number }[] = [
  { need: { ingot: 80, tube: 80, food: 40 }, aid: 1 }, { need: { gear: 60, wire: 40, cabin: 10 }, aid: 2 }, { need: { chip: 30, post: 40, bike: 20 }, aid: 2 },
]
export const AID = 20
