/* سين جيم – لعب عبر الجوالات. المضيف يدير الأسئلة والنقاط من جهازه، واللاعب لا يكتب إلا اسمه وإجابته */
const $=(s,r=document)=>r.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n||0).toLocaleString('en-US'),vals=o=>o?Object.values(o):[],wait=ms=>new Promise(r=>setTimeout(r,ms));
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const nameKey=s=>String(s).normalize('NFKC').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
const digits=s=>String(s).replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632).replace(/[۰-۹]/g,d=>d.charCodeAt(0)-1776).replace(/\D/g,'');
const LS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch{return d}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const DEMO=!!self.DEMO,SFX=new URLSearchParams(location.search).get('p')||'',KEY=k=>'mp.'+k+SFX; // ?p= للتجربة بعدة لاعبين في متصفح واحد
const RANKS=[[0,'مبتدئ'],[5000,'هاوٍ'],[15000,'متمرّس'],[40000,'خبير'],[80000,'عبقري'],[150000,'أسطورة']];
const SHAPE=['<path d="M50 8L96 90H4z"/>','<path d="M50 3L97 50 50 97 3 50z"/>','<circle cx="50" cy="50" r="44"/>','<rect x="9" y="9" width="82" height="82" rx="10"/>'].map(p=>`<svg viewBox="0 0 100 100" aria-hidden="true">${p}</svg>`),SHN=['المثلث الأحمر','المعين الأزرق','الدائرة الصفراء','المربع الأخضر'];
const REV=6000,BOARD=5000,LEAD=3000,GRACE=800;
const ERR={'auth/invalid-email':'البريد غير صحيح','auth/weak-password':'كلمة المرور 6 أحرف على الأقل','auth/email-already-in-use':'هذا البريد مسجّل، اختر «دخول»','auth/credential-already-in-use':'هذا البريد مسجّل، اختر «دخول»','auth/invalid-credential':'البريد أو كلمة المرور غير صحيحة','auth/wrong-password':'البريد أو كلمة المرور غير صحيحة','auth/user-not-found':'البريد أو كلمة المرور غير صحيحة','auth/too-many-requests':'محاولات كثيرة، انتظر قليلاً','local/reset':'استعادة كلمة المرور تعمل في الموقع بعد ربطه'};
let toastT;const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),3200)};
const say=e=>toast(ERR[e?.code]||'تعذّر الاتصال، حاول مرة أخرى');
const confirmBox=(t,yes)=>new Promise(ok=>{const d=$('#dlg');d.innerHTML=`<form method="dialog"><h2>${esc(t)}</h2><div class="row"><button class="btn p" value="y">${esc(yes)}</button><button class="btn" value="n">رجوع</button></div></form>`;d.returnValue='';d.onclose=()=>ok(d.returnValue==='y');d.showModal()});
let ac;const beep=(f,d=.12,at=0)=>{if(!me.sound)return;try{ac??=new (self.AudioContext||self.webkitAudioContext)();ac.resume();const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+at;o.frequency.value=f;g.gain.setValueAtTime(.14,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d)}catch{}};
const chime=k=>k==='ok'?[660,880].forEach((f,i)=>beep(f,.2,i*.12)):k==='no'?beep(180,.35):[523,659,784,1047].forEach((f,i)=>beep(f,.25,i*.13));

let db,scr='home',stats={},me=LS.get(KEY('me'),{name:'',av:AVATARS[Math.floor(Math.random()*AVATARS.length)][0],sound:true}),setup=LS.get(KEY('setup'),{mode:'phones',n:10,sec:20,lvl:0,cats:[]}),pre='';setup.cats=setup.cats.filter(c=>CATS.some(x=>x.id===c)); // فئة محفوظة حُذفت من اللعبة
me.av=avId(me.av);const saveMe=()=>LS.set(KEY('me'),me),now=()=>db.now();
const ensure=async()=>{if(!db.user)await db.guest();return db.user.uid};
const loadStats=async()=>{stats={};if(!db.user)return;try{stats=await db.get('users/'+db.user.uid)||{}}catch{}};
const rank=t=>{let i=0;while(RANKS[i+1]&&t>=RANKS[i+1][0])i++;return{i,name:RANKS[i][1],next:RANKS[i+1]}};
const baseUrl=()=>new URL('./',document.baseURI).href;

