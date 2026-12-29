# Nurgul Cleaning Almaty на домашнем сервере

Ветка содержит только программу установки. Сайт на GitHub Pages публикует ветка `main`.

Нужны Ubuntu и Tailscale. Программа не ставит пакеты.

## Установка

```
sudo curl -fsSL https://raw.githubusercontent.com/woodlasercutshop/NurgulCleaningAlmaty/home-server/nurgul.py -o /usr/local/bin/nurgul && sudo python3 /usr/local/bin/nurgul install
```

## Команды

- `sudo nurgul status`: адрес и состояние.
- `sudo nurgul update`: новая версия сейчас.
- `sudo nurgul remove`: удаление приложения.

## Что где работает

- **Домашний сервер** хранит и раздаёт страницы приложения.
- **Supabase** хранит заказы, входы и фото.
- **GitHub** даёт новую версию страниц. Сервер проверяет её каждые 30 минут.

Адрес открыт только в вашей сети Tailscale. Порт 443 программа не занимает.
Новая версия без файла `js/protect.js` не ставится. Старая версия остаётся.
