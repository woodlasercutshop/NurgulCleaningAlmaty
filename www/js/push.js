// Уведомления и голос на этом устройстве. Приложение Android работает через NurgulNative, браузер — через Web Push.
import { L, html, raw, lang, store, framed } from './util.js';
import { api, session } from './api.js';
import { icon, toast, run } from './ui.js';

const N = globalThis.NurgulNative || null, UA = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), droid = !N && /Android/.test(UA);
const alone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const APK = 'https://woodlasercutshop.github.io/NurgulCleaningAlmaty/NurgulCleaningAlmaty.apk', NEW = 1;
const can = () => !framed && 'serviceWorker' in navigator && 'PushManager' in globalThis && 'Notification' in globalThis;
const nat = () => { try { return JSON.parse(N.status()); } catch { return {}; } };
let pub, sub = null, S;
export const init = s => { S = s; };
export const native = !!N;

// ---------- Голос в открытом приложении ----------
export const voice = () => store.get('voice', true);
const box = 'Audio' in globalThis ? new Audio() : null; let line = [], open = false;
const next = () => { const k = line.shift(); if (!k || !box) { open = false; return; } open = true; box.src = `voice/${k}.mp4`; box.play().catch(() => { line = []; open = false; }); };
if (box) { box.preload = 'auto'; box.addEventListener('ended', next); box.addEventListener('error', () => { if (open) next(); }); }
// Телефон разрешает звук после первого нажатия.
addEventListener('pointerup', () => { if (!box || N || open || !session.token || !voice()) return; box.muted = true; box.src = `voice/${lang}_news.mp4`; box.play().then(() => { if (!open) box.pause(); box.muted = false; }).catch(() => { box.muted = false; }); }, { once: true });
export const say = l => { if (!voice() || !l.length || (N && nat().notif)) return; for (const v of l.slice(0, 3)) if (line.length < 4) line.push(`${lang === 'kk' ? 'kk' : 'ru'}_${v}`); if (box) box.muted = false; if (!open) next(); };

// ---------- Связь устройства с сервером ----------
const key = () => `${session.token?.slice(-16)}.${lang}`;
const un = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
// Сигнал Google будит приложение, если телефон остановил его. Нужен выход сервера в интернет.
const wake = async again => { if (pub && !again) return; pub ||= (await api('push_key').catch(() => ({}))).pub || null; if (pub) N.wake(pub); };
// Вызывается при запуске, после входа и после смены языка. Сервер узнаёт устройство и язык.
export async function sync(force) {
  if (!session.token || !session.user) return;
  if (N) { const s = nat(); if (!force && s.link && store.get('bell') === key()) return wake(); const r = await api('push_save', { kind: 'app', lang }); N.link(r.bell, String(r.last), new URL(globalThis.NK.api, location.href).href, lang); N.voice(voice()); store.set('bell', key()); return wake(true); }
  if (!can()) return; if (pub === undefined) pub = (await api('push_key').catch(() => ({}))).pub || null; if (!pub || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker.ready, k = un(pub); sub = await reg.pushManager.getSubscription();
  if (sub && String(new Uint8Array(sub.options.applicationServerKey || [])) !== String(k)) { await sub.unsubscribe(); sub = null; }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k }); const id = key() + sub.endpoint.slice(-24);
  if (force || store.get('bell') !== id) { await api('push_save', { kind: 'web', lang, sub: sub.toJSON() }); store.set('bell', id); }
}
export const off = async () => { store.del('bell'); if (N) N.clear(); else if (sub) { await sub.unsubscribe().catch(() => {}); sub = null; } };
// on: включены. ask: нужна кнопка. deny: телефон запретил. ios: сначала экран «Домой». none: браузер не умеет.
export function state() {
  if (N) { const s = nat(); return !s.notif ? 'ask' : !s.battery ? 'power' : 'on'; }
  if (!can()) return ios && !alone() ? 'ios' : 'none'; if (Notification.permission === 'denied') return 'deny'; return sub ? 'on' : pub === null ? 'late' : 'ask';
}

