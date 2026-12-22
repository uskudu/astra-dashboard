/* Astra · Pipelines
   One page, many pipelines (one per project), switched with a segmented control like Sports.
   Each pipeline: kanban (custom columns, priority, tags, deadline, checklist, drag and drop), calendar, quick notes, linked tasks.
   Work pipelines add: content plan, salary, required work volume, followers and views, each with a projection; Compare puts all work pipelines side by side.
   State: S.pipes (synced like every other top-level key, merged by id). The old Content pipeline (S.pipeline) and calendar (S.posts)
   are copied into a Work pipeline "Content" once, after a backup; the old keys are left untouched, and S.plMig remembers what was copied.
   Loaded after index.html's main script; its source is evaluated inside that block through window.__astraIn, like whoop-lab.js. */
(window.__astraIn||(()=>console.error('Pipelines: Astra bridge missing')))('('+(()=>{
'use strict';

/* ================= constants ================= */
const COLORS=['#f5a524','#7aa2ff','#4ade80','#f472b6','#38d3c0','#a78bfa','#fb923c','#f87171'];
const ICONS=['pipe','star','focus','tasks','goals','notes','cal','book','gym','wallet','heart','globe','term','mark'];
const PRIO=[['None',''],['Low','#7aa2ff'],['Medium','#f5a524'],['High','#f87171']];
const PLATF=['Instagram','YouTube','TikTok','Telegram','X','LinkedIn','VK','Other'];
const TPL={
 personal:{n:'Personal',d:'To do, doing, review, done',kind:'personal',cols:['To do','Doing','Review','Done']},
 work:{n:'Work',d:'Tasks with review, salary and metrics',kind:'work',cols:['To do','In progress','Review','Done']},
 content:{n:'Content channel',d:'Idea to published',kind:'work',cols:['Idea','Script','Shoot','Edit','Published']},
 project:{n:'Project with deadline',d:'Backlog to done against a date',kind:'personal',cols:['Backlog','To do','Doing','Review','Done']}};
const MODS=[['kanban','Kanban'],['plan','Content plan'],['cal','Calendar'],['notes','Quick notes'],['tasks','Linked tasks'],['metrics','Work metrics'],['ai','Sharabazan']];

/* ================= ui state (per device) ================= */
const PLV=Object.assign({cur:'',calAll:false,cm:''},store.get('astra.pl')||{});
const setUI=(k,v)=>{PLV[k]=v;store.set('astra.pl',PLV)};
let PLAI='';

/* ================= small helpers ================= */
const P=()=>Array.isArray(S.pipes)?S.pipes:(S.pipes=[]);
const live=()=>P().filter(p=>!p.arch).sort((a,b)=>(a.order||0)-(b.order||0));
const pById=id=>P().find(p=>p.id===id);
const view=()=>['ov','cmp','all'].includes(PLV.cur)?'all':'pl';
const curP=()=>live().find(p=>p.id===PLV.cur)||live()[0]||null;
const doneCol=p=>(p.cols[p.cols.length-1]||{}).id;
const isDone=(p,c)=>c.col===doneCol(p);
const cardsOf=p=>S.tasks.filter(t=>t.pl===p.id);
const colCards=(p,cid)=>cardsOf(p).filter(c=>c.col===cid).sort((a,b)=>(a.ord||0)-(b.ord||0));
const colName=(p,cid)=>(p.cols.find(c=>c.id===cid)||{}).name||'';
const tasksOf=cardsOf;
/* one priority scale (the Task ladder's 1..5, 3 = normal); the board shows a colour strip only when it is not 3 */
const prioInfo=v=>{v=+v||3;return v>=5?['High','#f87171']:v===4?['Raised','#f5a524']:v<=2?['Low','#7aa2ff']:['Normal','']};
const P03=[3,2,4,5];
const hmin=m=>{m=Math.round(m||0);return m>=60?`${Math.floor(m/60)}h ${pad(m%60)}m`:m+'m'};
const num=v=>v==null||!isFinite(v)?'—':Math.abs(v)>=1e6?(v/1e6).toFixed(v>=1e7?0:1)+'M':Math.abs(v)>=1e4?Math.round(v/1e3)+'K':Math.abs(v)>=1e3?(v/1e3).toFixed(1)+'K':String(Math.round(v));
const sgn=v=>v>0?'+':'';
const tmr=ymd(new Date(Date.now()+864e5));
const dueShort=d=>d===td?'Today':d===tmr?'Tomorrow':fmtD(parseYmd(d));
const daysTo=d=>Math.round((parseYmd(d)-parseYmd(td))/864e5);
const wkStart=(o=0)=>{const d=parseYmd(td);d.setDate(d.getDate()-WKO(d)+o*7);return d.getTime()};
const moStart=()=>{const d=parseYmd(td);d.setDate(1);return d.getTime()};
const fuzzy=(arr,q,f=x=>x.name)=>{q=String(q||'').toLowerCase().trim();if(!q)return null;return arr.find(x=>f(x).toLowerCase()===q)||arr.find(x=>f(x).toLowerCase().startsWith(q))||arr.find(x=>f(x).toLowerCase().includes(q))||null};
const findPl=q=>fuzzy(live(),q)||(/^\d+$/.test(String(q||''))?live()[+q-1]:null);
const go=()=>{if(cur==='pipeline')route();else location.hash='pipeline'};
const plPaint=()=>{plNorm();if(cur==='pipeline'||cur==='tasks')route();paint('pipeline','calendar','tasks','timeline','status')};

/* ================= model ================= */
function mkPipe({id=uid(),name,kind='personal',tpl='personal',icon='pipe',color=COLORS[0],order=0,deadline=''}){
 const T=TPL[tpl]||TPL.personal,w=kind==='work';
 return{id,name,kind,tpl,icon,color,order,arch:false,t:Date.now(),deadline,
  mods:{kanban:true,plan:true,cal:true,notes:true,tasks:true,content:false,metrics:w,ai:true},
  cols:T.cols.map((n,i)=>({id:id+'-c'+i,name:n})),cards:[],notes:[],posts:[],plan:[],
  m:{sal:{},vw:{},fol:[],vol:{target:0,unit:tpl==='content'?'posts':'tasks',x:{}}},ai:{}}}
function fix(p){p.mods=Object.assign({kanban:true,plan:true,cal:true,notes:true,tasks:true,content:false,metrics:false,ai:true},p.mods||{});for(const k of['cols','cards','notes','posts','plan'])if(!Array.isArray(p[k]))p[k]=[];for(const r of p.plan)if(r&&CPSM[r.st])r.st=CPSM[r.st];if(!p.cols.length)p.cols=[{id:p.id+'-c0',name:'To do'}];
 p.m=Object.assign({sal:{},vw:{},fol:[],vol:{}},p.m||{});p.m.vol=Object.assign({target:0,unit:'tasks',x:{}},p.m.vol||{});p.ai=p.ai||{};return p}
function newCard(p,{title,col,due='',prio=3,impact=3,effort=2,tags=[],desc='',check=[]}){col=col&&p.cols.some(c=>c.id===col)?col:p.cols[0].id;
 const c={id:uid(),title:String(title).trim().slice(0,300),pl:p.id,col,prio:clamp(+prio||3,1,5),impact:clamp(+impact||3,1,5),effort:clamp(+effort||2,1,5),tags,due,desc,check,min:0,t:Date.now(),ord:colCards(p,col).length,done:false,doneAt:0};if(c.col===doneCol(p)){c.done=true;c.doneAt=Date.now()}S.tasks.push(c);return c}
function moveCard(p,c,col,before){const was=isDone(p,c);c.col=col;const arr=colCards(p,col).filter(x=>x!==c);let i=before?arr.findIndex(x=>x.id===before):-1;if(i<0)i=arr.length;arr.splice(i,0,c);arr.forEach((x,k)=>x.ord=k);
 const now=isDone(p,c);if(now&&!was){c.done=true;c.doneAt=Date.now();Snd.ok();log(`Done: "${c.title}" in ${p.name}`,'content')}else if(!now&&was){c.done=false;c.doneAt=0}}

/* Board cards and Task ladder tasks are one thing: an entry of S.tasks with pl = pipeline id and col = column.
   done <=> sits in the last column. plNorm repairs anything a task dialog, the ladder or another device changed. */
function plNorm(){if(P().some(p=>p.cards&&p.cards.length)&&plMergeCards())save();for(const t of S.tasks){if(!t.pl)continue;const p=pById(t.pl);if(!p||!p.cols||!p.cols.length)continue;const dc=doneCol(p);
  if(!Array.isArray(t.tags))t.tags=[];if(!Array.isArray(t.check))t.check=[];if(t.desc==null)t.desc='';
  if(!p.cols.some(c=>c.id===t.col)){t.col=t.done?dc:p.cols[0].id;t.ord=999}
  if(t.done&&t.col!==dc){t.pc=t.col;t.col=dc;t.ord=999}else if(!t.done&&t.col===dc){t.done=true;t.doneAt=t.doneAt||Date.now()}}}
/* ladder tick / reopen / terminal done: move the card to match */
plTaskDone=t=>{const p=t.pl&&pById(t.pl);if(!p||!p.cols.length)return;const dc=doneCol(p);
 if(t.done&&t.col!==dc){t.pc=t.col;t.col=dc;t.ord=colCards(p,dc).length}
 else if(!t.done&&t.col===dc){const b=p.cols.length>1?p.cols[p.cols.length-2].id:dc;t.col=t.pc&&t.pc!==dc&&p.cols.some(c=>c.id===t.pc)?t.pc:b;t.ord=colCards(p,t.col).length}
 paint('pipeline','calendar')};
plEdit=t=>{const p=t.pl&&pById(t.pl);if(!p)return false;plNorm();cardModal(p,t);return true};

/* one-time merge: every card from p.cards moves into S.tasks (same id, so two devices never duplicate it).
   A card whose pipeline already has an open task with the same title is folded into that task. */
function plMergeCards(){S.plCardMig=Array.isArray(S.plCardMig)?S.plCardMig:[];const seen=new Set(S.plCardMig),todo=P().filter(p=>(p.cards||[]).some(c=>!seen.has(c.id)));
 if(!todo.length){for(const p of P())if(p.cards&&p.cards.length)p.cards=[];return false}
 backupNow();store.set('astra.pre-merge',{t:Date.now(),pipes:JSON.parse(JSON.stringify(P())),tasks:JSON.parse(JSON.stringify(S.tasks))});
 const norm=s=>String(s||'').trim().toLowerCase();let n=0,f=0;
 for(const p of todo){for(const c of p.cards){if(seen.has(c.id))continue;seen.add(c.id);S.plCardMig.push(c.id);
   const dc=doneCol(p),dn=c.col===dc,base={col:c.col,ord:c.ord||0,tags:c.tags||[],desc:c.desc||'',check:c.check||[],min:c.min||0,t:c.t||0};
   if(S.tasks.some(t=>t.id===c.id))continue;
   const twin=S.tasks.find(t=>t.pl===p.id&&!t.col&&norm(t.title)===norm(c.title)&&!!t.done===dn);
   if(twin){Object.assign(twin,base,{due:twin.due||c.due||'',desc:[twin.desc,c.desc].filter(Boolean).join('\n'),mergedFrom:c.id});f++;continue}
   S.tasks.push({id:c.id,title:c.title||'Untitled',pl:p.id,...base,due:c.due||'',prio:P03[c.prio|0]||3,impact:3,effort:2,done:dn,doneAt:dn?(c.doneAt||Date.now()):0});n++}
  p.cards=[]}
 log(`Board cards and tasks merged: ${n} cards became tasks${f?`, ${f} matched an existing task`:''} (backup saved first)`,'content');return true}

/* first run: Self and Temp (fixed ids, so two devices never duplicate them); the old Content pipeline and calendar become the Work pipeline "Content" */
function plInit(){const ps=P();let ch=false;ps.forEach(fix);
 const lp=S.pipeline||[],lq=S.posts||[];S.plMig=Array.isArray(S.plMig)?S.plMig:[];const seen=new Set(S.plMig);
 const todo=[...lp.filter(x=>!seen.has('p:'+x.id)),...lq.filter(x=>!seen.has('s:'+x.id))];
 if(!S.plInit||todo.length){backupNow();store.set('astra.pre-pipelines',{t:Date.now(),pipes:JSON.parse(JSON.stringify(ps)),pipeline:lp,posts:lq})}
 if(!S.plInit){if(!ps.some(p=>p.id==='self'))ps.push(mkPipe({id:'self',name:'Self',order:0,color:COLORS[0],icon:'star'}));if(!ps.some(p=>p.id==='temp'))ps.push(mkPipe({id:'temp',name:'Temp',order:1,color:COLORS[1],icon:'notes'}));S.plInit=1;ch=true}
 if(todo.length){let c=pById('content');if(!c){c=mkPipe({id:'content',name:'Content',kind:'work',tpl:'content',order:2,color:COLORS[6],icon:'pipe'});ps.push(c)}fix(c);let n=0;
  for(const x of lp)if(!seen.has('p:'+x.id)){const col=(c.cols[clamp(x.stage|0,0,c.cols.length-1)]||c.cols[0]).id;c.cards.push({id:'m-'+x.id,title:x.title||'Untitled',col,prio:0,tags:[],due:'',desc:'',check:[],min:0,t:0,ord:colCards(c,col).length,doneAt:0});S.plMig.push('p:'+x.id);n++}
  for(const x of lq)if(!seen.has('s:'+x.id)){c.posts.push({id:'m-'+x.id,title:x.title||'Untitled',date:x.date||td,platform:x.platform||'Other',done:false});S.plMig.push('s:'+x.id);n++}
  log(`Moved ${n} items from the Content pipeline and calendar into Pipelines (backup saved first)`,'content');ch=true}
 if(plReview())ch=true;if(plMergeCards())ch=true;plNorm();
 if(ch)save()}
/* 2026-12-17: a Review column right after Doing on every board that has Doing. Fixed id p.id+'-rv' so two devices add the same column;
   p.rv marks it done, so a Review column the user deletes later never comes back. Cards keep their column ids, nothing moves.
   Old pipes are saved in localStorage astra.pre-review first. */
function plReview(){const nm=c=>(c.name||'').trim().toLowerCase(),add=[];
 for(const p of P()){if(p.rv||!Array.isArray(p.cols))continue;const i=p.cols.findIndex(c=>nm(c)==='doing');
  if(i>=0&&i<p.cols.length-1&&!p.cols.some(c=>nm(c)==='review'||c.id===p.id+'-rv'))add.push([p,i])}
 if(!add.length)return false;store.set('astra.pre-review',{t:Date.now(),pipes:JSON.parse(JSON.stringify(P()))});
 for(const[p,i]of add){p.cols.splice(i+1,0,{id:p.id+'-rv',name:'Review'});p.rv=1}
 log(`Review column added after Doing in ${add.map(([p])=>p.name).join(', ')}`,'content');return true}

/* ================= stats ================= */
const focusMin=(p,since,until=Infinity)=>S.focus.sessions.filter(s=>s.pl===p.id&&s.mode!=='break'&&s.start>=since&&s.start<until).reduce((a,s)=>a+(s.min||0),0);
function pStats(p){const w0=wkStart(),w1=wkStart(-1),all=cardsOf(p),open=all.filter(c=>!isDone(p,c));
 return{open:open.length,total:all.length,done:all.length-open.length,
  overdue:open.filter(c=>c.due&&c.due<td).length,
  doneWk:all.filter(c=>isDone(p,c)&&c.doneAt>=w0).length,
  doneLast:all.filter(c=>isDone(p,c)&&c.doneAt>=w1&&c.doneAt<w0).length,
  newWk:all.filter(c=>c.t>=w0).length,focusWk:focusMin(p,w0),focusMo:focusMin(p,moStart())}}
function deadlines(ps){const out=[];for(const p of ps){for(const c of cardsOf(p))if(c.due&&!isDone(p,c))out.push({p,c,due:c.due,title:c.title,k:'card'});
  if(p.deadline)out.push({p,due:p.deadline,title:p.name+' deadline',k:'pl'})}
 return out.sort((a,b)=>a.due.localeCompare(b.due))}

/* ================= projections ================= */
function linreg(pts){const n=pts.length;if(!n)return null;const mx=pts.reduce((a,p)=>a+p.x,0)/n,my=pts.reduce((a,p)=>a+p.y,0)/n;let sxx=0,sxy=0;for(const p of pts){sxx+=(p.x-mx)**2;sxy+=(p.x-mx)*(p.y-my)}const b=sxx?sxy/sxx:0;return{a:my-b*mx,b}}
const ymIdx=ym=>{const[y,m]=ym.split('-').map(Number);return y*12+m-1};
const idxYm=i=>`${Math.floor(i/12)}-${pad(i%12+1)}`;
/* monthly values {ym:v}: least-squares line through the last 6 logged months; one month logged = flat */
function monthly(obj){const pts=Object.entries(obj||{}).filter(([k,v])=>/^\d{4}-\d{2}$/.test(k)&&v!==''&&v!=null&&isFinite(+v)).map(([k,v])=>({ym:k,x:ymIdx(k),y:+v,l:ymLabel(k)})).sort((a,b)=>a.x-b.x);
 const r=linreg(pts.slice(-6)),nx=ymIdx(mo),proj=k=>r?Math.max(0,r.a+r.b*(nx+k)):null,curV=pts.find(p=>p.ym===mo),l3=pts.filter(p=>p.x<=nx).slice(-3);
 const yr=mo.slice(0,4);let year=0;for(let i=ymIdx(yr+'-01');i<=ymIdx(yr+'-12');i++){const e=pts.find(p=>p.x===i);year+=e?e.y:i>=nx&&r?proj(i-nx):0}
 return{pts,cur:curV?curV.y:null,now:curV?curV.y:proj(0),avg3:l3.length?l3.reduce((a,p)=>a+p.y,0)/l3.length:null,next:proj(1),slope:r?r.b:0,year:pts.length?year:null,fc:r&&pts.length>=2?[1,2,3].map(k=>({x:nx+k,y:proj(k),l:ymLabel(idxYm(nx+k))})):[]}}
/* snapshots [{date,v}] (followers): least-squares line through the last 90 days of snapshots, projected from today */
function snaps(arr){const pts=(arr||[]).filter(e=>e&&e.date&&isFinite(+e.v)).map(e=>({x:parseYmd(e.date).getTime()/864e5,y:+e.v,l:fmtD(parseYmd(e.date)),date:e.date})).sort((a,b)=>a.x-b.x);
 if(!pts.length)return{pts,last:null,fc:[]};const last=pts[pts.length-1],win=pts.filter(p=>p.x>=last.x-90),r=linreg(win.length>=2?win:pts.slice(-2)),t0=parseYmd(td).getTime()/864e5,ok=pts.length>=2;
 const at=x=>ok?Math.max(0,Math.round(r.a+r.b*x)):last.y,old=pts.filter(p=>p.x<=t0-30).pop();
 return{pts,last:last.y,lastDate:last.date,perDay:ok?r.b:null,d30:old?last.y-old.y:null,p30:at(t0+30),p90:at(t0+90),fc:ok?[30,60,90].map(k=>({x:t0+k,y:at(t0+k),l:fmtD(new Date((t0+k)*864e5))})):[]}}
/* required volume: done this month = cards that reached the last column this month + extra logged by hand; pace = done ÷ share of month gone */
function volume(p,ym=mo){const v=p.m.vol||{},done=cardsOf(p).filter(c=>isDone(p,c)&&c.doneAt&&ymOf(new Date(c.doneAt))===ym).length+(+(v.x||{})[ym]||0);
 const n=new Date(),dim=new Date(n.getFullYear(),n.getMonth()+1,0).getDate(),f=(n.getDate()-1+n.getHours()/24)/dim;
 return{done,target:+v.target||0,unit:v.unit||'tasks',proj:ym===mo?(f>.03?Math.round(done/f):null):done,f}}
const volHist=p=>{const out=[];for(let k=5;k>=0;k--){const ym=addMonths(mo,-k);out.push({x:ymIdx(ym),y:volume(p,ym).done,l:ymLabel(ym)})}return out};
function metrics(p){const sal=monthly(p.m.sal),vw=monthly(p.m.vw),fol=snaps(p.m.fol),vol=volume(p),fh=focusMin(p,moStart())/60;
 return{sal,vw,fol,vol,fh,got:received(p)}}
/* total received: every logged salary month up to this one */
function received(p){const e=Object.entries(p.m.sal||{}).filter(([k,v])=>/^\d{4}-\d{2}$/.test(k)&&k<=mo&&v!==''&&v!=null&&isFinite(+v));return e.length?e.reduce((a,[,v])=>a+ +v,0):null}

/* ================= focus timer: a card can own the running session; minutes add up on the card ================= */
{const base=fFinish;fFinish=function(end,loud){const f=S.focus,pc=f.mode==='focus'&&f.pc&&f.pc.t===f.task?f.pc:null,min=Math.round(fTotal()/60e3),start=end-fTotal(),had=f.sessions.some(x=>x.start===start&&x.mode===f.mode);
 base.call(this,end,loud);if(!pc||had)return;const s=S.focus.sessions.find(x=>x.start===start&&x.mode==='focus');if(s){s.pl=pc.p;s.card=pc.c}const p=pById(pc.p),c=p&&cardsOf(p).find(x=>x.id===pc.c);if(c){c.min=(c.min||0)+(s?s.min:min);log(`${min} focus min on "${c.title}"`,'focus')}save();plPaint()}}
function focusCard(p,c){const f=S.focus;f.task=c.title;f.pc={p:p.id,c:c.id,t:c.title};if(f.running&&f.mode==='focus'){save();paint('focus');toast('Focus now counts toward "'+c.title+'"');plPaint();return}f.mode='focus';f.left=fTotal();startFocus();toast(`Focus started on "${c.title}"`);plPaint()}

/* ================= rendering ================= */
const pIc=p=>`<span class="pl-ic" style="--pc:${p.color}">${ic(p.icon)}</span>`;
const empty=(t,btn='')=>`<div class="pl-empty"><p>${t}</p>${btn}</div>`;
const TABS=[['board','Board','kanban'],['plan','Content plan','plan',1],['cal','Calendar','cal'],['ideas','Ideas','plan',1],['notes','Notes','notes'],['tasks','Next up','tasks'],['metrics','Numbers','metrics',1]];
const tabsOf=p=>TABS.filter(([k,l,m,w])=>p.mods[m]&&(!w||p.kind==='work'));
const tabOf=p=>{const t=(PLV.tabs||{})[p.id],ok=tabsOf(p);return ok.some(x=>x[0]===t)?t:(ok[0]||[])[0]};
const tabCount=(p,k)=>k==='ideas'?idRows(p).filter(r=>!idDone(r)).length:k==='plan'?cpRows(p).filter(r=>cpS(r.st)!=='Published').length:k==='board'?pStats(p).open:k==='notes'?p.notes.length:0;
const aiBox=(x,title,k)=>x&&!x.hide?`<div class="pl-ai"><div class="row"><b class="sp">${title}</b><small class="dim">${ago(x.t)}</small><button class="x pl-on" data-act="plaihide" data-k="${k}" aria-label="Hide">${ic('x')}</button></div><div>${md(x.text)}</div></div>`:'';

/* pipeline tabs across the top, "All pipelines" on the right */
function top(){const v=view(),cp=curP();
 return`<div class="s12 pl-top"><nav class="pl-tabs" aria-label="Pipelines">${live().map(p=>`<button type="button" class="pl-tab${v==='pl'&&cp===p?' on':''}" data-act="plsel" data-id="${p.id}" style="--pc:${p.color}"><span class="dot"></span>${esc(p.name)}${p.kind==='work'?'<small>Work</small>':''}</button>`).join('')}<button type="button" class="pl-tab pl-addt" data-act="plnew">${ic('plus')} New pipeline</button></nav><button type="button" class="pl-tab pl-all${v==='all'?' on':''}" data-act="plsel" data-id="all">${ic('grid')}<span class="pl-lbl">All pipelines</span></button></div>`}

/* ---- one pipeline: header with one main button, then one section at a time ---- */
function primary(p,t){return t==='ideas'?`<button class="btn pri" data-act="idadd">${ic('plus')} Add idea</button>`:t==='plan'?`<button class="btn pri" data-act="cpadd">${ic('plus')} Add row</button>`:t==='board'||t==='cal'||t==='tasks'?`<button class="btn pri" data-act="plnewcard">${ic('plus')} Add card</button>`:''}
function summary(p){const s=pStats(p),dl=p.deadline?daysTo(p.deadline):null,b=[p.kind==='work'?'Work':'Personal',`${s.open} open`];if(s.overdue)b.push(`<span class="bad">${s.overdue} overdue</span>`);b.push(`${s.doneWk} done this week`);if(s.focusWk)b.push(`${hmin(s.focusWk)} focused`);
 if(dl!=null)b.push(`<span class="${dl<0?'bad':''}">${dl<0?`deadline passed ${-dl}d ago`:dl===0?'deadline today':`deadline in ${dl}d`}</span>`);return b.join(' · ')}
function pipeBody(p){const T=tabsOf(p),t=tabOf(p),a=p.ai||{};
 return`<section class="card s12 pl-main"><div class="pl-hd">${pIc(p)}<div class="sp" style="min-width:0"><h2 class="ell">${esc(p.name)}</h2><div class="mut pl-sum">${summary(p)}</div></div><div class="pl-act">${p.mods.ai?`<button class="btn sm" data-act="plsb">${ic('star')} Ask Sharabazan</button>`:''}<button class="btn sm ic" data-act="plset" aria-label="Pipeline settings" title="Settings">${ic('set')}</button>${primary(p,t)}</div></div>
 ${aiBox(a.today,'Sharabazan · today','today')}${aiBox(a.week,'Sharabazan · this week','week')}
 ${T.length>1?`<nav class="seg pl-views" aria-label="Sections">${T.map(([k,l])=>{const n=tabCount(p,k);return`<button type="button" class="${k===t?'on':''}" data-act="pltab" data-t="${k}">${l}${n?`<span class="pl-n">${n}</span>`:''}</button>`}).join('')}</nav>`:''}
 <div class="pl-pane">${!t?empty('Every section of this pipeline is turned off.',`<button class="btn" data-act="plset">Open settings</button>`):t==='board'?board(p):t==='plan'?planPane(p):t==='cal'?calPane(p):t==='ideas'?ideasPane(p):t==='notes'?notesPane(p):t==='tasks'?tasksPane(p):numbersPane(p)}</div></section>`}

/* ---- board ---- */
function kcard(p,c){const ck=c.check||[],cd=ck.filter(x=>x.d).length,od=c.due&&c.due<td&&!isDone(p,c),run=S.focus.running&&S.focus.pc&&S.focus.pc.c===c.id&&S.focus.task===c.title;
 const meta=[!isDone(p,c)?`<span class="pl-sc" title="Task ladder score">${taskScore(c)}</span>`:'',run?`<span class="acc">${ic('focus')}focusing</span>`:'',c.due?`<span class="${od?'bad':''}">${ic('cal')}${od?'late · ':''}${dueShort(c.due)}</span>`:'',ck.length?`<span>${ic('check')}${cd}/${ck.length}</span>`:'',c.min?`<span>${ic('focus')}${hmin(c.min)}</span>`:'',...(c.tags||[]).map(t=>`<span class="pl-tg">#${esc(t)}</span>`)].filter(Boolean).join('');
 return`<div class="kc pl-c${isDone(p,c)?' pl-dn':''}" draggable="true" data-act="plcard" data-id="${c.id}" data-p="${p.id}" tabindex="0">${prioInfo(c.prio)[1]?`<i class="pl-pr" style="background:${prioInfo(c.prio)[1]}" title="${prioInfo(c.prio)[0]} priority"></i>`:''}<div class="pl-ct">${esc(c.title)}</div>${meta?`<div class="pl-meta">${meta}</div>`:''}</div>`}
function board(p){const last=p.cols[p.cols.length-1];
 return`${cardsOf(p).length?'':`<p class="pl-hint">Add a card, then drag it to the right as the work moves on. Cards in <b>${esc(last.name)}</b> count as done.</p>`}<div class="kb pl-kb" style="grid-template-columns:repeat(${p.cols.length},minmax(160px,1fr))">${p.cols.map(col=>{const it=colCards(p,col.id);return`<div class="col" data-pcol="${col.id}"><h3><span>${esc(col.name)}</span><span>${it.length}</span></h3>${it.map(c=>kcard(p,c)).join('')}<button type="button" class="pl-addc" data-act="plnewcard" data-col="${col.id}">+ Add</button></div>`}).join('')}</div>`}

/* ---- calendar ---- */
function calItems(ps,date){const out=[];for(const p of ps){
  if(p.mods.kanban)for(const c of cardsOf(p))if(c.due===date)out.push(`<span class="ev pl-ev${isDone(p,c)?' dn':''}" style="--pc:${p.color}" data-act="plopen" data-k="card" data-p="${p.id}" data-id="${c.id}" title="${esc(p.name)}">${esc(c.title)}</span>`);
  if(cpOn(p))for(const r of p.plan)if(r.date===date)out.push(`<span class="ev pl-ev cp-ev${cpS(r.st)==='Published'?' dn':''}" style="--pc:${cpC(r.fmt)}" data-act="cpgo" data-p="${p.id}" data-id="${r.id}" title="${esc(p.name)} · content plan">${esc(r.fmt)}${r.title?' · '+esc(r.title):''}</span>`);
  if(p.deadline===date)out.push(`<span class="ev pl-ev pl-dl" data-act="plopen" data-k="pl" data-p="${p.id}">Deadline · ${esc(p.name)}</span>`)}
 return out.join('')}
function calPane(p){const ym=PLV.cm||mo,[y,m]=ym.split('-').map(Number),f=new Date(y,m-1,1),start=new Date(y,m-1,1-WKO(f)),all=!!PLV.calAll,ps=all?live():[p],cells=[];
 for(let i=0;i<42;i++){const d=new Date(start);d.setDate(d.getDate()+i);const k=ymd(d);cells.push(`<div class="d ${k===td?'t':''} ${d.getMonth()!==m-1?'o':''}" data-act="plday" data-date="${k}"><b style="font-weight:500">${d.getDate()}</b>${calItems(ps,k)}</div>`)}
 return`<div class="row pl-calh"><button class="btn sm ic" data-act="plcm" data-d="-1" aria-label="Previous month">${ic('left')}</button><b class="pl-mo">${fmtD(f,{month:'long',year:'numeric'})}</b><button class="btn sm ic" data-act="plcm" data-d="1" aria-label="Next month">${ic('right')}</button>${ym!==mo?`<button class="btn sm" data-act="plcm" data-d="0">Today</button>`:''}<span class="sp"></span><label class="pl-chk"><input type="checkbox" data-act="plcal" ${all?'checked':''}> Show all pipelines</label></div>
 <div class="cal pl-cal">${WKD.map(d=>`<div class="h">${d}</div>`).join('')}${cells.join('')}</div><p class="pl-hint" style="margin:10px 0 0">Shows card deadlines${p.kind==='work'?' and the content plan':''}. Tap a day to add something on that date.</p>`}

/* ---- content plan (Work pipelines): a plain table, click any cell and type. Rows live in p.plan, synced with S.pipes ---- */
const CPF=[['Reels','#f472b6'],['Carousel','#a78bfa'],['Post','#60a5fa'],['Story','#fbbf24'],['Shorts','#f87171'],['TikTok','#2dd4bf'],['Video','#fb923c'],['Live','#34d399'],['Thread','#94a3b8'],['Other','#9ca3af']];
const CPS=[['Idea','#9ca3af'],['In process','#60a5fa'],['Ready','#a78bfa'],['Published','#34d399']],CPSM={Scripted:'In process',Shot:'In process',Edited:'Ready',Posted:'Published'};
const cpC=v=>(CPF.find(x=>x[0]===v)||CPF[CPF.length-1])[1],cpS=v=>CPSM[v]||v||'Idea',cpSC=v=>(CPS.find(x=>x[0]===cpS(v))||CPS[0])[1];
const cpOn=p=>p.kind==='work'&&p.mods.plan&&Array.isArray(p.plan);
/* the Content plan shows dated rows only; rows without a date live in Ideas (the idea store) until they get a date */
const cpRows=p=>(p.plan||[]).filter(r=>r.date);
const cpDay=d=>d?fmtD(parseYmd(d),{weekday:'short'}):'';
const cpWe=d=>d&&[0,6].includes(parseYmd(d).getDay());
const CPT=[['title','Topic / title'],['hook','Hook'],['cta','CTA']];/* script text stays in saved rows, the column is hidden */
const cpVw=v=>v===''||v==null||isNaN(+v)?'':(+v).toLocaleString('en-US');
const cpWk=d=>{if(!d)return'';const x=parseYmd(d);x.setDate(x.getDate()-WKO(x));return ymd(x)};/* week = Saturday key (Sat-Fri), '' = no date */
const cpWeeks=rs=>{const m=new Map();for(const r of rs){const k=cpWk(r.date);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return[...m].sort((a,b)=>!a[0]?1:!b[0]?-1:a[0]<b[0]?-1:a[0]>b[0]?1:0)};
const cpHid=(p,k)=>!!((PLV.cpw||{})[p.id]||{})[k||'-'];
const cpOpen=(p,k)=>{const all={...(PLV.cpw||{})},m={...(all[p.id]||{})};if(!m[k||'-'])return;delete m[k||'-'];all[p.id]=m;setUI('cpw',all)};
function cpWkLbl(k){if(!k)return'No date';const a=parseYmd(k),b=parseYmd(k);b.setDate(b.getDate()+6);return(a.getMonth()===b.getMonth()?`${a.getDate()} – ${fmtD(b)}`:`${fmtD(a)} – ${fmtD(b)}`)+(k===cpWk(td)?' · this week':'')}
function cpWkHead(k,rs,hid){const pub=rs.filter(r=>cpS(r.st)==='Published').length;return`<tr class="cp-wh"><td colspan="9"><button type="button" class="cp-wt" data-act="cpwk" data-w="${k}" aria-expanded="${!hid}" title="${hid?'Show':'Hide'} this week">${ic('down')}<b>${cpWkLbl(k)}</b><span class="dim">${rs.length} post${rs.length===1?'':'s'} · ${pub} published</span></button></td></tr>`}
const cpBody=(p,[k,rs])=>{const h=cpHid(p,k);return`<tbody class="cp-wk${h?' cp-hid':''}" data-w="${k}">${cpWkHead(k,rs,h)}${rs.map(cpRow).join('')}</tbody>`};
const cpNx=tr=>{const a=$$('tr[data-r]',tr.closest('table')).filter(x=>!x.closest('.cp-hid'));return a[a.indexOf(tr)+1]};
function cpRow(r){const ta=([k,l])=>`<td class="cp-t cp-${k}"><textarea class="cp-in" data-f="${k}" rows="1" placeholder="${l}" aria-label="${l}">${esc(r[k]||'')}</textarea></td>`;
 return`<tr data-r="${r.id}" class="${r.date===td?'cp-today':''}${cpS(r.st)==='Published'?' cp-posted':''}"><td class="cp-dt"><input type="date" class="cp-in" data-f="date" value="${r.date||''}" aria-label="Date"></td><td class="cp-dw${cpWe(r.date)?' we':''}">${cpDay(r.date)}</td>
 <td><button type="button" class="cp-pill" data-act="cpmenu" data-f="fmt" style="--fc:${cpC(r.fmt)}">${esc(r.fmt||'Other')}</button></td>${CPT.map(ta).join('')}
 <td><button type="button" class="cp-pill cp-st" data-act="cpmenu" data-f="st" style="--fc:${cpSC(r.st)}"><i></i>${esc(cpS(r.st))}</button></td><td class="cp-vw"><input type="text" inputmode="numeric" class="cp-in" data-f="views" value="${cpVw(r.views)}" placeholder="–" aria-label="Views"></td><td class="cp-x">${r.ib?`<button type="button" class="x pl-on cp-ig has" data-act="idgo" data-id="${r.id}" tabindex="-1" aria-label="Open in Ideas" title="Open in Ideas">${ic('notes')}</button>`:''}<button type="button" class="x pl-on" data-act="cpdel" tabindex="-1" aria-label="Delete row" title="Delete row">${ic('trash')}</button></td></tr>`}
function cpFoot(p){const rs=cpRows(p),n={};rs.forEach(r=>n[r.fmt]=(n[r.fmt]||0)+1);const posted=rs.filter(r=>cpS(r.st)==='Published').length;
 return`${rs.length?`<span class="cp-leg">${CPF.filter(([f])=>n[f]).map(([f,c])=>`<span style="--fc:${c}"><i></i>${f} <b>${n[f]}</b></span>`).join('')}</span><span class="dim">${posted}/${rs.length} published</span>`:''}<span class="sp"></span><small class="dim">Click a cell and type · Enter moves down · Tab moves right · Shift+Enter for a new line</small>`}
function cpRefresh(p){const f=$('.cp-foot');if(f)f.innerHTML=cpFoot(p);$$(`table.cp[data-p="${p.id}"] tbody[data-w]`).forEach(tb=>{const k=tb.dataset.w,h=$('.cp-wh',tb);if(h)h.outerHTML=cpWkHead(k,p.plan.filter(r=>cpWk(r.date)===k),tb.classList.contains('cp-hid'))});const b=$('.pl-views [data-t="plan"]');if(b){const n=tabCount(p,'plan');b.innerHTML='Content plan'+(n?`<span class="pl-n">${n}</span>`:'')}}
function planPane(p){const rs=cpRows(p);
 setTimeout(cpGrowAll,0);
 return`<div class="cp-wrap"><table class="cp" data-p="${p.id}"><colgroup><col class="c-dt"><col class="c-dw"><col class="c-f"><col class="c-ti"><col class="c-ho"><col class="c-cta"><col class="c-st"><col class="c-vw"><col class="c-x"></colgroup>
 <thead><tr><th class="cp-dt">Date</th><th>Day</th><th>Format</th><th>Topic / title</th><th>Hook</th><th>CTA</th><th>Status</th><th class="cp-vw">Views</th><th></th></tr></thead>
 ${rs.length?cpWeeks(rs).map(w=>cpBody(p,w)).join(''):'<tbody></tbody>'}</table></div>
 <p class="cp-empty">Plan your posts here: one row per piece of content. Click <b>Add row</b>, then just type.</p>
 <button type="button" class="cp-add" data-act="cpadd">${ic('plus')} Add row</button>
 <div class="cp-foot">${cpFoot(p)}</div>`}
const cpP=el=>{const t=el.closest('table.cp');return t&&pById(t.dataset.p)};
const cpR=el=>{const p=cpP(el),tr=el.closest('tr[data-r]');return[p,p&&tr&&p.plan.find(x=>x.id===tr.dataset.r),tr]};
const cpGrow=t=>{t.style.height='auto';const h=t.scrollHeight;t.style.height=h+'px';t.classList.toggle('cp-more',h>parseFloat(getComputedStyle(t).lineHeight)*4.4+20)};
function cpGrowAll(){$$('table.cp textarea').forEach(cpGrow)}
function cpAdd(p,focusF='title'){const last=cpRows(p).slice(-1)[0];let date=td;if(last&&last.date){const d=parseYmd(last.date);d.setDate(d.getDate()+1);date=ymd(d)}
 const r={id:uid(),date,fmt:last?last.fmt:'Reels',title:'',hook:'',script:'',cta:'',st:'Idea',views:'',t:Date.now()};p.plan.push(r);save();
 const k=cpWk(r.date),tb=$(`table.cp[data-p="${p.id}"] tbody[data-w="${k}"]`);if(tb&&!tb.classList.contains('cp-hid')){tb.insertAdjacentHTML('beforeend',cpRow(r));cpRefresh(p)}else{cpOpen(p,k);route()}paint('calendar');
 const el=$(`tr[data-r="${r.id}"] [data-f="${focusF}"]`);if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'nearest',inline:'nearest'})}return r}
let cpT=0;const cpSave=()=>{clearTimeout(cpT);cpT=setTimeout(save,350)};
document.addEventListener('input',e=>{const el=e.target;if(!el.matches||!el.matches('table.cp .cp-in'))return;const[p,r,tr]=cpR(el);if(!r)return;const f=el.dataset.f;
 if(f==='title'&&/\n/.test(el.value))el.value=el.value.replace(/\n/g,' ');if(f==='views'){const d=el.value.replace(/[^\d]/g,'');if(d!==el.value)el.value=d;r.views=d===''?'':+d}else r[f]=el.value;r.t=Date.now();
 if(f==='date'){const c=$('.cp-dw',tr);c.textContent=cpDay(r.date);c.classList.toggle('we',!!cpWe(r.date));tr.classList.toggle('cp-today',r.date===td)}else if(f!=='views')cpGrow(el);cpSave()});
document.addEventListener('focusout',e=>{if(e.target.matches&&e.target.matches('table.cp [data-f="views"]')){const[,r]=cpR(e.target);if(r)e.target.value=cpVw(r.views)}if(e.target.matches&&e.target.matches('table.cp .cp-in')&&cpT){clearTimeout(cpT);cpT=0;save();if(e.target.dataset.f==='date')paint('calendar')}
 if(e.target.matches&&e.target.matches('table.cp [data-f="date"]')){const[p,r,tr]=cpR(e.target),tb=tr&&tr.closest('tbody');if(r&&tb&&tb.dataset.w!==cpWk(r.date)){cpOpen(p,cpWk(r.date));setTimeout(()=>{route();const n=$(`tr[data-r="${r.id}"]`);if(n){n.scrollIntoView({block:'nearest'});n.classList.add('cp-flash');setTimeout(()=>n.classList.remove('cp-flash'),1200)}},0)}}});
document.addEventListener('focusin',e=>{if(e.target.matches&&e.target.matches('table.cp textarea'))cpGrow(e.target);if(e.target.matches&&e.target.matches('table.cp [data-f="views"]')){const[,r]=cpR(e.target);if(r)e.target.value=r.views===''||r.views==null?'':String(r.views)}});
document.addEventListener('keydown',e=>{const el=e.target;if(!el.matches||!el.closest||!el.closest('table.cp'))return;
 const[p,r,tr]=cpR(el);if(!r)return;const f=el.dataset.f;
 if(e.key==='Enter'&&!e.shiftKey&&!e.altKey&&el.matches('.cp-in')){e.preventDefault();const nx=cpNx(tr);if(nx)$(`[data-f="${f}"]`,nx).focus();else cpAdd(p,f);return}
 if(e.key==='Tab'&&!e.shiftKey&&f==='views'&&!cpNx(tr)){e.preventDefault();cpAdd(p,'title')}});
function cpMenu(b){closeSel();const[p,r]=cpR(b);if(!r)return;const f=b.dataset.f,L=f==='fmt'?CPF:CPS,v=f==='st'?cpS(r[f]):r[f],rc=b.getBoundingClientRect(),m=document.createElement('div');m.className='gmenu glass cp-menu';m._b=b;
 m.innerHTML=L.map(([n,c])=>`<button type="button" class="${n===v?'on':''}" data-v="${n}"><span class="cp-pill${f==='st'?' cp-st':''}" style="--fc:${c}">${f==='st'?'<i></i>':''}${n}</span>${n===v?ic('check'):''}</button>`).join('');document.body.append(m);
 const h=Math.min(m.scrollHeight,340);let top=rc.bottom+6;if(top+h>innerHeight-10)top=Math.max(10,rc.top-6-h);m.style.left=Math.max(10,Math.min(rc.left,innerWidth-190))+'px';m.style.top=top+'px';
 m.addEventListener('click',e=>{const x=e.target.closest('[data-v]');if(!x)return;e.stopPropagation();const nv=x.dataset.v;closeSel();Snd.click();if(nv!==r[f]){r[f]=nv;r.t=Date.now();
   if(f==='st'&&nv==='Published')log(`Published: ${r.fmt}${r.title?' "'+r.title+'"':''} in ${p.name}`,'content');save();const tr=b.closest('tr');b.style.setProperty('--fc',(f==='fmt'?cpC:cpSC)(nv));b.innerHTML=(f==='st'?'<i></i>':'')+esc(nv);if(f==='st')tr.classList.toggle('cp-posted',nv==='Published');cpRefresh(p);paint('calendar')}b.focus()});
 m.addEventListener('keydown',e=>{const bs=$$('button',m),i=bs.indexOf(document.activeElement);if(e.key==='ArrowDown'){bs[Math.min(bs.length-1,i+1)].focus();e.preventDefault()}else if(e.key==='ArrowUp'){bs[Math.max(0,i-1)].focus();e.preventDefault()}else if(e.key==='Escape'){closeSel();b.focus();e.stopPropagation()}
   else if(e.key.length===1){const k=bs.find(x=>x.dataset.v.toLowerCase().startsWith(e.key.toLowerCase()));k&&k.focus()}});
 OPENSEL=m;const on=m.querySelector('.on')||m.querySelector('button');on.focus({preventScroll:true})}
function cpGo(pid,id){const p=pById(pid);if(!p)return;const r0=p.plan.find(x=>x.id===id);if(r0)cpOpen(p,cpWk(r0.date));setUI('cur',p.id);setUI('tabs',{...(PLV.tabs||{}),[p.id]:'plan'});if(cur!=='pipeline')location.hash='pipeline';else route();
 setTimeout(()=>{const tr=$(`tr[data-r="${id}"]`);if(!tr)return;tr.scrollIntoView({block:'center',inline:'nearest'});tr.classList.add('cp-flash');$('[data-f="title"]',tr).focus({preventScroll:true});setTimeout(()=>tr.classList.remove('cp-flash'),1400)},90)}

/* ---- ideas (Work pipelines): an idea store. Ideas have no date and stay out of the Content plan; giving one a date puts it in the plan
   (same record in p.plan, so no duplicates and edits show in both). Ideas = rows without a date + rows created here (ib:1).
   Extra fields on a row: idea, script (the hidden Script column), vo (voiceover text), voOk, vidOk, ib. ---- */
const idRows=p=>(p.plan||[]).filter(r=>!r.date||r.ib);
const IDF=[['idea','Idea'],['script','Script'],['vo','Voiceover text']];
const idDone=r=>(!!r.voOk&&!!r.vidOk)||cpS(r.st)==='Published';
const idOrd=rs=>rs.slice().sort((a,b)=>!a.date&&b.date?-1:a.date&&!b.date?1:(b.date||'').localeCompare(a.date||'')||(b.c||b.t||0)-(a.c||a.t||0));
const idOpen=r=>{const o=(PLV.ido||{})[r.id];return o==null?!idDone(r):!!o};
const idSn=r=>esc(String(r.idea||r.script||r.vo||'').replace(/\s+/g,' ').slice(0,140));
const IDFL=[['all','All'],['todo','In work'],['done','Ready']];
function idCard(p,r){const o=idOpen(r);
 return`<article class="id-card${o?' id-op':''}${idDone(r)?' id-done':''}" data-r="${r.id}" data-d="${r.date||''}">
 <header class="id-h"><button type="button" class="id-tg" data-act="idtg" aria-expanded="${o}" title="${o?'Collapse':'Expand'}">${ic('down')}</button>
 <input type="date" class="id-in id-dt${r.date?'':' id-nd'}" data-f="date" value="${r.date||''}" aria-label="Date" title="Set a date to put this idea in the Content plan">
 <input class="id-in id-ti" data-f="title" value="${esc(r.title||'')}" placeholder="Title" aria-label="Title" maxlength="200">
 <span class="id-pl">${r.date?`<span class="cp-pill cp-st id-st" style="--fc:${cpSC(r.st)}" title="Status in the Content plan"><i></i>${esc(cpS(r.st))}</span>`:''}</span>
 <label class="id-ck"><input type="checkbox" data-f="voOk"${r.voOk?' checked':''}><span>Voiceover ready</span></label>
 <label class="id-ck"><input type="checkbox" data-f="vidOk"${r.vidOk?' checked':''}><span>Video ready</span></label>
 <span class="id-ac">${r.date?`<button type="button" class="x" data-act="cpgo" data-p="${p.id}" data-id="${r.id}" aria-label="Open in Content plan" title="Open in Content plan">${ic('cal')}</button>`:''}<button type="button" class="x" data-act="iddel" aria-label="Delete" title="Delete">${ic('trash')}</button></span></header>
 <p class="id-sn" data-act="idtg">${idSn(r)||'<span class="dim">Empty. Tap to write.</span>'}</p>
 <div class="id-b">${IDF.map(([k,l])=>`<label class="id-f"><span>${l}</span><textarea class="id-in" data-f="${k}" placeholder="${l}…">${esc(r[k]||'')}</textarea></label>`).join('')}</div></article>`}
function ideasPane(p){const fl=(PLV.idf||{})[p.id]||'all',all=idRows(p),rs=idOrd(all).filter(r=>fl==='all'||(fl==='done')===idDone(r)),nd=all.filter(idDone).length;
 setTimeout(idGrowAll,0);
 return`<div class="id-top"><nav class="seg id-fl" aria-label="Filter">${IDFL.map(([k,l])=>{const n=k==='all'?all.length:k==='done'?nd:all.length-nd;return`<button type="button" class="${k===fl?'on':''}" data-act="idfl" data-k="${k}">${l}<span class="pl-n">${n}</span></button>`}).join('')}</nav><small class="dim">Ideas have no date. Set a date and the idea also shows up in the Content plan.</small></div>
 <div class="id-list" data-p="${p.id}">${rs.map(r=>idCard(p,r)).join('')}</div>
 ${rs.length?'':`<p class="cp-empty" style="display:block">${all.length?'Nothing here with this filter.':'Keep ideas, scripts and voiceover texts here. Give one a date to schedule it in the Content plan.'}</p>`}
 <button type="button" class="cp-add" data-act="idadd">${ic('plus')} Add idea</button>`}
const idR=el=>{const l=el.closest('.id-list'),p=l&&pById(l.dataset.p),c=el.closest('.id-card');return[p,p&&c&&p.plan.find(x=>x.id===c.dataset.r),c]};
const idGrow=t=>{t.style.height='auto';t.style.height=Math.max(t.scrollHeight,96)+'px'};
function idGrowAll(){$$('.id-card.id-op .id-b textarea').forEach(idGrow)}
function idRefresh(p){const b=$('.pl-views [data-t="ideas"]');if(b){const n=tabCount(p,'ideas');b.innerHTML='Ideas'+(n?`<span class="pl-n">${n}</span>`:'')}}
function idAdd(p){const last=cpRows(p).slice(-1)[0],r={id:uid(),date:'',ib:1,c:Date.now(),fmt:last?last.fmt:'Reels',title:'',hook:'',script:'',cta:'',st:'Idea',views:'',idea:'',vo:'',voOk:false,vidOk:false,t:Date.now()};
 p.plan.push(r);setUI('ido',{...(PLV.ido||{}),[r.id]:1});const f={...(PLV.idf||{})};if(f[p.id]==='done'){f[p.id]='all';setUI('idf',f)}save();route();paint('calendar');
 setTimeout(()=>{const c=$(`.id-card[data-r="${r.id}"]`);if(!c)return;c.scrollIntoView({block:'nearest'});$('.id-ti',c).focus({preventScroll:true})},30);return r}
function idGo(pid,id){const p=pById(pid);if(!p)return;setUI('cur',p.id);setUI('tabs',{...(PLV.tabs||{}),[p.id]:'ideas'});setUI('ido',{...(PLV.ido||{}),[id]:1});const f={...(PLV.idf||{})};f[p.id]='all';setUI('idf',f);if(cur!=='pipeline')location.hash='pipeline';else route();
 setTimeout(()=>{const c=$(`.id-card[data-r="${id}"]`);if(!c)return;c.scrollIntoView({block:'center'});c.classList.add('cp-flash');setTimeout(()=>c.classList.remove('cp-flash'),1400)},90)}
let idT=0;const idSave=()=>{clearTimeout(idT);idT=setTimeout(save,350)};
document.addEventListener('input',e=>{const el=e.target;if(!el.matches||!el.matches('.id-list .id-in'))return;const[p,r,c]=idR(el);if(!r)return;const f=el.dataset.f;r[f]=el.value;r.t=Date.now();
 if(el.tagName==='TEXTAREA'){idGrow(el);const sn=$('.id-sn',c);if(sn)sn.innerHTML=idSn(r)||'<span class="dim">Empty. Tap to write.</span>'}idSave()});
document.addEventListener('change',e=>{const el=e.target;if(!el.matches||!el.matches('.id-list input[type=checkbox]'))return;const[p,r,c]=idR(el);if(!r)return;r[el.dataset.f]=el.checked;r.t=Date.now();
 if(el.checked)log(`${el.dataset.f==='voOk'?'Voiceover':'Video'} ready: ${r.title||'untitled'} in ${p.name}`,'content');save();c.classList.toggle('id-done',idDone(r));idRefresh(p);$$('.id-fl .pl-n').forEach((x,i)=>{const a=idRows(p),nd=a.filter(idDone).length;x.textContent=[a.length,a.length-nd,nd][i]})});
document.addEventListener('focusout',e=>{const el=e.target;if(!el.matches||!el.matches('.id-list .id-in'))return;if(idT){clearTimeout(idT);idT=0;save()}if(el.dataset.f==='date'){const[p,r,c]=idR(el);paint('calendar');if(!r||!c)return;const had=c.dataset.d||'';if(!!had!==!!r.date){if(r.date){r.ib=1;save();toast('Scheduled in the Content plan for '+fmtD(parseYmd(r.date)))}else toast('Taken out of the Content plan')}const n=document.createElement('div');n.innerHTML=idCard(p,r);c.replaceWith(n.firstElementChild);idRefresh(p);const pb=$('.pl-views [data-t="plan"]');if(pb){const k=tabCount(p,'plan');pb.innerHTML='Content plan'+(k?`<span class="pl-n">${k}</span>`:'')}}});

/* ---- notes ---- */
function notesPane(p){const ns=p.notes.slice().sort((a,b)=>b.t-a.t);
 return`<form data-form="plnote" class="row pl-nf"><input name="text" class="sp" placeholder="Jot something down and press Enter" autocomplete="off" aria-label="New note"><button class="btn" aria-label="Save note">Save</button></form>
 ${ns.length?`<ul class="list">${ns.map(n=>`<li class="li"><span class="sp" style="white-space:pre-wrap;word-break:break-word">${esc(n.text)}<small class="dim pl-ago">${ago(n.t)}</small></span><button class="btn sm" data-act="pln2c" data-id="${n.id}">Make a card</button><button class="x pl-on" data-act="plndel" data-id="${n.id}" aria-label="Delete note">${ic('trash')}</button></li>`).join('')}</ul>`:empty('Quick thoughts go here. Turn any note into a card with one tap.')}`}

/* ---- tasks from the Task ladder ---- */
function tasksPane(p){const L=ladder().filter(t=>t.pl===p.id);
 return L.length?`<p class="pl-hint">The open cards of the Board, best first by <a href="#tasks">Task ladder</a> score. Tap one to edit it.</p><ol class="ladder pl-lad">${L.map((t,i)=>rung(t,i,true)).join('')}</ol>`:empty('Nothing open. Cards you add on the Board show up here, ranked.',`<button class="btn" data-act="plnewcard">${ic('plus')} Add card</button>`)}

/* ---- numbers (work) ---- */
function numbersPane(p){const M=metrics(p),s=M.sal,v=M.vw,f=M.fol,o=M.vol;
 const ch=(pts,fc,fmt)=>pts.length>=2?lineSvg(pts,{h:130,w:620,fc,fmt,vals:pts.length<6?1:0}):'';
 const tile=(k,label,val,line,chart)=>`<div class="pl-met"><div class="row"><span class="sp mut">${label}</span><button class="btn sm" data-act="plmet" data-k="${k}">Update</button></div><b class="pl-mv">${val}</b><small class="mut">${line}</small>${chart?`<div class="pl-ch">${chart}</div>`:''}</div>`;
 return`<div class="pl-mets">
 ${tile('sal','Salary this month',s.cur!=null?money(s.cur):'—',s.pts.length?`Total received ${money(M.got)}. Next month about ${money(s.next)}.`:'Add what this work pays you each month.',ch(s.pts,s.fc,x=>num(x)))}
 ${tile('vol','Work done this month',`${o.done}${o.target?`<small> of ${o.target} ${esc(o.unit)}</small>`:''}`,o.target?(!o.done?'Nothing done yet this month.':o.proj!=null?`At this pace you finish about ${o.proj} by month end${o.proj<o.target?`, ${o.target-o.proj} short`:''}.`:'Too early in the month for a pace.'):'Set how much you need to do each month. Cards that reach the last column count.',volHist(p).some(x=>x.y)?ch(volHist(p),[],x=>Math.round(x)):'')}
 ${tile('fol','Followers',f.last!=null?num(f.last):'—',f.pts.length>=2?`${f.perDay>=0?'Growing':'Falling'} ${num(Math.abs(f.perDay))} a day. In 30 days about ${num(f.p30)}.`:f.pts.length?'Update again in a few days to see where it is heading.':'Add your current follower count.',ch(f.pts,f.fc,x=>num(x)))}
 ${tile('vw','Views this month',v.cur!=null?num(v.cur):'—',v.pts.length?`Next month about ${num(v.next)}.`:'Add how many views you got each month.',ch(v.pts,v.fc,x=>num(x)))}
 </div><p class="pl-hint" style="margin:12px 0 0">Forecasts continue your own past numbers in a straight line (dashed).</p>`}

/* ---- all pipelines: deadlines, this week, compare work ---- */
function dlPane(){const ps=live(),D=deadlines(ps),w=ymd(new Date(wkStart(1)-1));
 const G=[['Late',x=>x.due<td],['Today',x=>x.due===td],['This week',x=>x.due>td&&x.due<=w],['Later',x=>x.due>w]];
 const row=x=>`<li class="li pl-link" data-act="plopen" data-k="${x.k}" data-p="${x.p.id}" data-id="${x.c?x.c.id:x.t?x.t.id:''}"><span class="dot" style="background:${x.p.color}"></span><span class="sp ell">${esc(x.title)}</span><small class="mut" style="flex:none">${esc(x.p.name)}${x.k==='task'?' · task':''}</small><span class="pill ${x.due<td?'bad':''}" style="flex:none">${x.due<td?`${-daysTo(x.due)}d late`:dueShort(x.due)}</span></li>`;
 return D.length?G.map(([l,f])=>{const it=D.filter(f);return it.length?`<h3 class="pl-h3">${l} <span class="dim">${it.length}</span></h3><ul class="list">${it.slice(0,l==='Later'?15:99).map(row).join('')}</ul>`:''}).join(''):empty('No deadlines. Give a card a date and it shows up here.')}
function wkPane(){return`<ul class="list">${live().map(p=>{const s=pStats(p),t=s.doneWk+s.open;return`<li class="li pl-link pl-wkl" data-act="plsel" data-id="${p.id}"><div class="row"><span class="dot" style="background:${p.color}"></span><b class="sp ell" style="font-weight:500">${esc(p.name)}</b><small class="mut">${s.doneWk} done · ${s.open} open${s.overdue?` · <span class="bad">${s.overdue} late</span>`:''}</small></div><div class="bar"><i style="width:${t?s.doneWk/t*100:0}%;background:${p.color}"></i></div><small class="dim">${s.doneWk-s.doneLast===0?'Same as last week':`${Math.abs(s.doneWk-s.doneLast)} ${s.doneWk>s.doneLast?'more':'fewer'} than last week`}${s.focusWk?` · ${hmin(s.focusWk)} focused`:''}</small></li>`}).join('')||'<li class="empty">No pipelines.</li>'}</ul>`}
function cmpPane(){const ps=live().filter(p=>p.kind==='work');if(!ps.length)return empty('Compare needs at least one Work pipeline. Create one and choose Work.',`<button class="btn" data-act="plnew">${ic('plus')} New pipeline</button>`);
 const D=ps.map(p=>({p,m:metrics(p),s:pStats(p)}));
 const R=[['Money',null],['Salary this month',d=>d.m.sal.cur,money,1],['Total received',d=>d.m.got,money,1],
  ['Work',null],['Done this week',d=>d.s.doneWk,v=>v,1],['Done this month',d=>d.m.vol.done,v=>Math.round(v),1],['Monthly target',d=>d.m.vol.target||null,v=>Math.round(v),0],['Open cards',d=>d.s.open,v=>v,0],['Focus this month',d=>d.s.focusMo,hmin,1]];
 const rows=R.map(([l,f,fmt,dir])=>{if(!f)return`<tr class="pl-grp"><th colspan="${D.length+1}">${l}</th></tr>`;const vals=D.map(d=>{const v=f(d);return v==null||!isFinite(v)?null:v}),nn=vals.filter(v=>v!=null),best=dir&&nn.length>1&&new Set(nn).size>1?(dir>0?Math.max(...nn):Math.min(...nn)):null;
  return`<tr><th scope="row">${l}</th>${vals.map(v=>`<td class="${v!=null&&v===best?'best':''}">${v==null?'<span class="dim">—</span>':fmt(v)}</td>`).join('')}</tr>`}).join('');
 return`<div style="overflow-x:auto"><table class="pl-tb"><thead><tr><th></th>${D.map(d=>`<th scope="col"><span class="dot" style="background:${d.p.color}"></span> ${esc(d.p.name)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div><p class="pl-hint" style="margin:10px 0 0">The best value in each row is highlighted. Total received adds up every month of salary you logged.</p>${auPane(ps)}`}

/* ---- audience: followers and monthly views of work pipelines on big charts; pick which pipelines and which data ---- */
const AUK=[['fol','Followers'],['vw','Views per month']];
const auPts=(p,k)=>k==='fol'?snaps(p.m.fol).pts:monthly(p.m.vw).pts;
function mlSvg(ser,lx,fmt=num){const all=ser.flatMap(s=>s.pts);if(!all.length)return'';const sm=innerWidth<700,w=sm?340:900,h=sm?132:180;
 const T=10,B=24,L=sm?38:54,Rr=14;let x0=Math.min(...all.map(p=>p.x)),x1=Math.max(...all.map(p=>p.x));if(x1===x0){x0-=1;x1+=1}
 let y0=Math.min(...all.map(p=>p.y)),y1=Math.max(...all.map(p=>p.y));if(y1===y0){y0=Math.max(0,y0-Math.max(1,y0*.1));y1+=Math.max(1,y1*.1)}const st=(r=>{const e=10**Math.floor(Math.log10(r)),f=r/e;return(f<=1?1:f<=2?2:f<=5?5:10)*e})((y1-y0)/(sm?2:4));y0=Math.max(0,Math.floor(y0/st)*st);y1=Math.ceil(y1/st)*st;const yt=[];for(let t=y0;t<=y1+st/2;t+=st)yt.push(t);
 const X=x=>L+(x-x0)/(x1-x0)*(w-L-Rr),Y=y=>T+(1-(y-y0)/(y1-y0))*(h-T-B),f1=v=>v.toFixed(1);
 const nl=sm?3:5,lab=[];for(let i=0;i<nl;i++){const x=x0+(x1-x0)*i/(nl-1),l=lx(x);if(!lab.some(q=>q.l===l))lab.push({x,l})}
 return`<svg class="lc pl-mlc" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img">${yt.map(t=>{return`<line x1="${L}" x2="${w-Rr}" y1="${f1(Y(t))}" y2="${f1(Y(t))}" class="gl"/><text x="${L-8}" y="${f1(Y(t)+4)}" text-anchor="end">${fmt(t)}</text>`}).join('')}
 ${ser.map(s=>`<g style="--c:${s.color}">${s.pts.length>1?`<path d="${s.pts.map((p,i)=>(i?'L':'M')+f1(X(p.x))+' '+f1(Y(p.y))).join('')}" class="ln"/>`:''}${s.pts.map(p=>`<circle cx="${f1(X(p.x))}" cy="${f1(Y(p.y))}" r="${s.pts.length>24?2.5:4}" class="dot"><title>${esc(s.name)} · ${esc(p.l)}: ${fmt(p.y)}</title></circle>`).join('')}</g>`).join('')}
 ${lab.map((p,i)=>`<text x="${f1(X(p.x))}" y="${h-6}" text-anchor="${lab.length<2?'middle':i===0?'start':i===lab.length-1?'end':'middle'}">${esc(p.l)}</text>`).join('')}</svg>`}
function auRows(ps,ks){const out=[];for(const p of ps){if(ks.includes('fol'))for(const e of p.m.fol)if(e&&e.date)out.push({p,k:'fol',key:e.date,v:+e.v,o:e.date,l:fmtD(parseYmd(e.date),{day:'numeric',month:'short',year:'numeric'})});
  if(ks.includes('vw'))for(const[ym,v]of Object.entries(p.m.vw||{}))if(/^\d{4}-\d{2}$/.test(ym)&&v!==''&&v!=null)out.push({p,k:'vw',key:ym,v:+v,o:ym+'-99',l:ymLabel(ym,{month:'long',year:'numeric'})})}
 return out.sort((a,b)=>b.o.localeCompare(a.o)||a.p.name.localeCompare(b.p.name))}
function auPane(ps){const a=PLV.au||{},hide=a.hide||[],sp=ps.filter(p=>!hide.includes(p.id)),k=a.k==='vw'?'vw':'fol';
 const chips=`<div class="pl-auc">${ps.map(p=>`<button type="button" class="pl-chip${hide.includes(p.id)?'':' on'}" data-act="plau" data-id="${p.id}" style="--pc:${p.color}" aria-pressed="${!hide.includes(p.id)}"><span class="dot"></span>${esc(p.name)}</button>`).join('')}</div>`;
 const ser=sp.map(p=>({name:p.name,color:p.color,pts:auPts(p,k)})).filter(s=>s.pts.length),leg=ser.map(s=>{const z=s.pts[s.pts.length-1];return`<span><span class="dot" style="background:${s.color}"></span>${esc(s.name)} <b>${num(z.y)}</b><small class="dim">${esc(z.l)}</small></span>`}).join('');
 const charts=`<div class="pl-auch"><nav class="seg pl-ausg" aria-label="Data">${AUK.map(([x,l])=>`<button type="button" class="${x===k?'on':''}" data-act="plauk" data-k="${x}">${l}</button>`).join('')}</nav>${!sp.length?`<p class="pl-hint" style="margin:0">Turn on at least one pipeline above.</p>`:ser.length?`<div class="pl-leg">${leg}</div>${mlSvg(ser,k==='fol'?x=>fmtD(new Date(x*864e5)):x=>ymLabel(idxYm(Math.round(x))))}`:`<p class="pl-hint" style="margin:0">Nothing logged for the pipelines you picked. Use Add entry.</p>`}</div>`;
 const E=auRows(sp,[k]),all=!!PLV.auAll,show=all?E:E.slice(0,10);
 const tb=E.length?`<table class="bmh pl-aut"><thead><tr><th>Date</th><th>Pipeline</th><th style="text-align:right">Value</th></tr></thead><tbody>${show.map(e=>`<tr data-act="plaue" data-p="${e.p.id}" data-k="${e.k}" data-key="${e.key}" title="Edit"><td>${esc(e.l)}</td><td><span class="dot" style="background:${e.p.color}"></span> ${esc(e.p.name)}</td><td class="mono" style="text-align:right">${num(e.v)}</td></tr>`).join('')}</tbody></table>${E.length>10?`<button type="button" class="pl-lnk" data-act="plauall">${all?'Show fewer':`Show all ${E.length} entries`}</button>`:''}`:'';
 return`<div class="pl-au"><div class="pl-auh"><h3 class="sp">Audience</h3><button class="btn pri" data-act="plaue">${ic('plus')} Add entry</button></div>${chips}${charts}${tb?`<div><small class="mut">History · tap a row to edit</small>${tb}</div>`:''}</div>`}
const auDel=e=>{if(e.k==='fol')e.p.m.fol=e.p.m.fol.filter(x=>x.date!==e.key);else delete e.p.m.vw[e.key]};
function auModal(e){const ws=live().filter(p=>p.kind==='work');if(!ws.length)return;const k0=e?e.k:((PLV.au||{}).k==='vw'?'vw':'fol'),p0=e?e.p.id:ws.some(p=>p.id===PLV.auP)?PLV.auP:ws[0].id;
 const o=modal(e?'Edit entry':'Add entry',`<label class="f">Pipeline<select name="p">${ws.map(p=>`<option value="${p.id}" ${p.id===p0?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>
 <div class="f">Data${segHtml('k',k0,[['fol','Followers'],['vw','Views']])}</div>
 <label class="f" data-only="fol">Date<input type="date" name="date" value="${e&&e.k==='fol'?e.key:td}"></label>
 <label class="f" data-only="vw">Month<input type="month" name="ym" value="${e&&e.k==='vw'?e.key:mo}"></label>
 <label class="f"><span data-only="fol">Total followers on that date</span><span data-only="vw">Views in that month</span><input type="number" name="v" min="0" step="any" required inputmode="numeric" value="${e?e.v:''}"></label>
 ${e?'<button type="button" class="pl-lnk" data-del style="color:var(--bad);width:max-content">Delete entry</button>':''}`,d=>{
  const p=pById(d.p),v=+d.v;if(!p)return false;if(d.v===''||!isFinite(v)){toast('Enter a number');return false}
  if(d.k==='fol'&&!/^\d{4}-\d{2}-\d{2}$/.test(d.date||'')){toast('Pick a date');return false}if(d.k==='vw'&&!/^\d{4}-\d{2}$/.test(d.ym||'')){toast('Pick a month');return false}
  if(e)auDel(e);if(d.k==='fol'){p.m.fol=p.m.fol.filter(x=>x.date!==d.date);p.m.fol.push({date:d.date,v})}else p.m.vw[d.ym]=v;
  setUI('auLast',d.k);setUI('auP',p.id);log(`Logged ${d.k==='fol'?'followers':'views'} in ${p.name}`,'content');save();plPaint()});
 const sync=k=>$$('[data-only]',o).forEach(x=>x.classList.toggle('pl-hide',x.dataset.only!==k));sync(k0);segin(o,(n,v)=>{if(n==='k')sync(v)});
 const del=$('[data-del]',o);del&&del.addEventListener('click',async()=>{if(!await confirmBox('Delete this entry?',`${e.k==='fol'?'Followers':'Views'} · ${e.p.name} · ${e.l||e.key}`))return;auDel(e);log('Deleted audience entry in '+e.p.name,'content');save();o.remove();plPaint()})}
function allView(){const t=PLV.allTab||'dl',ps=live(),D=deadlines(ps),late=D.filter(x=>x.due<td).length,arch=P().filter(p=>p.arch).length,ai=S.plAi&&S.plAi.today;
 return`<section class="card s12 pl-main"><div class="pl-hd"><span class="pl-ic" style="--pc:var(--acc)">${ic('grid')}</span><div class="sp" style="min-width:0"><h2>All pipelines</h2><div class="mut pl-sum">${ps.length} pipelines · ${D.length} deadlines${late?` · <span class="bad">${late} late</span>`:''}</div></div><div class="pl-act"><button class="btn pri" data-act="plai" data-k="all" ${PLAI?'disabled':''}>${ic('star')} ${PLAI==='all'?'Thinking…':'Plan my day'}</button></div></div>
 ${aiBox(ai,'Sharabazan · plan for today','all')}
 <nav class="seg pl-views" aria-label="Views">${[['dl','Deadlines'],['wk','This week'],['cmp','Compare work']].map(([k,l])=>`<button type="button" class="${k===t?'on':''}" data-act="plall" data-t="${k}">${l}</button>`).join('')}</nav>
 <div class="pl-pane">${t==='wk'?wkPane():t==='cmp'?cmpPane():dlPane()}</div>${arch?`<p class="pl-hint" style="margin:16px 0 0">${arch} archived · <button class="pl-lnk" data-act="plarch">Show archived</button></p>`:''}</section>`}

/* ================= the page ================= */
DETAIL.pipeline='One board per project.';
VIEWS.pipeline=()=>{plInit();const v=view(),p=curP();
 return page('Pipelines',DETAIL.pipeline,`<div class="grid pl-page">${top()}${v==='all'?allView():p?pipeBody(p):`<section class="card s12">${empty('No pipelines yet.',`<button class="btn pri" data-act="plnew">${ic('plus')} New pipeline</button>`)}</section>`}</div>`)};

/* ================= home widgets (ids kept so saved layouts stay) ================= */
function wPl(z){plNorm();const ps=live(),D=deadlines(ps).filter(x=>x.due<=ymd(new Date(Date.now()+7*864e5))),n=z==='M'?4:z==='L'?6:9;
 const list=`<ul class="list tight">${D.slice(0,n).map(x=>`<li class="li" data-act="plopen" data-k="${x.k}" data-p="${x.p.id}" data-id="${x.c?x.c.id:x.t?x.t.id:''}" style="cursor:pointer"><span class="dot" style="background:${x.p.color}"></span><span class="sp ell">${esc(x.title)}</span><small class="${x.due<td?'bad':'mut'}" style="flex:none">${x.due<td?`${-daysTo(x.due)}d late`:dueShort(x.due)}</small></li>`).join('')||'<li class="empty">No deadlines this week.</li>'}</ul>`;
 if(z==='M')return list;
 const wk=`<div class="pl-wk">${ps.slice(0,z==='XL'?8:4).map(p=>{const s=pStats(p),t=s.doneWk+s.open;return`<a class="pl-wkr" href="#pipeline" data-act="plsel" data-id="${p.id}"><span class="row"><span class="dot" style="background:${p.color}"></span><span class="sp ell">${esc(p.name)}</span><small class="mut" style="flex:none;white-space:nowrap">${s.doneWk}/${t}${s.overdue?` · <span class="bad">${s.overdue}!</span>`:''}</small></span><span class="bar"><i style="width:${t?s.doneWk/t*100:0}%;background:${p.color}"></i></span></a>`}).join('')}</div>`;
 return z==='XL'?`<div class="pl-wx"><div>${list}</div><div>${wk}</div></div>`:wk+list}
function wPlCal(z,full){const ps=live(),k=z==='S'?1:z==='M'?3:6,out=[];for(let i=0;i<7;i++){const d=new Date();d.setDate(d.getDate()+i);const key=ymd(d),has=deadlines(ps).some(x=>x.due===key);out.push(`<div class="${i?'':'t'}">${fmtD(d,{weekday:'short'})}<b>${d.getDate()}</b>${has?'<span class="dot" style="margin:4px auto 0;display:block"></span>':'<span style="height:11px;display:block"></span>'}</div>`)}
 const up=deadlines(ps).filter(x=>x.due>=td).map(x=>({d:x.due,t:x.title,p:x.p,k:x.k,id:x.c?x.c.id:x.t?x.t.id:''}));
 const ls=`<ul class="list" style="margin-top:${z==='S'?0:12}px">${up.slice(0,full?30:k).map(x=>`<li class="li" data-act="plopen" data-k="${x.k}" data-p="${x.p.id}" data-id="${x.id}" style="cursor:pointer"><span class="mono mut" style="font-size:12px;flex:none">${dueShort(x.d)}</span><span class="sp ell">${esc(x.t)}</span><span class="pill" style="flex:none"><span class="dot" style="background:${x.p.color}"></span>${esc(x.p.name)}</span></li>`).join('')||'<li class="empty">Nothing planned ahead.</li>'}</ul>`;
 return z==='S'?ls:`<div class="wk">${out.join('')}</div>${ls}`}
Object.assign(W.pipeline,{t:'Pipelines',z:'L',body:(f,z)=>wPl(f?'XL':z)});
Object.assign(W.calendar,{t:'Pipeline calendar',body:(f,z)=>wPlCal(f?'L':z,f)});
WNAME.pipeline='Pipelines';WNAME.calendar='Pipeline calendar';WDESC.pipeline='Deadlines and weekly progress across pipelines';WDESC.calendar='Upcoming deadlines across pipelines';

/* ================= hooks used by index.html ================= */
plList=()=>P().map(p=>({id:p.id,name:p.name,kind:p.kind,color:p.color,arch:!!p.arch}));
plPostsOn=()=>[];
plSearch=()=>[...live().map(p=>({t:p.name,s:'Pipeline · '+(p.kind==='work'?'Work':'Personal'),i:'pipe',run:()=>{setUI('cur',p.id);go()}})),
 ...live().flatMap(p=>[...cardsOf(p).map(c=>({t:c.title,s:`${p.name} · ${colName(p,c.col)}`,i:'pipe',run:()=>openItem('card',p.id,c.id)})),...p.notes.map(n=>({t:n.text,s:p.name+' · note',i:'notes',run:()=>{setUI('cur',p.id);go()}})),...(cpOn(p)?p.plan.filter(r=>r.title).map(r=>({t:r.title,s:`${p.name} · content plan · ${r.fmt}`,i:'cal',run:()=>cpGo(p.id,r.id)})):[])])];
const pCtx=p=>{const o={name:p.name,kind:p.kind,deadline:p.deadline||null,stats:pStats(p),
 columns:p.cols.map(col=>({name:col.name,cards:colCards(p,col.id).slice(0,30).map(c=>({title:c.title,due:c.due||null,priority:c.prio||3,impact:c.impact||3,effort:c.effort||2,score:taskScore(c),tags:c.tags,checklist:(c.check||[]).length?`${c.check.filter(x=>x.d).length}/${c.check.length}`:null,focusMin:c.min||0}))})),
 notes:p.notes.slice(0,20).map(n=>n.text),nextUp:ladder().filter(t=>t.pl===p.id).slice(0,10).map(t=>({title:t.title,due:t.due,score:taskScore(t)}))};
 if(p.kind==='work'){const m=metrics(p);
  o.metrics={currency:CUR(),salaryThisMonth:m.sal.cur,totalReceived:m.got,salaryNextMonthProj:m.sal.next&&Math.round(m.sal.next),volume:{done:m.vol.done,target:m.vol.target,unit:m.vol.unit,projected:m.vol.proj},followers:m.fol.last,followersIn30dProj:m.fol.p30,viewsThisMonth:m.vw.cur,viewsNextMonthProj:m.vw.next&&Math.round(m.vw.next)}}
 return o};
plCtx=()=>({pipelines:live().map(pCtx),currentPipeline:(curP()||{}).name||null});

/* ================= open anything ================= */
function openItem(k,pid,id){const p=pById(pid);if(!p)return;if(k==='task'){const t=S.tasks.find(x=>x.id===id);if(t)taskModal(t);return}
 if(PLV.cur!==p.id&&k!=='pl'){setUI('cur',p.id)}if(cur!=='pipeline')location.hash='pipeline';else route();
 setTimeout(()=>{if(k==='card'){const c=cardsOf(p).find(x=>x.id===id);if(c)cardModal(p,c)}else if(k==='pl')setModal(p)},60)}

/* ================= dialogs ================= */
const segin=(o,cb)=>o.addEventListener('click',e=>{const b=e.target.closest('[data-segin] button');if(!b)return;const g=b.parentNode;$$('button',g).forEach(x=>x.classList.toggle('on',x===b));g.nextElementSibling.value=b.dataset.v;cb&&cb(g.dataset.segin,b.dataset.v)});
const segHtml=(n,v,opts)=>`<div class="seg" data-segin="${n}">${opts.map(([val,l])=>`<button type="button" class="${String(v)===String(val)?'on':''}" data-v="${val}">${l}</button>`).join('')}</div><input type="hidden" name="${n}" value="${v}">`;
const pick=(n,v,opts,cls='')=>`<div class="pl-pick ${cls}">${opts.map(([val,inner,st=''])=>`<label${st?` style="${st}"`:''}><input type="radio" name="${n}" value="${val}" ${String(v)===String(val)?'checked':''}><span>${inner}</span></label>`).join('')}</div>`;
const iconPick=v=>pick('icon',v,ICONS.map(i=>[i,ic(i)]),'pl-icp');
const colorPick=v=>pick('color',v,COLORS.map(c=>[c,'',`--c:${c}`]),'pl-sw');

function newModal(){const o=modal('New pipeline',`<label class="f">Name<input name="name" placeholder="e.g. YouTube channel, Client X, Home" required maxlength="40"></label>
 <div class="f">What is it?${pick('kind','personal',[['personal','<b>Personal</b><small class="mut">Board, calendar, notes and tasks</small>'],['work','<b>Work</b><small class="mut">Adds numbers: salary, work done, followers, views</small>']],'pl-kind')}</div>
 <details class="pl-more"><summary>More options</summary>
 <div class="f">Columns${pick('tpl','auto',[['auto','<b>Standard</b><small class="mut">To do → Doing → Review → Done</small>'],['content',`<b>Content</b><small class="mut">${TPL.content.cols.join(' → ')}</small>`],['project',`<b>Project</b><small class="mut">${TPL.project.cols.join(' → ')}</small>`]],'pl-tpl')}</div>
 <label class="f">Deadline <span class="dim">(optional)</span><input type="date" name="deadline"></label>
 <div class="f">Icon${iconPick('pipe')}</div><div class="f">Color${colorPick(COLORS[live().length%COLORS.length])}</div></details>`,d=>{
  const name=(d.name||'').trim();if(!name){toast('Give it a name');return false}const tpl=d.tpl==='auto'||!d.tpl?(d.kind==='work'?'work':'personal'):d.tpl;
  const p=mkPipe({name,kind:d.kind,tpl,icon:d.icon||'pipe',color:d.color||COLORS[0],order:Math.max(-1,...P().map(x=>x.order||0))+1,deadline:d.deadline||''});P().push(p);setUI('cur',p.id);log(`New ${d.kind} pipeline: ${name}`,'content');save();go()});$('.btn.pri',o).textContent='Create pipeline'}

function setModal(p){const vol=p.m.vol;
 const colRow=c=>`<div class="row pl-colr" data-cid="${c?c.id:''}"><input value="${esc(c?c.name:'')}" class="sp" placeholder="Column name" aria-label="Column name"><button type="button" class="x pl-on" data-cu aria-label="Move up" title="Move up">${ic('up')}</button><button type="button" class="x pl-on" data-cr aria-label="Remove column" title="Remove">${ic('trash')}</button></div>`;
 const secs=[['kanban','Board'],['plan','Content plan',1],['cal','Calendar'],['notes','Notes'],['tasks','Tasks'],['metrics','Numbers',1],['ai','Ask Sharabazan button']];
 const o=modal('Settings · '+esc(p.name),`<label class="f">Name<input name="name" value="${esc(p.name)}" required maxlength="40"></label>
 <div class="f">Type${pick('kind',p.kind,[['personal','<b>Personal</b>'],['work','<b>Work</b><small class="mut">adds numbers</small>']],'pl-kind')}</div>
 <div class="f">Columns <span class="dim">· left to right, the last one means done</span><div class="pl-cols">${p.cols.map(colRow).join('')}</div><button type="button" class="btn sm" data-ca style="width:max-content">${ic('plus')} Add column</button></div>
 <div class="f">Sections to show<div class="pl-pick pl-mods">${secs.map(([k,l,w])=>`<label${w?' data-work':''}><input type="checkbox" name="mod_${k}" ${p.mods[k]?'checked':''}><span>${l}</span></label>`).join('')}</div></div>
 <details class="pl-more"><summary>More options</summary>
 <label class="f">Deadline <span class="dim">(optional)</span><input type="date" name="deadline" value="${p.deadline||''}"></label>
 <div class="row" data-work><label class="f sp">Work needed per month<input type="number" name="vt" min="0" value="${vol.target||''}" placeholder="e.g. 20"></label><label class="f sp">Counted in<input name="vu" value="${esc(vol.unit||'tasks')}" maxlength="20" placeholder="tasks, videos, posts"></label></div>
 <div class="f">Icon${iconPick(p.icon)}</div><div class="f">Color${colorPick(p.color)}</div>
 <div class="row" style="flex-wrap:wrap;gap:8px"><button type="button" class="btn sm" data-mv="-1">${ic('left')} Move left</button><button type="button" class="btn sm" data-mv="1">Move right ${ic('right')}</button><button type="button" class="btn sm" data-dup>Duplicate</button></div></details>
 <button type="button" class="pl-lnk" data-arch style="color:var(--bad)">Archive this pipeline</button>`,d=>{
  const rows=$$('.pl-colr',o).map(r=>({id:r.dataset.cid||p.id+'-'+uid(),name:$('input',r).value.trim()})).filter(c=>c.name);if(!rows.length){toast('Keep at least one column');return false}
  const ids=new Set(rows.map(c=>c.id));p.cols=rows;for(const c of cardsOf(p))if(!ids.has(c.col)){c.col=rows[0].id;c.ord=999}cardsOf(p).forEach(c=>{const d=isDone(p,c);if(d&&!c.done){c.done=true;c.doneAt=c.doneAt||Date.now()}else if(!d&&c.done){c.done=false;c.doneAt=0}});
  const wasW=p.kind==='work';p.name=d.name.trim()||p.name;p.kind=d.kind;p.deadline=d.deadline||'';p.icon=d.icon||p.icon;p.color=d.color||p.color;
  for(const[k]of MODS)p.mods[k]=!!d['mod_'+k];if(p.kind==='work'&&!wasW){p.mods.metrics=true;p.mods.plan=true}
  p.m.vol.target=+d.vt||0;p.m.vol.unit=(d.vu||'tasks').trim()||'tasks';log('Edited pipeline: '+p.name,'content');save();plPaint()});
 const sync=()=>{const w=$('[name=kind]:checked',o).value==='work';$$('[data-work]',o).forEach(x=>x.hidden=!w)};sync();
 o.addEventListener('change',e=>{if(e.target.name==='kind')sync()});
 o.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;
  if(t.matches('[data-ca]')){const L=$$('.pl-colr',o),last=L[L.length-1];if(last)last.insertAdjacentHTML('beforebegin',colRow(null));else $('.pl-cols',o).insertAdjacentHTML('beforeend',colRow(null));const R=$$('.pl-colr',o);$('input',R[Math.max(0,R.length-2)]).focus()}
  else if(t.matches('[data-cu]')){const r=t.closest('.pl-colr');if(r.previousElementSibling)r.parentNode.insertBefore(r,r.previousElementSibling)}
  else if(t.matches('[data-cr]')){const r=t.closest('.pl-colr'),n=cardsOf(p).filter(c=>c.col===r.dataset.cid).length;if(n&&!await confirmBox('Remove this column?',`Its ${n} card${n>1?'s move':' moves'} to the first column when you save.`,'Remove'))return;r.remove()}
  else if(t.matches('[data-mv]')){const L=live(),i=L.indexOf(p),j=i+ +t.dataset.mv;if(j<0||j>=L.length)return;[L[i],L[j]]=[L[j],L[i]];L.forEach((x,k)=>x.order=k);save();plPaint();toast('Moved')}
  else if(t.matches('[data-dup]')){const q=JSON.parse(JSON.stringify(p)),nid=uid(),map={};q.id=nid;q.name=(p.name+' copy').slice(0,40);q.t=Date.now();q.order=(p.order||0)+.5;q.cols=p.cols.map(c=>{const id=nid+'-'+uid();map[c.id]=id;return{id,name:c.name}});
   q.cards=[];cardsOf(p).forEach(c=>S.tasks.push({...JSON.parse(JSON.stringify(c)),id:uid(),pl:nid,col:map[c.col],min:0,t:Date.now()}));q.notes=[];q.posts=[];q.m={sal:{},vw:{},fol:[],vol:{...p.m.vol,x:{}}};q.ai={};P().push(q);live().forEach((x,k)=>x.order=k);setUI('cur',nid);log('Duplicated pipeline: '+p.name,'content');save();o.remove();go();toast('Copied with its columns and cards')}
  else if(t.matches('[data-arch]')){if(!await confirmBox('Archive '+p.name+'?','It leaves the tabs. Nothing is deleted; bring it back any time from All pipelines.','Archive'))return;p.arch=true;if(PLV.cur===p.id)setUI('cur','');log('Archived pipeline: '+p.name,'content');save();o.remove();plPaint()}})}

function archModal(){const o=modal('Archived pipelines',`<ul class="list pl-arl"></ul>`,()=>{});$('.btn.pri',o).hidden=true;
 const draw=()=>{const A=P().filter(p=>p.arch);$('.pl-arl',o).innerHTML=A.map(p=>`<li class="li"><span class="dot" style="background:${p.color}"></span><span class="sp ell">${esc(p.name)} <small class="mut">${cardsOf(p).length} cards</small></span><button type="button" class="btn sm" data-rs="${p.id}">Restore</button><button type="button" class="btn sm" data-rm="${p.id}" style="color:var(--bad)">Delete forever</button></li>`).join('')||'<li class="empty">Nothing archived.</li>'};draw();
 o.addEventListener('click',async e=>{const b=e.target.closest('[data-rs],[data-rm]');if(!b)return;const p=pById(b.dataset.rs||b.dataset.rm);if(!p)return;
  if(b.dataset.rs){p.arch=false;p.order=live().length;log('Restored pipeline: '+p.name,'content')}else{if(!await confirmBox('Delete '+p.name+' forever?',`Its ${cardsOf(p).length} cards, notes and numbers go too. A backup is saved first.`))return;backupNow();S.tasks=S.tasks.filter(t=>t.pl!==p.id);S.pipes=P().filter(x=>x!==p);log('Deleted pipeline: '+p.name,'content')}
  save();draw();plPaint()})}

const ckRow=x=>`<div class="row pl-ckr" data-id="${x.id||''}"><input type="checkbox" class="pl-box" ${x.d?'checked':''} aria-label="Done"><input type="text" value="${esc(x.t)}" class="sp" aria-label="Step"><button type="button" class="x pl-on" data-rmck aria-label="Remove step">${ic('x')}</button></div>`;
function cardModal(p,c,preset={}){const isNew=!c,v=c||{title:preset.title||'',col:preset.col||p.cols[0].id,prio:3,impact:3,effort:2,tags:[],due:preset.due||'',check:[],desc:''},ci=p.cols.findIndex(x=>x.id===v.col),last=ci===p.cols.length-1;
 const o=modal(isNew?'New card':'Card',`<label class="f">What needs doing?<input name="title" value="${esc(v.title)}" required maxlength="300"></label>
 <div class="row"><label class="f sp">Column<select name="col">${p.cols.map(x=>`<option value="${x.id}" ${x.id===v.col?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label><label class="f sp">Deadline<input type="date" name="due" value="${v.due||''}"></label></div>
 <div class="f">Priority${segHtml('prio',v.prio||3,[1,2,3,4,5].map(x=>[x,x]))}</div>
 <details class="pl-more" open><summary>Notes</summary><label class="f"><textarea name="desc" rows="3" aria-label="Notes" placeholder="Details, links, context">${esc(v.desc||'')}</textarea></label></details>
 <details class="pl-more"><summary>Misc: impact ${v.impact||3} · effort ${v.effort||2}${c&&!isDone(p,c)?' · score '+taskScore(c):''}${(v.check||[]).length?' · '+(v.check||[]).length+' steps':''}${(v.tags||[]).length?' · '+(v.tags||[]).length+' tags':''}</summary><div class="f">Ranking</div><div class="f">Impact${segHtml('impact',v.impact||3,[1,2,3,4,5].map(x=>[x,x]))}</div><div class="f">Effort (1 = quick, 5 = big)${segHtml('effort',v.effort||2,[1,2,3,4,5].map(x=>[x,x]))}</div><label class="f">Pipeline<select name="pl">${live().map(x=>`<option value="${x.id}" ${x.id===p.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
 <div class="f">Steps<div class="pl-ck">${(v.check||[]).map(ckRow).join('')}</div><input class="pl-cki" placeholder="Add a step and press Enter" aria-label="New step"></div>
 <label class="f">Tags<input name="tags" value="${esc((v.tags||[]).join(', '))}" placeholder="comma separated"></label></details>
 ${isNew?'':`<div class="pl-cact">${last?'':`<button type="button" class="btn sm" data-next>${ci===p.cols.length-2?`${ic('check')} Mark done`:`Move to ${esc(p.cols[ci+1].name)} ${ic('right')}`}</button>`}<button type="button" class="btn sm" data-foc>${ic('play')} Start focus</button><span class="sp"></span><button type="button" class="pl-lnk" data-del style="color:var(--bad)">Delete</button></div><small class="dim">${c.min?'Focused '+hmin(c.min):'No focus time yet'}${c.t?' · added '+fmtD(new Date(c.t)):''}${c.doneAt?' · done '+fmtD(new Date(c.doneAt)):''}</small>`}`,d=>{
  const ck=$$('.pl-ckr',o).map(r=>({id:r.dataset.id||uid(),t:$('input[type=text]',r).value.trim(),d:$('input[type=checkbox]',r).checked})).filter(x=>x.t),pend=$('.pl-cki',o).value.trim();if(pend)ck.push({id:uid(),t:pend,d:false});
  const f={title:d.title.trim(),due:d.due||'',prio:+d.prio||3,impact:+d.impact||3,effort:+d.effort||2,tags:(d.tags||'').split(',').map(s=>s.trim().replace(/^#/,'')).filter(Boolean),desc:d.desc||'',check:ck};
  const q=pById(d.pl)||p;if(isNew){const n=newCard(q,{...f,col:q===p?d.col:''});log(`New card in ${q.name}: ${n.title}`,'content')}else{Object.assign(c,f);if(q!==p){c.pl=q.id;c.col=c.done?doneCol(q):q.cols[0].id;c.ord=999}else if(d.col!==c.col)moveCard(p,c,d.col)}save();plPaint();paintTasks()});
 segin(o);
 const ki=$('.pl-cki',o);ki.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const t=ki.value.trim();if(!t)return;$('.pl-ck',o).insertAdjacentHTML('beforeend',ckRow({t,d:false}));ki.value=''}});
 o.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.matches('[data-rmck]'))b.closest('.pl-ckr').remove();
  else if(b.matches('[data-foc]')){o.remove();focusCard(p,c)}
  else if(b.matches('[data-next]')){moveCard(p,c,p.cols[ci+1].id);save();o.remove();plPaint();paintTasks()}
  else if(b.matches('[data-del]')){if(!await confirmBox('Delete this card?',c.title))return;S.tasks=S.tasks.filter(x=>x!==c);log(`Deleted card in ${p.name}: ${c.title}`,'content');save();o.remove();plPaint()}});return o}

function sbModal(p){const o=modal('Ask Sharabazan',`<div class="pl-sb">${[['today','What should I do today?','Picks the most important cards in '+esc(p.name)+'.'],['week','How did this week go?','A short summary of what moved, what is stuck, and one next step.'],['notes','Turn my notes into cards',p.notes.length?`Makes cards from the ${p.notes.length} note${p.notes.length>1?'s':''} that are things to do.`:'You have no notes in this pipeline yet.']].map(([k,t,s])=>`<button type="button" class="pl-sbb" data-k="${k}" ${k==='notes'&&!p.notes.length?'disabled':''}><b>${t}</b><small class="mut">${s}</small></button>`).join('')}</div>`,()=>{});$('.btn.pri',o).hidden=true;$('[data-close]',o).textContent='Close';
 o.addEventListener('click',e=>{const b=e.target.closest('.pl-sbb');if(!b||b.disabled)return;o.remove();plAsk(b.dataset.k,p)})}

function dayModal(p,date){const o=modal('Add on '+fmtD(parseYmd(date),{weekday:'short',day:'numeric',month:'short'}),`<label class="f">Card<input name="title" required placeholder="What needs doing?"></label><label class="f">Column<select name="col">${p.cols.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label><small class="dim">Adds a card due that day to ${esc(p.name)}.</small>`,d=>{newCard(p,{title:d.title,col:d.col,due:date});log(`Added to ${p.name}: ${d.title}`,'content');save();plPaint()})}

function metModal(p,k){const m=p.m,L={sal:'Salary',vw:'Views per month',fol:'Followers',vol:'Work volume'}[k],monthK=k==='sal'||k==='vw';
 const list=()=>{if(monthK)return Object.entries(m[k]).filter(([,v])=>v!==''&&v!=null).sort((a,b)=>b[0].localeCompare(a[0])).map(([ym,v])=>`<li class="li"><span class="sp">${ymLabel(ym,{month:'long',year:'numeric'})}</span><b style="font-weight:500">${k==='sal'?money(+v):num(+v)}</b><button type="button" class="x pl-on" data-mdel="${ym}" aria-label="Delete">${ic('trash')}</button></li>`).join('');
  if(k==='fol')return m.fol.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(e=>`<li class="li"><span class="sp">${fmtD(parseYmd(e.date),{day:'numeric',month:'short',year:'numeric'})}</span><b style="font-weight:500">${num(+e.v)}</b><button type="button" class="x pl-on" data-mdel="${e.date}" aria-label="Delete">${ic('trash')}</button></li>`).join('');
  return Object.entries(m.vol.x||{}).filter(([,v])=>+v).sort((a,b)=>b[0].localeCompare(a[0])).map(([ym,v])=>`<li class="li"><span class="sp">${ymLabel(ym,{month:'long',year:'numeric'})} · extra done</span><b style="font-weight:500">${v}</b><button type="button" class="x pl-on" data-mdel="${ym}" aria-label="Delete">${ic('trash')}</button></li>`).join('')};
 const inner=monthK?`<div class="row"><label class="f sp">Month<input type="month" name="ym" value="${mo}" required></label><label class="f sp">${k==='sal'?'Amount, '+CUR():'Views that month'}<input type="number" name="v" min="0" step="any" required inputmode="decimal"></label></div>`
  :k==='fol'?`<div class="row"><label class="f sp">Date<input type="date" name="date" value="${td}" required></label><label class="f sp">Total followers now<input type="number" name="v" min="0" required inputmode="numeric"></label></div>`
  :`<div class="row"><label class="f sp">Monthly target<input type="number" name="vt" min="0" value="${m.vol.target||''}"></label><label class="f sp">Unit<input name="vu" value="${esc(m.vol.unit||'tasks')}" maxlength="20"></label></div><div class="row"><label class="f sp">Month<input type="month" name="ym" value="${mo}"></label><label class="f sp">Extra done, not on the board<input type="number" name="x" min="0" placeholder="0"></label></div><small class="dim">Cards moved into the last column count automatically.</small>`;
 const o=modal(L+' · '+esc(p.name),inner+`<ul class="list pl-ml" style="margin-top:6px;max-height:220px;overflow:auto"></ul>`,d=>{
  if(monthK){if(!/^\d{4}-\d{2}$/.test(d.ym||'')){toast('Month as YYYY-MM');return false}m[k][d.ym]=+d.v}
  else if(k==='fol'){m.fol=m.fol.filter(e=>e.date!==d.date);m.fol.push({date:d.date,v:+d.v})}
  else{m.vol.target=+d.vt||0;m.vol.unit=(d.vu||'tasks').trim()||'tasks';if(d.x!==''&&/^\d{4}-\d{2}$/.test(d.ym||'')){m.vol.x=m.vol.x||{};m.vol.x[d.ym]=+d.x||0}}
  log(`Logged ${L.toLowerCase()} in ${p.name}`,'content');save();plPaint()});
 const draw=()=>{$('.pl-ml',o).innerHTML=list()};draw();
 o.addEventListener('click',e=>{const b=e.target.closest('[data-mdel]');if(!b)return;const key=b.dataset.mdel;if(monthK)delete m[k][key];else if(k==='fol')m.fol=m.fol.filter(x=>x.date!==key);else delete m.vol.x[key];save();draw();plPaint()})}

/* ================= Sharabazan ================= */
async function plAsk(k,p){if(PLAI)return;if(!S.settings.dsKey.trim()&&!SAMPLE){toast('Add your DeepSeek key in Settings first');return}
 const id=k==='all'?'all':p.id+k,rd=()=>{if(cur==='pipeline')route()};
 if(k==='notes'&&!p.notes.length){toast('No notes in '+p.name);return}
 PLAI=id;rd();if(k!=='all')toast('Sharabazan is on it…');const C=k==='all'?plCtx():pCtx(p);let q;
 if(k==='notes')q=`Turn my quick notes in the "${p.name}" pipeline into kanban cards. Notes (each with its id): ${JSON.stringify(p.notes.map(n=>({id:n.id,text:n.text})))}. Columns: ${p.cols.map(c=>c.name).join(', ')}. For every note that is a concrete thing to do, call note_to_card once with pipeline "${p.name}", note_id, a short clear title (imperative, at most 8 words), and a due date or priority only if the note states one. Leave notes that are only thoughts. Then reply with one short English line saying how many cards you made.`;
 else if(k==='today')q=`Today is ${td}. Pipeline data: ${JSON.stringify(C)}. Suggest what I should work on today in "${p.name}". Reply in English, plain text, no tools: at most 4 lines starting with "- ", most important first, each naming a card or task and why (deadline, priority, overdue, volume target). Nothing else.`;
 else if(k==='week')q=`Weekly summary of my "${p.name}" pipeline for the week starting ${ymd(new Date(wkStart()))}. Done this week: ${JSON.stringify(cardsOf(p).filter(c=>isDone(p,c)&&c.doneAt>=wkStart()).map(c=>c.title))}. Data: ${JSON.stringify(C)}. Reply in English, plain text, no tools: at most 3 short sentences on what moved, what is stuck or overdue and how the metrics trend, then one line that starts with "Next:" and gives ONE concrete action. Nothing else.`;
 else q=`Today is ${td}. All my pipelines: ${JSON.stringify(C)}. Work pipelines matter more than personal ones. Plan my day across them. Reply in English, plain text, no tools: at most 5 lines starting with "- ", most important first, each with the pipeline name in brackets, the card, and why. Nothing else.`;
 let t='';try{t=await ask(q,{silent:true})}finally{PLAI=''}
 if(t&&!t.startsWith('⚠')){S.chat=S.chat.filter(m=>m.content!==t);if(k==='notes'){toast(t.trim().split('\n')[0].slice(0,140))}else if(k==='all'){S.plAi={today:{t:Date.now(),text:t.trim()}}}else{p.ai=p.ai||{};p.ai[k]={t:Date.now(),text:t.trim()}}log(`Sharabazan: ${k==='notes'?'notes to cards':k==='week'?'weekly summary':'today\'s work'}${p?' for '+p.name:''}`,'content');save()}
 else toast(t?t.replace(/^⚠\s*/,''):'Sharabazan is busy. Try again in a moment.');plPaint()}

const plArg=a=>findPl(a.pipeline)||curP();
TOOLS.push(
 ['add_card','Add a card to a pipeline\'s kanban board (first column unless a column is named).',{pipeline:{type:'string',description:'pipeline name; current one if omitted'},title:{type:'string'},column:{type:'string'},due:{type:'string',description:'YYYY-MM-DD'},priority:{type:'integer',minimum:1,maximum:5,description:'1 low .. 3 normal .. 5 high'},impact:{type:'integer',minimum:1,maximum:5},effort:{type:'integer',minimum:1,maximum:5},tags:{type:'array',items:{type:'string'}}},['title'],a=>{const p=plArg(a);if(!p)return'no pipelines';const col=fuzzy(p.cols,a.column);const c=newCard(p,{title:a.title,col:col&&col.id,due:a.due||'',prio:a.priority||3,impact:a.impact||3,effort:a.effort||2,tags:a.tags||[]});log(`Sharabazan added a card to ${p.name}: ${c.title}`,'content');save();plPaint();return'added to '+p.name}],
 ['move_card','Move the card whose title best matches to another column.',{pipeline:{type:'string'},title:{type:'string'},column:{type:'string'}},['title','column'],a=>{const ps=a.pipeline?[plArg(a)]:live();for(const p of ps){const c=findBy(cardsOf(p),a.title);if(!c)continue;const col=fuzzy(p.cols,a.column);if(!col)return'no column '+a.column+' in '+p.name;moveCard(p,c,col.id);save();plPaint();return`moved to ${col.name}`}return'not found'}],
 ['note_to_card','Turn one quick note of a pipeline into a kanban card and remove the note.',{pipeline:{type:'string'},note_id:{type:'string'},note:{type:'string',description:'note text, if the id is unknown'},title:{type:'string',description:'short card title'},due:{type:'string'},priority:{type:'integer',minimum:1,maximum:5}},[],a=>{const p=plArg(a);if(!p)return'no pipelines';const n=p.notes.find(x=>x.id===a.note_id)||fuzzy(p.notes,a.note,x=>x.text);if(!n)return'note not found';const long=n.text.length>(a.title||'').length;newCard(p,{title:a.title||n.text.split('\n')[0],desc:long&&a.title?n.text:'',due:a.due||'',prio:a.priority||3});p.notes=p.notes.filter(x=>x!==n);save();plPaint();return'ok'}],
 ['log_metric','Log a work metric for a pipeline: salary or views for a month, followers total on a date, or extra work done this month.',{pipeline:{type:'string'},metric:{type:'string',enum:['salary','views','followers','volume_done','volume_target']},value:{type:'number'},period:{type:'string',description:'YYYY-MM for salary/views/volume, YYYY-MM-DD for followers; now if omitted'}},['pipeline','metric','value'],a=>{const p=plArg(a);if(!p)return'no pipelines';const v=+a.value,m=p.m;
  if(a.metric==='salary'||a.metric==='views')m[a.metric==='salary'?'sal':'vw'][(a.period||mo).slice(0,7)]=v;else if(a.metric==='followers'){const d=a.period&&a.period.length===10?a.period:td;m.fol=m.fol.filter(e=>e.date!==d);m.fol.push({date:d,v})}else if(a.metric==='volume_target')m.vol.target=v;else{m.vol.x=m.vol.x||{};m.vol.x[(a.period||mo).slice(0,7)]=v}
  log(`Sharabazan logged ${a.metric} in ${p.name}`,'content');save();plPaint();return'ok'}]);

/* ================= terminal ================= */
function parseCard(a){const o={title:[],tags:[],prio:3,due:''},W=['mon','tue','wed','thu','fri','sat','sun'];
 for(const w of a){const l=w.toLowerCase();
  if(/^#\S+/.test(w))o.tags.push(w.slice(1));
  else if(/^!(1|2|3|low|med|medium|high)$/.test(l))o.prio={'1':2,low:2,'2':4,med:4,medium:4,'3':5,high:5}[l.slice(1)];
  else if(/^@/.test(l)){const v=l.slice(1);if(v==='today')o.due=td;else if(v==='tomorrow'||v==='tmr')o.due=tmr;else if(/^\d{4}-\d{2}-\d{2}$/.test(v))o.due=v;else if(W.includes(v.slice(0,3))){const d=parseYmd(td),t=W.indexOf(v.slice(0,3));let k=(t-((d.getDay()+6)%7)+7)%7||7;d.setDate(d.getDate()+k);o.due=ymd(d)}else if(/^\+?\d+d$/.test(v)){o.due=ymd(new Date(parseYmd(td).getTime()+parseInt(v.replace('+',''))*864e5))}else o.title.push(w)}
  else o.title.push(w)}
 o.title=o.title.join(' ');return o}
CMDS.pl=a=>{if(!a.length){const c=curP();return['Pipelines:',...live().map((p,i)=>`  ${i+1}. ${p.name} · ${p.kind==='work'?'work':'personal'} · ${pStats(p).open} open${p===c?'  ← current':''}`),'Usage: pl <name|number> · pl new <name> [work] · pl overview · pl compare']}
 if(a[0]==='new'){const w=a[a.length-1].toLowerCase()==='work',name=(w?a.slice(1,-1):a.slice(1)).join(' ').trim();if(!name)return['! Usage: pl new <name> [work]'];const p=mkPipe({name,kind:w?'work':'personal',tpl:w?'work':'personal',color:COLORS[live().length%COLORS.length],order:Math.max(-1,...P().map(x=>x.order||0))+1});P().push(p);setUI('cur',p.id);log(`New pipeline: ${name}`,'content');save();go();return[`+ ${w?'Work':'Personal'} pipeline "${name}" created`]}
 if(/^(ov|overview|all)$/i.test(a[0])){setUI('cur','all');setUI('allTab','dl');go();return['Opening all pipelines…']}if(/^(cmp|compare)$/i.test(a[0])){setUI('cur','all');setUI('allTab','cmp');go();return['Opening compare…']}
 const p=findPl(a.join(' '));if(!p)return[`! No pipeline "${a.join(' ')}". Type pl to list them.`];setUI('cur',p.id);go();return['Opening '+p.name+'…']};
CMDS.pipe=CMDS.pl;
CMDS.card=a=>{if(!a.length)return['! Usage: card <text> [#tag] [!high] [@tomorrow|@fri|@2026-12-31|@3d]'];const p=curP();if(!p)return['! No pipeline. Create one with pl new <name>'];const o=parseCard(a);if(!o.title)return['! The card needs a title'];
 const c=newCard(p,{title:o.title,due:o.due,prio:o.prio,tags:o.tags});log(`New card in ${p.name}: ${c.title}`,'content');save();plPaint();return[`+ Card added to ${p.name} · ${colName(p,c.col)}${o.due?' · due '+dueShort(o.due):''}${o.prio!==3?' · '+prioInfo(o.prio)[0]+' priority':''}`]};
CMDS.idea=a=>{if(!a.length)return['! Usage: idea <text>'];const p=pById('content')&&!pById('content').arch?pById('content'):live().find(x=>x.kind==='work')||curP();if(!p)return['! No pipeline'];const c=newCard(p,{title:a.join(' ')});log('Added idea: '+c.title,'content');save();plPaint();return['+ Idea added to '+p.name]};
{const h0=CMDS.help;CMDS.help=()=>{const out=[];for(const l of h0()){if(/^\s+idea </.test(l)){out.push('  idea <text>         add an idea to your content pipeline','  pl [name]           list or switch pipelines (pl new <name> [work])','  card <text>         add a card (= task) to the current pipeline (#tag !high @fri)')}else out.push(l)}return out}}

/* ================= actions & forms ================= */
const cardOf=a=>{const p=pById(a.dataset.p)||curP();return[p,p&&cardsOf(p).find(x=>x.id===a.dataset.id)]};
Object.assign(ACT,{
 plsel:a=>{const id=a.dataset.id;if(id==='ov'||id==='cmp'){setUI('allTab',id==='cmp'?'cmp':'dl');setUI('cur','all')}else setUI('cur',id);go()},
 plall:a=>{setUI('allTab',a.dataset.t);route()},
 pltab:a=>{const p=curP();if(!p)return;setUI('tabs',{...(PLV.tabs||{}),[p.id]:a.dataset.t});route()},
 plnew:()=>newModal(),plset:a=>{const p=pById(a.dataset.p)||curP();p&&setModal(p)},plarch:()=>archModal(),
 plnewcard:a=>{const p=curP();p&&cardModal(p,null,{col:a.dataset.col})},
 plcard:(a,e)=>{if(e.target.closest('button,input'))return;const[p,c]=cardOf(a);if(c)cardModal(p,c)},
 plfocus:a=>{const p=curP(),c=p&&cardsOf(p).find(x=>x.id===a.dataset.id);if(c)focusCard(p,c)},
 plopen:(a,e)=>{e.stopPropagation&&e.stopPropagation();openItem(a.dataset.k,a.dataset.p,a.dataset.id)},
 plday:(a,e)=>{if(e.target.closest('.ev'))return;const p=curP();if(p)dayModal(p,a.dataset.date)},
 plcm:a=>{const d=+a.dataset.d;setUI('cm',d?addMonths(PLV.cm||mo,d):'');route()},
 plcal:a=>{setUI('calAll',!!a.checked);route()},
 cpadd:()=>{const p=curP();p&&cpOn(p)&&cpAdd(p)},
 cpwk:a=>{const p=cpP(a);if(!p)return;const k=a.dataset.w||'-',all={...(PLV.cpw||{})},m={...(all[p.id]||{})},h=!m[k];if(h)m[k]=1;else delete m[k];all[p.id]=m;setUI('cpw',all);a.closest('tbody').classList.toggle('cp-hid',h);a.setAttribute('aria-expanded',String(!h));a.title=(h?'Show':'Hide')+' this week';if(!h)cpGrowAll()},
 cpmenu:(a,e)=>{e&&e.stopPropagation&&e.stopPropagation();cpMenu(a)},
 cpgo:(a,e)=>{e&&e.stopPropagation&&e.stopPropagation();cpGo(a.dataset.p,a.dataset.id)},
 idadd:()=>{const p=curP();p&&cpOn(p)&&idAdd(p)},
 idgo:(a,e)=>{e&&e.stopPropagation&&e.stopPropagation();const p=cpP(a)||curP();p&&idGo(p.id,a.dataset.id)},
 idfl:a=>{const p=curP();if(!p)return;setUI('idf',{...(PLV.idf||{}),[p.id]:a.dataset.k});route()},
 idtg:a=>{const[p,r,c]=idR(a);if(!r)return;const o=!c.classList.contains('id-op');setUI('ido',{...(PLV.ido||{}),[r.id]:o?1:0});c.classList.toggle('id-op',o);const b=$('.id-tg',c);b.setAttribute('aria-expanded',String(o));b.title=o?'Collapse':'Expand';if(o){idGrowAll();const t=$('.id-b textarea',c);t&&!t.value&&t.focus()}},
 iddel:async a=>{const[p,r]=idR(a);if(!r)return;if((r.title||r.idea||r.script||r.vo||r.hook||r.cta)&&!await confirmBox('Delete this idea?',(r.title?r.title+'. ':'')+'It also leaves the Content plan.','Delete'))return;p.plan=p.plan.filter(x=>x!==r);save();route();paint('calendar')},
 cpdel:async a=>{const[p,r]=cpR(a);if(!r)return;if((r.title||r.hook||r.script||r.cta||r.views||r.idea||r.vo)&&!await confirmBox('Delete this row?',(r.title?r.title+'. ':'')+(r.ib?'It also leaves Ideas.':'The row and its text go away.'),'Delete'))return;p.plan=p.plan.filter(x=>x!==r);save();route();paint('calendar')},
 pln2c:a=>{const p=curP(),n=p&&p.notes.find(x=>x.id===a.dataset.id);if(!n)return;const t=n.text.split('\n')[0].slice(0,120);newCard(p,{title:t,desc:n.text.length>t.length?n.text:''});p.notes=p.notes.filter(x=>x!==n);log(`Note → card in ${p.name}: ${t}`,'content');save();plPaint();toast(`Card added to ${colName(p,p.cols[0].id)} on the Board`)},
 plndel:a=>{const p=curP();if(!p)return;p.notes=p.notes.filter(x=>x.id!==a.dataset.id);save();plPaint()},
 plau:a=>{const au={hide:[],hk:[],...(PLV.au||{})},[f,v]=a.dataset.id?['hide',a.dataset.id]:['hk',a.dataset.k];au[f]=au[f].includes(v)?au[f].filter(x=>x!==v):[...au[f],v];setUI('au',au);route()},
 plaue:a=>{const p=pById(a.dataset.p);if(!p)return auModal(null);const k=a.dataset.k,key=a.dataset.key,v=k==='fol'?(p.m.fol.find(x=>x.date===key)||{}).v:p.m.vw[key];auModal({p,k,key,v})},
 plauk:a=>{setUI('au',{...(PLV.au||{}),k:a.dataset.k});route()},
 plauall:()=>{setUI('auAll',!PLV.auAll);route()},
 plmet:a=>{const p=curP();p&&metModal(p,a.dataset.k)},
 pltask:()=>{const p=curP();p&&cardModal(p,null)},
 plsb:()=>{const p=curP();p&&sbModal(p)},
 plaihide:a=>{const k=a.dataset.k;if(k==='all'){if(S.plAi&&S.plAi.today)S.plAi.today.hide=true}else{const p=curP();if(p&&p.ai&&p.ai[k])p.ai[k].hide=true}save();route()},
 plai:a=>plAsk(a.dataset.k,a.dataset.k==='all'?null:curP())});
Object.assign(FORMS,{
 plnote:d=>{const p=curP(),t=(d.text||'').trim();if(!p||!t)return;p.notes.unshift({id:uid(),text:t,t:Date.now()});save();plPaint();setTimeout(()=>{const i=$('[data-form=plnote] input');i&&i.focus()},30)}});
/* keyboard: Enter opens a focused card */
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches&&e.target.matches('.pl-c')){const[p,c]=cardOf(e.target);if(c)cardModal(p,c)}});

