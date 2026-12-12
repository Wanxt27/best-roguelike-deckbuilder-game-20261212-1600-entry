// KARTU REMBULAN — The Moonlit Deck.
// A roguelike deckbuilder: keep the floating lighthouse, climb the
// branching archipelago map, and break the storm spirits with mantra cards.
import { CARDS, STARTER_DECK, ENEMIES, RELICS, POTIONS, EVENTS } from './data.js';

/* ---------------- seeded RNG ---------------- */
function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = mulberry(20261212);
const ri = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------------- procedural audio ---------------- */
const AudioSys = {
  ctx: null, muted: false,
  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch (e) { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  tone(freq, dur, type, vol, slideTo) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  },
  play(name) {
    this.ensure();
    if (name === 'card') { this.tone(520, 0.12, 'triangle', 0.10, 780); }
    else if (name === 'hit') { this.tone(160, 0.18, 'sawtooth', 0.14, 60); }
    else if (name === 'block') { this.tone(300, 0.16, 'square', 0.06, 210); }
    else if (name === 'hurt') { this.tone(220, 0.25, 'sawtooth', 0.13, 90); }
    else if (name === 'coin') { this.tone(1180, 0.1, 'sine', 0.1); setTimeout(() => this.tone(1560, 0.16, 'sine', 0.1), 70); }
    else if (name === 'win') { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.34, 'triangle', 0.12), i * 130)); }
    else if (name === 'lose') { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => this.tone(f, 0.4, 'triangle', 0.12), i * 170)); }
    else if (name === 'turn') { this.tone(392, 0.14, 'triangle', 0.08, 523); }
    else if (name === 'select') { this.tone(740, 0.07, 'sine', 0.07); }
  },
};

/* ---------------- procedural card / icon art ---------------- */
function motifPaths(motif, hue) {
  const c1 = `hsl(${hue} 85% 72%)`, c2 = `hsl(${hue} 80% 52%)`, c3 = `hsl(${(hue + 40) % 360} 90% 80%)`;
  const M = {
    wave: `<path d="M8 62 Q28 30 52 52 Q70 68 92 44 Q108 26 124 40 L124 88 L8 88 Z" fill="${c2}"/>
           <path d="M8 74 Q34 50 58 66 Q84 82 124 58 L124 88 L8 88 Z" fill="${c1}" opacity=".8"/>
           <circle cx="102" cy="24" r="11" fill="#fff3cf"/>`,
    shield: `<path d="M66 10 L104 24 V52 Q104 78 66 88 Q28 78 28 52 V24 Z" fill="${c2}"/>
             <path d="M66 20 L94 31 V52 Q94 70 66 79 Q38 70 38 52 V31 Z" fill="${c1}"/>
             <circle cx="66" cy="48" r="10" fill="#fff3cf"/>`,
    spray: `<circle cx="40" cy="66" r="13" fill="${c1}"/><circle cx="66" cy="50" r="17" fill="${c2}"/>
            <circle cx="94" cy="64" r="12" fill="${c3}"/><circle cx="56" cy="26" r="7" fill="#fff"/>
            <circle cx="84" cy="30" r="5" fill="#fff"/><circle cx="30" cy="40" r="5" fill="#fff"/>`,
    spear: `<path d="M30 86 L96 18" stroke="#8a5a2b" stroke-width="7" stroke-linecap="round"/>
            <path d="M96 6 L112 16 L92 30 Z" fill="${c1}"/><path d="M40 70 L58 60 L52 80 Z" fill="${c2}"/>`,
    net: `<g stroke="${c2}" stroke-width="3">${[0,1,2,3,4].map(i =>
            `<path d="M${14 + i * 26} 6 L${34 + i * 20} 88"/><path d="M6 ${14 + i * 18} L126 ${30 + i * 14}"/>`).join('')}</g>
          <circle cx="66" cy="48" r="9" fill="${c3}"/>`,
    dagger: `<path d="M84 8 Q92 40 66 66 L58 58 Q80 36 84 8Z" fill="${c1}"/>
             <rect x="34" y="66" width="30" height="9" rx="4" transform="rotate(-38 49 70)" fill="#c9a45c"/>
             <path d="M30 88 L48 70" stroke="#5a3a1a" stroke-width="8" stroke-linecap="round"/>`,
    lantern: `<rect x="48" y="26" width="36" height="48" rx="9" fill="${c2}"/>
              <rect x="55" y="33" width="22" height="34" rx="6" fill="#ffe9a3"/>
              <path d="M66 42 Q76 56 66 66 Q56 56 66 42Z" fill="#ff9d2e"/>
              <path d="M52 26 Q66 8 80 26" stroke="#c9a45c" stroke-width="5" fill="none"/>
              <circle cx="66" cy="50" r="34" fill="${c3}" opacity=".22"/>`,
    sand: `<path d="M14 82 Q40 44 66 58 Q96 72 118 46 L118 88 L14 88Z" fill="${c2}"/>
           ${[0,1,2,3,4,5,6].map(i => `<circle cx="${24 + i * 15}" cy="${30 + (i % 3) * 12}" r="3.4" fill="${c3}"/>`).join('')}`,
    root: `<path d="M66 6 V40 M66 40 Q40 52 30 86 M66 40 Q66 66 58 88 M66 40 Q94 52 104 86" stroke="${c2}" stroke-width="9" fill="none" stroke-linecap="round"/>
           <ellipse cx="66" cy="14" rx="26" ry="11" fill="${c1}"/>`,
    jelly: `<path d="M34 44 Q36 14 66 14 Q96 14 98 44 Q84 54 74 44 Q66 54 56 44 Q46 54 34 44Z" fill="${c2}"/>
            <path d="M44 50 Q38 68 46 86 M66 52 Q60 70 68 88 M88 50 Q94 68 86 86" stroke="${c1}" stroke-width="6" fill="none" stroke-linecap="round"/>
            <circle cx="56" cy="34" r="4" fill="#fff"/><circle cx="76" cy="34" r="4" fill="#fff"/>`,
    oar: `<path d="M38 88 L84 30" stroke="#8a5a2b" stroke-width="8" stroke-linecap="round"/>
          <ellipse cx="94" cy="24" rx="15" ry="22" transform="rotate(38 94 24)" fill="${c2}"/>
          <path d="M10 80 Q34 66 58 78 Q84 90 122 74" stroke="${c1}" stroke-width="6" fill="none"/>`,
    fog: `<ellipse cx="44" cy="40" rx="32" ry="14" fill="${c1}" opacity=".85"/>
          <ellipse cx="86" cy="56" rx="36" ry="15" fill="${c2}" opacity=".8"/>
          <ellipse cx="52" cy="72" rx="38" ry="13" fill="#eaf2ff" opacity=".75"/>`,
    storm: `<path d="M38 52 Q30 26 58 24 Q66 8 88 16 Q112 20 104 44 Q118 58 96 66 L44 66 Q26 64 38 52Z" fill="${c2}"/>
            <path d="M70 58 L52 88 L70 84 L60 96 L88 66 L72 70Z" fill="#ffe27a"/>`,
    relic: `<circle cx="66" cy="46" r="30" fill="none" stroke="${c2}" stroke-width="7"/>
            <path d="M66 22 L76 46 L66 70 L56 46Z" fill="${c3}"/><circle cx="66" cy="46" r="7" fill="#fff3cf"/>`,
    shell: `<path d="M22 74 Q20 30 66 22 Q112 30 110 74 Q88 62 66 74 Q44 62 22 74Z" fill="${c2}"/>
            <path d="M66 24 V72 M42 32 L50 70 M90 32 L82 70" stroke="${c1}" stroke-width="5"/>
            <circle cx="66" cy="82" r="7" fill="#fff3cf"/>`,
    current: `<path d="M12 34 Q44 14 74 30 Q104 46 120 28 M12 58 Q44 38 74 54 Q104 70 120 52 M12 82 Q44 62 74 78" stroke="${c2}" stroke-width="8" fill="none" stroke-linecap="round"/>
              <path d="M104 16 L122 26 L102 38Z" fill="${c3}"/>`,
    dance: `<path d="M20 84 Q30 40 62 34 Q96 28 100 12 Q112 44 84 58 Q52 74 60 88Z" fill="${c2}"/>
            <circle cx="104" cy="14" r="8" fill="#fff3cf"/>
            <path d="M14 88 Q50 74 86 86 Q106 92 122 84" stroke="${c1}" stroke-width="6" fill="none"/>`,
    venom: `<path d="M66 14 Q92 30 88 58 Q84 84 66 88 Q48 84 44 58 Q40 30 66 14Z" fill="${c2}"/>
            <circle cx="56" cy="44" r="6" fill="#fff"/><circle cx="78" cy="50" r="4.5" fill="#fff"/>
            <circle cx="64" cy="66" r="5" fill="${c3}"/>`,
    fort: `<path d="M24 88 V34 H42 V22 H58 V34 H74 V22 H90 V34 H108 V88Z" fill="${c2}"/>
           <rect x="56" y="58" width="20" height="30" rx="9" fill="#14264a"/>
           <circle cx="66" cy="44" r="7" fill="#ffe27a"/>`,
    song: `<path d="M52 78 V30 L92 20 V66" stroke="${c1}" stroke-width="7" fill="none" stroke-linecap="round"/>
           <ellipse cx="42" cy="80" rx="13" ry="9" fill="${c2}"/><ellipse cx="82" cy="68" rx="13" ry="9" fill="${c2}"/>
           <circle cx="104" cy="30" r="5" fill="${c3}"/><circle cx="26" cy="26" r="4" fill="${c3}"/>`,
    flame: `<path d="M66 6 Q92 38 84 64 Q78 88 66 88 Q52 88 46 66 Q40 40 66 6Z" fill="${c2}"/>
            <path d="M66 38 Q80 56 74 72 Q70 84 64 84 Q54 80 54 64 Q56 50 66 38Z" fill="#ffe27a"/>`,
    moon: `<path d="M88 12 Q50 26 50 52 Q50 80 88 90 Q60 96 38 76 Q16 54 30 30 Q44 8 88 12Z" fill="${c1}"/>
           <circle cx="98" cy="30" r="5" fill="#fff"/><circle cx="108" cy="56" r="4" fill="#fff"/>`,
    eclipse: `<circle cx="66" cy="48" r="27" fill="#14102e"/>
              <circle cx="66" cy="48" r="33" fill="none" stroke="${c3}" stroke-width="5"/>
              ${[0,1,2,3,4,5,6,7].map(i => { const a = i * Math.PI / 4;
                return `<path d="M${66 + Math.cos(a) * 40} ${48 + Math.sin(a) * 40} L${66 + Math.cos(a) * 50} ${48 + Math.sin(a) * 50}" stroke="${c1}" stroke-width="5" stroke-linecap="round"/>`; }).join('')}`,
    heart: `<path d="M66 86 Q24 58 26 32 Q28 12 48 14 Q62 16 66 30 Q70 16 84 14 Q104 12 106 32 Q108 58 66 86Z" fill="${c2}"/>
            <path d="M40 34 Q48 24 58 28" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round"/>`,
    coin: `<circle cx="52" cy="58" r="27" fill="${c2}"/><circle cx="52" cy="58" r="20" fill="none" stroke="#fff3cf" stroke-width="4"/>
           <circle cx="88" cy="36" r="21" fill="${c1}"/><circle cx="88" cy="36" r="15" fill="none" stroke="#fff3cf" stroke-width="3.5"/>`,
    scale: `${[0,1,2].map(r => [0,1,2,3].map(i =>
              `<path d="M${18 + i * 26 + (r % 2) * 13} ${22 + r * 22} q13 18 26 0 q-4 20 -13 20 q-9 0 -13 -20Z" fill="${r % 2 ? c1 : c2}"/>`).join('')).join('')}`,
    vortex: `<path d="M66 48 m-34 0 a34 34 0 1 1 34 34 a26 26 0 1 0 -26 -26 a17 17 0 1 1 17 17 a9 9 0 1 0 -9 -9" stroke="${c2}" stroke-width="8" fill="none" stroke-linecap="round"/>
             <circle cx="66" cy="48" r="6" fill="#fff3cf"/>`,
    vow: `<path d="M66 10 L76 38 L106 38 L82 56 L91 86 L66 68 L41 86 L50 56 L26 38 L56 38Z" fill="${c2}"/>
          <circle cx="66" cy="50" r="9" fill="#fff3cf"/>`,
    compass: `<circle cx="66" cy="48" r="36" fill="${c2}"/><circle cx="66" cy="48" r="29" fill="#fdf6dd"/>
              <path d="M66 24 L74 48 L66 72 L58 48Z" fill="#c0392b"/><path d="M42 48 L66 41 L90 48 L66 55Z" fill="#274b8f"/>`,
    anchor: `<path d="M66 16 V76 M44 34 H88 M30 58 Q34 84 66 86 Q98 84 102 58 M30 58 L24 72 M30 58 L44 62 M102 58 L108 72 M102 58 L88 62" stroke="${c1}" stroke-width="8" fill="none" stroke-linecap="round"/>
             <circle cx="66" cy="14" r="8" fill="none" stroke="${c1}" stroke-width="6"/>`,
    pearl: `<circle cx="66" cy="50" r="30" fill="${c2}"/><ellipse cx="54" cy="38" rx="12" ry="8" fill="#fff" opacity=".8"/>
            <path d="M22 80 Q66 62 110 80 L104 90 Q66 76 28 90Z" fill="${c1}"/>`,
    coral: `<path d="M66 88 V44 M66 60 Q44 54 38 30 M66 52 Q90 46 94 22 M38 30 L28 16 M94 22 L104 10 M66 44 L58 24" stroke="${c2}" stroke-width="9" fill="none" stroke-linecap="round"/>
            <circle cx="28" cy="14" r="6" fill="${c3}"/><circle cx="104" cy="9" r="6" fill="${c3}"/><circle cx="57" cy="20" r="6" fill="${c3}"/>`,
    map: `<path d="M20 22 L48 14 L84 24 L112 16 V72 L84 80 L48 70 L20 78Z" fill="#e8d9ae"/>
          <path d="M48 14 V70 M84 24 V80" stroke="#b39b5e" stroke-width="4"/>
          <path d="M30 62 Q52 40 74 48 Q92 54 100 34" stroke="#c0392b" stroke-width="4" fill="none" stroke-dasharray="7 6"/>
          <path d="M94 28 L106 40 M106 28 L94 40" stroke="#c0392b" stroke-width="5" stroke-linecap="round"/>`,
    star: `<path d="M66 8 L78 40 L112 40 L84 60 L94 92 L66 72 L38 92 L48 60 L20 40 L54 40Z" fill="${c2}"/>
           <path d="M30 14 L52 30" stroke="${c3}" stroke-width="6" stroke-linecap="round"/>`,
  };
  return M[motif] || M.wave;
}
function cardArt(card) {
  const h = card.hue;
  return `<svg viewBox="0 0 132 96" preserveAspectRatio="xMidYMid slice">
    <defs><linearGradient id="g${h}${card.motif}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="hsl(${h} 70% 26%)"/>
      <stop offset=".62" stop-color="hsl(${(h + 30) % 360} 72% 42%)"/>
      <stop offset="1" stop-color="hsl(${(h + 60) % 360} 80% 58%)"/></linearGradient></defs>
    <rect width="132" height="96" fill="url(#g${h}${card.motif})"/>
    <circle cx="18" cy="16" r="2" fill="#fff"/><circle cx="112" cy="12" r="2.4" fill="#fff"/>
    <circle cx="96" cy="84" r="1.8" fill="#fff"/><circle cx="30" cy="86" r="1.6" fill="#fff"/>
    ${motifPaths(card.motif, h)}</svg>`;
}
function iconSvg(name, color) {
  const c = color || '#ffd76e';
  const P = {
    sword: `<path d="M6 26 L22 6 L27 3 L25 11 L11 27Z" fill="${c}"/><path d="M5 21 L11 27 M3 29 L8 24" stroke="${c}" stroke-width="3.4" stroke-linecap="round"/>`,
    shield: `<path d="M16 3 L27 7 V16 Q27 25 16 29 Q5 25 5 16 V7Z" fill="${c}"/>`,
    buff: `<path d="M16 3 L27 18 H20 V29 H12 V18 H5Z" fill="${c}"/>`,
    debuff: `<path d="M16 29 L5 14 H12 V3 H20 V14 H27Z" fill="${c}"/>`,
    heart: `<path d="M16 28 Q4 19 5 11 Q6 4 12 5 Q15 6 16 9 Q17 6 20 5 Q26 4 27 11 Q28 19 16 28Z" fill="${c}"/>`,
    coin: `<circle cx="16" cy="16" r="12" fill="${c}"/><circle cx="16" cy="16" r="8" fill="none" stroke="#8a6d2f" stroke-width="2.6"/>`,
    deck: `<rect x="6" y="4" width="19" height="25" rx="3" fill="${c}"/><rect x="10" y="8" width="11" height="17" rx="2" fill="none" stroke="#14264a" stroke-width="2.2"/>`,
    floor: `<path d="M16 3 L29 26 H3Z" fill="none" stroke="${c}" stroke-width="3"/><circle cx="16" cy="19" r="3.4" fill="${c}"/>`,
    elite: `<path d="M16 2 L19 11 L29 11 L21 17 L24 27 L16 21 L8 27 L11 17 L3 11 L13 11Z" fill="${c}"/>`,
    shop: `<path d="M5 12 L8 4 H24 L27 12 Q23 16 19 12 Q16 16 13 12 Q9 16 5 12Z" fill="${c}"/><rect x="8" y="17" width="16" height="11" fill="${c}"/>`,
    rest: `<path d="M16 3 Q25 13 21 22 Q18 28 14 27 Q7 25 9 16 Q10 10 14 6 Q13 11 16 13 Q15 7 16 3Z" fill="${c}"/>`,
    event: `<circle cx="16" cy="16" r="12" fill="none" stroke="${c}" stroke-width="3"/><path d="M12 12 Q13 7 17 8 Q21 9 20 13 Q19 16 16 17 V20" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="16" cy="24" r="1.8" fill="${c}"/>`,
    boss: `<path d="M6 26 Q3 10 12 6 L10 13 Q16 9 22 13 L20 6 Q29 10 26 26 Q16 21 6 26Z" fill="${c}"/><circle cx="12" cy="17" r="2.2" fill="#1a1030"/><circle cx="20" cy="17" r="2.2" fill="#1a1030"/>`,
    battle: `<path d="M5 27 L23 5 M27 27 L9 5" stroke="${c}" stroke-width="4" stroke-linecap="round"/><path d="M20 3 L26 4 L25 10 M12 3 L6 4 L7 10" stroke="${c}" stroke-width="3" fill="none"/>`,
  };
  return `<svg viewBox="0 0 32 32">${P[name] || P.sword}</svg>`;
}

