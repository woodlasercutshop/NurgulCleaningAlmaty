// Уведомления для закрытого приложения. Web Push (RFC 8291, RFC 8292) и сигнал приложению Android.
// Текст собран из готовых фраз. В нём нет имён, телефонов, адресов, кодов и текста сообщений.
const te = new TextEncoder(), S = crypto.subtle;
export const PHRASE = {
  order: ['Пришёл новый заказ.', 'Жаңа тапсырыс келді.'], shop: ['Новый заказ и покупка в магазине.', 'Жаңа тапсырыс және дүкеннен сатып алу.'],
  code: ['Клиент запросил код входа.', 'Клиент кіру кодын сұрады.'], code2: ['Пришёл запрос кода входа.', 'Кіру кодына сұраныс келді.'], reg: ['Новый клиент зарегистрировался.', 'Жаңа клиент тіркелді.'],
  lead: ['Пришла новая заявка.', 'Жаңа өтінім келді.'], msg_client: ['Сообщение от клиента.', 'Клиенттен хабарлама келді.'], msg_worker: ['Сообщение от работника.', 'Қызметкерден хабарлама келді.'], msg_admin: ['Сообщение от администратора.', 'Әкімшіден хабарлама келді.'], urgent: ['Срочное сообщение от работника!', 'Қызметкерден шұғыл хабарлама келді!'],
  job: ['Вам назначен новый заказ.', 'Сізге жаңа тапсырыс берілді.'], yes: ['Ваш заказ подтверждён.', 'Тапсырысыңыз расталды.'], way: ['Мастер выехал к вам.', 'Шебер сізге шықты.'], start: ['Уборка началась.', 'Тазалық басталды.'], done: ['Уборка завершена.', 'Тазалық аяқталды.'],
  cancel: ['Заказ отменён.', 'Тапсырыс тоқтатылды.'], moved: ['Время заказа изменилось.', 'Тапсырыс уақыты өзгерді.'], remind: ['Напоминание об уборке.', 'Тазалық туралы еске салу.'],
  review: ['Пришёл новый отзыв.', 'Жаңа пікір келді.'], paid: ['Пришло сообщение об оплате.', 'Төлем туралы хабарлама келді.'], photo: ['Пришли новые фотографии.', 'Жаңа фотосуреттер келді.'], ask: ['Нужен ваш ответ по заказу.', 'Тапсырыс бойынша жауабыңыз керек.'],
  points: ['Вам начислены баллы.', 'Сізге ұпай берілді.'], cash: ['Работник просит выплату баллов.', 'Қызметкер ұпай төлемін сұрайды.'], news: ['Пришло новое уведомление.', 'Жаңа хабарландыру келді.'],
};
// Уведомление для одного устройства. n — запись из nurgul.notifs.
export function card(n, lang) {
  const v = PHRASE[n.v] ? n.v : 'news', kk = lang === 'kk', no = /(?:order|job)-(\d+)$/.exec(n.link || '')?.[1];
  return { id: n.id, at: n.at, v, text: PHRASE[v][kk ? 1 : 0] + (no ? kk ? ` №${no} тапсырыс.` : ` Заказ №${no}.` : ''), link: /^[\w-]{0,60}$/.test(n.link || '') ? n.link || '' : '' };
}

// Уведомления принимают только службы браузеров.
export const HOSTS = /^https:\/\/([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)\/[^\s]{1,1500}$/i;
export const un64 = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const cat = (...l) => { const r = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { r.set(x, i); i += x.length; } return r; };
const hkdf = async (salt, ikm, info, n) => new Uint8Array(await S.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await S.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));

export async function newKeys() { const k = await S.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']); return { pub: b64u(await S.exportKey('raw', k.publicKey)), key: await S.exportKey('jwk', k.privateKey) }; }
export async function seal(text, p256dh, auth) {
  const ua = un64(p256dh), a = un64(auth), me = await S.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), as = new Uint8Array(await S.exportKey('raw', me.publicKey));
  const shared = new Uint8Array(await S.deriveBits({ name: 'ECDH', public: await S.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, me.privateKey, 256));
  const ikm = await hkdf(a, shared, cat(te.encode('WebPush: info\0'), ua, as), 32), salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), iv = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const ct = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv }, await S.importKey('raw', key, 'AES-GCM', false, ['encrypt']), cat(te.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, as.length]), as, ct);
}
async function pass(url, keys, about) {
  const h = b64u(te.encode('{"typ":"JWT","alg":"ES256"}')), b = b64u(te.encode(JSON.stringify({ aud: new URL(url).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: about })));
  const k = await S.importKey('jwk', keys.key, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return `vapid t=${h}.${b}.${b64u(await S.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, te.encode(h + '.' + b)))}, k=${keys.pub}`;
}
// Запрос к службе браузера. sub без ключей — сигнал приложению Android, без текста.
export async function letter(sub, text, keys, ttl, about) {
  const headers = { TTL: String(ttl), Urgency: 'high', Authorization: await pass(sub.endpoint, keys, about) }; let body = new Uint8Array();
  if (text && sub.keys) { body = await seal(text, sub.keys.p256dh, sub.keys.auth); headers['Content-Encoding'] = 'aes128gcm'; headers['Content-Type'] = 'application/octet-stream'; }
  return { url: sub.endpoint, headers, body: btoa(String.fromCharCode(...body)) };
}
