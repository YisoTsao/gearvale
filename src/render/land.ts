import { BufferImageSource, Container, Geometry, GlProgram, Graphics, type ImageSource, Mesh, Shader, UniformGroup } from 'pixi.js'
import { CH, WX, WY, ck, xOf, yOf, ckAt } from '../sim/map'
import { DEFS } from '../sim/data'
import type { Bio, Geo } from '../sim/geo'
import { DEEP, SHALLOW, WATER } from './water'
/** 各種地貌的顏色：暗部、亮部、樹林，最後是草叢要畫多明顯 */
const HUES: Record<Bio, [number[], number[], number[], number]> = { green: [[0.541, 0.824, 0.4], [0.71, 0.9, 0.49], [0.25, 0.55, 0.36], 1], autumn: [[0.79, 0.7, 0.36], [0.89, 0.79, 0.45], [0.72, 0.4, 0.2], 0.5], desert: [[0.92, 0.77, 0.51], [0.97, 0.86, 0.62], [0.78, 0.66, 0.4], 0.12], snow: [[0.88, 0.93, 0.95], [0.97, 0.985, 0.99], [0.6, 0.76, 0.76], 0.08] }
import type { Bld, Sim } from '../sim/sim'
/** 新大陸的地面：整片只畫一次。每格的地形值放在一張小圖裡，由著色器內插出平滑的河岸和礦脈，任何縮放都清楚 */
const VERT = `in vec2 aPosition; out vec2 vCell; out vec2 vPx; uniform mat3 uProjectionMatrix; uniform mat3 uWorldTransformMatrix; uniform mat3 uTransformMatrix;
void main(){ vPx=aPosition; vCell=vec2(aPosition.x/32.+aPosition.y/16.,aPosition.x/32.-aPosition.y/16.)*.5; mat3 m=uProjectionMatrix*uWorldTransformMatrix*uTransformMatrix; gl_Position=vec4((m*vec3(aPosition,1.)).xy,0.,1.); }`
const FRAG = `precision highp float; in vec2 vCell; in vec2 vPx; out vec4 finalColor;
uniform sampler2D uData; uniform sampler2D uTuft; uniform vec4 uRect; uniform vec4 uPic; uniform float uTime; uniform float uHome; uniform vec4 uG1; uniform vec4 uG2; uniform vec4 uG3; uniform float uZoom; uniform sampler2D uFlow;
${WATER}
float h2(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*43.7); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
vec4 at(vec2 c){ vec2 p=(c-uRect.xy)-.5,i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return texture(uData,(i+f+.5)/uRect.zw); }
void main(){
  vec2 c=vCell; float wob=(ns(c*1.7)-.5)*.10+(ns(c*4.3)-.5)*.05; vec4 d=at(clamp(c,uRect.xy,uRect.xy+uRect.zw)); float w=(d.r-.5)*2.+wob*.8;
  float b=ns(c*.23)*.6+ns(c*.61+9.)*.4, big=ns(c*.045+3.); vec3 g=mix(uG1.rgb,uG2.rgb,smoothstep(.42,.62,b)); g=mix(g,g*vec3(.93,.97,.98),smoothstep(.35,.7,big));
  float far=smoothstep(.5,.22,uZoom); g=mix(g,uG3.rgb,smoothstep(.15,.75,d.a+(ns(c*.9)-.5)*.5)*mix(.18,.62,far));
  float s=(d.g-.5)*2.,f=(d.b-.5)*2.; float grit=ns(c*7.)*.5+ns(c*17.)*.5;
  vec3 ore=mix(vec3(.66,.66,.60),vec3(.74,.73,.66),grit),cu=mix(vec3(.74,.52,.33),vec3(.82,.62,.42),grit),fe=mix(vec3(.64,.47,.26),vec3(.71,.55,.33),grit);
  g=mix(g,ore,smoothstep(.0,.10,s+wob*.6)); g=mix(g,cu,smoothstep(.0,.10,-s+wob*.6)); g=mix(g,fe,smoothstep(.0,.10,f+wob*.6));
  vec4 t=texture(uTuft,vPx/1024.)*(1.-far*.7)*uG1.a; g=g*(1.-t.a)+t.rgb;
  // 岸邊：河有一段土坡，湖是慢慢斜下去的沙灘
  vec2 fuv=(c-uRect.xy)/uRect.zw; vec4 fl=texture(uFlow,fuv); float be=smoothstep(.35,.75,fl.g),sd=fl.r*5.5-1.5+wob*2.; g*=1.-.16*smoothstep(-.16,-.02,w)*(1.-be);
  vec3 sand=mix(vec3(.96,.87,.66),vec3(.91,.79,.56),grit*.7)*(uG1.a<.2&&uG1.b>.8?vec3(.96,1.,1.1):vec3(1.)); g=mix(g,sand,be*smoothstep(-2.5,-1.7,sd+(ns(c*1.1)-.5)*.9));
  vec3 col=g; vec2 lo=vec2(-.67,.67)*(1.-be); float w2=(at(c+lo).r-.5)*2.+wob*.8;
  if(w>0.||be>.5){
    if(w2>0.){ vec4 q=texture(uFlow,(c+lo-uRect.xy)/uRect.zw); float dd=min(q.r*5.5-1.5+wob*2.,w2*30.); col=water(c,max(dd,0.),be,(q.ba-.5)*2.,uTime,far,vec3(${SHALLOW}),vec3(${DEEP})); }
    else if(w>0.){ float k=clamp(w/(w-w2+.0001),0.,1.); vec3 r=mix(vec3(.71,.60,.45),vec3(.45,.37,.30),k); r*=.86+.28*ns(vec2(c.x+c.y,k*3.)*2.3); r=mix(r,sand,be); col=mix(uG1.rgb*vec3(.95,.86,.88),r,smoothstep(.0,.16,k)); }
    if(be>.01&&w2<.02){ vec4 q=swash(c,min(sd,w2*30.),be,uTime); col=col*(1.-q.a)+q.rgb; }
  }
  vec2 o=max(uRect.xy-c,c-uRect.xy-uRect.zw); float out1=max(max(o.x,o.y),0.); vec3 mist=vec3(.87,.93,.94); float edge=smoothstep(0.,9.,out1+(ns(c*.2)-.5)*4.);
  float a=1.; if(uHome>.5){ vec2 e=min(vPx-uPic.xy,uPic.zw-vPx); float inp=smoothstep(0.,260.,min(e.x,e.y)+(ns(c*.5)-.5)*90.); a=1.-inp*(1.-smoothstep(68.6,71.6,c.x+(ns(c*.6)-.5)*1.6)); }
  col=mix(col,mist,edge); finalColor=vec4(col,1.)*a;
}`
const ROOF: Partial<Record<Bld['kind'], number>> = { mine: 0x8e9aa0, copper: 0xc98a5a, smelt: 0xe0694c, gear: 0xf0ae3c, tube: 0x3fa392, rubber: 0x5a9a4a, tire: 0x9a5f86, bike: 0xe0694c, wire: 0xc98a5a, cabin: 0x4f7fa8, station: 0x4f9fb0, depot: 0x2f8f80, hall: 0x2f9a86, garden: 0x7db24e, shop: 0x3f8f80 }
const HOUSE = [0xf58062, 0x5595cd, 0xf8ba48, 0x49aa9e]
const dim = (c: number, k: number) => (Math.round(((c >> 16) & 255) * k) << 16) | (Math.round(((c >> 8) & 255) * k) << 8) | Math.round((c & 255) * k)

