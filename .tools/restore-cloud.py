# restore Astra cloud data. run from Desktop\Astra. the current cloud copy is always saved to .backup first.
#   python .tools/restore-cloud.py list <key>                  versions kept by the server for one key
#   python .tools/restore-cloud.py snaps                       daily server snapshots
#   python .tools/restore-cloud.py version <key> <n>           put back version n of <key> (from list)
#   python .tools/restore-cloud.py snap <YYYY-MM-DD> [keys..]   put back keys (default: all) from a daily snapshot
#   python .tools/restore-cloud.py file <dump.json> [keys..]    put back keys from a backup-cloud.py dump
import json,urllib.request,time,sys,os
c=json.load(open('sync.config.json'));H={'Authorization':'Bearer '+c['token']};U=c['url']+'/api/sync'
get=lambda q:json.load(urllib.request.urlopen(urllib.request.Request(U+'?'+q,headers=H),timeout=60))
a=sys.argv[1:]
if a[0]=='list':
  for i,v in enumerate(get('hist='+a[1])['versions']):print(i,time.strftime('%m-%d %H:%M:%S',time.localtime(v['t']/1000)),v['dev'],'items',v['n'],'chars',v['len'])
  sys.exit()
if a[0]=='snaps':print(*get('snaps=1')['days'],sep='\n');sys.exit()
if a[0]=='version':src={a[1]:get('hist='+a[1]+'&full=1')['versions'][int(a[2])]};keys=[a[1]]
elif a[0]=='snap':src=get('snap='+a[1])['docs'];keys=a[2:] or list(src)
elif a[0]=='file':src=json.load(open(a[1],encoding='utf8'))['docs'];keys=a[2:] or list(src)
else:sys.exit(__doc__)
cur=get('since=0');os.makedirs('.backup',exist_ok=True)
fn=time.strftime('.backup/sync-all.pre-restore-%Y%m%d-%H%M%S.json');open(fn,'w',encoding='utf8').write(json.dumps(cur,ensure_ascii=False));print('saved current cloud copy to',fn)
t=int(time.time()*1000)
docs=[{'k':k,'t':max(t,cur['times'].get(k,0)+1),'dev':'restore','s':src[k]['s'],'force':True} for k in keys if k in src]
r=urllib.request.Request(U,data=json.dumps({'docs':docs}).encode(),headers={**H,'Content-Type':'application/json'},method='POST')
print(json.load(urllib.request.urlopen(r,timeout=60))['results'])
