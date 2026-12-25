import re,sys
src,dst=sys.argv[1:3]
s=open(src,encoding='utf-8',newline='').read(); crlf='\r\n' in s
s=s.replace('\r\n','\n')
def r(o,n,c=1):
    global s
    k=s.count(o); assert k==c,(k,o[:140]); s=s.replace(o,n)
def fn(start,end,new):
    global s
    assert s.count(start)==1,(s.count(start),start)
    i=s.index(start); j=s.index(end,i+1); s=s[:i]+new+s[j:]

# --- css
r(".bp-p{cursor:pointer}\n",""".bp-p{cursor:pointer}
/* money page in plain numbers (2026-12-25) */
.mn{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:18px 36px;align-items:center}
.mn-h{font-size:26px;font-weight:400;line-height:1.25;letter-spacing:-.02em;margin:0 0 16px;text-wrap:balance}
.mn-b{display:grid;grid-template-columns:max-content minmax(0,1fr) max-content;gap:10px 14px;align-items:center;font-size:14px}
.mn-b>i{display:block;height:12px;border-radius:6px;background:rgba(127,127,127,.14);overflow:hidden}
.mn-b>i>u{display:block;height:100%;min-width:3px;border-radius:6px;background:var(--acc)}
.mn-b>i>u.in{background:var(--ok)}
.mn-b>b,.mn-s dd{font-weight:500;font-variant-numeric:tabular-nums;text-align:right}
.mn-n{margin:14px 0 0;font-size:14px;line-height:1.5;color:var(--mut);display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}
.mn-s{margin:0;display:grid;gap:14px}
.mn-s div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;align-items:baseline}
.mn-s dt{font-size:14px}.mn-s dd{margin:0;font-size:20px}
.mn-s small{grid-column:1/-1;font-size:13px;color:var(--mut);line-height:1.4}
.mn-c{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 14px;align-items:baseline;padding:11px 14px;border-radius:14px;background:var(--s2);cursor:pointer;font-size:15px}
.mn-c:hover,.bp-tx .li[data-act]:hover{background:var(--s3)!important}
.mn-c b{font-weight:500;font-variant-numeric:tabular-nums;text-align:right}
.mn-c small{font-size:13px;color:var(--mut);min-width:0}
.mn-c small:last-of-type{text-align:right}
.mn-c .bp-eb{grid-column:1/-1;margin-top:5px}
.bp-tx .li[data-act]{cursor:pointer}
@media(min-width:900px){.mn-3 .bmg{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:520px){.bp-tx .pill,.mn-pay>header small{display:none}}
@media(max-width:760px){.mn{grid-template-columns:1fr}.mn-h{font-size:22px}}
""")

# --- one payment bigger than everything else in the month (a car) is not usual spending
r("0):0,fc=ym===mo?exp+(exp-fixed)/Math.max(day,1)*(dim-day)+subLeft:exp,",
  "0):0,/* a payment bigger than all the rest of the month together is a one-off: it stays in the totals but not in the pace and the averages */vr=tx.filter(t=>t.amount<0&&!FIXED.has(t.cat)&&!t.sub).sort((a,b)=>a.amount-b.amount),one=vr.length>=5&&-vr[0].amount>exp+vr[0].amount?vr[0]:null,oneV=one?-one.amount:0,fc=ym===mo?exp+(exp-fixed-oneV)/Math.max(day,1)*(dim-day)+subLeft:exp,")