/* drag and drop: onto a column, or before a card */
let DRAG=null;
document.addEventListener('dragstart',e=>{const c=e.target.closest&&e.target.closest('.pl-c');if(c){DRAG=c.dataset.id;c.classList.add('pl-drag')}});
document.addEventListener('dragend',()=>{DRAG=null;$$('.pl-drag,.pl-before').forEach(x=>x.classList.remove('pl-drag','pl-before'));$$('.col.drop').forEach(x=>x.classList.remove('drop'))});
document.addEventListener('dragover',e=>{if(!DRAG)return;const col=e.target.closest&&e.target.closest('[data-pcol]');if(!col)return;e.preventDefault();$$('.pl-before').forEach(x=>x.classList.remove('pl-before'));const k=e.target.closest('.pl-c');if(k&&k.dataset.id!==DRAG)k.classList.add('pl-before')});
document.addEventListener('drop',e=>{const col=e.target.closest&&e.target.closest('[data-pcol]');if(!col||!DRAG)return;e.preventDefault();const p=curP(),c=p&&cardsOf(p).find(x=>x.id===DRAG);DRAG=null;if(!c)return;const k=e.target.closest('.pl-c');moveCard(p,c,col.dataset.pcol,k&&k.dataset.id!==c.id?k.dataset.id:null);save();plPaint();paint('tasks','status');Snd.click()});