/* ---------------- fighter art (procedural SVG silhouettes) ---------------- */
function eyes(x1, x2, y, r, color) {
  return `<circle cx="${x1}" cy="${y}" r="${r}" fill="${color || '#ffe27a'}"/>
          <circle cx="${x2}" cy="${y}" r="${r}" fill="${color || '#ffe27a'}"/>
          <circle cx="${x1}" cy="${y}" r="${r * 2.1}" fill="${color || '#ffe27a'}" opacity=".22"/>
          <circle cx="${x2}" cy="${y}" r="${r * 2.1}" fill="${color || '#ffe27a'}" opacity=".22"/>`;
}
function fighterArt(kind, hue) {
  const dark = `hsl(${hue} 55% 20%)`, mid = `hsl(${hue} 65% 36%)`,
        lite = `hsl(${hue} 80% 58%)`, glow = `hsl(${(hue + 50) % 360} 95% 72%)`;
  const A = {
    keeper: `<path d="M70 250 L86 120 L114 120 L130 250Z" fill="#1d2c56"/>
      <path d="M86 120 L100 92 L114 120Z" fill="#27407c"/>
      <path d="M84 128 Q60 170 54 214 L72 220 Q80 178 92 146Z" fill="#16224a"/>
      <path d="M116 128 Q142 158 150 196 L132 204 Q124 168 110 146Z" fill="#16224a"/>
      <circle cx="100" cy="76" r="27" fill="#e8b98a"/>
      <path d="M70 72 Q72 38 100 36 Q128 38 130 72 L118 60 Q100 50 82 60Z" fill="#3a2a18"/>
      <path d="M62 52 Q100 30 138 52 L132 62 Q100 46 68 62Z" fill="#c9a45c"/>
      ${eyes(90, 110, 78, 3.4, '#2b2110')}
      <path d="M92 94 Q100 99 108 94" stroke="#8a5a3a" stroke-width="3" fill="none" stroke-linecap="round"/>
      <rect x="140" y="176" width="30" height="40" rx="7" fill="#8a6d2f"/>
      <rect x="146" y="183" width="18" height="26" rx="4" fill="#ffe9a3"/>
      <circle cx="155" cy="196" r="30" fill="#ffd76e" opacity=".28"/>
      <path d="M150 176 Q155 162 160 176" stroke="#c9a45c" stroke-width="4" fill="none"/>
      <path d="M86 150 H114 M88 178 H112" stroke="#c9a45c" stroke-width="5"/>
      <path d="M100 120 L92 150 L100 168 L108 150Z" fill="#e84a5f"/>`,
    crab: `<ellipse cx="100" cy="168" rx="66" ry="44" fill="${mid}"/>
      <path d="M40 150 Q100 112 160 150 Q150 128 100 124 Q50 128 40 150Z" fill="${lite}"/>
      <circle cx="52" cy="104" r="30" fill="${mid}"/><circle cx="148" cy="104" r="30" fill="${mid}"/>
      <path d="M52 104 L30 78 Q52 66 66 84Z" fill="${lite}"/><path d="M148 104 L170 78 Q148 66 134 84Z" fill="${lite}"/>
      ${[0,1,2].map(i => `<path d="M${48 + i * 6} 198 L${22 + i * 4} 238 M${152 - i * 6} 198 L${178 - i * 4} 238" stroke="${dark}" stroke-width="10" stroke-linecap="round"/>`).join('')}
      <path d="M84 132 V112 M116 132 V112" stroke="${dark}" stroke-width="7"/>
      ${eyes(84, 116, 106, 7)}
      <path d="M78 176 Q100 190 122 176" stroke="${dark}" stroke-width="6" fill="none" stroke-linecap="round"/>`,
    jelly: `<path d="M38 128 Q40 52 100 50 Q160 52 162 128 Q138 146 120 128 Q100 148 80 128 Q60 146 38 128Z" fill="${mid}" opacity=".92"/>
      <path d="M56 96 Q60 66 88 60" stroke="#fff" stroke-width="9" fill="none" opacity=".55" stroke-linecap="round"/>
      ${[52,76,100,124,148].map((x, i) => `<path d="M${x} 138 Q${x - 14} 176 ${x} 206 Q${x + 12} 228 ${x - 4} 246" stroke="${i % 2 ? lite : mid}" stroke-width="11" fill="none" stroke-linecap="round"/>`).join('')}
      ${eyes(80, 120, 104, 7)}
      <circle cx="100" cy="86" r="13" fill="${glow}" opacity=".8"/>`,
    gull: `<ellipse cx="100" cy="150" rx="46" ry="58" fill="${mid}"/>
      <path d="M60 130 Q8 96 4 44 Q44 62 66 104Z" fill="${dark}"/>
      <path d="M140 130 Q192 96 196 44 Q156 62 134 104Z" fill="${dark}"/>
      <circle cx="100" cy="84" r="34" fill="${lite}"/>
      <path d="M84 96 L100 128 L116 96 Q100 106 84 96Z" fill="#ffb02e"/>
      ${eyes(86, 114, 80, 6, '#ff5a5a')}
      <path d="M82 204 L78 240 M118 204 L122 240" stroke="#ffb02e" stroke-width="7" stroke-linecap="round"/>
      <path d="M70 150 Q100 168 130 150" stroke="${glow}" stroke-width="6" fill="none"/>`,
    shark: `<path d="M100 34 Q150 90 146 170 Q144 224 100 246 Q56 224 54 170 Q50 90 100 34Z" fill="${mid}"/>
      <path d="M64 150 Q100 176 136 150 Q132 214 100 232 Q68 214 64 150Z" fill="#e8eef7"/>
      <path d="M56 150 Q18 170 10 208 Q40 206 58 182Z" fill="${dark}"/>
      <path d="M144 150 Q182 170 190 208 Q160 206 142 182Z" fill="${dark}"/>
      <path d="M100 34 L116 8 L124 44Z" fill="${dark}"/>
      <path d="M70 128 Q100 148 130 128 Q124 156 100 158 Q76 156 70 128Z" fill="#57182a"/>
      ${[0,1,2,3,4].map(i => `<path d="M${76 + i * 12} 134 L${82 + i * 12} 148 L${88 + i * 12} 134Z" fill="#fff"/>`).join('')}
      ${eyes(72, 128, 104, 6.5, '#ff5a5a')}`,
    octopus: `<path d="M44 140 Q42 58 100 54 Q158 58 156 140 Q128 158 100 146 Q72 158 44 140Z" fill="${mid}"/>
      ${[40,66,92,118,144,162].map((x, i) => `<path d="M${x} 148 Q${x - 18} 196 ${x - 6} 232 Q${x + 4} 250 ${x + 14} 238" stroke="${i % 2 ? lite : mid}" stroke-width="15" fill="none" stroke-linecap="round"/>`).join('')}
      <circle cx="70" cy="92" r="9" fill="${lite}" opacity=".7"/><circle cx="128" cy="80" r="7" fill="${lite}" opacity=".7"/>
      ${eyes(78, 122, 112, 8)}
      <ellipse cx="100" cy="136" rx="13" ry="8" fill="${dark}"/>`,
    ghost: `<path d="M52 236 V120 Q52 52 100 50 Q148 52 148 120 V236 L128 214 L110 238 L94 214 L74 238Z" fill="${mid}" opacity=".88"/>
      <path d="M52 140 Q20 156 14 190 L40 196 Q46 168 58 156Z" fill="${mid}" opacity=".8"/>
      <path d="M148 140 Q180 156 186 190 L160 196 Q154 168 142 156Z" fill="${mid}" opacity=".8"/>
      ${eyes(80, 120, 104, 8, glow)}
      <ellipse cx="100" cy="140" rx="12" ry="17" fill="#0a1428"/>
      <path d="M66 76 Q100 60 134 76" stroke="${glow}" stroke-width="5" fill="none" opacity=".7"/>`,
    turtle: `<ellipse cx="100" cy="158" rx="78" ry="62" fill="${mid}"/>
      <path d="M36 140 Q100 92 164 140 Q158 196 100 202 Q42 196 36 140Z" fill="${dark}"/>
      <path d="M100 104 L132 128 L120 172 L80 172 L68 128Z" fill="${lite}"/>
      <path d="M68 128 L36 142 M132 128 L164 142 M80 172 L58 196 M120 172 L142 196" stroke="${lite}" stroke-width="6"/>
      <circle cx="100" cy="74" r="27" fill="${lite}"/>
      ${eyes(88, 112, 72, 5.5, '#ffe27a')}
      <path d="M40 206 L24 240 M160 206 L176 240" stroke="${mid}" stroke-width="16" stroke-linecap="round"/>`,
    serpent: `<path d="M58 248 Q40 190 84 168 Q132 144 118 104 Q108 72 138 52" stroke="${mid}" stroke-width="34" fill="none" stroke-linecap="round"/>
      <path d="M58 248 Q40 190 84 168 Q132 144 118 104" stroke="${lite}" stroke-width="12" fill="none" stroke-linecap="round" opacity=".65"/>
      <ellipse cx="146" cy="48" rx="30" ry="22" transform="rotate(-24 146 48)" fill="${mid}"/>
      <path d="M168 60 L196 70 L170 78Z" fill="${dark}"/>
      <path d="M188 72 L204 66 M188 72 L202 80" stroke="#ff5a5a" stroke-width="4" stroke-linecap="round"/>
      ${eyes(140, 160, 40, 5.5, '#ffe27a')}
      <path d="M96 150 L78 122 L108 128Z" fill="${glow}" opacity=".85"/>`,
    kraken: `<path d="M36 150 Q30 48 100 42 Q170 48 164 150 Q132 172 100 158 Q68 172 36 150Z" fill="${mid}"/>
      ${[26,58,92,126,158,180].map((x, i) => `<path d="M${x} 156 Q${x - 26} 204 ${x - 8} 238 Q${x + 8} 256 ${x + 20} 240" stroke="${i % 2 ? lite : dark}" stroke-width="19" fill="none" stroke-linecap="round"/>`).join('')}
      <path d="M48 84 Q70 58 100 58 Q130 58 152 84" stroke="${glow}" stroke-width="7" fill="none" opacity=".8"/>
      ${eyes(72, 128, 112, 10, '#ffdf6b')}
      <path d="M74 146 Q100 162 126 146 L118 162 L108 150 L100 164 L92 150 L82 162Z" fill="#fff"/>
      <circle cx="58" cy="70" r="8" fill="${lite}"/><circle cx="142" cy="66" r="6" fill="${lite}"/>`,
    queen: `<path d="M62 248 L78 140 L122 140 L138 248Z" fill="${dark}"/>
      <path d="M78 140 Q100 118 122 140 L132 248 L68 248Z" fill="${mid}"/>
      <path d="M76 150 Q44 176 36 220 L56 226 Q64 190 84 168Z" fill="${dark}"/>
      <path d="M124 150 Q156 176 164 220 L144 226 Q136 190 116 168Z" fill="${dark}"/>
      <circle cx="100" cy="96" r="30" fill="${lite}"/>
      <path d="M68 84 Q66 44 100 40 Q134 44 132 84 L120 62 Q100 52 80 62Z" fill="${dark}"/>
      <path d="M70 52 L80 24 L94 44 L100 16 L108 44 L122 24 L130 52 Q100 40 70 52Z" fill="#e8b64c"/>
      ${eyes(88, 112, 96, 5, '#ff8ad4')}
      <path d="M90 116 Q100 122 110 116" stroke="#7a1f4d" stroke-width="4" fill="none" stroke-linecap="round"/>
      <circle cx="100" cy="164" r="12" fill="${glow}"/><circle cx="100" cy="164" r="20" fill="${glow}" opacity=".25"/>`,
    leviathan: `<path d="M100 250 Q60 190 84 140 Q106 94 84 58 Q70 34 100 22 Q130 34 116 58 Q94 94 116 140 Q140 190 100 250Z" fill="${mid}"/>
      <path d="M84 140 Q50 160 34 210 Q66 206 88 176Z" fill="${dark}"/>
      <path d="M116 140 Q150 160 166 210 Q134 206 112 176Z" fill="${dark}"/>
      <ellipse cx="100" cy="52" rx="42" ry="36" fill="${mid}"/>
      <path d="M62 40 Q40 10 58 2 Q72 22 76 40Z" fill="${dark}"/>
      <path d="M138 40 Q160 10 142 2 Q128 22 124 40Z" fill="${dark}"/>
      <path d="M70 74 Q100 94 130 74 Q124 104 100 106 Q76 104 70 74Z" fill="#3d0f2e"/>
      ${[0,1,2,3,4,5].map(i => `<path d="M${76 + i * 10} 80 L${81 + i * 10} 96 L${86 + i * 10} 80Z" fill="#fff"/>`).join('')}
      ${eyes(80, 120, 52, 7.5, '#ffd76e')}
      <path d="M100 106 V236" stroke="${glow}" stroke-width="5" opacity=".65"/>
      ${[130,158,186,214].map(y => `<circle cx="100" cy="${y}" r="6" fill="${glow}"/>`).join('')}`,
  };
  return `<svg viewBox="0 0 200 252">${A[kind] || A.ghost}</svg>`;
}

