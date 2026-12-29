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

const S = site.S, main = $('#main');
const acts = { ...site.acts, ...wrk.acts, ...adm.acts, ...imgActs, ...playActs }, forms = { ...site.forms, ...adm.forms }, changes = { ...site.changes, ...wrk.changes, ...adm.changes, ...imgChanges }, inputs = { ...site.inputs, ...adm.inputs };
S.acts = acts; S.theme = () => holiday(S.cat.settings.holiday);
const PUB = { home: site.home, services: site.services, service: site.service, book: site.book, login: site.login, orders: site.orders, order: site.order, profile: site.profile, inbox: site.inbox, chat: () => site.chat(), shop: site.shop, doc: site.docs };
const WRK = { w_today: wrk.w_today, w_plan: wrk.w_plan, w_me: wrk.w_me, job: wrk.job };
const route = () => { const [p, a, ...r] = decodeURIComponent(location.hash.slice(1)).split('-'); return [p || 'home', a, r.join('-')]; };
let seq = 0, was = '', after = null;
S.go = h => { close(); if (location.hash.slice(1) === h) return S.render(); return new Promise(r => { after = r; location.hash = h; }); };
S.render = async () => {
  const n = ++seq, [p, a, b] = route(), key = location.hash, role = session.user?.role; let v;
  try {
    if (p === 'admin') v = boss() ? await adm.admin(a, b) : (S.go('login'), '');
    else if (WRK[p]) v = role === 'worker' ? await WRK[p](a) : (S.go('login'), '');
    else v = await (PUB[p] || site.home)(a);
  } catch (e) { if (e.code === 'auth') { setSession(null); toast(errText('auth'), true); return S.go('login'); } console.error(e); v = html`<div class="in page"><div class="empty">${icon('alert')}<p>${errText(e.code)}</p><a class="b" href="#home">${L('На главную', 'Басты бетке')}</a></div></div>`; }
  if (n !== seq || !v) return; const y = scrollY, dx = $('.days')?.scrollLeft || 0, id = document.activeElement?.id;
  S.look(p === 'admin' && a === 'edit' ? draft() : S.cat.settings.theme); main.innerHTML = v.s; document.body.dataset.p = p; bubbles(S.theme(), p === 'home' && S.cat.settings.bubbles !== false); paint(main); nav();
  if (key === was) { scrollTo(0, y); if ($('.days')) $('.days').scrollLeft = dx; if (id) document.getElementById(id)?.focus({ preventScroll: true }); } else { scrollTo(0, 0); if (was) { const h = $('h1', main); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } } }
  was = key; const m = $('#msgs'); if (m) m.scrollTop = m.scrollHeight; if (p === 'w_plan' || a === 'plan' || p === 'book') $('.days .on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
};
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
let last = null, busy = false;
S.poll = async () => { if (busy) return; busy = true; try { const t = await api('tick'); const ch = JSON.stringify([t.unread, t.chat, t.news, t.leads, t.codes, t.claims, t.user?.name]) !== JSON.stringify([S.tick.unread, S.tick.chat, S.tick.news, S.tick.leads, S.tick.codes, S.tick.claims, S.tick.user?.name]); S.tick = t; if (session.token && !t.user) setSession(null); session.user = t.user; if (ch) { S.shell(); nav(); } if (t.last && last !== null && t.last.id !== last) { const x = lang === 'kk' ? t.last.kk : t.last.ru; toast(x); try { if (document.hidden && Notification.permission === 'granted') new Notification(S.cat.settings.company.name, { body: x, icon: 'icons/icon-192.png' }); } catch { /* браузер запрещает уведомления */ } } last = t.last?.id || ''; return ch; } catch { /* следующая попытка через 5 секунд */ } finally { busy = false; } };

document.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (!el || el.disabled) return; const f = acts[el.dataset.a]; if (f) { if (el.tagName === 'A') e.preventDefault(); f(el, e); } });
document.addEventListener('submit', e => { const f = e.target.closest('[data-f]'); if (!f) return; e.preventDefault(); forms[f.dataset.f]?.(Object.fromEntries(new FormData(f)), f, e.submitter || f.querySelector('button:not([type=button])')); });
document.addEventListener('change', e => { const c = e.target.dataset?.c; if (c) changes[c]?.(e.target); });
document.addEventListener('input', e => { const c = e.target.dataset?.i || e.target.closest?.('[data-if]')?.dataset.if; if (c && e.target.type !== 'file') inputs[c]?.(e.target); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'sayT' && matchMedia('(pointer:fine)').matches) { e.preventDefault(); e.target.form.requestSubmit(); } });
addEventListener('hashchange', async () => { close(); const f = after; after = null; await S.render(); f?.(); });
const LIVE = /^(orders|order|w_today|w_plan|w_me|job|chat|inbox|admin)$/;
const live = async () => { if (document.hidden || $('dialog')) return; const ch = await S.poll(), a = document.activeElement; if (ch && LIVE.test(route()[0]) && !['edit', 'help'].includes(route()[1]) && !(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.value)) S.render(); };

(async () => {
  setLang(lang); 
  try { S.cat = await api('catalog'); store.set('cat', S.cat); }
  catch (e) { // Нет связи: показываем последний каталог. Первый запуск без связи: кнопка повтора.
    S.cat = store.get('cat'); if (S.cat) toast(errText(e.code), true); else { $('#splash').innerHTML = html`<div class="retry"><p>${errText(e.code)}</p><button class="b big" onclick="location.reload()">${L('Повторить', 'Қайталау')}</button></div>`.s; return; } }
  await S.poll(); S.shell(); S.look(); await S.render(); $('#splash')?.remove(); setInterval(live, 25000);
  if ('serviceWorker' in navigator && !framed && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
