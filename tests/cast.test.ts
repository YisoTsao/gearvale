import { expect, it } from 'vitest'
import { DICT } from '../src/i18n'
import { AWAY, LINES, line, type Who } from '../src/sim/cast'
import { ORDERS } from '../src/sim/orders'
const WHO: Who[] = ['wen', 'di', 'shi', 'ling']
it('每個人在每個階段都有話說，兩種語言都有', () => { for (let o = 0; o <= ORDERS.length; o++) for (const D of [DICT.zh, DICT.en]) { for (const w of WHO) expect(D[line(w, o, true, 0)]).toBeTruthy(); for (let n = 0; n < LINES; n++) for (const home of [true, false]) expect(D[line(null, o, home, n)]).toBeTruthy() } expect(AWAY).toBe(ORDERS.length + 1) })
it('每個委託都有具名的角色，完成後會回話；四個人都出現不只一次', () => { ORDERS.forEach((o, i) => { for (const D of [DICT.zh, DICT.en]) expect(D[`o${i}.re` as 'o0.re'] && D[`w.${o.by}`] && D[`j.${o.by}`]).toBeTruthy() }); for (const w of WHO) expect(ORDERS.filter((o) => o.by === w).length).toBeGreaterThan(1) })