export class Land {
  readonly mesh: Mesh<Geometry, Shader>; private data: Uint8Array; private src: BufferImageSource; private flow: Uint8Array; private fsrc: BufferImageSource; private done = new Set<number>(); private u: UniformGroup; private wide: number
  constructor(private geo: Geo, tuft: ImageSource, noise: BufferImageSource, pic: [number, number, number, number]) {
    const x0 = WX + geo.x0 * CH, y0 = WY + geo.y0 * CH, n = geo.size * CH; this.wide = n; this.data = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) this.data.set([60, 128, 40, 60], i * 4)
    this.src = new BufferImageSource({ resource: this.data, width: n, height: n, format: 'rgba8unorm', alphaMode: 'no-premultiply-alpha', scaleMode: 'linear', addressMode: 'clamp-to-edge' })
    this.flow = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) this.flow.set([0, 0, 128, 128], i * 4); this.fsrc = new BufferImageSource({ resource: this.flow, width: n, height: n, format: 'rgba8unorm', alphaMode: 'no-premultiply-alpha', scaleMode: 'linear', addressMode: 'clamp-to-edge' })
    const H = HUES[geo.bio]; this.u = new UniformGroup({ uRect: { value: new Float32Array([x0, y0, n, n]), type: 'vec4<f32>' }, uPic: { value: new Float32Array(pic), type: 'vec4<f32>' }, uTime: { value: 0, type: 'f32' }, uHome: { value: geo.home ? 1 : 0, type: 'f32' }, uZoom: { value: 1, type: 'f32' }, uG1: { value: new Float32Array([...H[0], H[3]]), type: 'vec4<f32>' }, uG2: { value: new Float32Array([...H[1], 1]), type: 'vec4<f32>' }, uG3: { value: new Float32Array([...H[2], 1]), type: 'vec4<f32>' } }); tuft.style.addressMode = 'repeat'
    // 蓋住整個世界再往外一圈霧
    const U0 = Math.min(x0 + y0, geo.home ? -40 : 9e9) - 60, U1 = x0 + y0 + 2 * n + 60, V0 = Math.min(x0 - y0 - n, geo.home ? -100 : 9e9) - 60, V1 = x0 - y0 + n + 60, P = new Float32Array([U0 * 32, V0 * 16, U1 * 32, V0 * 16, U1 * 32, V1 * 16, U0 * 32, V1 * 16])
    this.mesh = new Mesh({ geometry: new Geometry({ attributes: { aPosition: { buffer: P, format: 'float32x2' } }, indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]) }), shader: new Shader({ glProgram: GlProgram.from({ vertex: VERT, fragment: FRAG, name: 'land' }), resources: { uData: this.src, uTuft: tuft, uFlow: this.fsrc, uNoise: noise, land: this.u } }) })
  }
  /** 把一個區塊的地形寫進小圖。回傳有沒有真的做事 */
  fill(cx: number, cy: number): boolean {
    const k = ck(cx, cy); if (!this.geo.has(cx, cy) || this.done.has(k)) return false; this.done.add(k); const X = (cx - this.geo.x0) * CH, Y = (cy - this.geo.y0) * CH, b = (v: number) => Math.max(0, Math.min(255, Math.round(v * 127.5 + 127.5)))
    for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) { const q = this.geo.at(WX + cx * CH + x + 0.5, WY + cy * CH + y + 0.5); this.data.set([b(q.water), b(q.k === 1 ? q.soil : q.k === 3 ? -q.soil : -0.0), b(q.k === 2 ? q.soil : -1), Math.round(q.wood * 255)], ((Y + y) * this.wide + X + x) * 4); if (q.water > -0.4) { const f = this.geo.flow(WX + cx * CH + x + 0.5, WY + cy * CH + y + 0.5, q.water), v = (a: number) => Math.max(0, Math.min(255, Math.round(a * 255))); this.flow.set([v((f.d + 1.5) / 5.5), v(f.beach), v(f.fx * 0.5 + 0.5), v(f.fy * 0.5 + 0.5)], ((Y + y) * this.wide + X + x) * 4) } } return true
  }
  push() { this.src.update(); this.fsrc.update() }
  tick(t: number, z: number) { this.u.uniforms.uTime = t; this.u.uniforms.uZoom = z }
  destroy() { this.mesh.destroy(); this.src.destroy(); this.fsrc.destroy() }
}

