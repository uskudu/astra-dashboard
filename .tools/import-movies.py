# one-shot: Desktop\movies.txt -> S.watch.movies via /api/sync, deduped by title+year, backup first
import json,urllib.request,time,re,hashlib
c=json.load(open('sync.config.json'));H={'Authorization':'Bearer '+c['token']};U='https://astra.rabulaysov.ru/api/sync'
d=json.load(urllib.request.urlopen(urllib.request.Request(U+'?since=0',headers=H)))
doc=d['docs']['watch'];ts=int(time.time())
open(f'.backup/watch-doc.pre-import-{ts}.json','w',encoding='utf8').write(json.dumps(doc,ensure_ascii=False))
w=json.loads(doc['s']);k=lambda t,y:(t.lower().replace('ё','е').strip(),y)
have={k(m['title'],m.get('year')):m for m in w['movies']};sec=None;new=[];now=int(time.time()*1000);n0=len(w['movies'])
for ln in open('../movies.txt',encoding='utf8'):
  ln=ln.strip()
  if not ln: continue
  if ln.lower().startswith('смотрел'): sec='watched';continue
  if ln.lower().startswith('хочу'): sec='watchlist';continue
  m=re.match(r'^(.*\S)\s+(\d{4})$',ln);t,y=(m.group(1),int(m.group(2))) if m else (ln,None)
  kk=k(t,y)
  if kk in have:
    if sec=='watched' and have[kk]['status']=='watchlist' and have[kk] in new: have[kk]['status']='watched'
    continue
  it={'id':'mv'+hashlib.md5(('%s|%s'%kk).encode()).hexdigest()[:8],'title':t,'status':sec,'rating':0,'notes':'','year':y or '','date':'','added':now-len(new)}
  have[kk]=it;new.append(it)
w['movies']+=new
print('existing',n0,'added',len(new),{s:sum(1 for x in new if x['status']==s) for s in('watched','watchlist')})
body=json.dumps({'docs':[{'k':'watch','t':max(now,doc['t']+1),'dev':'claude','s':json.dumps(w,ensure_ascii=False,separators=(',',':'))}]}).encode()
print(json.load(urllib.request.urlopen(urllib.request.Request(U,data=body,headers={**H,'Content-Type':'application/json'},method='POST'))))