// ---------- Блок на экране ----------
const li = (...l) => html`<ol class="nums">${l.map(x => html`<li>${x}</li>`)}</ol>`;
const apk = () => html`<a class="b" href="${APK}" data-a="pushApk">${icon('phone')}${L('Скачать приложение для Android', 'Android қосымшасын жүктеу')}</a>`;
const body = s => ({
  ask: () => html`<p>${L('Уведомление придёт и при закрытом приложении.', 'Қосымша жабық болса да, хабарландыру келеді.')}</p>${droid ? html`<p>${L('Приложение для Android говорит голосом и при закрытом экране.', 'Android қосымшасы экран жабық болса да дауыспен айтады.')}</p><div class="btns">${apk()}<button class="b ghost" data-a="pushOn">${icon('bell')}${L('Включить в этом браузере', 'Осы браузерде қосу')}</button></div>` : html`<button class="b big" data-a="pushOn">${icon('bell')}${L('Включить уведомления', 'Хабарландыруды қосу')}</button>`}`,
  power: () => html`<p>${L('Уведомления включены. Телефон может остановить приложение. Разрешите работу в фоне.', 'Хабарландырулар қосулы. Телефон қосымшаны тоқтатуы мүмкін. Фондық жұмысқа рұқсат беріңіз.')}</p><button class="b big" data-a="pushPower">${icon('shield')}${L('Разрешить работу в фоне', 'Фондық жұмысқа рұқсат беру')}</button>`,
  ios: () => html`<p>${L('На iPhone уведомления работают только в приложении на экране «Домой».', 'iPhone-да хабарландыру тек «Үй» экранындағы қосымшада жұмыс істейді.')}</p>${li(L('Откройте сайт в Safari.', 'Сайтты Safari-де ашыңыз.'), L('Нажмите «Поделиться».', '«Бөлісу» түймесін басыңыз.'), L('Нажмите «На экран „Домой“».', '«Үй экранына» дегенді басыңыз.'), L('Откройте приложение с экрана «Домой» и войдите.', 'Қосымшаны «Үй» экранынан ашып, кіріңіз.'), L('Нажмите «Включить уведомления».', '«Хабарландыруды қосу» түймесін басыңыз.'))}`,
  deny: () => droid ? body('late') : html`<p>${N ? L('Телефон запретил уведомления. Разрешите их в настройках телефона.', 'Телефон хабарландыруға тыйым салды. Телефон баптауларында рұқсат беріңіз.') : L('Браузер запретил уведомления. Разрешите их в настройках этого сайта.', 'Браузер хабарландыруға тыйым салды. Осы сайттың баптауларында рұқсат беріңіз.')}</p>`,
  late: () => droid ? html`<p>${L('Приложение для Android говорит голосом и при закрытом экране.', 'Android қосымшасы экран жабық болса да дауыспен айтады.')}</p>${apk()}` : html`<p>${L('Уведомления приходят, пока приложение открыто.', 'Хабарландырулар қосымша ашық кезде келеді.')}</p>`,
  none: () => html`<p>${L('Этот браузер не показывает уведомления. Пока приложение открыто, новости приходят сразу.', 'Бұл браузер хабарландыру көрсетпейді. Қосымша ашық кезде жаңалық бірден келеді.')}</p>${droid ? apk() : ''}`,
  on: () => html`<p class="ok">${icon('check')} ${L('Уведомления включены на этом устройстве.', 'Бұл құрылғыда хабарландырулар қосулы.')}</p>${ios ? html`<p class="sub">${L('На iPhone голос звучит, пока приложение открыто. При закрытом приложении приходит обычное уведомление.', 'iPhone-да дауыс қосымша ашық кезде шығады. Қосымша жабық болса, кәдімгі хабарландыру келеді.')}</p>` : ''}${droid ? html`<p class="sub">${L('Голос при закрытом приложении есть только в приложении для Android.', 'Қосымша жабық кездегі дауыс тек Android қосымшасында бар.')}</p>${apk()}` : ''}`,
}[s]());
// Полный блок: в уведомлениях, настройках и кабинете.
export const card = () => { if (!session.user) return ''; const s = state(), n = N ? nat() : {}; return html`<section class="panel" id="bellbox"><h2>${L('Уведомления и голос', 'Хабарландыру және дауыс')}</h2>${body(s)}<label class="sw"><input type="checkbox" data-c="pushVoice" ${raw(voice() ? 'checked' : '')}><span>${L('Голос', 'Дауыс')}<small>${L('Каждое уведомление звучит своей фразой', 'Әр хабарландырудың өз сөйлемі бар')}</small></span></label><div class="btns"><button class="b ghost" data-a="pushTest">${icon('bell')}${L('Проверить', 'Тексеру')}</button>${N ? html`<button class="b ghost" data-a="pushSet">${icon('gear')}${L('Настройки телефона', 'Телефон баптаулары')}</button>` : ''}</div>${N && n.vendor ? html`<p class="sub">${L('Телефоны Xiaomi, Redmi, Huawei, Honor, Oppo, Vivo и Realme останавливают приложения. Откройте настройки телефона. Включите автозапуск. Выберите «Без ограничений» для батареи.', 'Xiaomi, Redmi, Huawei, Honor, Oppo, Vivo және Realme телефондары қосымшаларды тоқтатады. Телефон баптауларын ашыңыз. Автоіске қосуды қосыңыз. Батарея үшін «Шектеусіз» дегенді таңдаңыз.')}</p>` : ''}${N && n.ver < NEW ? html`<p class="note">${L('Есть новая версия приложения.', 'Қосымшаның жаңа нұсқасы бар.')}</p>${apk()}` : ''}</section>`; };
// Короткий блок после входа. Показывается, пока уведомления выключены.
export const top = () => { if (!session.user || store.get('bell_no', 0) > Date.now() - 6048e5) return ''; const s = state(); if (!['ask', 'power', 'ios'].includes(s) && !(droid && s !== 'on')) return ''; return html`<section class="panel hot" id="belltop"><div class="bellh"><h2>${s === 'power' ? L('Разрешите работу в фоне', 'Фондық жұмысқа рұқсат беріңіз') : L('Включите уведомления', 'Хабарландыруды қосыңыз')}</h2><button class="ib" data-a="pushNo" aria-label="${L('Скрыть на неделю', 'Бір аптаға жасыру')}">${icon('x')}</button></div>${body(s)}</section>`; };

