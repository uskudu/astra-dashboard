/* Astra · Insights
   One page, two tabs: Weekly report (Sat–Fri) and Monthly audit.
   Everything is computed from Astra's own data (tasks, focus, workouts, WHOOP from 2026-11-16, meals, money, reading, goals).
   Sharabazan only writes optional narrative summaries, stored in S.insr {key:{t,text}}.
   Loaded after index.html's main script and evaluated through window.__astraIn, like pipelines.js. */
(window.__astraIn||(()=>console.error('Insights: Astra bridge missing')))('('+(()=>{
'use strict';
const WCUT='2026-11-16';
const IV=Object.assign({tab:'week',wk:0,m:0},store.get('astra.ins')||{});delete IV.wi;
const setV=(k,v)=>{IV[k]=v;store.set('astra.ins',IV)};
let BUSY='';

/* ================= helpers ================= */
const addD=(s,n)=>{const d=parseYmd(s);d.setDate(d.getDate()+n);return ymd(d)};
const days=(a,b)=>{const o=[];for(let d=a;d<=b;d=addD(d,1))o.push(d);return o};
const tot=a=>a.reduce((s,v)=>s+(+v||0),0);
const mean=a=>{const v=a.filter(x=>x!=null&&isFinite(x));return v.length?avg(v):null};
const med=a=>{const v=a.filter(x=>x!=null&&isFinite(x)).sort((x,y)=>x-y);return v.length?v[Math.floor(v.length/2)]:null};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const pct=v=>Math.round(v*100)+'%';
const sgn=v=>v>0?'+':v<0?'−':'±';
const fx=(v,d=1)=>v==null?'—':(Math.round(v*10**d)/10**d).toLocaleString('en-US');
const dLbl=d=>fmtD(parseYmd(d),{weekday:'short',day:'numeric',month:'short'});
const kcalOf=M=>M.reduce((s,x)=>s+(+x.kcal||0),0),protOf=M=>M.reduce((s,x)=>s+(+x.p||0),0);
const pipes=()=>(Array.isArray(S.pipes)?S.pipes:[]);
const insr=()=>S.insr&&typeof S.insr==='object'?S.insr:(S.insr={});
try{VHL.insr='Insights'}catch(e){}

/* one row per day, built once per render */
let TB=null;
function table(){if(TB)return TB;const A=dayAct(),P=pagesByDay(),wh={},wk={},tx={},ml={};
 for(const w of S.whoop||[])if(w.date>=WCUT)wh[w.date]=w;
 for(const w of S.workouts||[])(wk[w.date]=wk[w.date]||[]).push(w);
 for(const t of S.tx||[])(tx[t.date]=tx[t.date]||[]).push(t);
 for(const m of S.meals||[])(ml[m.date]=ml[m.date]||[]).push(m);
 const C={};
 TB=d=>C[d]||(C[d]=(()=>{const a=A[d]||{},w=wh[d],W=wk[d]||[],T=tx[d]||[],M=ml[d]||[];
  return{d,focus:a.focus||0,tasks:a.tasks||0,train:W.length,load:W.reduce((s,x)=>s+wLoad(x),0),
   sleep:w?.sleepH??null,rec:w?.recovery??null,hrv:w?.hrv??null,rhr:w?.rhr??null,strain:w?.strain??null,need:w&&w.need!=null?w.need/60:null,bed:w&&w.bed!=null?bedN(w.bed):null,burn:w?.kcal??null,
   kcal:M.length>=2?kcalOf(M):null,p:M.length>=2?protOf(M):null,meals:M.length,
   inc:tot(T.filter(t=>t.amount>0).map(t=>t.amount)),exp:-tot(T.filter(t=>t.amount<0).map(t=>t.amount)),flex:-tot(T.filter(t=>t.amount<0&&!FIXED.has(t.cat)).map(t=>t.amount)),cats:T.filter(t=>t.amount<0),
   pages:P[d]||0,act:!!A[d]||!!w||T.length>0}})());
 setTimeout(()=>TB=null,0);return TB}

/* everything that happened between two dates (inclusive, never past today) */
function agg(a,b){const R=table(),e=b>td?td:b,L=a>e?[]:days(a,e).map(R),v=k=>L.map(r=>r[k]).filter(x=>x!=null),inR=d=>d>=a&&d<=e;
 const done=S.tasks.filter(t=>t.done&&t.doneAt&&inR(ymd(new Date(t.doneAt))));
 const Wt=(S.weights||[]).filter(w=>inR(w.date)).sort((x,y)=>x.date.localeCompare(y.date));
 const rows=pipes().flatMap(p=>(p.plan||[]).map(r=>({...r,pn:p.name}))).filter(r=>r.date&&inR(r.date));
 const pro=+S.settings.pro||0,bed=v('bed');
 return{a,b:e,n:L.length,L,focus:tot(L.map(r=>r.focus)),focusDays:L.filter(r=>r.focus).length,tasks:done.length,done,created:S.tasks.filter(t=>t.t&&inR(ymd(new Date(t.t)))).length,
  train:tot(L.map(r=>r.train)),load:tot(L.map(r=>r.load)),sleep:mean(v('sleep')),need:mean(v('need')),rec:mean(v('rec')),hrv:mean(v('hrv')),rhr:mean(v('rhr')),strain:mean(v('strain')),burn:mean(v('burn')),
  bedM:med(bed),bedSd:bed.length>=3?sd(bed):null,wDays:v('rec').length,
  kcal:mean(v('kcal')),p:mean(v('p')),foodDays:v('kcal').length,pHit:v('p').filter(x=>pro&&x>=pro*.9).length,
  inc:tot(L.map(r=>r.inc)),exp:tot(L.map(r=>r.exp)),flex:tot(L.map(r=>r.flex)),cats:L.flatMap(r=>r.cats),
  pages:tot(L.map(r=>r.pages)),act:L.filter(r=>r.act).length,
  wt:Wt.length>=2?+Wt[Wt.length-1].kg-+Wt[0].kg:null,wLast:Wt.length?+Wt[Wt.length-1].kg:null,
  plan:rows.length,pub:rows.filter(r=>r.st==='Published').length,views:tot(rows.map(r=>+r.views||0)),
  books:(S.books||[]).filter(x=>x.finished&&inR(x.finished)).length}}

/* ================= stats: OLS with coefficient standard errors ================= */
function minv(M){const n=M.length,A=M.map((r,i)=>[...r,...[...Array(n)].map((_,j)=>+(i===j))]);
 for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;if(Math.abs(A[p][c])<1e-10)return null;[A[c],A[p]]=[A[p],A[c]];const v=A[c][c];for(let j=0;j<2*n;j++)A[c][j]/=v;
  for(let r=0;r<n;r++)if(r!==c){const f=A[r][c];if(f)for(let j=0;j<2*n;j++)A[r][j]-=f*A[c][j]}}return A.map(r=>r.slice(n))}
function fit(X,y){const n=y.length;if(!n)return null;const k=X[0].length+1;if(n<k+4)return null;const Z=X.map(r=>[1,...r]);
 const A=[...Array(k)].map((_,i)=>[...Array(k)].map((_,j)=>tot(Z.map(r=>r[i]*r[j])))),inv=minv(A);if(!inv)return null;
 const xy=[...Array(k)].map((_,i)=>tot(Z.map((r,t)=>r[i]*y[t]))),B=inv.map(r=>tot(r.map((v,j)=>v*xy[j])));
 const pred=Z.map(r=>tot(r.map((v,j)=>v*B[j]))),ssr=tot(y.map((v,i)=>(v-pred[i])**2)),my=avg(y),sst=tot(y.map(v=>(v-my)**2)),s2=ssr/(n-k);
 return{B,se:inv.map((r,i)=>Math.sqrt(Math.max(0,r[i]*s2))),r2:sst?1-ssr/sst:0,s:Math.sqrt(s2),n,pred,y}}
/* fit y on the named inputs; drop inputs from the end until the model is estimable */
function model(name,yl,yk,terms,rows){for(let m=terms.length;m>=1;m--){const T=terms.slice(0,m),R=rows.filter(r=>r[yk]!=null&&T.every(t=>r[t[0]]!=null));
  if(R.length<m+5||!sd(R.map(r=>r[yk])))continue;if(T.some(t=>!sd(R.map(r=>r[t[0]]))))continue;
  const f=fit(R.map(r=>T.map(t=>r[t[0]])),R.map(r=>r[yk]));if(!f)continue;
  return{name,yl,yk,ok:true,n:f.n,r2:f.r2,s:f.s,b0:f.B[0],T:T.map((t,i)=>({k:t[0],l:t[1],u:t[2],b:f.B[i+1],se:f.se[i+1]})),rows:R,f}}
 return{name,yl,yk,ok:false,n:rows.filter(r=>r[yk]!=null).length}}
const coef=(M,k)=>M&&M.ok?M.T.find(t=>t.k===k)||null:null;

/* recovery ~ sleep + yesterday strain + bedtime, WHOOP days since WCUT, used for one weekly conclusion */
function recModel(){const R=table(),D=days(WCUT,addD(td,-1)).map(R),rows=D.map((r,i)=>({...r,pstrain:i?D[i-1].strain:null}));
 return model('Recovery','Recovery, %','rec',[['sleep','Sleep','h'],['pstrain','Yesterday strain',''],['bed','Bedtime','h later']],rows)}

/* ================= weekly report ================= */
const KP=[['focus','Focus',v=>hmin(v),1],['tasks','Tasks done',v=>fx(v,0),1],['train','Workouts',v=>fx(v,0),1],['sleep','Avg sleep',v=>fx(v)+' h',1],['rec','Avg recovery',v=>Math.round(v)+'%',1],['hrv','Avg HRV',v=>Math.round(v)+' ms',1],
 ['kcal','Avg calories',v=>Math.round(v).toLocaleString('en-US'),0],['p','Avg protein',v=>Math.round(v)+' g',1],['flex','Flexible spending',v=>money(v),-1],['pages','Pages read',v=>fx(v,0),1],['act','Active days',v=>fx(v,0),1]];
function kpis(c,p){return`<div class="ins-kp">${KP.map(([k,l,f,g])=>{const v=c[k],q=p?p[k]:null;let dl='';
  if(v!=null&&q!=null&&q!==0){const ch=(v-q)/Math.abs(q),cl=!g||Math.abs(ch)<.03?'mut':(ch>0)===(g>0)?'okc':'bad';dl=`<small class="${cl}">${sgn(ch)}${Math.abs(Math.round(ch*100))}%</small>`}else if(v!=null&&q===0&&v>0)dl=`<small class="${g>0?'okc':g<0?'bad':'mut'}">new</small>`;
  return`<div class="ins-k"><span>${l}</span><b>${v==null?'—':f(v)}</b>${dl||'<small class="dim">&nbsp;</small>'}</div>`}).join('')}</div>`}
function wkRange(off){const a=ymd(new Date(weekStart().getTime()+off*7*864e5));return[a,addD(a,6)]}
function wdProfile(){const R=table(),out=WKD.map(()=>({f:[],t:[]}));const st=addD(ymd(weekStart()),-56);for(const d of days(st,addD(td,-1))){const r=R(d),i=WKO(parseYmd(d));if(r.act){out[i].f.push(r.focus);out[i].t.push(r.tasks)}}return out.map((o,i)=>({d:WKD[i],f:mean(o.f),t:mean(o.t),n:o.f.length}))}
function weekPatterns(w){const out=[],P=wdProfile().filter(x=>x.n>=3&&x.f!=null);
 if(P.length>=4){const b=P.slice().sort((x,y)=>y.f-x.f),best=b[0],worst=b[b.length-1];if(best.f>0)out.push(`Strongest focus day over the last 8 weeks is <b>${best.d}</b> (${hmin(best.f)} on average); weakest is ${worst.d} (${hmin(worst.f)}).`)}
 try{const C=corr(56).filter(c=>c.r!=null&&c.p<.1&&Math.abs(c.r)>=.3).slice(0,3);for(const c of C)out.push(`${esc(finding(c))} <span class="dim">(r ${c.r.toFixed(2)}, ${c.n} days${c.p<.05?', significant':''})</span>`)}catch(e){}
 const L=w.L.filter(r=>r.act);if(L.length>=2){const b=L.slice().sort((x,y)=>(y.focus/30+y.tasks)-(x.focus/30+x.tasks))[0];if(b.focus||b.tasks)out.push(`Best day of the week: <b>${dLbl(b.d)}</b> with ${hmin(b.focus)} focus and ${b.tasks} task${b.tasks===1?'':'s'} done.`)}
 const sl=w.L.filter(r=>r.sleep!=null);if(sl.length>=3){const lo=sl.slice().sort((x,y)=>x.sleep-y.sleep)[0];const nx=table()(addD(lo.d,1));out.push(`Shortest night: ${dLbl(lo.d)}, ${fx(lo.sleep)} h${lo.rec!=null?`, recovery ${Math.round(lo.rec)}%`:''}${nx.act&&nx.d<=td?`; next day ${hmin(nx.focus)} focus`:''}.`)}
 const tr=[3,2,1,0].map(i=>{const[a,b]=wkRange(IV.wk-i);return agg(a,b)});const f=tr.map(x=>x.n?x.focus/x.n:0);if(f[1]<f[2]&&f[2]<f[3]&&f[3]>0)out.push('Focus per day has risen three weeks in a row.');else if(f[1]>f[2]&&f[2]>f[3])out.push('Focus per day has fallen three weeks in a row.');
 const top=Object.entries(w.cats.reduce((o,t)=>(o[t.cat]=(o[t.cat]||0)-t.amount,o),{})).sort((x,y)=>y[1]-x[1])[0];if(top)out.push(`Biggest spending category: ${esc(top[0])}, ${money(top[1])}.`);
 return out}
function weekConclusions(w,p,prev4){const out=[],G=+S.settings.focusGoal||180,wkT=+S.settings.wkTarget||4,pro=+S.settings.pro||0,rs=coef(recModel(),'sleep'),share=w.n/7;
 if(w.sleep!=null&&w.sleep<7)out.push(['bad',`Sleep averaged ${fx(w.sleep)} h.${rs&&rs.b>0?` In your data each extra hour is worth about +${fx(rs.b)} recovery points.`:''} Aim for 7.5 h next week.`]);
 if(w.bedSd!=null&&w.bedSd>1)out.push(['bad',`Bedtime moved by ±${fx(w.bedSd)} h across the week. A fixed bedtime is the cheapest recovery lever.`]);
 if(w.n&&w.focus/w.n<G*.5)out.push(['bad',`Focus was ${hmin(w.focus/w.n)} a day, under half of the ${hmin(G)} goal. Block two sessions before noon.`]);else if(w.n&&w.focus/w.n>=G)out.push(['ok',`Focus goal met: ${hmin(w.focus/w.n)} a day.`]);
 if(p&&p.tasks>=3&&w.tasks<p.tasks*.7)out.push(['bad',`Execution dipped: ${w.tasks} tasks done vs ${p.tasks} in the same days last week.`]);else if(p&&w.tasks>p.tasks&&w.tasks>=3)out.push(['ok',`More done than last week: ${w.tasks} vs ${p.tasks} tasks.`]);
 if(w.train<wkT*share-.5)out.push(['bad',`${w.train} workout${w.train===1?'':'s'} so far against a ${wkT}-a-week target.`]);else if(w.train>=wkT)out.push(['ok',`Training target hit: ${w.train} workouts.`]);
 if(w.foodDays&&pro&&w.pHit<w.foodDays/2)out.push(['bad',`Protein reached ${pro} g on ${w.pHit} of ${w.foodDays} logged days.`]);
 if(w.foodDays<w.n/2&&w.n>=3)out.push(['mut',`Meals logged on ${w.foodDays} of ${w.n} days; nutrition conclusions are weak this week.`]);
 const avgFlex=mean(prev4.map(x=>x.n?x.flex/x.n:null));if(avgFlex&&w.n&&w.flex/w.n>avgFlex*1.3)out.push(['bad',`Flexible spending ran ${Math.round((w.flex/w.n/avgFlex-1)*100)}% above your 4-week average.`]);
 if(p&&w.rec!=null&&p.rec!=null&&Math.abs(w.rec-p.rec)>=5)out.push([w.rec>p.rec?'ok':'bad',`Recovery ${w.rec>p.rec?'up':'down'} ${Math.round(Math.abs(w.rec-p.rec))} points on last week.`]);
 const late=S.tasks.filter(t=>!t.done&&t.due&&t.due<td).length;if(late)out.push(['bad',`${late} task${late===1?' is':'s are'} overdue. Re-date or drop ${late===1?'it':'them'} so the ladder stays honest.`]);
 if(!out.some(x=>x[0]==='bad'))out.push(['ok','No red flags this week.']);
 return out.slice(0,7)}
function aiBlock(key,label,run){const r=insr()[key],busy=BUSY===key,keyOk=!!(S.settings.dsKey||'').trim()||!!SAMPLE;
 return`<section class="card s12"><header><h2>Sharabazan's read</h2>${r&&!busy&&keyOk?`<button class="btn sm" data-act="insai" data-k="${key}" data-run="${run}">Refresh</button>`:''}</header>${busy?'<p class="mut">Sharabazan is reading the numbers…</p>':r?`<div class="ins-ai">${r.text.split(/\n+/).filter(Boolean).map(x=>`<p>${esc(x)}</p>`).join('')}<small class="dim">${fmtD(new Date(r.t),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</small></div>`:keyOk?`<p class="mut">A short written summary of ${label} on top of the numbers above.</p><button class="btn pri" data-act="insai" data-k="${key}" data-run="${run}" style="width:max-content">${ic('star')} Write summary</button>`:'<small class="dim">Add your DeepSeek key in Settings to get a written summary.</small>'}</section>`}
function weekHtml(){const[a,b]=wkRange(IV.wk),w=agg(a,b),n=Math.max(1,w.n),[pa]=wkRange(IV.wk-1),p=agg(pa,addD(pa,n-1)),prev4=[1,2,3,4].map(i=>{const[x,y]=wkRange(IV.wk-i);return agg(x,y)});
 const cur=IV.wk===0,P=weekPatterns(w),C=weekConclusions(w,p,prev4);
 const tasks=w.done.slice().sort((x,y)=>y.doneAt-x.doneAt),wos=(S.workouts||[]).filter(x=>x.date>=a&&x.date<=b).sort((x,y)=>x.date.localeCompare(y.date));
 const pubs=pipes().flatMap(p=>(p.plan||[]).filter(r=>r.date>=a&&r.date<=b&&r.st==='Published').map(r=>({...r,pn:p.name})));
 return`<div class="ins-nav"><button class="btn sm ic" data-act="insw" data-d="-1" aria-label="Previous week">${ic('left')}</button><b>${dLbl(a)} – ${dLbl(b)}</b><button class="btn sm ic" data-act="insw" data-d="1" aria-label="Next week" ${cur?'disabled':''}>${ic('right')}</button>${cur?`<small class="mut">in progress · day ${w.n} of 7</small>`:''}</div>
 <div class="grid">
 <section class="card s12"><header><h2>The week in numbers</h2><small class="dim">vs ${cur&&w.n<7?`the first ${w.n} days of `:''}the week before</small></header>${kpis(w,p)}</section>
 <section class="card s6"><header><h2>What happened</h2></header><ul class="list tight">
  <li class="li"><span class="sp"><b>${w.tasks}</b> task${w.tasks===1?'':'s'} done${tasks.length?': '+tasks.slice(0,8).map(t=>esc(t.title)).join(', ')+(tasks.length>8?` and ${tasks.length-8} more`:''):''}</span></li>
  <li class="li"><span class="sp"><b>${wos.length}</b> workout${wos.length===1?'':'s'}${wos.length?': '+wos.map(x=>`${esc(x.title||x.type)} (${WKD[WKO(parseYmd(x.date))]})`).join(', '):''}</span></li>
  <li class="li"><span class="sp"><b>${hmin(w.focus)}</b> focused across ${w.focusDays} day${w.focusDays===1?'':'s'}</span></li>
  ${pubs.length?`<li class="li"><span class="sp"><b>${pubs.length}</b> published: ${pubs.map(r=>esc(r.title||r.fmt||'post')).join(', ')}</span></li>`:''}
  <li class="li"><span class="sp">Money: <b>${money(w.inc)}</b> in, <b>${money(w.exp)}</b> out</span></li>
  ${w.wt!=null?`<li class="li"><span class="sp">Weight ${w.wt>0?'+':''}${fx(w.wt)} kg (now ${fx(w.wLast)} kg)</span></li>`:''}
  ${w.pages?`<li class="li"><span class="sp"><b>${w.pages}</b> pages read</span></li>`:''}</ul></section>
 <section class="card s6"><header><h2>Patterns found</h2></header>${P.length?`<ul class="list tight">${P.map(x=>`<li class="li"><span class="sp">${x}</span></li>`).join('')}</ul>`:'<div class="empty">Patterns need a few more weeks of data.</div>'}</section>
 <section class="card s12"><header><h2>Conclusions</h2></header><ul class="list tight">${C.map(([t,x])=>`<li class="li"><span class="ins-dot ${t}"></span><span class="sp">${x}</span></li>`).join('')}</ul></section>
 ${aiBlock('w'+a,'this week','week')}</div>`}

/* ================= monthly audit ================= */
const GR=s=>s==null?['—','mut']:s>=.9?['A','okc']:s>=.75?['B','okc']:s>=.6?['C','']:s>=.4?['D','bad']:['F','bad'];
function monthRows(ym){const a=ym+'-01',e=addD(addMonths(ym,1)+'-01',-1),M=agg(a,e),pa=addMonths(ym,-1),P=agg(pa+'-01',addD(ym+'-01',-1)),dim=days(a,e).length,share=Math.max(1,M.n)/dim,full=e<td;
 const G=+S.settings.focusGoal||180,wkT=+S.settings.wkTarget||4,kc=+S.settings.kcal||0,pro=+S.settings.pro||0,bg=+S.settings.bookGoal||0,gk=+S.settings.goalKg||0;
 const goals=(S.goals||[]).filter(g=>g.month===ym),gAvg=goals.length?avg(goals.map(g=>+g.progress||0)):null;
 const late=S.tasks.filter(t=>!t.done&&t.due&&t.due>=a&&t.due<=e&&t.due<td).length,rate=M.tasks+late?M.tasks/(M.tasks+late):null;
 const sr=M.inc>0?(M.inc-M.exp)/M.inc:null,psr=P.inc>0?(P.inc-P.exp)/P.inc:null;
 const kg=(S.weights||[]).slice().sort((x,y)=>x.date.localeCompare(y.date)).filter(w=>w.date<=e).pop();
 const R=[];
 R.push({k:'goals',l:'Monthly goals',t:goals.length?`${goals.length} goal${goals.length>1?'s':''}, ${full?'100':Math.round(share*100)}% by now`:'none set',r:gAvg!=null?Math.round(gAvg)+'% avg progress':'—',p:'',s:gAvg!=null?clamp(gAvg/100/(full?1:share)):null,goals});
 R.push({k:'focus',l:'Focus',t:hmin(G*M.n)+` (${hmin(G)}/day)`,r:hmin(M.focus),p:hmin(P.focus),s:M.n?clamp(M.focus/(G*M.n)):null});
 R.push({k:'exec',l:'Execution',t:'every due task done',r:`${M.tasks} done${late?`, ${late} overdue`:''}`,p:`${P.tasks} done`,s:rate});
 R.push({k:'content',l:'Content',t:M.plan?`${M.plan} planned`:'no plan rows',r:`${M.pub} published${M.views?', '+M.views.toLocaleString('en-US')+' views':''}`,p:`${P.pub} published`,s:M.plan?clamp(M.pub/(full?M.plan:Math.max(1,M.plan*share))):null});
 R.push({k:'train',l:'Training',t:`${fx(wkT*M.n/7,0)} workouts (${wkT}/week)`,r:`${M.train} workouts`,p:`${P.train}`,s:M.n?clamp(M.train/(wkT*M.n/7)):null});
 R.push({k:'sleep',l:'Sleep & recovery',t:`${fx(M.need||8)} h sleep`,r:M.sleep!=null?`${fx(M.sleep)} h, recovery ${Math.round(M.rec??0)}%, HRV ${Math.round(M.hrv??0)}`:'no WHOOP nights',p:P.sleep!=null?`${fx(P.sleep)} h, ${Math.round(P.rec??0)}%`:'—',s:M.sleep!=null?clamp(M.sleep/(M.need||8))*.7+clamp((M.rec??0)/67)*.3:null});
 R.push({k:'food',l:'Nutrition',t:`${kc?kc.toLocaleString('en-US')+' kcal, ':''}${pro} g protein`,r:M.foodDays?`${M.foodDays}/${M.n} days logged, ${Math.round(M.kcal)} kcal, ${Math.round(M.p)} g protein`:'nothing logged',p:P.foodDays?`${P.foodDays} days, ${Math.round(P.p)} g`:'—',s:M.n?clamp(M.foodDays/M.n)*.5+(M.foodDays?M.pHit/M.foodDays:0)*.5:null});
 R.push({k:'money',l:'Money',t:'save 20% of income',r:sr!=null?`${money(M.inc)} in, ${money(M.exp)} out, ${sr<0?'overspent by '+money(M.exp-M.inc):'saved '+pct(sr)}`:`${money(M.exp)} spent, no income logged`,p:psr!=null?(psr<0?'overspent by '+money(P.exp-P.inc):`saved ${pct(psr)}`):P.exp?money(P.exp)+' spent':'—',s:sr!=null?clamp(sr/.2):M.exp?.2:null});
 R.push({k:'read',l:'Reading',t:bg?`${fx(bg/12)} books (${bg}/year)`:'no goal',r:`${M.books} finished, ${M.pages} pages`,p:`${P.books} finished, ${P.pages} pages`,s:bg?clamp(Math.max(M.books/(bg/12*(full?1:share)),M.pages/(bg*300/12*share))):null,note:'pages measured against 300 pages a book'});
 R.push({k:'body',l:'Body',t:gk?`toward ${gk} kg`:'no goal weight',r:M.wt!=null?`${M.wt>0?'+':''}${fx(M.wt)} kg (now ${fx(M.wLast)})`:kg?`${fx(+kg.kg)} kg, one weigh-in`:'no weigh-ins',p:P.wt!=null?`${P.wt>0?'+':''}${fx(P.wt)} kg`:'—',s:gk&&M.wt!=null&&M.wLast!=null?(Math.abs(M.wt)<.2?.5:((gk-M.wLast+M.wt)*M.wt>0?1:.2)):null});
 return{R,M,P,ym,full,share}}
function monthHtml(){const ym=addMonths(mo,IV.m),{R,M,full,share}=monthRows(ym),sc=R.filter(r=>r.s!=null),ov=sc.length?avg(sc.map(r=>r.s)):null,[og,oc]=GR(ov);
 const wins=sc.filter(r=>r.s>=.9),gaps=sc.filter(r=>r.s<.6).sort((x,y)=>x.s-y.s),g=R[0].goals;
 return`<div class="ins-nav"><button class="btn sm ic" data-act="insm" data-d="-1" aria-label="Previous month">${ic('left')}</button><b>${ymLabel(ym,{month:'long',year:'numeric'})}</b><button class="btn sm ic" data-act="insm" data-d="1" aria-label="Next month" ${IV.m>=0?'disabled':''}>${ic('right')}</button>${full?'':`<small class="mut">in progress · ${Math.round(share*100)}% of the month, targets prorated</small>`}</div>
 <div class="grid">
 <section class="card s4"><header><h2>Overall</h2></header><div class="ins-big"><b class="${oc}">${og}</b><span>${ov==null?'no data':Math.round(ov*100)+' / 100'}</span></div><small class="dim">Average of ${sc.length} graded areas. A ≥ 90, B ≥ 75, C ≥ 60, D ≥ 40.</small>
  ${wins.length?`<p style="margin:12px 0 4px"><b class="okc">Strong:</b> ${wins.map(r=>r.l).join(', ')}</p>`:''}${gaps.length?`<p style="margin:4px 0"><b class="bad">Behind:</b> ${gaps.map(r=>r.l).join(', ')}</p>`:''}</section>
 <section class="card s8"><header><h2>Goals vs results</h2></header>${g.length?`<ul class="list tight">${g.map(x=>{const p=+x.progress||0,exp=full?100:share*100;return`<li class="li" style="display:grid;grid-template-columns:minmax(0,1fr) 120px 110px;gap:10px;align-items:center"><span class="ell">${esc(x.title)}</span><div class="bar"><i style="width:${p}%"></i></div><small class="${p>=exp?'okc':p>=exp*.7?'':'bad'}" style="text-align:right">${p}% · ${p>=exp?'on pace':'expected '+Math.round(exp)+'%'}</small></li>`}).join('')}</ul>`:'<div class="empty">No monthly goals for this month.</div>'}</section>
 <section class="card s12"><header><h2>Audit by area</h2><small class="dim">${MOFULL(ym)} vs ${ymLabel(addMonths(ym,-1),{month:'long'})}</small></header><div class="ins-tw"><table class="ins-t"><thead><tr><th>Area</th><th>Target</th><th>Result</th><th>Last month</th><th>Grade</th></tr></thead><tbody>${R.map(r=>{const[gl,gc]=GR(r.s);return`<tr><td>${r.l}</td><td class="mut">${esc(r.t)}</td><td>${esc(r.r)}${r.note?`<br><small class="dim">${r.note}</small>`:''}</td><td class="mut">${esc(r.p||'—')}</td><td><span class="ins-g ${gc}">${gl}</span></td></tr>`}).join('')}</tbody></table></div></section>
 ${gaps.length?`<section class="card s12"><header><h2>Fix first</h2></header><ul class="list tight">${gaps.slice(0,3).map(r=>`<li class="li"><span class="ins-dot bad"></span><span class="sp"><b>${r.l}</b>: ${esc(r.r)} against ${esc(r.t)}. ${FIX[r.k]||''}</span></li>`).join('')}</ul></section>`:''}
 ${aiBlock('m'+ym,'the month','month')}</div>`}
const MOFULL=ym=>ymLabel(ym,{month:'long'});
const FIX={goals:'Break each goal into a card with a deadline this week.',focus:'Two fixed focus blocks a day on the timer.',exec:'Re-date or drop overdue cards, then close the top 3 of the ladder daily.',content:'Batch-produce: script and shoot two pieces in one session.',train:'Fix workout slots in the calendar.',sleep:'Fixed bedtime, screens off 30 minutes before.',food:'Log every meal; protein first.',money:'Move savings on payday before spending.',read:'20 pages before the phone at night.',body:'Adjust calories by 200 a day in the goal direction and weigh in weekly.'};

/* ================= page ================= */
const TABS=[['week','Weekly report'],['month','Monthly audit']];
NAV[0][1].push(['insights','Insights','spark']);ROUTES.insights={id:'insights',t:'Insights',i:'spark',ph:0,g:NAV[0][0]};
DETAIL.insights='Weekly report (Saturday to Friday) and monthly audit, built from your own data.';
VIEWS.insights=()=>{TB=null;const t=TABS.some(x=>x[0]===IV.tab)?IV.tab:'week';let body='';
 try{body={week:weekHtml,month:monthHtml}[t]()}catch(e){console.error('Insights',e);body=`<div class="card s12"><div class="empty">Could not build this view: ${esc(e.message)}</div></div>`}
 return page('Insights',DETAIL.insights,`<div class="seg ins-tabs">${TABS.map(([k,l])=>`<button class="${k===t?'on':''}" data-act="instab" data-t="${k}">${l}</button>`).join('')}</div>${body}`)};

/* ================= Sharabazan summaries ================= */
async function insAi(key,run){if(BUSY)return;if(!(S.settings.dsKey||'').trim()&&!SAMPLE){toast('Add your DeepSeek key in Settings first');return}BUSY=key;route();
 const strip=o=>{const x={...o};delete x.L;delete x.cats;x.done=(o.done||[]).map(t=>t.title).slice(0,15);return x};
 let q;if(run==='week'){const[a,b]=wkRange(IV.wk),w=agg(a,b),[pa]=wkRange(IV.wk-1),p=agg(pa,addD(pa,Math.max(1,w.n)-1));
  q=`Write my weekly intelligence report for ${a} to ${b} (week runs Saturday to Friday${w.n<7?', still in progress':''}). This week: ${JSON.stringify(strip(w))}. Same days last week: ${JSON.stringify(strip(p))}. Patterns Astra found: ${JSON.stringify(weekPatterns(w).map(x=>x.replace(/<[^>]+>/g,'')))}. Conclusions: ${JSON.stringify(weekConclusions(w,p,[]).map(x=>x[1]))}. Focus is in minutes, sleep in hours, money in ${CUR()}.
Reply in English, plain text, no markdown, no lists, no tools. Three short paragraphs: what happened, what patterns stand out and why they matter, and what to change next week with one concrete number. Be direct, no praise.`}
 else{const ym=addMonths(mo,IV.m),{R,M}=monthRows(ym);q=`Write my monthly performance audit for ${ym}${ym===mo?' (month in progress)':''}. Areas with target, result, last month and score 0..1: ${JSON.stringify(R.map(r=>({area:r.l,target:r.t,result:r.r,lastMonth:r.p,score:r.s==null?null:+r.s.toFixed(2)})))}. Goals: ${JSON.stringify((R[0].goals||[]).map(g=>({goal:g.title,progress:g.progress})))}.
Reply in English, plain text, no markdown, no lists, no tools. Three short paragraphs: an objective verdict on the month, where goals and results diverge most, and the 2 changes for next month with numbers. Be direct, no praise.`}
 let t='';try{t=await ask(q,{silent:true})}finally{BUSY=''}
 if(t&&!t.startsWith('⚠')){insr()[key]={t:Date.now(),text:t.trim()};S.chat=S.chat.filter(m=>m.content!==t);log(`Sharabazan wrote the ${run==='week'?'weekly report':'monthly audit'}`,'system');save()}else toast(t?t.replace(/^⚠\s*/,''):'Sharabazan is busy. Try again in a moment.');
 if(cur==='insights')route()}

Object.assign(ACT,{instab:(a,e)=>{e&&e.preventDefault();setV('tab',a.dataset.t);if(cur!=='insights')location.hash='insights';else route()},
 insw:a=>{setV('wk',Math.min(0,IV.wk+ +a.dataset.d));route()},insm:a=>{setV('m',Math.min(0,IV.m+ +a.dataset.d));route()},
 insai:a=>insAi(a.dataset.k,a.dataset.run)});
/* ================= styles ================= */
{const st=document.createElement('style');st.textContent=`
.ins-tabs{margin:0 0 16px;flex-wrap:wrap}
.ins-nav{display:flex;align-items:center;gap:10px;margin:0 0 14px;flex-wrap:wrap}.ins-nav b{font-weight:500;font-size:15px}
.ins-kp{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}
.ins-k{display:flex;flex-direction:column;gap:4px;padding:12px 14px;border:1px solid var(--line);border-radius:16px}.ins-k span{color:var(--mut);font-size:13px}.ins-k b{font-size:20px;font-weight:500}.ins-k small{font-size:12px}
.ins-dot{width:9px;height:9px;border-radius:50%;flex:none;background:var(--mut);align-self:flex-start;margin-top:6px}.ins-dot.ok{background:var(--ok)}.ins-dot.bad{background:var(--bad)}
.ins-ai p{margin:0 0 10px;line-height:1.55}
.ins-big{display:flex;align-items:baseline;gap:12px;margin:6px 0 10px}.ins-big b{font-size:56px;font-weight:600;line-height:1}.ins-big span{color:var(--mut)}
.ins-tw{overflow:auto}.ins-t{width:100%;border-collapse:collapse;font-size:14px;min-width:640px}.ins-t th{text-align:left;font-weight:500;color:var(--mut);font-size:12.5px;padding:6px 10px;border-bottom:1px solid var(--line)}.ins-t td{padding:9px 10px;border-bottom:1px solid var(--line);vertical-align:top}
.ins-g{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:10px;border:1px solid var(--line);font-weight:600}
@media(max-width:700px){.ins-kp{grid-template-columns:repeat(2,minmax(0,1fr))}.ins-big b{font-size:44px}}
`;document.head.append(st)}

/* ================= boot ================= */
if(location.hash.slice(1).toLowerCase()==='insights')route();else sidebar();
window.__ins={agg,monthRows,fit};
}).toString()+')()');