r("return{tx,inc,exp,fixed,","return{tx,inc,exp,one,oneV,fixed,")
r("L.reduce((a,x)=>a+x.exp,0)/L.length:finStats().fc||0}","L.reduce((a,x)=>a+x.exp-x.oneV,0)/L.length:(f=>f.fc-f.oneV)(finStats())||0}\nconst usualCat=(x,c)=>(x.cat[c]||0)-(x.one&&x.one.cat===c?x.oneV:0);")
r("L.reduce((a,x)=>a+(x.cat[c]||0),0)/L.length:0}","L.reduce((a,x)=>a+usualCat(x,c),0)/L.length:0}")
r("prev.reduce((a,p)=>a+(p.cat[c]||0),0)/3","prev.reduce((a,p)=>a+usualCat(p,c),0)/3")
# --- advice
r("""if(f.rate!=null){if(f.rate<.1)out.push(['warn',`Savings rate is ${Math.round(f.rate*100)}% this month. Aim for at least 20%: that means keeping about ${money(f.inc*.2)} of ${money(f.inc)}.`]);else if(f.rate>=.2)out.push(['good',`Savings rate is ${Math.round(f.rate*100)}%. You're above the 20% target.`]);else out.push(['tip',`Savings rate is ${Math.round(f.rate*100)}%. ${money(f.inc*.2-(f.inc-f.exp))} more saved gets you to 20%.`])}""",
  """if(f.inc)out.push(f.net<0?['warn',`${money(-f.net)} more went out than came in this month.`]:['good',`${money(f.net)} is left of the ${money(f.inc)} that came in this month.`]);""")
r("if(f.inc&&f.fc>f.inc)out.push(","if(f.net>=0&&f.inc&&f.fc>f.inc)out.push(")
r("${c} is over its envelope: ${money(v)} of ${money(lim)} (${Math.round(v/lim*100)}%).","${c} is ${money(v-lim)} over its ${money(lim)} limit.")
r("${c} has used ${Math.round(v/lim*100)}% of its envelope with ${f.dim-f.day} days left.","${c} has ${money(lim-v)} left of its ${money(lim)} limit for ${f.dim-f.day} more days.")
r("${c} is ${Math.round((v/avg-1)*100)}% above your 3-month average (${money(avg)}).","${c} is at ${money(v)}, usually it is about ${money(avg)} a month.")

# --- review prompt and data
r("savingsRatePct:f.rate==null?null:Math.round(f.rate*100),forecastSpend","leftOver:Math.round(f.net),forecastSpend")
r("savingsRatePct:p.rate==null?null:Math.round(p.rate*100)}","leftOver:Math.round(p.net)}")
r("spent:Math.round(v),envelope:B[c]||null,type:bucketOf(c),avg3Months","spent:Math.round(v),monthlyLimit:B[c]||null,avg3Months")
r("income, spending, savings rate and what stood out against previous months or envelopes.","income, spending, what was left over and what stood out against previous months or limits. Use amounts of money, never percentages.")
r("saved:f.net,savingsRate:f.rate==null?null:Math.round(f.rate*100),","leftOver:f.net,")

# --- home widget
r("${f.rate==null?'No income yet':Math.round(f.rate*100)+'% saved'}","${!f.inc?'No income logged':f.net<0?'more out than in':'left over'}")
r("${kpi('Saved',f.rate==null?'—':Math.round(f.rate*100)+'%',money(f.net))}","${kpi(f.net<0?'Overspent':'Left over',money(Math.abs(f.net)))}")
r("${kpi('Saved',f.rate==null?'—':Math.round(f.rate*100)+'%')}${kpi('Net',money(f.net))}","${kpi(f.net<0?'Overspent':'Left over',money(Math.abs(f.net)))}${kpi('Month may end at',money(f.fc),'spent in total')}")
r("<small>spending pace ${money(f.fc)}</small>","")
r("`pace ${money(f.fc)}`","`by month end about ${money(f.fc)}`")
r("saved ${f.rate==null?'—':Math.round(f.rate*100)+'%'} · forecast ${money(f.fc)}","${f.net<0?'overspent':'left'} ${money(Math.abs(f.net))} · by month end about ${money(f.fc)} spent")
r("""<span class="sp">Savings rate this month</span><b>${finStats().rate==null?'—':Math.round(finStats().rate*100)+'%'}</b>""","""<span class="sp">Left over this month</span><b>${money(finStats().net)}</b>""")
r("Finance = savings rate (30% = full) and staying inside category budgets.","Finance = how much of your income is left (30% = full) and staying inside category limits.")
r("Plan income in envelopes, follow your savings rate, net worth and safety cushion, and get a monthly review from Sharabazan.","What came in, what went out and where it went.")

