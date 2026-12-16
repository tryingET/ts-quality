'use strict';
const canvas = document.querySelector('canvas');
canvas.width = innerWidth;
canvas.height = innerHeight;
const g = canvas.getContext('2d');
g.scale(innerWidth / 1600, innerHeight / 900);
g.lineJoin = g.lineCap = 'round';
g.textBaseline = 'middle';
const ink = '#161a32', paper = '#fff9e9', white = '#ffffff', sand = '#f2e8d5';
const sun = '#ffc04e', mint = '#73e2b6', coral = '#ff8b76', muted = '#52576b';
const [audience, accent] = {
  developer: ['Developers using AI', '#91e6f8'], maintainer: ['TypeScript maintainers', '#bcacff'],
  lead: ['Engineering leads', '#cff174'], builder: ['Vibe coders', '#ffafb9'],
}[film.role];
let t, beat, index, age;
const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => 1 - (1 - clamp(x)) ** 3;
function pop(x) {
  const p = clamp(x) - 1;
  return 1 + 2.45 * p ** 3 + 1.45 * p ** 2;
}
function cue(text, occurrence = 0) {
  const w = beat.phrases.flat().filter(w => w.text.toLowerCase().replace(/[^a-z-]/g, '') === text)[occurrence];
  if (!w) throw Error(`${film.role}/${index}: unknown spoken word ${text}`);
  return t - w.start_s;
}
function local(x, y, angle, scale, draw) {
  if (scale <= 0) return;
  g.save(); g.translate(x, y); g.rotate(angle); g.scale(scale, scale);
  draw(); g.restore();
}
function fill(color, weight = 0) {
  g.fillStyle = color; g.fill();
  if (weight) { g.strokeStyle = ink; g.lineWidth = weight; g.stroke(); }
}
function rect(x, y, w, h, color, r = 0, border = 0) {
  g.beginPath(); g.roundRect(x, y, w, h, r); fill(color, border);
}
function dot(x, y, r, color, border = 0) {
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); fill(color, border);
}
function path(d, color, border = 0, stroke = ink) {
  const p = new Path2D(d);
  if (color) { g.fillStyle = color; g.fill(p); }
  if (border) { g.strokeStyle = stroke; g.lineWidth = border; g.stroke(p); }
}
function font(size, weight = 850, mono = false) {
  g.font = `${weight} ${size}px "${mono ? 'Adwaita Mono' : 'Noto Sans'}", sans-serif`;
}
function txt(s, x, y, size, color = ink, align = 'center', weight = 850, width = 1450, mono = false) {
  font(size, weight, mono); g.fillStyle = color; g.textAlign = align;
  g.fillText(s, x, y, width);
}
function badge(s, x, y, color = sun, size = 27, width = 0) {
  font(size);
  const w = width || Math.ceil(g.measureText(s).width) + 52;
  rect(x - w/2, y - size, w, 2 * size, color, size, 3);
  txt(s, x, y - 1, size, ink, 'center', 850, w - 24);
}
function card(x, y, w, h, color = white, radius = 30) {
  rect(x + 8, y + 10, w, h, ink, radius);
  rect(x, y, w, h, color, radius, 5);
}
function glint(x, y, size, color = sun) {
  local(x, y, 0.1 * Math.sin(t * 3), size * (1 + 0.13 * Math.sin(4*t + x)), () =>
    path('M0 -34 Q5 -5 28 0 Q5 5 0 34 Q-5 5 -28 0 Q-5 -5 0 -34Z', color, 3));
}

