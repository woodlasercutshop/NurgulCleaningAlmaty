// Оформление сайта: цвета, шрифты, углы, рамки, тени. Значения выбирает разработчик.
export const FONTS = ['Golos Text', 'Montserrat', 'Rubik', 'Inter', 'Nunito', 'Roboto', 'Noto Sans', 'Noto Serif', 'Lora', 'Comfortaa', 'Open Sans', 'Raleway', 'Oswald', 'Geologica', 'Onest'];
const LOCAL = ['Golos Text', 'Montserrat'];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = h => rgb(h).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((n, v, i) => n + v * [.2126, .7152, .0722][i], 0);
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
export const onColor = h => contrast(h, '#ffffff') >= 4.5 || contrast(h, '#ffffff') > contrast(h, '#0b2f33') ? '#ffffff' : '#0b2f33';
export const BASE = { accent: '#e0325f', base: '#0c7f86', ink: '#0b2f33', bg: '#ffffff', hero: '#0c7f86', radius: 20, border: 1, shadow: 'soft', frame: 'line', head: 'Montserrat', font: 'Golos Text', scale: 100, dim: 60 };
const SH = { none: 'none', soft: '', strong: '0 10px 34px #0b4f5538' };
export function applyTheme(t = {}, holiday) {
  const r = document.documentElement, set = (k, v) => v === '' || v === undefined || v === null ? r.style.removeProperty(k) : r.style.setProperty(k, v);
  set('--rose', t.accent); set('--onrose', t.accent && onColor(t.accent)); set('--rose2', t.accent && `color-mix(in srgb,${t.accent} 16%,var(--bg))`);
  set('--teal', t.base); set('--onteal', t.base && onColor(t.base));
  const own = t.bg || t.ink, dark = t.mode ? t.mode === 'dark' : t.bg ? lum(t.bg) < .3 : null; r.dataset.theme = dark === null ? own ? 'light' : '' : dark ? 'dark' : 'light'; if (!r.dataset.theme) delete r.dataset.theme;
  set('--bg', t.bg); set('--ink', t.ink); set('--card', t.bg && `color-mix(in srgb,${t.bg} 94%,#fff)`); set('--soft', (t.bg || t.base) && `color-mix(in srgb,var(--teal) 11%,var(--bg))`); set('--line', (t.bg || t.base) && `color-mix(in srgb,var(--teal) 22%,var(--bg))`); set('--sub', own && `color-mix(in srgb,var(--ink) 72%,var(--bg))`);
  if (!holiday && (t.hero || t.base)) { const w = t.hero || t.base; set('--wall', w); set('--wall2', w); set('--floor', `color-mix(in srgb,${w} 78%,#000)`); set('--wink', onColor(w)); }
  set('--r', t.radius === undefined ? '' : t.radius + 'px'); set('--bw', t.border === undefined ? '' : (t.frame === 'double' && t.border ? Math.max(3, t.border) : t.border) + 'px'); set('--bs', { double: 'double', dashed: 'dashed' }[t.frame] || ''); set('--shadow', t.shadow ? SH[t.shadow] : ''); set('--dim', t.dim === undefined ? '' : t.dim / 100); set('--zoom', t.scale && t.scale !== 100 ? t.scale / 100 : '');
  const f = x => FONTS.includes(x) ? `'${x}'` : ''; set('--head', f(t.head)); set('--font', f(t.font));
  const need = [...new Set([t.head, t.font])].filter(x => FONTS.includes(x) && !LOCAL.includes(x)), href = need.length ? `https://fonts.googleapis.com/css2?${need.map(x => `family=${x.replace(/ /g, '+')}:wght@400;600;700;800`).join('&')}&display=swap` : ''; let l = document.querySelector('#gf'); if (!href) l?.remove(); else { if (!l) { l = document.createElement('link'); l.id = 'gf'; l.rel = 'stylesheet'; document.head.append(l); } if (l.href !== href) l.href = href; }
}
