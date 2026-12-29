// Видео приложения: презентация и руководства. Файлы лежат в папке video. Голос в видео русский.
import { html, L } from './util.js';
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
export const clip = k => { if (!may(k)) return ''; const [t, n] = V()[k]; return html`<figure class="vid"><video controls playsinline preload="none" controlslist="nodownload" width="720" height="1280" poster="video/${k}.webp" src="video/${k}.mp4" aria-label="${t}"></video><figcaption><b>${t}</b><br>${L('{n}, со звуком', '{n}, дыбысы бар, орыс тілінде', { n })}</figcaption></figure>`; };
export const clips = () => ['rukovodstvo-razrabotchik', 'rukovodstvo-administrator', 'rukovodstvo-rabotnik', 'rukovodstvo-klient', 'prezentaciya'].map(clip);
