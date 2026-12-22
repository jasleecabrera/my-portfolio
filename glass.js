/* Glass objects.
   Every <i class="spot" data-shape="ball" data-color="#FFD400"> on a page becomes a
   3D glass object at that place. Objects are ray-marched, melt together when they
   touch, and bend whatever is marked data-ink (text) or data-fill (colour) below. */
window.Glass = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const TYPES = { ball: 0, jack: 1, star: 2, ring: 3, slab: 4, play: 5, cursor: 6, morph: 7, drop: 8 };
  const REST = { ball: [0, 0, 0], jack: [.5, .55, .35], star: [-.35, .4, .15], ring: [.75, .35, 0], slab: [-.35, .55, -.2], play: [-.25, .5, .1], cursor: [-.25, .45, .1], morph: [.5, .7, 0], drop: [0, 0, .4] };
  const MAX = 8;

  const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
  const FRAG = `#version 300 es
precision highp float;
uniform int uN; uniform vec4 uPos[${MAX}]; uniform mat3 uRot[${MAX}]; uniform vec3 uCol[${MAX}]; uniform vec2 uType[${MAX}];
uniform float uK, uScale, uBend, uClear, uTime; uniform vec2 uRes; uniform sampler2D uPage;
out vec4 o;
int ids[${MAX}]; int cnt = 0;

float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float box(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float cap(vec3 p, vec3 ax, float h, float r){ float t = clamp(dot(p, ax), -h, h); return length(p - ax * t) - r; }
float tri2(vec2 p, float r){
  const float k = 1.7320508; p = vec2(-p.y, p.x); p.x = abs(p.x) - r; p.y += r / k;
  if (p.x + k * p.y > 0.) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.;
  p.x -= clamp(p.x, -2. * r, 0.); return -length(p) * sign(p.y);
}
float arrow2(vec2 p){
  vec2 v[7]; v[0] = vec2(-.5, .8); v[1] = vec2(-.5, -.5); v[2] = vec2(-.19, -.21); v[3] = vec2(.05, -.76); v[4] = vec2(.31, -.65); v[5] = vec2(.08, -.11); v[6] = vec2(.5, -.11);
  float d = dot(p - v[0], p - v[0]), s = 1.;
  for (int i = 0, j = 6; i < 7; j = i, i++) {
    vec2 e = v[j] - v[i], w = p - v[i], b = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.);
    d = min(d, dot(b, b));
    bvec3 c = bvec3(p.y >= v[i].y, p.y < v[j].y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) s = -s;
  }
  return s * sqrt(d);
}
float puff(float d, float z, float r){ return length(vec2(max(d, 0.), z)) - r; }
/* Five tapering arms melted into one body */
float star3(vec3 q){
  float d = length(q * vec3(1., 1., 1.35)) - .36;
  for (int i = 0; i < 5; i++) {
    float a = 1.5708 + 1.25664 * float(i); vec2 ax = vec2(cos(a), sin(a));
    float t = clamp(dot(q.xy, ax) / .88, 0., 1.);
    d = smin(d, length(vec3(q.xy - ax * t * .88, q.z)) - mix(.31, .1, t), .15);
  }
  return d * .86;
}

float shape(vec3 q, vec2 ty){
  int t = int(ty.x + .5);
  if (t == 0) return length(q) - 1.;
  if (t == 1) return smin(smin(cap(q, vec3(1, 0, 0), .66, .3), cap(q, vec3(0, 1, 0), .66, .3), .14), cap(q, vec3(0, 0, 1), .66, .3), .14);
  if (t == 2) return star3(q);
  if (t == 3) return length(vec2(length(q.xy) - .67, q.z)) - .3;
  if (t == 4) return box(q, vec3(.5, .94, .15), .14);
  if (t == 5) return puff(tri2(q.xy + vec2(.1, 0.), .55), q.z, .29);
  if (t == 6) return puff(arrow2(q.xy * 1.12) / 1.12, q.z, .15);
  if (t == 7) {
    float a = box(q, vec3(.6), .07);
    float b = length(q) - .78 - .13 * sin(q.x * 4.6 + uTime * 1.3) * sin(q.y * 4.2 + uTime) * sin(q.z * 4.4 - uTime * .8) * 2.;
    return mix(a, b, ty.y) * .72;
  }
  float u = clamp((q.y + .3) / 1.15, 0., 1.);
  return (length(q - vec3(0., -.3 + 1.15 * u, 0.)) - mix(.67, .13, u)) * .72;
}
float map(vec3 p){
  float d = 1e5;
  for (int n = 0; n < cnt; n++) { int i = ids[n]; float s = uPos[i].w; float v = shape((p - uPos[i].xyz) * uRot[i] / s, uType[i]) * s; d = n == 0 ? v : smin(d, v, uK); }
  return d;
}
vec3 tint(vec3 p){
  vec3 c = vec3(0); float w = 0.;
  for (int n = 0; n < cnt; n++) { int i = ids[n]; float s = uPos[i].w; float v = shape((p - uPos[i].xyz) * uRot[i] / s, uType[i]) * s; float k = exp(-max(v, 0.) / (uK * .35 + 4.)) + 1e-5; c += uCol[i] * k; w += k; }
  return c / w;
}
vec3 normal(vec3 p, float e){
  vec2 k = vec2(1, -1);
  return normalize(k.xyy * map(p + k.xyy * e) + k.yyx * map(p + k.yyx * e) + k.yxy * map(p + k.yxy * e) + k.xxx * map(p + k.xxx * e));
}
/* A photo studio: one window, one strip light, a soft sweep */
float lamp(vec3 r, vec3 l, vec2 h, float e){
  vec3 u = normalize(cross(l, vec3(0, 1, 0))), v = cross(u, l); float z = dot(r, l);
  if (z <= 0.) return 0.;
  vec2 q = abs(vec2(dot(r, u), dot(r, v)) / z) - h;
  return 1. - smoothstep(0., e, max(q.x, q.y));
}
void main(){
  vec2 px = gl_FragCoord.xy / uScale; float big = 0., melt = uK;
  /* Coloured light that falls on the paper */
  vec3 sc = vec3(0); float sa = 0.;
  for (int i = 0; i < uN; i++) {
    vec4 P = uPos[i]; vec2 off = vec2(.3, -.42) * P.w; float dc = length(px - P.xy - off);
    if (dc < P.w * 2.) {
      float d = shape((vec3(px - off, P.z) - P.xyz) * uRot[i] / P.w, uType[i]);
      float a = exp(-max(d + .12, 0.) * 5.2) * (1. - smoothstep(1.4, 2., dc / P.w));
      float core = exp(-max(d + .5, 0.) * 5.);
      vec3 c = mix(uCol[i], vec3(1), core * .35); a *= .5;
      sc = sc * (1. - a) + c * a; sa = sa * (1. - a) + a;
    }
    if (length(px - P.xy) < P.w * 1.12 + melt) { ids[cnt++] = i; big = max(big, P.w + abs(P.z)); }
  }
  o = vec4(sc, sa);
  if (cnt == 0) return;
  vec3 rd = vec3(0, 0, -1), p = vec3(px, big * 1.25); float d = 0., near = 1e5; bool hit = false;
  for (int i = 0; i < 64; i++) {
    d = map(p); near = min(near, d);
    if (d < .25) { hit = true; break; }
    p += rd * d * .92; if (p.z < -big * 1.3) break;
  }
  float edge = 1. / uScale;
  if (!hit && near > edge) return;
  if (!hit) { vec3 c = tint(p * vec3(1, 1, 0)); float a = 1. - near / edge; o = o * (1. - a) + vec4(c * .8, 1.) * a; return; }
  vec3 n = normal(p, .6), c = tint(p);
  /* Through the glass and out of the back */
  float ior = 1. + .42 * uBend; vec3 r1 = refract(rd, n, 1. / ior), q = p - n * 1.5; float path = 0.;
  for (int i = 0; i < 26; i++) { float s = -map(q); if (s < .3 && i > 1) break; s = max(s, .8); q += r1 * s; path += s; }
  vec3 n2 = -normal(q, .6), r2 = refract(r1, n2, ior); if (dot(r2, r2) < .01) r2 = reflect(r1, n2);
  float fall = q.z + big * 1.15; vec2 bend = r2.xy / max(-r2.z, .35) * fall; vec2 at = q.xy + bend;
  vec3 page; vec2 dis = (at - px) * .035 * uBend;
  page.r = texture(uPage, (at - dis) / uRes).r; page.g = texture(uPage, at / uRes).g; page.b = texture(uPage, (at + dis) / uRes).b;
  float t = path / (big * .42 + 14.); float den = mix(1.7, .35, uClear);
  vec3 body = max(c * vec3(1., .93, 1.), vec3(.015));
  vec3 thru = page * pow(body, vec3(den * t * .5 + .3));
  vec3 milk = c * (1. - exp(-t * den * .9)) * .62;
  vec3 col = thru * .8 + milk * (1. - thru * .55);
  /* Light gathers on the side away from the window */
  float glow = smoothstep(.35, 1., dot(n, normalize(vec3(.5, -.68, .42))));
  col += (1. - col) * (c * .8 + .1) * glow * .75;
  float f = pow(1. - max(n.z, 0.), 3.); vec3 r = reflect(rd, n);
  col = mix(col, col * (c * .55 + .15), smoothstep(.55, 1., 1. - n.z) * .55);
  float sky = smoothstep(-.3, 1., r.y) * .55 + .25;
  col = mix(col, vec3(sky + .35), f * .42);
  float win = lamp(r, normalize(vec3(-.55, .62, .62)), vec2(.2, .26), .035);
  float strip = lamp(r, normalize(vec3(.92, .18, .28)), vec2(.07, .75), .05);
  float soft = lamp(r, normalize(vec3(-.2, .95, .1)), vec2(.9, .22), .4);
  col += win * .92 + strip * .5 + soft * .22;
  /* The same window seen again on the back wall, tinted */
  col += (c * .7 + .3) * lamp(reflect(r1, n2), normalize(vec3(.5, -.55, .6)), vec2(.3, .2), .25) * .3;
  o = vec4(clamp(col, 0., 1.), 1.);
}`;

  const list = [];
  const set = { bend: .55, clear: .3, melt: 16 };
  const canvas = document.createElement('canvas');
  canvas.id = 'glass'; canvas.setAttribute('aria-hidden', 'true');
  const page = document.createElement('canvas'), ink = page.getContext('2d', { alpha: false });
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
  let U = {}, W = 1, H = 1, scale = 1, dirty = true, meltNow = set.melt, last = 0, slow = 0, frames = 0, mouse = { x: .5, y: .5 };
  const groups = new Map();
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

  function start() {
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    ['uN', 'uPos', 'uRot', 'uCol', 'uType', 'uK', 'uScale', 'uBend', 'uClear', 'uTime', 'uRes', 'uPage'].forEach(n => { U[n] = gl.getUniformLocation(pr, n); });
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.enable(gl.SCISSOR_TEST);
  }
  let quality = 1;
  function resize() {
    W = document.documentElement.clientWidth; H = innerHeight;
    scale = Math.min(devicePixelRatio || 1, 1.5) * quality;
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    page.width = W; page.height = H; dirty = true;
  }

  /* Copies the marked text and colours into a texture the glass can bend */
  function turn(el) {
    let m = new DOMMatrix();
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const t = getComputedStyle(e).transform;
      if (t !== 'none') m = new DOMMatrix(t).multiply(m);
    }
    return m;
  }
  function paintPage() {
    ink.setTransform(1, 0, 0, 1, 0, 0);
    ink.fillStyle = '#fff'; ink.fillRect(0, 0, W, H);
    for (const el of document.querySelectorAll('[data-fill], [data-ink]')) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -40 || r.top > H + 40 || !r.width) continue;
      const cs = getComputedStyle(el), m = turn(el), w = el.offsetWidth || r.width, h = el.offsetHeight || r.height;
      ink.setTransform(m.a, m.b, m.c, m.d, r.left + r.width / 2, r.top + r.height / 2);
      if ('fill' in el.dataset) { ink.fillStyle = el.dataset.fill || cs.backgroundColor; ink.fillRect(-w / 2, -h / 2, w, h); continue; }
      ink.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      if ('fontStretch' in ink) ink.fontStretch = parseFloat(cs.fontStretch) > 110 ? 'expanded' : 'normal';
      if ('letterSpacing' in ink) ink.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
      const text = el.textContent, k = ink.measureText(text), sx = w / Math.max(1, k.width);
      ink.fillStyle = cs.color; ink.scale(sx, 1);
      ink.fillText(text, -k.width / 2, (k.fontBoundingBoxAscent - k.fontBoundingBoxDescent) / 2);
    }
    ink.setTransform(1, 0, 0, 1, 0, 0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, page);
    dirty = false;
  }

  /* ---------- Objects ---------- */
  function add(el) {
    const o = {
      el, shape: el.dataset.shape || 'ball', color: hex(el.dataset.color || '#FFD400'), morph: 0,
      x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, wx: 0, wy: 0, pulse: 0, held: false, home: false,
      seed: list.length * 1.7, z: +el.dataset.z || 0, group: el.closest('[data-group]'), roams: el.parentElement.matches('section, main, [data-group]')
    };
    list.push(o); el.glass = o;
    if (o.group && !groups.has(o.group)) groups.set(o.group, { mode: 'free', items: [] });
    if (o.group) groups.get(o.group).items.push(o);
    el.addEventListener('pointerdown', e => {
      if (e.button) return;
      e.preventDefault(); el.setPointerCapture(e.pointerId);
      o.held = true; o.home = false; let px = e.clientX, py = e.clientY, at = e.timeStamp;
      const move = ev => { const dx = ev.clientX - px, dy = ev.clientY - py; px = ev.clientX; py = ev.clientY; o.x += dx; o.y += dy; const s = Math.max(8, ev.timeStamp - at) / 1000; at = ev.timeStamp; o.vx = clamp(o.vx * .6 + dx / s * .4, -1500, 1500); o.vy = clamp(o.vy * .6 + dy / s * .4, -1500, 1500); o.wy += dx * .012; o.wx += dy * .012; };
      const end = ev => { o.held = false; if (ev.timeStamp - at > 90) o.vx = o.vy = 0; if (!o.roams) o.home = true; el.removeEventListener('pointermove', move); ['pointerup', 'pointercancel'].forEach(t => el.removeEventListener(t, end)); };
      el.addEventListener('pointermove', move); ['pointerup', 'pointercancel'].forEach(t => el.addEventListener(t, end));
    });
    return o;
  }
  function move(dt) {
    for (const o of list) { o.w = o.el.offsetWidth / 2; const p = o.el.offsetParent; o.bx = o.el.offsetLeft + o.w; o.by = o.el.offsetTop + o.w; o.pw = p ? p.clientWidth : W; o.ph = p ? p.clientHeight : H; }
    for (const [, g] of groups) {
      const live = g.items.filter(o => o.w);
      if (g.mode === 'melt') {
        const cx = live[0].pw / 2, cy = live[0].ph / 2;
        live.forEach((o, i) => {
          if (o.held) return;
          const a = i / live.length * 6.283 + performance.now() / 2600, r = o.w * .5 + 26;
          o.vx += ((cx + Math.cos(a) * r - o.bx - o.x) * 34 - o.vx * 7) * dt; o.vy += ((cy + Math.sin(a) * r * .7 - o.by - o.y) * 34 - o.vy * 7) * dt;
        });
      } else if (g.mode === 'drop') {
        live.forEach(o => {
          if (o.held) return;
          o.vy += 2600 * dt;
          const floor = o.ph - o.w * .92 - o.by, l = o.w * .9 - o.bx, r = o.pw - o.w * .9 - o.bx;
          if (o.y > floor) { o.y = floor; o.vy *= -.48; o.vx *= .96; if (Math.abs(o.vy) < 60) o.vy = 0; }
          if (o.x < l) { o.x = l; o.vx *= -.6; } if (o.x > r) { o.x = r; o.vx *= -.6; }
        });
        for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
          const a = live[i], b = live[j], dx = b.bx + b.x - a.bx - a.x, dy = b.by + b.y - a.by - a.y, d = Math.hypot(dx, dy) || 1, gap = (a.w + b.w) * .86 - d;
          if (gap <= 0) continue;
          const nx = dx / d, ny = dy / d, ma = a.w * a.w, mb = b.w * b.w, k = mb / (ma + mb);
          if (!a.held) { a.x -= nx * gap * k; a.y -= ny * gap * k; } if (!b.held) { b.x += nx * gap * (1 - k); b.y += ny * gap * (1 - k); }
          const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (v < 0) { a.vx += nx * v * k * 1.4; a.vy += ny * v * k * 1.4; b.vx -= nx * v * (1 - k) * 1.4; b.vy -= ny * v * (1 - k) * 1.4; }
        }
      }
    }
    for (const o of list) {
      const mode = o.group ? groups.get(o.group).mode : 'free';
      if (!o.held) {
        if (o.home) { o.vx += (-o.x * 60 - o.vx * 9) * dt; o.vy += (-o.y * 60 - o.vy * 9) * dt; if (Math.hypot(o.x, o.y, o.vx, o.vy) < 1) { o.home = false; o.x = o.y = 0; } }
        else if (mode === 'free') { const f = Math.exp(-3.2 * dt); o.vx *= f; o.vy *= f; }
        o.x += o.vx * dt; o.y += o.vy * dt;
        /* Thrown glass bounces off the edges of its section */
        if (mode === 'free' && o.roams && !o.home && (o.x || o.y)) {
          const cx = o.bx + o.x, cy = o.by + o.y, m = Math.min(o.w * .6, 60);
          if (cx < m || cx > o.pw - m) { o.x = clamp(cx, m, o.pw - m) - o.bx; o.vx *= -.55; }
          if (cy < m || cy > o.ph - m) { o.y = clamp(cy, m, o.ph - m) - o.by; o.vy *= -.55; }
        }
      }
      o.wx += (-o.ax * 14 - o.wx * 2.6) * dt + o.vy * dt * .006; o.wy += (-o.ay * 14 - o.wy * 2.6) * dt + o.vx * dt * .006;
      o.ax = clamp(o.ax + o.wx * dt, -4, 4); o.ay = clamp(o.ay + o.wy * dt, -4, 4);
      o.pulse *= Math.exp(-7 * dt);
      o.el.style.transform = o.x || o.y ? `translate(${o.x.toFixed(1)}px, ${o.y.toFixed(1)}px)` : '';
    }
  }
  function matrix(o, t) {
    const b = REST[o.shape], k = calm ? 0 : 1;
    const x = b[0] + o.ax + k * Math.sin(t * .6 + o.seed) * .16 + (mouse.y - .5) * .35, y = b[1] + o.ay + k * Math.sin(t * .45 + o.seed * 2) * .24 + (mouse.x - .5) * .5, z = b[2] + k * Math.sin(t * .35 + o.seed) * .1;
    const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
    /* Rows of Rx * Ry * Rz, stored as columns so that v * M applies the inverse */
    const m = [cy * cz, -cy * sz, sy, sx * sy * cz + cx * sz, -sx * sy * sz + cx * cz, -sx * cy, -cx * sy * cz + sx * sz, cx * sy * sz + sx * cz, cx * cy];
    return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
  }
  let blank = false;
  function render(now) {
    const t = calm ? 2 : now / 1000, seen = [];
    for (const o of list) {
      if (!o.el.offsetWidth) continue;
      const r = o.el.getBoundingClientRect(), s = r.width / 2 * (1 + o.pulse * .3), bob = calm || o.held ? 0 : Math.sin(t * .8 + o.seed) * s * .035;
      const x = r.left + r.width / 2, y = r.top + r.height / 2 + bob;
      if (y + s * 2 < 0 || y - s * 1.3 > H || x + s * 1.3 < 0 || x - s * 1.3 > W) continue;
      seen.push({ o, x, y, s });
    }
    seen.length = Math.min(seen.length, MAX);
    if (!seen.length) { if (!blank) { gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST); blank = true; } return false; }
    blank = false;
    if (dirty) paintPage();
    const pos = new Float32Array(MAX * 4), rot = new Float32Array(MAX * 9), col = new Float32Array(MAX * 3), type = new Float32Array(MAX * 2);
    let x0 = W, x1 = 0, y0 = H, y1 = 0;
    seen.forEach(({ o, x, y, s }, i) => {
      pos.set([x, H - y, o.z * s, s], i * 4); rot.set(matrix(o, t), i * 9); col.set(o.color, i * 3); type.set([TYPES[o.shape], o.morph], i * 2);
      x0 = Math.min(x0, x - s * 1.8); x1 = Math.max(x1, x + s * 2.4); y0 = Math.min(y0, y - s * 1.8); y1 = Math.max(y1, y + s * 2.5);
    });
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST);
    x0 = clamp(x0, 0, W); x1 = clamp(x1, 0, W); y0 = clamp(y0, 0, H); y1 = clamp(y1, 0, H);
    gl.scissor(Math.floor(x0 * scale), Math.floor((H - y1) * scale), Math.ceil((x1 - x0) * scale), Math.ceil((y1 - y0) * scale));
    gl.uniform1i(U.uN, seen.length); gl.uniform4fv(U.uPos, pos); gl.uniformMatrix3fv(U.uRot, false, rot); gl.uniform3fv(U.uCol, col); gl.uniform2fv(U.uType, type);
    gl.uniform1f(U.uK, meltNow); gl.uniform1f(U.uScale, scale); gl.uniform1f(U.uBend, set.bend); gl.uniform1f(U.uClear, set.clear); gl.uniform1f(U.uTime, t); gl.uniform2f(U.uRes, W, H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }
  function loop(now) {
    requestAnimationFrame(loop);
    const gapMs = now - last, dt = Math.min(.033, gapMs / 1000); last = now;
    move(dt);
    const melted = [...groups.values()].some(g => g.mode === 'melt');
    meltNow += ((melted ? 90 : set.melt) - meltNow) * Math.min(1, dt * 4);
    const drew = render(now);
    /* Drops the resolution on slower graphics cards */
    if (drew && gapMs < 250) {
      frames++; slow += gapMs;
      if (frames === 40) { if (slow / 40 > 24 && quality > .5) { quality = Math.max(.5, quality * .8); resize(); } frames = 0; slow = 0; }
    }
  }
  const api = {
    set, list, calm, groups, TYPES,
    touch() { dirty = true; },
    mode(el, m) { const g = groups.get(el); if (!g) return; g.mode = m; g.items.forEach(o => { o.home = m === 'free'; if (m === 'drop') { o.vx += (Math.random() - .5) * 700; o.vy -= 300; } }); },
    color(o, h) { o.color = hex(h); },
    snapshot(box) {
      render(performance.now());
      const c = document.createElement('canvas'), x = c.getContext('2d'), r = box.getBoundingClientRect(), k = 2;
      c.width = r.width * k; c.height = r.height * k;
      x.drawImage(page, r.left, r.top, r.width, r.height, 0, 0, c.width, c.height);
      x.drawImage(canvas, r.left * scale, r.top * scale, r.width * scale, r.height * scale, 0, 0, c.width, c.height);
      return c.toDataURL('image/png');
    }
  };
  const spots = [...document.querySelectorAll('.spot')];
  spots.forEach(add);
  try {
    if (!gl) throw new Error('WebGL 2 is not available');
    start(); document.body.append(canvas); resize();
    addEventListener('resize', resize);
    addEventListener('scroll', () => { dirty = true; }, { passive: true });
    addEventListener('pointermove', e => { mouse.x += (e.clientX / W - mouse.x) * .12; mouse.y += (e.clientY / H - mouse.y) * .12; }, { passive: true });
    document.fonts.ready.then(() => { dirty = true; });
    document.fonts.addEventListener?.('loadingdone', () => { dirty = true; });
    canvas.addEventListener('webglcontextlost', () => { document.documentElement.classList.add('no-gl'); });
    requestAnimationFrame(loop);
  } catch (e) {
    /* Without WebGL the objects fall back to plain CSS spheres */
    console.warn(e.message);
    document.documentElement.classList.add('no-gl');
    spots.forEach(s => s.style.setProperty('--c', s.dataset.color));
  }
  return api;
})();
