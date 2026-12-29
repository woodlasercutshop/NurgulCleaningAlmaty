# Сервер без Supabase

- `core.mjs`: все правила приложения. Файлу не нужны пакеты и Supabase. Он экспортирует `make({ tx, files, ai })`.
- `schema.sql`: таблицы и функции базы. Подходит обычный PostgreSQL 14 или новее. Файл можно запускать повторно.
- `nurgul.js`: вход для Supabase Edge Functions. Домашнему серверу он не нужен.

## Что передать в make

- `tx(f)`: открыть одну транзакцию и вызвать `f(q)`. `q(sql, params)` возвращает массив строк. Ошибка откатывает транзакцию.
- `files.put(name, bytes, type)` и `files.get(name)`: папка фото. Имена: `НОМЕР_ЗАКАЗА/ID.jpg` и `site/ID`.
- `ai`: `null`. Искусственный интеллект выключен.

`make` возвращает функцию `handle(body, ip)`. Ответ всегда JSON.

- `POST`: тело `{ a, p, t }`, до 6 МБ. Ответ: `handle(body, ip)`. Заголовок `Cache-Control: no-store`.
- `GET ?img=ID`: `await handle.image(ID)` возвращает `{ type, body }` или `null` (404). Заголовок `Cache-Control: public, max-age=31536000, immutable`.
- `ip`: адрес человека. Он нужен для ограничения попыток входа.

## Страница

В `config.js` укажите полный адрес программы: `window.NK = { api: '/NurgulCleaningAlmaty/api' }`.

## Первый вход

`select nurgul.add_boss('developer', 'ТЕЛЕФОН', 'ИМЯ');` создаёт разработчика. `select nurgul.first_code('ТЕЛЕФОН');` показывает код первого входа.
