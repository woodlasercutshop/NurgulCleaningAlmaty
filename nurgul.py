#!/usr/bin/python3
"""Nurgul Cleaning Almaty на домашнем сервере (Ubuntu + Tailscale).

  sudo nurgul install   поставить или починить
  sudo nurgul status    показать адрес и состояние
  sudo nurgul update    взять новую версию сейчас
  sudo nurgul remove    убрать приложение

Программа не ставит пакеты. Она не меняет другие сайты сервера.
Страницы раздаёт сам Tailscale, только внутри вашей сети Tailscale.
Данные приложения остаются в Supabase.
"""
import io, json, os, re, shutil, subprocess, sys, tarfile, time, urllib.error, urllib.request

APP = 'NurgulCleaningAlmaty'
SRC = f'https://codeload.github.com/woodlasercutshop/{APP}/tar.gz/refs/heads/main'
BIN = '/usr/local/bin/nurgul'
STATE = '/var/lib/home-apps'            # создаёт systemd, StateDirectory
WWW = STATE + '/www'
UNIT = '/etc/systemd/system/nurgul-update'
PORTS = (8443, 10000)                   # 443 не трогаем: там может быть другой сайт
OK_PATH = re.compile(r'^(?:(?:css|fonts|icons|js)/[\w.-]+|[\w-]+\.(?:html|js|webmanifest))$')
MAX_FILE, MAX_ALL = 5 << 20, 40 << 20

SERVICE = f"""[Unit]
Description=Nurgul Cleaning Almaty: new version from GitHub
Wants=network-online.target
After=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/bin/python3 -I {BIN} fetch
DynamicUser=yes
StateDirectory=home-apps
UMask=0022
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateDevices=yes
CapabilityBoundingSet=
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
MemoryMax=300M
TimeoutStartSec=180
"""
TIMER = """[Unit]
Description=Nurgul Cleaning Almaty: check for a new version

[Timer]
OnBootSec=2min
OnUnitActiveSec=30min
RandomizedDelaySec=60

[Install]
WantedBy=timers.target
"""
START = f'<!DOCTYPE html><html lang="ru"><meta charset="utf-8"><title>Nurgul Cleaning Almaty</title>' \
        f'<meta http-equiv="refresh" content="0; url={APP}/"></html>\n'


def stop(text):
    print('\nСТОП. ' + text)
    sys.exit(1)


def run(*a, check=True):
    r = subprocess.run(a, stdin=subprocess.DEVNULL, capture_output=True, text=True)
    if check and r.returncode:
        stop(f'Команда не сработала: {" ".join(a)}\n{(r.stderr or r.stdout).strip()[-600:]}')
    return r.stdout


# ---------- загрузка файлов (без прав root, запускает systemd) ----------
def fetch():
    os.umask(0o022)
    os.makedirs(WWW + '/.v', exist_ok=True)
    link, tag_file = f'{WWW}/{APP}', STATE + '/etag'
    tag = open(tag_file).read() if os.path.exists(tag_file) and os.path.exists(link + '/index.html') else ''
    req = urllib.request.Request(SRC, headers={'User-Agent': 'home-apps', **({'If-None-Match': tag} if tag else {})})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            data, new = r.read(MAX_ALL + 1), r.headers.get('ETag', '')
    except urllib.error.HTTPError as e:
        if e.code != 304:
            raise
        # Свежая дата файлов: браузер не держит старые страницы.
        for d, _, names in os.walk(os.path.realpath(link)):
            for n in names:
                os.utime(os.path.join(d, n))
        return print('Версия не изменилась.')
    if len(data) > MAX_ALL:
        raise SystemExit('Архив слишком большой.')
    files, total = {}, 0
    with tarfile.open(fileobj=io.BytesIO(data), mode='r:gz') as t:
        for m in t:
            name = m.name.partition('/')[2]
            if not m.isreg() or not OK_PATH.match(name):
                continue
            total += m.size
            if m.size > MAX_FILE or total > MAX_ALL:
                raise SystemExit('Файл слишком большой: ' + name)
            files[name] = t.extractfile(m).read()
    need = ('index.html', 'config.js', 'sw.js', 'manifest.webmanifest', 'js/app.js', 'js/protect.js', 'css/app.css')
    bad = [n for n in need if not files.get(n)]
    if bad:
        raise SystemExit('В новой версии нет файлов: ' + ', '.join(bad) + '. Старая версия осталась.')
    if b'<script src="js/protect.js">' not in files['index.html']:
        raise SystemExit('В новой версии нет защиты от копирования. Старая версия осталась.')
    ver = time.strftime('%Y%m%d-%H%M%S', time.gmtime())
    new_dir = f'{WWW}/.v/{ver}'
    shutil.rmtree(new_dir, ignore_errors=True)
    for name, body in files.items():
        p = f'{new_dir}/{name}'
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, 'wb') as f:
            f.write(body)
    with open(WWW + '/index.html', 'w') as f:
        f.write(START)
    tmp = link + '.new'
    if os.path.lexists(tmp):
        os.unlink(tmp)
    os.symlink(f'.v/{ver}', tmp)        # ссылка внутри папки www
    os.replace(tmp, link)               # замена без перерыва
    with open(tag_file, 'w') as f:
        f.write(new)
    for old in sorted(os.listdir(WWW + '/.v'))[:-2]:
        shutil.rmtree(f'{WWW}/.v/{old}', ignore_errors=True)
    print(f'Новая версия стоит. Файлов: {len(files)}.')


