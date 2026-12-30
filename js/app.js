// Запуск, меню и переходы между экранами.
import { L, T, html, raw, $, $$, lang, setLang, setTexts, framed, store } from './util.js';
import { api, session, setSession, boss } from './api.js';
import { icon, toast, close, paint, errText, imgActs, imgChanges } from './ui.js';
import { playActs } from './video.js';
import { logo, theme as colors, holiday, bubbles, HOLIDAYS } from './art.js';
import * as site from './site.js';
import * as wrk from './worker.js';
import * as adm from './admin.js';
import { draft } from './edit.js';
import { applyTheme } from './theme.js';
import * as bell from './push.js';

const S = site.S, main = $('#main');
const acts = { ...site.acts, ...wrk.acts, ...adm.acts, ...imgActs, ...playActs, ...bell.acts }, forms = { ...site.forms, ...adm.forms }, changes = { ...site.changes, ...wrk.changes, ...adm.changes, ...imgChanges, ...bell.changes }, inputs = { ...site.inputs, ...adm.inputs };
S.acts = acts; S.bell = bell.card; S.bellOff = () => bell.off().catch(() => {}); S.bellSync = () => bell.sync().catch(() => {}); bell.init(S); S.theme = () => holiday(S.cat.settings.holiday);
const PUB = { home: site.home, services: site.services, service: site.service, book: site.book, login: site.login, orders: site.orders, order: site.order, profile: site.profile, inbox: site.inbox, chat: () => site.chat(), shop: site.shop, doc: site.docs };
const WRK = { w_today: wrk.w_today, w_plan: wrk.w_plan, w_me: wrk.w_me, job: wrk.job };
const route = () => { const [p, a, ...r] = decodeURIComponent(location.hash.slice(1)).split('-'); return [p || 'home', a, r.join('-')]; };
let seq = 0, was = '', after = null, seen = '', dirty = false, late = false;
const TOP = { home: 1, orders: 1, order: 1, profile: 1, w_today: 1, admin: 1 };
S.go = h => { close(); if (location.hash.slice(1) === h) return S.render(); return new Promise(r => { after = r; location.hash = h; }); };
// soft: новые данные пришли сами. Введённый текст, открытые окна и место на экране остаются.
S.render = async soft => {
  soft = soft === true; const n = ++seq, [p, a, b] = route(), key = location.hash, role = session.user?.role; let v;
  try {
    if (p === 'admin') v = boss() ? await adm.admin(a, b) : (S.go('login'), '');
    else if (WRK[p]) v = role === 'worker' ? await WRK[p](a) : (S.go('login'), '');
    else v = await (PUB[p] || site.home)(a);
  } catch (e) { if (e.code === 'auth') { setSession(null); toast(errText('auth'), true); return S.go('login'); } console.error(e); v = html`<div class="in page"><div class="empty">${icon('alert')}<p>${errText(e.code)}</p><a class="b" href="#home">${L('На главную', 'Басты бетке')}</a></div></div>`; }
  if (n !== seq || !v) return;
  if (soft) { if (key !== was || (v.s === seen && !late)) return; const m = $('#msgs'), t = document.createElement('template'); t.innerHTML = v.s; const f = t.content.querySelector('#msgs'); if (m && f) { const end = low(m); m.replaceChildren(...f.childNodes); paint(m); if (end) m.scrollTop = m.scrollHeight; seen = v.s; late = false; return nav(); } if (dirty || $('dialog')) { late = true; return nav(); } }
  seen = v.s; dirty = late = false; const y = scrollY, dx = $('.days')?.scrollLeft || 0, id = document.activeElement?.id;
  S.look(p === 'admin' && a === 'edit' ? draft() : S.cat.settings.theme); main.innerHTML = v.s; document.body.dataset.p = p; if (TOP[p] && (p !== 'admin' || !a || a === 'home')) { const b = bell.top(), h = p === 'home' ? main.firstElementChild : $('h1', main)?.closest('.hd') || $('h1', main); if (b && h) h.insertAdjacentHTML('afterend', p === 'home' ? `<div class="in">${b.s}</div>` : b.s); } bubbles(S.theme(), p === 'home' && S.cat.settings.bubbles !== false); paint(main); nav();
  if (key === was) { scrollTo(0, y); if ($('.days')) $('.days').scrollLeft = dx; if (id) document.getElementById(id)?.focus({ preventScroll: true }); } else { scrollTo(0, 0); if (was) { const h = $('h1', main); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } } }
  was = key; const m = $('#msgs'); if (m) m.scrollTop = m.scrollHeight; if (p === 'w_plan' || a === 'plan' || p === 'book') $('.days .on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
};
const low = m => m.scrollHeight - m.scrollTop - m.clientHeight < 120;
// Кнопка чата видна клиентам и гостям.
const fab = p => { let f = $('#fab'); const on = !boss() && session.user?.role !== 'worker' && ['home', 'services', 'service', 'shop', 'orders', 'order', 'doc'].includes(p) && (session.user || S.cat.settings.bot?.on); if (!on) return f?.remove(); if (!f) { f = document.createElement('a'); f.id = 'fab'; f.href = '#chat'; document.body.append(f); } f.setAttribute('aria-label', L('Спросить', 'Сұрау')); f.innerHTML = html`${icon('chat')}<span>${L('Спросить', 'Сұрау')}</span>${bd(S.tick.chat)}`.s; };
const bd = n => n ? html`<b class="bd">${n}</b>` : '';
function nav() {
  const [p, a] = route(); fab(p); const r = session.user?.role, t = S.tick;
  const l = boss() ? [['admin-home', 'chart', L('Сводка', 'Шолу')], ['admin-orders', 'list', L('Заказы', 'Тапсырыстар'), t.news], ['admin-plan', 'cal', L('График', 'Кесте')], ['admin-chats', 'chat', L('Чаты', 'Чаттар'), t.chat], ['more', 'more', L('Ещё', 'Тағы'), (t.leads || 0) + (t.codes || 0) + (t.claims || 0)]]
    : r === 'worker' ? [['w_today', 'broom', L('Сегодня', 'Бүгін')], ['w_plan', 'cal', L('График', 'Кесте')], ['chat', 'chat', L('Чат', 'Чат'), t.chat], ['inbox', 'bell', L('Новости', 'Жаңалық'), t.unread], ['w_me', 'user', L('Кабинет', 'Кабинет')]]
      : [['home', 'home', L('Главная', 'Басты')], ['services', 'list', L('Услуги', 'Қызмет')], ['book', 'broom', L('Заказать', 'Тапсырыс')], ['orders', 'cal', L('Уборки', 'Тазалық')], ['profile', 'user', r ? L('Кабинет', 'Кабинет') : L('Войти', 'Кіру'), (t.unread || 0) + (t.chat || 0)]];
  const cur = p === 'admin' ? 'admin-' + ({ order: 'orders', chat: 'chats', worker: 'team' }[a] || a || 'home') : { service: 'services', order: 'orders', job: 'w_today', login: 'profile' }[p] || p;
  $('#nav').innerHTML = l.map(([h, i, n, c]) => h === 'more' ? html`<button data-a="more">${icon(i)}<span>${n}</span>${bd(c)}</button>`.s : html`<a href="#${h}" class="${h === cur ? 'on' : ''} ${h === 'book' ? 'main' : ''}">${icon(i)}<span>${n}</span>${bd(c)}</a>`.s).join('');
}
acts.more = () => { import('./ui.js').then(u => u.modal(L('Меню', 'Мәзір'), html`<nav class="menu">${(m => [...m.filter(x => !adm.LOW.includes(x[0])), ['inbox', 'bell', L('Уведомления', 'Хабарландырулар'), S.tick.unread], ...m.filter(x => adm.LOW.includes(x[0]))])(adm.MENU().filter(m => !['home', 'orders', 'plan', 'chats'].includes(m[0]))).map(([k, i, t, n]) => html`<a href="#${k === 'inbox' ? k : 'admin-' + k}">${icon(i)}${t}${bd(n)}${icon('next')}</a>`)}</nav>`)); };
S.look = (t = draft()) => { const h = S.theme(), c = colors(h), r = document.documentElement.style; r.setProperty('--wall', c.wall); r.setProperty('--wall2', c.wall2 || c.wall); r.setProperty('--floor', c.floor); r.setProperty('--wink', c.ink); applyTheme(t, h); document.querySelector('meta[name=theme-color]').content = !h && (t.hero || t.base) || c.wall; };
S.shell = () => {
  setTexts(S.cat.settings.texts); document.title = S.cat.settings.company.name;
  const u = session.user, t = S.tick; $('#top').innerHTML = html`<div class="in"><a class="brand" href="#home">${logo(40)}<b>${S.cat.settings.company.name}</b></a><nav>${boss() ? html`<a href="#admin">${L('Кабинет', 'Кабинет')}</a>` : u?.role === 'worker' ? html`<a href="#w_today">${L('Сегодня', 'Бүгін')}</a><a href="#w_plan">${L('График', 'Кесте')}</a><a href="#w_me">${L('Кабинет', 'Кабинет')}</a>` : html`<a href="#services">${L('Услуги и цены', 'Қызмет пен баға')}</a>${site.goods().length ? html`<a href="#shop">${L('Магазин', 'Дүкен')}</a>` : ''}<a href="#orders">${L('Мои уборки', 'Тазалықтарым')}</a><a href="#profile">${u ? u.name : L('Войти', 'Кіру')}</a><a class="b" href="#book">${L('Заказать уборку', 'Тапсырыс беру')}</a>`}</nav>${u ? html`<a class="ib" href="#inbox" aria-label="${L('Уведомления', 'Хабарландырулар')}">${icon('bell')}${bd(t.unread)}</a>` : ''}<button class="lang" data-a="lang" aria-label="${L('Перейти на казахский', 'Орысшаға ауысу')}">${lang === 'ru' ? 'ҚАЗ' : 'РУС'}</button></div>`.s;
};
const CNT = ['unread', 'chat', 'news', 'leads', 'codes', 'claims'], told = new Set(); let busy = null, since = 0;
S.poll = () => busy ||= (async () => { try { const t = await api('tick', { since }), ch = CNT.some(k => t[k] !== S.tick[k]) || t.user?.name !== S.tick.user?.name; S.tick = t; if (session.token && !t.user) { setSession(null); bell.off(); } session.user = t.user; if (ch) { S.shell(); nav(); }
  const l = since ? (t.fresh || []).filter(n => !told.has(n.id)) : []; for (const n of l) told.add(n.id); since = (t.now || Date.now()) - (since ? 4000 : 0); if (l.length) { const n = l.at(-1), x = lang === 'kk' ? n.kk : n.ru; toast(l.length > 1 ? `${x} (+${l.length - 1})` : x); bell.say(l.map(n => n.v || 'news')); try { if (document.hidden && !bell.native && bell.state() !== 'on' && Notification.permission === 'granted') new Notification(S.cat.settings.company.name, { body: x, icon: 'icons/icon-192.png' }); } catch { /* браузер запрещает уведомления */ } }
  return ch; } catch { return false; /* следующая попытка позже */ } finally { busy = null; } })();

