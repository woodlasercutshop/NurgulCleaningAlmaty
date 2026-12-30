/* Бот контроля сайтов: часть для страницы сайта.
   Подключение: <script src="guard.js" data-site="wood" data-bot="https://ПРОЕКТ.supabase.co/functions/v1/site-bot" data-button="1"></script>
   Строка должна стоять в <head> перед другими скриптами. Имя, телефон, пароль и текст полей этот код не читает. */
(() => {
  const me = document.currentScript, SITE = me?.dataset.site, BOT = me?.dataset.bot; if (!SITE || !BOT || window.SiteBot) return;
  const real = window.fetch.bind(window), said = new Set(), kk = () => (document.documentElement.lang || '').startsWith('kk'), L = (r, k) => kk() ? k : r;
  let left = 10, leaving = false; addEventListener('pagehide', () => { leaving = true; });
  const page = () => (location.pathname + location.hash).replace(/[0-9a-f-]{16,}/gi, '…').slice(0, 200);
  const post = (action, data) => real(BOT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true, body: JSON.stringify({ action, site: SITE, page: page(), lang: kk() ? 'kk' : 'ru', ...data }) }).then(r => r.json());
  function error(kind, message, where, reason) {
    message = String(message || '').slice(0, 300); const id = kind + message + where;
    if (!message || said.has(id) || left <= 0) return; said.add(id); left--;
    post('error', { kind, message, where: String(where || '').slice(0, 200), reason: reason || '', agent: navigator.userAgent }).catch(() => {});
  }
  // 1. Ошибки кода и файлы, которые не загрузились. Чужие скрипты (расширения браузера) не считаются.
  addEventListener('error', e => {
    const t = e.target;
    if (t && t !== window && (t.tagName === 'SCRIPT' || t.tagName === 'LINK')) { const u = t.src || t.href || ''; if (u.startsWith(location.origin) && navigator.onLine) error('page', 'Файл не загрузился: ' + u.split('/').pop().split('?')[0], ''); return; }
    if (!e.filename || !e.filename.startsWith(location.origin)) return;
    error('page', e.message, e.filename.split('/').pop().split('?')[0] + ':' + e.lineno);
  }, true);
  addEventListener('unhandledrejection', e => { const r = e.reason; if (!(r instanceof Error) || r.name === 'AbortError' || /Failed to fetch|NetworkError|Load failed/i.test(r.message)) return; error('page', r.message, (String(r.stack).match(/[\w.-]+\.js[^:]*:\d+/) || [''])[0]); });

  // 2. Шаги покупателя: заказ, оплата, вход, фото, чат. Имя шага берётся из адреса запроса и из имени действия.
  const STEPS = [['step_pay', /^(order_claim|create_payment|mark_deferred)$/], ['step_order', /^(order_create|quote|create_order|booking|create_booking)$/], ['step_photo', /^(upload|photos)$/], ['step_chat', /^(chat_send|chat_call|buyer_send)$/],
    ['step_login', /^(login|login_start|register|register_finish|request_status|request_activation|verify_code|reg_requests|signup|token)$/]];
  // Обычные отказы не являются проблемой: неверный пароль, пустое имя, пустая корзина.
  const WHY = { stock: ['Товара не хватает на складе', 'step_order'], gone: ['Товар снят с продажи', 'step_order'], too_many: ['Слишком много запросов', ''], locked: ['Вход закрыт после неверных паролей', 'step_login'], server: ['Ошибка сервера', ''], photo: ['Фото не подошло', 'step_photo'] };
  const stepOf = a => (STEPS.find(s => s[1].test(a)) || ['step_other'])[0];
  const fails = {};
  window.fetch = async (input, init) => {
    const url = String(input?.url || input), mine = /\.supabase\.co\/|\/functions\/v1\/|\/rest\/v1\/|\/auth\/v1\//.test(url) && !url.startsWith(BOT);
    if (!mine) return real(input, init);
    let act = ''; try { const b = typeof init?.body === 'string' && init.body.length < 5e6 ? JSON.parse(init.body) : null; act = (typeof b?.a === 'string' && b.a) || (typeof b?.action === 'string' && b.action) || ''; } catch { /* не JSON */ }
    if (!act) { const w = url.split('?')[0].split('/'), i = w.indexOf('v1'); act = w.includes('rpc') ? w[w.indexOf('rpc') + 1] : w[i + 1] === 'object' ? 'upload' : w[i + 1] || ''; }
    const step = stepOf(act);
    try {
      const r = await real(input, init);
      if (r.ok) { fails[act] = 0; r.clone().json().then(j => { const w = j && WHY[j.error]; if (w && step !== 'step_other' && (!w[1] || w[1] === step)) error(step, act + ': ' + j.error, '', w[0]); }).catch(() => {}); }
      else r.clone().json().catch(() => ({})).then(j => {
        // P0001: сайт сам отказал и объяснил причину покупателю. 401 и неверный пароль: обычный случай.
        if (j.code === 'P0001' && !['step_order', 'step_pay'].includes(step)) return; if (r.status === 401 || r.status === 403 || (step === 'step_login' && r.status === 400)) return;
        error(step, act + ': код ' + r.status + (j.code ? ' ' + j.code : ''), '', j.code === 'P0001' ? String(j.message || '').slice(0, 150) : 'Ошибка сервера');
      });
      return r;
    } catch (e) {
      // Один обрыв бывает из-за интернета покупателя. Бот сообщает о втором обрыве подряд.
      if (e?.name !== 'AbortError' && navigator.onLine && !leaving && (fails[act] = (fails[act] || 0) + 1) === 2) error(step, act + ': нет ответа сервера', '', 'Сервер не отвечает');
      throw e;
    }
  };

  // 3. Окно «Сообщить о проблеме».
  let box;
  function open(text) {
    if (box?.isConnected) return; const host = document.createElement('div'); box = host; const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>:host{all:initial}*{box-sizing:border-box;font-family:system-ui,sans-serif}.b{position:fixed;inset:0;background:#0008;z-index:2147483000;display:flex;align-items:end;justify-content:center}form{background:#fff;color:#1c1a17;width:100%;max-width:460px;border-radius:20px 20px 0 0;padding:20px;display:grid;gap:12px;max-height:92vh;overflow:auto}@media(min-width:600px){.b{align-items:center}form{border-radius:20px}}h2{margin:0;font-size:20px}label{display:grid;gap:6px;font-size:14px}textarea,input{font-size:16px;padding:12px;border:1px solid #aaa;border-radius:12px;width:100%;background:#fff;color:inherit}textarea{min-height:110px;resize:vertical}button{font-size:16px;min-height:48px;padding:0 18px;border-radius:12px;border:0;background:#1c1a17;color:#fff;cursor:pointer}button.l{background:#eee;color:#1c1a17}.r{display:flex;gap:10px}.r>*{flex:1}p{margin:0;font-size:16px;line-height:1.45}.e{color:#b3261e;font-size:14px}</style><div class="b"><form role="dialog" aria-modal="true" aria-labelledby="h"><h2 id="h"></h2><div id="c" style="display:grid;gap:12px"></div></form></div>`;
    const $ = s => root.querySelector(s), c = $('#c'), el = (t, p = {}, ...k) => { const x = Object.assign(document.createElement(t), p); x.append(...k); return x; };
    const close = () => host.remove(); $('.b').onclick = e => { if (e.target === $('.b')) close(); }; root.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    $('h2').textContent = L('Сообщить о проблеме', 'Мәселе туралы хабарлау');
    const t = el('textarea', { required: true, minLength: 3, maxLength: 1000, value: text || '' }), ph = el('input', { type: 'tel', maxLength: 60, autocomplete: 'tel' }), er = el('p', { className: 'e' }), go = el('button', { textContent: L('Отправить', 'Жіберу') });
    c.append(el('label', {}, L('Что случилось?', 'Не болды?'), t), el('label', {}, L('Телефон для ответа (по желанию)', 'Жауап беретін телефон (міндетті емес)'), ph), er, el('div', { className: 'r' }, el('button', { type: 'button', className: 'l', textContent: L('Закрыть', 'Жабу'), onclick: close }), go));
    $('form').onsubmit = async e => {
      e.preventDefault(); if (go.disabled) return; go.disabled = true; er.textContent = '';
      const r = await post('complaint', { text: t.value, contact: ph.value }).catch(() => null);
      if (!r?.ok) { go.disabled = false; er.textContent = r?.error === 'too_many' ? L('Слишком много сообщений. Напишите позже.', 'Хабарлама тым көп. Кейін жазыңыз.') : L('Сообщение не отправлено. Повторите отправку.', 'Хабарлама жіберілмеді. Қайта жіберіңіз.'); return; }
      $('h2').textContent = L('Сообщение принято', 'Хабарлама қабылданды');
      const say = x => el('p', { textContent: x }), done = x => c.replaceChildren(say(x), el('button', { type: 'button', textContent: L('Закрыть', 'Жабу'), onclick: close })), ans = yes => { post('helped', { id: r.id, sign: r.sign, yes }).catch(() => {}); done(yes ? L('Спасибо!', 'Рақмет!') : L('Мы позвали человека. Ждите ответа.', 'Біз адамды шақырдық. Жауап күтіңіз.')); };
      if (!r.ready || !r.sign) return done(r.answer);
      c.replaceChildren(say(r.answer), el('div', { className: 'r' }, el('button', { type: 'button', textContent: L('Помогло', 'Көмектесті'), onclick: () => ans(true) }), el('button', { type: 'button', className: 'l', textContent: L('Не помогло', 'Көмектеспеді'), onclick: () => ans(false) })));
    };
    document.body.append(host); t.focus();
  }
  if (me.dataset.button) addEventListener('DOMContentLoaded', () => {
    const b = document.createElement('button'); b.type = 'button'; b.id = 'sitebot-btn'; b.textContent = L('Проблема?', 'Мәселе ме?');
    b.style.cssText = 'position:fixed;left:8px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:900;font:600 13px system-ui,sans-serif;padding:0 12px;min-height:36px;border-radius:18px;border:1px solid #0003;background:#fffd;color:#1c1a17;cursor:pointer';
    b.onclick = () => open(); document.body.append(b);
  });
  window.SiteBot = { open, error: m => error('page', m, 'SiteBot') };
})();