# ---------- Tailscale ----------
def ts_json(*a):
    try:
        return json.loads(run('tailscale', *a, '--json') or '{}') or {}
    except ValueError:
        return {}


def ts_ready():
    exe = shutil.which('tailscale')
    if not exe:
        stop('Tailscale не найден на этом сервере.')
    if '/snap/' in exe or os.path.realpath(exe) == '/usr/bin/snap':
        stop('Tailscale стоит как snap. Он не раздаёт файлы. Пришлите снимок этого текста.')
    st = ts_json('status')
    if st.get('BackendState') != 'Running':
        stop('Tailscale не подключён. Введите: sudo tailscale up')
    return st['Self']['DNSName'].rstrip('.')


def ours(cfg):
    """Порт, на котором уже стоит это приложение, и признак доступа для всех."""
    for hp, web in (cfg.get('Web') or {}).items():
        if any(h.get('Path', '').rstrip('/') == WWW for h in (web.get('Handlers') or {}).values()):
            return int(hp.rpartition(':')[2]), bool((cfg.get('AllowFunnel') or {}).get(hp))
    return None, False


def listening():
    """Порты, которые уже слушают другие программы."""
    out = set()
    for f in ('/proc/net/tcp', '/proc/net/tcp6'):
        try:
            for line in open(f).readlines()[1:]:
                p = line.split()
                if p[3] == '0A':
                    out.add(int(p[1].rpartition(':')[2], 16))
        except OSError:
            pass
    return out


def answer(url):
    try:
        with urllib.request.urlopen(url, timeout=20) as r:
            return b'js/protect.js' in r.read(100000)
    except Exception as e:
        return str(e)


