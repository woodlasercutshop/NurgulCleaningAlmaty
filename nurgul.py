#!/usr/bin/python3
"""Nurgul Cleaning Almaty полностью на домашнем сервере (Ubuntu + Tailscale).

  sudo nurgul install [номер разработчика] [номер администратора]
  sudo nurgul status            адрес и состояние
  sudo nurgul code НОМЕР        первый код входа, 24 часа. Никому не показывайте
  sudo nurgul update            взять новую версию сейчас
  sudo nurgul backup            сделать копию сейчас
  sudo nurgul backups           список копий
  sudo nurgul restore [копия]   вернуть данные из копии
  sudo nurgul remove            убрать приложение, данные и копии остаются

Страницы раздаёт Tailscale. Сервер приложения, база и фото работают на этом ноутбуке.
База принимает подключения только с этого ноутбука. Пароля у базы нет: доступ есть
только у системного пользователя nurgul. Другие сайты сервера программа не меняет.
"""
import builtins, datetime, hashlib, io, json, os, pwd, re, shutil, signal, socket, subprocess, sys, tarfile, time, urllib.error, urllib.request

APP = 'NurgulCleaningAlmaty'
SRC = f'https://codeload.github.com/woodlasercutshop/{APP}/tar.gz/refs/heads/main'
BIN = '/usr/local/bin/nurgul'
STATE = '/var/lib/home-apps'            # создаёт systemd, StateDirectory
WWW = STATE + '/www'
UNIT = '/etc/systemd/system/nurgul-update'
RAW = f'https://raw.githubusercontent.com/woodlasercutshop/{APP}/home-server/'
HOME_SHA = 'c629c1603e4ac05c4d47a5e20419bf8db0ff7860099109edfb964d1166449758'
PUSH_SHA = '47e8c40c09ab95813ef261334bea7947c60e60601ea62c662504347cca7501fb'
LIB, DATA, COPIES = '/usr/local/lib/nurgul', '/var/lib/nurgul', '/var/backups/nurgul'
SOCK, API = '/run/nurgul/http.sock', '/api/nurgul'
PUSH_SOCK = '/run/nurgul-push/push.sock'
KEEP = 30                               # сколько копий хранить
PORTS = (8443, 10000)                   # 443 не трогаем: там может быть другой сайт
OK_PATH = re.compile(r'^(?!server/)(?:[\w-]+/)*[\w-][\w.-]*\.(?:html|js|css|json|webmanifest|woff2|png|jpe?g|webp|avif|svg|ico|gif|mp4|txt|pdf)$')
CORE = ('server/core.mjs', 'server/schema.sql')
MAX_FILE, MAX_ALL = 6 << 20, 160 << 20
CONFIG = "// Домашний сервер. Supabase здесь не используется.\nwindow.NK = { api: '/api/nurgul' };\n".encode()

SERVICE = f"""[Unit]
Description=Nurgul Cleaning Almaty: new version from GitHub
Wants=network-online.target
After=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/bin/python3 -I {BIN} fetch
ExecStartPost=+/usr/bin/python3 -I {BIN} apply
DynamicUser=yes
StateDirectory=home-apps
UMask=0022
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateDevices=yes
CapabilityBoundingSet=
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
MemoryMax=600M
TimeoutStartSec=600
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
APP_UNIT = """[Unit]
Description=Nurgul Cleaning Almaty: application server
Wants=postgresql.service nurgul-push.service
After=postgresql.service
StartLimitIntervalSec=0

[Service]
User=nurgul
Group=nurgul
ExecStart=/usr/bin/node {LIB}/home.mjs
Environment=NODE_ENV=production NK_SOCK={SOCK} NK_FILES={DATA}/photos NK_SRV={LIB}/srv/current NK_PUSH_SOCK={PUSH_SOCK} NK_PGPORT=@PORT@
Restart=always
RestartSec=3
RuntimeDirectory=nurgul
RuntimeDirectoryMode=0750
StateDirectory=nurgul
StateDirectoryMode=0700
UMask=0077
PrivateNetwork=yes
RestrictAddressFamilies=AF_UNIX
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
RestrictSUIDSGID=yes
RestrictNamespaces=yes
LockPersonality=yes
CapabilityBoundingSet=
MemoryMax=700M

