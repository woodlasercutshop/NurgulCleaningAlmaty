// Nurgul Cleaning Almaty на домашнем сервере.
// Программа запускает правила приложения из server/core.mjs без изменений.
// База: PostgreSQL через файл-сокет, без пароля и без сети. Фото: папка на диске.
// Выхода в интернет у программы нет. Уведомления она передаёт программе push.mjs через файл-сокет.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { pathToFileURL } from 'node:url';
import postgres from 'postgres';

const E = process.env, FILES = E.NK_FILES, SOCK = E.NK_SOCK, SRV = E.NK_SRV, PUSH = E.NK_PUSH_SOCK, MAX = 9 << 20;
const DB = { host: E.NK_PGHOST || '/var/run/postgresql', port: +E.NK_PGPORT || 5432, database: 'nurgul', username: 'nurgul' };
const log = (...a) => console.log(...a), sleep = ms => new Promise(r => setTimeout(r, ms));

// 1. Схема базы. Файл schema.sql выполняется один раз после каждого изменения, целиком или никак.
async function migrate() {
  const text = fs.readFileSync(path.join(SRV, 'schema.sql'), 'utf8'), hash = crypto.createHash('sha256').update(text).digest('hex');
  const sql = postgres({ ...DB, max: 1, onnotice: () => {} });
  try {
    await sql.begin(async t => {
      await t`select pg_advisory_xact_lock(778120)`;
      await t.unsafe('create schema if not exists home; create table if not exists home.meta(key text primary key, value text not null, at timestamptz not null default now())');
      const [m] = await t`select value from home.meta where key = 'schema'`;
      if (m?.value === hash) return;
      await t.unsafe(text);
      await t`insert into home.meta(key, value) values ('schema', ${hash}) on conflict (key) do update set value = excluded.value, at = now()`;
      log('Схема базы обновлена.');
    });
  } finally { await sql.end({ timeout: 5 }); }
}

// 2. Фото: файлы в папке. Запись целиком или никак.
const name = n => { if (!/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+(?:\.[a-z0-9]{2,5})?$/.test(n)) throw new Error('имя файла'); return path.join(FILES, n); };
const files = {
  get: async n => new Uint8Array(await fs.promises.readFile(name(n))),
  put: async (n, body) => {
    const f = name(n), tmp = `${f}.${crypto.randomBytes(4).toString('hex')}.tmp`; await fs.promises.mkdir(path.dirname(f), { recursive: true });
    const d = await fs.promises.open(tmp, 'wx', 0o600); try { await d.writeFile(body); await d.sync(); } finally { await d.close(); }
    await fs.promises.rename(tmp, f);
  },
};

// 3. Правила приложения: server/core.mjs. Искусственный интеллект выключен.
const sql = postgres({ ...DB, max: 4, idle_timeout: 60, prepare: false, onnotice: () => {} });
let handle;

// 3а. Уведомления: зашифрованный запрос уходит программе push.mjs.
const send = job => new Promise((ok, no) => {
  const q = http.request({ socketPath: PUSH, method: 'POST', timeout: 15000 }, s => { let t = ''; s.setEncoding('utf8'); s.on('data', x => { t += x; }); s.on('end', () => { try { const r = JSON.parse(t); r.status ? ok(r) : no(new Error('служба не ответила')); } catch (e) { no(e); } }); });
  q.on('timeout', () => q.destroy(new Error('долго'))); q.on('error', no); q.end(JSON.stringify(job));
});

// 4. Вход: файл-сокет. К нему подключается только Tailscale этого ноутбука.
async function serve(q, s) {
  const out = (c, b, h = {}) => { s.writeHead(c, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...h }); s.end(b); };
  if (q.method === 'GET') {
    const id = new URL(q.url, 'http://home').searchParams.get('img');
    if (id !== null) { const x = await handle.image(id).catch(() => null); return x ? out(200, Buffer.from(x.body), { 'Content-Type': x.type, 'Cache-Control': 'public, max-age=31536000, immutable', 'Content-Security-Policy': "default-src 'none'" }) : out(404, '{"error":"none"}'); }
    try { await sql`select count(*) from nurgul.kv`; return out(200, '{"ok":true}'); } catch (e) { log('База:', e.message); return out(503, '{"ok":false}'); }
  }
  if (q.method !== 'POST') return out(405, '{"error":"bad"}');
  const parts = []; let n = 0; for await (const c of q) { n += c.length; if (n > MAX) { out(413, '{"error":"file"}', { Connection: 'close' }); return q.destroy(); } parts.push(c); }
  let body; try { body = JSON.parse(Buffer.concat(parts)); } catch { return out(200, '{"error":"bad"}'); }
  out(200, JSON.stringify(await handle(body, String(q.headers['x-forwarded-for'] || '').split(',')[0].trim())));
}

fs.mkdirSync(FILES, { recursive: true, mode: 0o700 });
for (let i = 0; ; i++) { try { await migrate(); break; } catch (e) { if (i > 20 || !/ECONN|ENOENT|starting up|CONNECT/i.test(e.code + e.message)) { console.error('База:', e.message); process.exit(1); } await sleep(1500); } }
({ make: handle } = await import(pathToFileURL(path.join(fs.realpathSync(SRV), 'core.mjs'))));
handle = handle({ files, ai: null, send: PUSH ? send : null, tx: f => sql.begin(t => f((q, p = []) => t.unsafe(q, p))) });
fs.rmSync(SOCK, { force: true });
const srv = http.createServer((q, s) => serve(q, s).catch(e => { console.error('Запрос:', e.message); if (!s.headersSent) s.writeHead(500, { 'Content-Type': 'application/json' }); s.end('{"error":"server"}'); }));
srv.requestTimeout = 60000; srv.headersTimeout = 15000; srv.listen(SOCK, () => { fs.chmodSync(SOCK, 0o600); log('Сервер готов.'); });
const stop = () => { srv.close(); srv.closeIdleConnections(); setTimeout(() => process.exit(0), 3000).unref(); sql.end({ timeout: 2 }).finally(() => process.exit(0)); }; process.on('SIGTERM', stop); process.on('SIGINT', stop);
process.on('unhandledRejection', e => console.error('Ошибка:', e?.message || e));