// A courier with very strong opinions about shipping fees.
function parcel(x, y, size, mood = 'happy', lean = 0) {
  const sad = mood === 'worried', bob = 5 * Math.sin(t*3);
  local(x, y, 0, size, () => {
    rect(-167, 162, 354, 18, '#13182725', 9);
    path('M-65 84 L-73 150 M62 84 L75 150', null, 15);
    rect(-117, 139, 59, 26, ink, 15); rect(62, 139, 59, 26, ink, 15);
    local(0, bob, lean + 0.018 * Math.sin(t * 2), 1, () => {
      const dy = sad ? 26 : -45 + 17 * Math.sin(t * 6);
      path(`M-119 34 Q-184 61 -190 4 M111 39 Q169 57 191 ${dy}`, null, 12);
      dot(-190, 4, 17, white, 6); dot(191, dy, 17, white, 6);
      path('M-147 -96 L-82 -151 L143 -151 L143 58 L91 109 L-147 109Z', '#d48535', 7);
      path('M-147 -96 L-82 -151 L143 -151 L91 -96Z', '#ffe092', 6);
      rect(-147, -96, 238, 205, sun, 7, 6);
      path('M-55 -95 L4 -150 L59 -150 L-1 -95 V-50 L-17 -57 L-31 -50 L-43 -57 L-55 -50Z', paper, 4);
      const blink = (t + 0.41) % 3.65 < 0.12;
      for (const ex of [-88, 31]) {
        rect(ex - 11, -21, 22, blink ? 6 : 41, ink, 11);
        if (!blink) dot(ex - 3, -11, 3.7, white);
        if (sad) local(ex, -41, ex < 0 ? -0.4 : 0.4, 1, () => rect(-16, 0, 32, 7, ink, 4));
        rect(ex - 18, 30, 36, 11, '#f78746', 6);
      }
      if (sad) path('M-54 57 Q-28 25 -3 57', null, 8);
      else if (mood === 'wow') dot(-29, 47, 15, ink);
      else path('M-61 36 Q-30 86 5 36', null, 8);
      path('M105 34 V-9 L97 3 M105 -9 L113 3 M129 11 V-32 L121 -20 M129 -32 L137 -20', null, 4);
    });
  });
}
function opener(lines, tag, expression) {
  local(-60 * (1 - ease(age / 0.45)), 0, 0, 1, () => {
    font(28); badge(tag, 140 + g.measureText(tag).width/2, 218, white, 28);
    lines.forEach((s, i) => txt(s, 102, 351 + i*125, 116, ink, 'left', 950, 858));
  });
  parcel(1250, 445 - 104*(1-pop(age/0.75)), 1.36, expression, -0.08);
  glint(1010, 208, 1.35); glint(1476, 285, 0.76); glint(970, 655, 1, white);
}
function heading(s, size = 70) {
  txt(s, 800, 172 + 12*(1-ease(age/0.34)), size, ink, 'center', 920, 1430);
}
function header() {
  rect(0, 0, 1600, 900, index === 0 ? accent : paper);
  rect(0, 0, 1600, 90, ink);
  local(77, 45, 0, 1, () => {
    rect(-22, -22, 44, 44, accent, 12);
    path('M-11 0 L-3 9 L12 -10', null, 6);
  });
  txt('ts-quality', 116, 41, 38, white, 'left', 900);
  txt(audience, 800, 43, 33, accent, 'center', 780);
  txt('AI-generated', 1545, 43, 26, paper, 'right', 620);
}
function caption() {
  const group = beat.phrases.findLast(p => p[0].start_s <= t + 0.04) || beat.phrases[0];
  const active = group.findLast(w => w.start_s <= t + 0.04);
  rect(0, 748, 1600, 152, ink);
  const size = 48;
  font(size, 750);
  const widths = group.map(w => g.measureText(w.text).width + 46);
  const width = widths.reduce((a,b) => a+b, 0);
  local(800, 820, 0, Math.min(1, 1500/width), () => {
    let x = -width/2;
    group.forEach((word, i) => {
      const hot = active === word;
      const scale = hot ? 1 + 0.12*Math.sin(Math.PI * clamp((t - word.start_s + 0.04)/0.23)) : 1;
      local(x + widths[i]/2, 0, 0, scale, () => {
        if (hot) rect(-widths[i]/2, -40, widths[i], 83, accent, 28);
        txt(word.text, 0, -3, size, hot ? ink : white, 'center', 750);
      });
      x += widths[i];
    });
  });
  rect(0, 892, 1600*clamp(t/film.duration_s), 8, accent);
}