# --- top card
fn("function ovCard(f){","\nconst mSer=",r"""/* "9 days", "4 months" */
const lasts=m=>m<2?(d=>`${d} day${d===1?'':'s'}`)(Math.round(m*30.4)):`${Math.round(m)} months`;
/* one payment that makes up at least half of the total */
const bigOne=(L,tot)=>{const t=L.filter(x=>x.amount<0).sort((a,b)=>a.amount-b.amount)[0];return t&&L.length>1&&-t.amount>=tot/2?t:null};
function ovCard(f){const A=S.accts||[],now=BM===mo,M=ymLabel(BM,{month:'long'}),base=baseSpend(),liq=liquid(),cm=A.length&&base>0?Math.max(0,liq)/base:null,N=nwAt(BM).nw,view=store.get('astra.bpv')==='nw'?'nw':'cf',mx=Math.max(f.inc,f.exp,1),
 R=lastN(3,BM).filter(x=>x.inc),usual=R.length?sb(R,'inc')/R.length:0,big1=bigOne(f.tx,f.exp),
 h=!f.inc&&!f.exp?`Nothing logged in ${M} yet`:!f.inc?`${money(f.exp)} spent in ${M}`:f.net<0?`${money(-f.net)} more went out than came in`:`${money(f.net)} left over ${now?'so far':'in '+M}`,
 n=[big1?`${money(-big1.amount)} of it was one payment: ${esc(big1.note||big1.cat)}, ${fmtD(parseYmd(big1.date),{day:'numeric',month:'short'})}.`:'',now&&f.exp&&f.fc>f.exp*1.02?`By the end of ${M} spending should reach about ${money(f.fc)}.`:''].filter(Boolean).join(' '),
 low=!f.inc&&f.exp?`No income is logged in ${M}.`:f.inc&&usual&&f.inc<usual/2?`Only ${money(f.inc)} of income is logged. You usually get about ${money(usual)} a month.`:'';
 return`<section class="card s12 bp-ov"><div class="mn"><div><p class="mn-h">${h}</p>
 <div class="mn-b"><span>Came in</span><i>${f.inc?`<u class="in" style="width:${f.inc/mx*100}%"></u>`:''}</i><b>${money(f.inc)}</b><span>Went out</span><i>${f.exp?`<u style="width:${f.exp/mx*100}%"></u>`:''}</i><b>${money(f.exp)}</b></div>
 ${n?`<p class="mn-n">${n}</p>`:''}${low?`<p class="mn-n"><span>${low}</span><button class="btn sm" data-act="addtx" data-ty="income">${ic('plus')} Add income</button></p>`:''}</div>
 ${A.length?`<dl class="mn-s"><div><dt>Money on hand</dt><dd>${money(liq)}</dd><small>${cm==null?'Bank accounts, cash and deposits.':`Bank accounts, cash and deposits. Lasts about ${lasts(cm)} at your usual spending.`}</small></div><div><dt>Everything you own</dt><dd>${money(N)}</dd><small>All accounts minus debts.</small></div></dl>`:`<div class="empty">Add your accounts and Astra shows how much money you have and how long it lasts. <button class="btn sm" data-act="acct">${ic('plus')} Account</button></div>`}</div>
 <div class="bp-h"><div class="seg"><button class="${view==='cf'?'on':''}" data-act="bpv" data-v="cf">By month</button><button class="${view==='nw'?'on':''}" data-act="bpv" data-v="nw">Accounts over time</button></div></div>${view==='nw'?nwChart():`<div class="mn-3">${cfChart(BM)}</div>`}</section>`}
""")
r(",rt=M.map((m,i)=>({x:i,y:ms[i].inc?(ms[i].inc-ms[i].exp)/ms[i].inc*100:null,l:ymLabel(m)})).filter(p=>p.y!=null),t=(k,l,P,x)",",t=(k,l,P,x)")
r("${rt.length?t('rate','Savings rate',rt,{f:v=>Math.round(v)+'%',goal:20}):''}","")
r("${t('inc','Income',mSer","${t('inc','Came in',mSer"); r("${t('exp','Spent',mSer","${t('exp','Went out',mSer"); r("${t('sav','Saved',mSer","${t('sav','Left over',mSer")

