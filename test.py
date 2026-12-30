import importlib.util, json, os, shutil, subprocess, sys, time, urllib.request
sys.stdout.reconfigure(line_buffering=True)
def load(p, name):
    sp = importlib.util.spec_from_file_location(name, p); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); m.answer = lambda u: True if m.healthy(20) else 'нет'; return m
old = '/tmp/old.py'; urllib.request.urlretrieve('https://raw.githubusercontent.com/woodlasercutshop/NurgulCleaningAlmaty/0e81aff/nurgul.py', old)
o = load(old, 'o'); o.RAW = o.RAW.replace('/home-server/', '/0e81aff/')
print('=== старая установка'); o.install('87001112244', '87001112233')
u = o.sql('select count(*) from nurgul.users;'); print('людей:', u)
print('=== новая поверх'); n = load(os.path.abspath('nurgul.py'), 'n'); n.RAW = n.RAW.replace('/home-server/', '/home-test/'); n.install()
print('людей после:', n.sql('select count(*) from nurgul.users;'))
print('=== новая версия приложения'); cur = os.path.realpath(n.LIB + '/srv/current')
for f in ('core.mjs', 'schema.sql'): shutil.copy('new/' + f, cur + '/' + f)
n.run('systemctl', 'restart', 'nurgul.service'); print('работает:', n.healthy())
ask = lambda a, p=None, t=None: json.loads(subprocess.run(['curl', '-s', '--unix-socket', n.SOCK, 'http://x/', '-d', json.dumps({'a': a, 'p': p or {}, 't': t})], capture_output=True, text=True).stdout)
print('ключ:', len(ask('push_key').get('pub') or ''))
# устройство с настоящим адресом Google: ответ службы виден в журнале
import hashlib; tok = 'x' * 40; sid = hashlib.sha256(tok.encode()).hexdigest(); uid = n.sql("select id from nurgul.users where role = 'developer';")
n.sql("insert into nurgul.sessions(id, user_id, till) values (:'s', :'u', now() + interval '1 day'); update nurgul.users set data = data || '{\"pass\":\"x\"}' where id = :'u';", s=sid, u=uid)
print('вход:', ask('push_key', t=tok).get('error'), ask('tick', t=tok).get('user', {}).get('role'))
print('запись:', ask('push_save', {'kind': 'web', 'lang': 'ru', 'sub': {'endpoint': 'https://fcm.googleapis.com/fcm/send/test', 'keys': {'p256dh': 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', 'auth': 'tBHItJI5svbpez7KI4CCXg'}}}, tok))
print('проверка:', ask('c_test', t=tok)); time.sleep(3)
print('запрещено базе и файлам:', subprocess.run(['nsenter', '-t', n.run('systemctl', 'show', 'nurgul-push', '-p', 'MainPID', '--value').strip(), '-m', '--', 'ls', '/run/postgresql', '/var/lib/nurgul'], capture_output=True, text=True).stderr.strip()[:300])
subprocess.run('systemctl status nurgul nurgul-push --no-pager -l; journalctl -u nurgul -u nurgul-push --no-pager -n 20 -o cat', shell=True); n.status(); print('=== повторная установка'); n.install(); print('=== копия и восстановление'); n.restore(); print('=== удаление'); n.remove(); print('служб нет:', not os.path.exists('/etc/systemd/system/nurgul-push.service'))
