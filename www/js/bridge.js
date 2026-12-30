// Мост для приложения Scanner Product. Сканер открывает bridge.html в скрытой рамке и передаёт команды сообщениями.
// Сканер добавляет и меняет только товары магазина, у которых есть штрихкод. Удаления нет.
// Заказов, клиентов, работников и услуг мост не показывает. Ключ входа остаётся здесь, сканер его не получает.
const API = (globalThis.NK || {}).api || '', KEY = 'nurgul_scan', MARK = 'bridge';
const HOME = `${location.protocol}//${location.hostname}:10000`, known = o => o === 'https://woodlasercutshop.github.io' || o === HOME;
let key = null; try { key = localStorage.getItem(KEY); } catch { /* только память страницы */ }
const keep = v => { key = v; try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch { /* только память страницы */ } };
const pick = (o, ...k) => Object.fromEntries(k.filter(x => o?.[x] !== undefined).map(x => [x, o[x]]));
const send = async (a, p) => { let r; try { r = await (await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ a, t: key, p }) })).json(); } catch { throw 'net'; } if (r.error) { if (r.error === 'auth') keep(null); throw r.error; } return r; };
const mine = t => { if (t !== MARK || !key) throw 'auth'; };
// Настоящий штрихкод. Номера 299… сканер создаёт сам для товаров без штрихкода.
const barcode = c => /^\d{8,14}$/.test(c) && !/^299\d{10}$/.test(c);
const DO = {
  async login_start(p) { const r = await send('login_start', pick(p, 'phone')); if (r.step === 'invite') return { step: 'invite' }; if (r.step !== 'password' || r.forgot) throw 'role'; return { step: 'password' }; },
  async login_next(p) {
    if (!['password', 'totp'].includes(p.step)) throw 'role'; const r = await send('login_next', pick(p, 'phone', 'step', 'value')); if (!r.token) { if (r.step !== 'totp') throw 'role'; return { step: 'totp', setup: r.setup ? true : null }; }
    keep(r.token); if (!['admin', 'developer'].includes(r.user?.role)) { await send('logout').catch(() => {}); keep(null); throw 'role'; } return { token: MARK, user: pick(r.user, 'name', 'role') };
  },
  async logout(p, t) { if (t === MARK && key) await send('logout').catch(() => {}); keep(null); return {}; },
  async catalog() { const r = await send('catalog', {}); return { products: (r.products || []).map(x => pick(x, 'id', 'title', 'text', 'price', 'stock', 'on', 'photo', 'code', 'buy', 'use', 'usePrice')) }; },
  async a_image(p, t) { mine(t); return pick(await send('a_image', pick(p, 'data')), 'src'); },
  async a_product_save(p, t) { mine(t); if (!barcode(String(p.code || ''))) throw 'code'; return pick(await send('a_product_save', pick(p, 'id', 'title', 'text', 'price', 'stock', 'on', 'photo', 'code', 'buy', 'use', 'usePrice')), 'id'); },
};
addEventListener('message', async e => {
  const m = e.data; if (parent === self || e.source !== parent || !known(e.origin) || m?.nurgul !== 1 || typeof m.a !== 'string') return;
  let r; try { if (!API || !Object.hasOwn(DO, m.a)) throw 'unknown'; r = await DO[m.a](m.p && typeof m.p === 'object' ? m.p : {}, m.t); } catch (x) { r = { error: typeof x === 'string' ? x : 'net' }; }
  e.source.postMessage({ nurgul: 1, id: m.id, r }, e.origin);
});
if (parent !== self) parent.postMessage({ nurgul: 1, ready: true, ver: 2 }, '*');