# --- categories instead of envelopes and 50/30/20
fn("function planCard(f){","\nfunction reviewCard(",r"""function planCard(f){const B=S.budgets||{},now=BM===mo,E=[...new Set([...Object.keys(f.cat),...Object.keys(B).filter(c=>B[c]>0)])].map(c=>({c,lim:B[c]||0,sp:f.cat[c]||0})).sort((a,b)=>b.sp-a.sp);
 const row=({c,lim,sp})=>{const L=f.tx.filter(t=>t.amount<0&&t.cat===c),b=bigOne(L,sp),left=lim-sp;
  return`<div class="mn-c" data-act="benv" data-c="${esc(c)}" role="button" tabindex="0"><span class="ell">${esc(c)}</span><b>${money(sp)}</b><small>${!L.length?'Nothing spent':b?`Mostly ${esc(b.note||'one payment')}, ${fmtD(parseYmd(b.date),{day:'numeric',month:'short'})}`:`${L.length} payment${L.length>1?'s':''}`}</small><small class="${lim&&left<0?'bad':''}">${lim?left<0?`${money(-left)} over the ${money(lim)} limit`:`${money(left)} left of ${money(lim)}`:''}</small>${lim?`<div class="bp-eb"><i class="${left<0?'ov':''}" style="width:${Math.min(100,sp/lim*100)}%"></i></div>`:''}</div>`};
 return`<section class="card"><header><h2>Where the money went</h2></header>${E.length?`<div class="bp-el">${E.map(row).join('')}</div><small class="dim">Tap a category to see its payments or set a monthly limit.</small>`:`<div class="empty">No spending in ${ymLabel(BM,{month:'long'})} yet.</div>`}</section>`}
""")
fn("function envModal(c){","\nfunction subModal(",r"""function envModal(c){if(!c)return;const B=S.budgets||{},a=avgCat(c),L=finStats(BM).tx.filter(t=>t.amount<0&&t.cat===c).sort((x,y)=>x.amount-y.amount);
 const o=modal(esc(c),`${L.length?`<ul class="list tight" style="max-height:240px;overflow:auto">${L.map(t=>`<li class="li"><span class="mut" style="font-size:13px;width:52px">${fmtD(parseYmd(t.date))}</span><span class="sp ell">${esc(t.note||t.cat)}</span><b class="mono" style="font-weight:500">${money(-t.amount)}</b></li>`).join('')}</ul>`:''}<label class="f">Monthly limit (${CUR()})<input name="v" value="${B[c]||''}" inputmode="decimal" placeholder="No limit"></label>${a?`<small class="dim">You usually spend about ${money(a)} a month. <a href="#" data-use="${Math.ceil(a/100)*100}">Use it</a></small>`:''}`,
 d=>{const v=num(d.v);S.budgets=S.budgets||{};if(v>0)S.budgets[c]=Math.round(v);else delete S.budgets[c];log(`Monthly limit for ${c}: ${v>0?money(v):'removed'}`,'money');save();paintMoney()});
 o.addEventListener('click',e=>{const u=e.target.closest('[data-use]');if(u){e.preventDefault();$('[name=v]',o).value=u.dataset.use}})}
""")
i=s.index(" bfill:()=>{"); j=s.index("\n",i); s=s[:i]+s[j+1:]
r("this month's numbers, envelopes and leaks and writes","this month's numbers and writes")
r('<span class="sp">Leaks</span>','<span class="sp">Small purchases that add up</span>')
r("`No leaks: nothing under ${money(lk.thr)} was bought 3 or more times this month.`","`Nothing under ${money(lk.thr)} was bought 3 or more times this month.`")
r("Net worth and the safety cushion are built from these.","Money on hand and everything you own are counted from these.")
r("point on the net worth chart","point on the Accounts over time chart")
r("chTile('nw',{t:'Net worth'","chTile('nw',{t:'Everything you own'")
r("${c} envelope: ${money(lim-(finStats().cat[c]||0))} left this month","(l=>l<0?`${c} is ${money(-l)} over its limit this month`:`${c}: ${money(l)} left of the limit this month`)(lim-(finStats().cat[c]||0))")
r("&&lim?`(l=>","&&lim?(l=>"); r("(lim-(finStats().cat[c]||0))`:''","(lim-(finStats().cat[c]||0)):''")