/* ============ الغرفة ============ */
let R=null; // {id,pub,players,host,mine,ans}
const isHost=()=>!!R&&R.host,meIn=()=>R?.players?.[db.user?.uid];
function enter(id,host){
 leaveSubs();R={id,host,pub:null,players:null,mine:{},off:[],first:true};LS.set(KEY('room'),{id,host});const uid=db.user.uid,p='rooms/'+id;
 const upd=()=>{if(!R||R.id!==id||!R.pub)return;draw()};
 R.off.push(db.on(p+'/pub',v=>{if(!R||R.id!==id)return;if(!v){if(!R.first||!host){toast('انتهت الغرفة');exit()}return}R.first=false;const same=R.pub?.gid;if(same&&same!==v.gid)R.mine={},R.saved=null;R.pub=v;if(host)Host.kick();if(v.state==='q')loadMine();upd()}));
 R.off.push(db.on(p+'/players',v=>{if(!R||R.id!==id)return;const had=R.players?.[uid];R.players=v||{};if(had&&!R.players[uid]&&!R.leaving&&!(R.host)){toast('أخرجك المضيف من الغرفة');exit();return}upd()}));
 R.off.push(db.online(on=>{$('#net').hidden=on;if(on&&R?.id===id){if(host){db.update({[p+'/pub/hon']:true}).catch(()=>{});db.gone(p+'/pub/hon',false)}if(R.join){db.update({[p+`/players/${uid}/on`]:true}).catch(()=>{});db.gone(p+`/players/${uid}/on`,false)}}}));
 if(host)Host.start();awake();scr='room';shown='';
}
const loadMine=async()=>{const k=R.pub.q?.k;if(!R.join||k==null||R.mine[k])return;try{const a=await db.get(`rooms/${R.id}/answers/${k}/${db.user.uid}`);if(a&&R&&!R.mine[k]){R.mine[k]=a;draw(1)}}catch{}};
function leaveSubs(){if(!R)return;R.off.forEach(f=>f());Host.stop();R=null}
function exit(){leaveSubs();LS.set(KEY('room'),null);LS.set(KEY('host'),null);lock?.release?.().catch(()=>{});lock=null;try{history.replaceState(null,'',location.pathname+(SFX?'?p='+SFX:''))}catch{}go('home');loadStats().then(()=>scr==='home'&&draw(1))}
let lock;const awake=async()=>{try{lock=await navigator.wakeLock?.request('screen')}catch{}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&R)awake()});

async function join(id,asHost){ // تسجيل الاسم واللاعب معاً، فلا يتكرر اسم
 const uid=await ensure(),p='rooms/'+id;let pub;try{pub=await db.get(p+'/pub')}catch(e){return say(e)}
 if(!pub)return toast('لا توجد غرفة بهذا الرقم');
 const pls=await db.get(p+'/players')||{};
 if(!pls[uid]){
  if(await db.get(`${p}/kicked/${uid}`))return toast('أخرجك المضيف من هذه الغرفة');
  if(pub.state!=='lobby')return toast(pub.state==='end'?'انتهت لعبة هذه الغرفة':'بدأت اللعبة في هذه الغرفة، انتظر الجولة القادمة');
  if(Object.keys(pls).length>=40)return toast('الغرفة ممتلئة');
  const nk=nameKey(me.name);if(!nk)return toast('اكتب اسماً بحروف أو أرقام');
  if(vals(pls).some(x=>nameKey(x.name)===nk))return toast('هذا الاسم مستعمل في الغرفة، اختر اسماً آخر');
  try{await db.update({[`${p}/names/${nk}`]:uid,[`${p}/players/${uid}`]:{name:me.name,av:me.av,on:true}})}catch{return toast('تعذّر الدخول، قد يكون الاسم مستعملاً أو بدأت اللعبة')}
 }
 if(asHost)return true;enter(id,pub.host===uid);R.join=true;db.update({[`${p}/players/${uid}/on`]:true}).catch(()=>{});db.gone(`${p}/players/${uid}/on`,false);return true}

/* ============ الأسئلة ============ */
const usedSet=()=>new Set(LS.get('seenjeem.used',[])); // نفس سجل لعبة الفريقين على هذا الجهاز
let cloudUsed=new Set();const loadUsed=async()=>{cloudUsed=new Set();if(db.user)try{cloudUsed=new Set(Object.keys(await db.get('used/'+db.user.uid)||{}))}catch{}};
const markUsed=id=>{LS.set('seenjeem.used',[...usedSet().add(id)]);if(db.user&&!cloudUsed.has(id)){cloudUsed.add(id);db.update({[`used/${db.user.uid}/${id}`]:true}).catch(()=>{})}};
async function pick(){ // يوزّع الأسئلة على الفئات بالتساوي، وغير المستعمل أولاً
 const ids=setup.cats.length?setup.cats:CATS.map(c=>c.id),used=new Set([...usedSet(),...cloudUsed]),order=[];while(order.length<setup.n)order.push(...shuffle(ids));
 const need=[...new Set(order.slice(0,Math.max(setup.n*2,ids.length)))],bank={};await Promise.all(need.map(async c=>{for(let k=0;k<3&&!bank[c];k++)try{const r=await fetch(`q/${c}.json`);if(r.ok)bank[c]=await r.json()}catch{await wait(400)}}));
 if(!Object.keys(bank).length)throw Error('bank');const out=[],took=new Set();let repeat=0;
 for(let pass=0;pass<2&&out.length<setup.n;pass++)for(let t=0;t<order.length*3&&out.length<setup.n;t++){const c=order[t%order.length],b=bank[c];if(!b)continue;
  const pool=b.filter(q=>(!setup.lvl||q.p===setup.lvl)&&!took.has(q.i)&&(pass||!used.has(q.i)));if(!pool.length)continue;const q=pool[Math.floor(Math.random()*pool.length)];took.add(q.i);if(pass)repeat++;
  let o=q.o;if(c==='country'){const rg={};b.forEach(x=>{const m=vals(x.h).join(' ').match(/أوروب|آسيا|أفريقي|إفريقي|أمريكا/);if(m)rg[x.o[0]]??=m[0].replace('إ','أ')});const al=shuffle([...new Set(b.map(x=>x.o[0]))].filter(x=>x!==q.o[0])),g=rg[q.o[0]];o=[q.o[0],...(g?[...al.filter(x=>rg[x]===g),...al.filter(x=>rg[x]!==g)]:al).slice(0,3)]} // خيارات من القارة نفسها
  const s=c==='truefalse'?[...o].sort((a,b)=>(b==='صح')-(a==='صح')):shuffle(o);out.push({...q,c,o:s,r:s.indexOf(q.o[0])})}
 return{list:setup.lvl?out:out.sort((a,b)=>a.p-b.p),repeat}}

