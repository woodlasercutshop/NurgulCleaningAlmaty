// Знак компании, праздники и мыльные пузыри. Фотографии лежат в папке icons.
import { raw } from './util.js';
const at = (x, y, b, s = 1, r = 0) => `<g transform="translate(${x} ${y})rotate(${r})scale(${s})">${b}</g>`;
const poly = (r, q, n, c) => `<path fill="${c}" d="M${Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI * (i / n - .5), z = i % 2 ? r * q : r; return `${(z * Math.cos(a)).toFixed(1)} ${(z * Math.sin(a)).toFixed(1)}`; }).join('L')}z"/>`;
export const spark = (r, c = '#fff') => `<path fill="${c}" d="M0 ${-r}Q${r * .14} ${-r * .14} ${r} 0Q${r * .14} ${r * .14} 0 ${r}Q${-r * .14} ${r * .14} ${-r} 0Q${-r * .14} ${-r * .14} 0 ${-r}z"/>`;
const star = (r, c) => poly(r, .42, 5, c), sun = (r, c) => `<circle r="${r * .55}" fill="${c}"/>${poly(r, .72, 16, c)}`;
const flake = (c, w = 2.6) => `<g fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round">${[0, 60, 120, 180, 240, 300].map(a => `<path d="M0 0V-16M-5-13 0-8 5-13" transform="rotate(${a})"/>`).join('')}</g>`;
const tulip = (c, g = '#2c8a5a') => `<path d="M0 34V0" stroke="${g}" stroke-width="3.4" stroke-linecap="round"/><path d="M0 34C-12 28-14 14-12 6-4 12 0 20 0 34 2 22 6 14 13 10 14 20 10 30 0 34z" fill="${g}"/><path d="M-11-6C-13-20-6-17-5-23-2-18 0-19 0-25 0-19 2-18 5-23 6-17 13-20 11-6 9 6-9 6-11-6z" fill="${c}"/><path d="M0-25C0-19 2-18 5-23 6-17 13-20 11-6 9.500 2 4 3.500 0 3.500z" fill="#0001"/>`;
const carn = (c, g = '#2c7a4c') => `<path d="M0 36V2" stroke="${g}" stroke-width="3" stroke-linecap="round"/><path d="M-5-1h10l-2 9h-6z" fill="${g}"/><path d="M-13-10l3-7 5 2 2-7 3 4 3-4 2 7 5-2 3 7-8 9H-5z" fill="${c}"/>`;
const mimosa = `<path d="M0 34C-2 16 2 4 8-14M1 12C-6 4-10-2-13-10" stroke="#5a9a55" stroke-width="2.600" fill="none" stroke-linecap="round"/>${[[8, -16], [2, -10], [11, -7], [3, -20], [-13, -12], [-7, -6], [-15, -4], [5, 0], [14, -14]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#ffd34d"/>`).join('')}`;
const horn = (c, w = 3) => { const d = 'M0 0V-7C0-14-4-19-10-19-17-19-18-11-13-9-9-8-8-12-10-14M0-7C0-14 4-19 10-19 17-19 18-11 13-9 9-8 8-12 10-14'; return `<g fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/><path d="${d}" transform="rotate(180)"/></g>`; };

// Знак: цветок со светом внутри. «Нур» — свет, «гүл» — цветок.
export const flower = (r = 40, c = '#ff4f7b', c2 = '#ff86a4') => `${Array.from({ length: 8 }, (_, i) => `<ellipse cx="0" cy="${-r * .58}" rx="${r * .24}" ry="${r * .42}" fill="${i % 2 ? c2 : c}" transform="rotate(${i * 45})"/>`).join('')}<circle r="${r * .3}" fill="#ffd45e"/>${spark(r * .24)}`;
export const logo = (s = 40) => raw(`<svg class="logo" width="${s}" height="${s}" viewBox="-42 -42 84 84" aria-hidden="true">${flower()}</svg>`);

export const HOLIDAYS = {
  newyear: { from: '12-18', to: '01-10', wall: '#0d4a63', wall2: '#0a3b52', floor: '#0a3246', sky: ['#17335e', '#3f6b9c'], ink: '#fff', ru: 'Новый год', kk: 'Жаңа жыл', h: ['Встретьте Новый год в чистом доме', 'Жаңа жылды таза үйде қарсы алыңыз'], p: ['Мы уберём дом до гостей и после праздника.', 'Біз үйді қонақтарға дейін және мерекеден кейін тазалаймыз.'] },
  women: { from: '03-01', to: '03-09', wall: '#ffc9d6', wall2: '#ffb4c7', floor: '#e58ba4', sky: ['#9fdcf0', '#f3fbff'], ink: '#4a1024', ru: '8 Марта', kk: '8 Наурыз', h: ['Подарите маме день без уборки', 'Анаңызға тазалықсыз күн сыйлаңыз'], p: ['Мы вымоем дом. Она отдохнёт.', 'Біз үйді жуамыз. Ол демалады.'] },
  nauryz: { from: '03-10', to: '03-25', wall: '#bfe6cf', wall2: '#a5d9bb', floor: '#5fae84', sky: ['#7fd0ec', '#e9f9ff'], ink: '#0d3b2a', ru: 'Наурыз', kk: 'Наурыз', h: ['Наурыз приходит в чистый дом', 'Наурыз таза үйге келеді'], p: ['Мы уберём дом к празднику обновления.', 'Біз үйді жаңару мерекесіне дайындаймыз.'] },
  may7: { from: '05-05', to: '05-07', wall: '#2f7d8c', wall2: '#286c7a', floor: '#215662', sky: ['#7fd0ec', '#e9f9ff'], ink: '#fff', ru: 'День защитника Отечества', kk: 'Отан қорғаушылар күні', h: ['Чистый дом ко Дню защитника', 'Отан қорғаушылар күніне таза үй'], p: ['Мы наведём порядок. Вы проведёте день с семьёй.', 'Біз тәртіп орнатамыз. Сіз күнді отбасыңызбен өткізесіз.'] },
  may9: { from: '05-08', to: '05-10', wall: '#8f2b3c', wall2: '#7c2333', floor: '#611a28', sky: ['#7fd0ec', '#fff1dc'], ink: '#fff', ru: 'День Победы', kk: 'Жеңіс күні', h: ['Подготовим дом ко Дню Победы', 'Үйді Жеңіс күніне дайындаймыз'], p: ['Мы вымоем окна и уберём дом для всей семьи.', 'Біз терезені жуып, үйді бүкіл отбасыға дайындаймыз.'] },
  republic: { from: '10-20', to: '10-26', wall: '#0f9fb8', wall2: '#0b8ea6', floor: '#0a7489', sky: ['#5cc8e6', '#e9f9ff'], ink: '#fff', ru: 'День Республики', kk: 'Республика күні', h: ['Чистый дом к Дню Республики', 'Республика күніне таза үй'], p: ['Мы уберём дом. Вы отпразднуете с близкими.', 'Біз үйді тазалаймыз. Сіз жақындарыңызбен тойлайсыз.'] },
  independence: { from: '12-10', to: '12-17', wall: '#12678f', wall2: '#0f577a', floor: '#0c4663', sky: ['#6db9e0', '#eef8ff'], ink: '#fff', ru: 'День Независимости', kk: 'Тәуелсіздік күні', h: ['Чистый дом к Дню Независимости', 'Тәуелсіздік күніне таза үй'], p: ['Мы наведём порядок к празднику.', 'Біз мерекеге тәртіп орнатамыз.'] },
};
const BASE = { wall: '#0c7f86', wall2: '#0a7178', floor: '#085a61', sky: ['#8fdcf2', '#f1fcff'], ink: '#fff' };
export const theme = h => HOLIDAYS[h] || BASE;
export function holiday(set) {
  if (set && set !== 'auto') return HOLIDAYS[set] ? set : '';
  const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Almaty', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).slice(5);
  return Object.keys(HOLIDAYS).find(k => { const { from, to } = HOLIDAYS[k]; return from <= to ? d >= from && d <= to : d >= from || d <= to; }) || '';
}

const bubble = (x, y, r) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="#fff" fill-opacity=".22" stroke="#fff" stroke-opacity=".75" stroke-width="${Math.max(1.2, r * .07)}"/><path d="M${-r * .6} ${-r * .2}A${r * .64} ${r * .64} 0 0 1 ${-r * .1} ${-r * .63}" fill="none" stroke="#fff" stroke-width="${Math.max(1.5, r * .13)}" stroke-linecap="round"/></g>`;