/* ---------------- animated night-sea background ---------------- */
const bg = $('#bg'), bctx = bg.getContext('2d');
let stars = [], flies = [], bgT = 0;
function sizeBg() {
  bg.width = window.innerWidth; bg.height = window.innerHeight;
  const r = mulberry(777);
  stars = Array.from({ length: 170 }, () => ({
    x: r() * bg.width, y: r() * bg.height * 0.62, s: r() * 1.9 + 0.4, p: r() * 6.28 }));
  flies = Array.from({ length: 42 }, () => ({
    x: r() * bg.width, y: bg.height * (0.42 + r() * 0.5), p: r() * 6.28, sp: 0.3 + r() * 0.8 }));
}
window.addEventListener('resize', sizeBg);
function drawBg() {
  bgT += 0.008;
  const W = bg.width, H = bg.height, g = bctx;
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#060b26'); sky.addColorStop(0.45, '#12255c');
  sky.addColorStop(0.72, '#1d4470'); sky.addColorStop(1, '#0a2e4a');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (const s of stars) {
    g.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(bgT * 2 + s.p));
    g.fillStyle = '#eaf2ff'; g.beginPath(); g.arc(s.x, s.y, s.s, 0, 6.29); g.fill();
  }
  g.globalAlpha = 1;
  // moon + halo
  const mx = W * 0.82, my = H * 0.17, mr = Math.min(W, H) * 0.085;
  const halo = g.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 4.2);
  halo.addColorStop(0, 'rgba(255,238,190,0.5)'); halo.addColorStop(1, 'rgba(255,238,190,0)');
  g.fillStyle = halo; g.fillRect(mx - mr * 4.2, my - mr * 4.2, mr * 8.4, mr * 8.4);
  g.fillStyle = '#fdf3cf'; g.beginPath(); g.arc(mx, my, mr, 0, 6.29); g.fill();
  g.fillStyle = 'rgba(214,196,150,0.55)';
  [[-0.3, -0.2, 0.16], [0.25, 0.3, 0.12], [0.1, -0.45, 0.1]].forEach(([dx, dy, rr]) => {
    g.beginPath(); g.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, 6.29); g.fill();
  });
  // distant island silhouettes + lighthouse
  g.fillStyle = '#0b1a3d';
  g.beginPath(); g.moveTo(0, H * 0.66);
  g.quadraticCurveTo(W * 0.12, H * 0.5, W * 0.3, H * 0.66);
  g.quadraticCurveTo(W * 0.45, H * 0.56, W * 0.62, H * 0.66);
  g.quadraticCurveTo(W * 0.8, H * 0.52, W, H * 0.64);
  g.lineTo(W, H); g.lineTo(0, H); g.fill();
  const lx = W * 0.145, ly = H * 0.545;
  g.fillStyle = '#08122c';
  g.beginPath(); g.moveTo(lx - 13, ly + 66); g.lineTo(lx - 7, ly); g.lineTo(lx + 7, ly);
  g.lineTo(lx + 13, ly + 66); g.fill();
  g.fillRect(lx - 10, ly - 14, 20, 15);
  const beam = 0.35 + 0.3 * Math.sin(bgT * 0.7);
  const bg2 = g.createLinearGradient(lx, ly - 8, lx + W * 0.34, ly - 8);
  bg2.addColorStop(0, 'rgba(255,226,140,0.5)'); bg2.addColorStop(1, 'rgba(255,226,140,0)');
  g.fillStyle = bg2; g.beginPath();
  g.moveTo(lx, ly - 8); g.lineTo(lx + W * 0.34, ly - 8 - H * beam * 0.16);
  g.lineTo(lx + W * 0.34, ly - 8 + H * beam * 0.1); g.fill();
  g.fillStyle = '#ffe9a3'; g.beginPath(); g.arc(lx, ly - 7, 5.5, 0, 6.29); g.fill();
  // sea with moon glitter
  const sea = g.createLinearGradient(0, H * 0.66, 0, H);
  sea.addColorStop(0, '#10355e'); sea.addColorStop(1, '#071a36');
  g.fillStyle = sea; g.fillRect(0, H * 0.66, W, H * 0.34);
  for (let i = 0; i < 90; i++) {
    const yy = H * 0.68 + (i / 90) * H * 0.3;
    const spread = 26 + (yy - H * 0.66) * 0.55;
    const xx = mx + Math.sin(i * 12.9898) * spread + Math.sin(bgT * 3 + i) * 7;
    g.globalAlpha = 0.16 + 0.4 * Math.abs(Math.sin(bgT * 2.4 + i * 1.7));
    g.fillStyle = '#ffeec2';
    g.fillRect(xx - 9 - (i % 5) * 3, yy, 18 + (i % 5) * 6, 2.2);
  }
  g.globalAlpha = 1;
  // waves
  g.strokeStyle = 'rgba(140,200,255,0.35)'; g.lineWidth = 2.4;
  for (let row = 0; row < 4; row++) {
    g.beginPath();
    const baseY = H * (0.72 + row * 0.075);
    for (let x = 0; x <= W; x += 14) {
      const y = baseY + Math.sin(x * 0.014 + bgT * (2 + row) + row * 2) * 5;
      x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.stroke();
  }
  // fireflies
  for (const f of flies) {
    const x = f.x + Math.sin(bgT * f.sp + f.p) * 34;
    const y = f.y + Math.cos(bgT * f.sp * 1.3 + f.p) * 18;
    g.globalAlpha = 0.25 + 0.75 * Math.abs(Math.sin(bgT * 2 + f.p * 3));
    g.fillStyle = '#ffe98a'; g.beginPath(); g.arc(x, y, 2.4, 0, 6.29); g.fill();
    g.globalAlpha *= 0.3; g.beginPath(); g.arc(x, y, 7, 0, 6.29); g.fill();
  }
  g.globalAlpha = 1;
  if (!document.body.classList.contains('shot')) requestAnimationFrame(drawBg);
}