[Install]
WantedBy=multi-user.target
""".replace('{LIB}', LIB).replace('{SOCK}', SOCK).replace('{DATA}', DATA).replace('{PUSH_SOCK}', PUSH_SOCK)
# Отправка уведомлений. Только у этой программы есть выход в интернет. База, фото и копии для неё закрыты.
PUSH_UNIT = f"""[Unit]
Description=Nurgul Cleaning Almaty: notifications
StartLimitIntervalSec=0

[Service]
User=nurgul
Group=nurgul
ExecStart=/usr/bin/node {LIB}/push.mjs
Environment=NODE_ENV=production NK_PUSH_SOCK={PUSH_SOCK}
Restart=always
RestartSec=5
RuntimeDirectory=nurgul-push
RuntimeDirectoryMode=0700
UMask=0077
InaccessiblePaths=-/run/postgresql -/run/nurgul -{DATA} -{COPIES}
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX AF_NETLINK
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
RestrictSUIDSGID=yes
RestrictNamespaces=yes
LockPersonality=yes
CapabilityBoundingSet=
MemoryMax=200M

[Install]
WantedBy=multi-user.target
"""
COPY_UNIT = f"""[Unit]
Description=Nurgul Cleaning Almaty: daily copy of data
After=postgresql.service

[Service]
Type=oneshot
ExecStart=/usr/bin/python3 -I {BIN} backup
Nice=10
"""
COPY_TIMER = """[Unit]
Description=Nurgul Cleaning Almaty: daily copy of data

[Timer]
OnCalendar=*-*-* 03:20:00 Asia/Almaty
Persistent=true

