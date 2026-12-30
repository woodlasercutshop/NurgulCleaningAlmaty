// Связь экрана с правилами сервиса и хранилище фото.
import { store } from './util.js';

const C = globalThis.NK || {}, fail = c => Object.assign(new Error(c), { code: c });
// Адрес сервера: api — полный адрес программы. Без него страница берёт адрес Supabase из url.
const API = C.api || (C.url ? `${C.url}/functions/v1/nurgul` : '');
export const session = { token: store.get('token'), user: null };
// Администратор и разработчик открывают один кабинет. У разработчика больше разделов.
export const boss = () => ['admin', 'developer'].includes(session.user?.role);
export const setSession = r => { session.token = r?.token || null; session.user = r?.user || null; r?.token ? store.set('token', r.token) : store.del('token'); };

async function remote(a, p) { let r; try { r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(C.key ? { apikey: C.key } : {}) }, body: JSON.stringify({ a, t: session.token, p: p || {} }), signal: AbortSignal.timeout?.(a === 'wait' ? 65000 : 90000) }); } catch { throw fail('net'); } const j = await r.json().catch(() => ({ error: 'net' })); if (j.error) throw fail(j.error); return j; }
export const api = remote;

// Фото лежат в закрытом хранилище Supabase.
const photos = new Map();
const b64 = async b => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
// Картинки сайта. Адрес img:номер открывает сервер.
export const src = v => !v ? '' : v.startsWith('img:') ? `${API}?img=${v.slice(4)}` : v;
export async function imagePut(blob) { return (await remote('a_image', { data: await b64(blob) })).src; }
export async function photoPut(id, blob, order, act = 'w_upload') { photos.set(id, blob); return remote(act, { order, id, data: await b64(blob) }); }
export async function photoGet(id, order) {
  if (photos.has(id)) return photos.get(id);
  const r = await remote('c_photo', { order, id }).catch(() => null); if (!r) return null;
  const b = new Blob([Uint8Array.from(atob(r.data), c => c.charCodeAt(0))], { type: 'image/jpeg' }); photos.set(id, b); return b;
}
