// Общие функции: язык, шаблоны, формат, хранилище.
const mem = {};
export const store = {
  get(k, d = null) { try { const v = localStorage.getItem('nurgul_' + k); return v === null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch { return k in mem ? mem[k] : d; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem('nurgul_' + k, JSON.stringify(v)); } catch { /* работа без памяти браузера */ } },
  del(k) { delete mem[k]; try { localStorage.removeItem('nurgul_' + k); } catch { /* пусто */ } },
};

export let lang = store.get('lang', 'ru');
export const setLang = l => { lang = l; store.set('lang', l); document.documentElement.lang = l; };
const fill = (s, v) => v ? s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '') : s;
// Разработчик меняет надписи в кабинете. Ключ — исходный русский текст.
let over = {};
export const setTexts = o => { over = { ru: o?.ru || {}, kk: o?.kk || {} }; };
export const L = (ru, kk, v) => fill(over[lang]?.[ru] || (lang === 'kk' ? kk : ru), v);
export const T = o => !o ? '' : typeof o === 'string' ? o : (o[lang] || o.ru || '');

const E = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => E[c]);
export const raw = s => ({ s: String(s ?? '') });
const one = v => v === null || v === undefined || v === false || v === true ? '' : Array.isArray(v) ? v.map(one).join('') : typeof v === 'object' && 's' in v ? v.s : esc(v);
export const html = (a, ...v) => ({ s: a.reduce((r, x, i) => r + x + (i < v.length ? one(v[i]) : ''), '') });

export const $ = (q, e = document) => e.querySelector(q);
export const $$ = (q, e = document) => [...e.querySelectorAll(q)];
export const digits = s => String(s ?? '').replace(/\D/g, '');
export const normPhone = s => { let d = digits(s); if (d.length === 10) d = '7' + d; if (d.length === 11 && d[0] === '8') d = '7' + d.slice(1); return /^7\d{10}$/.test(d) ? d : ''; };
export const phoneView = p => { const d = digits(p); return d.length === 11 ? `+${d[0]} ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9)}` : p || ''; };
export const wa = (p, t) => `https://wa.me/${digits(p)}?text=${encodeURIComponent(t || '')}`;
export const money = n => Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0₸';
export const num = n => Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');

const p2 = n => String(n).padStart(2, '0');
// Казахстан живёт по одному времени: UTC+5. Приложение и сервер считают одинаково.
const OFF = 5 * 36e5;
export const ymd = (d = new Date()) => new Date(+d + OFF).toISOString().slice(0, 10);
export const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
export const at = (day, h = 0) => { const [y, m, d] = day.split('-').map(Number); return Date.UTC(y, m - 1, d) + h * 36e5 - OFF; };
export const hhmm = h => `${p2(Math.floor(h))}:${p2(Math.round(h % 1 * 60))}`;
const MON = { ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'], kk: ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'] };
const DOW = { ru: ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'], kk: ['жс', 'дс', 'сс', 'ср', 'бс', 'жм', 'сб'] };
export const dow = s => DOW[lang][new Date(s + 'T00:00:00Z').getUTCDay()];
export const day = (s, w) => { const [, m, d] = s.split('-').map(Number); const today = ymd(); const t = s === today ? L('сегодня', 'бүгін') : s === addDays(today, 1) ? L('завтра', 'ертең') : s === addDays(today, -1) ? L('вчера', 'кеше') : ''; return `${d} ${MON[lang][m - 1]}` + (w ? `, ${t || dow(s)}` : ''); };
export const stamp = t => `${day(ymd(t))}, ${clock(t)}`;
export const clock = t => new Date(+t + OFF).toISOString().slice(11, 16);
export const hoursText = h => L('{h} ч', '{h} сағ', { h: String(h).replace('.', ',') });
export const plural = (n, a, b, c) => { const x = n % 10, y = n % 100; return x === 1 && y !== 11 ? a : x > 1 && x < 5 && (y < 12 || y > 14) ? b : c; };
export const framed = (() => { try { return self !== top; } catch { return true; } })();
