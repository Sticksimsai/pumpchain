/* Finds a coin address with the letters you want. Runs as a worker, so the page stays smooth, and nothing leaves the browser.
   It walks along the curve one point at a time (16 field multiplications each) instead of making a fresh key per try. */
const P=2n**255n-19n,L=2n**252n+27742317777372353535851937790883648493n,M=x=>{x%=P;return x<0n?x+P:x};
const D=37095705934669439343138083508754565189542113879843219016388785533085940283555n;
const G=[15112221349535400772501151409588531511454012693041857206046113283949847762202n,46316835694926478169428394003475163141307993866256225615783033603165251855960n];
const inv=a=>{let b=M(a),m=P,x=1n,y=0n;while(b>1n){const q=m/b;[m,b]=[b,m%b];[y,x]=[x,y-q*x]}return M(x)};
const add=(a,b)=>{const[x1,y1]=a,[x2,y2]=b,t=M(D*M(x1*x2)*M(y1*y2)),i=inv((1n+t)*(1n-t));return[M((x1*y2+y1*x2)*M((1n-t)*i)),M((y1*y2+x1*x2)*M((1n+t)*i))]};
const mul=k=>{let r=[0n,1n],q=G;while(k){if(k&1n)r=add(r,q);q=add(q,q);k>>=1n}return r};
const AB='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const b58=b=>{let n=0n,s='';for(const x of b)n=n*256n+BigInt(x);while(n){s=AB[Number(n%58n)]+s;n/=58n}for(const x of b){if(x)break;s='1'+s}return s};
const rnd=()=>{const b=crypto.getRandomValues(new Uint8Array(64));let n=0n;for(const x of b)n=n*256n+BigInt(x);return n%L};
const N=256;let T=null;
function search({start='',end='',any=true},ms,report){
 if(!T){T=[];let q=G;for(let i=0;i<N;i++){T.push([q[0],q[1],M(D*M(q[0]*q[1]))]);q=add(q,G)}T.step=add(add(T[N-1],T[N-1]),G)}
 const lo=any?s=>s.toLowerCase():s=>s,S=lo(start),E=lo(end),mod=58**Math.min(4,Math.max(1,E.length)),W=new Float64Array(32);{let w=1;for(let i=31;i>=0;i--){W[i]=w;w=w*256%mod}}
 // every ending that counts, as a lookup on the number's last digits
 const k=Math.min(4,E.length),ok=new Set;if(k){const tail=E.slice(-k),go=(i,v)=>{if(i===k){ok.add(v);return}for(let d=0;d<58;d++)if(lo(AB[d])===tail[i])go(i+1,v*58+d)};go(0,0)}
 // every beginning that counts, as ranges of the number's first six bytes
 const front=[];if(S){let vs=[''];for(const ch of S)vs=vs.flatMap(v=>[...AB].filter(d=>lo(d)===ch).map(d=>v+d));const all=2n**256n,sh=2n**208n;for(const v of vs){let n=0n;for(const d of v)n=n*58n+BigInt(AB.indexOf(d));for(const len of[42,43,44]){const u=58n**BigInt(len-v.length),a=n*u,z=(n+1n)*u;if(n&&a<all)front.push([Number(a/sh),Number(z/sh)])}}if(S[0]==='1')front.push([0,2**40])}
 let base=rnd(),c=mul(base),tries=0,t0=performance.now(),last=t0;const x=new Array(N),y=new Array(N),t=new Array(N),pre=new Array(N),buf=new BigUint64Array(4),b=new Uint8Array(buf.buffer),mask=(1n<<64n)-1n;
 for(;;){const[cx,cy]=c,cxy=cx*cy%P;let acc=1n;
  for(let i=0;i<N;i++){const v=cxy*T[i][2]%P;t[i]=v;pre[i]=acc;acc=acc*(1n-v*v%P)%P}
  let u=inv(acc);
  // c+iG and c-iG share the same division, so each step gives two addresses
  for(let i=N-1;i>=0;i--){const v=t[i],z=u*pre[i]%P,a=T[i];u=u*(1n-v*v%P)%P;const r=cy*a[1],q=cx*a[0],up=(1n+v)*z%P,dn=(1n-v)*z%P;
   for(let g=0;g<2;g++){const Y=M((g?r-q:r+q)%P*(g?dn:up));
    buf[0]=Y&mask;buf[1]=Y>>64n&mask;buf[2]=Y>>128n&mask;buf[3]=Y>>192n;
    if(k){let m=0;for(let j=0;j<32;j++)m+=b[j]*W[j];if(!ok.has(m%mod)&&!ok.has((m+128)%mod))continue}
    if(S){const f=((b[0]*256+b[1])*256+b[2])*16777216+((b[3]*256+b[4])*256+b[5]);let y=false;for(const r of front)if(f>=r[0]&&f<=r[1]){y=true;break}if(!y)continue}
    const X=M((g?cx*a[1]-cy*a[0]:cx*a[1]+cy*a[0])%P*(g?up:dn));if(X&1n)b[31]|=128;
    const s=b58(b),l=lo(s);if(l.startsWith(S)&&l.endsWith(E))return{address:s,key:String(((base+(g?-1n:1n)*BigInt(i+1))%L+L)%L),tries:tries+2*(N-i)}}}
  c=add(c,T.step);base=(base+BigInt(2*N+1))%L;tries+=2*N;
  const n=performance.now();if(n-last>120){last=n;report&&report(tries)}if(ms&&n-t0>ms)return{tries}}
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope)onmessage=e=>{const r=search(e.data,0,n=>postMessage({n}));postMessage(r)};else self.VANITY={search};
