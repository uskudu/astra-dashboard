# move one Astra task card to a column via /api/sync, after backing up the tasks doc
import json,urllib.request,time,sys
cid,col=sys.argv[1],sys.argv[2]
c=json.load(open('sync.config.json'));H={'Authorization':'Bearer '+c['token']}
U='https://astra.rabulaysov.ru/api/sync'
d=json.load(urllib.request.urlopen(urllib.request.Request(U+'?since=0',headers=H)))
doc=d['docs']['tasks'];ts=int(time.time())
open(f'.backup/tasks-doc.pre-move-{cid}-{ts}.json','w',encoding='utf8').write(json.dumps(doc,ensure_ascii=False))
tl=json.loads(doc['s']);n=len(tl)
t=[x for x in tl if x.get('id')==cid][0];t['col']=col
assert len(tl)==n
now=max(int(time.time()*1000),doc['t']+1)
body=json.dumps({'docs':[{'k':'tasks','t':now,'dev':'claude','s':json.dumps(tl,ensure_ascii=False,separators=(',',':'))}]}).encode()
r=urllib.request.Request(U,data=body,headers={**H,'Content-Type':'application/json'},method='POST')
print(json.load(urllib.request.urlopen(r)), n)