/* ============ المضيف ============ */
const Host={
 s:null,iv:0,busy:false,
 save(){LS.set(KEY('host'),this.s)},
 async create(){const uid=await ensure();await loadUsed();
  for(let t=0;t<12;t++){const id=String(1000+Math.floor(Math.random()*9000));try{if(await db.get(`rooms/${id}/pub`)&&t<8)continue;await db.update({['rooms/'+id]:{pub:{host:uid,at:TS,state:'lobby',mode:setup.mode,gid:Math.random().toString(36).slice(2,12),hon:true}}})}catch{continue}
   this.s={id,sc:{},right:{}};this.save();if(setup.mode==='phones'&&!await join(id,true)){await db.update({['rooms/'+id]:null}).catch(()=>{});return}
   enter(id,true);if(setup.mode==='phones')R.join=true,db.gone(`rooms/${id}/players/${uid}/on`,false);return}
  toast('تعذّر فتح غرفة، حاول مرة أخرى')},
 start(){this.s??=LS.get(KEY('host'),null);if(this.s?.id!==R.id)this.s={id:R.id,sc:{},right:{}};clearInterval(this.iv);this.iv=setInterval(()=>this.tick(),200)},
 stop(){clearInterval(this.iv);this.off?.();this.off=null;this.k=null;this.s=null},
 up(o){const x={};for(const k in o)x[`rooms/${R.id}/pub/${k}`]=o[k]===undefined?null:JSON.parse(JSON.stringify(o[k]));return db.update(x)},
 kick(){const q=R.pub.q,k=R.pub.state==='q'?q?.k:null;if(k===this.k)return;this.off?.();this.off=null;this.ans={};this.k=k;if(k!=null)this.off=db.on(`rooms/${R.id}/answers/${k}`,v=>{this.ans=v||{};const n=Object.keys(this.ans).length;if(n!==this.n){this.n=n;this.up({done:n}).catch(()=>{})}})},
 async begin(){if(this.busy)return;if(!Object.keys(R.players||{}).length)return toast('انتظر دخول لاعب واحد على الأقل');this.busy=true;toast('نحضّر الأسئلة…');
  try{const {list,repeat}=await pick();if(!list.length){toast('لا توجد أسئلة بهذا الاختيار');return}if(repeat)toast(`انتهى الجديد في اختيارك، فأعدنا ${repeat} سؤالاً`);Object.assign(this.s,{list,i:0,sc:{},right:{},gid:R.pub.gid});this.save();await this.ask()}catch(e){toast('تعذّر تحميل الأسئلة، تأكد من الإنترنت')}finally{this.busy=false}},
 async ask(){const s=this.s,q=s.list[s.i],ph=R.pub.mode==='phones',o={k:'q'+s.i,n:s.i+1,of:s.list.length,start:now()+LEAD,limit:setup.sec*1000,p:q.p,c:q.c,cnt:q.o.length};
  if(ph)Object.assign(o,{t:q.t,o:q.o,im:q.im,h:q.h,fx:q.fx,fo:q.fo});this.n=0;markUsed(q.i);await this.up({state:'q',q:o,rev:null,done:0,until:null,pause:null})},
 async reveal(){const s=this.s,q=s.list[s.i],Q=R.pub.q,cnt=[0,0,0,0],last={};
  for(const u in R.players){const a=this.ans[u];last[u]=0;if(!a)continue;cnt[a.c]++;if(a.c===q.r){const t=Math.min(1,Math.max(0,(a.t-Q.start)/Q.limit));last[u]=Math.round(q.p*(1-t/2));s.right[u]=(s.right[u]||0)+1}}
  if(s.did!==s.i){s.did=s.i;for(const u in last)s.sc[u]=(s.sc[u]||0)+last[u]}this.save();
  await this.up({state:'rev',rev:{r:q.r,cnt,a:q.a||q.o[q.r]},sc:s.sc,right:s.right,last,until:now()+REV})},
 async next(){const s=this.s;if(s.i+1>=s.list.length)return this.up({state:'end',until:null});s.i++;this.save();await this.ask()},
 async tick(force){if(!R?.pub||this.busy||!this.s)return;const p=R.pub,t=now();if(p.state==='lobby'||p.state==='end'||(p.pause&&!force))return;if(!this.s.list)return;let f;
  if(p.state==='q'){if(p.q.k!==this.k)return;const on=Object.entries(R.players||{}).filter(([,x])=>x.on),all=on.length&&on.every(([u])=>this.ans[u]);if(force||t>p.q.start+p.q.limit+GRACE||(all&&t>p.q.start+600))f=()=>this.reveal()}
  else if(force||t>p.until)f=p.state==='rev'?()=>this.s.i+1>=this.s.list.length?this.next():this.up({state:'board',until:now()+BOARD}):()=>this.next();
  if(!f)return;this.busy=true;try{await f()}catch{await wait(800)}finally{this.busy=false}},
 async again(){const gid=Math.random().toString(36).slice(2,12);this.s={id:R.id,sc:{},right:{}};this.save();const base=`rooms/${R.id}/`;await db.update({[base+'answers']:null,[base+'pub']:{host:db.user.uid,at:TS,state:'lobby',mode:R.pub.mode,gid,hon:true}})}
};
async function saveResult(){ // كل لاعب يحفظ نتيجته في ملفه مرة واحدة
 const p=R.pub,u=db.user.uid;if(!R.join||R.saved===p.gid||p.sc?.[u]==null)return;R.saved=p.gid;const list=order(),my=p.sc[u];
 try{const o=await db.get('users/'+u)||{};if(o.last===p.gid)return;await db.update({['users/'+u]:{name:me.name,av:me.av,games:(o.games||0)+1,wins:(o.wins||0)+(my>0&&list.length>1&&my===list[0].sc?1:0),total:(o.total||0)+my,best:Math.max(o.best||0,my),right:(o.right||0)+(p.right?.[u]||0),last:p.gid}});await loadStats();draw(1)}catch{}}
