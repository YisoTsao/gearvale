import type { Scene } from './scene'
/** 效能數字。平常不計算，打開除錯面板才掛上繪圖計數 */
export class Perf {
  on = false; sim = 0; build = 0; private draws = 0; private tris = 0; private last = [0, 0]; private dts: number[] = []; private cpu: number[] = []; private hooked = false
  constructor(private s: Scene) {}
  private hook() {
    const gl = (this.s.app.renderer as unknown as { gl?: WebGL2RenderingContext }).gl; if (!gl || this.hooked) return; this.hooked = true; const add = (n: number, k = 1) => { this.draws++; this.tris += (n / 3) * k }
    const e = gl.drawElements.bind(gl), a = gl.drawArrays.bind(gl), ei = gl.drawElementsInstanced.bind(gl), ai = gl.drawArraysInstanced.bind(gl)
    gl.drawElements = (m, n, t, o) => { add(n); e(m, n, t, o) }; gl.drawArrays = (m, f, n) => { add(n); a(m, f, n) }; gl.drawElementsInstanced = (m, n, t, o, k) => { add(n, k); ei(m, n, t, o, k) }; gl.drawArraysInstanced = (m, f, n, k) => { add(n, k); ai(m, f, n, k) }
  }
  toggle() { this.on = !this.on; if (this.on) this.hook(); this.dts = []; this.cpu = [] }
  frame(dt: number, ms: number) { if (!this.on) return; this.last = [this.draws, this.tris]; this.draws = this.tris = 0; this.dts.push(dt); this.cpu.push(ms); if (this.dts.length > 90) { this.dts.shift(); this.cpu.shift() } }
  read() {
    const m = (L: number[]) => (L.length ? L.reduce((a, b) => a + b, 0) / L.length : 0), dt = m(this.dts), s = this.s.sim, v = this.s.counts()
    return { fps: dt ? 1000 / dt : 0, frame: dt, cpu: m(this.cpu), draws: this.last[0]!, tris: Math.round(this.last[1]!), buildings: s.blds.size, visible: v.visible, sprites: v.sprites, clusters: s.groups.all.size, couriers: s.carriers.length, chunks: this.s.loaded().near, vehicles: s.carriers.filter((c) => c.bike && c.st !== 'idle').length + s.vans.filter((c) => c.st !== 'idle').length + s.lines.reduce((a, l) => a + l.cabs.length, 0) + (this.s.trade?.ships.length ?? 0), cities: this.s.trade?.cities.length ?? 1, townsfolk: v.folk, merge: s.groups.ms, touched: s.groups.touched, rebuild: this.build, sim: this.sim }
  }
  lines(): [string, string][] { const r = this.read(), f = (n: number) => n.toFixed(2); return [['FPS', r.fps.toFixed(0)], ['Frame ms', f(r.frame)], ['Frame CPU ms', f(r.cpu)], ['Draw calls', String(r.draws)], ['Triangles', String(r.tris)], ['Sprites', String(r.sprites)], ['Loaded buildings', String(r.buildings)], ['Visible buildings', String(r.visible)], ['Clusters', String(r.clusters)], ['Couriers', String(r.couriers)], ['Active chunks', String(r.chunks)], ['Active vehicles', String(r.vehicles)], ['Cities', String(r.cities)], ['Townsfolk', String(r.townsfolk)], ['Merge ms', `${f(r.merge)} (${r.touched})`], ['Rebuild ms', f(r.rebuild)], ['Sim step ms', f(r.sim)]] }
}
