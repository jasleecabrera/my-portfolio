/* The artwork for the reaction stickers. Faces are drawn on a circle of radius 1. */
window.Emoji = (() => {
  const KINDS = ['like', 'love', 'care', 'haha', 'wow', 'sad', 'angry'];
  const YELLOW = ['#FFE05C', '#FFA41C'];
  const COLORS = { like: ['#2FB0FF', '#0A5CF5'], love: ['#FF7185', '#EE1D45'], care: YELLOW, haha: YELLOW, wow: YELLOW, sad: YELLOW, angry: ['#EE3B34', '#FFB23A'] };
  const DARK = '#4A2412';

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
  return { KINDS, COLORS, FACES, flat };
})();