/* ---------------- game state ---------------- */
const S = {
  screen: 'title', seed: 0, floor: 0, nodeId: null,
  hp: 72, maxHp: 72, gold: 99, deck: [], relics: [], potions: [],
  map: [], combat: null, selected: -1, busy: false,
  reward: null, shop: null, event: null, stats: { kills: 0, cardsPlayed: 0, dmg: 0 },
  paused: false, help: false,
};
const cardOf = (inst) => {
  const base = CARDS[inst.id];
  if (!inst.up) return { ...base, id: inst.id, up: false };
  const u = base.up || {};
  return { ...base, ...u, fx: u.fx || base.fx, id: inst.id, up: true,
           name: base.name + '+' };
};
const needsTarget = (c) => c.fx && (c.fx.dmg || c.fx.poison || c.fx.vuln || c.fx.weak) && !c.fx.aoe;

function newRun(seed) {
  S.seed = seed; rng = mulberry(seed);
  S.hp = 72; S.maxHp = 72; S.gold = 99; S.floor = 0; S.nodeId = null;
  S.deck = STARTER_DECK.map((id) => ({ id, up: false }));
  S.relics = ['kompas']; S.potions = ['merah'];
  S.stats = { kills: 0, cardsPlayed: 0, dmg: 0 };
  S.combat = null; S.selected = -1; S.busy = false;
  genMap();
  S.screen = 'map';
}

/* ---------------- branching map: 13 rows, boss on top ---------------- */
function genMap() {
  const rows = 13, cols = 7;
  S.map = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    if (r === rows - 1) {
      row.push({ id: r + '-3', row: r, col: 3, type: 'boss', next: [] });
    } else if (r === rows - 2) {
      row.push({ id: r + '-3', row: r, col: 3, type: 'rest', next: [] });
    } else {
      const n = r === 0 ? 3 : ri(2, 4);
      const used = new Set();
      for (let i = 0; i < n; i++) {
        let col;
        do { col = ri(0, cols - 1); } while (used.has(col));
        used.add(col);
        let type = 'battle';
        if (r > 0) {
          const roll = rng();
          if (r >= 4 && roll < 0.14) type = 'elite';
          else if (roll < 0.30) type = 'event';
          else if (roll < 0.44) type = 'rest';
          else if (roll < 0.58) type = 'shop';
        }
        if (r === 6 && i === 0) type = 'elite';
        row.push({ id: r + '-' + col, row: r, col, type, next: [] });
      }
      row.sort((a, b) => a.col - b.col);
    }
    S.map.push(row);
  }
  for (let r = 0; r < rows - 1; r++) {
    for (const node of S.map[r]) {
      const above = S.map[r + 1];
      const sorted = [...above].sort((a, b) =>
        Math.abs(a.col - node.col) - Math.abs(b.col - node.col));
      node.next = [sorted[0].id];
      if (sorted[1] && rng() < 0.55 && Math.abs(sorted[1].col - node.col) <= 2)
        node.next.push(sorted[1].id);
    }
    // make sure every node above is reachable from below
    for (const up of S.map[r + 1]) {
      if (!S.map[r].some((n) => n.next.includes(up.id))) {
        const nearest = [...S.map[r]].sort((a, b) =>
          Math.abs(a.col - up.col) - Math.abs(b.col - up.col))[0];
        nearest.next.push(up.id);
      }
    }
  }
}
const nodeById = (id) => S.map.flat().find((n) => n.id === id);
function availableNodes() {
  if (!S.nodeId) return S.map[0];
  const cur = nodeById(S.nodeId);
  return cur.next.map(nodeById).filter(Boolean);
}

/* ---------------- rendering: HUD ---------------- */
function relicChip(id) {
  const r = RELICS[id];
  return `<div class="relic" title="${esc(r.name)} — ${esc(r.text)}"
    style="background:radial-gradient(circle at 35% 30%, hsl(${r.hue} 80% 62%), hsl(${r.hue} 70% 30%))">
    <svg viewBox="0 0 132 96">${motifPaths(r.motif, r.hue)}</svg></div>`;
}
function renderHud() {
  const inRun = S.screen !== 'title';
  $('#hud').innerHTML = `
    <div class="brand">KARTU REMBULAN<small>THE MOONLIT DECK</small></div>
    ${inRun ? `
    <div class="huditem">${iconSvg('heart', '#ff7a8a').replace('<svg', '<svg width="22" height="22"')}
      <div class="hpbar"><i style="width:${Math.max(0, S.hp / S.maxHp * 100)}%"></i>
      <span>${S.hp} / ${S.maxHp} HP</span></div></div>
    <div class="huditem">${iconSvg('coin').replace('<svg', '<svg width="22" height="22"')}<b>${S.gold}</b> Gold</div>
    <div class="huditem">${iconSvg('floor', '#9fc2ff').replace('<svg', '<svg width="22" height="22"')}
      Floor <b>${S.floor + 1}</b> / 13</div>
    <div class="huditem">${iconSvg('deck', '#cfe0ff').replace('<svg', '<svg width="22" height="22"')}
      Deck <b>${S.deck.length}</b></div>
    <div id="relicbar">${S.relics.map(relicChip).join('')}</div>
    <div style="display:flex;gap:6px">${S.potions.map((p, i) =>
      `<div class="potion" data-potion="${i}" title="${esc(POTIONS[p].name)} — ${esc(POTIONS[p].text)} (click to drink)"
        style="background:linear-gradient(180deg, hsl(${POTIONS[p].hue} 85% 62%), hsl(${POTIONS[p].hue} 80% 34%))">
        <svg viewBox="0 0 32 32" width="18" height="18"><circle cx="13" cy="20" r="3" fill="#ffffffaa"/>
        <circle cx="20" cy="13" r="2.2" fill="#ffffffaa"/></svg></div>`).join('')}</div>`
    : '<div class="huditem" style="color:#bcd0f2">A roguelike deckbuilder of the night archipelago</div>'}
    <div class="spacer"></div>
    <button class="iconbtn" id="btn-help">? Help (H)</button>
    <button class="iconbtn" id="btn-mute">${AudioSys.muted ? 'Unmute (M)' : 'Mute (M)'}</button>
    <button class="iconbtn" id="btn-pause">${S.paused ? 'Resume (P)' : 'Pause (P)'}</button>`;
  $('#btn-help').onclick = () => { S.help = !S.help; render(); };
  $('#btn-mute').onclick = () => { AudioSys.muted = !AudioSys.muted; renderHud(); };
  $('#btn-pause').onclick = () => { S.paused = !S.paused; render(); };
  document.querySelectorAll('[data-potion]').forEach((el) => {
    el.onclick = () => usePotion(Number(el.dataset.potion));
  });
}
function toast(msg, ms) {
  const t = $('#toast');
  t.textContent = msg; t.style.opacity = '1';
  clearTimeout(t._h);
  t._h = setTimeout(() => { t.style.opacity = '0'; }, ms || 2400);
}

