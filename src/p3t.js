/* ================= TERMINAL v2: math, Python, goto, ghost completion, drop-down console ================= */
const TMODE={py:false,cont:false};let PY=null,PYC=null,PYAW=null,PYLOAD=null,ANS=0,PEND='',PENDC='';
const tPrompt=()=>TMODE.py?(TMODE.cont?'...':'>>>'):'astra ›';
const termLines=()=>TERM.slice(-400).map(l=>`<div class="${l.c||''}">${esc(l.t)||'&nbsp;'}</div>`).join('');
const termForm=()=>`<form data-form="term" class="tline"><span class="tp g">${esc(tPrompt())}</span><div class="tin"><div class="tgh" aria-hidden="true"><span class="gv"></span><span class="gs"></span></div><input name="c" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Command"></div></form>`;
function termHtml(full){return`<div class="term ${full?'full':''}" data-act="termfocus"><div class="tlines">${termLines()}</div>${termForm()}</div>`}
function termPaint(){for(const t of $$('.term')){const L=t.querySelector('.tlines');if(L)L.innerHTML=termLines();const p=t.querySelector('.tp');if(p)p.textContent=tPrompt();t.classList.toggle('py',TMODE.py);t.scrollTop=1e9}}
function tPush(t,c=''){TERM.push({c,t});if(TERM.length>600)TERM.splice(0,TERM.length-600)}
const tCls=s=>s.startsWith('!')?'e':s.startsWith('+')?'g':'';
function tType(out){let i=0;const step=()=>{if(i>=out.length)return;const s=out[i++];tPush(s,tCls(s));Snd.key();termPaint();setTimeout(step,24)};step()}

/* -- math: safe recursive-descent parser, no eval -- */
const MFN={sqrt:Math.sqrt,cbrt:Math.cbrt,abs:Math.abs,round:Math.round,floor:Math.floor,ceil:Math.ceil,sin:Math.sin,cos:Math.cos,tan:Math.tan,asin:Math.asin,acos:Math.acos,atan:Math.atan,ln:Math.log,log:Math.log10,log2:Math.log2,exp:Math.exp,min:Math.min,max:Math.max,pow:Math.pow,sign:Math.sign};
const MCONST=()=>({pi:Math.PI,e:Math.E,tau:2*Math.PI,phi:(1+Math.sqrt(5))/2,ans:ANS});
function calc(src){const T=[],re=/\s*(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?|[a-z_]\w*|\*\*|[-+*/%^()!,×÷])/giy;let m,pos=0;src=src.trim();while(pos<src.length){re.lastIndex=pos;m=re.exec(src);if(!m)throw Error('Unexpected "'+src[pos]+'"');T.push(m[1]==='**'?'^':m[1]==='×'?'*':m[1]==='÷'?'/':m[1]);pos=re.lastIndex}
 let i=0;const pk=()=>T[i],nx=()=>T[i++],isNum=t=>/^[\d.]/.test(t||''),isId=t=>/^[a-z_]/i.test(t||'');
 const expr=()=>{let v=term();while(pk()==='+'||pk()==='-'){const o=nx(),r=term();v=o==='+'?v+r:v-r}return v};
 const term=()=>{let v=unary();for(;;){const t=pk();if(t==='*'||t==='/'||t==='%'){nx();const r=unary();v=t==='*'?v*r:t==='/'?v/r:v%r}else if(t==='('||isNum(t)||isId(t)){v*=unary()}else return v}};
 const unary=()=>{if(pk()==='-'){nx();return-unary()}if(pk()==='+'){nx();return unary()}return power()};
 const power=()=>{const b=post();if(pk()==='^'){nx();return Math.pow(b,unary())}return b};
 const fact=n=>{if(n<0||n%1)throw Error('Factorial needs a whole number');let r=1;for(let k=2;k<=n;k++)r*=k;return r};
 const post=()=>{let v=prim();while(pk()==='!'){nx();v=fact(v)}return v};
 const prim=()=>{const t=nx();if(t==null)throw Error('Expression ended early');if(isNum(t))return parseFloat(t);if(t==='('){const v=expr();if(nx()!==')')throw Error('Missing )');return v}
  if(isId(t)){const k=t.toLowerCase();if(MFN[k]){if(nx()!=='(')throw Error(k+' needs (…)');const a=[];if(pk()!==')'){a.push(expr());while(pk()===','){nx();a.push(expr())}}if(nx()!==')')throw Error('Missing )');return MFN[k](...a)}const c=MCONST();if(k in c)return c[k];throw Error('Unknown name "'+t+'"')}throw Error('Unexpected "'+t+'"')};
 const v=expr();if(i<T.length)throw Error('Unexpected "'+T[i]+'"');return v}
