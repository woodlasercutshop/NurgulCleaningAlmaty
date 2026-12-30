# Nurgul Cleaning Almaty на домашнем сервере

Ветка содержит только программу установки. Сайт на GitHub Pages публикует ветка `main`.

Нужны Ubuntu и Tailscale. Supabase не нужен.

## Установка

```
sudo curl -fsSL https://raw.githubusercontent.com/woodlasercutshop/NurgulCleaningAlmaty/home-server/nurgul.py -o /usr/local/bin/nurgul && sudo python3 /usr/local/bin/nurgul install НОМЕР_РАЗРАБОТЧИКА НОМЕР_АДМИНИСТРАТОРА
```

Программа ставит из Ubuntu два пакета: `postgresql` и `nodejs`.

Повторная установка с той же командой обновляет программу сервера. Данные остаются. Номера в конце команды тогда не нужны.

## Команды

- `sudo nurgul status`: адрес и состояние.
- `sudo nurgul code НОМЕР`: код первого входа разработчика или администратора.
- `sudo nurgul update`: новая версия сейчас.
- `sudo nurgul backup`: копия данных сейчас.
- `sudo nurgul backups`: список копий.
- `sudo nurgul restore КОПИЯ`: данные из копии.
- `sudo nurgul remove`: удаление приложения. Данные и копии остаются.

## Как это работает

- **Страницы** раздаёт Tailscale, порт 8443 или 10000. Порт 443 программа не занимает.
- **Сервер** `home.mjs` запускает `server/core.mjs` из ветки `main`. У сервера нет выхода в интернет.
- **Уведомления** отправляет `push.mjs`. Он открывает только адреса служб Google, Apple, Mozilla и Microsoft. К базе и фото у него нет доступа.
- **База** PostgreSQL принимает этот сервер только через файл-сокет ноутбука. Пароля нет.
- **Фото** лежат в `/var/lib/nurgul/photos`.
- **Копии** базы и фото лежат в `/var/backups/nurgul`. Новая копия каждый день в 03:20, хранятся 30 копий.
- **Новая версия** ставится каждые 30 минут. Если новая версия не работает, старая возвращается.

Адрес открыт только в вашей сети Tailscale.

`home.mjs` собран из `src/home.mjs` и библиотеки postgres 3.4.7 (лицензия Unlicense).