/* ---------------- rendering: cards ---------------- */
function cardHtml(inst, idx, opts) {
  const c = cardOf(inst);
  const o = opts || {};
  const playable = !o.static && S.combat && c.cost <= S.combat.energy && !S.busy;
  const rot = o.fan ? (idx - (o.count - 1) / 2) * 4.5 : 0;
  const lift = o.fan ? Math.abs(idx - (o.count - 1) / 2) * 7 : 0;
  return `<div class="card rar-${c.rarity} ${o.static ? '' : (playable ? '' : 'unplayable')}
      ${S.selected === idx && o.fan ? 'selected' : ''}"
    data-card="${idx}" style="transform:rotate(${rot}deg) translateY(${lift}px); z-index:${10 + idx}">
    <div class="cost">${c.cost}</div>
    <div class="cname">${esc(c.name)}</div>
    <div class="cart">${cardArt(c)}</div>
    <div class="ctype ${c.type}">${c.type.toUpperCase()} · ${c.rarity.toUpperCase()}</div>
    <div class="ctext">${esc(c.text)}</div>
    ${o.fan ? `<div class="key">${idx + 1}</div>` : ''}
  </div>`;
}
function statusChips(f) {
  const out = [];
  const add = (cls, label, n) => { if (n > 0) out.push(`<span class="status ${cls}">${label} ${n}</span>`); };
  add('st-vuln', 'Vulnerable', f.vuln);
  add('st-weak', 'Weak', f.weak);
  add('st-poison', 'Poison', f.poison);
  add('st-str', 'Strength', f.str);
  add('st-thorns', 'Thorns', f.thorns);
  add('st-regen', 'Regen', f.regen);
  return out.join('');
}
function intentHtml(e) {
  const it = e.pattern[e.turn % e.pattern.length];
  let icon = 'sword', big = '', small = '', danger = false;
  if (it.k === 'atk') { big = String(atkValue(e, it.n)); small = 'ATTACK'; danger = it.n >= 14; }
  else if (it.k === 'atkx') { big = atkValue(e, it.n) + '×' + it.h; small = 'ATTACK'; danger = it.n * it.h >= 15; }
  else if (it.k === 'block') { icon = 'shield'; big = String(it.n); small = 'BLOCK'; }
  else if (it.k === 'buff') { icon = 'buff'; big = '+' + it.n; small = 'STRENGTH'; }
  else if (it.k === 'debuff') { icon = 'debuff'; big = String(it.n); small = it.s === 'weak' ? 'WEAK' : 'VULNERABLE'; }
  return `<div class="intent ${danger ? 'danger' : ''}" title="Intent: ${small} ${big}">
    ${iconSvg(icon, danger ? '#ff8a7a' : '#ffd76e')}<b>${big}</b><small>${small}</small></div>`;
}
function atkValue(e, base) {
  let v = base + (e.str || 0);
  if (e.weak > 0) v = Math.floor(v * 0.75);
  return Math.max(0, v);
}

/* ---------------- rendering: screens ---------------- */
function render() {
  renderHud();
  const scene = $('#scene'), hand = $('#handbar');
  hand.innerHTML = '';
  hand.style.display = (S.screen === 'combat' && !S.help && !S.paused) ? '' : 'none';
  if (S.help) { scene.innerHTML = helpHtml(); const b=$('#btn-closehelp'); if(b) b.onclick=()=>{S.help=false;render();}; return; }
  if (S.paused && S.screen !== 'title') {
    scene.innerHTML = `<div class="overlay"><div class="panel"><h2>PAUSED</h2>
      <p>The tide holds its breath. Seed <b>${S.seed}</b> · Floor ${S.floor + 1} ·
      ${S.hp}/${S.maxHp} HP · ${S.gold} Gold · Deck of ${S.deck.length}</p>
      <button class="bigbtn" id="btn-resume">RESUME</button>
      <button class="ghostbtn" id="btn-quit">ABANDON RUN</button></div></div>`;
    $('#btn-resume').onclick = () => { S.paused = false; render(); };
    $('#btn-quit').onclick = () => { S.paused = false; S.screen = 'title'; render(); };
    return;
  }
  ({ title: renderTitle, map: renderMap, combat: renderCombat,
     reward: renderReward, rest: renderRest, shop: renderShop,
     event: renderEvent, over: renderOver, victory: renderVictory,
   }[S.screen] || renderTitle)(scene, hand);
}
function helpHtml() {
  return `<div class="overlay"><div class="panel"><h2>HOW TO PLAY</h2>
    <p>You are the keeper of a floating lighthouse. Climb the branching map of
    13 floors, build your deck from mantra cards, and break the Leviathan of
    the Moon before the storm spirits snuff your light.</p>
    <div class="helpgrid">
      <b>CLICK / 1–9</b><span>Select a card in hand. Attack cards then ask for a target — click an enemy.</span>
      <b>E / ENTER</b><span>End your turn. Enemies act on the intent shown above their heads.</span>
      <b>ENERGY</b><span>The blue orb: 3 per turn. Cards cost energy; unspent energy is lost.</span>
      <b>INTENTS</b><span>Sword = incoming damage, shield = block, arrow = buff or debuff. Plan around them.</span>
      <b>STATUS</b><span>Vulnerable +50% damage taken · Weak −25% damage dealt · Poison ticks each turn · Block absorbs hits.</span>
      <b>MAP</b><span>Battle, Elite (relic), Rest (heal/upgrade), Shop, Event — every path ends at the Boss.</span>
      <b>H / P / M</b><span>Help · Pause · Mute. Potions in the top bar are clickable.</span>
    </div>
    <button class="bigbtn" id="btn-closehelp">BACK TO THE SEA</button></div></div>`;
}
function renderTitle(scene) {
  scene.innerHTML = `<div class="overlay" style="background:transparent">
    <div class="panel" style="background:linear-gradient(170deg, rgba(14,22,52,.82), rgba(8,12,34,.88))">
      <div style="font-size:15px;letter-spacing:6px;color:#9fc2ff">PENJAGA MERCUSUAR TERAPUNG</div>
      <h1>KARTU REMBULAN</h1>
      <div style="font-size:19px;letter-spacing:7px;color:#ffe9b0">— THE MOONLIT DECK —</div>
      <p>Storm spirits are climbing the night archipelago to drown your light.
      Draft mantra cards, hoard relics, read every enemy intent, and choose
      your path across a branching map of battles, elites, rests and shops —
      until the <b>Leviathan Rembulan</b> rises at the top.</p>
      <p style="font-size:15.5px;color:#bcd0f2">28 mantra cards · 11 storm spirits · 8 relics ·
      potions · poison, weak &amp; vulnerable · seeded runs</p>
      <button class="bigbtn" id="btn-start">BEGIN THE RUN</button>
      <button class="ghostbtn" id="btn-how">HOW TO PLAY</button>
      <div style="margin-top:12px;font-size:14px;color:#8fa8d4">Mouse + keyboard · 1–9 select card · E end turn · H help</div>
    </div></div>`;
  $('#btn-start').onclick = () => { AudioSys.play('win'); newRun((Math.random() * 1e9) | 0); render(); };
  $('#btn-how').onclick = () => { S.help = true; render(); };
  const ch = $('#btn-closehelp'); if (ch) ch.onclick = () => { S.help = false; render(); };
}
const NODE_STYLE = {
  battle: { icon: 'battle', label: 'Battle', fill: '#274b8f' },
  elite:  { icon: 'elite', label: 'Elite — win a relic', fill: '#8f2b4d' },
  rest:   { icon: 'rest', label: 'Rest — heal or upgrade', fill: '#1d7a6e' },
  shop:   { icon: 'shop', label: 'Shop — cards & relics', fill: '#a3741a' },
  event:  { icon: 'event', label: 'Event — unknown waters', fill: '#5b3a9e' },
  boss:   { icon: 'boss', label: 'BOSS — Leviathan Rembulan', fill: '#7a1030' },
};
function renderMap(scene) {
  const W = 1280, H = 700, rows = S.map.length;
  const avail = new Set(availableNodes().map((n) => n.id));
  const pos = (n) => ({ x: 150 + n.col * ((W - 300) / 6),
                        y: H - 42 - n.row * ((H - 140) / (rows - 1)) });
  let edges = '', nodes = '';
  for (const row of S.map) for (const n of row) {
    const a = pos(n);
    for (const tid of n.next) {
      const b = pos(nodeById(tid));
      const hot = S.nodeId === n.id && avail.has(tid);
      const done = n.row < S.floor || (n.id === S.nodeId);
      edges += `<path d="M${a.x} ${a.y} Q${(a.x + b.x) / 2} ${(a.y + b.y) / 2 - 14} ${b.x} ${b.y}"
        fill="none" stroke="${hot ? '#ffe27a' : done ? '#7d94c4' : 'rgba(150,175,220,.4)'}"
        stroke-width="${hot ? 5 : 3}" stroke-dasharray="${hot ? '0' : '7 7'}" stroke-linecap="round"/>`;
    }
  }
  for (const row of S.map) for (const n of row) {
    const p = pos(n), st = NODE_STYLE[n.type];
    const isAvail = avail.has(n.id), isHere = S.nodeId === n.id, isDone = n.row < S.floor;
    const R = n.type === 'boss' ? 36 : n.type === 'elite' ? 26 : 23;
    nodes += `<g class="mapnode ${isAvail ? 'avail' : ''}" data-node="${n.id}" opacity="${isDone && !isHere ? 0.45 : 1}">
      <circle class="halo" cx="${p.x}" cy="${p.y}" r="${R + 13}" fill="rgba(255,226,122,.28)"
        opacity="${isAvail ? 0.75 : 0}"/>
      <circle cx="${p.x}" cy="${p.y}" r="${R}" fill="${st.fill}"
        stroke="${isHere ? '#ffffff' : isAvail ? '#ffe27a' : '#c9a45c'}" stroke-width="${isAvail || isHere ? 4.5 : 2.5}"/>
      <g transform="translate(${p.x - R * 0.62},${p.y - R * 0.62}) scale(${R * 1.24 / 32})">
        ${iconSvg(st.icon, '#fff3cf').replace(/<\/?svg[^>]*>/g, '')}</g>
      ${isHere ? `<text x="${p.x}" y="${p.y + R + 22}" text-anchor="middle" fill="#ffffff"
        font-size="15" font-family="Georgia" letter-spacing="2">YOU ARE HERE</text>` : ''}
      ${n.type === 'boss' ? `<text x="${p.x + R + 14}" y="${p.y + 6}" fill="#ffb3c2"
        font-size="18" font-family="Georgia" letter-spacing="3">LEVIATAN REMBULAN</text>` : ''}
    </g>`;
  }
  scene.innerHTML = `<div id="banner">PETA KEPULAUAN MALAM<small>CHOOSE YOUR NEXT ROOM — EVERY PATH ENDS AT THE BOSS</small></div>
    <div id="mapwrap"><svg id="mapsvg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
      ${edges}${nodes}</svg></div>
    <div class="legend">${Object.values(NODE_STYLE).map((s) =>
      `<div>${iconSvg(s.icon).replace('<svg', '<svg width="17" height="17" style="vertical-align:-3px"')} ${s.label}</div>`).join('')}
    </div>`;
  scene.querySelectorAll('.mapnode.avail').forEach((el) => {
    el.onclick = () => enterNode(el.dataset.node);
  });
}