# ---------- команды ----------
def install():
    print('1/4 Проверяю Tailscale')
    host = ts_ready()
    cfg = ts_json('serve', 'status')
    port, _ = ours(cfg)
    if not port:
        busy = listening() | {int(p) for p in (cfg.get('TCP') or {})}
        for fg in (cfg.get('Foreground') or {}).values():
            busy |= {int(p) for p in (fg.get('TCP') or {})}
        port = next((p for p in PORTS if p not in busy), None)
        if not port:
            stop('Порты 8443 и 10000 заняты. Ничего не изменено. Пришлите снимок этого текста.')
    print('2/4 Загружаю приложение с GitHub')
    if os.path.realpath(__file__) != BIN:
        shutil.copyfile(__file__, BIN)
    os.chmod(BIN, 0o755)
    for ext, text in (('.service', SERVICE), ('.timer', TIMER)):
        with open(UNIT + ext, 'w') as f:
            f.write(text)
        os.chmod(UNIT + ext, 0o644)
    run('systemctl', 'daemon-reload')
    update()
    run('systemctl', 'enable', '--now', 'nurgul-update.timer')
    print(f'3/4 Открываю адрес внутри Tailscale, порт {port}')
    if ours(cfg)[0]:
        print('    Адрес уже открыт.')
    else:
        print('    Если появится ссылка, откройте её и включите HTTPS.', flush=True)
        r = subprocess.run(['tailscale', 'serve', '--bg', '--yes', f'--https={port}', WWW], stdin=subprocess.DEVNULL)
        if r.returncode or ours(ts_json('serve', 'status'))[0] != port:
            stop('Адрес не открыт. Если выше есть ссылка, включите HTTPS по ней.\n'
                 'Потом введите: sudo nurgul install. Если ссылки нет, пришлите снимок.')
    print('4/4 Проверяю адрес. Первый раз это занимает до двух минут', flush=True)
    url, res, end = f'https://{host}:{port}/{APP}/', '', time.time() + 120
    while time.time() < end:
        res = answer(url)
        if res is True:
            break
        time.sleep(4)
    print()
    if res is not True:
        print(f'Адрес пока не отвечает: {res}\nПодождите 5 минут. Потом введите: sudo nurgul status')
    status()


def update():
    if subprocess.run(['systemctl', 'start', 'nurgul-update.service']).returncode:
        log = run('journalctl', '-u', 'nurgul-update.service', '-n', '6', '-o', 'cat', '--no-pager', check=False)
        stop('Загрузка не удалась.\n' + log)


def lid():
    r = run('systemd-analyze', 'cat-config', 'systemd/logind.conf', check=False)
    v = dict(re.findall(r'^\s*(HandleLidSwitch\w*)\s*=\s*(\S+)', r, re.M))
    return v.get('HandleLidSwitchExternalPower', v.get('HandleLidSwitch', 'suspend'))


def status():
    host = ts_ready()
    port, public = ours(ts_json('serve', 'status'))
    if not port:
        stop('Приложение не стоит. Введите: sudo nurgul install')
    res = answer(f'https://{host}:{port}/{APP}/')
    timer = run('systemctl', 'is-active', 'nurgul-update.timer', check=False).strip() == 'active'
    print('ГОТОВО' if res is True else 'НЕ ОТВЕЧАЕТ: ' + str(res))
    print(f'Адрес:      https://{host}:{port}/')
    print('Доступ:     ' + ('ОТКРЫТ ДЛЯ ВСЕХ' if public else 'только ваша сеть Tailscale'))
    print('Обновление: ' + ('само, каждые 30 минут' if timer else 'выключено'))
    print('Данные:     Supabase, не этот сервер')
    if lid() != 'ignore':
        print('Внимание:   ноутбук может уснуть с закрытой крышкой. Не закрывайте крышку.')


def remove():
    port, _ = ours(ts_json('serve', 'status')) if shutil.which('tailscale') else (None, False)
    if port:
        run('tailscale', 'serve', f'--https={port}', 'off')
    run('systemctl', 'disable', '--now', 'nurgul-update.timer', check=False)
    run('systemctl', 'stop', 'nurgul-update.service', check=False)
    for p in (UNIT + '.service', UNIT + '.timer'):
        if os.path.exists(p):
            os.unlink(p)
    run('systemctl', 'daemon-reload')
    real = os.path.realpath(STATE)
    if real in ('/var/lib/home-apps', '/var/lib/private/home-apps') and os.path.isdir(real):
        shutil.rmtree(real)
    if os.path.islink(STATE):
        os.unlink(STATE)
    if os.path.exists(BIN):
        os.unlink(BIN)
    print('Приложение убрано. Другие сайты сервера не изменены. Данные в Supabase на месте.')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace', line_buffering=True)
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'status'
    todo = {'install': install, 'status': status, 'remove': remove, 'fetch': fetch,
            'update': lambda: (update(), status())}.get(cmd)
    if not todo:
        stop('Команды: install, status, update, remove')
    if cmd != 'fetch' and os.geteuid():
        stop('Введите команду с sudo: sudo nurgul ' + cmd)
    todo()