[Install]
WantedBy=timers.target
"""
START = f'<!DOCTYPE html><html lang="ru"><meta charset="utf-8"><title>Nurgul Cleaning Almaty</title>' \
        f'<meta http-equiv="refresh" content="0; url={APP}/"></html>\n'


def print(*a, **k):
    try:
        builtins.print(*a, **k)
    except OSError:
        pass


def stop(text):
    print('\nСТОП. ' + text)
    sys.exit(1)


def run(*a, check=True, env=None):
    r = subprocess.run(a, stdin=subprocess.DEVNULL, capture_output=True, text=True, env={**os.environ, **(env or {})})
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
            if not m.isreg() or not (OK_PATH.match(name) or name in CORE):
                continue
            total += m.size
            if m.size > MAX_FILE or total > MAX_ALL:
                raise SystemExit('Файл слишком большой: ' + name)
            files[name] = t.extractfile(m).read()
    need = ('index.html', 'config.js', 'sw.js', 'manifest.webmanifest', 'js/app.js', 'js/protect.js', 'css/app.css', *CORE)
    bad = [n for n in need if not files.get(n)]
    if bad:
        raise SystemExit('В новой версии нет файлов: ' + ', '.join(bad) + '. Старая версия осталась.')
    if b'<script src="js/protect.js">' not in files['index.html']:
        raise SystemExit('В новой версии нет защиты от копирования. Старая версия осталась.')
    core = {n: files.pop(n) for n in CORE}
    files['config.js'] = CONFIG
    ver = time.strftime('%Y%m%d-%H%M%S', time.gmtime())
    for top, part in ((f'{WWW}/.v/{ver}', files), (f'{STATE}/srv/{ver}', {n[7:]: v for n, v in core.items()})):
        shutil.rmtree(top, ignore_errors=True)
        for name, body in part.items():
            p = f'{top}/{name}'
            os.makedirs(os.path.dirname(p), exist_ok=True)
            with open(p, 'wb') as f:
                f.write(body)
    with open(WWW + '/index.html', 'w') as f:
        f.write(START)
    with open(tag_file, 'w') as f:
        f.write(new)
    with open(STATE + '/next', 'w') as f:
        f.write(ver)
    print(f'Загружена версия {ver}. Файлов: {len(files) + len(core)}.')


def point(link, target):
    """Заменяет ссылку без перерыва."""
    tmp = link + '.new'
    if os.path.lexists(tmp):
        os.unlink(tmp)
    os.symlink(target, tmp)
    os.replace(tmp, link)


def http(method='GET', body=b''):
    """Запрос к серверу приложения через файл-сокет."""
    try:
        with socket.socket(socket.AF_UNIX) as c:
            c.settimeout(20)
            c.connect(SOCK)
            c.sendall(f'{method} / HTTP/1.1\r\nHost: home\r\nConnection: close\r\nContent-Type: application/json\r\n'
                      f'Content-Length: {len(body)}\r\n\r\n'.encode() + body)
            out = b''
            while d := c.recv(65536):
                out += d
        return out if out.startswith(b'HTTP/1.1 200') else b''
    except OSError:
        return b''


def healthy(wait=60):
    end = time.time() + wait
    while time.time() < end:
        if b'"ok":true' in http() and b'"services"' in http('POST', b'{"a":"catalog","p":{}}'):
            return True
        if run('systemctl', 'show', 'nurgul.service', '-p', 'NRestarts', '--value', check=False).strip() not in ('', '0', '1'):
            return False                # сервер падает снова и снова
        time.sleep(1)
    return False


def apply():
    """Ставит загруженную версию: сервер, база, страницы. Если сервер не отвечает, возвращает старую версию."""
    if not os.path.exists(STATE + '/next') or not os.path.exists(LIB + '/home.mjs'):
        return
    ver = open(STATE + '/next').read().strip()
    if not re.fullmatch(r'\d{8}-\d{6}', ver):
        raise SystemExit('Неверный номер версии.')
    srv, cur = LIB + '/srv', LIB + '/srv/current'
    old = os.readlink(cur) if os.path.islink(cur) else ''
    if old == ver and os.path.lexists(f'{WWW}/{APP}') and os.readlink(f'{WWW}/{APP}') == f'.v/{ver}':
        return
    os.makedirs(srv, exist_ok=True)
    if old != ver:
        shutil.rmtree(f'{srv}/{ver}', ignore_errors=True)
        shutil.copytree(f'{STATE}/srv/{ver}', f'{srv}/{ver}')
        same = old and open(f'{srv}/{old}/schema.sql', 'rb').read() == open(f'{srv}/{ver}/schema.sql', 'rb').read()
        if old and not same:
            backup('до обновления')
        point(cur, ver)
    run('systemctl', 'restart', 'nurgul.service')
    if not healthy():
        log = run('journalctl', '-u', 'nurgul.service', '-n', '8', '-o', 'cat', '--no-pager', check=False)
        if old and old != ver:
            point(cur, old)
            run('systemctl', 'restart', 'nurgul.service')
            shutil.rmtree(f'{srv}/{ver}', ignore_errors=True)
            os.unlink(STATE + '/next')
            raise SystemExit(f'Новая версия не работает. Вернул старую.\n{log}')
        raise SystemExit(f'Сервер приложения не отвечает.\n{log}')
    point(f'{WWW}/{APP}', f'.v/{ver}')  # ссылка внутри папки www
    for d in (WWW + '/.v', STATE + '/srv', srv):
        names = sorted(x for x in os.listdir(d) if re.fullmatch(r'\d{8}-\d{6}', x))
        for x in names[:-2]:
            if x != ver:
                shutil.rmtree(f'{d}/{x}', ignore_errors=True)
    print(f'Версия {ver} работает.')


# ---------- база и копии ----------
def pg_port():
    """Порт запущенной базы Ubuntu. Основной порт 5432 берём первым."""
    rows = [r.split() for r in run('pg_lsclusters', '-h', check=False).splitlines()]
    ports = sorted((int(r[2]) for r in rows if len(r) > 3 and r[3].startswith('online')), key=lambda p: (p != 5432, p))
    return ports[0] if ports else None


def unit_port():
    m = re.search(r'NK_PGPORT=(\d+)', open('/etc/systemd/system/nurgul.service').read()) if os.path.exists('/etc/systemd/system/nurgul.service') else None
    return m.group(1) if m else stop('Приложение не стоит. Введите: sudo nurgul install')


def as_user(user, *a, **k):
    return subprocess.run(['runuser', '-u', user, '--', *a], cwd='/', capture_output=True, **k)


def sql(text, user='nurgul', db='nurgul', port=None, **v):
    """Запрос к базе. Значения идут отдельно от текста запроса."""
    args = [x for k, val in v.items() for x in ('-v', f'{k}={val}')]
    r = as_user(user, 'psql', '-XqAt', '-p', str(port or unit_port()), '-d', db, '-v', 'ON_ERROR_STOP=1', *args, '-f', '-', input=text.encode())
    if r.returncode:
        err = re.sub(r'^.*?ERROR:\s*', '', r.stderr.decode(errors='replace').strip(), flags=re.S).splitlines()
        stop('База: ' + (err[0] if err else 'ошибка'))
    return r.stdout.decode().strip()


def phone(t):
    d = re.sub(r'\D', '', t)
    d = '7' + d[-10:] if len(d) in (10, 11) and (len(d) == 10 or d[0] in '78') else ''
    return d or stop('Проверьте номер телефона: ' + t)


def link_tree(a, b):
    """Копия папки фото. Фото не меняются, поэтому копия не занимает место второй раз."""
    def one(x, y):
        try:
            os.link(x, y)
        except OSError:
            shutil.copy2(x, y)
    shutil.copytree(a, b, copy_function=one, ignore=shutil.ignore_patterns('*.tmp'))


def backup(why=''):
    os.makedirs(COPIES, exist_ok=True)
    os.chmod(COPIES, 0o700)
    while True:
        name = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5))).strftime('%Y-%m-%d_%H-%M-%S')
        if not os.path.exists(f'{COPIES}/{name}') and not os.path.exists(f'{COPIES}/.{name}'):
            break
        time.sleep(0.3)
    tmp, port = f'{COPIES}/.{name}', unit_port()
    os.mkdir(tmp, 0o700)
    os.umask(0o077)
    with open(tmp + '/base.dump', 'wb') as f:
        r = subprocess.run(['runuser', '-u', 'nurgul', '--', 'pg_dump', '-p', port, '-d', 'nurgul', '-Fc'], cwd='/', stdout=f, stderr=subprocess.PIPE)
        f.flush()
        os.fsync(f.fileno())
    ok = r.returncode == 0 and subprocess.run(['pg_restore', '-l', tmp + '/base.dump'], capture_output=True).returncode == 0
    if not ok:
        shutil.rmtree(tmp)
        stop('Копия не сделана: ' + r.stderr.decode(errors='replace')[-300:])
    if os.path.isdir(DATA + '/photos'):
        link_tree(DATA + '/photos', tmp + '/photos')
    if why:
        open(tmp + '/why.txt', 'w').write(why)
    os.rename(tmp, f'{COPIES}/{name}')
    for x in copies()[KEEP:]:
        shutil.rmtree(f'{COPIES}/{x}')
    os.umask(0o022)
    print(f'Копия готова: {name}')
    return name


def copies():
    """Готовые копии, новые первыми."""
    return sorted((x for x in (os.listdir(COPIES) if os.path.isdir(COPIES) else []) if re.fullmatch(r'\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d', x)), reverse=True)


def backups():
    for x in copies() or stop('Копий ещё нет. Введите: sudo nurgul backup'):
        why = open(f'{COPIES}/{x}/why.txt').read() if os.path.exists(f'{COPIES}/{x}/why.txt') else ''
        print(f'{x}  {os.path.getsize(f"{COPIES}/{x}/base.dump") / 1024:.0f} КБ  {why}'.rstrip())


def restore(which=''):
    port = unit_port()
    src = which if which.startswith('/') else f'{COPIES}/{which or (copies() or [stop("Копий нет.")])[0]}'
    if not os.path.isfile(src + '/base.dump'):
        stop('Нет такой копии. Введите: sudo nurgul backups')
    print('1/4 Сохраняю нынешние данные')
    backup('до восстановления')
    print('2/4 Читаю копию ' + os.path.basename(src))
    sql('drop database if exists nurgul_new;', 'postgres', 'postgres', port)
    sql('create database nurgul_new owner nurgul template template0;', 'postgres', 'postgres', port)
    with open(src + '/base.dump', 'rb') as f:
        r = subprocess.run(['runuser', '-u', 'nurgul', '--', 'pg_restore', '-p', port, '-d', 'nurgul_new', '--no-owner', '--exit-on-error'], cwd='/', stdin=f, capture_output=True)
    if r.returncode:
        sql('drop database if exists nurgul_new;', 'postgres', 'postgres', port)
        stop('Копия не читается. Данные не изменены.\n' + r.stderr.decode(errors='replace')[-300:])
    new = DATA + '/photos.new'
    shutil.rmtree(new, ignore_errors=True)
    if os.path.isdir(src + '/photos'):
        link_tree(src + '/photos', new)
    else:
        os.mkdir(new)
    u = pwd.getpwnam('nurgul')
    for d, _, names in os.walk(new):
        for p in (d, *(os.path.join(d, n) for n in names)):
            os.chown(p, u.pw_uid, u.pw_gid)
    print('3/4 Меняю данные')
    run('systemctl', 'stop', 'nurgul.service')
    sql("select pg_terminate_backend(pid) from pg_stat_activity where datname = 'nurgul';", 'postgres', 'postgres', port)
    sql('drop database if exists nurgul_old;', 'postgres', 'postgres', port)
    sql('begin; alter database nurgul rename to nurgul_old; alter database nurgul_new rename to nurgul; commit;', 'postgres', 'postgres', port)
    sql('revoke all on database nurgul from public;', 'postgres', 'postgres', port)
    if os.path.isdir(DATA + '/photos'):
        shutil.rmtree(DATA + '/photos')
    os.rename(new, DATA + '/photos')
    print('4/4 Запускаю сервер')
    run('systemctl', 'start', 'nurgul.service')
    if not healthy():
        stop('Сервер не отвечает после восстановления. Пришлите снимок этого текста.')
    sql('drop database if exists nurgul_old;', 'postgres', 'postgres', port)
    print('ГОТОВО. Данные восстановлены.')


def packages():
    """Ставит базу и Node.js из Ubuntu, если их ещё нет."""
    need = []
    if not shutil.which('pg_lsclusters') or not pg_port():
        need.append('postgresql')
    v = run('/usr/bin/node', '--version', check=False) if os.path.exists('/usr/bin/node') else ''
    if not v:
        need.append('nodejs')
    if need:
        print('    Ставлю из Ubuntu: ' + ', '.join(need) + '. Это занимает несколько минут.', flush=True)
        env = {'DEBIAN_FRONTEND': 'noninteractive', 'NEEDRESTART_SUSPEND': '1', 'LC_ALL': 'C.UTF-8'}
        lock = ('-o', 'DPkg::Lock::Timeout=600', '-qq')
        run('dpkg', '--configure', '-a', env=env, check=False)
        run('apt-get', *lock, 'update', env=env, check=False)
        run('apt-get', *lock, 'install', '-y', '--no-install-recommends', *need, env=env)
    v = run('/usr/bin/node', '--version')
    if int(re.match(r'v(\d+)', v).group(1)) < 20:
        stop('Нужен Node.js 20 или новее. На сервере стоит ' + v.strip())
    for _ in range(30):
        if pg_port():
            return pg_port()
        time.sleep(1)
    stop('База PostgreSQL не запустилась. Пришлите снимок ответа команды: pg_lsclusters')


def base(port):
    """Системный пользователь, роль и база. Повторный запуск ничего не портит."""
    try:
        pwd.getpwnam('nurgul')
    except KeyError:
        run('useradd', '--system', '--user-group', '--no-create-home', '--home-dir', DATA, '--shell', '/usr/sbin/nologin', 'nurgul')
    q = lambda t: sql(t, 'postgres', 'postgres', port)
    if not q("select 1 from pg_roles where rolname = 'nurgul';"):
        q('create role nurgul login;')
    if not q("select 1 from pg_database where datname = 'nurgul';"):
        q("create database nurgul owner nurgul encoding 'UTF8' template template0;")
    q('revoke all on database nurgul from public;')


def add_boss(role, num, title):
    num = phone(num)
    if not sql("select 1 from nurgul.users where phone = :'p';", p=num):
        sql("select nurgul.add_boss(:'r', :'p', :'n');", r=role, p=num, n=title)
        print(f'    {title}: +{num}')


def code(num=''):
    c = sql("select nurgul.first_code(:'p');", p=phone(num))
    print('Код первого входа: ' + c)
    print('Код действует 24 часа. Введите код сами на странице входа.')
    print('Не отправляйте снимок этого экрана.')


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


def api_open(port):
    for hp, web in (ts_json('serve', 'status').get('Web') or {}).items():
        if hp.endswith(f':{port}') and (web.get('Handlers') or {}).get(API, {}).get('Proxy') == 'unix:' + SOCK:
            return True
    return False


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
            if b'js/protect.js' not in r.read(100000):
                return 'страница не та'
        q = urllib.request.Request(url.replace(f'/{APP}/', API), b'{"a":"catalog","p":{}}', {'Content-Type': 'application/json'})
        with urllib.request.urlopen(q, timeout=20) as r:
            return b'"services"' in r.read(3 << 20) or 'сервер приложения не отвечает'
    except Exception as e:
        return str(e)


# ---------- команды ----------
def install(dev='', adm=''):
    dev, adm = dev and phone(dev), adm and phone(adm)
    print('1/6 Проверяю Tailscale')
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
    print('2/6 Готовлю программы', flush=True)
    if os.path.realpath(__file__) != BIN:
        shutil.copyfile(__file__, BIN)
    os.chmod(BIN, 0o755)
    db = packages()
    print('3/6 Готовлю базу')
    base(db)
    os.makedirs(LIB, exist_ok=True)
    for name, sha in (('home.mjs', HOME_SHA), ('push.mjs', PUSH_SHA)):
        p = f'{LIB}/{name}'
        if os.path.exists(p) and hashlib.sha256(open(p, 'rb').read()).hexdigest() == sha:
            continue
        try:
            with urllib.request.urlopen(RAW + name, timeout=60) as r:
                body = r.read(MAX_FILE)
        except OSError as e:
            stop(f'GitHub не отвечает: {e}. Повторите команду позже.')
        if hashlib.sha256(body).hexdigest() != sha:
            stop('Файл сервера не совпал с проверенным. Повторите команду через 10 минут.')
        with open(p + '.new', 'wb') as f:
            f.write(body)
        os.replace(p + '.new', p)
    for name, text in (('nurgul-update.service', SERVICE), ('nurgul-update.timer', TIMER), ('nurgul.service', APP_UNIT.replace('@PORT@', str(db))), ('nurgul-push.service', PUSH_UNIT),
                       ('nurgul-copy.service', COPY_UNIT), ('nurgul-copy.timer', COPY_TIMER)):
        with open('/etc/systemd/system/' + name, 'w') as f:
            f.write(text)
        os.chmod('/etc/systemd/system/' + name, 0o644)
    run('systemctl', 'daemon-reload')
    print('4/6 Ставлю приложение с GitHub', flush=True)
    if not os.path.exists(LIB + '/srv/current') and os.path.exists(STATE + '/etag'):
        os.unlink(STATE + '/etag')       # первая версия хранила только страницы
    run('systemctl', 'enable', 'nurgul-push.service', 'nurgul.service')
    run('systemctl', 'restart', 'nurgul-push.service')
    if os.path.exists(LIB + '/srv/current'):
        run('systemctl', 'restart', 'nurgul.service')
    update()
    if not healthy():
        stop('Сервер приложения не отвечает. Введите: sudo journalctl -u nurgul -n 20 --no-pager')
    if dev:
        add_boss('developer', dev, 'Разработчик')
    if adm:
        add_boss('admin', adm, 'Администратор')
    run('systemctl', 'enable', '--now', 'nurgul-update.timer', 'nurgul-copy.timer')
    backup('после установки')
    print(f'5/6 Открываю адрес внутри Tailscale, порт {port}')
    if not ours(cfg)[0]:
        print('    Если появится ссылка, откройте её и включите HTTPS.', flush=True)
        r = subprocess.run(['tailscale', 'serve', '--bg', '--yes', f'--https={port}', WWW], stdin=subprocess.DEVNULL)
        if r.returncode or ours(ts_json('serve', 'status'))[0] != port:
            stop('Адрес не открыт. Если выше есть ссылка, включите HTTPS по ней.\n'
                 'Потом введите: sudo nurgul install. Если ссылки нет, пришлите снимок.')
    if not api_open(port):
        public = ours(ts_json('serve', 'status'))[1]
        run('tailscale', 'funnel' if public else 'serve', '--bg', '--yes', f'--https={port}', '--set-path=' + API, 'unix:' + SOCK)
        if not api_open(port):
            stop('Tailscale не открыл сервер приложения. Пришлите снимок этого текста.')
    print('6/6 Проверяю адрес. Первый раз это занимает до двух минут', flush=True)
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
    last = (copies() or ['нет'])[0].replace('_', ' ').replace('-', ':', 9)
    last = re.sub(r'^(\d+):(\d+):(\d+) (\d+):(\d+):\d+$', r'\3.\2.\1 \4:\5', last)
    print('Уведомления: ' + ('приходят при закрытом приложении' if run('systemctl', 'is-active', 'nurgul-push.service', check=False).strip() == 'active' else 'не отправляются. Введите: sudo nurgul install'))
    print('Данные:     этот ноутбук, без Supabase')
    print('Копия:      каждый день, последняя ' + last)
    n = sql("select count(*) from nurgul.users where role in ('developer', 'admin') and data ? 'pass';")
    if n == '0':
        print('Вход:       пароля разработчика ещё нет. Введите: sudo nurgul code НОМЕР')
    if lid() != 'ignore':
        print('Внимание:   ноутбук может уснуть с закрытой крышкой. Не закрывайте крышку.')


def remove():
    if os.path.exists('/etc/systemd/system/nurgul.service') and pg_port():
        backup('до удаления')
    port, _ = ours(ts_json('serve', 'status')) if shutil.which('tailscale') else (None, False)
    if port:
        if api_open(port):
            run('tailscale', 'serve', f'--https={port}', '--set-path=' + API, 'off')
        run('tailscale', 'serve', f'--https={port}', 'off')
    for u in ('nurgul-update.timer', 'nurgul-copy.timer', 'nurgul-update.service', 'nurgul.service', 'nurgul-push.service'):
        run('systemctl', 'disable', '--now', u, check=False)
    for u in ('nurgul-update.service', 'nurgul-update.timer', 'nurgul-copy.service', 'nurgul-copy.timer', 'nurgul.service', 'nurgul-push.service'):
        if os.path.exists('/etc/systemd/system/' + u):
            os.unlink('/etc/systemd/system/' + u)
    run('systemctl', 'daemon-reload')
    real = os.path.realpath(STATE)
    if real in ('/var/lib/home-apps', '/var/lib/private/home-apps') and os.path.isdir(real):
        shutil.rmtree(real)
    if os.path.islink(STATE):
        os.unlink(STATE)
    shutil.rmtree('/usr/local/lib/nurgul', ignore_errors=True)
    if os.path.exists(BIN):
        os.unlink(BIN)
    print('Приложение убрано. Другие сайты сервера не изменены.')
    print(f'Данные остались: база nurgul, фото в {DATA}, копии в {COPIES}.')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace', line_buffering=True)
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'status'
    todo = {'install': install, 'status': status, 'remove': remove, 'fetch': fetch, 'apply': apply, 'code': code,
            'backup': backup, 'backups': backups, 'restore': restore, 'update': lambda: (update(), status())}.get(cmd)
    if not todo:
        stop('Команды: install, status, code, update, backup, backups, restore, remove')
    if cmd != 'fetch' and os.geteuid():
        stop('Введите команду с sudo: sudo nurgul ' + cmd)
    os.umask(0o022)
    signal.signal(signal.SIGHUP, signal.SIG_IGN)  # связь с телефоном прервалась: работа идёт дальше
    todo(*sys.argv[2:4])