function fighterHtml(f, x, isPlayer, idx) {
  const sel = S.selected >= 0 && S.combat && needsTarget(cardOf(S.combat.hand[S.selected]));
  return `<div class="fighter ${f.boss ? 'boss' : ''} ${!isPlayer && sel && f.hp > 0 ? 'targetable' : ''}"
      id="fighter-${isPlayer ? 'player' : idx}" data-enemy="${isPlayer ? '' : idx}"
      style="left:${x}px; ${f.hp <= 0 ? 'opacity:.18; filter:grayscale(1);' : ''}">
    ${!isPlayer && f.hp > 0 ? intentHtml(f) : ''}
    <div class="art">${fighterArt(f.kind, f.hue)}</div>
    <div class="shadow"></div>
    <div class="fname">${esc(f.name)}${f.elite ? ' ★' : ''}</div>
    <div class="fhp"><i style="width:${Math.max(0, f.hp / f.maxHp * 100)}%"></i>
      <span>${Math.max(0, f.hp)} / ${f.maxHp}</span></div>
    ${f.block > 0 ? `<div><span class="blockchip">${iconSvg('shield', '#dbeaff')
      .replace('<svg', '<svg width="15" height="15"')} ${f.block} Block</span></div>` : ''}
    <div class="statusrow">${statusChips(f)}</div>
  </div>`;
}
function renderCombat(scene, hand) {
  const c = S.combat;
  const W = scene.clientWidth || 1280;
  const enemyXs = c.enemies.length === 1 ? [W - 430]
    : c.enemies.length === 2 ? [W - 640, W - 360] : [W - 820, W - 560, W - 300];
  scene.innerHTML = `<div id="banner">${esc(c.title)}<small>TURN ${c.turn} · ${esc(c.subtitle)}</small></div>
    ${fighterHtml(c.player, 90, true, -1)}
    ${c.enemies.map((e, i) => fighterHtml(e, enemyXs[i] || 700, false, i)).join('')}
    <div id="floaters"></div>`;
  scene.querySelectorAll('[data-enemy]').forEach((el) => {
    if (el.dataset.enemy === '') return;
    el.onclick = () => {
      if (S.selected >= 0) playCard(S.selected, Number(el.dataset.enemy));
    };
  });
  const selCard = S.selected >= 0 ? cardOf(c.hand[S.selected]) : null;
  hand.innerHTML = `
    <div id="energy"><b>${c.energy}/${c.maxEnergy}</b><small>ENERGY</small></div>
    <div class="pile" id="drawpile" title="Draw pile"><b>${c.draw.length}</b><small>DRAW PILE</small></div>
    <div id="hand">${c.hand.map((inst, i) =>
      cardHtml(inst, i, { fan: true, count: c.hand.length })).join('')}</div>
    <div class="pile" id="discardpile" title="Discard pile"><b>${c.discard.length}</b><small>DISCARD</small></div>
    <div class="pile" id="exhaustpile" title="Exhausted"><b>${c.exhaust.length}</b><small>EXHAUST</small></div>
    <button id="endturn">END TURN ▸</button>
    <div id="hint">${S.busy ? 'The storm spirits move…'
      : selCard ? (needsTarget(selCard)
          ? `<b>${esc(selCard.name)}</b> — click an enemy to strike (Esc to cancel)`
          : `<b>${esc(selCard.name)}</b> — click again to play`)
      : 'Click a card (or press 1–' + c.hand.length + ') · E = end turn · read the intents above each enemy'}</div>`;
  hand.querySelectorAll('[data-card]').forEach((el) => {
    el.onclick = () => clickCard(Number(el.dataset.card));
  });
  $('#endturn').onclick = () => endTurn();
}
function renderReward(scene) {
  const r = S.reward;
  scene.innerHTML = `<div class="overlay"><div class="panel">
    <h2>VICTORY — CHOOSE A CARD</h2>
    <p>The spirit dissolves into sea-foam. You salvage <b style="color:#ffd76e">${r.gold} Gold</b>
    ${r.relic ? `and the relic <b style="color:#ffe27a">${esc(RELICS[r.relic].name)}</b> — ${esc(RELICS[r.relic].text)}` : ''}
    ${r.potion ? `and a <b>${esc(POTIONS[r.potion].name)}</b>` : ''}. Add one mantra to your deck:</p>
    <div class="choices">${r.cards.map((inst, i) =>
      `<div>${cardHtml(inst, i, { static: true })}</div>`).join('')}</div>
    <button class="ghostbtn" id="btn-skip">SKIP — KEEP THE DECK LEAN</button>
    </div></div>`;
  scene.querySelectorAll('[data-card]').forEach((el) => {
    el.onclick = () => {
      const inst = r.cards[Number(el.dataset.card)];
      S.deck.push(inst);
      AudioSys.play('coin');
      toast('Added ' + cardOf(inst).name + ' to your deck (' + S.deck.length + ' cards)');
      afterRoom();
    };
  });
  $('#btn-skip').onclick = () => afterRoom();
}
function renderRest(scene) {
  const upgradable = S.deck.map((d, i) => ({ d, i })).filter(({ d }) => !d.up);
  scene.innerHTML = `<div class="overlay"><div class="panel">
    <h2>API UNGGUN — REST SITE</h2>
    <p>A brazier of driftwood under a leaning palm. The lighthouse beam sweeps
    past, slow and kind. HP ${S.hp}/${S.maxHp}.</p>
    <button class="choicebtn" id="rest-heal">Rest and mend<small>Heal ${Math.floor(S.maxHp * 0.3)} HP (30% of max)</small></button>
    <button class="choicebtn" id="rest-up" ${upgradable.length ? '' : 'disabled'}>
      Sharpen a mantra<small>Upgrade one card permanently (${upgradable.length} upgradable)</small></button>
    <div id="rest-cards" class="choices"></div>
    </div></div>`;
  $('#rest-heal').onclick = () => {
    const healed = Math.min(S.maxHp - S.hp, Math.floor(S.maxHp * 0.3));
    S.hp += healed; AudioSys.play('win');
    toast('Healed ' + healed + ' HP — now ' + S.hp + '/' + S.maxHp);
    afterRoom();
  };
  $('#rest-up').onclick = () => {
    const show = shuffle([...upgradable]).slice(0, 3);
    $('#rest-cards').innerHTML = show.map(({ d, i }) =>
      `<div data-up="${i}">${cardHtml({ id: d.id, up: true }, i, { static: true })}</div>`).join('');
    scene.querySelectorAll('[data-up]').forEach((el) => {
      el.onclick = () => {
        S.deck[Number(el.dataset.up)].up = true;
        AudioSys.play('coin');
        toast(cardOf(S.deck[Number(el.dataset.up)]).name + ' upgraded!');
        afterRoom();
      };
    });
  };
}
function renderShop(scene) {
  const s = S.shop;
  scene.innerHTML = `<div class="overlay"><div class="panel">
    <h2>PASAR MALAM — NIGHT MARKET</h2>
    <p>A masked trader rows between lantern boats. You carry
    <b style="color:#ffd76e">${S.gold} Gold</b>. Deck: ${S.deck.length} cards.</p>
    <div class="choices">${s.cards.map((item, i) => item.sold
      ? `<div style="width:168px;height:236px;display:flex;align-items:center;justify-content:center;color:#8fa8d4;border:2px dashed #54688f;border-radius:14px">SOLD</div>`
      : `<div data-buy="${i}">${cardHtml(item.inst, i, { static: true })}
         <div class="pricetag">${item.price} Gold</div></div>`).join('')}
      ${s.relic && !s.relicSold ? `<div style="width:168px;text-align:center">
         <div class="relic" style="width:92px;height:92px;margin:26px auto 6px;background:radial-gradient(circle at 35% 30%, hsl(${RELICS[s.relic].hue} 80% 62%), hsl(${RELICS[s.relic].hue} 70% 30%))">
           <svg viewBox="0 0 132 96" style="width:70px;height:70px">${motifPaths(RELICS[s.relic].motif, RELICS[s.relic].hue)}</svg></div>
         <div style="font-size:17px;color:#ffe9b0">${esc(RELICS[s.relic].name)}</div>
         <div style="font-size:14px;color:#bcd0f2;min-height:40px">${esc(RELICS[s.relic].text)}</div>
         <button class="ghostbtn" id="buy-relic">BUY · ${s.relicPrice} Gold</button></div>`
      : `<div style="width:168px;height:236px;display:flex;align-items:center;justify-content:center;color:#8fa8d4;border:2px dashed #54688f;border-radius:14px">RELIC SOLD</div>`}
    </div>
    <button class="choicebtn" id="shop-remove" ${s.removed || S.gold < 75 ? 'disabled' : ''}>
      Burn a card from your deck<small>Pay 75 Gold — a leaner deck draws its best mantras more often</small></button>
    <button class="bigbtn" id="shop-leave">SAIL ON ▸</button>
    </div></div>`;
  scene.querySelectorAll('[data-buy]').forEach((el) => {
    el.onclick = () => {
      const item = s.cards[Number(el.dataset.buy)];
      if (S.gold < item.price) { toast('Not enough Gold'); return; }
      S.gold -= item.price; item.sold = true; S.deck.push(item.inst);
      AudioSys.play('coin'); toast('Bought ' + cardOf(item.inst).name);
      render();
    };
  });
  const br = $('#buy-relic');
  if (br) br.onclick = () => {
    if (S.gold < s.relicPrice) { toast('Not enough Gold'); return; }
    S.gold -= s.relicPrice; s.relicSold = true; gainRelic(s.relic);
    AudioSys.play('coin'); render();
  };
  $('#shop-remove').onclick = () => {
    if (S.gold < 75 || S.deck.length <= 5) return;
    S.gold -= 75; s.removed = true;
    const idx = S.deck.findIndex((d) => d.id === 'tebasan') >= 0
      ? S.deck.findIndex((d) => d.id === 'tebasan') : 0;
    const gone = cardOf(S.deck.splice(idx, 1)[0]).name;
    toast('Burned ' + gone + ' — deck now ' + S.deck.length + ' cards');
    render();
  };
  $('#shop-leave').onclick = () => afterRoom();
}
function renderEvent(scene) {
  const ev = S.event;
  scene.innerHTML = `<div class="overlay"><div class="panel">
    <div style="width:110px;height:80px;margin:0 auto;border-radius:12px;overflow:hidden">
      ${cardArt({ hue: ev.hue, motif: 'moon' })}</div>
    <h2>${esc(ev.title).toUpperCase()}</h2><p>${esc(ev.body)}</p>
    ${ev.choices.map((ch, i) =>
      `<button class="choicebtn" data-choice="${i}">${esc(ch.label)}<small>${esc(ch.sub)}</small></button>`).join('')}
    </div></div>`;
  scene.querySelectorAll('[data-choice]').forEach((el) => {
    el.onclick = () => resolveEvent(ev.choices[Number(el.dataset.choice)]);
  });
}
function renderOver(scene) {
  scene.innerHTML = `<div class="overlay"><div class="panel">
    <h2 style="color:#ff8a7a">THE LIGHT GOES OUT</h2>
    <p>The storm spirits swarm the darkened lighthouse. Somewhere below,
    the sea keeps your deck of ${S.deck.length} mantras.</p>
    <div class="statline">Reached floor <b>${S.floor + 1} / 13</b> · Spirits broken <b>${S.stats.kills}</b> ·
    Cards played <b>${S.stats.cardsPlayed}</b> · Damage dealt <b>${S.stats.dmg}</b></div>
    <button class="bigbtn" id="btn-again">LIGHT IT AGAIN</button></div></div>`;
  $('#btn-again').onclick = () => { newRun((Math.random() * 1e9) | 0); render(); };
}
function renderVictory(scene) {
  scene.innerHTML = `<div class="overlay"><div class="panel">
    <h2>DAWN OVER THE ARCHIPELAGO</h2>
    <p>The Leviathan of the Moon sinks beneath a calm, glittering sea.
    Your lighthouse burns on — keeper, deck and all — and the fishing
    boats come home by its light.</p>
    <div class="statline">HP left <b>${S.hp}/${S.maxHp}</b> · Gold <b>${S.gold}</b> ·
    Deck <b>${S.deck.length} cards</b> · Relics <b>${S.relics.length}</b> ·
    Spirits broken <b>${S.stats.kills}</b> · Damage dealt <b>${S.stats.dmg}</b></div>
    <button class="bigbtn" id="btn-again">NEW RUN, NEW MOON</button></div></div>`;
  $('#btn-again').onclick = () => { newRun((Math.random() * 1e9) | 0); render(); };
}

