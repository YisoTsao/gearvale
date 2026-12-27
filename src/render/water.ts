import { BufferImageSource, Container, Geometry, GlProgram, type ImageSource, Mesh, Shader, Sprite, Texture, UniformGroup } from 'pixi.js'
import J from '../data/water.json'
/** 水面：河流、潟湖的海浪、瀑布。全部是著色器即時算的，貼圖只有一張雜訊和一張「離岸距離、沙灘、流向」。
 *  新大陸的地面（land.ts）用同一段 WATER，兩邊的水看起來才會一樣 */
export const WATER = `uniform sampler2D uNoise;
vec3 nz(vec2 p){ return texture(uNoise,p).rgb; }
/* 打上沙灘的時間點：0 是浪頭剛碰到岸 */
float surf(vec2 c,float t){ return t*.2+(nz(c*.032).r-.5)*1.5; }
/* c 格座標、d 離岸幾格、b 沙灘程度、f 流向和流速、far 縮很小時收掉細節 */
vec3 water(vec2 c,float d,float b,vec2 f,float t,float far,vec3 A,vec3 B){
  float sp=length(f); vec2 dir=f/(sp+.001);
  // 水紋順著流向走：兩層輪流推進、輪流淡出，才不會越拉越長
  float p0=fract(t*.45),p1=fract(t*.45+.5),k=abs(p0*2.-1.); vec2 q0=c-f*(p0-.5)*3.,q1=c-f*(p1-.5)*3.+vec2(3.7,1.9);
  vec3 a=(nz(q0*.3)+nz((q0+dir*.45)*.3)+nz((q0-dir*.45)*.3))/3.,e=(nz(q1*.3)+nz((q1+dir*.45)*.3)+nz((q1-dir*.45)*.3))/3.; vec3 n=mix(a,e,k);
  vec2 wb=(n.rb-.5)*.22; float web=mix(nz(q0*.21+wb+t*.008).g,nz(q1*.21+wb-t*.008).g,k); web=smoothstep(.20,.02,web); float fine=1.-far;
  vec3 col=mix(A,B,smoothstep(0.,2.5,d+(n.r-.5)*1.1)); col*=.94+.12*nz(c*.05+t*.006).b;
  col+=(n.r-.5)*.26*(.35+sp)*vec3(.8,1.,1.); col+=web*vec3(.13,.17,.15)*mix(1.,.45,smoothstep(.4,2.4,d))*fine;
  float st=smoothstep(.55,.66,n.b)*smoothstep(.15,.7,sp)*smoothstep(.1,.7,d); col=mix(col,vec3(.90,.98,1.),st*.30*(.5+.5*fine));
  float gl=nz(c*.95+vec2(t*.03,-t*.02)).r*nz(c*.83-vec2(t*.026,t*.03)).b; col+=smoothstep(.46,.53,gl)*.6*fine;
  // 河岸和石頭邊的白沫，跟著水一伸一縮
  float r=1.-b,o=d+(n.r-.5)*.34,pu=.045*sin(t*1.5+nz(c*.13).b*14.); float fo=smoothstep(.19+pu,.07+pu,o); fo+=smoothstep(.09,.0,abs(o-.44-pu*2.2))*smoothstep(.44,.58,n.b)*.6; col=mix(col,vec3(.95,.99,1.),clamp(fo,0.,1.)*.9*r);
  if(b>.01){
    // 淺灘透出沙子的顏色，再一道一道往岸上推的浪
    vec3 s=mix(vec3(.93,.89,.70),vec3(.42,.86,.84),smoothstep(-.1,1.1,d)); s=mix(s,col,smoothstep(.6,2.6,d)); s+=web*.10*fine; col=mix(col,s,b);
    float w=fract(surf(c,t)+d*.36),am=b*smoothstep(4.6,1.2,d),br=smoothstep(.36,.56,n.r+.30-d*.09),on=smoothstep(0.,.05,w); col=mix(col,vec3(.50,.91,.88),smoothstep(.72,1.,w)*am*.5); col*=1.-.10*smoothstep(.55,.8,w)*(1.-smoothstep(.8,1.,w))*am;
    float lace=on*smoothstep(.72,.08,w)*web*.75+on*smoothstep(.2,.06,w)*br+on*smoothstep(.42,.05,w)*smoothstep(.45,.6,n.b)*.55; col=mix(col,vec3(.98,1.,1.),clamp(lace,0.,1.)*b*smoothstep(3.1,1.3,d));
  }
  return col;
}
/* 沖上沙灘的那一層薄水：d 是負的，越負離水越遠。回傳預乘透明度 */
vec4 swash(vec2 c,float d,float b,float t){
  float u=fract(surf(c,t)),s=u<.22?sin(u/.22*1.571):.5+.5*cos((u-.22)/.78*3.1416),n=nz(c*.42).r,m=nz(c*.5+t*.02).b; float r=.06+.78*s+(n-.5)*.55,q=d+r; float in1=smoothstep(-.03,.03,q)*smoothstep(.10,-.04,d);
  float edge=smoothstep(-.03,.02,q)*smoothstep(.17,.05,q)*(.45+.55*smoothstep(1.,.3,u)),web=smoothstep(.22,.03,nz(c*.26+(m-.5)*.1).g); float foam=clamp(edge+web*.55*smoothstep(.9,.2,u)*step(d,.1),0.,1.)*in1;
  float wet=smoothstep(-1.15,-.72,d+(n-.5)*.4)*.24*smoothstep(.12,0.,d); vec4 o=vec4(vec3(.50,.38,.22)*wet,wet); vec4 fl=vec4(vec3(.70,.93,.90),1.)*in1*.46; o=fl+o*(1.-fl.a); vec4 fm=vec4(foam*.95); o=fm+o*(1.-fm.a); return o*b;
}`
/** 淺水和深水的顏色 */
export const SHALLOW = [0.27, 0.78, 0.85], DEEP = [0.06, 0.53, 0.75]
/** 重複鋪也接得起來的雜訊：R、B 是平滑起伏，G 是泡泡狀格線（到格線的距離） */
export function noiseTex(): BufferImageSource {
  const S = 256, D = new Uint8Array(S * S * 4), h = (x: number, y: number, k: number) => { let v = Math.imul(x + 11, 374761393) ^ Math.imul(y + 7, 668265263) ^ Math.imul(k + 3, 1274126177); v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296 }, sm = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  const val = (u: number, v: number, n: number, k: number) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), a = sm(x - i), b = sm(y - j), g = (p: number, q: number) => h(p % n, q % n, k); return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b }
  const fb = (u: number, v: number, k: number) => val(u, v, 6, k) * 0.5 + val(u, v, 12, k + 1) * 0.3 + val(u, v, 24, k + 2) * 0.2, C = 7
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, cx = Math.floor(u * C), cy = Math.floor(v * C); let a = 9, b = 9; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = (cx + i + C) % C, q = (cy + j + C) % C, d = Math.hypot(cx + i + 0.15 + h(p, q, 50) * 0.7 - u * C, cy + j + 0.15 + h(p, q, 51) * 0.7 - v * C); if (d < a) { b = a; a = d } else if (d < b) b = d }
    D.set([fb(u, v, 1) * 255, Math.min(1, b - a) * 255, fb(u, v, 21) * 255, 255], (y * S + x) * 4)
  }
  return new BufferImageSource({ resource: D, width: S, height: S, format: 'rgba8unorm', alphaMode: 'no-premultiply-alpha', scaleMode: 'linear', addressMode: 'repeat', autoGenerateMipmaps: true, mipmapFilter: 'linear' })
}
const MV = `uniform mat3 uProjectionMatrix; uniform mat3 uWorldTransformMatrix; uniform mat3 uTransformMatrix; vec4 put(vec2 p){ mat3 m=uProjectionMatrix*uWorldTransformMatrix*uTransformMatrix; return vec4((m*vec3(p,1.)).xy,0.,1.); }`
const VERT = `in vec2 aPosition; in vec2 aCell; out vec2 vCell; ${MV} void main(){ vCell=aCell; gl_Position=put(aPosition); }`
const HEAD = `precision highp float; in vec2 vCell; out vec4 finalColor; uniform sampler2D uField; uniform vec4 uRect; uniform vec4 uPool; uniform float uTime; uniform float uZoom;
vec4 field(vec2 c){ vec4 q=texture(uField,(c-uRect.xy)/uRect.zw); return vec4(q.r*5.5-1.5,q.g,(q.ba-.5)*2.); }
${WATER}`
const RIVER = `${HEAD}
void main(){ vec4 q=field(vCell); float far=smoothstep(.5,.22,uZoom); vec3 col=water(vCell,q.x,q.y,q.zw,uTime,far,vec3(${SHALLOW}),vec3(${DEEP}));
  // 瀑布底下翻騰的白水和一圈圈的漣漪
  vec2 o=vCell-uPool.xy; float r=length(o*vec2(1.,.62)); if(r<5.){ vec3 m=nz(vCell*.5-o*.05*fract(uTime*.7)+uTime*vec2(.05,.03)); float boil=smoothstep(2.7,.2,r+(m.r-.5)*2.2); col=mix(col,vec3(.96,1.,1.),boil*(.72+.28*smoothstep(.4,.6,m.b))); float ring=smoothstep(.62,1.,sin(r*5.2-uTime*4.2+m.r*3.))*smoothstep(4.8,1.6,r); col=mix(col,vec3(.93,.99,1.),ring*.5); }
  finalColor=vec4(col,1.); }`