r('return`<section class="card"><header><h2>Regular payments','return`<section class="card mn-pay"><header><h2>Regular payments')
r('<span class="pill">${esc(t.cat)}</span><b class="mono" style="font-weight:500;${t.amount','${t.note&&t.note!==t.cat?`<span class="pill">${esc(t.cat)}</span>`:\'\'}<b class="mono" style="font-weight:500;${t.amount')
# --- transactions: tap to edit
r("""map(t=>`<li class="li"><span class="mono mut" style="font-size:12px;width:52px">${fmtD(parseYmd(t.date))}""","""map(t=>`<li class="li" data-act="txedit" data-id="${t.id}" role="button" tabindex="0"><span class="mono mut" style="font-size:12px;width:52px">${fmtD(parseYmd(t.date))}""")
r("addtx:()=>txModal(),","addtx:a=>txModal(null,a&&a.dataset&&a.dataset.ty),txedit:a=>{const t=S.tx.find(x=>x.id===a.dataset.id);t&&txModal(t)},")
i=s.index("function txModal(){"); j=s.index("\n/* switching currency",i); m=s[i:j]
def rm(o,n):
    global m
    assert m.count(o)==1,(m.count(o),o); m=m.replace(o,n)
rm("function txModal(){const o=modal('Add transaction',`","function txModal(t0,ty){ty=t0?(t0.amount>0?'income':'expense'):ty==='income'?ty:'expense';const cs=k=>{const L=CATS[k];return t0&&!L.includes(t0.cat)&&k===(t0.amount>0?'income':'expense')?[t0.cat,...L]:L},ac0=t0?t0.acct||'':TXA();const o=modal(t0?'Edit transaction':'Add transaction',`")
rm('<button type="button" class="on" data-v="expense">','<button type="button" class="${ty===\'expense\'?\'on\':\'\'}" data-v="expense">')
rm('<button type="button" data-v="income">','<button type="button" class="${ty===\'income\'?\'on\':\'\'}" data-v="income">')
rm('name="type" value="expense"','name="type" value="${ty}"')
rm('<input name="amount" inputmode','<input name="amount" value="${t0?Math.abs(t0.amount):\'\'}" inputmode')
rm('name="date" value="${td}"','name="date" value="${t0?t0.date:td}"')
rm("${CATS.expense.map(c=>`<option>${c}</option>`)","${cs(ty).map(c=>`<option${t0&&t0.cat===c?' selected':''}>${esc(c)}</option>`)")
rm("<span data-acl>Paid from</span>","<span data-acl>${ty==='income'?'Received to':'Paid from'}</span>")
rm("x.id===TXA()","x.id===ac0")
rm('<input name="note" placeholder','<input name="note" value="${esc(t0?.note||\'\')}" placeholder')
rm("toast('Enter an amount');return false}const t=","toast('Enter an amount');return false}if(t0){txApply(t0,-1);Object.assign(t0,{date:d.date,amount:d.type==='income'?a:-a,cat:d.cat,note:d.note});if(d.acct)t0.acct=d.acct;else delete t0.acct;txApply(t0,1);log(`Edited transaction: ${money(a)} · ${d.cat}`,'money');save();paintMoney();return}const t=")
rm("CATS[b.dataset.v].map(c=>`<option>${c}</option>`)","cs(b.dataset.v).map(c=>`<option>${esc(c)}</option>`)")
s=s[:i]+m+s[j:]
open(dst,'w',encoding='utf-8',newline='').write(s.replace('\n','\r\n') if crlf else s)
