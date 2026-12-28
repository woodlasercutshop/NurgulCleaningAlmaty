// Второй фактор: одноразовые коды TOTP (RFC 6238), как в Google Authenticator.
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const newSecret = () => [...crypto.getRandomValues(new Uint8Array(32))].map(b => A[b & 31]).join('');
const unb32 = s => { let bits = 0, v = 0; const o = []; for (const c of s.replace(/[\s=]/g, '').toUpperCase()) { v = v << 5 | A.indexOf(c); bits += 5; if (bits >= 8) { o.push(v >>> (bits - 8) & 255); bits -= 8; v &= (1 << bits) - 1; } } return new Uint8Array(o); };
export async function totp(secret, t = Date.now(), step = 30, len = 6) {
  const m = new DataView(new ArrayBuffer(8)); m.setUint32(4, Math.floor(t / 1000 / step));
  const k = await crypto.subtle.importKey('raw', unb32(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', k, m.buffer)), o = h[19] & 15;
  return String(((h[o] & 127) << 24 | h[o + 1] << 16 | h[o + 2] << 8 | h[o + 3]) % 10 ** len).padStart(len, '0');
}
export async function totpOk(secret, code) { const n = Date.now(); for (const d of [0, -30000, 30000]) if (await totp(secret, n + d) === code) return true; return false; }
// Пароль хранится только как отпечаток PBKDF2 со случайной солью.
const hex = b => [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join('');
export const random = (n = 24) => hex(crypto.getRandomValues(new Uint8Array(n)));
const pbk = async (pw, salt, n) => hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: n }, await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']), 256));
export async function hashPass(pw) { const s = random(16), n = 100000; return `p2$${n}$${s}$${await pbk(pw, s, n)}`; }
export async function passOk(pw, h) { const [k, a, b, c] = String(h || '').split('$'); return k === 'p2' ? await pbk(pw, b, +a) === c : k === 's2' ? await sha256(a + pw) === b : false; }
export const otpauth = (secret, who) => `otpauth://totp/${encodeURIComponent('Nurgul Cleaning Almaty:' + who)}?secret=${secret}&issuer=${encodeURIComponent('Nurgul Cleaning Almaty')}`;
export async function sha256(x) { const b = typeof x === 'string' ? new TextEncoder().encode(x) : x; return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(v => v.toString(16).padStart(2, '0')).join(''); }
