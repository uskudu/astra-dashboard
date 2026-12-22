# dump the whole Astra cloud copy (Redis) to Astra\.backup\cloud\YYYY-MM-DD_HHMM.json; keeps the newest 60 files
# run from Desktop\Astra: python .tools/backup-cloud.py
import json,urllib.request,time,os,glob,sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
def log(m):
  os.makedirs('.backup/cloud',exist_ok=True);open('.backup/cloud/backup.log','a',encoding='utf8').write(time.strftime('%Y-%m-%d %H:%M ')+m+'\n')
try:
  c=json.load(open('sync.config.json'));H={'Authorization':'Bearer '+c['token']}
  d=json.load(urllib.request.urlopen(urllib.request.Request(c['url']+'/api/sync?since=0',headers=H),timeout=60))
  os.makedirs('.backup/cloud',exist_ok=True)
  fn=time.strftime('.backup/cloud/%Y-%m-%d_%H%M.json')
  open(fn,'w',encoding='utf8').write(json.dumps(d,ensure_ascii=False))
  for old in sorted(glob.glob('.backup/cloud/*.json'))[:-60]:os.remove(old)
  log(f"ok {fn} {len(d.get('docs',{}))} keys");print(fn,len(d.get('docs',{})),'keys')
except Exception as e:
  log('FAILED '+repr(e));sys.exit(1)
