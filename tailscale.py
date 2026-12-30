#!/usr/bin/python3
import json, sys, os
F = '/tmp/ts.json'; a = sys.argv[1:]; s = json.load(open(F)) if os.path.exists(F) else {'Web': {}, 'TCP': {}, 'AllowFunnel': {}}
if a[0] == 'status': print(json.dumps({'BackendState': 'Running', 'Self': {'DNSName': 'localhost.'}}))
elif a[:2] == ['serve', 'status']: print(json.dumps(s))
else:
    p = next(x for x in a if x.startswith('--https=')).split('=')[1]; path = next((x.split('=')[1] for x in a if x.startswith('--set-path=')), '/'); h = s['Web'].setdefault('localhost:' + p, {'Handlers': {}})['Handlers']
    h[path] = {'Proxy': a[-1]} if a[-1].startswith('unix:') else {'Path': a[-1]}; json.dump(s, open(F, 'w'))