// Обновляет только эти блоки. Другие поля экрана остаются.
export const redraw = () => { for (const [id, f] of [['bellbox', card], ['belltop', top]]) { const e = document.getElementById(id); if (!e) continue; const v = f(); if (v) e.outerHTML = v.s; else e.remove(); } };
// Сохраняет файл на телефон или компьютер.
export async function file(name, blob) { if (N) { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return N.save(name, blob.type, btoa(s)); } const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); }
export const first = () => { try { return N?.launch() || ''; } catch { return ''; } };

export const acts = {
  pushOn: el => { // разрешение спрашивает сам телефон, сразу после нажатия
    if (N) { N.ask('notif'); return; }
    const p = Notification.requestPermission(); run(el, async () => { if (await p === 'granted') { await sync(true); toast(L('Уведомления включены.', 'Хабарландырулар қосылды.')); } redraw(); });
  },
  pushPower: () => N.ask('battery'), pushSet: () => N.ask('settings'), pushApk: () => { if (N) return N.ask('update'); location.href = APK; },
  pushNo: () => { store.set('bell_no', Date.now()); document.getElementById('belltop')?.remove(); },
  pushTest: el => run(el, async () => { await sync().catch(() => {}); await api('c_test'); toast(L('Проверка отправлена.', 'Тексеру жіберілді.')); S.beat(); }),
};
export const changes = { pushVoice: el => { store.set('voice', el.checked); if (N) N.voice(el.checked); if (el.checked) say(['news']); } };
