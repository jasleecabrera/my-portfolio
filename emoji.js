/* 3D reaction emojis.
   Every <i class="spot" data-kind="haha"> on a page becomes a glossy 3D emoji at that
   place. They look at the cursor, can be dragged and thrown, and react when tapped.
   The faces are drawn below in FACES, on a circle of radius 1. */
window.Emoji = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const KINDS = ['like', 'love', 'care', 'haha', 'wow', 'sad', 'angry'];
  const YELLOW = ['#FFE05C', '#FFA41C'];
  const COLORS = { like: ['#2FB0FF', '#0A5CF5'], love: ['#FF7185', '#EE1D45'], care: YELLOW, haha: YELLOW, wow: YELLOW, sad: YELLOW, angry: ['#EE3B34', '#FFB23A'] };
  const DARK = '#4A2412', MAX = 12, CELL = 512;

  /* ---------- Artwork ---------- */
  const fill = (x, c, path) => { x.fillStyle = c; x.fill(new Path2D(path)); };
  const line = (x, c, w, path) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.stroke(new Path2D(path)); };
  const oval = (x, c, cx, cy, rx, ry, a = 0) => { x.fillStyle = c; x.beginPath(); x.ellipse(cx, cy, rx, ry, a, 0, 7); x.fill(); };
  const eye = (x, cx, cy, rx, ry) => { oval(x, DARK, cx, cy, rx, ry); oval(x, '#fff', cx - rx * .28, cy - ry * .42, rx * .32, ry * .26); };
  const HEART = 'M0 .56C-.82 .06-.66-.52-.29-.52C-.13-.52-.03-.42 0-.29C.03-.42 .13-.52 .29-.52C.66-.52 .82 .06 0 .56Z';
  const FACES = {
    like(x) {
      fill(x, '#fff', 'M-.6-.02Q-.6-.09-.53-.09H-.37Q-.3-.09-.3-.02V.46Q-.3 .53-.37 .53H-.53Q-.6 .53-.6 .46Z');
      fill(x, '#fff', 'M-.22 .0C-.06-.1 .01-.27 .03-.47C.04-.6 .1-.64 .17-.62C.31-.58 .33-.4 .22-.12H.49C.65-.12 .68 .07 .56 .12C.67 .17 .65 .32 .54 .34C.6 .42 .55 .52 .46 .53C.48 .61 .41 .66 .33 .66H.06C-.06 .66-.13 .58-.22 .55Z');
    },
    love(x) { fill(x, '#fff', HEART); },
    care(x) {
      eye(x, -.3, -.3, .1, .135); eye(x, .3, -.3, .1, .135);
      line(x, DARK, .055, 'M-.44-.56Q-.32-.64-.2-.58M.44-.56Q.32-.64 .2-.58');
      line(x, DARK, .065, 'M-.2-.03Q0 .13 .2-.03');
      x.save(); x.translate(0, .5); x.scale(.72, .72); fill(x, '#F0284E', HEART); oval(x, 'rgba(255,255,255,.45)', -.3, -.26, .13, .08, -.6); x.restore();
      for (const s of [-1, 1]) {
        x.save(); x.scale(s, 1);
        fill(x, '#E8850F', 'M.86 .3C.66 .22 .42 .28 .22 .42C.1 .5 .16 .62 .29 .59L.38 .56C.36 .76 .62 .84 .82 .66Z');
        fill(x, '#FFC43A', 'M.86 .27C.66 .19 .43 .25 .24 .39C.13 .47 .18 .57 .3 .54L.42 .5C.4 .7 .62 .78 .82 .6Z');
        x.restore();
      }
    },
    haha(x) {
      line(x, DARK, .095, 'M-.58-.36L-.24-.19L-.58-.03M.58-.36L.24-.19L.58-.03');
      const m = 'M-.55 .12Q0 .24 .55 .12Q.62 .11 .61 .19C.56 .54 .32 .74 0 .74C-.32 .74-.56 .54-.61 .19Q-.62 .11-.55 .12Z';
      fill(x, '#5B1A16', m);
      x.save(); x.clip(new Path2D(m)); oval(x, '#FF5A6E', 0, .75, .36, .25); x.restore();
    },
    wow(x) {
      eye(x, -.31, -.14, .125, .175); eye(x, .31, -.14, .125, .175);
      line(x, DARK, .065, 'M-.5-.5Q-.35-.64-.19-.55M.5-.5Q.35-.64 .19-.55');
      oval(x, '#5B1A16', 0, .43, .2, .27); oval(x, '#8F2C27', 0, .57, .12, .09);
    },
    sad(x) {
      eye(x, -.31, -.03, .11, .15); eye(x, .31, -.03, .11, .15);
      line(x, DARK, .065, 'M-.54-.28Q-.38-.35-.24-.47M.54-.28Q.38-.35 .24-.47');
      line(x, DARK, .075, 'M-.23 .5Q0 .3 .23 .5');
      fill(x, '#1C86F2', 'M.47 .16C.54 .3 .63 .4 .63 .52A.16 .16 0 0 1 .31 .52C.31 .4 .4 .3 .47 .16Z');
      oval(x, 'rgba(255,255,255,.75)', .41, .5, .035, .065, .25);
    },
    angry(x) {
      eye(x, -.31, .08, .105, .13); eye(x, .31, .08, .105, .13);
      line(x, DARK, .1, 'M-.58-.2Q-.36-.16-.15-.03M.58-.2Q.36-.16 .15-.03');
      line(x, DARK, .085, 'M-.24 .54Q0 .37 .24 .54');
    }
  };
  /* A flat copy for the taps, the buttons and browsers without WebGL */
  const flats = {};
  function flat(kind, px = 128) {
    const key = kind + px;
    if (flats[key]) return flats[key];
    const c = document.createElement('canvas'), x = c.getContext('2d'), g = x.createLinearGradient(0, -1, 0, 1);
    c.width = c.height = px; x.translate(px / 2, px / 2); x.scale(px / 2, px / 2);
    g.addColorStop(.05, COLORS[kind][0]); g.addColorStop(.95, COLORS[kind][1]);
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, .98, 0, 7); x.fill();
    FACES[kind](x);
    return flats[key] = c.toDataURL();
  }

  const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
  const FRAG = `#version 300 es
precision highp float;
uniform int uN; uniform vec4 uPos[${MAX}]; uniform vec2 uSquash[${MAX}]; uniform mat3 uRot[${MAX}];
uniform vec3 uTop[${MAX}]; uniform vec3 uLow[${MAX}]; uniform float uScale, uShine; uniform sampler2D uFaces;
out vec4 o;
float lamp(vec3 r, vec3 l, vec2 h, float e){
  vec3 u = normalize(cross(l, vec3(0, 1, 0))), v = cross(u, l); float z = dot(r, l);
  if (z <= 0.) return 0.;
  vec2 q = abs(vec2(dot(r, u), dot(r, v)) / z) - h;
  return 1. - smoothstep(0., e, max(q.x, q.y));
}
vec4 face(vec2 p, float k, float s){
  vec2 uv = (vec2(p.x, -p.y) * .5 + .5);
  if (abs(p.x) > .97 || abs(p.y) > .97) return vec4(0);
  vec2 cell = vec2(mod(k, 4.), floor(k / 4.));
  return textureLod(uFaces, (cell + uv) / vec2(4., 2.), max(0., log2(${CELL}. / (2. * s * uScale))));
}
void main(){
  vec2 px = gl_FragCoord.xy / uScale; vec3 sc = vec3(0); float sa = 0.;
  /* Coloured shadows on the paper */
  for (int i = 0; i < uN; i++) {
    vec2 u = (px - uPos[i].xy - vec2(.24, -.4) * uPos[i].z) / (uPos[i].z * uSquash[i]);
    float d = length(u), a = (1. - smoothstep(.45, 1.55, d)) * .62; a *= a * 1.5;
    vec3 c = mix(uLow[i] * .92, uTop[i], .25);
    sc = sc * (1. - a) + c * a; sa = sa * (1. - a) + a;
  }
  o = vec4(sc, sa);
  for (int i = 0; i < uN; i++) {
    float s = uPos[i].z; vec2 sq = uSquash[i], u = (px - uPos[i].xy) / (s * sq); float r2 = dot(u, u);
    float cover = clamp((1. - sqrt(r2)) * s * uScale + .5, 0., 1.);
    if (cover <= 0.) continue;
    float z = sqrt(max(0., 1. - r2));
    vec3 n = normalize(vec3(u / sq, z + .001)), smoothN = n, q = vec3(u, z) * uRot[i];
    vec3 base = mix(uLow[i], uTop[i], smoothstep(-.9, .75, q.y));
    if (q.z > .02) {
      vec4 f = face(q.xy, uPos[i].w, s); float e = .022;
      /* The features stand slightly proud of the ball */
      vec2 g = vec2(face(q.xy + vec2(e, 0), uPos[i].w, s).a - face(q.xy - vec2(e, 0), uPos[i].w, s).a, face(q.xy + vec2(0, e), uPos[i].w, s).a - face(q.xy - vec2(0, e), uPos[i].w, s).a);
      n = normalize(n - uRot[i] * vec3(g, 0.) * .34);
      float fade = smoothstep(.02, .2, q.z);
      base = mix(base, f.rgb / max(f.a, .001), f.a * fade);
    }
    float l = dot(n, normalize(vec3(-.45, .7, .62)));
    vec3 deep = pow(base, vec3(1.7)) * .82;
    vec3 col = mix(deep, base, smoothstep(-.55, .5, l)) + base * .16 * smoothstep(.2, 1., l);
    /* Light bouncing back up from the paper */
    col += base * .3 * smoothstep(.45, 1., dot(n, normalize(vec3(.45, -.75, .3))));
    vec3 r = reflect(vec3(0, 0, -1), smoothN); float f = pow(1. - max(n.z, 0.), 3.);
    col = mix(col, vec3(1), f * .24);
    /* A soft oval glare that follows the upper left rim */
    vec2 g0 = mat2(.8, -.6, .6, .8) * (u - vec2(-.47, .63));
    col += uShine * ((1. - smoothstep(.35, 1., length(g0 / vec2(.27, .12)))) * .72
      + lamp(r, normalize(vec3(.92, .15, .3)), vec2(.05, .6), .14) * .26
      + lamp(r, normalize(vec3(-.1, .97, .2)), vec2(1.1, .3), .6) * .2);
    o = o * (1. - cover) + vec4(clamp(col, 0., 1.), 1.) * cover;
  }
}`;

  /* ---------- Set-up ---------- */
  const list = [], groups = new Map(), set = { shine: 1, size: 1 };
  const canvas = document.createElement('canvas');
  canvas.id = 'emoji'; canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const TOP = {}, LOW = {};
  KINDS.forEach(k => { [TOP[k], LOW[k]] = COLORS[k].map(rgb); });
  let U = {}, W = 1, H = 1, scale = 1, last = 0, blank = false, mouse = null;

  function start() {
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    ['uN', 'uPos', 'uSquash', 'uRot', 'uTop', 'uLow', 'uScale', 'uShine'].forEach(n => { U[n] = gl.getUniformLocation(pr, n); });
    const sheet = document.createElement('canvas'), x = sheet.getContext('2d');
    sheet.width = CELL * 4; sheet.height = CELL * 2;
    KINDS.forEach((k, i) => {
      x.setTransform(CELL / 2, 0, 0, CELL / 2, (i % 4 + .5) * CELL, (Math.floor(i / 4) + .5) * CELL);
      x.save(); FACES[k](x); x.restore();
    });
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
    gl.generateMipmap(gl.TEXTURE_2D);
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    gl.enable(gl.SCISSOR_TEST);
  }
  function resize() {
    W = document.documentElement.clientWidth; H = innerHeight; scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  }

  /* ---------- Taps send little reactions up the page ---------- */
  function burst(kind, x, y) {
    if (calm) return;
    for (let i = 0; i < 9; i++) {
      const im = new Image(), size = 22 + Math.random() * 26, dx = (Math.random() - .5) * 190, up = 190 + Math.random() * 230, turn = (Math.random() - .5) * 50;
      im.src = flat(kind); im.alt = ''; im.className = 'burst';
      im.style.cssText = `width:${size}px;left:${x - size / 2}px;top:${y - size / 2}px`;
      document.body.append(im);
      im.animate([
        { transform: 'scale(.2)', opacity: 0 },
        { transform: `translate(${dx * .35}px, ${-up * .3}px) scale(1.15) rotate(${turn}deg)`, opacity: 1, offset: .25 },
        { transform: `translate(${dx * .7}px, ${-up * .7}px) rotate(${-turn}deg)`, opacity: 1, offset: .7 },
        { transform: `translate(${dx}px, ${-up}px) scale(.7) rotate(${turn}deg)`, opacity: 0 }
      ], { duration: 1300 + Math.random() * 900, delay: i * 45, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'backwards' }).onfinish = () => im.remove();
    }
  }

  /* ---------- Objects ---------- */
  function add(el) {
    const o = {
      el, kind: el.dataset.kind || 'haha', x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, wx: 0, wy: 0, lx: 0, ly: 0, sq: 0, vs: 0, pulse: 0, held: false, home: false,
      seed: list.length * 1.7, group: el.closest('[data-group]'), roams: el.parentElement.matches('section, main, [data-group]')
    };
    list.push(o); el.emoji = o;
    if (o.group && !groups.has(o.group)) groups.set(o.group, { mode: 'free', items: [] });
    if (o.group) groups.get(o.group).items.push(o);
    el.addEventListener('pointerdown', e => {
      if (e.button) return;
      e.preventDefault(); el.setPointerCapture(e.pointerId);
      o.held = true; o.home = false; let px = e.clientX, py = e.clientY, at = e.timeStamp, far = 0;
      const move = ev => {
        const dx = ev.clientX - px, dy = ev.clientY - py, s = Math.max(8, ev.timeStamp - at) / 1000; px = ev.clientX; py = ev.clientY; at = ev.timeStamp; far += Math.abs(dx) + Math.abs(dy);
        o.x += dx; o.y += dy; o.vx = clamp(o.vx * .6 + dx / s * .4, -1500, 1500); o.vy = clamp(o.vy * .6 + dy / s * .4, -1500, 1500); o.wy += dx * .01; o.wx += dy * .01;
      };
      const end = ev => {
        o.held = false;
        if (ev.type === 'pointerup' && far < 6) { o.pulse = 1; o.vs -= 9; burst(o.kind, ev.clientX, ev.clientY); }
        if (ev.timeStamp - at > 90) o.vx = o.vy = 0;
        if (!o.roams) o.home = true;
        el.removeEventListener('pointermove', move); ['pointerup', 'pointercancel'].forEach(t => el.removeEventListener(t, end));
      };
      el.addEventListener('pointermove', move); ['pointerup', 'pointercancel'].forEach(t => el.addEventListener(t, end));
    });
    return o;
  }
  function collide(live) {
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j], dx = b.bx + b.x - a.bx - a.x, dy = b.by + b.y - a.by - a.y, d = Math.hypot(dx, dy) || 1, gap = a.w + b.w - d;
      if (gap <= 0) continue;
      const nx = dx / d, ny = dy / d, ma = a.w * a.w, mb = b.w * b.w, k = mb / (ma + mb);
      if (!a.held) { a.x -= nx * gap * k; a.y -= ny * gap * k; } if (!b.held) { b.x += nx * gap * (1 - k); b.y += ny * gap * (1 - k); }
      const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (v < 0) { a.vx += nx * v * k * 1.4; a.vy += ny * v * k * 1.4; b.vx -= nx * v * (1 - k) * 1.4; b.vy -= ny * v * (1 - k) * 1.4; }
    }
  }
  const thud = (o, v) => { if (v > 160) o.vs -= Math.min(7, v / 170); };
  function move(dt) {
    for (const o of list) { const p = o.el.offsetParent, r = o.el.offsetWidth / 2; o.bx = o.el.offsetLeft + r; o.by = o.el.offsetTop + r; o.w = r * (o.group ? set.size : 1); o.pw = p ? p.clientWidth : W; o.ph = p ? p.clientHeight : H; }
    for (const [, g] of groups) {
      const live = g.items.filter(o => o.w);
      if (!live.length) continue;
      if (g.mode === 'gather') {
        live.forEach(o => {
          if (o.held) return;
          o.vx += ((o.pw / 2 - o.bx - o.x) * 26 - o.vx * 5) * dt; o.vy += ((o.ph / 2 - o.by - o.y) * 26 - o.vy * 5) * dt;
        });
        collide(live);
      } else if (g.mode === 'drop') {
        live.forEach(o => {
          if (o.held) return;
          o.vy += 2600 * dt;
          const floor = o.ph - o.w - o.by, l = o.w - o.bx, r = o.pw - o.w - o.bx;
          if (o.y > floor) { o.y = floor; thud(o, o.vy); o.vy *= -.52; o.vx *= .97; if (Math.abs(o.vy) < 60) o.vy = 0; }
          if (o.x < l) { o.x = l; o.vx *= -.6; } if (o.x > r) { o.x = r; o.vx *= -.6; }
        });
        collide(live);
      }
    }
    for (const o of list) {
      const mode = o.group ? groups.get(o.group).mode : 'free';
      if (!o.held) {
        if (o.home) { o.vx += (-o.x * 60 - o.vx * 9) * dt; o.vy += (-o.y * 60 - o.vy * 9) * dt; if (Math.hypot(o.x, o.y, o.vx, o.vy) < 1) { o.home = false; o.x = o.y = 0; } }
        else if (mode === 'free') { const f = Math.exp(-3.2 * dt); o.vx *= f; o.vy *= f; }
        o.x += o.vx * dt; o.y += o.vy * dt;
        /* Thrown emojis bounce off the edges of their section */
        if (mode === 'free' && o.roams && !o.home && (o.x || o.y)) {
          const cx = o.bx + o.x, cy = o.by + o.y, m = Math.min(o.w * .6, 60);
          if (cx < m || cx > o.pw - m) { o.x = clamp(cx, m, o.pw - m) - o.bx; thud(o, Math.abs(o.vx)); o.vx *= -.55; }
          if (cy < m || cy > o.ph - m) { o.y = clamp(cy, m, o.ph - m) - o.by; thud(o, Math.abs(o.vy)); o.vy *= -.55; }
        }
      }
      o.wx += (-o.ax * 14 - o.wx * 2.8) * dt + o.vy * dt * .006; o.wy += (-o.ay * 14 - o.wy * 2.8) * dt + o.vx * dt * .006;
      o.ax = clamp(o.ax + o.wx * dt, -6.3, 6.3); o.ay = clamp(o.ay + o.wy * dt, -6.3, 6.3);
      o.vs += (-o.sq * 260 - o.vs * 11) * dt; o.sq = clamp(o.sq + o.vs * dt, -.3, .3);
      o.pulse *= Math.exp(-7 * dt);
      o.el.style.transform = o.x || o.y ? `translate(${o.x.toFixed(1)}px, ${o.y.toFixed(1)}px)` : '';
    }
  }
  /* Each reaction has its own way of moving: [nod, turn, tilt, growth] */
  const MOOD = {
    like: t => [0, 0, Math.sin(t * 1.6) * .16, 0],
    love: t => { const b = t * 1.1 % 1; return [0, 0, 0, (Math.exp(-b * 9) + Math.exp(-Math.abs(b - .22) * 16) * .6) * .06]; },
    care: t => [0, Math.sin(t * 1.3) * .14, Math.sin(t * 1.3) * .12, 0],
    haha: t => [Math.sin(t * 9) * .07 * (.4 + .6 * Math.max(0, Math.sin(t * .9))), 0, Math.sin(t * 2.2) * .13, 0],
    wow: t => [-.06, 0, 0, Math.sin(t * 1.8) * .025],
    sad: t => [.14 + Math.sin(t * .9) * .06, 0, Math.sin(t * .7) * .07, 0],
    angry: t => [.08, Math.sin(t * 26) * .035 * Math.max(0, Math.sin(t * 1.4)), 0, 0]
  };
  function matrix(x, y, z) {
    const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
    const m = [cy * cz, -cy * sz, sy, sx * sy * cz + cx * sz, -sx * sy * sz + cx * cz, -sx * cy, -cx * sy * cz + sx * sz, cx * sy * sz + sx * cz, cx * cy];
    return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
  }
  function render(now) {
    const t = calm ? .4 : now / 1000, seen = [];
    for (const o of list) {
      if (!o.el.offsetWidth) continue;
      const r = o.el.getBoundingClientRect(), mood = calm ? [0, 0, 0, 0] : MOOD[o.kind](t + o.seed), s = r.width / 2 * (o.group ? set.size : 1) * (1 + o.pulse * .22 + mood[3]);
      const x = r.left + r.width / 2, y = r.top + r.height / 2 + (calm || o.held ? 0 : Math.sin(t * .9 + o.seed) * s * .035);
      if (y + s * 2.1 < 0 || y - s * 1.3 > H || x + s * 1.9 < 0 || x - s * 1.3 > W) continue;
      /* Turn towards the cursor */
      const lx = mouse ? clamp((mouse.y - y) / H * 1.1, -.34, .34) : 0, ly = mouse ? clamp((mouse.x - x) / W * 1.2, -.46, .46) : -.12;
      o.lx += (lx - o.lx) * .09; o.ly += (ly - o.ly) * .09;
      seen.push({ o, x, y, s, m: matrix(o.lx + o.ax + mood[0], o.ly + o.ay + mood[1], mood[2]) });
    }
    seen.length = Math.min(seen.length, MAX);
    gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0);
    if (!seen.length) { if (!blank) gl.clear(gl.COLOR_BUFFER_BIT); blank = true; return; }
    blank = false; gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST);
    const pos = new Float32Array(MAX * 4), sq = new Float32Array(MAX * 2), rot = new Float32Array(MAX * 9), top = new Float32Array(MAX * 3), low = new Float32Array(MAX * 3);
    let x0 = W, x1 = 0, y0 = H, y1 = 0;
    seen.forEach(({ o, x, y, s, m }, i) => {
      pos.set([x, H - y, s, KINDS.indexOf(o.kind)], i * 4); sq.set([1 - o.sq * .7, 1 + o.sq], i * 2); rot.set(m, i * 9); top.set(TOP[o.kind], i * 3); low.set(LOW[o.kind], i * 3);
      x0 = Math.min(x0, x - s * 1.6); x1 = Math.max(x1, x + s * 2.2); y0 = Math.min(y0, y - s * 1.5); y1 = Math.max(y1, y + s * 2.4);
    });
    x0 = clamp(x0, 0, W); x1 = clamp(x1, 0, W); y0 = clamp(y0, 0, H); y1 = clamp(y1, 0, H);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.scissor(Math.floor(x0 * scale), Math.floor((H - y1) * scale), Math.ceil((x1 - x0) * scale), Math.ceil((y1 - y0) * scale));
    gl.uniform1i(U.uN, seen.length); gl.uniform4fv(U.uPos, pos); gl.uniform2fv(U.uSquash, sq); gl.uniformMatrix3fv(U.uRot, false, rot);
    gl.uniform3fv(U.uTop, top); gl.uniform3fv(U.uLow, low); gl.uniform1f(U.uScale, scale); gl.uniform1f(U.uShine, set.shine);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(.033, (now - last) / 1000); last = now;
    move(dt); render(now);
  }

  const noGL = why => {
    console.warn(why);
    document.documentElement.classList.add('no-gl');
    list.forEach(o => { o.el.style.backgroundImage = `url(${flat(o.kind, 256)})`; });
  };
  const api = {
    set, list, calm, groups, KINDS, flat, burst,
    kind(o, k) { o.kind = k; o.pulse = .8; o.vs -= 6; if (document.documentElement.classList.contains('no-gl')) o.el.style.backgroundImage = `url(${flat(k, 256)})`; },
    mode(el, m) { const g = groups.get(el); if (!g) return; g.mode = m; g.items.forEach(o => { o.home = m === 'free'; if (m === 'drop') { o.vx += (Math.random() - .5) * 700; o.vy -= 300; } }); },
    /* A picture of one box: its headline with the emojis on top */
    snapshot(box, word) {
      render(performance.now());
      const c = document.createElement('canvas'), x = c.getContext('2d'), r = box.getBoundingClientRect(), k = 2, cs = getComputedStyle(word), w = word.getBoundingClientRect();
      c.width = r.width * k; c.height = r.height * k; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.save(); x.scale(k, k); x.translate(w.left - r.left + w.width / 2, w.top - r.top + w.height / 2);
      x.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      if ('fontStretch' in x) x.fontStretch = 'expanded';
      if ('letterSpacing' in x) x.letterSpacing = cs.letterSpacing;
      const m = x.measureText(word.textContent);
      x.fillStyle = cs.color; x.scale(w.width / Math.max(1, m.width), 1);
      x.fillText(word.textContent, -m.width / 2, (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2); x.restore();
      x.drawImage(canvas, r.left * scale, r.top * scale, r.width * scale, r.height * scale, 0, 0, c.width, c.height);
      return c.toDataURL('image/png');
    }
  };
  document.querySelectorAll('.spot').forEach(add);
  try {
    if (!gl) throw new Error('WebGL 2 is not available');
    start(); document.body.append(canvas); resize();
    addEventListener('resize', resize);
    addEventListener('pointermove', e => { if (e.pointerType !== 'touch') mouse = { x: e.clientX, y: e.clientY }; }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { mouse = null; });
    canvas.addEventListener('webglcontextlost', () => noGL('The graphics context was lost'));
    requestAnimationFrame(loop);
  } catch (e) { noGL(e.message); }
  return api;
})();
