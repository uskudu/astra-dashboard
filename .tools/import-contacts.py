# one-shot: vCard file -> S.people (Rolodex) names only, deduped by name, backup first. usage: python import-contacts.py <file.vcf> [--dry]
import json,urllib.request,time,re,hashlib,sys
c=json.load(open('sync.config.json'));H={'Authorization':'Bearer '+c['token']};U='https://astra.rabulaysov.ru/api/sync'
raw=open(sys.argv[1],encoding='utf8').read().replace('\r\n','\n');raw=re.sub(r'\n[ \t]','',raw)
un=lambda s:re.sub(r'\\(.)',lambda m:'\n' if m.group(1) in'nN' else m.group(1),s).strip()
names=[]
for card in raw.split('BEGIN:VCARD')[1:]:
  fn=n=''
  for ln in card.split('\n'):
    if re.match(r'^(item\d+\.)?FN[;:]',ln,re.I): fn=un(ln.split(':',1)[1])
    elif re.match(r'^N[;:]',ln,re.I): n=' '.join(un(x) for x in reversed(ln.split(':',1)[1].split(';')[:2]) if x.strip())
  nm=re.sub(r'\s+',' ',fn or n).strip()
  if nm: names.append(nm)
d=json.load(urllib.request.urlopen(urllib.request.Request(U+'?since=0',headers=H)))
doc=d['docs']['people'];ts=int(time.time())
open(f'.backup/people-doc.pre-import-{ts}.json','w',encoding='utf8').write(json.dumps(doc,ensure_ascii=False))
P=json.loads(doc['s']);k=lambda s:' '.join(sorted(s.lower().replace('ё','е').split()))
have={k(p['name']) for p in P};new=[];now=int(time.time()*1000)
for nm in names:
  kk=k(nm)
  if kk in have: continue
  have.add(kk)
  new.append({'id':'vc'+hashlib.md5(kk.encode()).hexdigest()[:7],'name':nm,'does':'','met':'','metDate':'','bday':'','last':'','interests':[],'projects':[],'links':[],'notes':'','promises':[],'meets':[],'added':now-len(new)})
print('cards',len(names),'existing',len(P),'added',len(new),'skipped',len(names)-len(new))
if '--dry' in sys.argv: print([x['name'] for x in new]);sys.exit()
P+=new
body=json.dumps({'docs':[{'k':'people','t':max(now,doc['t']+1),'dev':'claude','base':doc['t'],'s':json.dumps(P,ensure_ascii=False,separators=(',',':'))}]}).encode()
print(json.load(urllib.request.urlopen(urllib.request.Request(U,data=body,headers={**H,'Content-Type':'application/json'},method='POST'))))