/** 浪只打在沙上：uSand 標出哪裡是沙，陽傘、躺椅、小船和樹不會被水蓋住 */
const SWASH = `${HEAD} uniform sampler2D uSand; uniform vec4 uBox;
void main(){ vec4 q=field(vCell); if(q.x>.12||q.y<.01) discard; vec2 p=vec2((vCell.x+vCell.y)*32.,(vCell.x-vCell.y)*16.+${(0.55 * 39.2).toFixed(2)}); finalColor=swash(vCell,q.x,q.y,uTime)*texture(uSand,(p-uBox.xy)/(uBox.zw-uBox.xy)).r; }`
/** 瀑布落點翻起來的白水：疊在底圖的影子上面，才會夠白 */
const BOIL = `${HEAD}
void main(){ vec4 q=field(vCell); vec2 o=vCell-uPool.xy; vec3 m=nz(vCell*.55-vec2(uTime*.16,0.)),n=nz(vCell*1.3-vec2(uTime*.32,uTime*.05)); float r=length(vec2(max(0.,o.x)*1.05,max(0.,abs(o.y)-1.35)*1.1)); float a=smoothstep(1.9,.15,r+(m.r-.5)*2.+(n.b-.5)*1.1)+smoothstep(.55,.72,n.r*.6+m.b*.4)*smoothstep(3.4,1.,r)*.7; a=clamp(a,0.,1.)*smoothstep(-.12,.12,q.x); finalColor=vec4(mix(vec3(.80,.94,.98),vec3(1.),smoothstep(.35,.6,n.b*.5+m.r*.5)),1.)*a; }`
const FALL_V = `in vec2 aPosition; in vec4 aFlow; in vec2 aKind; out vec2 vPx; out vec4 vFlow; out vec2 vKind; ${MV} void main(){ vPx=aPosition; vFlow=aFlow; vKind=aKind; gl_Position=put(aPosition); }`
/** vFlow：離中線多遠、流到這裡要幾秒、半寬、沿路長度；vKind：多陡、離落點多近 */
const FALL = `precision highp float; in vec2 vPx; in vec4 vFlow; in vec2 vKind; out vec4 finalColor; uniform sampler2D uMask; uniform vec4 uBox; uniform float uTime; uniform float uEnd; uniform sampler2D uNoise; vec3 nz(vec2 p){ return texture(uNoise,p).rgb; }
void main(){
  float mk=texture(uMask,(vPx-uBox.xy)/(uBox.zw-uBox.xy)).r, u=vFlow.x,T=vFlow.y-uTime,s=smoothstep(.15,.75,vKind.x),im=vKind.y; if(mk<.01) discard;
  vec3 a=nz(vec2(u*.34,T*.42)),b=nz(vec2(u*.95+.31,T*.55+.2)),c=nz(vec2(u*2.1+.7,T*.8)); float n=a.r*.45+b.b*.35+c.r*.2;
  // 平的地方是溪流，陡的地方是一條條往下衝的水柱
  float web=smoothstep(.2,.02,nz(vec2(u*.24,T*.26)+(a.rb-.5)*.2).g); vec3 flat1=mix(vec3(.30,.77,.87),vec3(.10,.55,.76),smoothstep(0.,1.1,vFlow.z-abs(u)))+web*.13+(n-.5)*.35; flat1=mix(flat1,vec3(.94,.99,1.),smoothstep(.56,.68,a.b)*.5);
  vec3 drop=mix(vec3(.22,.66,.84),vec3(.70,.92,.97),smoothstep(.34,.60,n)); drop=mix(drop,vec3(1.),smoothstep(.50,.66,b.b*.55+c.r*.45)*.85); drop*=mix(.90,1.04,smoothstep(-1.,1.,u/vFlow.z)); vec3 col=mix(flat1,drop,s);
  col=mix(col,vec3(.98,1.,1.),clamp(im*1.15+(nz(vec2(u*.7,uTime*-.35+vFlow.w*.3)).r-.5)*im*1.6,0.,1.)*smoothstep(0.,.35,im));
  float e=vFlow.z-abs(u),al=smoothstep(0.,.10,e+(n-.5)*mix(.35,1.1,s)-mix(.02,.06,s)); col=mix(col,vec3(.96,1.,1.),smoothstep(.34,.10,e+(n-.5)*.5)*.75); al*=smoothstep(0.,.34,uEnd-vFlow.w+(b.b-.36)*.8); finalColor=vec4(col,1.)*al*mk; }`