// Фотографии. Источник и авторы: README.md. Разработчик меняет их в кабинете.
export const HERO = { '': 'icons/ph-hero.webp', newyear: 'icons/ph-newyear.webp', women: 'icons/ph-women.webp', nauryz: 'icons/ph-nauryz.webp', may7: 'icons/ph-may7.webp', may9: 'icons/ph-may7.webp', republic: 'icons/ph-republic.webp', independence: 'icons/ph-independence.webp' };
export const PHOTO = { result: 'icons/ph-kitchen.webp', business: 'icons/ph-window.webp', shop: 'icons/ph-spray.webp', service: 'icons/ph-regular.webp' };

// Мыльные пузыри поднимаются по экрану. Внутри пузыря — знак праздника.
const MARK = { newyear: [flake('#fff', 3), star(13, '#ffd45e')], women: [tulip('#ff4f7b'), mimosa], nauryz: [tulip('#ff4f7b'), horn('#2fa36b', 3)], may7: [star(14, '#ffd45e'), tulip('#ff4f7b')], may9: [carn('#e23b46'), star(14, '#ffd45e')], republic: [sun(16, '#ffd45e'), horn('#fff', 3)], independence: [sun(16, '#ffd45e'), flake('#fff', 3)] };
export const badge = h => raw(`<svg class="mark" viewBox="-22 -28 44 64" aria-hidden="true">${MARK[h]?.[0] || ''}</svg>`);
let timer, now = null;
export function bubbles(h, on) {
  const key = on && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'x' + h : ''; if (key === now) return; now = key; clearInterval(timer); document.querySelector('#bubbles')?.remove(); if (!key) return;
  const el = document.createElement('div'); el.id = 'bubbles'; el.setAttribute('aria-hidden', 'true'); document.body.append(el);
  const add = () => { if (document.hidden || el.childElementCount > 8) return; const e = document.createElement('i'), s = 26 + Math.random() * 30, m = MARK[h]; e.style.cssText = `left:${Math.random() * 96}%;width:${s}px;height:${s}px;animation-duration:${11 + Math.random() * 8}s`; e.innerHTML = `<svg viewBox="-50 -50 100 100">${bubble(0, 0, 46).replace('fill-opacity=".22"', 'fill-opacity=".14"')}${m ? at(0, 2, m[Math.random() * m.length | 0], 1.3) : ''}</svg>`; e.onanimationend = () => e.remove(); el.append(e); };
  add(); timer = setInterval(add, 1800);
}