const order=()=>Object.entries(R.players||{}).map(([u,x])=>({u,...x,sc:R.pub.sc?.[u]||0,last:R.pub.last?.[u]||0})).sort((a,b)=>b.sc-a.sc||a.name.localeCompare(b.name,'ar'));

/* ============ الشاشات ============ */
const LOGO='<svg viewBox="0 0 100 76" aria-hidden="true"><path d="M4 70L32 8l28 62z" fill="#7dd3c8"/><path d="M40 8h56L68 70z" fill="#0b2545"/></svg>';
const seg=(k,list)=>`<div class="seg">${list.map(([v,t])=>`<button data-a="set" data-k="${k}" data-v="${v}" aria-pressed="${setup[k]===v}">${t}</button>`).join('')}</div>`;
const nameCard=()=>`<div class="card"><label>اسمك في اللعبة<input class="inp" id="nm" maxlength="16" autocomplete="nickname" placeholder="مثال: فهد" value="${esc(me.name)}"></label><div class="avs" role="group" aria-label="اختر صورتك">${AVATARS.map(a=>`<button class="av" data-a="av" data-v="${a[0]}" aria-pressed="${me.av===a[0]}" aria-label="${a[1]}">${a[2]}</button>`).join('')}</div></div>`;
const board=(n=99)=>`<ol class="brd">${order().slice(0,n).map((x,i)=>`<li class="${x.u===db.user.uid&&R.join?'me':''}"><span class="n">${i+1}</span>${avSvg(x.av)}<span class="nm">${esc(x.name)}</span>${x.last?`<bdi class="g" dir="ltr">+${fmt(x.last)}</bdi>`:''}<span class="sc">${fmt(x.sc)}</span></li>`).join('')}</ol>`;
const V={
 home:()=>`<div class="w"><div class="hero">${LOGO}<h1>سين جيم</h1><p class="muted">افتح غرفة، أعطِ أصحابك رقمها، وكل واحد يلعب من جواله</p></div>${nameCard()}
  <button class="btn p x" data-a="setup">🎮 إنشاء غرفة</button>${DEMO?'':'<button class="btn t x" data-a="joinscr">🔢 دخول غرفة</button>'}
  ${DEMO?'<p class="say muted">هذه معاينة: افتح غرفة وسيدخلها 3 لاعبين تجريبيين لتشاهد اللعبة كاملة</p>':''}<div class="row"><button class="btn" data-a="prof">👤 ${db.user&&!db.user.guest?'ملفي':'حسابي'}</button>${DEMO?'':'<a class="btn" href="game/index.html">👥 لعبة الفريقين</a>'}</div>${stats.games?`<p class="say muted">${rank(stats.total).name} · ${fmt(stats.total)} نقطة · ${fmt(stats.wins)} فوز</p>`:''}</div>`,
 join:()=>`<div class="w"><div class="top"><h1>دخول غرفة</h1><button class="btn s" data-a="home">رجوع</button></div><form id="jf" class="w" style="padding:0"><div class="card"><label>رقم الغرفة<input class="inp code" id="cd" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="0000" value="${esc(pre)}"></label></div>${nameCard()}<button class="btn p x">دخول</button></form></div>`,
 setup:()=>{const n=setup.cats.length;return `<div class="w big"><div class="top"><h1>غرفة جديدة</h1><button class="btn s" data-a="home">رجوع</button></div>
  <div class="card"><h2>طريقة العرض</h2><div class="modes"><button data-a="set" data-k="mode" data-v="phones" aria-pressed="${setup.mode==='phones'}"><i>📱</i><b>بدون تلفاز</b><span class="muted">السؤال على كل جوال، وأنت تلعب معهم</span></button><button data-a="set" data-k="mode" data-v="tv" aria-pressed="${setup.mode==='tv'}"><i>📺</i><b>مع شاشة كبيرة</b><span class="muted">السؤال هنا فقط، والجوالات أزرار</span></button></div></div>
  <div class="card"><h2>عدد الأسئلة</h2>${seg('n',[[5,'5'],[10,'10'],[15,'15'],[20,'20'],[30,'30']])}<h2>وقت السؤال بالثواني</h2>${seg('sec',[[10,'10'],[15,'15'],[20,'20'],[30,'30']])}<h2>الصعوبة</h2>${seg('lvl',[[0,'منوّع'],[200,'سهل'],[400,'متوسط'],[600,'صعب']])}</div>
  <div class="card"><div class="top"><h2>الفئات: ${n?n+' مختارة':'كلها'}</h2>${n?'<button class="btn s" data-a="allcats">كل الفئات</button>':''}</div><div class="cats">${CATS.map(c=>`<button data-a="cat" data-v="${c.id}" aria-pressed="${setup.cats.includes(c.id)}"><span>${c.em}</span>${esc(c.name)}</button>`).join('')}</div></div>
  <button class="btn p x" data-a="create">فتح الغرفة</button>${DEMO?'':`<label class="btn s">استيراد سجل الأسئلة السابقة حتى لا تتكرر<input type="file" id="imp" accept=".json" hidden></label>`}</div>`},
 prof(){const u=db.user,t=stats.total||0,k=rank(t),reg=u&&!u.guest;return `<div class="w"><div class="top"><h1>${reg?'ملفي':'حسابي'}</h1><button class="btn s" data-a="home">رجوع</button></div>
  <div class="card"><div class="top"><h2 class="who">${avSvg(me.av)}${esc(me.name||'لاعب')}</h2><b>${k.name}</b></div><div class="prog"><i style="width:${k.next?Math.round((t-RANKS[k.i][0])/(k.next[0]-RANKS[k.i][0])*100):100}%"></i></div><p class="muted">${k.next?`بقي ${fmt(k.next[0]-t)} نقطة لمستوى «${k.next[1]}»`:'وصلت لأعلى مستوى'}</p>
  <div class="st"><div><b>${fmt(stats.wins)}</b>فوز</div><div><b>${fmt(stats.games)}</b>لعبة</div><div><b>${fmt(t)}</b>نقطة</div><div><b>${fmt(stats.best)}</b>أعلى نتيجة</div><div><b>${fmt(stats.right)}</b>إجابة صحيحة</div><div><b>${stats.games?Math.round((stats.wins||0)/stats.games*100):0}%</b>نسبة الفوز</div></div></div>
  ${DEMO?'':reg?`<div class="card"><p>دخلت بحساب <bdi>${esc(u.email)}</bdi></p><button class="btn" data-a="out">خروج من الحساب</button></div>`:`<form id="af" class="card"><h2>احفظ إحصائياتك بحساب</h2><p class="muted">الضيف تُحفظ إحصائياته على هذا الجهاز فقط. الحساب يفتحها من أي جهاز.</p><label>البريد<input class="inp" type="email" id="em" autocomplete="email" dir="ltr" required></label><label>كلمة المرور<input class="inp" type="password" id="pw" autocomplete="current-password" dir="ltr" minlength="6" required></label><div class="row"><button class="btn p" value="up">حساب جديد</button><button class="btn" value="in">دخول</button></div><button type="button" class="btn s" data-a="reset">نسيت كلمة المرور</button></form>`}
  <button class="btn" data-a="snd">${me.sound?'🔊 الصوت يعمل':'🔇 الصوت مغلق'}</button></div>`},
 lobby(){const l=Object.entries(R.players||{}),h=isHost(),link=baseUrl()+'?r='+R.id;return `<div class="bar"><b>${R.pub.mode==='tv'?'📺 مع شاشة كبيرة':'📱 بدون تلفاز'}</b><button class="btn s" data-a="leave">خروج</button></div><div class="w big"><div class="lob"><div class="card"><p class="say">رقم الغرفة</p><div class="code">${R.id}</div>${h&&!DEMO?qrSvg(link)+`<button class="btn t" data-a="share">مشاركة الرابط والرقم</button>`:''}</div>
  <div class="card"><h2 style="text-align:center">اللاعبون: ${l.length}</h2><ul class="pl">${l.map(([u,x])=>`<li class="${x.on?'':'off'}">${avSvg(x.av)}${esc(x.name)}${u===R.pub.host?' 👑':''}${h&&u!==db.user.uid?`<button data-a="kick" data-v="${esc(u)}" aria-label="إخراج ${esc(x.name)}">✕</button>`:''}</li>`).join('')}</ul>${l.length?'':'<p class="say muted">بانتظار دخول اللاعبين…</p>'}
  ${h?`<button class="btn p x" data-a="begin" ${l.length?'':'disabled'}>ابدأ اللعبة</button>`:`<p class="say">${R.pub.hon===false?'المضيف غير متصل الآن…':'أنت داخل الغرفة ✔ بانتظار المضيف ليبدأ'}</p>`}</div></div></div>`},
 bar(){const h=isHost(),q=R.pub.q;return `<div class="bar"><b>سؤال ${q.n} من ${q.of}</b><div class="grp">${h?`<button class="btn s" data-a="pause">${R.pub.pause?'▶ إكمال':'⏸'}</button><button class="btn s" data-a="skip">التالي</button>`:''}<button class="btn s" data-a="leave">خروج</button></div></div>`},
 play(){const p=R.pub,q=p.q,h=isHost(),rev=p.state==='rev',tv=p.mode==='tv',full=!tv||h,src=full?(tv?Host.s?.list?.[q.n-1]||{}:q):{},cat=CATS.find(c=>c.id===q.c)||{},mine=R.mine[q.k],r=p.rev,uid=db.user.uid,cd=q.start-(p.pause||now());
  if(!rev&&cd>0)return this.bar()+`<div class="cnt"><h2>${cat.em||''} ${esc(cat.name)} · ${q.p} نقطة</h2><b id="cd3">${Math.ceil(cd/1000)}</b><p class="muted">${tv&&!h?'السؤال سيظهر على الشاشة الكبيرة':'استعد…'}</p></div>`;
  const opts=vals(src.o),cls=i=>rev?(i===r.r?'':'dim'):mine&&mine.c!==i?'dim':'',can=R.join&&!mine&&!rev,tag=R.join?'button':'div';
  const oh=[...Array(q.cnt)].map((_,i)=>`<${tag} class="o o${i} ${cls(i)} ${mine?.c===i?'sel':''}" ${tag==='button'?`data-a="ans" data-v="${i}" ${can?'':'disabled'} aria-label="${esc(full?opts[i]:SHN[i])}"`:''}>${SHAPE[i]}${full?`<span>${esc(opts[i])}</span>`:''}${rev&&full?`<em>${r.cnt?.[i]||0} 👤</em>`:''}</${tag}>`).join('');
  const im=src.im?`<div class="pic"><img id="pic" src="${esc(src.im)}" alt="صورة السؤال" ${!rev&&src.fx?`data-fx="${src.fx}" style="transform-origin:${esc(src.fo||'50% 50%')}"`:''}></div>`:'';
  const got=p.last?.[uid]||0,verd=rev&&R.join?`<div class="verd ${!mine?'':mine.c===r.r?'ok':'no'}">${!mine?'لم تُجب هذه المرة':mine.c===r.r?`✔ صحيح <bdi dir="ltr">+${fmt(got)}</bdi>`:'✖ إجابة خاطئة'}</div>`:'';
  return this.bar()+`<div class="play ${tv&&h?'tv':''}"><div class="meta"><span>${cat.em||''} ${esc(cat.name)}<br><span class="muted">${q.p} نقطة</span></span><span class="muted" id="dn">${p.done||0} أجابوا</span>${rev?'':`<div class="ring" id="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45"/><circle class="f" cx="50" cy="50" r="45"/></svg><span>${Math.ceil(q.limit/1000)}</span></div>`}</div>
  ${full?`<div class="q">${im}<div>${esc(src.t)}</div>${src.h?`<ul>${vals(src.h).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}</div>`:''}<div class="opts ${full?'':'pad'}">${oh}</div>${verd}${rev?`<p class="say">الإجابة: ${esc(r.a)}</p>`:`<p class="say" id="say">${p.pause?'⏸ أوقف المضيف اللعبة مؤقتاً':mine?'وصلت إجابتك ✔':can?(full?'':'اختر الشكل المطابق للشاشة'):''}</p>`}</div>`},
 board(){const l=order(),i=l.findIndex(x=>x.u===db.user.uid);return this.bar()+`<div class="play ${isHost()&&R.pub.mode==='tv'?'tv':''}"><h1 style="text-align:center">الترتيب</h1>${R.join&&i>=0?`<p class="say">أنت في المركز ${i+1}${i?`، بينك وبين ${esc(l[i-1].name)} ${fmt(l[i-1].sc-l[i].sc)} نقطة`:''}</p>`:''}${board(8)}</div>`},
 end(){const l=order(),t=[l[1],l[0],l[2]],c=[2,1,3];return `<div class="bar"><b>انتهت اللعبة</b><button class="btn s" data-a="leave">خروج</button></div><div class="w big"><h1 style="text-align:center">🏆 ${l.length&&l[0].sc?l.filter(x=>x.sc===l[0].sc).length>1?'تعادل في الصدارة':'الفائز '+esc(l[0].name):'لا فائز هذه المرة'}</h1><div class="pod">${t.map((x,i)=>x?`<div class="p${c[i]}"><i>${avSvg(x.av)}</i>${esc(x.name)}<u>${c[i]}</u></div>`:'').join('')}</div>${board()}${isHost()?'<button class="btn p x" data-a="again">لعبة جديدة بنفس الغرفة</button>':'<p class="say muted">ابقَ هنا إذا أراد المضيف لعبة جديدة</p>'}</div>`}
};
let shown='';
function draw(force){
 const a=$('#app');
 if(scr!=='room'||!R?.pub){if(scr==='room')return;a.innerHTML=V[scr]();return}
 const p=R.pub,uid=db.user.uid,st=p.state,pre3=st==='q'&&p.q.start>(p.pause||now()),key=[st,p.gid,p.q?.k,pre3,p.pause,st==='lobby'||st==='end'||st==='board'?JSON.stringify([R.players,p.sc,p.hon]):'',R.mine[p.q?.k]?.c].join('|');
 if(!force&&key===shown){const d=$('#dn');if(d)d.textContent=(p.done||0)+' أجابوا';return}
 const ph=[st,p.gid,p.q?.k].join('|');if(ph!==draw.ph){draw.ph=ph;const mi=R.mine[p.q?.k];if(st==='rev'&&R.join)chime(mi&&mi.c===p.rev.r?'ok':'no');if(st==='end'){chime('win');saveResult()}if(st!=='rev')scrollTo(0,0)}
 shown=key;a.innerHTML=st==='q'||st==='rev'?V.play():V[st]();lastS=-1;frame()}
let lastS=-1;
function frame(){ // العداد والمؤثرات بلا إعادة رسم
 if(scr!=='room'||R?.pub?.state!=='q')return;const q=R.pub.q,t=R.pub.pause||now(),c=$('#cd3');
 if(c){const s=Math.ceil((q.start-t)/1000);if(s<=0)return draw(1);if(c.textContent!=s){c.textContent=s;beep(440,.08)}return}
 const left=Math.max(0,q.start+q.limit-t),f=left/q.limit,s=Math.ceil(left/1000),r=$('#ring');if(!r)return;
 if(s!==lastS){lastS=s;r.lastElementChild.textContent=s;r.classList.toggle('hot',s<=5);if(s<=3&&s>0)beep(700,.07)}$('.f',r).style.strokeDashoffset=283*(1-f);
 const im=$('#pic[data-fx]');if(im){if(im.dataset.fx==='zoom')im.style.transform=`scale(${1+3*f*f})`;else im.style.filter=`blur(${16*f}px)`}
 if(!left)document.querySelectorAll('[data-a=ans]').forEach(b=>b.disabled=true)}
setInterval(frame,100);
const go=s=>{scr=s;shown='';draw();scrollTo(0,0)};

/* ============ الأوامر ============ */
const needName=()=>{const v=($('#nm')?.value??me.name).trim().replace(/\s+/g,' ').slice(0,16);if(!nameKey(v)){toast('اكتب اسمك أولاً');$('#nm')?.focus();return false}me.name=v;saveMe();return true};
const A={
 home:()=>go('home'),setup:()=>needName()&&go('setup'),joinscr:()=>{const v=$('#nm')?.value.trim();if(v)me.name=v,saveMe();go('join');$('#cd')?.focus()},prof:()=>go('prof'),
 av(b){me.av=b.dataset.v;saveMe();document.querySelectorAll('.av').forEach(x=>x.setAttribute('aria-pressed',x===b))},
 set(b){const k=b.dataset.k;setup[k]=k==='mode'?b.dataset.v:+b.dataset.v;LS.set(KEY('setup'),setup);b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b))},
 cat(b){const i=setup.cats.indexOf(b.dataset.v);i<0?setup.cats.push(b.dataset.v):setup.cats.splice(i,1);LS.set(KEY('setup'),setup);draw()},allcats(){setup.cats=[];LS.set(KEY('setup'),setup);draw()},
 create:async()=>{await Host.create()},begin:()=>Host.begin(),skip:()=>Host.tick(true),again:()=>Host.again(),
 pause:()=>{const p=R.pub;if(!p.pause)return Host.up({pause:now()});const d=now()-p.pause;return Host.up(p.state==='q'?{pause:null,'q/start':p.q.start+d}:{pause:null,until:p.until+d})},
 async ans(b){const c=+b.dataset.v,k=R.pub.q.k;if(R.mine[k]||R.pub.state!=='q'||R.pub.pause)return;R.mine[k]={c};draw();navigator.vibrate?.(30);
  try{await db.update({[`rooms/${R.id}/answers/${k}/${db.user.uid}`]:{c,t:TS}})}catch{if(!R)return;delete R.mine[k];draw(1);loadMine();toast('لم تصل إجابتك، حاول مرة أخرى')}},
 async kick(b){const u=b.dataset.v,x=R.players[u];if(!x||!await confirmBox(`إخراج ${x.name} من الغرفة؟`,'إخراج'))return;const p='rooms/'+R.id;await db.update({[`${p}/kicked/${u}`]:true,[`${p}/players/${u}`]:null,[`${p}/names/${nameKey(x.name)}`]:null})},
 async leave(){const h=isHost(),st=R.pub.state;if(!await confirmBox(h?'إغلاق الغرفة للجميع؟':'الخروج من الغرفة؟',h?'إغلاق':'خروج')||!R)return;const p='rooms/'+R.id,u=db.user.uid;R.leaving=true;db.ungone(p+(h?'/pub/hon':`/players/${u}/on`));if(h&&R.join)db.ungone(p+`/players/${u}/on`);
  try{if(h)await db.update({[p]:null});else if(st==='lobby')await db.update({[p+'/players/'+u]:null,[`${p}/names/${nameKey(meIn()?.name)}`]:null});else await db.update({[`${p}/players/${u}/on`]:false})}catch{}if(R)exit()},
 async share(){const url=baseUrl()+'?r='+R.id,text=`تعال العب معنا سين جيم! رقم الغرفة ${R.id}`;if(navigator.share)try{return await navigator.share({title:'سين جيم',text,url})}catch(e){if(e.name==='AbortError')return}try{await navigator.clipboard.writeText(text+'\n'+url);toast('نُسخ الرابط والرقم')}catch{open('https://wa.me/?text='+encodeURIComponent(text+'\n'+url),'_blank','noopener')}},
 async out(){if(await confirmBox('الخروج من حسابك؟','خروج')){await db.signOut();stats={};go('home')}},snd(){me.sound=!me.sound;saveMe();draw()},
 async reset(){const e=$('#em').value.trim();if(!e)return toast('اكتب بريدك أولاً');await db.reset(e);toast('أرسلنا رابط تغيير كلمة المرور إلى بريدك')}
};
const pend=new Set();document.addEventListener('click',async e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;const a=b.dataset.a;if(b.form&&b.type==='submit'&&b.closest('form')?.id!=='af')e.preventDefault();if(pend.has(a))return;pend.add(a);try{await A[a](b)}catch(x){say(x)}finally{pend.delete(a)}});
document.addEventListener('submit',async e=>{const f=e.target;if(f.method==='dialog')return;e.preventDefault();if(pend.has(f.id))return;pend.add(f.id);
 try{if(f.id==='jf'){const c=digits($('#cd').value);if(c.length!==4)return toast('رقم الغرفة 4 أرقام');if(needName())await join(c)}
  if(f.id==='af'){const em=$('#em').value.trim(),pw=$('#pw').value;await(e.submitter?.value==='in'?db.signIn(em,pw):db.signUp(em,pw));await loadStats();if(stats.name&&!me.name){me.name=stats.name;me.av=avId(stats.av||me.av);saveMe()}draw();toast('تم الدخول')}}catch(x){say(x)}finally{pend.delete(f.id)}});
document.addEventListener('input',e=>{if(e.target.id==='cd')e.target.value=digits(e.target.value).slice(0,4);if(e.target.id==='nm'){me.name=e.target.value.trim();saveMe()}});
document.addEventListener('change',async e=>{if(e.target.id!=='imp')return;try{const u=JSON.parse(await e.target.files[0].text()).usedIds;if(!Array.isArray(u))throw 0;const s=usedSet();u.forEach(x=>s.add(String(x)));LS.set('seenjeem.used',[...s]);toast(`أضفنا ${fmt(u.length)} سؤالاً إلى السجل`)}catch{toast('هذا ليس ملف نسخة سين جيم')}});

(async()=>{
 try{db=self.DEMO?demoDB():self.FIREBASE?await fireDB(self.FIREBASE):localDB();await db.start(()=>{})}catch{$('#app').innerHTML='<p class="load">تعذّر الاتصال. تأكد من الإنترنت ثم أعد فتح الصفحة.</p>';return}
 await loadStats();pre=digits(new URLSearchParams(location.search).get('r')||'').slice(0,4);const last=LS.get(KEY('room'),null);
 if(last&&db.user&&(!pre||pre===last.id))try{const p=await db.get(`rooms/${last.id}/pub`),pl=p&&(await db.get(`rooms/${last.id}/players`)||{})[db.user.uid],h=p?.host===db.user.uid;
  if(p&&(h||pl)){enter(last.id,h);R.join=!!pl;if(pl){db.update({[`rooms/${last.id}/players/${db.user.uid}/on`]:true}).catch(()=>{});db.gone(`rooms/${last.id}/players/${db.user.uid}/on`,false)}if(R.pub)draw(1);return}LS.set(KEY('room'),null)}catch{}
 go(pre?'join':'home')})();