const HZ = 39.2, WZ = -0.55
const iso = (x: number, y: number, z: number): [number, number] => [(x + y) * 32, (x - y) * 16 - z * HZ]
/** 起始區的水：river 畫在底圖下面（底圖的水面是透明的），top 疊在底圖上面（沖上岸的水、瀑布、水霧） */
export class Water {
  readonly river = new Container(); readonly top = new Container(); private u: UniformGroup; private fu: UniformGroup
  private drops: { s: Sprite; w: number; at: [number, number, number]; o: number }[] = []; private fogs: { s: Sprite; at: [number, number, number]; o: number }[] = []
  constructor(noise: BufferImageSource, field: HTMLImageElement, mask: ImageSource, sand: ImageSource, soft: Texture) {
    // 圖檔上半是（離岸距離、沙灘），下半是流向；合成一張四個欄位的小圖
    const w = field.width, h = field.height / 2, cv = document.createElement('canvas'); cv.width = w; cv.height = h * 2; const g = cv.getContext('2d', { willReadFrequently: true })!; g.drawImage(field, 0, 0); const P = g.getImageData(0, 0, w, h * 2).data, D = new Uint8Array(w * h * 4)
    for (let i = 0; i < w * h; i++) { const j = (i + w * h) * 4; D.set([P[i * 4]!, P[i * 4 + 1]!, P[j]!, P[j + 1]!], i * 4) }
    const src = new BufferImageSource({ resource: D, width: w, height: h, format: 'rgba8unorm', alphaMode: 'no-premultiply-alpha', scaleMode: 'linear', addressMode: 'clamp-to-edge' }), [X, Y, RW, RH] = J.rect as [number, number, number, number]
    this.u = new UniformGroup({ uRect: { value: new Float32Array(J.rect), type: 'vec4<f32>' }, uPool: { value: new Float32Array([...J.pool, 0, 0]), type: 'vec4<f32>' }, uTime: { value: 0, type: 'f32' }, uZoom: { value: 1, type: 'f32' } })
    // 只在有水的地方鋪網格，其他地方完全不花繪圖時間
    const K = 2, val = (x: number, y: number, c: number) => D[(Math.min(h - 1, Math.max(0, Math.floor(((y - Y) / RH) * h))) * w + Math.min(w - 1, Math.max(0, Math.floor(((x - X) / RW) * w)))) * 4 + c]!
    const grid = (ok: (d: number, b: number, x: number, y: number) => boolean, frag: string, name: string, more: Record<string, unknown> = {}) => {
      const V: number[] = [], C: number[] = [], I: number[] = []; for (let y = Y; y < Y + RH; y += K) for (let x = X; x < X + RW; x += K) {
        let hit = false; for (let j = 0; j <= 4 && !hit; j++) for (let i = 0; i <= 4 && !hit; i++) { const p = x + (i * K) / 4, q = y + (j * K) / 4; hit = ok((val(p, q, 0) / 255) * 5.5 - 1.5, val(p, q, 1) / 255, p, q) } if (!hit) continue
        const o = C.length / 2; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) { V.push(...iso(x + a * K, y + b * K, WZ)); C.push(x + a * K, y + b * K) } I.push(o, o + 1, o + 2, o, o + 2, o + 3)
      }
      return new Mesh({ geometry: new Geometry({ attributes: { aPosition: { buffer: new Float32Array(V), format: 'float32x2' }, aCell: { buffer: new Float32Array(C), format: 'float32x2' } }, indexBuffer: new Uint32Array(I) }), shader: new Shader({ glProgram: GlProgram.from({ vertex: VERT, fragment: frag, name }), resources: { uField: src, uNoise: noise, water: this.u, ...more } }) })
    }
    this.river.addChild(grid((d) => d > -0.4, RIVER, 'river')); this.top.addChild(grid((d, b) => b > 0.01 && d > -1.35 && d < 0.3, SWASH, 'swash', { uSand: sand, beach: new UniformGroup({ uBox: { value: new Float32Array(J.sand), type: 'vec4<f32>' } }) }))
    const [bx, by] = J.pool as [number, number]; this.top.addChild(grid((d, _, x, y) => d > -0.3 && Math.hypot(x - bx, y - by) < 5, BOIL, 'boil'))
    // 瀑布：照著斷崖的剖面拉一條水帶，每一點記下流到這裡要多久，落下時自然越來越快
    const L = J.fall as [number, number, number, number][], N = 8, V: number[] = [], F: number[] = [], Q: number[] = [], I: number[] = []; let len = 0, tm = 0; const hits: number[] = []; const st = L.map((p, i) => { const a = L[Math.max(0, i - 1)]!, b = L[Math.min(L.length - 1, i + 1)]!, dz = a[3] - b[3]; return dz / (Math.hypot(b[0] - a[0], dz) + 1e-6) }); st.forEach((s, i) => { if (s > 0.5 && (i === L.length - 1 || st[i + 1]! < 0.5)) hits.push(i) }); const hz = hits.map((i) => L[i]!)
    L.forEach((p, i) => { if (i) { const a = L[i - 1]!, d = Math.hypot(p[0] - a[0], p[3] - a[3]); len += d; tm += d / (1.3 + 4.2 * Math.max(0, st[i]!) ** 2) } let im = 0; for (const q of hz) { const dz = p[3] - q[3], dx = p[0] - q[0]; im = Math.max(im, dx > 0 ? 1 - dx / 1.1 : 1 - dz / 0.9) }
      for (let k = 0; k <= N; k++) { const u = (k / N) * 2 - 1; V.push(...iso(p[0], p[1] + u * p[2], p[3])); F.push(u * p[2], tm, p[2], len); Q.push(Math.max(0, st[i]!), Math.max(0, im)); if (i && k) { const o = i * (N + 1) + k; I.push(o, o - 1, o - N - 2, o, o - N - 2, o - N - 1) } } })
    this.fu = new UniformGroup({ uBox: { value: new Float32Array(J.mask), type: 'vec4<f32>' }, uTime: { value: 0, type: 'f32' }, uEnd: { value: len, type: 'f32' } })
    this.top.addChild(new Mesh({ geometry: new Geometry({ attributes: { aPosition: { buffer: new Float32Array(V), format: 'float32x2' }, aFlow: { buffer: new Float32Array(F), format: 'float32x4' }, aKind: { buffer: new Float32Array(Q), format: 'float32x2' } }, indexBuffer: new Uint32Array(I) }), shader: new Shader({ glProgram: GlProgram.from({ vertex: FALL_V, fragment: FALL, name: 'fall' }), resources: { uMask: mask, uNoise: noise, fall: this.fu } }) }))
    // 落點：濺起來的水珠和飄起來的水霧
    const add = (s: Sprite) => { s.anchor.set(0.5); this.top.addChild(s) }
    hz.forEach((p, i) => { const n = i ? 60 : 22; for (let k = 0; k < n; k++) { const s = new Sprite(soft); s.tint = k % 3 ? 0xffffff : 0xd6f3fb; add(s); this.drops.push({ s, w: i ? 1 : 0.7, at: [p[0], p[1] + ((k + 0.5) / n * 2 - 1) * p[2] * 0.95, p[3]], o: (k * 0.618) % 1 }) } for (let k = 0; k < (i ? 14 : 5); k++) { const s = new Sprite(soft); s.tint = 0xf2fbff; add(s); this.fogs.push({ s, at: [p[0] + 0.3, p[1] + ((k * 0.618) % 1 * 2 - 1) * p[2], p[3]], o: (k * 0.381) % 1 }) } })
  }
  /** t 秒；still 是「減少動態」：水停住，也不噴水珠 */
  tick(t: number, z: number, still: boolean) {
    this.u.uniforms.uTime = this.fu.uniforms.uTime = still ? 0 : t; this.u.uniforms.uZoom = z; const near = z > 0.5 && !still
    this.drops.forEach((d, k) => { d.s.visible = near; if (!near) return; const c = t * (1.05 + (k % 5) * 0.09) + d.o, p = c % 1, r = Math.sin((Math.floor(c) * 12.9898 + k) * 78.233) * 0.5 + 0.5, [x, y] = iso(d.at[0], d.at[1], d.at[2]); d.s.position.set(x + (r - 0.35) * 44 * p * d.w, y + (4 + 10 * r) * p - (58 + 78 * r) * d.w * p * (1 - p) * 2); d.s.scale.set((0.10 + 0.13 * r) * (1 - p * 0.35)); d.s.alpha = Math.min(1, (1 - p) * 2.4) })
    this.fogs.forEach((f, k) => { const p = still ? f.o : (t * 0.16 + f.o) % 1, [x, y] = iso(f.at[0], f.at[1], f.at[2]); f.s.position.set(x + Math.sin(t * 0.5 + k * 2) * 6 + p * 22, y - 4 - p * 46); f.s.scale.set(1 + p * 1.7, 0.8 + p * 1.2); f.s.alpha = Math.sin(p * Math.PI) * 0.55 })
  }
}