/* ================= styles ================= */
{const st=document.createElement('style');st.id='pl-css';st.textContent=`
.pl-top{display:flex;gap:8px;align-items:center;min-width:0}
.pl-tabs{display:flex;gap:8px;overflow-x:auto;flex:1;min-width:0;scrollbar-width:none;padding:2px}.pl-tabs::-webkit-scrollbar{display:none}
.pl-tab{display:inline-flex;align-items:center;gap:8px;padding:10px 16px;border-radius:14px;background:var(--s2);border:1px solid transparent;color:var(--mut);cursor:pointer;white-space:nowrap;font:inherit;font-size:14px;flex:none;transition:color .15s,border-color .15s}
.pl-tab:hover{color:var(--ink)}
.pl-tab.on{background:var(--s3);color:var(--ink);border-color:color-mix(in srgb,var(--pc,var(--acc)) 70%,transparent)}
.pl-tab .dot{background:var(--pc);width:8px;height:8px}
.pl-tab small{font-size:11px;color:var(--dim);padding:1px 6px;border-radius:6px;background:rgba(127,127,127,.14)}
.pl-tab .i{width:16px;height:16px}
.pl-addt{background:transparent;border:1px dashed var(--line)}
.pl-all{--pc:var(--acc)}
.pl-main{padding:20px}
.pl-hd{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.pl-hd h2{font-size:22px;font-weight:500;margin:0}
.pl-sum{font-size:13px;margin-top:3px}
.pl-act{display:flex;gap:8px;align-items:center;margin-left:auto}
.pl-ic{width:42px;height:42px;border-radius:13px;display:grid;place-items:center;background:color-mix(in srgb,var(--pc) 18%,transparent);color:var(--pc);flex:none}.pl-ic .i{width:20px;height:20px}
.pl-views{margin:18px 0 16px;max-width:100%;overflow-x:auto;scrollbar-width:none}.pl-views::-webkit-scrollbar{display:none}
.pl-views button{flex:none;white-space:nowrap;display:inline-flex;align-items:center;gap:6px;padding:7px 14px}
.pl-n{font-size:11px;min-width:18px;padding:0 5px;border-radius:9px;background:rgba(127,127,127,.2);color:var(--ink);text-align:center}
.pl-pane{width:100%;min-width:0}.pl-pane .list{grid-template-columns:1fr!important}.pl-pane>.list,.pl-pane>.ladder{width:100%}.pl-pane .li{box-sizing:border-box}
.pl-hint{font-size:13px;color:var(--mut);margin:0 0 12px}
.pl-empty{display:grid;justify-items:center;gap:12px;text-align:center;padding:36px 16px;color:var(--mut)}.pl-empty p{margin:0;max-width:420px;font-size:14px}
.pl-lnk{background:none;border:0;padding:0;font:inherit;font-size:13px;color:var(--acc);cursor:pointer;text-decoration:underline;text-underline-offset:3px}
.pl-link{cursor:pointer}
.pl-kb .col{min-height:200px;display:flex;flex-direction:column}
.pl-kb .col h3{margin-bottom:10px}
.pl-c{position:relative;cursor:pointer;padding:11px 12px 11px 15px}
.pl-c:hover{outline:1px solid color-mix(in srgb,var(--acc) 45%,transparent)}.pl-c:focus-visible{outline:2px solid var(--acc)}
.pl-c.pl-drag{opacity:.4}.pl-c.pl-before{box-shadow:0 -3px 0 0 var(--acc)!important}
.pl-dn .pl-ct{opacity:.55;text-decoration:line-through}
.pl-pr{position:absolute;left:5px;top:11px;bottom:11px;width:3px;border-radius:3px}
.pl-ct{line-height:1.35;word-break:break-word;font-size:14px}
.pl-meta{display:flex;flex-wrap:wrap;gap:4px 10px;margin-top:7px;font-size:12px;color:var(--mut)}
.pl-meta span{display:inline-flex;align-items:center;gap:4px}.pl-meta .i{width:12px;height:12px}
.pl-tg{color:var(--acc)}
.pl-sc{font-variant-numeric:tabular-nums;padding:0 6px;border-radius:6px;background:rgba(127,127,127,.16);color:var(--ink)}
.pl-addc{margin-top:auto;width:100%;border:1px dashed var(--line);background:transparent;color:var(--mut);border-radius:12px;padding:9px;cursor:pointer;font:inherit;font-size:13px}.pl-addc:hover{color:var(--ink);border-color:var(--acc)}
.pl-calh{gap:8px;margin-bottom:12px;flex-wrap:wrap}.pl-mo{min-width:140px;text-align:center;font-weight:500}
.pl-chk{display:inline-flex;align-items:center;gap:10px;font-size:13px;color:var(--mut);cursor:pointer}
input[type=checkbox].pl-box{width:22px;height:22px;border-radius:7px;background:transparent;border:2px solid var(--dim);box-shadow:none;flex:none}input[type=checkbox].pl-box::before{display:none}input[type=checkbox].pl-box:checked{background:var(--acc);border-color:var(--acc)}input[type=checkbox].pl-box:checked::after{content:"";position:absolute;left:6px;top:2px;width:5px;height:10px;border:solid #1a1205;border-width:0 2px 2px 0;transform:rotate(45deg)}
.pl-cal .d .ev.pl-ev{background:color-mix(in srgb,var(--pc,var(--acc)) 24%,transparent);cursor:pointer}
.pl-cal .d .ev.pl-post{border-left:2px solid var(--pc)}.pl-cal .d .ev.dn{opacity:.5;text-decoration:line-through}
.pl-cal .d .ev.pl-dl{background:color-mix(in srgb,var(--bad) 22%,transparent)}
.pl-nf{margin-bottom:12px}.pl-ago{display:block;font-size:11px;margin-top:2px}
.pl-date{font-size:12px;flex:none;min-width:64px}
.x.pl-on{opacity:1!important}
.pl-mets{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}@container (max-width:620px){.pl-mets{grid-template-columns:1fr}}
.pl-met{background:var(--s2);border-radius:18px;padding:16px;display:grid;gap:6px;min-width:0;align-content:start}
.pl-mv{font-weight:300;font-size:30px;letter-spacing:-.02em;line-height:1.1}.pl-mv small{font-size:15px;color:var(--mut)}
.pl-ch{margin-top:4px}
.pl-h3{font-size:13px;font-weight:500;color:var(--mut);margin:16px 0 8px}.pl-h3:first-child{margin-top:0}
.pl-ai{display:grid;gap:6px;padding:12px 14px;border-radius:16px;background:color-mix(in srgb,var(--acc) 9%,var(--s2));margin-top:14px;line-height:1.5;font-size:14px}
.pl-wkl{display:grid!important;gap:6px}.pl-wkl .bar{display:block}
.pl-tb{width:100%;border-collapse:collapse;font-size:13px}.pl-tb th,.pl-tb td{padding:9px 12px;text-align:right;border-bottom:1px solid var(--line);white-space:nowrap}
.pl-tb th{font-weight:500}.pl-tb tbody th{text-align:left;color:var(--mut);font-weight:400}.pl-tb thead th{color:var(--ink)}.pl-tb td.best{color:var(--acc);font-weight:600}
.pl-tb .pl-grp th{text-align:left;color:var(--ink);font-weight:500;padding-top:18px;border-bottom:0}
.pl-hide{display:none!important}
.pl-au{margin-top:28px;display:grid;gap:14px;min-width:0}
.pl-auh{display:flex;align-items:center;gap:10px}.pl-auh h3{margin:0;font-size:18px;font-weight:500}
.pl-auc{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.pl-chip{display:inline-flex;align-items:center;gap:7px;padding:7px 13px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--mut);font:inherit;font-size:13px;cursor:pointer}
.pl-chip .dot{background:var(--pc);width:8px;height:8px;opacity:.35}.pl-chip:hover{color:var(--ink)}
.pl-chip.on{background:var(--s3);color:var(--ink);border-color:color-mix(in srgb,var(--pc,var(--acc)) 65%,transparent)}.pl-chip.on .dot{opacity:1}
.pl-sep{width:1px;height:22px;background:var(--line);margin:0 4px}
.pl-auch{background:var(--s2);border-radius:18px;padding:16px 16px 10px;display:grid;gap:10px;min-width:0}.pl-auch>b{font-weight:500;font-size:15px}
.pl-ausg{width:max-content;max-width:100%}.pl-ausg button{padding:6px 14px}
.pl-leg{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:13px}.pl-leg>span{display:inline-flex;align-items:center;gap:6px}.pl-leg b{font-weight:500}.pl-leg small{font-size:11px}
.pl-mlc text{font-size:12px}.pl-mlc .ln{stroke-width:2.6}
.pl-aut .dot{display:inline-block;vertical-align:middle}
.pl-pick{display:flex;flex-wrap:wrap;gap:8px}.pl-pick label{cursor:pointer;position:relative}.pl-pick input{position:absolute;opacity:0;pointer-events:none}
.pl-pick span{display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border-radius:14px;background:var(--s2);border:1px solid transparent;color:var(--ink);font-size:13px}
.pl-pick input:checked+span{border-color:var(--acc);background:color-mix(in srgb,var(--acc) 14%,var(--s2))}.pl-pick input:focus-visible+span{outline:2px solid var(--acc)}
.pl-kind label,.pl-tpl label{flex:1 1 200px}.pl-kind span,.pl-tpl span{display:grid;gap:3px;width:100%;box-sizing:border-box;padding:12px 14px}.pl-kind b,.pl-tpl b{font-weight:500;font-size:14px}
.pl-icp span{padding:8px}.pl-icp .i{width:18px;height:18px}
.pl-sw span{width:28px;height:28px;padding:0;border-radius:50%;background:var(--c)!important;border:2px solid transparent}.pl-sw input:checked+span{border-color:var(--ink)}
.pl-mods span{padding:7px 11px}
.pl-more{border-top:1px solid var(--line);padding-top:12px}.pl-more>summary{cursor:pointer;color:var(--mut);font-size:13px;margin-bottom:4px}.pl-more[open]>summary{margin-bottom:12px}.pl-more>*+*{margin-top:12px}
.pl-colr,.pl-ckr{gap:6px;margin-bottom:6px}.pl-colr input,.pl-ckr input[type=text]{min-height:36px}
.pl-cact{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.pl-sb{display:grid;gap:10px}.pl-sbb{display:grid;gap:3px;text-align:left;padding:14px 16px;border-radius:16px;background:var(--s2);border:1px solid transparent;color:var(--ink);cursor:pointer;font:inherit}.pl-sbb:hover:not(:disabled){border-color:var(--acc)}.pl-sbb:disabled{opacity:.5;cursor:default}.pl-sbb b{font-weight:500}
.pl-tag{padding:1px 8px;font-size:11px;margin-right:4px}.pl-tag .dot{background:var(--pc)}
.pl-wk{display:grid;gap:8px;margin-bottom:10px}.pl-wkr{display:grid;gap:5px;text-decoration:none;color:inherit}.pl-wkr .bar{display:block}
.pl-wx{display:grid;grid-template-columns:1.4fr 1fr;gap:18px}@container (max-width:560px){.pl-wx{grid-template-columns:1fr}}
.cp-wrap{overflow:auto;border:1px solid var(--line);border-radius:16px;max-width:100%;-webkit-overflow-scrolling:touch}
table.cp{width:100%;min-width:1000px;border-collapse:separate;border-spacing:0;table-layout:fixed;font-size:13.5px}
.cp col.c-dt{width:128px}.cp col.c-dw{width:52px}.cp col.c-f{width:118px}.cp col.c-st{width:116px}.cp col.c-vw{width:96px}.cp col.c-x{width:70px}
.cp col.c-ti{width:27%}.cp col.c-ho{width:33%}.cp col.c-cta{width:24%}
.cp .cp-vw{text-align:right}.cp td.cp-vw .cp-in{height:40px;text-align:right;font-variant-numeric:tabular-nums}.cp td.cp-vw .cp-in::placeholder{color:var(--dim)}
.cp th{position:sticky;top:0;z-index:2;background:linear-gradient(var(--s2),var(--s2)),var(--s1);text-align:left;font-weight:500;font-size:12px;color:var(--mut);padding:10px 10px;border-bottom:1px solid var(--line);white-space:nowrap}
.cp td{padding:0;border-bottom:1px solid var(--line);vertical-align:top;background:transparent}
.cp td+td,.cp th+th{border-left:1px solid color-mix(in srgb,var(--line) 60%,transparent)}
.cp tbody tr:last-child td{border-bottom:0}
.cp tbody tr:hover td{background:color-mix(in srgb,var(--ink) 3%,transparent)}
.cp .cp-dt,.cp tbody tr:hover td.cp-dt{position:sticky;left:0;z-index:1;background:linear-gradient(var(--s2),var(--s2)),var(--s1);box-shadow:1px 0 0 var(--line)}.cp th.cp-dt{z-index:3}
.cp tr.cp-today td.cp-dt{box-shadow:inset 3px 0 0 var(--acc),1px 0 0 var(--line)}
.cp tr.cp-flash td{background:color-mix(in srgb,var(--acc) 14%,transparent)!important;transition:background .3s}
.cp .cp-in{display:block;width:100%;box-sizing:border-box;border:0!important;background:transparent!important;color:var(--ink);font:inherit;font-size:13.5px;line-height:1.45;padding:10px;margin:0;border-radius:0;box-shadow:none!important;min-height:0;outline:none;resize:none;overflow:hidden}
.cp textarea.cp-in{min-height:40px;field-sizing:content}
.cp textarea.cp-in:not(:focus){max-height:6.4em}
.cp textarea.cp-in.cp-more:not(:focus){-webkit-mask-image:linear-gradient(#000 calc(100% - 1.4em),transparent);mask-image:linear-gradient(#000 calc(100% - 1.4em),transparent)}
.cp .cp-in::placeholder{color:transparent}.cp .cp-in:focus::placeholder{color:var(--dim)}
.cp td:focus-within{box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--acc) 70%,transparent);background:color-mix(in srgb,var(--acc) 6%,transparent)}
.cp td.cp-dt:focus-within{background:linear-gradient(color-mix(in srgb,var(--acc) 8%,transparent),color-mix(in srgb,var(--acc) 8%,transparent)),var(--s1)}
.cp input[type=date].cp-in{height:40px;font-variant-numeric:tabular-nums;padding:0 8px;font-size:13px}
.cp-dw{padding:11px 0 0 10px!important;color:var(--mut);font-size:12.5px;white-space:nowrap}.cp-dw.we{color:var(--acc)}
.cp-ti .cp-in,.cp-title .cp-in{font-weight:500}
.cp td>.cp-pill{margin:8px}
.cp-pill{display:inline-flex;align-items:center;gap:6px;max-width:calc(100% - 16px);padding:4px 11px;border-radius:999px;border:1px solid color-mix(in srgb,var(--fc) 45%,transparent);background:color-mix(in srgb,var(--fc) 18%,transparent);color:color-mix(in srgb,var(--fc) 80%,var(--ink));font:inherit;font-size:12.5px;font-weight:500;cursor:pointer;white-space:nowrap;line-height:1.4}
button.cp-pill:hover{background:color-mix(in srgb,var(--fc) 28%,transparent)}button.cp-pill:focus-visible{outline:2px solid var(--fc);outline-offset:1px}
.cp-pill.cp-st{background:transparent;border-color:var(--line);color:var(--ink);font-weight:400}.cp-pill.cp-st i{width:8px;height:8px;border-radius:50%;background:var(--fc);flex:none}
.cp tr.cp-posted .cp-in{color:var(--mut)}
.cp-x{text-align:center}.cp-x .x{margin-top:7px;opacity:0!important;transition:opacity .12s}.cp tr:hover .cp-x .x,.cp-x .x:focus-visible{opacity:.7!important}
@media(hover:none){.cp-x .x{opacity:.5!important}}
.cp-menu{min-width:170px}.cp-menu button{justify-content:space-between;padding:7px 10px}.cp-menu .cp-pill{cursor:pointer}.cp-menu .i{width:16px;height:16px;color:var(--mut)}
.cp tr.cp-wh td{padding:0;background:color-mix(in srgb,var(--ink) 2.5%,transparent)!important;border-bottom:1px solid var(--line)}.cp tbody+tbody tr.cp-wh td{border-top:1px solid var(--line);box-shadow:inset 0 5px 0 color-mix(in srgb,var(--ink) 4%,transparent)}
.cp-wt{position:sticky;left:0;display:inline-flex;align-items:center;gap:8px;border:0;background:transparent;color:var(--mut);font:inherit;font-size:12.5px;padding:7px 12px;cursor:pointer;white-space:nowrap;border-radius:8px;width:max-content}.cp-wt>*{flex:none}.cp-wt b{color:var(--ink);font-weight:500}.cp-wt:hover b{color:var(--acc)}.cp-wt .i{width:14px;height:14px;transition:transform .15s}
.cp-hid tr[data-r]{display:none}.cp-hid .cp-wt .i{transform:rotate(-90deg)}.cp tbody.cp-hid tr.cp-wh td{border-bottom:0}
.cp-add{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;margin-top:10px;border:1px dashed var(--line);background:transparent;color:var(--mut);border-radius:14px;padding:11px;cursor:pointer;font:inherit;font-size:14px}.cp-add:hover{color:var(--ink);border-color:var(--acc)}.cp-add .i{width:16px;height:16px}
.cp-empty{margin:14px 0 0;text-align:center;color:var(--mut);font-size:14px}.cp-wrap:has(tbody:not(:empty))~.cp-empty{display:none}
.cp-foot{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;margin-top:12px;font-size:13px}
.cp-leg{display:flex;flex-wrap:wrap;gap:6px 14px}.cp-leg span{display:inline-flex;align-items:center;gap:6px;color:var(--mut)}.cp-leg i{width:9px;height:9px;border-radius:3px;background:var(--fc)}.cp-leg b{color:var(--ink);font-weight:500}
.pl-cal .d .ev.cp-ev{border-left:3px solid var(--pc);background:color-mix(in srgb,var(--pc) 18%,transparent)}
@media(max-width:700px){table.cp{min-width:820px;font-size:13px}.cp col.c-dt{width:108px}.cp col.c-dw{width:44px}.cp col.c-f{width:104px}.cp input[type=date].cp-in{padding:0 4px 0 8px;font-size:12.5px}.cp-dw{padding-left:8px!important}.cp-foot small{display:none}}
.id-top{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin-bottom:12px}.id-top small{font-size:12.5px}
.id-list{display:flex;flex-direction:column;gap:10px}
.id-card{border:1px solid var(--line);border-radius:16px;background:color-mix(in srgb,var(--ink) 2.5%,transparent);padding:8px 10px 10px;transition:border-color .15s}
.id-card:focus-within{border-color:color-mix(in srgb,var(--acc) 55%,var(--line))}
.id-h{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px}
.id-tg{border:0;background:transparent;color:var(--mut);cursor:pointer;padding:6px;border-radius:8px;display:inline-flex}.id-tg .i{width:16px;height:16px;transition:transform .15s}.id-card:not(.id-op) .id-tg .i{transform:rotate(-90deg)}
.id-in{font:inherit;color:var(--ink);background:transparent!important;border:1px solid transparent!important;border-radius:10px;box-shadow:none!important;outline:none;min-height:0}
.id-in:hover{border-color:var(--line)!important}.id-in:focus{border-color:color-mix(in srgb,var(--acc) 60%,transparent)!important}
.id-dt{width:138px;height:36px;padding:0 8px;font-size:13px;font-variant-numeric:tabular-nums;color:var(--mut)}
.id-ti{flex:1;min-width:180px;height:36px;padding:0 10px;font-size:15px;font-weight:600}
.id-st{flex:none}.id-pl:empty{display:none}.id-nd:not(:focus){color:var(--dim)}
.id-ck{display:inline-flex;align-items:center;gap:8px;font-size:13px;color:var(--mut);cursor:pointer;white-space:nowrap}.id-ck input{transform:scale(.8);margin:-3px -5px!important}.id-ck input:checked+span{color:var(--ink)}
.id-ac{display:inline-flex;gap:2px;margin-left:auto}.id-ac .x{opacity:.55}.id-ac .x:hover{opacity:1}
.id-sn{margin:4px 6px 2px 38px;font-size:13px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}.id-card.id-op .id-sn{display:none}
.id-b{display:none;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:8px}.id-card.id-op .id-b{display:grid}
.id-f{display:flex;flex-direction:column;gap:4px;min-width:0}.id-f>span{font-size:11.5px;letter-spacing:.04em;text-transform:uppercase;color:var(--dim);padding-left:4px}
.id-f textarea.id-in{width:100%;box-sizing:border-box;min-height:96px;resize:vertical;padding:10px;font-size:14px;line-height:1.55;white-space:pre-wrap;border-color:var(--line)!important;background:color-mix(in srgb,var(--ink) 2%,transparent)!important;overflow:hidden}
.id-f textarea.id-in::placeholder{color:var(--dim)}
.id-card.id-done{opacity:.72}.id-card.id-done:focus-within,.id-card.id-done:hover{opacity:1}
.id-card.cp-flash{border-color:var(--acc)}
.cp-x{white-space:nowrap}.cp-x .cp-ig.has{opacity:.55!important}.cp-x .x+.x{margin-left:-2px}
@media(max-width:1100px){.id-b{grid-template-columns:1fr}}
@media(max-width:700px){.id-h{gap:6px}.id-card{padding:6px 8px 10px}.id-dt{width:112px;padding:0 4px}.id-ac{order:1}.id-ti{min-width:0;flex-basis:100%;order:2}.id-ck{order:3}.id-sn{margin-left:6px}}
@media(max-width:700px){.pl-main{padding:16px}.pl-hd{gap:10px}.pl-act{width:100%;margin-left:0}.pl-act .btn.pri{flex:1;justify-content:center}.pl-lbl{display:none}.pl-all{padding:10px 12px}.pl-kb{grid-auto-flow:column}}
`;document.head.append(st)}

/* ================= boot ================= */
plInit();
if(cur==='pipeline'||cur==='home'||cur==='tasks')route();
window.__pl={plInit,plNorm,plMergeCards,cardsOf,metrics,monthly,snaps,volume,linreg,deadlines,pStats};
}).toString()+')()');