/* ---------------- rooms ---------------- */
function enterNode(id) {
  const node = nodeById(id);
  if (!node || !availableNodes().some((n) => n.id === id)) return;
  S.nodeId = id; S.floor = node.row;
  AudioSys.play('select');
  if (node.type === 'battle') startCombat(false, false);
  else if (node.type === 'elite') startCombat(true, false);
  else if (node.type === 'boss') startCombat(false, true);
  else if (node.type === 'rest') { S.screen = 'rest'; render(); }
  else if (node.type === 'shop') { genShop(); S.screen = 'shop'; render(); }
  else if (node.type === 'event') { S.event = pick(EVENTS); S.screen = 'event'; render(); }
}
function afterRoom() {
  S.combat = null; S.selected = -1; S.busy = false;
  S.screen = 'map';
  render();
}
function randomCardInst(rarityBias) {
  const pool = Object.keys(CARDS).filter((id) => CARDS[id].rarity !== 'starter');
  const roll = rng();
  let want = rarityBias || (roll < 0.58 ? 'common' : roll < 0.88 ? 'uncommon' : 'rare');
  let opts = pool.filter((id) => CARDS[id].rarity === want);
  if (!opts.length) opts = pool;
  return { id: pick(opts), up: false };
}
function gainRelic(id) {
  if (S.relics.includes(id)) { S.gold += 60; toast('Duplicate relic — sold for 60 Gold'); return; }
  S.relics.push(id);
  if (id === 'cangkang') { S.maxHp += 12; S.hp = Math.min(S.maxHp, S.hp + 12); }
  toast('Relic gained: ' + RELICS[id].name);
}
function randomRelic() {
  const left = Object.keys(RELICS).filter((id) => !S.relics.includes(id));
  return left.length ? pick(left) : null;
}
function genShop() {
  const price = { common: 50, uncommon: 80, rare: 150 };
  S.shop = {
    cards: [0, 1, 2].map(() => {
      const inst = randomCardInst();
      return { inst, price: price[CARDS[inst.id].rarity] + ri(-8, 12), sold: false };
    }),
    relic: randomRelic(), relicPrice: 160, relicSold: false, removed: false,
  };
}
function resolveEvent(choice) {
  const fx = choice.fx || {};
  const notes = [];
  if (fx.gold) { if (fx.gold < 0 && S.gold < -fx.gold) { toast('Not enough Gold'); return; }
    S.gold += fx.gold; notes.push((fx.gold > 0 ? '+' : '') + fx.gold + ' Gold'); }
  if (fx.heal) { const h = Math.min(S.maxHp - S.hp, fx.heal); S.hp += h; notes.push('+' + h + ' HP'); }
  if (fx.selfDmg) { S.hp -= fx.selfDmg; notes.push('-' + fx.selfDmg + ' HP'); }
  if (fx.maxHp) { S.maxHp += fx.maxHp; S.hp += fx.maxHp; notes.push('+' + fx.maxHp + ' Max HP'); }
  if (fx.relic) { const r = randomRelic(); if (r) { gainRelic(r); notes.push(RELICS[r].name); } }
  if (fx.card) { const c = randomCardInst(); S.deck.push(c); notes.push(cardOf(c).name); }
  if (fx.rareCard) { const c = randomCardInst('rare'); S.deck.push(c); notes.push(cardOf(c).name); }
  if (fx.potion && S.potions.length < 3) { const p = pick(Object.keys(POTIONS));
    S.potions.push(p); notes.push(POTIONS[p].name); }
  if (fx.upgrade) { const opts = S.deck.filter((d) => !d.up);
    if (opts.length) { const d = pick(opts); d.up = true; notes.push(cardOf(d).name); } }
  AudioSys.play('coin');
  if (S.hp <= 0) { S.hp = 0; S.screen = 'over'; AudioSys.play('lose'); render(); return; }
  toast(notes.length ? notes.join(' · ') : 'The sea keeps its secrets.');
  afterRoom();
}
function usePotion(i) {
  const p = S.potions[i];
  if (!p || S.busy) return;
  if (p === 'merah') { const h = Math.min(S.maxHp - S.hp, 15); S.hp += h; toast('+' + h + ' HP'); }
  else if (p === 'biru') {
    if (!S.combat) { toast('Energy potions need a battle'); return; }
    S.combat.energy += 2; toast('+2 Energy');
  } else if (p === 'hijau') {
    if (!S.combat) { toast('Poison potions need a battle'); return; }
    const alive = S.combat.enemies.filter((e) => e.hp > 0);
    if (!alive.length) return;
    const t = pick(alive); t.poison += 8; toast(t.name + ' poisoned +8');
  }
  S.potions.splice(i, 1);
  AudioSys.play('card');
  render();
}

/* ---------------- combat engine ---------------- */
function makeEnemy(id, scale) {
  const base = ENEMIES[id];
  const hp = Math.round(ri(base.hp[0], base.hp[1]) * (scale || 1));
  return { id, name: base.name, kind: base.kind, hue: base.hue,
    elite: !!base.elite, boss: !!base.boss, pattern: base.pattern,
    hp, maxHp: hp, block: 0, vuln: 0, weak: 0, poison: 0, str: 0,
    thorns: 0, regen: 0, turn: ri(0, base.pattern.length - 1) };
}
function startCombat(elite, boss) {
  const f = S.floor;
  let ids, title, subtitle;
  if (boss) { ids = ['leviatan']; title = 'LEVIATAN REMBULAN'; subtitle = 'THE MOON ITSELF HAS TEETH'; }
  else if (elite) {
    ids = [pick(['kraken', 'ratu'])];
    title = 'ELITE — ' + ENEMIES[ids[0]].name.toUpperCase();
    subtitle = 'WIN A RELIC, OR FEED THE REEF';
  } else {
    const tiers = f < 3 ? ['kepiting', 'ubur', 'camar']
      : f < 7 ? ['kepiting', 'ubur', 'camar', 'hiu', 'gurita', 'roh']
      : ['hiu', 'gurita', 'roh', 'penyu', 'ular', 'camar'];
    const n = f === 0 ? 1 : pick([1, 2, 2, 3]);
    ids = Array.from({ length: n }, () => pick(tiers));
    title = 'ROH BADAI — STORM SPIRITS';
    subtitle = 'FLOOR ' + (f + 1) + ' · READ THE INTENTS, SPEND ENERGY WISELY';
  }
  const scale = 1 + f * 0.045;
  S.combat = {
    title, subtitle, turn: 1, energy: 3, maxEnergy: 3, elite, boss,
    player: { name: 'Penjaga Mercusuar', kind: 'keeper', hue: 220,
      hp: S.hp, maxHp: S.maxHp, block: 0, vuln: 0, weak: 0, poison: 0,
      str: S.relics.includes('jangkar') ? 1 : 0,
      thorns: S.relics.includes('karang2') ? 2 : 0, regen: 0 },
    enemies: ids.map((id) => makeEnemy(id, boss || elite ? 1 : scale)),
    draw: shuffle(S.deck.map((d) => ({ ...d }))),
    hand: [], discard: [], exhaust: [],
  };
  if (S.relics.includes('kompas')) S.combat.player.block += 6;
  if (S.relics.includes('lentera2')) S.combat.energy += 1;
  drawCards(5 + (S.relics.includes('mutiara') ? 1 : 0));
  S.selected = -1; S.busy = false; S.screen = 'combat';
  render();
}
function drawCards(n) {
  const c = S.combat;
  for (let i = 0; i < n; i++) {
    if (!c.draw.length) {
      if (!c.discard.length) return;
      c.draw = shuffle(c.discard); c.discard = [];
    }
    if (c.hand.length < 10) c.hand.push(c.draw.pop());
  }
}
function floater(targetId, text, cls) {
  const el = document.getElementById(targetId);
  const layer = $('#floaters');
  if (!el || !layer) return;
  const r = el.getBoundingClientRect(), sr = $('#scene').getBoundingClientRect();
  const d = document.createElement('div');
  d.className = 'floater ' + (cls || '');
  d.textContent = text;
  d.style.left = (r.left - sr.left + r.width / 2 - 24 + ri(-26, 26)) + 'px';
  d.style.top = (r.top - sr.top + 46) + 'px';
  layer.appendChild(d);
  setTimeout(() => d.remove(), 1250);
}
function hitAnim(id, cls) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('hit', 'lunge'); void el.offsetWidth;
  el.classList.add(cls);
}
function damageEnemy(e, idx, raw, isPoison) {
  let dmg = raw;
  if (!isPoison && e.vuln > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(e.block, dmg);
  e.block -= blocked; dmg -= blocked;
  e.hp -= dmg;
  S.stats.dmg += dmg;
  floater('fighter-' + idx, dmg > 0 ? '-' + dmg : 'BLOCKED', dmg > 0 ? '' : 'blockc');
  hitAnim('fighter-' + idx, 'hit');
  if (e.hp <= 0 && !e.counted) { e.counted = true; S.stats.kills++; }
  return dmg;
}
function damagePlayer(raw) {
  const p = S.combat.player;
  let dmg = raw;
  if (p.vuln > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(p.block, dmg);
  p.block -= blocked; dmg -= blocked;
  p.hp -= dmg; S.hp = p.hp;
  floater('fighter-player', dmg > 0 ? '-' + dmg : 'BLOCKED', dmg > 0 ? 'bad' : 'blockc');
  hitAnim('fighter-player', 'hit');
  AudioSys.play(dmg > 0 ? 'hurt' : 'block');
}
function clickCard(i) {
  const c = S.combat;
  if (!c || S.busy || S.paused || S.help) return;
  const card = cardOf(c.hand[i]);
  if (card.cost > c.energy) { toast('Not enough Energy for ' + card.name); return; }
  if (S.selected === i) {
    if (needsTarget(card)) {
      const first = c.enemies.findIndex((e) => e.hp > 0);
      if (first >= 0) playCard(i, first);
    } else playCard(i, -1);
    return;
  }
  S.selected = i;
  AudioSys.play('select');
  render();
}
function playCard(i, targetIdx) {
  const c = S.combat;
  if (!c || S.busy) return;
  const inst = c.hand[i], card = cardOf(inst), fx = card.fx;
  if (card.cost > c.energy) { toast('Not enough Energy'); return; }
  const targets = fx.aoe ? c.enemies.map((e, j) => [e, j]).filter(([e]) => e.hp > 0)
    : (needsTarget(card) ? [[c.enemies[targetIdx], targetIdx]] : []);
  if (needsTarget(card) && (!targets.length || targets[0][0].hp <= 0)) return;
  c.energy -= card.cost;
  c.hand.splice(i, 1);
  S.selected = -1; S.stats.cardsPlayed++;
  AudioSys.play(fx.dmg ? 'hit' : 'card');
  hitAnim('fighter-player', 'lunge');
  const p = c.player;
  if (fx.block) { p.block += fx.block; floater('fighter-player', '+' + fx.block + ' Block', 'blockc'); }
  if (fx.energy) c.energy += fx.energy;
  if (fx.str) p.str += fx.str;
  if (fx.thorns) p.thorns += fx.thorns;
  if (fx.regen) p.regen += fx.regen;
  if (fx.heal) { const h = Math.min(S.maxHp - S.hp, fx.heal); S.hp += h; p.hp = S.hp;
    floater('fighter-player', '+' + h + ' HP', 'good'); }
  if (fx.gold) { S.gold += fx.gold; AudioSys.play('coin'); }
  if (fx.selfDmg) { p.hp -= fx.selfDmg; S.hp = p.hp; }
  for (const [e, j] of targets) {
    if (fx.vuln) e.vuln += fx.vuln;
    if (fx.weak) e.weak += fx.weak;
    if (fx.poison) e.poison += fx.poison;
    const hits = fx.hits || 1;
    for (let h = 0; h < hits && fx.dmg; h++) {
      let dmg = fx.dmg + p.str;
      if (p.weak > 0) dmg = Math.floor(dmg * 0.75);
      damageEnemy(e, j, Math.max(0, dmg), false);
      if (e.hp > 0 && e.thorns > 0) damagePlayer(e.thorns);
    }
  }
  if (fx.draw) drawCards(fx.draw);
  if (fx.exhaust || card.type === 'Power') c.exhaust.push(inst);
  else c.discard.push(inst);
  render();
  checkCombatEnd();
}
function checkCombatEnd() {
  const c = S.combat;
  if (!c) return false;
  if (S.hp <= 0) {
    S.hp = 0; S.screen = 'over'; AudioSys.play('lose'); render(); return true;
  }
  if (c.enemies.every((e) => e.hp <= 0)) {
    S.hp = c.player.hp;
    if (c.boss) { S.screen = 'victory'; AudioSys.play('win'); render(); return true; }
    let gold = c.elite ? ri(55, 80) : ri(18, 34) + S.floor * 2;
    if (S.relics.includes('peta')) gold = Math.round(gold * 1.25);
    S.gold += gold;
    if (S.relics.includes('bintang')) S.hp = Math.min(S.maxHp, S.hp + 4);
    const relic = c.elite ? randomRelic() : null;
    if (relic) gainRelic(relic);
    let potion = null;
    if (rng() < 0.35 && S.potions.length < 3) {
      potion = pick(Object.keys(POTIONS)); S.potions.push(potion);
    }
    const cards = [];
    while (cards.length < 3) {
      const inst = randomCardInst(c.elite && cards.length === 0 ? 'rare' : null);
      if (!cards.some((x) => x.id === inst.id)) cards.push(inst);
    }
    S.reward = { gold, relic, potion, cards };
    S.screen = 'reward';
    AudioSys.play('win');
    render();
    return true;
  }
  return false;
}
function endTurn() {
  const c = S.combat;
  if (!c || S.busy || S.paused || S.help) return;
  S.busy = true; S.selected = -1;
  c.discard.push(...c.hand); c.hand = [];
  AudioSys.play('turn');
  render();
  const steps = [];
  c.enemies.forEach((e, idx) => { if (e.hp > 0) steps.push([e, idx]); });
  let i = 0;
  const stepEnemy = () => {
    if (i >= steps.length) { startPlayerTurn(); return; }
    const [e, idx] = steps[i++];
    if (e.hp > 0) {
      if (e.poison > 0) {
        damageEnemy(e, idx, e.poison, true);
        floater('fighter-' + idx, 'Poison', 'good');
        e.poison = Math.max(0, e.poison - 1);
      }
      if (e.hp > 0) {
        const it = e.pattern[e.turn % e.pattern.length];
        e.turn++;
        e.block = 0;
        if (it.k === 'atk' || it.k === 'atkx') {
          const hits = it.k === 'atkx' ? it.h : 1;
          for (let h = 0; h < hits; h++) {
            damagePlayer(atkValue(e, it.n));
            if (c.player.thorns > 0 && e.hp > 0) damageEnemy(e, idx, c.player.thorns, true);
          }
          hitAnim('fighter-' + idx, 'lunge');
        } else if (it.k === 'block') { e.block += it.n; floater('fighter-' + idx, '+' + it.n + ' Block', 'blockc'); }
        else if (it.k === 'buff') { e.str += it.n; floater('fighter-' + idx, '+' + it.n + ' Strength', 'bad'); }
        else if (it.k === 'debuff') {
          if (it.s === 'weak') c.player.weak += it.n; else c.player.vuln += it.n;
          floater('fighter-player', it.s === 'weak' ? 'Weak!' : 'Vulnerable!', 'bad');
        }
        if (e.vuln > 0) e.vuln--;
        if (e.weak > 0) e.weak--;
      }
    }
    render();
    if (S.hp <= 0) { S.busy = false; checkCombatEnd(); return; }
    if (c.enemies.every((x) => x.hp <= 0)) { S.busy = false; checkCombatEnd(); return; }
    setTimeout(stepEnemy, 620);
  };
  setTimeout(stepEnemy, 420);
}
function startPlayerTurn() {
  const c = S.combat, p = c.player;
  c.turn++;
  p.block = 0;
  if (p.regen > 0) { const h = Math.min(S.maxHp - S.hp, p.regen); S.hp += h; p.hp = S.hp; }
  if (p.vuln > 0) p.vuln--;
  if (p.weak > 0) p.weak--;
  c.energy = c.maxEnergy;
  drawCards(5 + (S.relics.includes('mutiara') ? 1 : 0));
  S.busy = false;
  render();
  toast('Turn ' + c.turn + ' — your move, keeper');
}

/* ---------------- keyboard ---------------- */
document.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'h') { S.help = !S.help; render(); return; }
  if (k === 'm') { AudioSys.muted = !AudioSys.muted; renderHud(); return; }
  if (k === 'p' || k === 'escape' && S.paused) { S.paused = !S.paused; render(); return; }
  if (S.help || S.paused) return;
  if (k === 'escape') { S.selected = -1; render(); return; }
  if (S.screen === 'title' && (k === 'enter' || k === ' ')) {
    newRun((Math.random() * 1e9) | 0); render(); return;
  }
  if (S.screen !== 'combat') return;
  if (k === 'e' || k === 'enter') { endTurn(); return; }
  const n = parseInt(k, 10);
  if (n >= 1 && n <= 9 && S.combat && n <= S.combat.hand.length) clickCard(n - 1);
});