/** 遠景：一個區塊只用幾個色塊代表街道和建築。蓋了、拆了才重畫 */
export function farChunk(s: Sim, k: number, L: Bld[], road: number[], px: (x: number, y: number, z?: number) => [number, number]): Graphics {
  const g = new Graphics(), quad = (x0: number, y0: number, x1: number, y1: number, z: number, c: number) => g.poly([...px(x0, y0, z), ...px(x1, y0, z), ...px(x1, y1, z), ...px(x0, y1, z)]).fill(c)
  for (const i of road) if (ckAt(xOf(i), yOf(i)) === k) { const x = xOf(i), y = yOf(i); quad(x, y, x + 1, y + 1, 0, 0xe6d8b6) }
  for (const b of [...L].sort((p, q) => p.x - p.y - q.x + q.y)) {
    const h = b.kind === 'hall' ? 3 : DEFS[b.kind].top ? DEFS[b.kind].top! * 0.62 : b.kind === 'mine' || b.kind === 'copper' ? 1.6 + b.floors.length * 0.4 : 0.6 + b.floors.length * 0.92, w = s.group(b.id), c = w && s.recipe(b.id) ? HOUSE[w.v & 3]! : b.kind === 'house' ? HOUSE[(w?.v ?? b.v) & 3]! : (ROOF[b.kind] ?? 0xc6a15b), a = 0.08, x0 = b.x + a, y0 = b.y + a, x1 = b.x + b.n - a, y1 = b.y + b.n - a
    g.poly([...px(x0, y0, 0), ...px(x1, y0, 0), ...px(x1, y0, h), ...px(x0, y0, h)]).fill(0xf4e8cf); g.poly([...px(x1, y0, 0), ...px(x1, y1, 0), ...px(x1, y1, h), ...px(x1, y0, h)]).fill(0xd6c4a2); const r = h + 0.45
    g.poly([...px(x0, y0, h), ...px(x1, y0, h), ...px(x1, (y0 + y1) / 2, r), ...px(x0, (y0 + y1) / 2, r)]).fill(c); g.poly([...px(x0, y1, h), ...px(x1, y1, h), ...px(x1, (y0 + y1) / 2, r), ...px(x0, (y0 + y1) / 2, r)]).fill(dim(c, 0.86)); g.poly([...px(x1, y0, h), ...px(x1, y1, h), ...px(x1, (y0 + y1) / 2, r)]).fill(0xe2d2b2);
  } return g
}
/** 還沒開墾的地：蓋一層薄霧和虛線邊界 */
export function veil(cx: number, cy: number, near: boolean, px: (x: number, y: number) => [number, number]): Container {
  const c = new Container(), g = new Graphics(), x0 = WX + cx * CH, y0 = WY + cy * CH, P = [px(x0, y0), px(x0 + CH, y0), px(x0 + CH, y0 + CH), px(x0, y0 + CH)] as const; g.poly(P.flat()).fill({ color: 0xe9f3f2, alpha: near ? 0.34 : 0.62 }); if (near) for (let e = 0; e < 4; e++) { const a = P[e]!, b = P[(e + 1) & 3]!; for (let k = 0; k < 24; k += 2) g.moveTo(a[0] + ((b[0] - a[0]) * (k + 0.5)) / 24, a[1] + ((b[1] - a[1]) * (k + 0.5)) / 24).lineTo(a[0] + ((b[0] - a[0]) * (k + 1.4)) / 24, a[1] + ((b[1] - a[1]) * (k + 1.4)) / 24); g.stroke({ width: 5, color: 0xfff9ea, cap: 'round', alpha: 0.9 }) } c.addChild(g); return c
}
