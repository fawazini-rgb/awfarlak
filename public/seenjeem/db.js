/* واجهة واحدة لقاعدة البيانات. إن وُجد إعداد Firebase في config.js نستعمله، وإلا خادم التجربة على هذا الجهاز */
const TS={'.sv':'timestamp'};
const localDB=()=>{
 const K='mp.tok'+(new URLSearchParams(location.search).get('p')||''),subs=new Map(),lines=new Set();let tok=localStorage.getItem(K),sid=null,skew=0,es=null,user=null,uc=()=>{},n=0;
 const post=async o=>{const r=await fetch('db/op',{method:'POST',body:JSON.stringify({t:tok,sid,...o})});const j=await r.json();if(j.error)throw Object.assign(Error(j.error),{code:j.error});return j};
 const open=()=>{es?.close();sid=null;es=new EventSource('db/stream?t='+tok);
  es.onmessage=e=>{const m=JSON.parse(e.data);if(m.hi){sid=m.hi;skew=m.now-Date.now();for(const p of subs.keys())post({on:p}).catch(()=>{});lines.forEach(f=>f(true));return}subs.get(m.p)?.forEach(f=>f(m.v))};
  es.onerror=()=>{if(sid){sid=null;lines.forEach(f=>f(false))}}};
 const login=async(a,o={})=>{const r=await post({auth:a,...o});if(r.token){tok=r.token;localStorage.setItem(K,tok)}user={uid:r.uid,email:r.email,guest:!r.email};open();uc(user);return user};
 return{kind:'local',get user(){return user},now:()=>Date.now()+skew,
  async start(cb){uc=cb;if(tok)try{await login('me')}catch{tok=null;localStorage.removeItem(K)}if(!user)cb(null)},
  guest:()=>login('guest'),signUp:(email,pass)=>login('up',{email,pass}),signIn:(email,pass)=>login('in',{email,pass}),reset:async()=>{throw Object.assign(Error(),{code:'local/reset'})},
  async signOut(){es?.close();es=null;sid=null;tok=null;user=null;subs.clear();localStorage.removeItem(K);uc(null)},
  get:async p=>(await post({get:p})).v,update:u=>post({up:u}),
  on(p,cb){if(!subs.has(p))subs.set(p,new Set());subs.get(p).add(cb);if(sid)post({on:p}).catch(()=>{});return()=>{const s=subs.get(p);if(!s)return;s.delete(cb);if(!s.size){subs.delete(p);if(sid)post({off:p}).catch(()=>{})}}},
  online(cb){lines.add(cb);if(sid)cb(true);return()=>lines.delete(cb)},
  gone:(p,v)=>sid?post({gone:p,v}).catch(()=>{}):0,ungone:p=>sid?post({gone:p}).catch(()=>{}):0};
};
const fireDB=async cfg=>{
 const V='https://www.gstatic.com/firebasejs/12.0.0/firebase-',[A,U,R]=await Promise.all(['app','auth','database'].map(m=>import(V+m+'.js')));
 const app=A.initializeApp(cfg),au=U.getAuth(app),db=R.getDatabase(app);let skew=0,user=null;R.onValue(R.ref(db,'.info/serverTimeOffset'),s=>{skew=s.val()||0});
 const conv=u=>u&&{uid:u.uid,email:u.email,guest:u.isAnonymous};let cb0=()=>{};const set=u=>{user=conv(u);cb0(user);return user};
 return{kind:'fire',get user(){return user},now:()=>Date.now()+skew,
  start(cb){cb0=cb;return new Promise(ok=>U.onAuthStateChanged(au,u=>{set(u);ok()}))},
  guest:async()=>set((await U.signInAnonymously(au)).user),
  signUp:async(e,p)=>set((au.currentUser?.isAnonymous?await U.linkWithCredential(au.currentUser,U.EmailAuthProvider.credential(e,p)):await U.createUserWithEmailAndPassword(au,e,p)).user), // الضيف يحتفظ بإحصائياته
  signIn:async(e,p)=>set((await U.signInWithEmailAndPassword(au,e,p)).user),reset:e=>U.sendPasswordResetEmail(au,e),signOut:()=>U.signOut(au),
  get:async p=>(await R.get(R.ref(db,p))).val(),update:u=>R.update(R.ref(db),u),
  on:(p,cb)=>R.onValue(R.ref(db,p),s=>cb(s.val()),()=>{}),online:cb=>R.onValue(R.ref(db,'.info/connected'),s=>cb(!!s.val())),
  gone:(p,v)=>R.onDisconnect(R.ref(db,p)).set(v),ungone:p=>R.onDisconnect(R.ref(db,p)).cancel()};
};
