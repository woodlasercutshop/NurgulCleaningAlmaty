// Видео приложения: презентация и руководства. Файлы лежат в папке video. Голос в видео русский.
import { html, raw, L } from './util.js';
import { session, boss } from './api.js';
const V = () => ({
  prezentaciya: [L('Презентация', 'Таныстыру'), '0:52'],
  'rukovodstvo-klient': [L('Руководство для клиента', 'Клиентке арналған нұсқаулық'), '3:13'],
  'rukovodstvo-rabotnik': [L('Руководство для работника', 'Қызметкерге арналған нұсқаулық'), '2:43'],
  'rukovodstvo-administrator': [L('Руководство для администратора', 'Әкімшіге арналған нұсқаулық'), '4:15'],
  'rukovodstvo-razrabotchik': [L('Руководство для разработчика', 'Әзірлеушіге арналған нұсқаулық'), '3:34'],
});
// Работник видит своё руководство. Администратор видит всё, кроме руководства разработчика.
const may = k => k === 'rukovodstvo-razrabotchik' ? session.user?.role === 'developer' : k === 'rukovodstvo-administrator' ? boss() : k === 'rukovodstvo-rabotnik' ? boss() || session.user?.role === 'worker' : true;
export const clip = k => { if (!may(k)) return ''; const [t, n] = V()[k]; return html`<figure class="vid"><div><video playsinline preload="none" controlslist="nodownload" width="720" height="1280" poster="video/${k}.webp" src="video/${k}.mp4" aria-label="${t}"></video><button class="vplay" data-a="play" aria-label="${L('Смотреть: {t}', 'Көру: {t}', { t })}">${raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.500v13l11-6.500z" fill="currentColor"/></svg>')}</button></div><figcaption><b>${t}</b><br>${L('{n}, со звуком', '{n}, дыбысы бар, орыс тілінде', { n })}</figcaption></figure>`; };
// Кнопка запускает видео и показывает обычное управление. Второе видео останавливает первое.
export const playActs = { play: el => { const v = el.parentElement.querySelector('video'); document.querySelectorAll('video').forEach(x => x !== v && x.pause()); v.controls = true; el.remove(); v.focus({ preventScroll: true }); v.play().catch(() => {}); } };
export const clips = () => ['rukovodstvo-razrabotchik', 'rukovodstvo-administrator', 'rukovodstvo-rabotnik', 'rukovodstvo-klient', 'prezentaciya'].map(clip);
