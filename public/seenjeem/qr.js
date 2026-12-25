/* مولّد QR صغير: نص حتى 106 بايت، تصحيح L، إصدارات 1–5 */
function qrMatrix(text){
 const B=[...new TextEncoder().encode(text)],cap=[17,32,53,78,106],dat=[19,34,55,80,108],ec=[7,10,15,20,26],v=cap.findIndex(c=>B.length<=c);if(v<0)return null;
 const N=21+v*4,bits=[];const add=(x,n)=>{for(let i=n-1;i>=0;i--)bits.push(x>>i&1)};add(4,4);add(B.length,8);B.forEach(b=>add(b,8));add(0,Math.min(4,dat[v]*8-bits.length));while(bits.length%8)bits.push(0);
 const D=[];for(let i=0;i<bits.length;i+=8)D.push(parseInt(bits.slice(i,i+8).join(''),2));for(let p=236;D.length<dat[v];p^=236^17)D.push(p);
 const E=[],L=[];for(let i=0,x=1;i<255;i++){E[i]=x;L[x]=i;x<<=1;if(x>255)x^=285}const mul=(a,b)=>a&&b?E[(L[a]+L[b])%255]:0;
 let g=[1];for(let i=0;i<ec[v];i++){const n=Array(g.length+1).fill(0);g.forEach((c,j)=>{n[j]^=c;n[j+1]^=mul(c,E[i])});g=n}
 const r=[...D,...Array(ec[v]).fill(0)];for(let i=0;i<D.length;i++){const c=r[i];if(c)g.forEach((x,j)=>r[i+j]^=mul(x,c))}const all=[...D,...r.slice(D.length)];
 const M=Array.from({length:N},()=>Array(N).fill(null)),F=(y,x,b)=>{if(y>=0&&x>=0&&y<N&&x<N)M[y][x]=b?1:0};
 for(const [y,x] of [[0,0],[0,N-7],[N-7,0]])for(let i=-1;i<8;i++)for(let j=-1;j<8;j++){const d=Math.max(Math.abs(i-3),Math.abs(j-3));F(y+i,x+j,d!==2&&d<4)}
 if(v){const c=N-7;for(let i=-2;i<3;i++)for(let j=-2;j<3;j++)F(c+i,c+j,Math.max(Math.abs(i),Math.abs(j))!==1)}
 for(let i=8;i<N-8;i++){F(6,i,i%2===0);F(i,6,i%2===0)}
 const fmt=m=>{const d=1<<3|m;let x=d<<10;for(let i=4;i>=0;i--)if(x>>(i+10)&1)x^=0x537<<i;return (d<<10|x)^0x5412};
 const putF=m=>{const f=fmt(m),b=i=>f>>i&1;for(let i=0;i<=5;i++)F(i,8,b(i));F(7,8,b(6));F(8,8,b(7));F(8,7,b(8));for(let i=9;i<15;i++)F(8,14-i,b(i));for(let i=0;i<8;i++)F(8,N-1-i,b(i));for(let i=8;i<15;i++)F(N-15+i,8,b(i));F(N-8,8,1)};putF(0);
 const S=[];all.forEach(b=>{for(let i=7;i>=0;i--)S.push(b>>i&1)});const free=[];let up=true;for(let x=N-1;x>0;x-=2){if(x===6)x--;for(let k=0;k<N;k++){const y=up?N-1-k:k;for(const c of [x,x-1])if(M[y][c]===null)free.push([y,c])}up=!up}
 const mk=[(y,x)=>(y+x)%2===0,y=>y%2===0,(y,x)=>x%3===0,(y,x)=>(y+x)%3===0,(y,x)=>((y>>1)+Math.floor(x/3))%2===0,(y,x)=>y*x%2+y*x%3===0,(y,x)=>(y*x%2+y*x%3)%2===0,(y,x)=>((y+x)%2+y*x%3)%2===0];
 let best=null,bs=1e9;for(let m=0;m<8;m++){free.forEach(([y,x],i)=>{M[y][x]=(S[i]||0)^(mk[m](y,x)?1:0)});putF(m);let s=0;for(const T of [M,M[0].map((_,x)=>M.map(r=>r[x]))])for(const r of T){let c=1;for(let i=1;i<N;i++){if(r[i]===r[i-1]){c++;if(c===5)s+=3;else if(c>5)s++}else c=1}}
  for(let y=1;y<N;y++)for(let x=1;x<N;x++)if(M[y][x]===M[y-1][x]&&M[y][x]===M[y][x-1]&&M[y][x]===M[y-1][x-1])s+=3;s+=Math.abs(M.flat().reduce((a,b)=>a+b)/N/N-.5)*200;if(s<bs){bs=s;best=M.map(r=>[...r])}}
 return best}
const qrSvg=t=>{const m=qrMatrix(t);if(!m)return'';const n=m.length+8;let d='';m.forEach((r,y)=>r.forEach((b,x)=>{if(b)d+=`M${x+4} ${y+4}h1v1h-1z`}));return `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="رمز QR لدخول الغرفة" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#0b2545" d="${d}"/></svg>`};
if(typeof module!=='undefined')module.exports={qrMatrix};
