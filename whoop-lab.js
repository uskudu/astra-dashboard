/* Astra · WHOOP lab
   The full WHOOP page, split into five tabs: Main, Statistics, Predictions, Advice, Math.
   Loaded after index.html's main script and uses its globals (S, store, VIEWS, ACT, route, page, lineSvg, ringSvg, ...).
   Every number that is inferred (not measured by WHOOP) carries its sample size and an evidence grade.
   Astra's main script is one block, so this file hands its source to window.__astraIn, which evaluates it inside that block. */
(window.__astraIn||(f=>console.error('WHOOP lab: Astra bridge missing')))('('+(()=>{
'use strict';

/* ================= state ================= */
const WL={tab:store.get('astra.wtab')||'main',hm:'rec',lag:0,ov:'week',ovh:'',mx:null,cs:null,pl:null,mt:null};
const TABS=[['main','Main'],['stats','Statistics'],['misc','Misc']];

/* ================= data window: WHOOP data before this date is ignored everywhere (Mark, 2026-12-13) ================= */
const WCUT='2026-11-16';
/* the data-window wrap itself lives in index.html, so it applies before the lab loads */

/* ================= small math ================= */
const isN=v=>v!=null&&typeof v==='number'&&isFinite(v);
const mean=a=>{a=a.filter(isN);return a.length?a.reduce((x,y)=>x+y,0)/a.length:null};
const sdv=a=>{a=a.filter(isN);if(a.length<2)return null;const m=mean(a);return Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/(a.length-1))};
const qnt=(a,p)=>{a=a.filter(isN).sort((x,y)=>x-y);if(!a.length)return null;const i=(a.length-1)*p,lo=Math.floor(i);return a[lo]+(a[Math.min(lo+1,a.length-1)]-a[lo])*(i-lo)};
const Phi=z=>{const t=1/(1+.2316419*Math.abs(z)),d=.3989423*Math.exp(-z*z/2),p=d*t*(.3193815+t*(-.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return z>0?1-p:p};
const fx=(v,d=0)=>isN(v)?(+v).toFixed(d):'—';
const sg=(v,d=0)=>isN(v)?(v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(d):'—';
const addD=(d,n)=>{const t=parseYmd(d);t.setDate(t.getDate()+n);return ymd(t)};
const DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const hh=h=>isN(h)?hm(h):'—';
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function pear(P){P=P.filter(p=>isN(p[0])&&isN(p[1]));const n=P.length;if(n<6)return{n,r:null,P};const sx=sdv(P.map(p=>p[0])),sy=sdv(P.map(p=>p[1]));if(!sx||!sy)return{n,r:null,P};const g=linreg(P);return{n,r:g.r,b:g.b,a:g.a,p:pval(g.r,n),P}}
function welch(y,n){if(y.length<2||n.length<2)return null;const my=avg(y),mn=avg(n),vy=svar(y),vn=svar(n),se=Math.sqrt(vy/y.length+vn/n.length)||1e-9,t=(my-mn)/se,df=(vy/y.length+vn/n.length)**2/(((vy/y.length)**2/Math.max(1,y.length-1))+((vn/n.length)**2/Math.max(1,n.length-1))||1);return{ny:y.length,nn:n.length,my,mn,d:my-mn,se,p:tP(t,df)}}
function bh(ps){const m=ps.length,o=ps.map((p,i)=>[p,i]).sort((a,b)=>a[0]-b[0]),q=Array(m);let mn=1;for(let k=m-1;k>=0;k--){mn=Math.min(mn,o[k][0]*m/(k+1));q[o[k][1]]=mn}return q}
/* skeptical normal prior N(0,tau²) updated with a normal likelihood N(d,se²) */
function post(d,se,tau){const v=1/(1/tau**2+1/se**2),m=v*d/se**2,s=Math.sqrt(v);return{m,s,lo:m-1.645*s,hi:m+1.645*s,pp:Phi(m/s)}}

/* ================= data layer ================= */
const SKIPQ=/^(have an injury|following a gluten|worked an on-call|masturbated|engaged in sexual)/i;
const FEELQ=/^(felt recovered|felt energized|felt motivated|experienced fatigue|feeling overwhelmed|felt irritable|felt depressed|felt emotionally|experienced loneliness|felt congested|felt concussed|experiencing a fever|had a nightmare)/i;
const V={
 rec:['Recovery','%','out',1,'point'],hrv:['HRV','ms','out',1,'ms'],rhr:['Resting HR','bpm','out',1,'bpm'],
 sleepH:['Sleep','h','sleep',1,'hour'],deep:['Deep sleep','min','sleep',10,'10 min'],rem:['REM sleep','min','sleep',10,'10 min'],eff:['Sleep efficiency','%','sleep',5,'5 %'],
 bed:['Bedtime','','sleep',1,'hour later'],debt:['Sleep debt','min','sleep',30,'30 min'],cons:['Sleep consistency','%','sleep',10,'10 %'],perf:['Sleep performance','%','sleep',5,'5 %'],
 resp:['Respiratory rate','rpm','body',1,'rpm'],skin:['Skin temp','°C','body',.5,'0.5 °C'],spo2:['Blood oxygen','%','body',1,'%'],
 pstrain:['Strain the day before','','load',1,'point'],wkmin:['Workout time the day before','min','load',30,'30 min'],hard:['Zone 4–5 time the day before','min','load',10,'10 min'],stress:['High-stress time the day before','min','load',60,'hour'],
 kin:['Calories eaten the day before','kcal','food',500,'500 kcal'],prot:['Protein the day before','g','food',20,'20 g'],gap:['Last meal to bedtime','h','food',1,'hour'],
 focus:['Focus time the day before','min','work',60,'hour'],strain:['Strain','','load',1,'point']};
const lbl=k=>V[k]?V[k][0]:jLabel(k);

let CACHE=null;
const sigOf=()=>[S.whoop.length,S.whoop[0]&&S.whoop[0].date,S.whoop[0]&&S.whoop[0].recovery,(S.whoopJ||[]).length,(S.meals||[]).length,(S.whoopWk||[]).length,td].join('|');
function data(){const k=sigOf();if(CACHE&&CACHE.k===k)return CACHE;CACHE=build();CACHE.k=k;return CACHE}
function build(){
 const D=(S.whoop||[]).filter(x=>x&&x.date&&x.date>=WCUT).slice().sort((a,b)=>a.date.localeCompare(b.date)),byD={};for(const x of D)byD[x.date]=x;
 let A={};try{A=dayAct()}catch(e){}
 const wd=(S.whoopWk||[]).map(w=>w.d).filter(d=>d&&d>=WCUT).sort(),wk0=wd[0],wk1=wd[wd.length-1],WK={};
 for(const w of(S.whoopWk||[]).filter(w=>w.d>=WCUT)){const o=WK[w.d]=WK[w.d]||{min:0,hard:0,stress:0,lift:0,n:0};if(/high stress/i.test(w.name)){o.stress+=w.min||0;continue}o.min+=w.min||0;o.n++;o.hard+=(w.min||0)*(((w.z||[])[3]||0)+((w.z||[])[4]||0))/100;if(/weight|functional|boxing|martial/i.test(w.name))o.lift+=w.min||0}
 const ML={};for(const m of S.meals||[]){if(!m.date)continue;const o=ML[m.date]=ML[m.date]||{kcal:0,p:0,n:0,ts:[],tm:[]};o.kcal+=+m.kcal||0;o.p+=+m.p||0;o.n++;if(/^\d\d:\d\d/.test(m.time||'')){const h=+m.time.slice(0,2)+(+m.time.slice(3,5))/60;o.ts.push(parseYmd(m.date).getTime()+h*36e5);o.tm.push(h)}}
 const J={};for(const j of S.whoopJ||[]){if(!j.d||j.d<WCUT||SKIPQ.test(j.q))continue;(J[j.d]=J[j.d]||{})[j.q]=!!j.y}
 const R=D.map(x=>{const d=x.date,pd=addD(d,-1),p=byD[pd],w=WK[pd],inW=wk0&&pd>=wk0&&pd<=wk1,m=ML[pd],bed=bedN(x.bed);
  const onset=isN(x.bed)?parseYmd(x.bed<15?d:pd).getTime()+x.bed*36e5:null;let gap=null;
  if(onset){const ts=[...((ML[pd]||{}).ts||[]),...((ML[d]||{}).ts||[])].filter(t=>t<onset&&onset-t<16*36e5);if(ts.length)gap=(onset-Math.max(...ts))/36e5}
  const mid=isN(bed)&&isN(x.wake)?((bed+x.wake+24)/2)%24:null;
  return{d,dow:parseYmd(d).getDay(),rec:x.recovery??null,hrv:x.hrv??null,rhr:x.rhr??null,sleepH:x.sleepH??(isN(x.asleep)?x.asleep/60:null),deep:x.deep??null,rem:x.rem??null,light:x.light??null,eff:x.eff??null,awake:x.awake??null,
   debt:x.debt??null,need:x.need??null,cons:x.cons??null,perf:x.sleep??null,resp:x.resp??null,skin:x.skin??null,spo2:x.spo2??null,bed,wake:x.wake??null,mid,strain:x.strain??null,kcal:x.kcal??null,
   pstrain:p?p.strain??null:null,wkmin:inW?(w?w.min:0):null,hard:inW?(w?w.hard:0):null,stress:inW?(w?w.stress:0):null,lift:inW?(w?w.lift:0):null,
   kin:m&&m.n>=2?m.kcal:null,prot:m&&m.n>=2?m.p:null,gap,focus:A[pd]?A[pd].focus:null,focusT:A[d]?A[d].focus:null,tasksT:A[d]?A[d].tasks:null,J:J[d]||null}});
 const byR={};R.forEach((r,i)=>byR[r.d]=i);
 /* habits: journal questions with enough yes and no answers on days that have a recovery score */
 const cnt={};for(const r of R){if(!r.J||!isN(r.rec))continue;for(const[q,y]of Object.entries(r.J)){const c=cnt[q]=cnt[q]||[0,0];c[y?0:1]++}}
 const H=Object.entries(cnt).filter(([,c])=>c[0]>=3&&c[1]>=3).map(([q])=>q).sort();
 const jDays=R.filter(r=>r.J).length;
 /* conditions derived from WHOOP numbers, usable like habits */
 const COND=[['c:short','Slept under 7 h',r=>isN(r.sleepH)?r.sleepH<7:null],['c:late','Asleep after 03:00',r=>isN(r.bed)?r.bed>=27:null],['c:strain','Strain 14+ the day before',r=>isN(r.pstrain)?r.pstrain>=14:null],
  ['c:hard','20+ min in zones 4–5 the day before',r=>isN(r.hard)?r.hard>=20:null],['c:meal','Ate within 2 h of bedtime',r=>isN(r.gap)?r.gap<2:null],['c:stress','1 h+ high-stress work the day before',r=>isN(r.stress)?r.stress>=60:null]];
 const yes=(r,k)=>{if(k.startsWith('c:')){const c=COND.find(c=>c[0]===k);return c?c[2](r):null}return r.J&&k in r.J?r.J[k]:null};
 const sdAll={};for(const k of Object.keys(V))sdAll[k]=sdv(R.map(r=>r[k]));
 return{D,R,byR,H,COND,yes,jDays,sdAll,ML,WK,first:R[0]&&R[0].d,last:R[R.length-1]};
}
const condLbl=(X,k)=>k.startsWith('c:')?(X.COND.find(c=>c[0]===k)||[,k])[1]:jLabel(k);
/* effect of a habit or condition on a metric `lag` days later: Welch test, then a skeptical Bayesian estimate */
function effects(X,metric='rec',lag=0,keys){keys=keys||X.H;const tau=.35*(X.sdAll[metric]||10),out=[];
 for(const k of keys){const y=[],n=[];X.R.forEach((r,i)=>{const v=X.yes(r,k);if(v==null)return;const t=X.R[i+lag];if(!t||t.d!==addD(r.d,lag))return;const m=t[metric];if(!isN(m))return;(v?y:n).push(m)});
  if(y.length<3||n.length<3)continue;const w=welch(y,n);if(!w)continue;const b=post(w.d,Math.max(w.se,(X.sdAll[metric]||10)*Math.sqrt(1/y.length+1/n.length)),tau);out.push({k,l:condLbl(X,k),...w,b})}
 const q=bh(out.map(e=>e.p));out.forEach((e,i)=>e.q=q[i]);return out}

/* ================= visual atoms ================= */
const grade=(n,p,minN=8)=>n<minN?[0,'too few days']:p==null?[1,'descriptive']:p<.01&&n>=20?[3,'strong']:p<.05?[2,'moderate']:p<.2?[1,'weak']:[0,'no clear signal'];
function ev(n,p,minN){const[l,t]=grade(n,p,minN);return`<span class="wl-ev l${l}" title="Evidence: ${t}. Based on ${n} days${isN(p)?`, p = ${p<.001?'<0.001':p.toFixed(3)}`:''}."><i></i><i></i><i></i>${t} · ${n} days</span>`}
const card=(cls,title,what,body,foot,meta='')=>`<section class="card wlc ${cls}"><header><h2>${title}</h2>${meta}</header>${what?`<p class="wl-what">${what}</p>`:''}${body}${foot?`<small class="wl-foot">${foot}</small>`:''}</section>`;
const empty=t=>`<div class="empty">${t}</div>`;
const seg=(key,opts,val)=>`<div class="seg wl-seg">${opts.map(([v,t])=>`<button type="button" class="${String(v)===String(val)?'on':''}" data-act="wlset" data-k="${key}" data-v="${v}">${t}</button>`).join('')}</div>`;
const COL={rec:'#4ade80',hrv:'#7aa2ff',rhr:'#ff8fa3',sleepH:'#a78bfa',strain:'#ffb35a',resp:'#5eead4',skin:'#fbbf77',spo2:'#93c5fd',deep:'#5b7cff',rem:'#a78bfa'};
const recCol=v=>!isN(v)?'rgba(255,255,255,.06)':v>=67?'#4ade80':v>=34?'#facc15':'#f87171';
const div=(r,a=1)=>!isN(r)?'transparent':r>=0?`rgba(122,162,255,${Math.min(1,Math.abs(r))*a})`:`rgba(244,114,182,${Math.min(1,Math.abs(r))*a})`;

/* a line chart with up to two y-axes and optional event marks */
function multiSvg(series,{w=600,h=190,marks=[],band=null,xlab=null}={}){
 const all=series.flatMap(s=>s.pts.filter(p=>isN(p.y)));if(all.length<3)return empty('Not enough data for this chart yet.');
 const L=40,Rr=series.some(s=>s.ax==='r')?40:10,T=12,B=22;let x0=Math.min(...all.map(p=>p.x)),x1=Math.max(...all.map(p=>p.x));if(x1===x0)x1++;
 const X=x=>L+(x-x0)/(x1-x0)*(w-L-Rr),ax={};
 for(const a of['l','r']){const ys=series.filter(s=>(s.ax||'l')===a).flatMap(s=>s.pts.flatMap(p=>[p.y,p.lo,p.hi]).filter(isN));if(!ys.length)continue;let y0=Math.min(...ys),y1=Math.max(...ys);const pd=(y1-y0)*.12||1;ax[a]={y0:y0-pd,y1:y1+pd}}
 const Y=(y,a='l')=>T+(1-(y-ax[a].y0)/(ax[a].y1-ax[a].y0))*(h-T-B);
 let g='';
 for(const a of Object.keys(ax)){const s=series.find(s=>(s.ax||'l')===a),f=s.fmt||(v=>Math.round(v));for(const t of[.12,.5,.88]){const v=ax[a].y0+(ax[a].y1-ax[a].y0)*t,y=Y(v,a);if(a==='l')g+=`<line x1="${L}" x2="${w-Rr}" y1="${y}" y2="${y}" class="gl"/>`;g+=`<text x="${a==='l'?L-6:w-Rr+6}" y="${y+4}" text-anchor="${a==='l'?'end':'start'}" style="fill:${series.length>1?s.col:'var(--dim)'}">${f(v)}</text>`}}
 for(const m of marks)g+=`<line x1="${X(m.x)}" x2="${X(m.x)}" y1="${T}" y2="${h-B}" stroke="${m.col||'var(--acc)'}" stroke-opacity=".35" stroke-width="2"><title>${esc(m.t||'')}</title></line>`;
 for(const s of series){const a=s.ax||'l',P=s.pts.filter(p=>isN(p.y)).map((p,i,A)=>i&&s.gap!==false&&p.x-A[i-1].x>(s.gapX||4)?{...p,br:1}:p);if(P.some(p=>isN(p.lo)))g+=`<path d="${P.map((p,i)=>(i?'L':'M')+X(p.x).toFixed(1)+' '+Y(isN(p.hi)?p.hi:p.y,a).toFixed(1)).join('')}${P.slice().reverse().map(p=>'L'+X(p.x).toFixed(1)+' '+Y(isN(p.lo)?p.lo:p.y,a).toFixed(1)).join('')}Z" fill="${s.col}" fill-opacity=".12"/>`;
  g+=`<path d="${P.map((p,i)=>(i&&!p.br?'L':'M')+X(p.x).toFixed(1)+' '+Y(p.y,a).toFixed(1)).join('')}" fill="none" stroke="${s.col}" stroke-width="${s.thin?1.2:2.2}" stroke-opacity="${s.thin?.5:1}" ${s.dash?'stroke-dasharray="5 5"':''} stroke-linejoin="round" stroke-linecap="round"/>`;
  if(s.dots)g+=P.map(p=>`<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y,a).toFixed(1)}" r="2.6" fill="${s.col}"><title>${esc(p.l||'')} ${(s.fmt||(v=>Math.round(v)))(p.y)}</title></circle>`).join('')}
 const xs=xlab||(()=>{const P=series[0].pts.filter(p=>isN(p.y));return[P[0],P[P.length-1]].map(p=>({x:p.x,t:p.l||''}))})();
 g+=xs.map((t,i)=>`<text x="${X(t.x)}" y="${h-5}" text-anchor="${i===0?'start':i===xs.length-1?'end':'middle'}">${esc(t.t)}</text>`).join('');
 const lg=series.filter(s=>s.name).map(s=>`<span><i style="background:${s.col}"></i>${esc(s.name)}</span>`).join('');
 return`<svg class="lc" viewBox="0 0 ${w} ${h}">${g}</svg>${lg?`<div class="wl-lg">${lg}</div>`:''}`}

/* scatter with a regression line and binned means */
function scatSvg(P,{xl='',yl='',xf=v=>r1(v),yf=v=>Math.round(v),w=520,h=230,col='var(--acc)',bins=null}={}){
 P=P.filter(p=>isN(p[0])&&isN(p[1]));if(P.length<6)return empty('Not enough paired days yet.');
 const L=38,Rr=10,T=10,B=26,xs=P.map(p=>p[0]),ys=P.map(p=>p[1]);let x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);if(x1===x0)x1++;if(y1===y0)y1++;
 const X=x=>L+(x-x0)/(x1-x0)*(w-L-Rr),Y=y=>T+(1-(y-y0)/(y1-y0))*(h-T-B),g=linreg(P);
 let s=`<line x1="${L}" x2="${w-Rr}" y1="${h-B}" y2="${h-B}" class="gl"/><line x1="${L}" x2="${L}" y1="${T}" y2="${h-B}" class="gl"/>`;
 s+=P.map(([x,y])=>`<circle cx="${X(x).toFixed(1)}" cy="${Y(y).toFixed(1)}" r="3.4" fill="${col}" fill-opacity=".45"/>`).join('');
 if(bins){for(const b of bins){if(b.n<3)continue;const bx0=Math.max(x0,b.x0),bx1=Math.min(x1,b.x1);s+=`<line x1="${X(bx0)+3}" x2="${X(bx1)-3}" y1="${Y(b.m)}" y2="${Y(b.m)}" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" opacity=".8"><title>${b.n} days · mean ${yf(b.m)}</title></line>`}}
 s+=`<line x1="${X(x0)}" y1="${Y(g.at(x0))}" x2="${X(x1)}" y2="${Y(g.at(x1))}" stroke="${col}" stroke-width="2" stroke-dasharray="6 5"/>`;
 s+=`<text x="${L}" y="${h-7}">${xf(x0)}</text><text x="${w-Rr}" y="${h-7}" text-anchor="end">${esc(xl)} ${xf(x1)}</text><text x="${L-6}" y="${T+9}" text-anchor="end">${yf(y1)}</text><text x="${L-6}" y="${h-B}" text-anchor="end">${yf(y0)}</text><text x="${L+6}" y="${T+9}">${esc(yl)}</text>`;
 return`<svg class="lc" viewBox="0 0 ${w} ${h}">${s}</svg>`}
const binsOf=(P,edges)=>edges.slice(0,-1).map((e,i)=>{const v=P.filter(p=>isN(p[0])&&isN(p[1])&&p[0]>=e&&p[0]<edges[i+1]).map(p=>p[1]);return{x0:e,x1:edges[i+1],n:v.length,m:mean(v),se:v.length>1?sdv(v)/Math.sqrt(v.length):null}});

/* horizontal effect bar used in ranked lists */
function effBar(d,scale){const w=Math.min(50,Math.abs(d)/scale*50);return`<div class="wl-eb"><i style="${d>=0?'left:50%':'right:50%'};width:${w}%;background:${d>=0?'var(--ok)':'var(--bad)'}"></i><b></b></div>`}

/* ================= MAIN ================= */
/* WHOOP app ring colours */
const WC={green:'#16EC06',yellow:'#FFDE00',red:'#FF0026',sleep:'#7BA1BB',strain:'#0093E7'};
const recW=v=>!isN(v)?'#555':v>=67?WC.green:v>=34?WC.yellow:WC.red;
const wring=(f,col,big,unit,lab)=>{const z=124,r=z/2-9,c=2*Math.PI*r;f=Math.max(0,Math.min(1,+f||0));return`<div class="wl-ring"><div class="wl-rg"><svg width="${z}" height="${z}" viewBox="0 0 ${z} ${z}"><circle cx="${z/2}" cy="${z/2}" r="${r}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="9"/><circle cx="${z/2}" cy="${z/2}" r="${r}" fill="none" stroke="${col}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c*(1-f)).toFixed(1)}"/></svg><b><span>${big}<small>${unit}</small></span></b></div><span>${lab}</span></div>`};
function heroHtml(X){const s=whoopStats(),L=s.last;if(!L)return'';const zc=recZone(L.recovery);
 const last=(k)=>{for(let i=s.D.length-1;i>=0;i--)if(isN(s.D[i][k]))return s.D[i][k];return null};
 const base=k=>{const v=s.D.slice(-31,-1).map(x=>x[k]).filter(isN);return v.length>=5?v.reduce((a,b)=>a+b,0)/v.length:null};
 /* delta vs 30-day mean: mode 'p' percent, 'a' absolute; dir 1 higher is better, -1 lower is better, 0 neutral */
 const dl=(v,b,mode,dir,dp=1,u='')=>{if(!isN(v)||!isN(b)||(mode==='p'&&!b))return'';const d=mode==='p'?(v-b)/b*100:v-b,small=mode==='p'?Math.abs(d)<3:Math.abs(d)<Math.pow(10,-dp)/2;
  if(small)return'<small class="mut">≈ 30d avg</small>';
  return`<small class="${!dir?'mut':(d>0)===(dir>0)?'okc':'bad'}">${mode==='p'?sg(d)+'%':(d>=0?'+':'−')+Math.abs(d).toFixed(dp)+u} vs 30d</small>`};
 const kt=(k,v,u,d,t,act)=>`<${act?'button type="button" data-act="'+act+'"':'div'} class="wl-kt${act?' wl-ktb':''}" ${t?`title="${esc(t)}"`:''}><span>${k}</span><b>${v??'—'}${u&&v!=null?`<small> ${u}</small>`:''}</b>${d||'<small class="mut">&nbsp;</small>'}</${act?'button':'div'}>`;
 const V2=vo2S(),vl=V2[V2.length-1],vp=V2[V2.length-2];
 const vo2d=!vl?'<small class="mut">Tap to log</small>':vp?`<small class="${Math.abs(vl.v-vp.v)<.05?'mut':vl.v>vp.v?'okc':'bad'}">${vl.v>=vp.v?'+':'−'}${Math.abs(vl.v-vp.v).toFixed(1)} vs last</small>`:`<small class="mut">${esc(dayLbl(vl.date))}</small>`;
 const sh=last('strain'),kc=last('kcal');
 const tiles=[
  kt('HRV',L.hrv,'ms',dl(L.hrv,base('hrv'),'p',1),'Heart rate variability during sleep. Higher is usually better.'),
  kt('Resting HR',L.rhr,'bpm',dl(L.rhr,base('rhr'),'p',-1),'Lowest steady heart rate during sleep. Lower is usually better.'),
  kt('VO2max',vl?r1(+vl.v):null,'ml/kg/min',vo2d,'Entered by hand from the WHOOP app or Apple Watch. Tap to log, edit or see the trend.','wlvo2o'),
  kt('Sleep',isN(L.sleepH)?r1(L.sleepH):null,'h',dl(L.sleepH,base('sleepH'),'p',1)),
  kt('Sleep performance',L.sleep,'%',dl(L.sleep,base('sleep'),'a',1,0,' pts'),'Hours slept as a share of what WHOOP says you needed.'),
  kt('Sleep debt',isN(L.debt)?hmm(L.debt):null,'',isN(L.debt)&&isN(base('debt'))?`<small class="${Math.abs(L.debt-base('debt'))<1?'mut':L.debt<base('debt')?'okc':'bad'}">${L.debt>=base('debt')?'+':'−'}${(m=>m<60?m+'m':hmm(m))(Math.round(Math.abs(L.debt-base('debt'))))} vs 30d</small>`:''),
  kt('Strain',isN(sh)?r1(sh):null,'',dl(sh,base('strain'),'a',0,1),'Day strain, 0 to 21. Logarithmic: 18 is far harder than 9.'),
  kt('Respiratory rate',isN(L.resp)?r1(L.resp):null,'rpm',dl(L.resp,base('resp'),'a',0,1),'Breaths per minute during sleep. A jump of 1+ often comes before illness.'),
  kt('Blood oxygen',isN(L.spo2)?r1(L.spo2):null,'%',dl(L.spo2,base('spo2'),'a',0,1,' pts')),
  kt('Skin temp',isN(L.skin)?r1(L.skin):null,'°C',dl(L.skin,base('skin'),'a',0,1,'°')),
  kt('Calories burned',isN(kc)?Math.round(kc):null,'kcal',dl(kc,base('kcal'),'p',0))].join('');
 const verdict=zc==='ok'?'Green recovery: a good day to push':zc==='warn'?'Yellow recovery: train, but keep it moderate':'Red recovery: rest and sleep come first';
 return`${S.whoopSample?`<div class="li" style="margin-bottom:14px"><span class="sp">You are looking at sample data. Import your WHOOP export to replace it.</span><button class="btn sm" data-act="whoopclear">Clear sample</button></div>`:''}
 <section class="card wlc s12 wl-hero"><div class="row wl-rings">${wring((L.recovery||0)/100,recW(L.recovery),L.recovery??'—','%','Recovery')}${wring((L.sleep||0)/100,WC.sleep,L.sleep??'—','%','Sleep')}${wring((last('strain')||0)/21,WC.strain,isN(last('strain'))?r1(last('strain')):'—','','Strain')}<label class="btn sm wl-imp">${ic('plus')} Import CSV<input type="file" accept=".csv,text/csv" multiple data-in="whoopcsv" hidden></label></div>${wConnHtml()}
 <div class="wl-kgw"><div class="wl-kg">${tiles}</div></div></section>`}
function calendarHtml(X){const R=X.R;if(!R.length)return'';const end=parseYmd(td),start=new Date(end);start.setDate(start.getDate()-7*26+1);if(start<parseYmd(WCUT))start.setTime(parseYmd(WCUT).getTime());start.setDate(start.getDate()-WKO(start));
 const cols=[];let cur=new Date(start),col=[];while(cur<=end){const d=ymd(cur),i=X.byR[d],r=i!=null?R[i]:null;col.push({d,v:r?r.rec:null});if(col.length===7){cols.push(col);col=[]}cur.setDate(cur.getDate()+1)}if(col.length)cols.push(col);
 const cs=13,gp=3,W=cols.length*(cs+gp)+24,Hh=7*(cs+gp)+18;let g='',lastM=-1;
 cols.forEach((c,ci)=>{const m=parseYmd(c[0].d).getMonth();if(m!==lastM){g+=`<text x="${24+ci*(cs+gp)}" y="10">${parseYmd(c[0].d).toLocaleDateString('en-GB',{month:'short'})}</text>`;lastM=m}
  c.forEach((x,ri)=>{const v=x.v;g+=`<rect x="${24+ci*(cs+gp)}" y="${16+ri*(cs+gp)}" width="${cs}" height="${cs}" rx="3" fill="${recCol(v)}" fill-opacity="${isN(v)?.35+.65*(v>=67?(v-67)/33:v>=34?(v-34)/33:(33-v)/33):1}" ><title>${dayLbl(x.d)}${isN(v)?` · recovery ${v}%`:' · no score'}</title></rect>`})});
 ['Sat','Mon','Wed'].forEach((t,i)=>g+=`<text x="0" y="${16+(i*2)*(cs+gp)+10}">${t}</text>`);
 const z=R.filter(r=>isN(r.rec)),gr=z.filter(r=>r.rec>=67).length,ye=z.filter(r=>r.rec>=34&&r.rec<67).length,re=z.length-gr-ye;
 return card('s7','Recovery calendar','Each square is one morning. Green 67–100, yellow 34–66, red 0–33; deeper colour means further into the zone.',
  `<div style="overflow-x:auto"><svg class="wl-cal" viewBox="0 0 ${W} ${Hh}" width="${W}" height="${Hh}">${g}</svg></div><div class="wl-lg"><span><i style="background:#4ade80"></i>Green ${gr} (${Math.round(gr/z.length*100)}%)</span><span><i style="background:#facc15"></i>Yellow ${ye}</span><span><i style="background:#f87171"></i>Red ${re}</span></div>`)}
const MC=[['rec','Recovery','%',WC.green,'recovery',[0,100]],['sleepH','Sleep','h','#7BA1BB','sleepH'],['strain','Strain','','#0093E7','strain',[0,21]],['hrv','HRV','ms','#c792ff','hrv'],['rhr','Resting HR','bpm','#ff8fa3','rhr']];
WL.mch=new Set(store.get('astra.wmch',[])||[]);
function mcCard(s){const D=s.D.slice(-60);if(D.length<3)return'';const w=900,h=260,L=14,Rr=14,T=14,B=26,x0=dIdx(D[0].date),x1=Math.max(dIdx(D[D.length-1].date),x0+1),X=x=>L+(x-x0)/(x1-x0)*(w-L-Rr);
 const days=D.map(r=>({d:r.date,x:X(dIdx(r.date)),v:MC.map(m=>isN(r[m[4]])?r[m[4]]:null)}));let g='';
 for(const t of[.25,.5,.75])g+=`<line x1="${L}" x2="${w-Rr}" y1="${T+t*(h-T-B)}" y2="${T+t*(h-T-B)}" class="gl"/>`;
 const sc=MC.map((m,j)=>{const ys=days.map(d=>d.v[j]).filter(isN);if(!ys.length)return null;let y0,y1;if(m[5])[y0,y1]=m[5];else{y0=Math.min(...ys);y1=Math.max(...ys);const pd=(y1-y0)*.15||1;y0-=pd;y1+=pd}return{y0,y1}});
 const Y=(j,v)=>T+(1-(v-sc[j].y0)/(sc[j].y1-sc[j].y0))*(h-T-B);
 MC.forEach((m,j)=>{if(!sc[j])return;let d='',pv=null;days.forEach(p=>{const v=p.v[j];if(!isN(v)){pv=null;return}d+=(pv===null||p.x-pv>X(x0+4)-X(x0)?'M':'L')+p.x.toFixed(1)+' '+Y(j,v).toFixed(1);pv=p.x});
  g+=`<g data-mk="${m[0]}" ${WL.mch.has(m[0])?'style="display:none"':''}><path d="${d}" fill="none" stroke="${m[3]}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><circle class="wl-mdot" r="4" fill="${m[3]}" cx="-10" cy="-10"/></g>`});
 g+=`<line class="wl-mline" x1="-10" x2="-10" y1="${T}" y2="${h-B}"/>`;
 g+=[days[0],days[Math.floor(days.length/2)],days[days.length-1]].map((p,i)=>`<text x="${p.x}" y="${h-6}" text-anchor="${['start','middle','end'][i]}">${esc(dayLbl(p.d))}</text>`).join('');
 WL.mcd={w,days,MC,Y:(j,v)=>sc[j]?Y(j,v):null};
 const chips=MC.map(m=>`<button type="button" class="wl-mchip${WL.mch.has(m[0])?' off':''}" data-act="wlmcs" data-k="${m[0]}"><i style="background:${m[3]}"></i>${m[1]}</button>`).join('');
 return card('s12','Recovery, sleep, strain, HRV and resting HR','Up to the last 60 days. Each line has its own scale, so compare shapes, not heights. Hover for the values of a day; tap a name to hide or show its line.',
  `<div class="wl-mchips">${chips}</div><div class="wl-mc" onpointermove="WLAB.mc(event,this)" onpointerleave="WLAB.mcx(this)"><svg class="lc" viewBox="0 0 ${w} ${h}">${g}</svg><div class="wl-mtip" hidden></div></div>`)}
const mcFmt=(m,v)=>!isN(v)?'—':(m[0]==='sleepH'||m[0]==='strain'?r1(v):Math.round(v))+(m[2]?' '+m[2]:'');
function mcMove(e,el){const M=WL.mcd;if(!M)return;const sv=el.querySelector('svg'),b=sv.getBoundingClientRect(),x=(e.clientX-b.left)/b.width*M.w;let p=M.days[0];for(const d of M.days)if(Math.abs(d.x-x)<Math.abs(p.x-x))p=d;
 const ln=sv.querySelector('.wl-mline');ln.setAttribute('x1',p.x);ln.setAttribute('x2',p.x);
 M.MC.forEach((m,j)=>{const c=sv.querySelector(`g[data-mk="${m[0]}"] .wl-mdot`);if(!c)return;const v=p.v[j],y=isN(v)?M.Y(j,v):null;c.setAttribute('cx',y==null?-10:p.x);c.setAttribute('cy',y==null?-10:y)});
 const t=el.querySelector('.wl-mtip');t.hidden=false;t.innerHTML=`<b>${esc(dayLbl(p.d))}</b>`+M.MC.map((m,j)=>WL.mch.has(m[0])?'':`<div><i style="background:${m[3]}"></i>${m[1]}<span>${mcFmt(m,p.v[j])}</span></div>`).join('');
 const px=p.x/M.w*b.width;t.style.left=(px>b.width/2?px-t.offsetWidth-14:px+14)+'px'}
function mcLeave(el){const t=el.querySelector('.wl-mtip');if(t)t.hidden=true;const ln=el.querySelector('.wl-mline');if(ln){ln.setAttribute('x1',-10);ln.setAttribute('x2',-10)}el.querySelectorAll('.wl-mdot').forEach(c=>{c.setAttribute('cx',-10)})}
/* VO2max: WHOOP's API has no VO2max, so it is entered by hand (S.vo2 [{date,v}], ml/kg/min). No 16.11 cutoff: these are manual values. */
const vo2S=()=>(S.vo2||[]).filter(x=>x&&+x.v>0).slice().sort((a,b)=>a.date.localeCompare(b.date));
function vo2Body(){const P=vo2S(),n=P.length,last=P[n-1],first=P[0];if(!n)return'<div class="empty">No values yet.</div>';
 const d=n>1?last.v-first.v:null;
 return`<div class="row" style="align-items:baseline;gap:10px"><b style="font-size:34px;font-weight:300">${r1(+last.v)}</b><small class="mut">ml/kg/min · ${esc(dayLbl(last.date))}</small><span class="sp"></span>${d!=null?`<b class="${d>=0?'okc':'bad'}" style="font-weight:500">${d>=0?'+':''}${r1(d)}</b><small class="mut">since ${esc(dayLbl(first.date))}</small>`:''}</div>${lineSvg(P.map(x=>({x:dIdx(x.date),y:+x.v,l:dayLbl(x.date)})),{h:150,w:520,fmt:v=>r1(v),vals:1})}<ul class="list tight one" style="margin-top:10px">${P.slice().reverse().map(x=>`<li class="li"><span class="mut" style="width:70px">${esc(dayLbl(x.date))}</span><b class="sp mono" style="font-weight:500">${r1(+x.v)}</b><button class="btn sm ic" data-act="wlvo2e" data-d="${x.date}" aria-label="Edit">${ic('edit')}</button><button class="btn sm ic" data-act="wlvo2d" data-d="${x.date}" aria-label="Delete">${ic('trash')}</button></li>`).join('')}</ul>`}
function vo2Dlg(force){let o=document.getElementById('wl-vo2d');if(!o&&!force)return;if(!vo2S().length&&!o){vo2Modal();return}
 if(!o){o=document.createElement('div');o.className='ov';o.id='wl-vo2d';o.addEventListener('click',e=>{if(e.target===o||e.target.closest('[data-close]'))o.remove()});document.body.append(o)}
 o.innerHTML=`<div class="dlg glass" role="dialog" aria-modal="true"><div class="row"><h2 class="sp" style="margin:0">VO2max</h2><button class="btn sm pri" data-act="wlvo2">${ic('plus')} Log</button><button class="btn sm" data-close>Close</button></div><p class="mut" style="font-size:13px;margin:6px 0 12px">WHOOP's API does not share VO2max. Log it every 1–2 weeks from the WHOOP app or Apple Watch.</p>${vo2Body()}</div>`}
function vo2Modal(x){const v=x||{date:td,v:''},P=vo2S(),pl=P.length?r1(+P[P.length-1].v):'45';
 const o=modal(x?'Edit VO2max':'Log VO2max',`<div class="row"><label class="f sp">Date<input type="date" name="date" value="${v.date}" required></label><label class="f sp">VO2max, ml/kg/min<input name="v" inputmode="decimal" autocomplete="off" value="${x?r1(+x.v):''}" placeholder="${pl}" required></label></div><small class="mut">From the WHOOP app or Apple Watch (Health → Cardio Fitness).</small>`,d=>{
  const n=parseFloat(String(d.v||'').replace(',','.'));if(!(n>=10&&n<=95)){toast('Enter a value between 10 and 95');return false}
  const date=d.date||td;S.vo2=(S.vo2||[]).filter(y=>y!==x&&y.date!==date);S.vo2.push({date,v:Math.round(n*10)/10});log(`VO2max ${r1(n)} on ${dayLbl(date)}`,'health');save();paintBody();vo2Dlg()})}
function tabMain(X){const s=whoopStats(),ss=sleepStats(),ser=(k,n=60)=>s.D.slice(-n).filter(x=>isN(x[k])).map(x=>({x:dIdx(x.date),y:x[k],l:dayLbl(x.date)}));
 return`${heroHtml(X)}<div class="grid wl-grid">
 ${calendarHtml(X)}
 ${mcCard(s)}
 ${ss.n?card('s7','Sleep stages',`Minutes per stage for the last ${ss.n} nights. Typical adult share: deep 13–23%, REM 20–25%.`,stagesSvg(ss.D)+`<div class="wl-kp"><div class="stat glass"><span>Asleep</span><b>${hmm(ss.asleep)}</b></div><div class="stat glass"><span>Deep</span><b>${Math.round(ss.deepP*100)}<small class="mut" style="font-size:13px"> %</small></b></div><div class="stat glass"><span>REM</span><b>${Math.round(ss.remP*100)}<small class="mut" style="font-size:13px"> %</small></b></div><div class="stat glass"><span>Efficiency</span><b>${Math.round(ss.eff)}<small class="mut" style="font-size:13px"> %</small></b></div></div>`,`You need ${hmm(ss.need)} on average and get ${hmm(ss.asleep)}${ss.need&&ss.asleep<ss.need?`, ${hmm(ss.need-ss.asleep)} short a night`:''}.`):''}
 </div>`}

/* ================= STATISTICS ================= */
function habitCard(X){const m=WL.hm,E=effects(X,m,0,[...X.H,...X.COND.map(c=>c[0])]).filter(e=>e.k.startsWith('c:')||!FEELQ.test(e.k)).sort((a,b)=>Math.abs(b.b.m)-Math.abs(a.b.m));
 const u={rec:'points',hrv:'ms',rhr:'bpm',perf:'points'}[m],sc=Math.max(...E.map(e=>Math.abs(e.d)),1),inv=m==='rhr';
 const rows=E.slice(0,16).map(e=>`<li class="li wl-row"><div><div>${esc(e.l)}</div><small class="mut">yes ${e.ny}× avg ${fx(e.my,m==='rhr'?1:0)} · no ${e.nn}× avg ${fx(e.mn,m==='rhr'?1:0)}</small></div>${effBar(inv?-e.d:e.d,sc)}<b class="${(inv?-e.d:e.d)>=0?'okc':'bad'}">${sg(e.d,m==='rhr'?1:0)}</b>${ev(e.ny+e.nn,e.p)}</li>`).join('');
 return card('s12','What moves your recovery',`Average ${V[m][0].toLowerCase()} the morning after a “yes” minus after a “no”. Journal habits plus conditions Astra derives from your WHOOP numbers (sleep under 7 h, late bedtime, hard training, late meals, stressful work). Green bars help, pink bars hurt.`,
  `<div class="row">${seg('hm',[['rec','Recovery'],['hrv','HRV'],['rhr','Resting HR'],['perf','Sleep performance']],m)}</div>${E.length?`<ul class="list one wl-list">${rows}</ul>`:empty('Answer the WHOOP journal for a couple of weeks to see this.')}`,
  `Welch t-test per habit; the grade uses p-values from that test. Journal history covers ${X.jDays} days, so most habits rest on 3–20 answers each: read this as a list of experiments worth running, not verdicts. Habits answered the same way every day (protein, creatine, omega 3…) cannot be tested and are left out.`)}
function lagCard(X){const keys=[...X.H.filter(k=>!FEELQ.test(k)),...X.COND.map(c=>c[0])],L=[0,1,2].map(l=>effects(X,'rec',l,keys)),by={};
 L.forEach((E,l)=>E.forEach(e=>{(by[e.k]=by[e.k]||{l:e.l,v:[]}).v[l]=e}));
 const rows=Object.values(by).filter(o=>o.v.some(e=>e&&e.p<.3)).sort((a,b)=>Math.max(...b.v.map(e=>e?Math.abs(e.d):0))-Math.max(...a.v.map(e=>e?Math.abs(e.d):0))).slice(0,12);
 const cell=e=>e?`<td title="${e.ny} yes / ${e.nn} no days · p = ${e.p.toFixed(2)}" style="background:${div(e.d/25,e.p<.05?1:e.p<.2?.6:.3)}">${sg(e.d)}${e.p<.05?'*':''}</td>`:'<td class="dim">·</td>';
 return card('s6','Delayed effects','Does a habit still show up in recovery two or three days later? Each cell is the recovery difference (yes minus no). Blue helps, pink hurts; * marks p < 0.05.',
  rows.length?`<table class="wl-tb"><thead><tr><th></th><th>Next morning</th><th>+1 day</th><th>+2 days</th></tr></thead><tbody>${rows.map(o=>`<tr><td>${esc(o.l)}</td>${[0,1,2].map(l=>cell(o.v[l])).join('')}</tr>`).join('')}</tbody></table>`:empty('No habit shows even a weak effect yet.'),
  'Next morning ≈ 24 h after the behaviour, +1 day ≈ 48 h, +2 days ≈ 72 h. Effects that appear only at +2 days with no trace before are more likely chance.')}
function comboCard(X){const keys=[...X.H.filter(k=>!FEELQ.test(k)),...X.COND.map(c=>c[0])],base=mean(X.R.map(r=>r.rec)),out=[];
 for(let a=0;a<keys.length;a++)for(let b=a+1;b<keys.length;b++){const y=[],n=[];for(const r of X.R){if(!isN(r.rec))continue;const va=X.yes(r,keys[a]),vb=X.yes(r,keys[b]);if(va==null||vb==null)continue;(va&&vb?y:n).push(r.rec)}if(y.length<3||n.length<5)continue;const w=welch(y,n);if(w&&w.d<0)out.push({a:keys[a],b:keys[b],...w})}
 const q=bh(out.map(o=>o.p));out.forEach((o,i)=>o.q=q[i]);out.sort((x,y)=>x.d-y.d);
 return card('s12','Combinations that hurt','Pairs of habits or conditions that, when both happen, are followed by lower recovery than all other days.',
  out.length?`<ul class="list one wl-list">${out.slice(0,7).map((o,_,A)=>`<li class="li wl-row"><div><div>${esc(condLbl(X,o.a))} + ${esc(condLbl(X,o.b)).toLowerCase()}</div><small class="mut">together ${o.ny}×</small></div>${effBar(o.d,Math.max(...A.slice(0,7).map(x=>Math.abs(x.d)),1))}<b class="bad">${sg(o.d)}</b>${ev(o.ny+o.nn,o.p)}</li>`).join('')}</ul>`:empty('No harmful pair found yet.'),
  `${out.length} pairs tested. Testing many pairs finds some by luck: after correcting for that (Benjamini–Hochberg), ${out.filter(o=>o.q<.1).length} pair${out.filter(o=>o.q<.1).length===1?'':'s'} keep a false-discovery rate under 10%. Your average recovery is ${fx(base)}.`)}
function scanCard(X){const T=['rec','hrv','rhr'],F=['sleepH','deep','rem','bed','debt','cons','pstrain','wkmin','hard','stress','kin','prot','gap','focus'],out=[];
 for(const t of T)for(const f of F){const c=pear(X.R.map(r=>[r[f],r[t]]));if(c.r!=null)out.push({t,f,...c})}
 const q=bh(out.map(o=>o.p));out.forEach((o,i)=>o.q=q[i]);const top=out.filter(o=>o.p<.2).sort((a,b)=>a.p-b.p).slice(0,9);
 const sent=o=>{const[lf,,,step,su]=V[o.f],[lt,ut]=V[o.t],e=o.b*step;return`Each ${su} more ${lf.toLowerCase().replace(' the day before','')}${/day before/.test(lf)?' the day before':''} goes with ${sg(e,ut==='bpm'?1:0)} ${ut==='%'?'points':ut} ${lt.toLowerCase()}.`};
 return card('s12','Hidden patterns','Every sleep, training, food and work signal tested against the next morning’s recovery, HRV and resting HR, ranked by how unlikely the link is to be chance. This is where non-obvious triggers show up.',
  top.length?`<ul class="list one wl-list">${top.map(o=>{const[lf,,,step,su]=V[o.f],[lt,ut]=V[o.t],e=o.b*step,good=o.t==='rhr'?-e:e,sc=Math.max(...top.map(x=>Math.abs(x.r)));return`<li class="li wl-row"><div><div>${esc(lf)} → ${esc(lt.replace(/^[A-Z](?=[a-z])/,c=>c.toLowerCase()))}</div><small class="mut">per ${su} more · ${o.n} days</small></div>${effBar(Math.sign(good)*Math.abs(o.r),sc)}<b class="${good>=0?'okc':'bad'}">${sg(e,ut==='bpm'?1:0)}</b>${ev(o.n,o.p)}</li>`}).join('')}</ul>`:empty('No link stands out yet.'),
  `${out.length} pairs tested with Pearson correlation. Correlation is not cause: a late bedtime and low recovery can both come from a stressful day. Food data covers ${Object.keys(X.ML).length} days, so food links are the least certain.`)}
function matrixCard(X){const ks=['rec','hrv','rhr','sleepH','deep','rem','eff','bed','debt','resp','skin','pstrain','wkmin','stress','kin','gap'],hs=effects(X,'rec',0,X.H.filter(k=>!FEELQ.test(k))).sort((a,b)=>a.p-b.p).slice(0,6).map(e=>e.k);
 const vars=[...ks.map(k=>({k,l:V[k][0].replace(' the day before',' (prev)'),f:r=>r[k]})),...hs.map(k=>({k,l:jLabel(k),f:r=>r.J&&k in r.J?(r.J[k]?1:0):null}))],n=vars.length,M=[];
 for(let i=0;i<n;i++){M[i]=[];for(let j=0;j<i;j++)M[i][j]=pear(X.R.map(r=>[vars[i].f(r),vars[j].f(r)]))}
 const cs=26,lw=190,W=lw+n*cs,H=n*cs+8;let g='';
 for(let i=0;i<n;i++){g+=`<text x="${lw-8}" y="${i*cs+cs/2+4}" text-anchor="end" class="${i>=ks.length?'wl-hab':''}">${esc(vars[i].l.length>24?vars[i].l.slice(0,23)+'…':vars[i].l)}</text>`;
  for(let j=0;j<i;j++){const c=M[i][j],sel=WL.mx&&WL.mx[0]===i&&WL.mx[1]===j;g+=`<rect x="${lw+j*cs+1}" y="${i*cs+1}" width="${cs-2}" height="${cs-2}" rx="4" fill="${c.r==null?'rgba(255,255,255,.03)':div(c.r,.15+.85*(c.p<.05?1:.55))}" ${sel?'stroke="var(--ink)" stroke-width="1.5"':''} data-act="wlmx" data-i="${i}" data-j="${j}" style="cursor:pointer"><title>${esc(vars[i].l)} × ${esc(vars[j].l)}: ${c.r==null?'not enough paired days':`r = ${c.r.toFixed(2)}, ${c.n} days, p = ${c.p.toFixed(3)}`}</title></rect>`;
   if(c.r!=null&&Math.abs(c.r)>=.3&&c.p<.05)g+=`<text x="${lw+j*cs+cs/2}" y="${i*cs+cs/2+4}" text-anchor="middle" style="fill:var(--ink);font-size:9.5px;pointer-events:none">${Math.round(c.r*100)}</text>`}}
 let det='';if(WL.mx&&M[WL.mx[0]]&&M[WL.mx[0]][WL.mx[1]]){const[i,j]=WL.mx,c=M[i][j];det=c.r==null?`<p class="mut">${esc(vars[i].l)} and ${esc(vars[j].l)} share too few days.</p>`:`<div class="row" style="align-items:center"><div class="sp"><b style="font-weight:500">${esc(vars[i].l)} × ${esc(vars[j].l)}</b><div class="mut" style="font-size:13px">r = ${c.r.toFixed(2)} (${strength(c.r)} ${c.r>0?'positive':'negative'} link) over ${c.n} days.</div></div>${ev(c.n,c.p)}</div>${scatSvg(c.P,{xl:vars[j].l,yl:vars[i].l,h:190,w:520,col:c.r>=0?'#7aa2ff':'#f472b6'})}`}
 return card('s12','Correlation matrix','How every pair of measurements moves together, including your most variable journal habits (bottom rows, 1 = yes). Blue: rise together. Pink: one rises as the other falls. Numbers mark links with |r| ≥ 0.3 and p < 0.05. Click any cell to see its scatter plot.',
  `<div class="wl-mxw"><div style="overflow-x:auto"><svg class="wl-mx" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${g}</svg></div><div class="wl-mxd">${det||'<p class="mut">Pick a cell to see the days behind it.</p>'}</div></div>`,
  'Measurements from the same night (HRV, resting HR, respiratory rate, skin temp) are both inputs to and parts of WHOOP recovery, so their links with recovery are partly by construction.')}
function dynCard(X){const R=X.R,wk=WL.ov==='week',key=d=>{if(!wk)return d.slice(0,7);const t=parseYmd(d);t.setDate(t.getDate()-WKO(t));return ymd(t)},G={};
 for(const r of R){const k=key(r.d);(G[k]=G[k]||{h:[],r:[]});if(isN(r.hrv))G[k].h.push(r.hrv);if(isN(r.rhr))G[k].r.push(r.rhr)}
 const ks=Object.keys(G).sort(),pts=f=>ks.map((k,i)=>{const v=G[k][f];return{x:i,y:mean(v),lo:v.length>1?mean(v)-sdv(v)/Math.sqrt(v.length):null,hi:v.length>1?mean(v)+sdv(v)/Math.sqrt(v.length):null,l:wk?'w/c '+dayLbl(k):parseYmd(k+'-01').toLocaleDateString('en-GB',{month:'short',year:'2-digit'})}});
 const HH=X.H.filter(k=>!FEELQ.test(k)),h=WL.ovh&&HH.includes(WL.ovh)?WL.ovh:'',days=R.slice(-90),marks=h?days.filter(r=>r.J&&r.J[h]).map(r=>({x:dIdx(r.d),t:`${dayLbl(r.d)}: ${jLabel(h)}`})):[];
 const dser=k=>days.filter(r=>isN(r[k])).map(r=>({x:dIdx(r.d),y:r[k],l:dayLbl(r.d)})),tr=k=>{const P=R.slice(-56).filter(r=>isN(r[k])).map(r=>[dIdx(r.d),r[k]]);const g=P.length>=10?pear(P):null;return g&&g.r!=null?{per:g.b*7,p:g.p,n:g.n}:null},th=tr('hrv'),trr=tr('rhr');
 return card('s12','HRV and resting HR over weeks and months',`${wk?'Weekly':'Monthly'} averages with a ±1 standard-error band, then the last 90 days day by day. Pick a journal habit to mark the days you said “yes”.`,
  `<div class="row">${seg('ov',[['week','Weeks'],['month','Months']],WL.ov)}<span class="sp"></span><select data-wl="ovh" aria-label="Mark habit"><option value="">Mark a habit…</option>${HH.map(k=>`<option value="${esc(k)}" ${k===h?'selected':''}>${esc(jLabel(k))}</option>`).join('')}</select></div>
  <div class="wl-2"><div><small class="mut">${wk?'Weekly':'Monthly'} averages</small>${multiSvg([{pts:pts('h'),col:COL.hrv,name:'HRV, ms',dots:1},{pts:pts('r'),col:COL.rhr,ax:'r',name:'Resting HR, bpm',dots:1,fmt:v=>r1(v)}],{h:200,w:560})}</div><div><small class="mut">Last 90 days${h?`, marked: ${esc(jLabel(h))}`:''}</small>${multiSvg([{pts:dser('hrv'),col:COL.hrv},{pts:dser('rhr'),col:COL.rhr,ax:'r'}],{h:200,w:560,marks})}</div></div>
  <div class="row mut" style="font-size:13px;gap:18px">${th?`<span>HRV trend, last 8 weeks: <b class="${th.per>=0?'okc':'bad'}">${sg(th.per,1)} ms/week</b> ${ev(th.n,th.p)}</span>`:''}${trr?`<span>Resting HR trend: <b class="${trr.per<=0?'okc':'bad'}">${sg(trr.per,2)} bpm/week</b> ${ev(trr.n,trr.p)}</span>`:''}</div>`,
  h?`${marks.length} marked days in the last 90. Marks show timing only; the effect itself is in “What moves your recovery”.`:'')}
function bedCard(X){const P=X.R.map(r=>[r.bed,r.rec]).filter(p=>isN(p[0])&&isN(p[1])),B=binsOf(P,[0,24,25,26,27,28,48]),labs=['before 00:00','00–01','01–02','02–03','03–04','after 04:00'],c=pear(P),mx=Math.max(...B.map(b=>b.m||0),1);
 return card('s6','Bedtime and recovery','Average next-morning recovery by the hour you fell asleep.',
  `<div class="wl-bars">${B.map((b,i)=>b.n?`<div class="wl-bar" title="${b.n} nights · mean ${fx(b.m)}${b.se?` ± ${fx(1.96*b.se)}`:''}"><b>${fx(b.m)}</b><i style="height:${(b.m/mx*100).toFixed(0)}%;background:${recCol(b.m)};opacity:${b.n<3?.35:.85}"></i><small>${labs[i]}</small><small class="dim">${b.n} nights</small></div>`:'').join('')}</div>
  ${c.r!=null?`<div class="row" style="font-size:14px"><span class="sp">Each hour later to sleep: <b class="${c.b>=0?'okc':'bad'}">${sg(c.b,1)} recovery points</b></span>${ev(c.n,c.p)}</div>`:''}`,
  'Faded bars rest on fewer than 3 nights. Late nights often come with other things (screens, food, stress), so this is association, not proof.')}
function sleepRecCard(X){const P=X.R.map(r=>[r.sleepH,r.rec]),c=pear(P),B=binsOf(P,[0,6,7,8,9,24]);
 return card('s6','Sleep duration and recovery','Each dot is one night. Dashed line: linear trend. Solid ticks: average recovery for under 6 h, 6–7, 7–8, 8–9 and 9+ h.',
  scatSvg(P,{xl:'hours asleep',yl:'recovery %',col:COL.rec,bins:B})+(c.r!=null?`<div class="row" style="font-size:14px"><span class="sp">Each extra hour asleep: <b class="${c.b>=0?'okc':'bad'}">${sg(c.b,1)} points</b> (r = ${c.r.toFixed(2)})</span>${ev(c.n,c.p)}</div>`:''))}
function strainRecCard(X){const P=X.R.map(r=>[r.pstrain,r.rec]),c=pear(P),B=binsOf(P,[0,8,11,14,17,22]);
 return card('s6','Strain and next-day recovery','Day strain against the recovery measured the following morning.',
  scatSvg(P,{xl:'strain',yl:'next recovery %',col:COL.strain,bins:B})+(c.r!=null?`<div class="row" style="font-size:14px"><span class="sp">Each extra strain point: <b class="${c.b>=0?'okc':'bad'}">${sg(c.b,1)} points</b> next morning (r = ${c.r.toFixed(2)})</span>${ev(c.n,c.p)}</div>`:''),
  'Solid ticks: average next-morning recovery for strain under 8, 8–11, 11–14, 14–17 and 17+.')}
function weekdayCard(X){const rows=[['rec','Recovery','%'],['hrv','HRV','ms'],['rhr','Resting HR','bpm'],['sleepH','Sleep','h'],['bed','Bedtime',''],['strain','Strain',''],['focusT','Focus','min'],['tasksT','Tasks done','']],order=[1,2,3,4,5,6,0];
 const body=rows.filter(([k])=>X.R.filter(r=>isN(r[k])&&r[k]!==0).length>=10).map(([k,l,u])=>{const by=order.map(d=>X.R.filter(r=>r.dow===d).map(r=>r[k]).filter(isN)),ms=by.map(v=>v.length?mean(v):null),all=X.R.map(r=>r[k]).filter(isN),m=mean(all),s=sdv(all)||1,inv=k==='rhr'||k==='bed';
  return`<tr><td>${l}${u?` <small class="dim">${u}</small>`:''}</td>${ms.map((v,i)=>{if(!isN(v))return'<td class="dim">·</td>';const z=(v-m)/s*(inv?-1:1);return`<td title="${by[i].length} days" style="background:${k==='strain'?`rgba(255,179,90,${Math.min(.6,Math.abs(z)*.8)})`:z>=0?`rgba(74,222,128,${Math.min(.75,Math.abs(z)*.9)})`:`rgba(244,114,182,${Math.min(.75,Math.abs(z)*.9)})`}">${k==='bed'?hm(v%24):k==='sleepH'||k==='strain'?r1(v):Math.round(v)}</td>`}).join('')}</tr>`}).join('');
 return card('s6','Your week, day by day','Average for each weekday (the day the morning falls on). Green is better than your usual, pink worse. Strain is shaded by size only, since more is not better or worse.',
  `<table class="wl-tb wl-hm"><thead><tr><th></th>${order.map(d=>`<th>${DOW[d]}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`,
  `About ${Math.round(X.R.length/7)} days per weekday, so a single odd week can still tint a column.`)}
function normCard(X){const ks=['rec','hrv','rhr','sleepH','deep','rem','eff','resp','skin','spo2','strain'],L=X.R[X.R.length-1];
 const rows=ks.map(k=>{const all=X.R.map(r=>r[k]).filter(isN);if(all.length<10)return'';let v=null,vd=null;for(let i=X.R.length-1;i>=0;i--)if(isN(X.R[i][k])){v=X.R[i][k];vd=X.R[i].d;break}
  const lo=qnt(all,.02),hi=qnt(all,.98),P=x=>Math.max(0,Math.min(100,(x-lo)/((hi-lo)||1)*100)),pc=Math.round(all.filter(x=>x<v).length/all.length*100),f=k==='sleepH'||k==='skin'||k==='strain'||k==='spo2'||k==='resp'?1:0;
  return`<li class="wl-nr"><span>${V[k][0]}</span><div class="wl-strip" title="Middle 80%: ${fx(qnt(all,.1),f)}–${fx(qnt(all,.9),f)} ${V[k][1]} · median ${fx(qnt(all,.5),f)}"><i class="o" style="left:${P(qnt(all,.1))}%;width:${P(qnt(all,.9))-P(qnt(all,.1))}%"></i><i class="m" style="left:${P(qnt(all,.25))}%;width:${P(qnt(all,.75))-P(qnt(all,.25))}%"></i><i class="md" style="left:${P(qnt(all,.5))}%"></i>${isN(v)?`<i class="v" style="left:${P(v)}%"></i>`:''}</div><b>${fx(v,f)} <small class="dim">${V[k][1]}</small></b><small class="mut">${isN(v)?`${pc}th percentile${vd!==L.d?` · ${dayLbl(vd)}`:''}`:''}</small></li>`}).join('');
 return card('s6','Today against your own normal','Where the latest value sits inside your personal range. Wide band: your middle 80% of days. Dark band: middle 50%. Line: your median. Dot: latest.',`<ul class="wl-norm">${rows}</ul>`,
  `Built from your ${X.R.length} days, not population averages.`)}
function loadSeries(X){const s=X.R.map(r=>r.strain),a7=2/8,a42=2/43;let atl=null,ctl=null;return X.R.map((r,i)=>{const v=s[i];if(isN(v)){atl=atl==null?v:atl+a7*(v-atl);ctl=ctl==null?v:ctl+a42*(v-ctl)}return{d:r.d,atl,ctl,tsb:isN(atl)&&isN(ctl)?ctl-atl:null}})}
function fatigueCard(X){const Ls=loadSeries(X),t=Ls.slice(-90),last=Ls[Ls.length-1]||{},pts=k=>t.filter(x=>isN(x[k])).map(x=>({x:dIdx(x.d),y:x[k],l:dayLbl(x.d)})),tsb=last.tsb;
 const msg=!isN(tsb)?'':tsb<-2?`Short-term load is ${r1(-tsb)} above your long-term base: fatigue is piling up faster than fitness.`:tsb>2?`Short-term load is ${r1(tsb)} below your base: you are fresh, and if it lasts weeks, losing fitness.`:'Short-term and long-term load are balanced.';
 return card('s6','Fatigue build-up','Fatigue is your last week of strain (7-day weighted average). Fitness is your last six weeks (42-day). When fatigue runs above fitness for days, it accumulates.',
  multiSvg([{pts:pts('atl'),col:'#f472b6',name:'Fatigue, 7-day'},{pts:pts('ctl'),col:'#7aa2ff',name:'Fitness, 42-day'}],{h:180})+`<p style="margin:0;font-size:14px">${msg}</p>`,
  'The fitness–fatigue (Banister) model, using WHOOP day strain as load. Strain is logarithmic, so treat the gap as direction, not dose.')}
function polarSvg(N){const W=260,c=W/2,R0=34,R1=118;let g=`<circle cx="${c}" cy="${c}" r="${R1+4}" fill="none" class="gl"/><circle cx="${c}" cy="${c}" r="${R0-4}" fill="none" class="gl"/>`;
 const ang=h=>(h/24)*2*Math.PI-Math.PI/2,pt=(h,r)=>[c+r*Math.cos(ang(h)),c+r*Math.sin(ang(h))];
 for(const h of[0,6,12,18]){const[x,y]=pt(h,R1+14);g+=`<text x="${x}" y="${y+4}" text-anchor="middle">${pad(h)}:00</text>`;const[a,b]=pt(h,R0-4),[a2,b2]=pt(h,R1+4);g+=`<line x1="${a}" y1="${b}" x2="${a2}" y2="${b2}" class="gl"/>`}
 N.forEach((n,i)=>{const r=R0+(R1-R0)*(i/(Math.max(1,N.length-1))),b=n.bed%24,w=n.wake,span=((w-b)+24)%24,[x0,y0]=pt(b,r),[x1,y1]=pt(w,r);g+=`<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${span>12?1:0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${recCol(n.rec)}" stroke-opacity="${.35+.65*(i/N.length)}" stroke-width="2.2" stroke-linecap="round"><title>${dayLbl(n.d)}: ${hm(b)} → ${hm(w)}${isN(n.rec)?` · recovery ${n.rec}%`:''}</title></path>`});
 return`<svg class="lc" viewBox="0 0 ${W} ${W}" style="max-width:300px;margin:auto">${g}</svg>`}
function rhythmCard(X){const N=X.R.filter(r=>isN(r.bed)&&isN(r.wake)).slice(-30);if(N.length<5)return'';
 const sd=k=>sdv(N.map(r=>k==='wake'?r.wake:r[k]))*60,wkd=N.filter(r=>r.dow>=1&&r.dow<=5).map(r=>r.mid),wke=N.filter(r=>r.dow===0||r.dow===6).map(r=>r.mid),sj=wkd.length&&wke.length?Math.abs(mean(wke)-mean(wkd)):null;
 const cons=mean(N.map(r=>r.cons)),rg=pear(X.R.map((r,i)=>[i&&isN(r.bed)&&isN(X.R[i-1].bed)?Math.abs(r.bed-X.R[i-1].bed):null,r.rec]));
 return card('s6','Sleep rhythm','Your last 30 nights on a 24-hour clock, oldest at the centre, newest outside. Each arc runs from falling asleep to waking, coloured by the next recovery.',
  `<div class="wl-2s">${polarSvg(N)}<ul class="list tight one"><li class="li"><span class="sp">Asleep at</span><b>${hh(mean(N.map(r=>r.bed))%24)}</b><small class="mut">± ${Math.round(sd('bed'))} min</small></li><li class="li"><span class="sp">Wake at</span><b>${hh(mean(N.map(r=>r.wake)))}</b><small class="mut">± ${Math.round(sd('wake'))} min</small></li><li class="li"><span class="sp">Mid-sleep</span><b>${hh(mean(N.map(r=>r.mid)))}</b></li><li class="li" title="Mid-sleep on weekend mornings minus weekday mornings"><span class="sp">Social jet lag</span><b>${isN(sj)?hmm(sj*60):'—'}</b></li><li class="li" title="WHOOP's own score for how similar your sleep and wake times are"><span class="sp">WHOOP consistency</span><b>${fx(cons)}%</b></li></ul></div>`,
  `Spread under 30 min is very regular; over 60 min is irregular. Social jet lag over 1 h is linked in studies with worse metabolic health.${isN(rg.r)?` Here, a bedtime that shifted more from the night before ${rg.r<0?'went with lower':'did not go with lower'} recovery (r = ${rg.r.toFixed(2)}, ${rg.n} nights).`:''}`)}
function weekendCard(X){const rows=[['rec','Recovery',0],['hrv','HRV',0],['rhr','Resting HR',1],['sleepH','Sleep',1],['bed','Asleep at',0],['strain','Strain',1],['focusT','Focus, min',0]];
 const out=rows.filter(([k])=>X.R.filter(r=>isN(r[k])&&r[k]!==0).length>=10).map(([k,l,f])=>{const a=X.R.filter(r=>r.dow>=1&&r.dow<=5).map(r=>r[k]).filter(isN),b=X.R.filter(r=>r.dow===0||r.dow===6).map(r=>r[k]).filter(isN),w=welch(b,a);if(!w)return'';const fm=v=>k==='bed'?hm(v%24):fx(v,f);
  return`<tr><td>${l}</td><td>${fm(w.mn)}</td><td>${fm(w.my)}</td><td>${k==='bed'?sg(w.d*60)+' min':sg(w.d,f)}</td><td>${ev(w.ny+w.nn,w.p)}</td></tr>`}).join('');
 return card('s6','Weekdays and weekends','Monday to Friday against Saturday and Sunday (by the morning the score lands on).',`<table class="wl-tb"><thead><tr><th></th><th>Mon–Fri</th><th>Sat–Sun</th><th>Difference</th><th></th></tr></thead><tbody>${out}</tbody></table>`,
  'Difference is weekend minus weekdays; Welch t-test.')}
function tabStats(X){if(X.R.length<14)return empty('Statistics need about two weeks of WHOOP data.');
 return`<div class="grid wl-grid">${habitCard(X)}${scanCard(X)}${comboCard(X)}${rhythmCard(X)}${normCard(X)}${weekdayCard(X)}</div>`}

/* ================= tabs that arrive later ================= */
const soon=(t,list)=>`<div class="grid wl-grid"><section class="card wlc s12 wl-soon"><h2>${t}</h2><p class="wl-what">This tab is being built and lands in the next update. It will hold:</p><ul class="wl-ul">${list.map(x=>`<li>${x}</li>`).join('')}</ul></section></div>`;
let tabMath=()=>soon('Math',['Biological fingerprint','What-if playground: add or remove habits and see tomorrow’s recovery','Bayesian habit estimates that update every day','Personal recovery model, matched-day comparisons and n-of-1 experiments','Day types (clustering), anomaly detector (isolation forest), entropy and the WHOOP Age inputs']);

/* ================= models shared by Predictions, Advice and Math ================= */
function solve(A,b){const n=b.length,M=A.map((r,i)=>[...r,b[i]]);for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;[M[c],M[p]]=[M[p],M[c]];if(Math.abs(M[c][c])<1e-12)return null;for(let r=0;r<n;r++)if(r!==c){const f=M[r][c]/M[c][c];for(let j=c;j<=n;j++)M[r][j]-=f*M[c][j]}}return M.map((r,i)=>r[n]/r[i])}
/* ridge regression on standardized inputs; coef are per raw unit */
function ridge(X,y,lam=2){const k=X[0].length,mu=[],sg=[];for(let j=0;j<k;j++){const c=X.map(r=>r[j]);mu[j]=avg(c);sg[j]=Math.sqrt(svar(c))||1}const my=avg(y),Z=X.map(r=>r.map((v,j)=>(v-mu[j])/sg[j]));
 const A=[...Array(k)].map((_,a)=>[...Array(k)].map((_,b)=>Z.reduce((s,r)=>s+r[a]*r[b],0)+(a===b?lam:0))),bb=[...Array(k)].map((_,a)=>Z.reduce((s,r,i)=>s+r[a]*(y[i]-my),0)),beta=solve(A,bb);if(!beta)return null;
 const coef=beta.map((b,j)=>b/sg[j]);return{mu,sg,my,beta,coef,f:x=>my+x.reduce((s,v,j)=>s+coef[j]*(v-mu[j]),0)}}
const MF=[['sleepH','Sleep','h',1,'hour'],['bed','Bedtime','',1,'hour later'],['pstrain','Strain the day before','',1,'point'],['prec','Recovery the day before','%',10,'10 points'],['stress','High-stress work the day before','min',60,'hour']];
function mRows(X){const out=[];X.R.forEach((r,i)=>{const p=X.R[i-1],v={...r,prec:p&&p.d===addD(r.d,-1)?p.rec:null,stress:isN(r.stress)?r.stress:0},x=MF.map(f=>v[f[0]]);if(!isN(r.rec)||x.some(q=>!isN(q)))return;out.push({d:r.d,x,y:r.rec})});return out}
function recModel(X){if('_m'in X)return X._m;const rows=mRows(X);if(rows.length<25)return X._m=null;const lam=2,M=ridge(rows.map(r=>r.x),rows.map(r=>r.y),lam);if(!M)return X._m=null;
 let e=0,eb=0,en=0;const res=[];rows.forEach((r,i)=>{const tr=rows.filter((_,j)=>j!==i),m=ridge(tr.map(t=>t.x),tr.map(t=>t.y),lam);if(!m)return;const p=m.f(r.x);e+=Math.abs(p-r.y);eb+=Math.abs(avg(tr.map(t=>t.y))-r.y);en+=Math.abs(r.x[3]-r.y);res.push(r.y-p)});
 const n=rows.length,fit=rows.map(r=>M.f(r.x)),sst=rows.reduce((s,r)=>s+(r.y-M.my)**2,0),sse=rows.reduce((s,r,i)=>s+(r.y-fit[i])**2,0);
 return X._m={rows,M,n,mae:e/n,maeB:eb/n,maeN:en/n,rmse:Math.sqrt(avg(res.map(v=>v*v))),r2:sst?1-sse/sst:0,resid:rows.map((r,i)=>({d:r.d,y:r.y,p:fit[i],e:r.y-fit[i]}))}}
const tomorrowX=(X,o={})=>{const L=X.last,l7=X.R.slice(-7),w=X.WK[td]||{};return[o.sleepH??mean(l7.map(r=>r.sleepH))??7.5,o.bed??mean(l7.map(r=>r.bed))??26,o.pstrain??(isN(L.strain)?L.strain:mean(X.R.slice(-28).map(r=>r.strain)))??10,o.prec??L.rec??60,o.stress??w.stress??0]};
const clampR=v=>Math.max(1,Math.min(99,v));
function holt(y,h=7,a=.35,b=.08,phi=.85){y=y.filter(isN);if(y.length<12)return null;let l=y[0],t=0;const err=[];for(let i=1;i<y.length;i++){const f=l+phi*t;err.push(y[i]-f);const l2=a*y[i]+(1-a)*f;t=b*(l2-l)+(1-b)*phi*t;l=l2}
 const E=err.slice(-45),s=Math.sqrt(avg(E.map(e=>e*e))),out=[];let ph=0;for(let k=1;k<=h;k++){ph+=phi**k;const m=l+ph*t,w=1.28*s*Math.sqrt(Math.min(k,4));out.push({k,y:m,lo:m-w,hi:m+w})}
 const nv=y.slice(1).map((v,i)=>Math.abs(v-y[i])).slice(-45);return{out,mae:avg(E.map(Math.abs)),naive:avg(nv)}}
function illness(X){const K=[['rhr',1,'Resting HR','bpm'],['hrv',-1,'HRV','ms'],['resp',1,'Respiratory rate','rpm'],['skin',1,'Skin temp','°C']];
 return X.R.map((r,i)=>{const base=X.R.slice(Math.max(0,i-31),Math.max(0,i-1)),s=K.map(([k,dir,l,u])=>{const b=base.map(x=>x[k]).filter(isN);if(b.length<10||!isN(r[k]))return null;const m=mean(b),sd=sdv(b)||1;return{k,l,u,v:r[k],m,z:(r[k]-m)/sd*dir}}).filter(Boolean);
  const hits=s.filter(x=>x.z>=1.5);return{d:r.d,s,hits,score:s.reduce((a,x)=>a+Math.max(0,x.z),0)}})}
function strainBins(X,zone){const P=[];X.R.forEach((r,i)=>{const n=X.R[i+1];if(!n||n.d!==addD(r.d,1)||!isN(r.strain)||!isN(n.rec)||!isN(r.rec))return;if(zone&&recZone(r.rec)!==zone)return;P.push([r.strain,n.rec])});
 return{P,B:binsOf(P,[0,8,11,14,17,22]).map((b,i)=>({...b,l:['under 8','8–11','11–14','14–17','17+'][i]}))}}
function strainTarget(X){const L=X.last,zone=recZone(L.rec),{B}=strainBins(X,zone),medR=qnt(X.R.map(r=>r.rec),.5),ok=B.filter(b=>b.n>=3&&b.m>=medR-5);const pick=ok.length?ok[ok.length-1]:null;return{zone,B,pick,medR}}
const effortOf=q=>/screen|social media|caffeine|close to bedtime|within 2 h|dark room|read|alcohol|dark chocolate|hot shower/i.test(q)?1:/zone 2|stretch|meditat|sauna|massage|outdoors|sunlight|walk|solo time|sleep|asleep/i.test(q)?2:3;

/* ================= PREDICTIONS ================= */
function tomorrowCard(X){const m=recModel(X);if(!m)return card('s7','Tomorrow’s recovery','',empty('Needs about 25 days with sleep, bedtime, strain and recovery.'));
 const x=tomorrowX(X),p=clampR(m.M.f(x)),lo=clampR(p-1.28*m.rmse),hi=clampR(p+1.28*m.rmse),beats=m.mae<m.maeB-.5;
 const opts=[6,7,8,9].map(h=>{const v=clampR(m.M.f(tomorrowX(X,{sleepH:h})));return`<div class="wl-opt"><small class="mut">${h} h sleep</small><b style="color:${recCol(v)}">${Math.round(v)}%</b></div>`}).join('');
 return card('s7','Tomorrow’s recovery',`Your personal model's forecast if tonight looks like your last week: ${fx(x[0],1)} h asleep, asleep at ${hh(x[1]%24)}, after today's strain of ${fx(x[2],1)}.`,
  `<div class="row" style="gap:20px;flex-wrap:nowrap"><div class="recov ${recZone(p)}">${ringSvg(p/100,118,'',`${Math.round(p)}<small style="font-size:12px">%</small>`)}</div><div class="sp"><div style="font-size:15px">Likely between <b>${Math.round(lo)}%</b> and <b>${Math.round(hi)}%</b> (80% range).</div><small class="mut">How it would change with tonight's sleep:</small><div class="wl-opts">${opts}</div></div></div>`,'')}
function hrvFcCard(X){const R=X.R.filter(r=>r.d>=addD(td,-120)),f=k=>holt(R.map(r=>r[k])),H=f('hrv'),Rr=f('rhr');if(!H||!Rr)return'';const tail=k=>X.R.slice(-28).filter(r=>isN(r[k])).map(r=>({x:dIdx(r.d),y:r[k],l:dayLbl(r.d)})),fc=(F)=>F.out.map(o=>({x:o.k,y:o.y,lo:o.lo,hi:o.hi,l:dayLbl(addD(td,o.k))}));
 const ch=(k,F,col,nm)=>multiSvg([{pts:tail(k),col},{pts:[...tail(k).slice(-1),...fc(F)],col,dash:1,gap:false}],{h:150,w:520,xlab:[{x:tail(k)[0].x,t:tail(k)[0].l},{x:0,t:'today'},{x:7,t:dayLbl(addD(td,7))}]});
 return card('s5','HRV and resting HR, next 7 days','Dashed line: the most likely path. Band: 80% range.',
  `<div><small class="mut">HRV, ms · in 7 days ≈ ${fx(H.out[6].y)} (${fx(H.out[6].lo)}–${fx(H.out[6].hi)})</small>${ch('hrv',H,COL.hrv)}</div><div><small class="mut">Resting HR, bpm · in 7 days ≈ ${fx(Rr.out[6].y,1)} (${fx(Rr.out[6].lo,1)}–${fx(Rr.out[6].hi,1)})</small>${ch('rhr',Rr,COL.rhr)}</div>`,
  `Damped trend smoothing (Holt). One-day-ahead miss: HRV ± ${fx(H.mae,1)} ms against ± ${fx(H.naive,1)} for “same as yesterday”; resting HR ± ${fx(Rr.mae,1)} against ± ${fx(Rr.naive,1)}. It knows trends, not your plans.`)}
function needCard(X){const L=X.last,P=X.R.map(r=>[r.pstrain,r.need]),c=pear(P),m=recModel(X),todayS=isN(L.strain)?L.strain:null;
 const needNow=c.r!=null&&isN(todayS)?c.a+c.b*todayS:mean(X.R.slice(-14).map(r=>r.need)),debt=L.debt||0;
 let green=null;if(m){const b=m.M.coef[0];if(b>.5){const x=tomorrowX(X);green=(67-m.M.f(x))/b+x[0];if(green<5||green>11)green=null}}
 return card('s5','Sleep you need tonight','How long WHOOP is likely to ask you to sleep, and how long your own data says it takes to wake up green.',
  `<div class="kpis"><div class="stat glass"><span>WHOOP's likely ask</span><b>${hmm(needNow+debt*0)}</b><small class="mut">plus ${hmm(debt)} debt</small></div><div class="stat glass"><span>For a green morning</span><b>${green?fx(green,1):'—'}<small class="mut" style="font-size:13px"> h</small></b><small class="mut">${green?'per your model':'no reliable answer'}</small></div></div>`)}
function fatigueFcCard(X){const Ls=loadSeries(X),l=Ls[Ls.length-1];if(!l||!isN(l.atl))return'';const usual=mean(X.R.slice(-28).map(r=>r.strain))||10,sc=[['Rest days',6],['Your usual',usual],['Hard days',16]];
 const proj=s=>{let a=l.atl,c=l.ctl;const o=[];for(let k=1;k<=14;k++){a+=2/8*(s-a);c+=2/43*(s-c);o.push({x:k,y:c-a})}return o};
 const pts=[...Ls.slice(-21).filter(x=>isN(x.tsb)).map(x=>({x:dIdx(x.d),y:x.tsb,l:dayLbl(x.d)}))];
 return card('s7','Fatigue forecast','Form = fitness minus fatigue (see Statistics). Below zero you carry fatigue; above zero you are fresh. Here is where it goes over the next two weeks under three plans.',
  multiSvg([{pts,col:'var(--ink)',name:'Form so far'},...sc.map(([n,s],i)=>({pts:[pts[pts.length-1],...proj(s)],col:['#4ade80','#7aa2ff','#f472b6'][i],dash:1,name:`${n} (strain ${fx(s,1)})`,gap:false}))],{h:190,xlab:[{x:pts[0].x,t:pts[0].l},{x:0,t:'today'},{x:14,t:dayLbl(addD(td,14))}]})+
  `<table class="wl-tb"><thead><tr><th></th>${sc.map(([n])=>`<th>${n}</th>`).join('')}</tr></thead><tbody><tr><td>Form in 7 days</td>${sc.map(([,s])=>`<td>${sg(proj(s)[6].y,1)}</td>`).join('')}</tr><tr><td>Form in 14 days</td>${sc.map(([,s])=>`<td>${sg(proj(s)[13].y,1)}</td>`).join('')}</tr></tbody></table>`,
  'A deterministic projection of the same fitness–fatigue model. It shows direction; how you feel also depends on sleep and stress.')}
function strainCard(X){const T=strainTarget(X),zn={ok:'green',warn:'yellow',bad:'red'}[T.zone],mx=Math.max(...T.B.map(b=>b.m||0),1);
 return card('s5','Strain that suits today',`On past ${zn} mornings like today, how the next morning turned out after each level of strain.`,
  `<div class="wl-bars" style="height:150px">${T.B.map(b=>b.n?`<div class="wl-bar" title="${b.n} days"><b>${fx(b.m)}</b><i style="height:${(b.m/mx*100).toFixed(0)}%;background:${recCol(b.m)};opacity:${b.n<3?.3:.85}"></i><small>${b.l}</small><small class="dim">${b.n} days</small></div>`:'').join('')}</div>
  <p style="margin:0;font-size:14px">${T.pick?`Best fit today: <b>strain ${T.pick.l}</b>. It is the hardest level after which your next recovery stayed near your median (${fx(T.medR)}%).`:'Not enough similar days to recommend a level yet.'}</p>`,
  'This also answers the strain/recovery balance question: higher bars mean that load was absorbed well. Faded bars rest on fewer than 3 days.')}
function illCard(X){const I=illness(X),t=I[I.length-1],last=I.slice(-60),flag=I.filter(x=>x.hits.length>=2).slice(-6).reverse();if(!t)return'';
 const st=t.hits.length>=2?['bad','Two or more signals are off together. This pattern often shows up 1–3 days before you feel ill, or after hard training, alcohol or a bad night.']:t.hits.length===1?['warn',`One signal is off (${t.hits[0].l.toLowerCase()}). Usually noise; worth watching if a second joins tomorrow.`]:['ok','All four signals are within your normal range.'];
 return card('s7','Early illness signal','Four overnight signals compared with your own last 30 days: resting HR up, HRV down, breathing rate up, skin temperature up.',
  `<div class="li" style="border-color:${st[0]==='bad'?'var(--bad)':st[0]==='warn'?'#facc15':'var(--line)'}"><span class="sp">${st[1]}</span></div>
  <div class="kpis">${t.s.map(x=>`<div class="stat glass"><span>${x.l}</span><b>${fx(x.v,x.k==='skin'||x.k==='resp'?1:0)}<small class="mut" style="font-size:13px"> ${x.u}</small></b><small class="${x.z>=1.5?'bad':'mut'}">${x.z>=1.5?'off: ':''}${sg(x.v-x.m,x.k==='skin'||x.k==='resp'?1:0)} vs usual</small></div>`).join('')}</div>
  <div><small class="mut">Last 60 days, darker = more signals off</small><div class="wl-strip60">${last.map(x=>`<i title="${dayLbl(x.d)}: ${x.hits.map(h=>h.l).join(', ')||'normal'}" style="background:${x.hits.length>=2?'var(--bad)':x.hits.length===1?'#facc15':'rgba(255,255,255,.08)'};opacity:${x.hits.length?Math.min(1,.4+x.score/6):1}"></i>`).join('')}</div></div>
  ${flag.length?`<small class="mut">Recent multi-signal days: ${flag.map(f=>`${dayLbl(f.d)} (${f.hits.map(h=>h.l.toLowerCase()).join(', ')})`).join('; ')}</small>`:''}`,
  'A signal counts as off at 1.5 standard deviations from your 30-day baseline, which excludes yesterday so a two-day rise is not hidden. This is an early hint, not a diagnosis. Respiratory rate rising is the most specific of the four.')}
function trendCard(X){const W=56,H=30,R=X.R.filter(r=>r.d>addD(td,-W)),ks=[['hrv','HRV','ms',0,[10,200]],['rhr','Resting HR','bpm',1,[35,100]],['rec','Recovery','%',0,[1,99]],['sleepH','Sleep','h',1,[3,11]]],cl=(v,[a,b])=>Math.max(a,Math.min(b,v));
 const rows=ks.map(([k,l,u,f,lim])=>{const P=R.filter(r=>isN(r[k])).map(r=>[dIdx(r.d),r[k]]),c=pear(P);if(c.r==null)return'';const per=c.b*30,good=k==='rhr'?per<0:per>0,now=mean(R.slice(-7).map(r=>r[k]));return`<tr><td>${l}</td><td>${fx(now,f)} ${u}</td><td class="${c.p>=.05?'':good?'okc':'bad'}">${sg(per,f+1)} ${u}/month</td><td>${fx(cl(c.a+c.b*H,lim),f)} ${u}</td><td>${ev(c.n,c.p)}</td></tr>`}).join('');
 const P=R.filter(r=>isN(r.hrv)).map(r=>[dIdx(r.d),r.hrv]),g=P.length>10?linreg(P):null;let chart='';
 if(g){const res=sdv(P.map(p=>p[1]-g.at(p[0]))),mx=avg(P.map(p=>p[0])),sxx=P.reduce((s,p)=>s+(p[0]-mx)**2,0),band=x=>1.28*res*Math.sqrt(1/P.length+(x-mx)**2/sxx);
  chart=multiSvg([{pts:P.map(p=>({x:p[0],y:p[1]})),col:COL.hrv,thin:1},{pts:[...Array(13)].map((_,i)=>{const x=P[0][0]+i*(H-P[0][0])/12;return{x,y:g.at(x),lo:g.at(x)-band(x),hi:g.at(x)+band(x)}}),col:COL.hrv,dash:1,gap:false}],{h:160,xlab:[{x:P[0][0],t:dayLbl(addD(td,P[0][0]))},{x:0,t:'today'},{x:H,t:dayLbl(addD(td,H))}]})}
 return card('s5','Where your trends lead',`Straight-line trend of the last 8 weeks (${R.length} days with data), and where it would land in 30 days if it held.`,
  `${chart?`<div><small class="mut">HRV and its 30-day projection (band: 80% range of the trend line)</small>${chart}</div>`:''}<table class="wl-tb"><thead><tr><th></th><th>Last 7 days</th><th>Trend</th><th>In 30 days</th><th></th></tr></thead><tbody>${rows}</tbody></table>`,
  'Short windows exaggerate trends: a recovery from illness or a new routine looks like a steep line that will not continue. Read this as direction, not destination. Values are clipped to realistic ranges.')}
let tabPred=X=>`<div class="grid wl-grid">${tomorrowCard(X)}${needCard(X)}</div>`;

/* ================= ADVICE ================= */
function sleepPlan(X){const R30=X.R.slice(-30),need=mean(R30.map(r=>r.need)),debt=X.last.debt||0,over=mean(R30.map(r=>isN(r.inBed)?r.inBed:null)),wakes=R30.filter(r=>r.dow>=1&&r.dow<=5).map(r=>r.wake),wake=qnt(wakes.length?wakes:R30.map(r=>r.wake),.5);
 const ov=mean(R30.map(r=>{const x=S.whoop.find(w=>w.date===r.d);return x&&isN(x.inBed)&&isN(x.asleep)?x.inBed-x.asleep:null}))||30,pay=Math.min(60,debt/3),dur=(need||480)+pay,bed=isN(wake)?wake+24-(dur+ov)/60:null;
 const P=X.R.map(r=>[r.bed,r.rec]),B=binsOf(P,[0,24,25,26,27,28,48]).map((b,i)=>({...b,l:['before 00:00','00:00–01:00','01:00–02:00','02:00–03:00','03:00–04:00','after 04:00'][i]})).filter(b=>b.n>=5).sort((a,b)=>b.m-a.m);
 return{need,debt,pay,dur,ov,wake,bed,best:B[0]||null,nights:debt>0?Math.ceil(debt/Math.max(20,pay)):0}}
function planCard(X){const L=X.last,z=recZone(L.rec),I=illness(X),it=I[I.length-1],Ls=loadSeries(X),tsb=(Ls[Ls.length-1]||{}).tsb,T=strainTarget(X),SP=sleepPlan(X),hv=X.R.slice(-31,-1).map(r=>r.hrv),hz=isN(L.hrv)&&sdv(hv)?(L.hrv-mean(hv))/sdv(hv):0;
 const sick=it&&it.hits.length>=2,mode=sick?'rest':z==='bad'?'rest':z==='warn'||(isN(tsb)&&tsb<-3)?'easy':'push';
 const head={push:['Train today','Your body has room for a real session.','#4ade80'],easy:['Go moderate','Train, but stop short of a hard effort.','#facc15'],rest:['Recover today',sick?'Several illness signals are up: skip intensity, sleep early.':'Recovery is low: walk, stretch, sleep.','#f87171']}[mode];
 const tasks=(S.tasks||[]).filter(t=>!t.done&&(!t.due||t.due<=td)).sort((a,b)=>(b.prio||0)-(a.prio||0)),goals=(S.goals||[]).filter(g=>g.month===td.slice(0,7)&&(g.progress||0)<100);
 const acts=[];
 const easyPick=T.B.filter(b=>b.n>=3&&b.x1<=14&&b.m>=T.medR-5).pop();
 acts.push(mode==='push'?`Aim for strain ${T.pick?T.pick.l:'11–14'} today${T.pick?' (your data says you absorb it well from here)':''}.`:mode==='easy'?`Keep strain ${easyPick?easyPick.l:'8–11'}; zone 2 cardio or technique work fits.`:'Keep strain under 8: an easy walk counts; skip lifting heavy and intervals.');
 if(isN(SP.bed))acts.push(`Be asleep by about ${hm(SP.bed%24)} to wake at ${hm(SP.wake)} with ${hmm(SP.dur)} of sleep${SP.pay>5?` (need ${hmm(SP.need)} plus ${hmm(SP.pay)} of debt payback)`:''}.`);
 if(hz<-1||(X.WK[addD(td,-1)]||{}).stress>=90)acts.push('Physiological stress is up: take 5 minutes of slow breathing (about 6 breaths a minute) before bed and keep screens out of the bed.');
 const scr=effects(X,'rec',0,X.H.filter(k=>/screen device in bed/i.test(k)))[0];if(scr&&scr.d<-5)acts.push(`No screen in bed tonight: on your data it went with ${sg(scr.d)} recovery (${scr.ny+scr.nn} days).`);
 acts.push(mode==='rest'?'Do your one most important task in your best focus window and let the rest wait.':'Put the hardest thinking work in your late morning, when you are fully awake (see Chronotype).');
 return card('s7','Today’s plan','What to do today from recovery, illness signals, accumulated fatigue, tonight’s sleep target and your open tasks.',
  `<div class="row" style="gap:14px"><i style="width:12px;height:44px;border-radius:6px;background:${head[2]}"></i><div class="sp"><div style="font-size:20px">${head[0]}</div><small class="mut">${head[1]} Recovery ${L.rec??'—'}%${isN(tsb)?`, form ${sg(tsb,1)}`:''}${it?`, ${it.hits.length} illness signal${it.hits.length===1?'':'s'}`:''}.</small></div></div>
  <ul class="wl-ol">${acts.map(a=>`<li>${esc(a)}</li>`).join('')}</ul>
  ${tasks.length||goals.length?`<div class="wl-2s" style="grid-template-columns:1fr 1fr;align-items:start"><div><small class="mut">Due today in Astra</small><ul class="list tight one">${tasks.slice(0,mode==='rest'?1:4).map(t=>`<li class="li"><span class="sp">${esc(t.title)}</span>${t.due&&t.due<td?'<small class="bad">overdue</small>':''}</li>`).join('')||'<li class="li mut">Nothing due</li>'}</ul></div><div><small class="mut">This month's goals</small><ul class="list tight one">${goals.slice(0,4).map(g=>`<li class="li"><span class="sp">${esc(g.title)}</span><small class="mut">${g.progress||0}%</small></li>`).join('')||'<li class="li mut">No open goals</li>'}</ul></div></div>`:''}`,
  'Rules applied to your own numbers, not a trained coach. It recalculates every time new WHOOP data arrives.')}
function sleepPlanCard(X){const P=sleepPlan(X),nights=[...Array(Math.min(5,Math.max(1,P.nights)))].map((_,i)=>({d:addD(td,i),pay:Math.min(P.pay,Math.max(0,P.debt-i*P.pay))}));
 return card('s5','Sleep plan','When to sleep and wake, how long, and how to pay back sleep debt, from your WHOOP need and your best nights.',
  `<div class="kpis"><div class="stat glass"><span>Asleep by</span><b>${isN(P.bed)?hm(P.bed%24):'—'}</b></div><div class="stat glass"><span>Wake at</span><b>${hh(P.wake)}</b></div><div class="stat glass"><span>Sleep</span><b>${hmm(P.dur)}</b></div></div>
  <ul class="list tight one"><li class="li"><span class="sp">Your average need (WHOOP)</span><b>${hmm(P.need)}</b></li><li class="li"><span class="sp">Current sleep debt</span><b>${hmm(P.debt)}</b></li><li class="li"><span class="sp">Awake time in bed, typical</span><b>${hmm(P.ov)}</b></li>${P.best?`<li class="li"><span class="sp">Bedtime with your best recovery</span><b>${P.best.l}</b><small class="mut">avg ${fx(P.best.m)}%, ${P.best.n} nights</small></li>`:''}</ul>
  ${P.debt>15?`<div><small class="mut">Debt payback: ${hmm(P.pay)} extra a night, about ${P.nights} night${P.nights===1?'':'s'}</small><div class="wl-pay">${nights.map(n=>`<span><b>${DOW[parseYmd(n.d).getDay()]}</b>+${Math.round(n.pay)} min</span>`).join('')}</div></div>`:''}`,
  'Wake time is your median on weekday mornings. Paying back a third of the debt per night (at most an hour) avoids shifting your clock; sleeping in by hours on one day causes social jet lag.')}
function caseCard(X){const m=recModel(X),days=X.R.filter(r=>isN(r.rec));if(!days.length)return'';let d=WL.cs&&X.byR[WL.cs]!=null&&isN(X.R[X.byR[WL.cs]].rec)?WL.cs:days[days.length-1].d;const r=X.R[X.byR[d]],i=days.findIndex(x=>x.d===d);
 const pr=Math.round(days.filter(x=>x.rec<r.rec).length/days.length*100),kind=pr<=20?'unusually low':pr>=80?'unusually high':'ordinary';
 const I=illness(X)[X.byR[d]],E=effects(X,'rec',0).filter(e=>!FEELQ.test(e.k)),clues=[];
 let model=null;if(m){const row=m.rows.find(x=>x.d===d);if(row){const c=MF.map((f,j)=>({l:f[1],v:row.x[j],u:f[2],c:m.M.coef[j]*(row.x[j]-m.M.mu[j]),k:f[0],j}));model={row,c,p:m.M.f(row.x)}}}
 if(model)for(const c of model.c)if(Math.abs(c.c)>=2)clues.push({t:`${c.l}: ${c.k==='bed'?hm(c.v%24):fx(c.v,c.k==='sleepH'?1:0)+(c.u?' '+c.u:'')}`,e:c.c,src:'model'});
 if(r.J)for(const e of E){if(r.J[e.k]!==true)continue;if(Math.abs(e.b.m)>=2)clues.push({t:`Journal: ${e.l.toLowerCase()}`,e:e.b.m,src:'journal',n:e.ny+e.nn})}
 if(I&&I.hits.length)clues.push({t:`Body: ${I.hits.map(h=>`${h.l.toLowerCase()} ${sg(h.v-h.m,1)}`).join(', ')}`,e:-4*I.hits.length,src:'body'});
 clues.sort((a,b)=>a.e-b.e);const neg=clues.filter(c=>c.e<0),pos=clues.filter(c=>c.e>0);
 const cause=r.rec<mean(days.map(x=>x.rec))?neg[0]:pos[pos.length-1];
 const cf=[];if(model){const q=k=>qnt(X.R.map(x=>x[k]),k==='bed'?.25:.75);const tgt={sleepH:Math.max(model.row.x[0],q('sleepH')),bed:Math.min(model.row.x[1],q('bed')),pstrain:Math.min(model.row.x[2],qnt(X.R.map(x=>x.strain),.5)),stress:0};
  MF.forEach((f,j)=>{if(!(f[0]in tgt))return;const g=m.M.coef[j]*(tgt[f[0]]-model.row.x[j]);if(g>=1.5)cf.push({t:f[0]==='sleepH'?`Sleep ${fx(tgt.sleepH,1)} h instead of ${fx(model.row.x[0],1)} h`:f[0]==='bed'?`Fall asleep at ${hm(tgt.bed%24)} instead of ${hm(model.row.x[1]%24)}`:f[0]==='pstrain'?`Keep the day before at strain ${fx(tgt.pstrain,1)} instead of ${fx(model.row.x[2],1)}`:'Skip the high-stress work block the day before',g})})}
 if(r.J)for(const e of E){if(r.J[e.k]===true&&e.b.m<=-3)cf.push({t:`Not “${e.l.toLowerCase()}”`,g:-e.b.m,n:e.ny+e.nn})}cf.sort((a,b)=>b.g-a.g);
 const unusual=m?m.resid.slice().sort((a,b)=>Math.abs(b.e)-Math.abs(a.e)).slice(0,6):[];
 return card('s12" id="wl-case','Case file',`Pick any morning. Astra reconstructs what shaped it: model factors, journal answers and body signals, then names the most likely cause and what would have changed the result.`,
  `<div class="row"><button class="btn sm ic" data-act="wlcs" data-d="${i>0?days[i-1].d:d}" ${i>0?'':'disabled'} aria-label="Previous day">${ic('left')}</button><b style="font-weight:500;min-width:110px;text-align:center">${dayLbl(d)}</b><button class="btn sm ic" data-act="wlcs" data-d="${i<days.length-1?days[i+1].d:d}" ${i<days.length-1?'':'disabled'} aria-label="Next day">${ic('right')}</button><span class="sp"></span>${unusual.length?`<small class="mut">Least explained days:</small>${unusual.map(u=>`<button class="pill" data-act="wlcs" data-d="${u.d}">${dayLbl(u.d)} <span class="${u.e<0?'bad':'okc'}">${u.y}%</span></button>`).join('')}`:''}</div>
  <div class="wl-case"><div><div class="recov ${recZone(r.rec)}">${ringSvg(r.rec/100,104,'',`${r.rec}<small style="font-size:12px">%</small>`)}</div><p style="margin:6px 0 0;text-align:center" class="mut">${kind}<br>${pr}th percentile</p></div>
  <div><h3>Evidence</h3><ul class="list tight one">${clues.map(c=>`<li class="li"><span class="sp">${esc(c.t)}</span><small class="dim">${c.src}</small><b class="${c.e>=0?'okc':'bad'}" style="font-weight:500;width:46px;text-align:right">${sg(c.e)}</b></li>`).join('')||(model?'<li class="li mut">No tracked input was far from your usual.</li>':'<li class="li mut">This day lacks the inputs the model needs (sleep, bedtime, or the day before).</li>')}</ul>
  ${model?`<small class="dim" style="display:block;margin-top:6px">Model expected ${fx(model.p)}%; actual ${r.rec}%. ${Math.abs(r.rec-model.p)>15?`${fx(Math.abs(r.rec-model.p))} points are unexplained by what Astra tracks.`:'The model explains most of this day.'}</small>`:''}</div>
  <div><h3>Verdict</h3><p style="margin:4px 0 12px">${cause?`Most likely ${r.rec<mean(days.map(x=>x.rec))?'drag':'boost'}: <b>${esc(cause.t)}</b> (${sg(cause.e)} points).`:kind!=='ordinary'?`Nothing Astra tracks explains this ${kind.split(' ')[1]} score. The cause is probably outside the data: illness starting, alcohol, stress, travel, or a WHOOP measurement glitch.`:'No single factor stands out: an ordinary day.'}</p><h3>What would have helped</h3><ul class="list tight one">${cf.slice(0,4).map(c=>`<li class="li"><span class="sp">${esc(c.t)}</span><b class="okc" style="font-weight:500">+${fx(c.g)}</b></li>`).join('')||'<li class="li mut">Nothing obvious: this day was already near your best inputs.</li>'}</ul></div></div>`,
  'Points are estimates: model factors use the recovery model (Math tab), journal points use skeptical Bayesian habit effects, body signals use a rough −4 points per off signal. Counterfactuals assume one change at a time.')}
function topCard(X){const m=recModel(X),E=effects(X,'rec',0,X.H.filter(k=>!FEELQ.test(k))),C=[];
 for(const e of E){if(Math.min(e.ny,e.nn)<5||Math.abs(e.b.m)<2||(e.b.pp<.75&&e.b.pp>.25))continue;const harmYes=e.b.m<0,share=harmYes?e.ny/(e.ny+e.nn):e.nn/(e.ny+e.nn);if(share<.1)continue;const ef=effortOf(e.k);C.push({t:harmYes?`Cut “${e.l.toLowerCase()}”`:`Do “${e.l.toLowerCase()}” more often`,g:Math.abs(e.b.m)*share,each:Math.abs(e.b.m),share,ef,pp:harmYes?1-e.b.pp:e.b.pp,n:e.ny+e.nn,p:e.p})}
 if(m){const R=m.rows,col=j=>R.map(r=>r.x[j]),q75=qnt(col(0),.75),q25=qnt(col(1),.25),b=m.M.coef;
  if(b[0]>0){const g=avg(col(0).map(v=>Math.max(0,q75-v)))*b[0];C.push({t:`Sleep at least ${fx(q75,1)} h every night`,g,each:b[0],share:col(0).filter(v=>v<q75).length/R.length,ef:2,n:m.n,p:null})}
  if(b[1]<0){const g=avg(col(1).map(v=>Math.max(0,v-q25)))*-b[1];C.push({t:`Be asleep by ${hm(q25%24)}`,g,each:-b[1],share:col(1).filter(v=>v>q25).length/R.length,ef:2,n:m.n,p:null})}
  if(b[4]<0){const g=avg(col(4))*-b[4];if(g>.5)C.push({t:'Shorten high-stress work blocks',g,each:-b[4]*60,share:col(4).filter(v=>v>0).length/R.length,ef:3,n:m.n,p:null})}}
 C.sort((a,b)=>b.g/b.ef-a.g/a.ef);const top=C.slice(0,3);
 return card('s7','Your top 3 changes','Ranked by expected recovery gain per unit of effort. Gain = effect when you change it × how often you are currently on the wrong side.',
  top.length?`<ol class="wl-top">${top.map(c=>`<li><div class="sp"><div style="font-size:16px">${esc(c.t)}</div><small class="mut">≈ ${sg(c.g,1)} points a day on average (${sg(c.each,1)} on each day you change it, ${Math.round(c.share*100)}% of days now) · effort ${['','low','medium','high'][c.ef]}</small></div>${ev(c.n,c.p,6)}</li>`).join('')}</ol>${C.length>3?`<small class="mut">Next: ${C.slice(3,6).map(c=>esc(c.t)).join('; ')}.</small>`:''}`:empty('No change has a clear enough effect yet.'),
  'Habit effects are skeptical Bayesian estimates (they shrink towards zero when data is thin) and only habits with at least 5 days on each side and 75% probability of pointing one way are ranked. Sleep and bedtime effects come from the recovery model, which holds the other factors fixed. Effort is a rough tag, not measured.')}
function blindCard(X){const F=[['Felt recovered?',1],['Felt energized throughout the day?',1],['Felt motivated?',1],['Experienced fatigue?',-1]],rows=[],contra=[];
 for(const[q,dir]of F){const y=[],n=[];for(const r of X.R){if(!r.J||!(q in r.J)||!isN(r.rec))continue;(r.J[q]?y:n).push(r.rec);const feltGood=r.J[q]===(dir>0);if(feltGood&&r.rec<34)contra.push({d:r.d,t:`${jLabel(q)}: ${r.J[q]?'yes':'no'}, recovery ${r.rec}%`});if(!feltGood&&r.rec>=67)contra.push({d:r.d,t:`${jLabel(q)}: ${r.J[q]?'yes':'no'}, recovery ${r.rec}%`})}
  if(y.length+n.length>=5)rows.push({q,dir,y,n,w:y.length>=2&&n.length>=2?welch(y,n):null})}
 const E=effects(X,'rec',0,X.H.filter(k=>!FEELQ.test(k))).filter(e=>Math.abs(e.b.m)>=4&&(e.b.pp>=.8||e.b.pp<=.2)&&(e.b.m<0?e.ny:e.nn)/(e.ny+e.nn)>=.3);
 return card('s5','Blind spots','Where how you feel disagrees with what your body measured, and habits whose effect you may be underrating.',
  `${rows.length?`<table class="wl-tb"><thead><tr><th></th><th>Yes</th><th>No</th><th></th></tr></thead><tbody>${rows.map(o=>`<tr><td>${esc(jLabel(o.q))}</td><td>${fx(mean(o.y))}% <small class="dim">${o.y.length}×</small></td><td>${fx(mean(o.n))}% <small class="dim">${o.n.length}×</small></td><td>${o.w?ev(o.w.ny+o.w.nn,o.w.p,6):''}</td></tr>`).join('')}</tbody></table>`:''}
  <h3>Mismatched days</h3><ul class="list tight one">${contra.slice(-5).reverse().map(c=>`<li class="li" data-act="wlcs" data-d="${c.d}" style="cursor:pointer"><span class="mut" style="width:58px">${dayLbl(c.d)}</span><span class="sp">${esc(c.t)}</span></li>`).join('')||'<li class="li mut">None: your feelings match your recovery.</li>'}</ul>
  ${E.length?`<h3>Possibly underrated</h3><ul class="list tight one">${E.slice(0,4).map(e=>`<li class="li"><span class="sp">${esc(e.l)}</span><b class="${e.b.m>=0?'okc':'bad'}" style="font-weight:500">${sg(e.b.m)}</b><small class="mut">${Math.round((e.b.m<0?e.ny:e.nn)/(e.ny+e.nn)*100)}% of days on the costly side</small></li>`).join('')}</ul>`:''}`,
  'Recovery here is the % shown for the same morning you answered. A mismatch can mean WHOOP missed something, or that mood and fatigue track things HRV does not.')}
function chronoCard(X){const R=X.R.slice(-60).filter(r=>isN(r.mid)&&isN(r.sleepH)),fr=R.filter(r=>r.dow===0||r.dow===6),wk=R.filter(r=>r.dow>=1&&r.dow<=5);if(fr.length<3||wk.length<5)return'';
 const msf=mean(fr.map(r=>r.mid)),sdF=mean(fr.map(r=>r.sleepH)),sdW=mean(R.map(r=>r.sleepH)),msfsc=sdF>sdW?msf-(sdF-sdW)/2:msf,t=msfsc<3?['Early type','morning']:msfsc<5?['Intermediate type','late morning']:msfsc<6.5?['Late type','late morning to afternoon']:['Very late type','afternoon and evening'];
 const wake=mean(R.map(r=>r.wake)),sun=X.H.find(k=>/sunlight upon waking/i.test(k))||Object.keys((X.R.find(r=>r.J&&Object.keys(r.J).some(k=>/sunlight/i.test(k)))||{J:{}}).J).find(k=>/sunlight/i.test(k)),sunYes=sun?X.R.filter(r=>r.J&&r.J[sun]===true).length:0,sunN=sun?X.R.filter(r=>r.J&&sun in r.J).length:0;
 return card('s5','Chronotype','Your body clock type, from mid-sleep on free days (the Munich ChronoType method, MSFsc).',
  `<div class="row" style="gap:16px"><div class="sp"><div style="font-size:20px">${t[0]}</div><small class="mut">Mid-sleep on weekends ${hh(msf)}, corrected ${hh(msfsc)}. Adults typically fall around 04:00–05:00.</small></div></div>
  <ul class="list tight one"><li class="li"><span class="sp">Sharpest thinking, typically</span><b>${hh(wake+3)}–${hh(wake+7)}</b></li><li class="li"><span class="sp">Hard training fits best</span><b>${hh(wake+6)}–${hh(wake+10)}</b></li>${sunN?`<li class="li"><span class="sp">Daylight soon after waking</span><b class="${sunYes/sunN<.3?'bad':'okc'}">${sunYes} of ${sunN} days</b></li>`:''}</ul>`,
  `Windows are general patterns for your type counted from your usual wake (${hh(wake)}), not measured from your performance. Morning daylight is the strongest lever to move a late clock earlier.`)}
function mealCard(X){const R=X.R.filter(r=>isN(r.gap)),B=[[0,2,'under 2 h'],[2,3,'2–3 h'],[3,4,'3–4 h'],[4,24,'4 h+']].map(([a,b,l])=>{const v=R.filter(r=>r.gap>=a&&r.gap<b);return{l,n:v.length,rec:mean(v.map(r=>r.rec)),eff:mean(v.map(r=>r.eff)),deep:mean(v.map(r=>r.deep)),hrv:mean(v.map(r=>r.hrv))}}).filter(b=>b.n);
 const c=pear(R.map(r=>[r.gap,r.rec])),k=pear(X.R.map(r=>[r.kin,r.rec])),last=[],first=[];for(const o of Object.values(X.ML)){if(o.tm.length){last.push(Math.max(...o.tm.map(h=>h<6?h+24:h)));first.push(Math.min(...o.tm.filter(h=>h>=6)))}}
 if(!R.length)return'';
 return card('s7','Meal timing','How the gap between your last meal and falling asleep relates to that night’s sleep and the next morning.',
  `<table class="wl-tb"><thead><tr><th>Last meal before sleep</th><th>Nights</th><th>Recovery</th><th>HRV</th><th>Deep sleep</th><th>Efficiency</th></tr></thead><tbody>${B.map(b=>`<tr><td>${b.l}</td><td>${b.n}</td><td>${fx(b.rec)}%</td><td>${fx(b.hrv)} ms</td><td>${fx(b.deep)} min</td><td>${fx(b.eff)}%</td></tr>`).join('')}</tbody></table>
  <div class="row mut" style="font-size:13px;gap:18px"><span>Typical first meal ${hh(qnt(first,.5))}, last meal ${hh(qnt(last,.5)%24)}</span>${c.r!=null?`<span>Each extra hour of gap: <b class="${c.b>=0?'okc':'bad'}">${sg(c.b,1)} recovery</b> ${ev(c.n,c.p)}</span>`:''}${k.r!=null?`<span>Each 500 kcal more eaten: <b>${sg(k.b*500,1)} recovery</b> ${ev(k.n,k.p)}</span>`:''}</div>`,
  `${Object.keys(X.ML).length} days of meal logs, so this is early evidence. Common guidance is to finish eating 2–3 h before sleep; your own rows above show whether that holds for you.`)}
function weekCard(X){const a=X.R.slice(-7),b=X.R.slice(-14,-7);if(a.length<5||b.length<5)return'';const ks=[['rec','Recovery','%',0],['hrv','HRV','ms',0],['rhr','Resting HR','bpm',1],['sleepH','Sleep','h',1],['strain','Strain','',1]];
 const rows=ks.map(([k,l,u,f])=>{const x=mean(a.map(r=>r[k])),y=mean(b.map(r=>r[k])),d=isN(x)&&isN(y)?x-y:null,good=k==='rhr'?d<0:k==='strain'?null:d>0;return`<tr><td>${l}</td><td>${fx(y,f)}</td><td>${fx(x,f)}</td><td class="${good==null||Math.abs(d)<(f?.2:1)?'':good?'okc':'bad'}">${sg(d,f)} ${u}</td></tr>`}).join('');
 const bsd=sdv(a.map(r=>r.bed))*60,need=mean(a.map(r=>r.need))/60,sl=mean(a.map(r=>r.sleepH)),rec=[];
 if(isN(sl)&&isN(need)&&sl<need-.3)rec.push(`You slept ${fx(sl,1)} h a night against a need of ${fx(need,1)} h. Next week: move bedtime ${Math.round((need-sl)*60)} min earlier.`);
 if(isN(bsd)&&bsd>60)rec.push(`Your bedtime swung by ± ${Math.round(bsd)} min. Pick one fixed time and hold it within 30 min.`);
 const st=mean(a.map(r=>r.strain)),rc=mean(a.map(r=>r.rec));if(isN(st)&&isN(rc)){if(rc>=60&&st<9)rec.push('Recovery was good while strain stayed low: room for one or two harder sessions.');if(rc<45&&st>=12)rec.push('Strain stayed high while recovery sagged: plan two easy days early in the week.')}
 const scr=X.R.slice(-7).filter(r=>r.J&&r.J[X.H.find(k=>/screen device in bed/i.test(k))]).length;if(scr>=3)rec.push(`Screens in bed on ${scr} of 7 nights; it is one of your costliest habits in the data.`);
 if(!rec.length)rec.push('A steady week. Keep the same sleep window and repeat it.');
 return card('s5','Weekly review','The last 7 days against the 7 before, and what to change next week.',`<table class="wl-tb"><thead><tr><th></th><th>Week before</th><th>This week</th><th>Change</th></tr></thead><tbody>${rows}</tbody></table><ul class="wl-ol">${rec.slice(0,3).map(r=>`<li>${esc(r)}</li>`).join('')}</ul>`)}
let tabAdv=X=>`<div class="grid wl-grid">${topCard(X)}${chronoCard(X)}${weekCard(X)}</div>`;

/* ================= MATH ================= */
function fpVals(X,R){const med=k=>qnt(R.map(r=>r[k]),.5),A=k=>R.map(r=>r[k]).filter(isN),sl=mean(A('sleepH')),hv=A('hrv'),m=recModel(X),sb=strainBins(X).P;
 const tol=sb.length>8?pear(sb).b:null,asl=mean(R.map(r=>isN(r.sleepH)?r.sleepH*60:null));
 return[
  ['HRV','Typical overnight HRV',med('hrv'),'ms',[20,120],0],
  ['Resting HR','Typical resting heart rate (lower sits further out)',med('rhr'),'bpm',[80,40],0],
  ['Recovery','Average morning recovery',mean(A('rec')),'%',[20,90],0],
  ['Sleep','Average hours asleep',sl,'h',[5,9.5],1],
  ['Deep','Deep sleep share of sleep',asl?mean(A('deep'))/asl*100:null,'%',[10,25],0],
  ['REM','REM share of sleep',asl?mean(A('rem'))/asl*100:null,'%',[12,30],0],
  ['Efficiency','Time asleep out of time in bed',mean(A('eff')),'%',[70,98],0],
  ['Regularity','How fixed your bedtime is (spread, lower sits further out)',sdv(A('bed'))*60,'min',[150,15],0],
  ['HRV stability','Day-to-day HRV variation (lower sits further out)',hv.length>5?sdv(hv)/mean(hv)*100:null,'%',[35,5],0],
  ['Sleep payoff','Recovery points per extra hour of sleep (model)',m?m.M.coef[0]:null,'pts',[0,15],1],
  ['Strain tolerance','Change in next recovery per strain point (higher = absorbs load)',tol,'pts',[-3,1],1],
  ['Body clock','Mid-sleep time (further out = later)',mean(A('mid')),'',[2,8],1]]}
function fingerprintCard(X){const now=fpVals(X,X.R.slice(-30)),then=fpVals(X,X.R.filter(r=>r.d<=addD(td,-30)).slice(-30)),N=now.length,W=420,c=W/2,R0=26,R1=150;
 const nv=(v,[a,b])=>isN(v)?Math.max(.04,Math.min(1,(v-a)/(b-a))):null,pt=(i,f)=>{const a=i/N*2*Math.PI-Math.PI/2,r=R0+(R1-R0)*f;return[c+r*Math.cos(a),c+r*Math.sin(a)]};
 const poly=vals=>vals.map((v,i)=>pt(i,nv(v[2],v[4])??.04).map(x=>x.toFixed(1)).join(',')).join(' ');let g='';
 for(const f of[.25,.5,.75,1])g+=`<polygon points="${[...Array(N)].map((_,i)=>pt(i,f).map(x=>x.toFixed(1)).join(',')).join(' ')}" fill="none" class="gl"/>`;
 now.forEach((v,i)=>{const[x,y]=pt(i,1),[lx,ly]=pt(i,1.13);g+=`<line x1="${c}" y1="${c}" x2="${x}" y2="${y}" class="gl"/><text x="${lx}" y="${ly+4}" text-anchor="${Math.abs(lx-c)<10?'middle':lx>c?'start':'end'}" style="fill:var(--mut);font-size:11px">${v[0]}</text>`});
 const hasThen=then.filter(v=>isN(v[2])).length>6&&X.R.filter(r=>r.d<=addD(td,-30)).length>=14;
 if(hasThen)g+=`<polygon points="${poly(then)}" fill="none" stroke="var(--mut)" stroke-dasharray="4 4" stroke-width="1.2"/>`;
 g+=`<polygon points="${poly(now)}" fill="color-mix(in srgb,var(--acc) 22%,transparent)" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round"/>`;
 now.forEach((v,i)=>{const f=nv(v[2],v[4]);if(f==null)return;const[x,y]=pt(i,f);g+=`<circle cx="${x}" cy="${y}" r="3.5" fill="var(--acc)"><title>${v[0]}: ${v[0]==='Body clock'?hh(v[2]):fx(v[2],v[5])} ${v[3]}</title></circle>`});
 const fmt=v=>v[0]==='Body clock'?hh(v[2]):`${fx(v[2],v[5])} ${v[3]}`;
 return card('s12 wl-fp','Biological fingerprint','A mathematical portrait of your body over the last 30 days: twelve traits on one shape. Further out is generally better (or later, for body clock). The dashed outline is the 30 days before, so you can see the shape change.',
  `<div class="wl-fpw"><svg viewBox="-30 -10 ${W+60} ${W+20}" class="wl-fps" role="img" aria-label="Radar chart of twelve personal traits">${g}</svg><ul class="wl-fpl">${now.map((v,i)=>`<li><b>${v[0]}</b><span>${fmt(v)}</span>${hasThen&&isN(then[i][2])&&isN(v[2])&&!/payoff|tolerance/i.test(v[0])?`<small class="dim">was ${fmt(then[i])}</small>`:'<small></small>'}<small class="mut">${v[1]}</small></li>`).join('')}</ul></div>`,
  'Scales are fixed reference ranges (for example HRV 20–120 ms), so the shape is comparable over time. Sleep payoff and strain tolerance come from models and carry their uncertainty; see the cards below.')}
/* what-if playground */
function plState(X){if(!WL.pl){const x=tomorrowX(X);WL.pl={sleepH:Math.round(x[0]*4)/4,bed:Math.round(x[1]*4)/4,pstrain:Math.round(x[2]),stress:0,H:{}}}return WL.pl}
function plCalc(X){const m=recModel(X);if(!m)return null;const P=plState(X),x=tomorrowX(X,{sleepH:P.sleepH,bed:P.bed,pstrain:P.pstrain,stress:P.stress}),base=m.M.f(x),E=Object.fromEntries(effects(X,'rec',0).map(e=>[e.k,e]));let d=0,v=m.rmse**2;const used=[];
 for(const[k,on]of Object.entries(P.H)){const e=E[k];if(!e||on==null)continue;const f=e.ny/(e.ny+e.nn),c=on?e.b.m*(1-f):-e.b.m*f;d+=c;v+=e.b.s**2;used.push({k,l:e.l,on,c})}
 const p=clampR(base+d),s=Math.sqrt(v),typ=mean(X.R.slice(-30).map(r=>r.rec)),pG=1-Phi((67-p)/s);return{m,p,lo:clampR(p-1.28*s),hi:clampR(p+1.28*s),s,used,typ,pG,base}}
function plOut(X){const o=plCalc(X);if(!o)return empty('Needs the recovery model (about 25 days of data).');
 return`<div class="row" style="gap:18px;flex-wrap:nowrap"><div class="recov ${recZone(o.p)}">${ringSvg(o.p/100,120,'',`${Math.round(o.p)}<small style="font-size:12px">%</small>`)}</div><div class="sp"><div style="font-size:15px">Tomorrow: <b>${Math.round(o.p)}%</b>, likely ${Math.round(o.lo)}–${Math.round(o.hi)}%</div><small class="mut">Your last 30 days averaged ${fx(o.typ)}%. Difference: <b class="${o.p>=o.typ?'okc':'bad'}">${sg(o.p-o.typ)} points</b>.</small></div></div>
 <ul class="list tight one"><li class="li"><span class="sp">If every day looked like this for 30 days</span><b>${Math.round(o.p)}% average</b></li><li class="li"><span class="sp">Share of green mornings (67%+)</span><b>${Math.round(o.pG*100)}%</b><small class="mut">now ${Math.round(X.R.slice(-30).filter(r=>r.rec>=67).length/Math.max(1,X.R.slice(-30).filter(r=>isN(r.rec)).length)*100)}%</small></li>${o.used.map(u=>`<li class="li"><span class="sp">${u.on?'Doing':'Skipping'}: ${esc(u.l.toLowerCase())}</span><b class="${u.c>=0?'okc':'bad'}">${sg(u.c,1)}</b></li>`).join('')}</ul>`}
function playCard(X){const m=recModel(X),P=plState(X),E=effects(X,'rec',0).filter(e=>!FEELQ.test(e.k)).sort((a,b)=>a.l.localeCompare(b.l));
 const sl=(k,l,min,max,step,fmt)=>`<label class="wl-sl"><span>${l}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${P[k]}" data-pl="${k}"><b data-plv="${k}">${fmt(P[k])}</b></label>`;
 return card('s12','What-if playground','Change tonight’s sleep, yesterday’s load and any habits, and see the predicted recovery tomorrow and over a month. Click a habit once to add it, twice to exclude it, a third time to remove it from the scenario.',
  m?`<div class="wl-pg"><div><div class="wl-sls">${sl('sleepH','Sleep tonight',4,10.5,.25,v=>fx(v,2)+' h')}${sl('bed','Fall asleep at',21,30,.25,v=>hm(v%24))}${sl('pstrain','Today’s strain',0,21,.5,v=>fx(v,1))}${sl('stress','High-stress work today',0,300,15,v=>v+' min')}</div>
  <div class="wl-chips">${E.map(e=>{const st=P.H[e.k];return`<button type="button" class="pill wl-chip ${st===true?'yes':st===false?'no':''}" data-act="wlph" data-k="${esc(e.k)}" title="Estimated effect ${sg(e.b.m,1)} points (90% range ${sg(e.b.lo,1)} to ${sg(e.b.hi,1)}), ${e.ny+e.nn} days">${st===true?'+ ':st===false?'− ':''}${esc(e.l)}</button>`}).join('')}<button type="button" class="pill" data-act="wlpr">Reset</button></div></div>
  <div id="wl-plout">${plOut(X)}</div></div>`:empty('Needs about 25 days of WHOOP data.'),
  'Sleep, bedtime, strain and stress go through the recovery model; habits add their skeptical Bayesian effect, scaled by how often you already do them (the model already averages over your usual habits). Effects are assumed to add up, which real bodies do not always do. The range widens with every uncertain habit you add.')}
function evidenceCard(X){const E=effects(X,'rec',0).filter(e=>!FEELQ.test(e.k)),jd=[...new Set(X.R.filter(r=>r.J).map(r=>r.d))].sort(),tau=.35*(X.sdAll.rec||10);
 const hist=k=>{const pts=[];jd.forEach((cut,ci)=>{if(ci<6&&ci!==jd.length-1)return;const y=[],n=[];for(const r of X.R){if(r.d>cut||!r.J||!(k in r.J)||!isN(r.rec))continue;(r.J[k]?y:n).push(r.rec)}if(y.length<2||n.length<2)return;const w=welch(y,n);if(!w)return;pts.push(post(w.d,Math.max(w.se,(X.sdAll.rec||10)*Math.sqrt(1/y.length+1/n.length)),tau).m)});return pts};
 const spark=p=>{if(p.length<2)return'';const W=90,H=24,mx=Math.max(8,...p.map(Math.abs)),Y=v=>H/2-v/mx*(H/2-2);return`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><line x1="0" x2="${W}" y1="${H/2}" y2="${H/2}" class="gl"/><path d="${p.map((v,i)=>(i?'L':'M')+(i/(p.length-1)*W).toFixed(1)+' '+Y(v).toFixed(1)).join('')}" fill="none" stroke="var(--acc)" stroke-width="1.6"/></svg>`};
 const rows=E.sort((a,b)=>Math.abs(b.b.m)-Math.abs(a.b.m)).map(e=>`<tr><td>${esc(e.l)}</td><td>${e.ny} / ${e.nn}</td><td class="${e.d>=0?'okc':'bad'}">${sg(e.d,1)}</td><td>${e.p<.001?'<0.001':e.p.toFixed(3)}</td><td>${e.q.toFixed(2)}</td><td><b class="${e.b.m>=0?'okc':'bad'}" style="font-weight:500">${sg(e.b.m,1)}</b> <small class="dim">${sg(e.b.lo,0)} to ${sg(e.b.hi,0)}</small></td><td>${Math.min(99,Math.max(1,Math.round(e.b.pp*100)))}%</td><td>${spark(hist(e.k))}</td></tr>`).join('');
 return card('s12','Habit evidence, classic and Bayesian','Every testable habit with both views. Classic: raw difference, p-value and q-value (corrected for testing many habits). Bayesian: a skeptical estimate that starts at zero and moves only as evidence piles up; it updates with every new journal day.',
  `<div style="overflow-x:auto"><table class="wl-tb wl-ev2"><thead><tr><th>Habit</th><th>Yes / no days</th><th>Raw diff</th><th>p</th><th>q</th><th>Bayesian effect, 90% range</th><th>Chance it helps</th><th>Estimate over time</th></tr></thead><tbody>${rows}</tbody></table></div>`,
  `Prior: effect ~ Normal(0, ${fx(tau,1)} points), half of a typical day-to-day swing would be a large habit effect. Likelihood: the Welch difference, with its standard error floored at what your overall day-to-day spread implies, so a habit seen on 4 unusually similar days cannot look certain. A q-value under 0.1 means a less than 10% chance the finding is a false discovery among all habits tested. The sparkline is the Bayesian estimate recomputed with data up to each journal day; a line that settles away from zero is a habit becoming credible.`)}
function modelCard(X){const m=recModel(X);if(!m)return'';const B=[],rnd=rng(11);for(let b=0;b<200;b++){const S2=m.rows.map(()=>m.rows[Math.floor(rnd()*m.rows.length)]),r=ridge(S2.map(t=>t.x),S2.map(t=>t.y),2);if(r)B.push(r.coef)}
 const mx=Math.max(...m.M.beta.map(Math.abs))||1,res=m.resid.slice(-60);
 return card('s7','Your recovery model','The personal model behind the forecasts, the case file and the playground: next-morning recovery from five inputs.',
  `<table class="wl-tb"><thead><tr><th>Input</th><th>Effect per step</th><th>90% range (bootstrap)</th><th>Relative weight</th></tr></thead><tbody>${MF.map((f,j)=>{const c=B.map(b=>b[j]*f[3]),e=m.M.coef[j]*f[3];return`<tr><td>${f[1]} <small class="dim">per ${f[4]}</small></td><td class="${e>=0?'okc':'bad'}">${sg(e,1)}</td><td>${sg(qnt(c,.05),1)} to ${sg(qnt(c,.95),1)}</td><td><div class="bar" style="min-width:90px"><i style="width:${Math.abs(m.M.beta[j])/mx*100}%;${m.M.beta[j]<0?'background:var(--bad);box-shadow:none':''}"></i></div></td></tr>`}).join('')}</tbody></table>
  <div class="fx mono" style="font-size:12px">recovery = β₀ + β₁·sleep + β₂·bedtime + β₃·strain<sub>t−1</sub> + β₄·recovery<sub>t−1</sub> + β₅·stress<sub>t−1</sub> + ε</div>
  <div><small class="mut">Actual (green) and model (dashed), last 60 days</small>${multiSvg([{pts:res.map(r=>({x:dIdx(r.d),y:r.y,l:dayLbl(r.d)})),col:COL.rec},{pts:res.map(r=>({x:dIdx(r.d),y:r.p,l:dayLbl(r.d)})),col:'var(--ink)',dash:1,thin:1}],{h:160})}</div>`,
  `${m.n} days. In-sample R² ${m.r2.toFixed(2)} (share of day-to-day variation explained); leave-one-out error ± ${fx(m.mae,1)} points. Ridge penalty λ = 2 on standardized inputs keeps effects from overreacting to a few odd days. A range that crosses zero means the sign itself is uncertain.`)}
function matchCard(X){const HH=X.H.filter(k=>!FEELQ.test(k)),k=WL.mt&&HH.includes(WL.mt)?WL.mt:(effects(X,'rec',0,HH).sort((a,b)=>a.p-b.p)[0]||{}).k;if(!k)return'';
 const Y=X.R.filter(r=>r.J&&r.J[k]===true&&isN(r.rec)&&isN(r.pstrain)&&isN(r.sleepH)),N=X.R.filter(r=>r.J&&r.J[k]===false&&isN(r.rec)&&isN(r.pstrain)&&isN(r.sleepH)),used=new Set(),pairs=[];
 for(const y of Y){let best=null,bd=1e9;for(const n of N){if(used.has(n.d))continue;const ds=Math.abs(y.pstrain-n.pstrain)/1.5+Math.abs(y.sleepH-n.sleepH)/.5;if(Math.abs(y.pstrain-n.pstrain)<=1.5&&Math.abs(y.sleepH-n.sleepH)<=.5&&ds<bd){bd=ds;best=n}}if(best){used.add(best.d);pairs.push([y,best])}}
 const D=pairs.map(([a,b])=>a.rec-b.rec),md=mean(D),se=D.length>1?sdv(D)/Math.sqrt(D.length):null,p=se?tP(md/se,D.length-1):null;
 return card('s5','Matched days','Days with the same load and the same sleep, one with the habit and one without. Matching removes the two biggest confounders.',
  `<select data-wl="mt" aria-label="Habit">${HH.map(h=>`<option value="${esc(h)}" ${h===k?'selected':''}>${esc(jLabel(h))}</option>`).join('')}</select>
  ${pairs.length?`<div class="row" style="font-size:15px"><span class="sp">With the habit: <b class="${md>=0?'okc':'bad'}">${sg(md,1)} points</b> on matched days</span>${ev(pairs.length,p,3)}</div><ul class="list tight one">${pairs.slice(0,6).map(([a,b])=>`<li class="li"><span class="sp">${dayLbl(a.d)} <b class="${recZone(a.rec)==='ok'?'okc':''}">${a.rec}%</b> vs ${dayLbl(b.d)} ${b.rec}%</span><small class="mut">strain ${fx(a.pstrain,1)}/${fx(b.pstrain,1)} · sleep ${fx(a.sleepH,1)}/${fx(b.sleepH,1)} h</small></li>`).join('')}</ul>`:empty('No yes-day has a no-day with similar strain (±1.5) and sleep (±0.5 h) yet.')}`,
  'Pairs: strain the day before within 1.5 and sleep within 30 min, each no-day used once. Paired t-test. Few pairs means a weak answer even if the difference looks large.')}
function nof1Card(X){const E=S.whoopExp,HH=X.H.concat(Object.keys((X.R.filter(r=>r.J).pop()||{J:{}}).J)).filter((v,i,a)=>a.indexOf(v)===i&&!FEELQ.test(v)).sort();
 if(!E||!E.plan)return card('s7','n-of-1 experiment','A proper test on yourself: Astra randomly assigns days to “do it” or “skip it” in balanced pairs, then compares your next-morning recovery. Randomization is what turns a correlation into a cause.',
  `<div class="row"><select id="wl-xq" aria-label="Habit to test">${HH.map(h=>`<option value="${esc(h)}">${esc(jLabel(h))}</option>`).join('')}</select><select id="wl-xd" aria-label="Length"><option value="14">14 days</option><option value="20" selected>20 days</option><option value="28">28 days</option></select><button class="btn pri sm" data-act="wlxs">Start experiment</button></div>`,
  'Log the habit in the WHOOP journal as usual; Astra reads your real answers, so a skipped assignment still counts correctly. 20 days detects an effect of about 12 points with typical noise.');
 const i0=Math.round((parseYmd(td)-parseYmd(E.start))/864e5),today=E.plan[i0],days=E.plan.map((a,i)=>({d:addD(E.start,i),a})),y=[],n=[];
 for(const x of days){if(x.d>td)continue;const r=X.R[X.byR[addD(x.d,1)]],j=X.R[X.byR[addD(x.d,1)]];if(!r||!isN(r.rec))continue;const did=j&&j.J&&E.q in j.J?j.J[E.q]:!!x.a;(did?y:n).push(r.rec)}
 const w=y.length>=2&&n.length>=2?welch(y,n):null,b=w?post(w.d,w.se,.35*(X.sdAll.rec||10)):null,done=i0>=E.plan.length;
 return card('s7','n-of-1 experiment',`Testing: ${esc(jLabel(E.q))}. ${done?'Finished.':`Day ${Math.min(i0+1,E.plan.length)} of ${E.plan.length}.`}`,
  `${!done&&today!=null?`<div class="li" style="border-color:${today?'var(--ok)':'var(--bad)'}"><span class="sp" style="font-size:16px">Today: <b>${today?'do it':'skip it'}</b></span></div>`:''}
  <div class="wl-xp">${days.map((x,i)=>`<span class="${x.a?'y':'n'} ${x.d===td?'t':''} ${x.d<td?'p':''}" title="${dayLbl(x.d)}: ${x.a?'do it':'skip it'}">${parseYmd(x.d).getDate()}</span>`).join('')}</div>
  ${w?`<div class="row" style="font-size:15px"><span class="sp">So far: <b class="${b.m>=0?'okc':'bad'}">${sg(b.m,1)} points</b> (90% range ${sg(b.lo,1)} to ${sg(b.hi,1)}), chance it helps ${Math.min(99,Math.max(1,Math.round(b.pp*100)))}%</span>${ev(w.ny+w.nn,w.p,6)}</div>`:'<small class="mut">Results appear after two mornings in each arm.</small>'}
  <div class="row"><button class="btn sm" data-act="wlxx">${done?'Clear and start another':'Stop experiment'}</button></div>`,
  'Green days: do it. Pink: skip it. Recovery is read the morning after each day; your WHOOP journal answer decides which arm a day really belongs to.')}
function zfeat(X){const ks=['rec','hrv','rhr','sleepH','pstrain','resp','skin'],R=X.R.filter(r=>ks.every(k=>isN(r[k]))),mu=ks.map(k=>mean(R.map(r=>r[k]))),sg2=ks.map(k=>sdv(R.map(r=>r[k]))||1);return{ks,R,Z:R.map(r=>ks.map((k,j)=>(r[k]-mu[j])/sg2[j]))}}
function kmeans(Z,k,seed){const rnd=rng(seed),C=[Z[Math.floor(rnd()*Z.length)]];while(C.length<k){const d=Z.map(z=>Math.min(...C.map(c=>c.reduce((s,v,j)=>s+(v-z[j])**2,0)))),t=rnd()*d.reduce((a,b)=>a+b,0);let acc=0,pick=0;for(let i=0;i<d.length;i++){acc+=d[i];if(acc>=t){pick=i;break}}C.push(Z[pick])}
 let lab=[];for(let it=0;it<60;it++){lab=Z.map(z=>{let b=0,bd=1e9;C.forEach((c,ci)=>{const d=c.reduce((s,v,j)=>s+(v-z[j])**2,0);if(d<bd){bd=d;b=ci}});return b});const nc=C.map((c,ci)=>{const m=Z.filter((_,i)=>lab[i]===ci);return m.length?c.map((_,j)=>avg(m.map(z=>z[j]))):c});C.splice(0,k,...nc)}
 const inertia=Z.reduce((s,z,i)=>s+C[lab[i]].reduce((a,v,j)=>a+(v-z[j])**2,0),0);return{C,lab,inertia}}
function clusterCard(X){const{ks,R,Z}=zfeat(X);if(R.length<30)return'';let best=null;for(let s=1;s<=6;s++){const r=kmeans(Z,4,s);if(!best||r.inertia<best.inertia)best=r}
 const nm=c=>{const z=Object.fromEntries(ks.map((k,j)=>[k,c[j]]));if(z.resp+z.skin>1.4&&z.hrv<0)return['Body under attack','#f472b6'];if(z.rec>.6)return['Primed','#4ade80'];if(z.pstrain>.6&&z.rec<0)return['Overreached','#fb923c'];if(z.sleepH<-.5)return['Short sleep','#a78bfa'];if(z.rec<-.6)return['Run down','#f87171'];return['Typical','#7aa2ff']};
 const names={},cl=best.C.map((c,ci)=>{let[n,col]=nm(c);names[n]=(names[n]||0)+1;if(names[n]>1)n+=' '+names[n];const idx=best.lab.map((l,i)=>l===ci?i:-1).filter(i=>i>=0),top=ks.map((k,j)=>[k,c[j]]).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).slice(0,3);return{n,col,size:idx.length,top,rec:mean(idx.map(i=>R[i].rec))}});
 const map=Object.fromEntries(R.map((r,i)=>[r.d,best.lab[i]])),last90=[...Array(90)].map((_,i)=>addD(td,i-89)),todayC=map[X.R[X.R.length-1].d];
 const word=(k,v)=>`${v>0?'high':'low'} ${V[k][0].toLowerCase().replace(' the day before','')}${k==='pstrain'?' the day before':''}`;
 return card('s7','Day types','Astra groups your days into four types by their whole physiological profile (k-means clustering), then names each by what sets it apart.',
  `<div class="wl-cls">${cl.map((c,i)=>`<div class="wl-cl ${i===todayC?'on':''}"><i style="background:${c.col}"></i><div><b>${c.n}</b>${i===todayC?' <small class="acc">today</small>':''}<small class="mut" style="display:block">${c.size} days · recovery ${fx(c.rec)}%</small><small class="dim">${c.top.map(([k,v])=>word(k,v)).join(', ')}</small></div></div>`).join('')}</div>
  <div><small class="mut">Last 90 days by type</small><div class="wl-strip60">${last90.map(d=>{const l=map[d];return`<i title="${dayLbl(d)}${l!=null?': '+cl[l].n:': no data'}" style="background:${l!=null?cl[l].col:'rgba(255,255,255,.05)'}"></i>`}).join('')}</div></div>`,
  `${R.length} days with all seven signals (recovery, HRV, resting HR, sleep, strain the day before, breathing rate, skin temp), standardized, best of 6 random starts. Names are rules on the cluster centres, so a type can be mislabelled when a cluster is mixed.`)}
function iforest(Z,trees=200,psi=64,seed=7){const rnd=rng(seed),n=Z.length,dim=Z[0].length,sub=Math.min(psi,n),hl=Math.ceil(Math.log2(sub)),cF=m=>m<=1?0:2*(Math.log(m-1)+.5772156649)-2*(m-1)/m;
 const build=(idx,h)=>{if(h>=hl||idx.length<=1)return{s:idx.length};const f=Math.floor(rnd()*dim);let lo=Infinity,hi=-Infinity;for(const i of idx){lo=Math.min(lo,Z[i][f]);hi=Math.max(hi,Z[i][f])}if(lo===hi)return{s:idx.length};const v=lo+rnd()*(hi-lo);return{f,v,l:build(idx.filter(i=>Z[i][f]<v),h+1),r:build(idx.filter(i=>Z[i][f]>=v),h+1)}};
 const T=[];for(let t=0;t<trees;t++){const pool=[...Array(n).keys()],idx=[];for(let k=0;k<sub;k++)idx.push(pool.splice(Math.floor(rnd()*pool.length),1)[0]);T.push(build(idx,0))}
 const path=(x,nd,h)=>nd.s!=null?h+cF(nd.s):path(x,x[nd.f]<nd.v?nd.l:nd.r,h+1);return Z.map(x=>2**(-avg(T.map(t=>path(x,t,0)))/cF(sub)))}
function anomalyCard(X){const{ks,R,Z}=zfeat(X);if(R.length<30)return'';const sc=iforest(Z),o=R.map((r,i)=>({r,s:sc[i],z:Z[i]})).sort((a,b)=>b.s-a.s),top=o.slice(0,7),cut=qnt(sc,.95);
 return card('s5','Anomaly detector','Days unlike any others, found by an isolation forest: it splits your days at random, and odd days get isolated in very few splits.',
  `<ul class="list tight one">${top.map(t=>{const ex=ks.map((k,j)=>[k,t.z[j]]).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).slice(0,2);return`<li class="li" data-act="wlcase" data-d="${t.r.d}" style="cursor:pointer"><span class="mut" style="width:58px">${dayLbl(t.r.d)}</span><span class="sp">${ex.map(([k,z])=>`${V[k][0].replace(' the day before',' (prev)')} ${z>0?'↑':'↓'}${Math.abs(z).toFixed(1)}σ`).join(', ')}</span><b class="${t.s>=cut?'bad':''}" style="font-weight:500">${t.s.toFixed(2)}</b></li>`}).join('')}</ul>`,
  `Score 0.5 is ordinary; closer to 1 is stranger. Bold scores are your top 5%. σ shows how far each signal was from your average. Click a day to open its case file. ${R.length} days, 200 trees.`)}
function sampEn(y,m=2,rf=.2){y=y.filter(isN);const N=y.length;if(N<m+20)return null;const r=rf*sdv(y);let A=0,B=0;for(let i=0;i<N-m;i++)for(let j=i+1;j<N-m;j++){let ok=true;for(let k=0;k<m;k++)if(Math.abs(y[i+k]-y[j+k])>r){ok=false;break}if(ok){B++;if(Math.abs(y[i+m]-y[j+m])<=r)A++}}return A&&B?-Math.log(A/B):null}
function entropyCard(X){const W=40,ks=[['hrv','HRV'],['bed','Bedtime'],['sleepH','Sleep duration'],['rhr','Resting HR']],R=X.R;
 const rows=ks.map(([k,l])=>{const a=R.slice(-W).map(r=>r[k]),b=R.slice(-2*W,-W).map(r=>r[k]),ea=sampEn(a),eb=sampEn(b),cv=sdv(a.filter(isN))/Math.abs(mean(a.filter(isN))||1)*100;return`<tr><td>${l}</td><td>${fx(ea,2)}</td><td>${fx(eb,2)}</td><td class="${isN(ea)&&isN(eb)?(ea<eb?'okc':'bad'):''}">${isN(ea)&&isN(eb)?(ea<eb?'steadier':'less steady'):'—'}</td><td>${fx(cv,1)}%</td></tr>`}).join('');
 const roll=[];for(let i=W;i<=R.length;i+=3){const e=sampEn(R.slice(i-W,i).map(r=>r.hrv));if(isN(e))roll.push({x:dIdx(R[i-1].d),y:e,l:dayLbl(R[i-1].d)})}
 return card('s5','Stability (entropy)','Sample entropy measures how predictable a series is: low means today’s pattern repeats reliably, high means it keeps surprising. A stable rhythm usually means a stable system.',
  `<table class="wl-tb"><thead><tr><th></th><th>Last ${W} days</th><th>${W} before</th><th></th><th>Variation</th></tr></thead><tbody>${rows}</tbody></table>${roll.length>3?`<div><small class="mut">HRV entropy, rolling ${W} days</small>${multiSvg([{pts:roll,col:COL.hrv,fmt:v=>v.toFixed(2)}],{h:130})}</div>`:''}`,
  'SampEn with m = 2 and r = 0.2·SD on daily values; gaps in the data inflate it. For bedtime and sleep, lower is clearly better; for HRV, very low entropy can also mean a stuck, overloaded system, so read it with recovery.')}
function ageCard(X){const R=X.R.slice(-30),wk=Object.entries(X.WK).filter(([d])=>d>addD(td,-28)),zone=[0,0],lift=wk.reduce((a,[,o])=>a+o.lift,0)/4;
 for(const w of S.whoopWk||[]){if(w.d<WCUT||w.d<=addD(td,-28)||/high stress/i.test(w.name)||!w.z)continue;zone[0]+=w.min*(w.z[0]+w.z[1]+w.z[2])/100;zone[1]+=w.min*(w.z[3]+w.z[4])/100}
 const it=[['Sleep consistency',`${fx(mean(R.map(r=>r.cons)))}%`,'have'],['Hours of sleep',`${fx(mean(R.map(r=>r.sleepH)),1)} h`,'have'],['Time in HR zones 1–3',`${hmm(zone[0]/4)} a week`,'have'],['Time in HR zones 4–5',`${hmm(zone[1]/4)} a week`,'have'],['Strength training time',`${hmm(lift)} a week`,'have'],['Resting heart rate',`${fx(mean(R.map(r=>r.rhr)))} bpm`,'have'],['Daily steps','not in your export','miss'],['VO₂ max','not in your export','miss'],['Lean body mass','not in your export','miss']];
 return card('s5','WHOOP Age inputs','WHOOP Age (Healthspan) is calculated inside WHOOP and is not included in the data export or the API, so Astra cannot reproduce the number. Here are the inputs it uses, with your last 30 days where Astra has them.',
  `<ul class="list tight one">${it.map(([l,v,s])=>`<li class="li"><span class="sp">${l}</span><b class="${s==='miss'?'dim':''}" style="font-weight:500">${v}</b></li>`).join('')}</ul>`,
  'The list follows WHOOP’s public description of Healthspan; WHOOP may change it. To track your WHOOP Age here, type it in from the app each week; a manual field can be added if you want it.')}
tabMath=X=>`<div class="grid wl-grid">${fingerprintCard(X)}${playCard(X)}${evidenceCard(X)}${modelCard(X)}${matchCard(X)}${nof1Card(X)}${anomalyCard(X)}${clusterCard(X)}${entropyCard(X)}${ageCard(X)}</div>`;

/* ================= page ================= */
function view(){const X=data();
 if(!X.R.length)return page('WHOOP','',`<div class="grid"><div class="card s12">${whoopHtml(true)}</div></div>`);
 if(WL.tab==='pred'||WL.tab==='adv')WL.tab='misc';const t=TABS.some(x=>x[0]===WL.tab)?WL.tab:'main',body={main:tabMain,stats:tabStats,misc:X=>tabPred(X).replace(/<\/div>$/,'')+tabAdv(X).replace(/^<div class="grid wl-grid">/,''),math:tabMath}[t](X);
 const sub={main:'What WHOOP measured, as it measured it.',stats:'Patterns Astra finds in your WHOOP, journal, training and food data. Every inferred number shows how many days it rests on.',misc:'Forecasts for tonight and tomorrow, and what to change.',adv:'What to do, and why, from your own data.',math:'The models behind the advice, and a playground to test changes.'}[t];
 return`<div class="ph wl-ph"><div class="sp"><h1>WHOOP</h1><p class="mut">${sub}</p></div><nav class="seg wl-tabs" aria-label="WHOOP sections">${TABS.map(([k,l])=>`<button type="button" class="${k===t?'on':''}" data-act="wltab" data-t="${k}" aria-current="${k===t?'page':'false'}">${l}</button>`).join('')}</nav></div><div class="wl-body" data-tab="${t}">${body}</div>`}
VIEWS.whoop=()=>{try{return view()}catch(e){console.error('WHOOP lab failed',e);return page('WHOOP','Something in the WHOOP lab failed to render. The error is in the console (press `).',`<div class="grid"><div class="card s12">${whoopHtml(true)}</div></div>`)}};

/* ================= actions ================= */
const rerender=()=>{if(cur==='whoop'){const y=scrollY;route();requestAnimationFrame(()=>requestAnimationFrame(()=>scrollTo(0,y)))}};
Object.assign(ACT,{
 wlmcs:a=>{const k=a.dataset.k;WL.mch.has(k)?WL.mch.delete(k):WL.mch.add(k);store.set('astra.wmch',[...WL.mch]);a.classList.toggle('off',WL.mch.has(k));const g=document.querySelector(`g[data-mk="${k}"]`);if(g)g.style.display=WL.mch.has(k)?'none':''},
 wlvo2:()=>vo2Modal(),wlvo2o:()=>vo2Dlg(1),wlvo2e:a=>vo2Modal((S.vo2||[]).find(x=>x.date===a.dataset.d)),wlvo2d:a=>{const x=(S.vo2||[]).find(y=>y.date===a.dataset.d);if(!x)return;confirmBox('Delete VO2max entry?',`${r1(+x.v)} on ${dayLbl(x.date)}`).then(ok=>{if(!ok)return;S.vo2=S.vo2.filter(y=>y!==x);log('Deleted VO2max '+dayLbl(x.date),'health');save();paintBody();const o=document.getElementById('wl-vo2d');if(o&&!vo2S().length)o.remove();else vo2Dlg()})},
 wltab:a=>{WL.tab=a.dataset.t;store.set('astra.wtab',WL.tab);route();scrollTo(0,0)},
 wlset:a=>{const k=a.dataset.k,v=a.dataset.v;WL[k]=/^-?\d+$/.test(v)?+v:v;rerender()},
 wlmx:a=>{WL.mx=[+a.dataset.i,+a.dataset.j];rerender()},
 wlcs:a=>{WL.cs=a.dataset.d;rerender()},
 wlph:a=>{const P=WL.pl;if(!P)return;const k=a.dataset.k,v=P.H[k];P.H[k]=v==null?true:v===true?false:undefined;if(P.H[k]===undefined)delete P.H[k];rerender()},
 wlpr:()=>{WL.pl=null;rerender()},
 wlxs:()=>{const q=$('#wl-xq')&&$('#wl-xq').value,n=+($('#wl-xd')&&$('#wl-xd').value)||20;if(!q)return;const r=Math.random,plan=[];for(let i=0;i<n;i+=2){const ab=r()<.5?[1,0]:[0,1];plan.push(...ab)}S.whoopExp={q,start:td,plan:plan.slice(0,n)};log('Started n-of-1 experiment: '+jLabel(q),'health');save();rerender()},
 wlxx:()=>{if(!confirm('Stop this experiment? Its schedule is removed; your WHOOP data stays.'))return;delete S.whoopExp;save();rerender()},
 wlcase:a=>{WL.cs=a.dataset.d;WL.tab='adv';store.set('astra.wtab','adv');route();requestAnimationFrame(()=>requestAnimationFrame(()=>{const c=document.getElementById('wl-case');if(c)c.scrollIntoView({block:'start'})}))}});
document.addEventListener('input',e=>{const el=e.target;if(!el||!el.dataset||!el.dataset.pl||cur!=='whoop'||!WL.pl)return;const k=el.dataset.pl;WL.pl[k]=+el.value;const b=document.querySelector(`[data-plv="${k}"]`);if(b)b.textContent=k==='sleepH'?fx(+el.value,2)+' h':k==='bed'?hm(+el.value%24):k==='stress'?el.value+' min':fx(+el.value,1);const o=document.getElementById('wl-plout');if(o)o.innerHTML=plOut(data())});
document.addEventListener('change',e=>{const el=e.target;if(!el||!el.dataset||!el.dataset.wl||cur!=='whoop')return;WL[el.dataset.wl]=el.value;rerender()});

/* ================= styles ================= */
const css=`
.wl-rings{gap:28px;align-items:center;flex-wrap:wrap}.wl-ring{display:flex;flex-direction:column;align-items:center;gap:8px}.wl-rg{position:relative;width:124px;height:124px}.wl-rg svg{transform:rotate(-90deg);display:block}.wl-rg b{position:absolute;inset:0;display:grid;place-content:center;font-weight:300;font-size:30px;letter-spacing:-.03em}.wl-rg b small{font-size:13px;color:var(--mut);margin-left:1px;display:inline}.wl-ring>span{font-size:13px;color:var(--mut)}.wl-imp{margin-left:auto;align-self:flex-start}
.wl-kp{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}.wl-kp .stat{min-height:0;padding:9px 14px;flex:0 0 auto;border-radius:14px;gap:4px}.wl-kp .stat b{font-size:22px}
.wl-mchips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}.wl-mchip{display:inline-flex;align-items:center;gap:6px;padding:5px 11px;border-radius:999px;border:1px solid var(--bd,rgba(255,255,255,.12));background:transparent;color:inherit;font:inherit;font-size:13px;cursor:pointer}.wl-mchip i{width:9px;height:9px;border-radius:50%}.wl-mchip.off{opacity:.38}.wl-mchip.off i{background:transparent!important;outline:1px solid var(--mut)}.wl-mchip:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.wl-mc{position:relative;touch-action:pan-y}.wl-mline{stroke:var(--mut);stroke-opacity:.5;stroke-dasharray:3 3}.wl-mtip{position:absolute;top:8px;min-width:150px;padding:9px 11px;border-radius:12px;background:var(--s3,#1c1f26);border:1px solid var(--bd,rgba(255,255,255,.12));font-size:13px;pointer-events:none;box-shadow:0 6px 20px rgba(0,0,0,.35)}.wl-mtip b{display:block;margin-bottom:4px;font-weight:500}.wl-mtip div{display:flex;align-items:center;gap:6px}.wl-mtip i{width:8px;height:8px;border-radius:50%}.wl-mtip span{margin-left:auto;padding-left:12px}

.wl-ph{align-items:end}
.wl-tabs{padding:4px}.wl-tabs button{padding:8px 16px;font-size:14px}
.wl-grid{align-items:start}
.card.wlc{gap:12px}
.card.wlc>header{margin-bottom:0;flex-wrap:wrap}
.wl-what{margin:0;color:var(--mut);font-size:13.5px;line-height:1.5;max-width:78ch}
.wl-foot{display:block;color:var(--dim);font-size:12px;line-height:1.5;max-width:90ch}
.wl-hero{gap:16px}
.wl-kgw{container-type:inline-size}.wl-kg{display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:10px}
@container (min-width:760px){.wl-kg{grid-template-columns:repeat(6,minmax(0,1fr))}}
@container (min-width:1450px){.wl-kg{grid-template-columns:repeat(11,minmax(0,1fr))}}
.wl-kt{display:grid;grid-template-rows:auto auto auto;align-content:start;gap:6px;padding:12px 11px;border-radius:14px;background:var(--s2,rgba(255,255,255,.04));border:1px solid var(--bd,var(--line));text-align:left;color:inherit;font:inherit;min-width:0}
.wl-kt>span{font-size:12px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wl-kt>b{font-weight:300;font-size:26px;letter-spacing:-.03em;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wl-kt>b small{font-size:12px;color:var(--mut);letter-spacing:0}
.wl-kt>small{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wl-ktb{cursor:pointer}.wl-ktb:hover{border-color:var(--acc)}
.wl-ev{display:inline-flex;align-items:flex-end;gap:2px;font-size:12px;color:var(--mut);white-space:nowrap;line-height:1}
.wl-ev i{display:inline-block;width:3px;border-radius:2px;background:var(--line)}
.wl-ev i:nth-child(1){height:5px}.wl-ev i:nth-child(2){height:8px}.wl-ev i:nth-child(3){height:11px;margin-right:6px}
.wl-ev.l1 i:nth-child(1){background:#facc15}
.wl-ev.l2 i:nth-child(-n+2){background:var(--info)}
.wl-ev.l3 i{background:var(--ok)}
.wl-lg{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:12px;color:var(--mut)}
.wl-lg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}
.wl-list{gap:6px}
.list.wl-list{grid-template-columns:repeat(auto-fill,minmax(min(100%,520px),1fr))}
.wl-row{display:grid!important;grid-template-columns:minmax(0,1fr) 120px 48px 150px;gap:14px;align-items:center;padding:8px 12px!important}
.wl-row b{text-align:right;font-weight:500}
.wl-row2{display:grid!important;grid-template-columns:minmax(0,1fr) auto auto;gap:12px;align-items:center;padding:8px 12px!important}
.wl-row2 b{font-weight:500}
.wl-eb{position:relative;height:8px;border-radius:9px;background:rgba(255,255,255,.07)}
.wl-eb i{position:absolute;top:0;bottom:0;border-radius:9px}
.wl-eb b{position:absolute;left:50%;top:-3px;bottom:-3px;width:1px;background:var(--mut)}
.wl-tb{width:100%;border-collapse:separate;border-spacing:3px;font-size:13px}
.wl-tb th{font-weight:400;color:var(--mut);text-align:center;padding:2px 4px;font-size:12px}
.wl-tb td{text-align:center;padding:6px 6px;border-radius:8px;background:rgba(255,255,255,.03)}
.wl-tb td:first-child{text-align:left;background:none;padding-left:0;color:var(--ink)}
.wl-hm td{min-width:44px}
.wl-mxw{display:grid;grid-template-columns:max-content minmax(320px,1fr);gap:22px;align-items:start}
.wl-cal text{font-size:10px;fill:var(--dim)}
.wl-mx text{font-size:11px;fill:var(--mut)}.wl-mx text.wl-hab{fill:var(--acc)}
.wl-mxd{display:grid;gap:10px}
.wl-2{display:grid;grid-template-columns:1fr 1fr;gap:22px}
.wl-2s{display:grid;grid-template-columns:minmax(200px,300px) minmax(0,1fr);gap:18px;align-items:center}
.wl-bars{display:flex;gap:10px;align-items:flex-end;height:190px;padding-top:6px}
.wl-bar{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end;font-size:12px}
.wl-bar i{display:block;width:100%;max-width:54px;border-radius:10px 10px 4px 4px;min-height:4px}
.wl-bar b{font-weight:500;font-size:14px}
.wl-norm{list-style:none;margin:0;padding:0;display:grid;gap:9px}
.wl-nr{display:grid;grid-template-columns:120px minmax(0,1fr) 78px 118px;gap:12px;align-items:center;font-size:13px}
.wl-nr b{font-weight:500;text-align:right}
.wl-strip{position:relative;height:14px}
.wl-strip i{position:absolute;top:3px;height:8px;border-radius:6px}
.wl-strip .o{background:rgba(255,255,255,.08)}.wl-strip .m{background:rgba(255,255,255,.17)}
.wl-strip .md{width:2px;top:0;height:14px;background:var(--mut);border-radius:1px}
.wl-strip .v{width:12px;height:12px;top:1px;margin-left:-6px;border-radius:50%;background:var(--acc);box-shadow:0 0 0 3px color-mix(in srgb,var(--acc) 25%,transparent)}
.wl-opts{display:flex;gap:8px;margin-top:6px;flex-wrap:wrap}
.wl-opt{display:grid;gap:2px;padding:8px 12px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid var(--line);min-width:74px}
.wl-opt b{font-weight:500;font-size:18px}
.wl-strip60{display:flex;gap:2px;margin-top:6px}.wl-strip60 i{flex:1;height:18px;border-radius:3px}
.wl-ol{margin:0;padding-left:20px;display:grid;gap:6px;font-size:14.5px;line-height:1.5}
.wl-case{display:grid;grid-template-columns:150px minmax(0,1.2fr) minmax(0,1fr);gap:24px;align-items:start}
.wl-case h3{margin:0 0 8px;color:var(--mut);font-weight:400;font-size:13px}
.wl-pay{display:flex;gap:6px;margin-top:6px;flex-wrap:wrap}.wl-pay span{padding:6px 10px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid var(--line);font-size:13px}.wl-pay b{font-weight:500;margin-right:6px}
.wl-top{margin:0;padding:0;list-style:none;counter-reset:t;display:grid;gap:10px}
.wl-top li{display:flex;gap:14px;align-items:center;padding:12px 14px;border-radius:18px;background:rgba(255,255,255,.04);border:1px solid var(--line);counter-increment:t}
.wl-top li::before{content:counter(t);font-size:26px;font-weight:300;color:var(--acc);width:22px;text-align:center}
.wlc h3{font-size:13px;font-weight:400;color:var(--mut);margin:4px 0 0}
.wl-fpw{display:grid;grid-template-columns:minmax(280px,460px) minmax(0,1fr);gap:28px;align-items:center}
.wl-fps{width:100%;height:auto;overflow:visible}
.wl-fpl{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px 18px}
.wl-fpl li{display:grid;grid-template-columns:1fr auto;gap:0 8px;padding:8px 0;border-bottom:1px solid var(--line)}
.wl-fpl li b{font-weight:500}.wl-fpl li span{text-align:right}.wl-fpl li small:nth-of-type(1){grid-column:2;text-align:right}.wl-fpl li small:nth-of-type(2){grid-column:1/-1;font-size:12px}
.wl-pg{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(300px,1fr);gap:28px;align-items:start}
.wl-sls{display:grid;gap:12px;margin-bottom:14px}
.wl-sl{display:grid;grid-template-columns:170px minmax(0,1fr) 74px;gap:12px;align-items:center;font-size:14px}
.wl-sl input{width:100%;accent-color:var(--acc)}.wl-sl b{font-weight:500;text-align:right}
.wl-chips{display:flex;flex-wrap:wrap;gap:6px}
.wl-chip{padding:5px 11px;border-radius:999px;background:rgba(255,255,255,.04)}
.wl-chip.yes{border-color:var(--ok);background:color-mix(in srgb,var(--ok) 18%,transparent)}
.wl-chip.no{border-color:var(--bad);background:color-mix(in srgb,var(--bad) 16%,transparent);text-decoration:line-through;text-decoration-color:color-mix(in srgb,var(--bad) 60%,transparent)}
.wl-ev2 td,.wl-ev2 th{white-space:nowrap}.wl-ev2 td:first-child{white-space:normal;min-width:200px}
.wl-xp{display:flex;flex-wrap:wrap;gap:4px}.wl-xp span{width:30px;height:30px;display:grid;place-items:center;border-radius:9px;font-size:12px}
.wl-xp .y{background:color-mix(in srgb,var(--ok) 25%,transparent)}.wl-xp .n{background:color-mix(in srgb,var(--bad) 22%,transparent)}.wl-xp .p{opacity:.45}.wl-xp .t{outline:2px solid var(--ink)}
.wl-cls{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.wl-cl{display:flex;gap:10px;padding:10px 12px;border-radius:16px;border:1px solid var(--line);background:rgba(255,255,255,.03)}
.wl-cl.on{border-color:var(--acc)}.wl-cl>i{width:6px;border-radius:3px;flex:none}.wl-cl b{font-weight:500}
.wl-soon{padding:28px}.wl-ul{margin:0;padding-left:18px;color:var(--mut);display:grid;gap:4px}
[data-mode=light] .wl-tb td{background:rgba(0,0,0,.035)}
[data-mode=light] .wl-strip .o{background:rgba(0,0,0,.07)}[data-mode=light] .wl-strip .m{background:rgba(0,0,0,.14)}
@media(max-width:1100px){.wl-mxw,.wl-2,.wl-fpw,.wl-pg{grid-template-columns:1fr}.wl-case{grid-template-columns:1fr}}
@media(max-width:600px){.wl-sl{grid-template-columns:1fr 64px}.wl-sl input{grid-column:1/-1;grid-row:2}.wl-cls{grid-template-columns:1fr}}
@media(max-width:760px){.wl-row{grid-template-columns:minmax(0,1fr) 44px;}.wl-row .wl-eb{display:none}.wl-row .wl-ev{grid-column:1/-1}.wl-nr{grid-template-columns:96px minmax(0,1fr) 64px}.wl-nr>small{display:none}.wl-2s{grid-template-columns:1fr}.wl-tabs{width:100%;overflow-x:auto}.wl-row2{grid-template-columns:minmax(0,1fr) auto}.wl-row2 .wl-ev{grid-column:1/-1}}
`;
const st=document.createElement('style');st.id='wl-css';st.textContent=css;document.head.append(st);

window.WLAB={mc:mcMove,mcx:mcLeave,WL,data,effects,build:()=>{CACHE=null;return data()}};
if(cur==='whoop')route();
}).toString()+')()');