document.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (!el || el.disabled) return; const f = acts[el.dataset.a]; if (f) { if (el.tagName === 'A') e.preventDefault(); f(el, e); } });
document.addEventListener('submit', e => { const f = e.target.closest('[data-f]'); if (!f) return; e.preventDefault(); forms[f.dataset.f]?.(Object.fromEntries(new FormData(f)), f, e.submitter || f.querySelector('button:not([type=button])')); });
document.addEventListener('change', e => { const c = e.target.dataset?.c; if (c) changes[c]?.(e.target); });
document.addEventListener('input', e => { const c = e.target.dataset?.i || e.target.closest?.('[data-if]')?.dataset.if; if (c && e.target.type !== 'file') inputs[c]?.(e.target); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'sayT' && matchMedia('(pointer:fine)').matches) { e.preventDefault(); e.target.form.requestSubmit(); } });
addEventListener('hashchange', async () => { close(); const f = after; after = null; await S.render(); f?.(); });
const LIVE = /^(orders|order|w_today|w_plan|w_me|job|chat|inbox|admin)$/, FIX = ['edit', 'help', 'settings', 'prices', 'look', 'bot', 'points'];
// Человек пишет или выбирает файл: экран не перерисовывается, пока он не закончит.
main.addEventListener('input', () => { dirty = true; }); main.addEventListener('click', e => { if (e.target.closest('input[type=file], label:has(input[type=file])')) dirty = true; }); main.addEventListener('cancel', e => { if (e.target.type === 'file') dirty = false; }, true);
const live = async force => { const ch = await S.poll(), [p, a] = route(); if ((ch || force || late) && LIVE.test(p) && !(p === 'admin' && FIX.includes(a))) { if (document.hidden) late = true; else await S.render(true); } };
S.beat = () => live(true);
document.addEventListener('visibilitychange', () => { if (!document.hidden) live(late); }); addEventListener('online', () => live(true));
// Прямая связь: сервер отвечает сразу, когда у человека что-то изменилось.
const nap = ms => new Promise(r => setTimeout(r, ms));
async function link() {
  for (let v = null, t = null; ;) {
    if (!session.token || !navigator.onLine) { v = null; await nap(1500); continue; } if (t !== session.token) { t = session.token; v = null; bell.sync().catch(() => {}); }
    try { const r = await api('wait', { v, sec: 45 }); if (t !== session.token) continue; const go = v !== null && r.v !== v; v = r.v; if (go) await live(true); } catch (e) { if (e.code === 'auth') await S.poll(); await nap(e.code === 'net' ? 4000 : 20000); }
  }
}
navigator.serviceWorker?.addEventListener('message', e => { const g = e.data?.go; if (typeof g === 'string' && /^[\w-]{0,60}$/.test(g)) S.go(g || 'inbox'); });
globalThis.NurgulGo = g => { if (/^[\w-]{0,60}$/.test(g)) S.go(g || 'inbox'); }; globalThis.NurgulBack = () => { if ($('dialog')) { close(); return true; } return false; }; globalThis.NurgulState = () => { bell.sync().catch(() => {}).then(bell.redraw); };

(async () => {
  setLang(lang); 
  try { S.cat = await api('catalog'); store.set('cat', S.cat); }
  catch (e) { // Нет связи: показываем последний каталог. Первый запуск без связи: кнопка повтора.
    S.cat = store.get('cat'); if (S.cat) toast(errText(e.code), true); else { $('#splash').innerHTML = html`<div class="retry"><p>${errText(e.code)}</p><button class="b big" onclick="location.reload()">${L('Повторить', 'Қайталау')}</button></div>`.s; return; } }
  await S.poll(); S.shell(); S.look(); await S.render(); $('#splash')?.remove(); setInterval(live, 25000); link(); const g = bell.first(); if (g && session.user) S.go(g);
  if ('serviceWorker' in navigator && !framed && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
