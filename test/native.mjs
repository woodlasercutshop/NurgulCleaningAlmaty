import { execFileSync } from 'child_process'; import fs from 'fs'; import { newKeys, letter } from './push.mjs';
fs.mkdirSync('shots', { recursive: true }); const log = [], say = s => { console.log(s); log.push(s); fs.writeFileSync('shots/result.txt', log.join('\n') + '\n'); }, zz = ms => new Promise(r => setTimeout(r, ms));
const adb = (...a) => { try { return execFileSync('adb', a, { maxBuffer: 5e7, timeout: 60000 }).toString(); } catch (e) { return 'ERR ' + e.message; } }, sh = c => adb('shell', c), PKG = 'kz.nurgul.cleaning', hide = s => s.replace(/[A-Za-z0-9_-]{25,}/g, x => `<${x.length}>`);
try {
  adb('install', '-r', '-g', 'android/app/build/outputs/apk/debug/app-debug.apk'); sh(`am start -W -n ${PKG}/.MainActivity`); await zz(9000); const k = await newKeys(), T = {};
  const send = async w => { sh('logcat -c'); for (const [v, t] of Object.entries(T)) { const j = await letter({ endpoint: 'https://fcm.googleapis.com/fcm/send/' + t }, '', k, 86400, 'https://woodlasercutshop.github.io/NurgulCleaningAlmaty/'), r = await fetch(j.url, { method: 'POST', headers: j.headers }); say(`${w} ${v}: ${r.status} ${(await r.text()).trim().slice(0, 60)}`); } await zz(4000); say('   принято: ' + (sh('logcat -d -s probe:*').match(/ got /g) || []).length); };
  const D = {}; const ask = async (v, f, one = true) => { D[v] ||= Buffer.from([0x70 | Math.random() * 16, ...crypto.getRandomValues(new Uint8Array(7))]).toString('base64url').slice(0, 11); if (one) sh('logcat -c'); sh(`am broadcast -n ${PKG}/.ProbeReceiver --es v ${v} --es f ${f} --es vapid ${k.pub} --es iid ${D[v]}`); if (!one) return; await zz(6000); const l = sh('logcat -d -s probe:*'), all = [...l.matchAll(/registration_id=(\S+)/g)].map(m => /^(?:\|ID\|[^|]*\|:?|0:[^:]*:)?(.+)$/.exec(m[1])[1]); say(`${v} ${f}: ответов ${all.length} ` + all.map(hide).join(' ') + (/error=\S+/.exec(l) || '')); all.forEach((t, i) => T[v + (i ? '_' + i : '')] = t); };
  await ask('aa', 'a'); await ask('ax', 'ax'); await ask('oo', '-'); await ask('xx', 'x'); await ask('nurgul', 'a'); sh('logcat -c'); await ask('dd', 'ax', false); await ask('dd', 'ax');
  await send('сразу'); await zz(30000); await send('30 с');
  const first = T.ax; await ask('ax', 'ax'); say('повторный запрос дал тот же адрес: ' + (first === T.ax)); T.ax_old = first; await send('после повтора');
  sh('input keyevent KEYCODE_HOME'); sh(`kill -9 $(pidof ${PKG})`); await zz(2000); await send('после остановки');
  sh('input keyevent KEYCODE_APP_SWITCH'); await zz(1500); sh('input swipe 540 1500 540 200 250'); await zz(2500); await send('после списка');
  sh('dumpsys battery unplug'); sh('input keyevent KEYCODE_SLEEP'); sh('dumpsys deviceidle force-idle'); await zz(5000); await send('сон'); sh('dumpsys deviceidle unforce'); sh('input keyevent KEYCODE_WAKEUP');
  adb('root'); await zz(4000); adb('wait-for-device'); await send('root'); sh('am stopservice -n ' + PKG + '/.LinkService'); await send('без службы');
  say(hide(sh('dumpsys activity service com.google.android.gms/.gcm.GcmService')).slice(0, 2500));
} catch (e) { say('FAIL ' + e.stack); } process.exit(0);
