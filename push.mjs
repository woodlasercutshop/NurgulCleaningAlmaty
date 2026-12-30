// Nurgul Cleaning Almaty: отправка уведомлений.
// Программа принимает запросы только от сервера приложения, через файл-сокет.
// Она открывает только адреса служб уведомлений Google, Apple, Mozilla и Microsoft.
// К базе, фото и копиям у неё нет доступа. Текст уведомления зашифрован для одного телефона.
import http from 'node:http'; import fs from 'node:fs';
const SOCK = process.env.NK_PUSH_SOCK, HEAD = ['TTL', 'Urgency', 'Topic', 'Authorization', 'Content-Encoding', 'Content-Type'];
const HOSTS = /^https:\/\/([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)\/[^\s]{1,1500}$/i;
async function send(text) {
  const j = JSON.parse(text); if (!HOSTS.test(j.url)) return 400;
  const headers = {}; for (const k of HEAD) if (typeof j.headers?.[k] === 'string') headers[k] = j.headers[k];
  const r = await fetch(j.url, { method: 'POST', headers, body: Buffer.from(String(j.body || ''), 'base64'), redirect: 'error', signal: AbortSignal.timeout(10000) }); await r.body?.cancel(); return r.status;
}
fs.rmSync(SOCK, { force: true });
const srv = http.createServer(async (q, s) => {
  const parts = []; let n = 0; for await (const c of q) { n += c.length; if (n > 20000) { q.destroy(); return; } parts.push(c); }
  let status = 0; if (q.method === 'POST') try { status = await send(Buffer.concat(parts).toString()); } catch (e) { console.error('Отправка:', e.cause?.code || e.name); }
  s.writeHead(200, { 'Content-Type': 'application/json' }); s.end(JSON.stringify({ status }));
});
srv.requestTimeout = 15000; srv.listen(SOCK, () => { fs.chmodSync(SOCK, 0o600); console.log('Отправка уведомлений готова.'); });
for (const x of ['SIGTERM', 'SIGINT']) process.on(x, () => process.exit(0));