/* ---------------- frozen screenshot presets (?shot=1..4) ---------------- */
function shotPreset(n) {
  document.body.classList.add('shot');
  newRun(20261212);
  if (n === 1 || n === 2) {
    S.floor = n === 1 ? 2 : 6;
    S.nodeId = S.map[S.floor][0].id;
    if (n === 2) {
      S.hp = 54; S.gold = 187;
      S.relics = ['kompas', 'lentera2', 'mutiara', 'karang2'];
      S.potions = ['merah', 'biru'];
      S.deck.push({ id: 'badai', up: true }, { id: 'tarian', up: false },
        { id: 'racun', up: false }, { id: 'benteng', up: false },
        { id: 'pusaka', up: false }, { id: 'gerhana', up: false });
    }
    startCombat(false, false);
    const c = S.combat;
    if (n === 1) {
      c.enemies = [makeEnemy('kepiting', 1), makeEnemy('ubur', 1)];
      c.enemies[0].turn = 0; c.enemies[1].turn = 1;
      c.hand = [{ id: 'tebasan', up: false }, { id: 'perisai', up: false },
        { id: 'buih', up: false }, { id: 'ombak', up: false }, { id: 'tombak', up: false }];
      c.draw = S.deck.slice(0, 5).map((d) => ({ ...d }));
      c.discard = []; c.energy = 3; c.turn = 1;
      c.title = 'ROH BADAI — STORM SPIRITS';
      c.subtitle = 'FLOOR 3 · READ THE INTENTS, SPEND ENERGY WISELY';
    } else {
      c.enemies = [makeEnemy('gurita', 1), makeEnemy('hiu', 1)];
      c.enemies[0].hp = 19; c.enemies[0].poison = 5; c.enemies[0].vuln = 2; c.enemies[0].turn = 0;
      c.enemies[1].hp = 31; c.enemies[1].block = 8; c.enemies[1].weak = 1; c.enemies[1].turn = 0;
      c.player.hp = 54; c.player.block = 11; c.player.str = 2; c.player.thorns = 2;
      c.hand = [{ id: 'badai', up: true }, { id: 'tarian', up: false },
        { id: 'racun', up: false }, { id: 'benteng', up: false },
        { id: 'nyanyian', up: false }, { id: 'keris', up: false }];
      c.draw = S.deck.slice(0, 6).map((d) => ({ ...d }));
      c.discard = S.deck.slice(6, 10).map((d) => ({ ...d }));
      c.exhaust = [{ id: 'lentera', up: false }];
      c.energy = 2; c.turn = 4;
      c.title = 'ROH BADAI — STORM SPIRITS';
      c.subtitle = 'POISON TICKS, VULNERABLE BITES';
      render();
      floater('fighter-0', '-18', '');
      floater('fighter-player', '+11 Block', 'blockc');
      return;
    }
    render();
  } else if (n === 3) {
    S.floor = 5; S.hp = 58; S.gold = 164;
    S.relics = ['kompas', 'peta', 'bintang'];
    S.deck.push({ id: 'badai', up: false }, { id: 'tarian', up: true },
      { id: 'racun', up: false }, { id: 'benteng', up: false });
    // walk a plausible path so the map shows progress + choices
    let cur = S.map[0][0];
    for (let r = 0; r < 5; r++) cur = nodeById(cur.next[0]);
    S.nodeId = cur.id; S.floor = cur.row;
    S.screen = 'map';
    render();
  } else if (n === 4) {
    S.floor = 12; S.hp = 63; S.gold = 241;
    S.relics = ['kompas', 'lentera2', 'jangkar', 'mutiara', 'karang2', 'bintang'];
    S.potions = ['merah', 'hijau'];
    S.deck.push({ id: 'gerhana', up: true }, { id: 'pusaran', up: false },
      { id: 'jantung', up: false }, { id: 'badai', up: true },
      { id: 'benteng', up: true }, { id: 'janji', up: false },
      { id: 'racun', up: true }, { id: 'tarian', up: true });
    S.nodeId = S.map[12][0].id;
    startCombat(false, true);
    const c = S.combat;
    c.enemies[0].hp = 148; c.enemies[0].vuln = 2; c.enemies[0].poison = 4;
    c.enemies[0].turn = 0;
    c.player.hp = 63; c.player.block = 14; c.player.str = 3; c.player.thorns = 5; c.player.regen = 2;
    c.hand = [{ id: 'gerhana', up: true }, { id: 'pusaran', up: false },
      { id: 'benteng', up: true }, { id: 'janji', up: false }, { id: 'racun', up: true }];
    c.draw = S.deck.slice(0, 7).map((d) => ({ ...d }));
    c.discard = S.deck.slice(7, 12).map((d) => ({ ...d }));
    c.energy = 3; c.turn = 6;
    c.subtitle = 'FINAL FLOOR · BREAK THE MOON BEFORE IT BREAKS YOU';
    render();
    floater('fighter-0', '-32', '');
  }
}

/* ---------------- init ---------------- */
sizeBg();
drawBg();
const shot = new URLSearchParams(location.search).get('shot');
if (shot) shotPreset(Number(shot));
else render();
window.__game = S; // handy for automated play-tests