const fmtNum=v=>!isFinite(v)?String(v):Math.abs(v)>=1e15||(Math.abs(v)<1e-9&&v!==0)?v.toExponential(8).replace(/\.?0+e/,'e'):String(+v.toPrecision(12));
function isMath(line){const s=line.trim();if(!s||!/[\d.]|\b(pi|tau|ans|phi|e)\b/i.test(s))return false;const w=s.split(/[\s(]/)[0].toLowerCase();if(CMDS[w]&&!/^\d/.test(w))return false;if(!/^[\d\s.+\-*/%^()!,×÷a-z_]+$/i.test(s))return false;const ids=s.match(/[a-z_]\w*/gi)||[],C=MCONST();return ids.every(x=>MFN[x.toLowerCase()]||x.toLowerCase() in C||/^e[+-]?\d/i.test(x))}

/* -- python (Pyodide, real CPython in WebAssembly) -- */
const PYV=['v0.29.5','v314.0.8'];
function pyWrite(s,c){let buf=(c==='e'?PENDC:PEND)+s;const parts=buf.split('\n');buf=parts.pop();parts.forEach(p=>tPush(p,c));if(c==='e')PENDC=buf;else PEND=buf;termPaint()}
const pyFlush=()=>{if(PEND){tPush(PEND);PEND=''}if(PENDC){tPush(PENDC,'e');PENDC=''}};
async function pyLoad(){if(PYC)return PYC;if(PYLOAD)return PYLOAD;PYLOAD=(async()=>{let err;for(const v of PYV){const base=`https://cdn.jsdelivr.net/pyodide/${v}/full/`;try{const m=await import(base+'pyodide.mjs');PY=await m.loadPyodide({indexURL:base,stdout:s=>pyWrite(s+'\n'),stderr:s=>pyWrite(s+'\n','e')});
  PYC=PY.pyimport('pyodide.console').PyodideConsole.callKwargs({stdout_callback:s=>pyWrite(s),stderr_callback:s=>pyWrite(s,'e')});PY.runPython('import sys');PYAW=PY.runPython('import builtins\nfrom pyodide.ffi import to_js\nasync def _astra_await(fut):\n    res = await fut\n    if res is not None:\n        builtins._ = res\n    return to_js([None if res is None else repr(res)], depth=1)\n_astra_await');PYC.globals.set('__name__','__main__');return PYC}catch(e){err=e;PY=null}}PYLOAD=null;throw err})();return PYLOAD}
async function pyStart(){TMODE.py=true;TMODE.cont=false;termPaint();if(PYC){tPush('Python session resumed · Ctrl+D to leave','d');termPaint();return}tPush('Starting Python… (first start downloads about 10 MB)','d');termPaint();
 try{await pyLoad();tPush(`Python ${PY.runPython('sys.version.split()[0]')} (Pyodide, WebAssembly) · Ctrl+D to leave · Tab completes`,'d');tPush('Type help(), or import math, statistics, json… numpy and pandas load on first import.','d')}catch(e){TMODE.py=false;tPush('! Python could not start here: '+(e&&e.message||e),'e')}termPaint()}
function pyExit(){if(!TMODE.py)return;try{PYC&&PYC.buffer.clear()}catch(e){}TMODE.py=false;TMODE.cont=false;tPush('Left Python. Your variables are kept for next time.','d');termPaint()}
async function pyLine(line){if(!PYC){tPush('! Python is still loading…','e');termPaint();return}tPush(tPrompt()+' '+line,'u');if(!TMODE.cont&&/^\s*(exit|quit)\s*(\(\s*\))?\s*$/.test(line)){pyExit();return}
 const fut=PYC.push(line);TMODE.cont=fut.syntax_check==='incomplete';termPaint();
 if(fut.syntax_check==='syntax-error'){pyFlush();tPush(String(fut.formatted_error||'SyntaxError').trimEnd(),'e');try{fut.destroy()}catch(x){}termPaint();return}
 if(fut.syntax_check==='incomplete'){try{fut.destroy()}catch(x){}return}
 let w=null;try{w=PYAW(fut);const[v]=await w;pyFlush();if(v!=null)tPush(String(v))}
 catch(e){pyFlush();let fe='';try{fe=fut.formatted_error||''}catch(x){}fe=String(fe||e.message||e);if(/SystemExit/.test(fe)){pyExit();return}tPush(fe.trimEnd(),'e')}finally{try{fut.destroy()}catch(x){}try{w&&w.destroy&&w.destroy()}catch(x){}termPaint()}}

/* -- run a line -- */
function runCmd(line){const raw=line;if(TMODE.py)return pyLine(raw);line=line.trim();if(!line)return;TH.push(line);THi=TH.length;
 if(isMath(line)){tPush('astra › '+line,'u');try{const v=calc(line);ANS=v;tPush('= '+fmtNum(v),'g')}catch(e){tPush('! '+e.message,'e')}Snd.key();termPaint();return}
 tPush('astra › '+line,'u');const[c,...a]=line.split(/\s+/),k=c.toLowerCase();if(k==='py'||k==='python'||k==='python3'){termPaint();pyStart();return}
 const f=CMDS[k];let out;try{out=f?f(a)||[]:[`! Command not found: ${c}. Type "help", or try math like 234+643.`]}catch(e){out=['! '+e.message]}termPaint();tType(out);log('Terminal: '+line,'cmd')}

/* -- goto -- */
const routeFind=q=>{q=(q||'').toLowerCase().trim();if(!q)return null;const R=Object.values(ROUTES),al={settings:'prefs',preferences:'prefs',home:'home',money:'budget',health:'whoop',news:'news',ai:'sharabazan',chat:'sharabazan',books:'reading',kb:'knowledge',notes:'notes',index:'intelligence'};if(al[q])return ROUTES[al[q]];return R.find(r=>r.id===q)||R.find(r=>r.t.toLowerCase()===q)||R.find(r=>r.id.startsWith(q))||R.find(r=>r.t.toLowerCase().startsWith(q))||R.find(r=>r.t.toLowerCase().includes(q)||r.id.includes(q))};
CMDS.goto=a=>{if(!a.length)return['Sections: '+Object.keys(ROUTES).join(', ')];const r=routeFind(a.join(' '));if(!r)return['! No section called "'+a.join(' ')+'". Press Tab to complete, or type goto for the list.'];location.hash=r.id;return['→ '+r.t]};
CMDS.go=CMDS.goto;CMDS.cd=CMDS.goto;
CMDS.calc=a=>{try{const v=calc(a.join(' '));ANS=v;return['= '+fmtNum(v)]}catch(e){return['! '+e.message]}};
CMDS.help=(h=>()=>[...h(),'','  234+643, sqrt(2)*pi, 2^10, 5!   math right in the prompt (ans = last result)','  goto <section>      jump anywhere (Tab completes the name)','  py                  real Python 3 · Ctrl+D to leave','  Tab                 accept the grey suggestion · Tab twice lists options','  `                   open or close this console from anywhere'])(CMDS.help);

/* -- ghost suggestions -- */
const cpfx=a=>{if(!a.length)return'';let p=a[0];for(const s of a)while(!s.toLowerCase().startsWith(p.toLowerCase()))p=p.slice(0,-1);return p};
function tCands(v){if(TMODE.py){if(!PYC||!v||/\s$/.test(v))return[];try{const r=PYC.complete(v),[L,st]=r.toJs();r.destroy&&r.destroy();return L.filter(x=>!x.startsWith('_')||v.slice(st).startsWith('_')).map(x=>v.slice(0,st)+x)}catch(e){return[]}}
 const lv=v.toLowerCase();if(!v)return[];const m=lv.match(/^(goto|go|cd|theme|sound|hum|ask)\s+(.*)$/);
 if(m){const arg=m[2],pre=v.slice(0,v.length-arg.length);let opts=m[1]==='theme'?SKINS.map(s=>s[0]):m[1]==='sound'||m[1]==='hum'?['on','off']:m[1]==='ask'?[]:Object.keys(ROUTES);return opts.filter(o=>o.startsWith(arg.toLowerCase())).map(o=>pre+o)}
 const hist=[...new Set(TH.slice().reverse())].filter(h=>h.toLowerCase().startsWith(lv)&&h.length>v.length);if(hist.length)return[hist[0]];
 if(/\s/.test(v)||isMath(v))return[];return[...new Set([...Object.keys(CMDS),'py'])].filter(k=>k.startsWith(lv)).sort().map(k=>k+(['goto','theme','note','task','goal','idea','ask','focus','spend','earn','eat','weight','read','kb','train'].includes(k)?' ':''))}
function ghost(inp){const g=inp.parentNode.querySelector(".tgh");if(!g)return'';const v=inp.value,C=tCands(v),p=C.length===1?C[0]:cpfx(C),rest=p.length>v.length&&p.toLowerCase().startsWith(v.toLowerCase())?p.slice(v.length):'';g.querySelector('.gv').textContent=v;g.querySelector('.gs').textContent=inp.selectionStart===v.length&&inp.scrollLeft<2?rest:'';inp._g=rest;inp._c=C;return rest}
let TABT=0;
document.addEventListener('input',e=>{if(e.target.matches&&e.target.matches('.term input'))ghost(e.target)});
document.addEventListener('keydown',e=>{const inp=e.target;if(!inp.matches||!inp.matches('.term input'))return;const k=e.key;
 if(k==='Tab'){e.preventDefault();ghost(inp);if(inp._g){inp.value+=inp._g;TABT=0}else if(inp._c&&inp._c.length>1){if(Date.now()-TABT<700){tPush(inp._c.map(c=>c.trim().split(/[\s.]/).pop()).join('   '),'d');termPaint()}TABT=Date.now()}Snd.key();ghost(inp);return}
 if(k==='ArrowRight'&&inp._g&&inp.selectionStart===inp.value.length){e.preventDefault();inp.value+=inp._g;ghost(inp);return}
 if((e.ctrlKey||e.metaKey)&&k.toLowerCase()==='d'){e.preventDefault();if(TMODE.py)pyExit();return}
 if(e.ctrlKey&&k.toLowerCase()==='c'&&!getSelection().toString()){if(TMODE.py){e.preventDefault();try{PYC&&PYC.buffer.clear()}catch(x){}TMODE.cont=false;tPush(tPrompt()+' '+inp.value+'^C','u');tPush('KeyboardInterrupt','e');inp.value='';termPaint();ghost(inp)}return}
 if(e.ctrlKey&&k.toLowerCase()==='l'){e.preventDefault();TERM.length=0;termPaint();return}
 if(k==='ArrowUp'&&TH.length){THi=Math.max(0,THi-1);inp.value=TH[THi];e.preventDefault();ghost(inp)}else if(k==='ArrowDown'){THi=Math.min(TH.length,THi+1);inp.value=TH[THi]||'';e.preventDefault();ghost(inp)}else if(k.length===1)Snd.key()});
document.addEventListener('selectionchange',()=>{const a=document.activeElement;if(a&&a.matches&&a.matches('.term input'))ghost(a)});

/* -- drop-down console, anywhere, toggled with ` -- */
const QC=Object.assign({x:null,y:70,w:720,h:380},store.get('astra.qcon')||{});
function qconBuild(){let q=$('#qcon');if(q)return q;q=document.createElement('div');q.id='qcon';q.className='qcon';q.hidden=true;q.innerHTML=`<div class="qbar"><span class="qdot"></span><b>Console</b><small class="dim">\` toggles · Tab completes · py for Python</small><span class="sp"></span><button class="x" data-act="qclose" aria-label="Close console">${I('M6 6l12 12M18 6L6 18')}</button></div>${termHtml(1).replace('class="term full"','class="term qterm"')}`;document.body.append(q);
 const place=()=>{const W=innerWidth,H=innerHeight;QC.w=Math.min(Math.max(360,QC.w),W-16);QC.h=Math.min(Math.max(180,QC.h),H-16);if(QC.x==null)QC.x=(W-QC.w)/2;QC.x=Math.min(Math.max(8,QC.x),W-QC.w-8);QC.y=Math.min(Math.max(8,QC.y),H-60);Object.assign(q.style,{left:QC.x+'px',top:QC.y+'px',width:QC.w+'px',height:QC.h+'px'})};place();addEventListener('resize',place);
 new ResizeObserver(()=>{if(q.hidden)return;QC.w=q.offsetWidth;QC.h=q.offsetHeight;store.set('astra.qcon',QC)}).observe(q);
 $('.qbar',q).addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;const sx=e.clientX-QC.x,sy=e.clientY-QC.y;q.classList.add('drag');const mv=ev=>{QC.x=ev.clientX-sx;QC.y=ev.clientY-sy;place()},up=()=>{q.classList.remove('drag');removeEventListener('pointermove',mv);removeEventListener('pointerup',up);store.set('astra.qcon',QC)};addEventListener('pointermove',mv);addEventListener('pointerup',up)});
 return q}
function qcon(on){const q=qconBuild();on=on==null?q.hidden:on;if(on){q.hidden=false;termPaint();requestAnimationFrame(()=>{q.classList.add('show');const i=$('input',q);i.focus();ghost(i)});Snd.ok()}else{q.classList.remove('show');setTimeout(()=>{if(!q.classList.contains('show'))q.hidden=true},180);Snd.click();document.activeElement&&q.contains(document.activeElement)&&document.activeElement.blur()}}
ACT.qclose=()=>qcon(false);ACT.qcon=()=>qcon();
addEventListener('keydown',e=>{if(e.code!=='Backquote'||e.ctrlKey||e.metaKey||e.altKey)return;const t=e.target,inQ=t.closest&&t.closest('#qcon');if(!inQ&&t.matches&&t.matches('input,textarea,select,[contenteditable],[contenteditable] *'))return;e.preventDefault();qcon()},true);
addEventListener('keydown',e=>{if(e.key==='Escape'&&e.target.closest&&e.target.closest('#qcon'))qcon(false)});
