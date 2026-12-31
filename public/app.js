{
/* ---------- helpers ---------- */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const num=(n,d=1)=>{const a=Math.abs(n);for(const[v,s]of[[1e9,'B'],[1e6,'M'],[1e3,'K']])if(a>=v)return(n/v).toFixed(a/v>=100?0:d)+s;return a>=100?n.toFixed(0):a>=1?n.toFixed(2).replace(/\.?0+$/,''):a===0?'0':a.toPrecision(2)};
const usd=n=>(n<0?'-$':'$')+num(Math.abs(n)),pct=n=>(n>=0?'+':'')+(Math.abs(n)>=1000?num(n):n.toFixed(1))+'%',cut=r=>+(r*100).toFixed(2)+'%';
const tiny=n=>{if(!(n>0))return'0';if(n>=.001)return n.toPrecision(4);const z=Math.floor(-Math.log10(n));return'0.0'+[...String(z)].map(d=>'₀₁₂₃₄₅₆₇₈₉'[d]).join('')+n.toFixed(z+4).slice(2+z)};
const ago=t=>{const s=Math.max(0,(Date.now()-t)/1000|0);return s<2?'now':s<60?s+'s':s<3600?(s/60|0)+'m':s<86400?(s/3600|0)+'h':(s/86400|0)+'d'};
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const AB='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz',key=(n,r=Math.random)=>Array.from({length:n},()=>AB[r()*58|0]).join('');
const short=a=>a.slice(0,4)+'…'+a.slice(-4);

/* ---------- market model: Pump-style constant product curve, quoted in PUMP ----------
   Swap this block for on-chain reads (@pump-fun/pump-sdk) when wiring to mainnet. */
const PUMP_MINT='pumpCmXqMfrsAkQ5r49WcJnRayYRqmXz6ae8H7H9Dfn';
const PX={PUMP:.0042,SOL:140,USDC:1},SUP=1e9,VQ=1e6,VT=1.073e9,K=VQ*VT,CURVE=793.1e6,CAP0=VQ/VT*SUP,CAPG=K/(VT-CURVE)**2*SUP;
const FEE={curve:.0095,pool:.0025};           // protocol (and LP) part, before the holder cut
const MIN_USD=20;                             // smallest bag that earns

/* ---------- coin pictures: free-to-use photos, see studio/PHOTOS.md ---------- */
const eye=(x,y,r=5)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x+1}" cy="${y+1}" r="${r*.55}" fill="#151515"/>`;
const S=(bg,b)=>`<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect x="-60" width="220" height="100" fill="${bg}"/>${b}</svg>`;
const mouth=(x,y,w,d)=>`<path d="M${x-w} ${y}q${w} ${d} ${w*2} 0" fill="none" stroke="#151515" stroke-width="3" stroke-linecap="round"/>`;
const COL={BOI:'#8fd3ff',SCREM:'#ffa9bf',AAAA:'#c3b1ff',NUTTY:'#ffe39a',TRASH:'#ff9783',ORANJ:'#8ea4ff',LMAO:'#ffd84d',CAPY:'#74d8c5',HAMMY:'#cdeb80',DEV:'#ffbf75',SIT:'#ff9ff0',MEH:'#5fb0f0',POSSM:'#63cdbf',BRR:'#ffa9bf'};
const anyArt=n=>{const h=[...n].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7)>>>0,b=['#ffd84d','#8fd3ff','#ff9fb8','#c4e86b','#b7a2ff','#ffb35c'][h%6],t=n.replace(/[^A-Za-z0-9]/g,'').slice(0,4)||'?';return S(b,`<text x="50" y="50" dy=".36em" text-anchor="middle" font-family="Inter Tight,Inter,sans-serif" font-weight="700" letter-spacing="-2" font-size="${[0,62,48,38,30][t.length]}" fill="#0c0d10">${t}</text>`)};

/* ticker, name, market cap $, age in minutes, holder cut, 24h volume $, holders, line */
const RAW=[['ORANJ','One Braincell',212e3,6100,.02,388e3,1904,'The braincell is currently in use by another cat.',['One braincell','100x leverage']],['BOI','Good Boi',49800,410,.015,141e3,688,'Much coin. He was very brave at the vet.',['Bought the top','Still happy']],['SCREM','Screaming Hippo',31400,265,.03,96e3,451,'She saw the chart.',['When you check','The chart']],['AAAA','AAAA Cat',96500,3900,.01,122e3,1120,'AAAAAAAAAAAAAA',['AAAAAAAAA','']],['DEV','Dev Pug',18900,122,.02,58e3,302,'Dev, do something. He is doing his best.',['Dev','Do something']],['HAMMY','Loaf Hamster',9300,48,.01,21e3,141,'Diamond paws. Mostly loaf.',['Diamond','Loaf']],['TRASH','Trash Panda',54100,980,.0075,73e3,745,'Finds value where others see garbage.',['One mans rug','Is my dinner']],['BRR','Cold Nose',23700,310,.025,64e3,388,'It was like that when he got here.',['What snow','I see no snow']],['CAPY','Capy Lunch',6900,17,.02,9e3,83,'Market is down. Lunch is still on.',['Market is crashing','Lunch is served']],['POSSM','Passenger Possum',14200,86,.03,39e3,214,'Along for the ride.',['Let me in','At 5k mcap']],['LMAO','Sea Lion LOL',39600,540,.02,88e3,560,'You sold? You SOLD?',['When they sold','Before the pump']],['MEH','Monday Cat',5200,6,.005,2400,37,'No.',['Another Monday','']],['NUTTY','Nut Dealer',134e3,8200,.0125,167e3,1388,'He has the nuts. He is not sharing.',['He is holding','Are you']],['SIT','Frog Sitting',11800,71,.015,27e3,176,'I am simply sitting here.',['I am simply','Sitting here']]];
const now=Date.now(),coins=[],by={};
const setCap=(c,m)=>{const p=m/SUP;c.vq=Math.sqrt(K*p);c.vt=Math.sqrt(K/p)};
const price=c=>c.vq/c.vt,cap=c=>price(c)*SUP,capU=c=>cap(c)*PX.PUMP,prog=c=>c.grad?1:Math.min(1,Math.max(0,(VT-c.vt)/CURVE));
const out=c=>c.grad?SUP-c.vt*.73:Math.max(1,VT-c.vt);
const fee=c=>(c.grad?FEE.pool:FEE.curve)+c.rate;
function add(o,front){const r=rng([...o.t].reduce((a,c)=>a*33+c.charCodeAt(0)|0,5)),c={id:o.t.toLowerCase().replace(/[^a-z0-9]/g,'')||'coin',r,ca:key(40,r)+'pump',by:key(44,r),toy:COL[o.t]&&!o.art,col:COL[o.t]||'#8fd3ff',h:[],tx:[],pays:[],say:[],vault:0,paid:0,hot:o.vol||0,...o};
 while(by[c.id])c.id+='x';by[c.id]=c;front?coins.unshift(c):coins.push(c);return c}
for(const[t,name,m,age,rate,vol,hold,about,cap2]of RAW){const c=add({t,name,cap2,born:now-age*6e4,rate,vol,hold,about}),r=c.r,end=m/PX.PUMP;c.grad=end>=CAPG;setCap(c,end);
 const n=Math.max(6,Math.min(age,4300)),a=Math.log(CAP0*1.03),b=Math.log(end);let w=[0];for(let i=1;i<=n;i++)w[i]=w[i-1]+(r()+r()+r()-1.5)*(2.1/Math.sqrt(n))*(r()<.02?4:1);
 let prev=Math.exp(a);for(let i=0;i<=n;i++){const f=i/n,l=a+(b-a)*Math.pow(f,.62)+w[i]-f*w[n],v=Math.max(CAP0,Math.exp(l)),o=prev,hi=Math.max(o,v)*(1+r()*.012),lo=Math.max(CAP0*.99,Math.min(o,v)*(1-r()*.012));c.h.push({t:Math.floor((now-(n-i)*6e4)/6e4)*60,o,h:hi,l:lo,c:v,v:vol/PX.PUMP/Math.min(age,1440)*(.3+r()*1.4)});prev=v}
 c.paid=vol/PX.PUMP*rate*Math.max(1,age/2600);
 let t2=now;for(let i=0;i<34;i++){t2-=(2+r()*22)*1e3;if(t2<c.born)break;const q=Math.exp(7.6+r()*3.6);c.tx.push({c,t:t2,b:r()<.56,q,n:q/price(c),w:key(44,r),x:key(64,r)})}
 for(let i=0;i<5;i++){const at=now-(9+i*31+r()*20)*6e4;if(at>c.born+1e6)c.pays.push({t:at,q:c.vol/PX.PUMP*rate/46*(.6+r()),n:Math.round(hold*(.5+r()*.1))})}
 const L=['holding for the $PUMP honestly','dev is based','chart looks like my sleep schedule','who sold','bought the dip, it dipped','payout just landed'];for(let i=0;i<3;i++)c.say.push({w:key(44,r),t:now-r()*Math.min(age*5e4,9e6),m:L[r()*L.length|0]});
 const hs=[];let left=.32+r()*.12;for(let i=0;i<12;i++){const s=left*(.12+r()*.1);left-=s;hs.push({w:i===2?c.by:key(44,r),s})}c.top=hs.sort((x,y)=>y.s-x.s)}
const chg=c=>{const d=c.h[Math.max(0,c.h.length-1441)];return(cap(c)/d.o-1)*100};
const topPct=c=>c.top.slice(0,10).reduce((a,h)=>a+h.s,0)*100;

/* ---------- you ---------- */
const U={on:false,w:'Demo'+key(40),bal:{SOL:12,USDC:800,PUMP:250000},hold:{},got:0};
const lastSide={v:'b'};let cur=null,view='home',mine='';

function trade(c,buy,q,w,me){ // q = PUMP in on a buy, tokens in on a sell
 const f=fee(c);let P,n;if(buy){P=q;const net=q*(1-f);let nt=K/(c.vq+net);n=c.vt-nt;c.vt=nt;c.vq=K/nt}else{n=q;const nq=K/(c.vt+q);P=c.vq-nq;c.vq=nq;c.vt=K/nq}
 const m=cap(c),b=Math.floor(Date.now()/6e4)*60;let k=c.h[c.h.length-1];if(!k||k.t<b){k={t:b,o:k?k.c:m,h:m,l:m,c:m,v:0};c.h.push(k)}k.c=m;k.h=Math.max(k.h,m);k.l=Math.min(k.l,m);k.v+=P;
 const usdv=P*PX.PUMP;c.vol+=usdv;c.hot=c.hot*.995+usdv*30;const rw=P*c.rate;c.vault+=rw;
 const u=U.hold[c.id];if(u&&u.n*price(c)*PX.PUMP>=MIN_USD)u.due+=rw*Math.min(1,u.n/(out(c)*.92));
 if(buy&&Math.random()<.35)c.hold++;
 const x={c,t:Date.now(),b:buy,q:P,n,w,x:key(64),me};c.tx.unshift(x);if(c.tx.length>80)c.tx.pop();
 if(!c.grad&&prog(c)>=.9999){c.grad=true;toast(`$${c.t} graduated to PumpSwap`)}
 seen(x);return buy?n:P*(1-f)}
function payout(){const c=coins.filter(c=>c.vault*PX.PUMP>4).sort((a,b)=>b.vault-a.vault)[0];if(!c)return;const p={t:Date.now(),q:c.vault,n:Math.max(1,Math.round(c.hold*.55))};c.paid+=c.vault;c.vault=0;c.pays.unshift(p);const u=U.hold[c.id];if(u&&u.due>0){U.bal.PUMP+=u.due;U.got+=u.due;u.rew+=u.due;toast(`+${num(u.due)} $PUMP from $${c.t}`);u.due=0;balances()}if(view==='rewards')rewards();if(cur===c)tab()}

/* ---------- shared bits ---------- */
const av=c=>`<span class="av" style="background:${c.col||'#fff'}">${c.img?`<img alt="" src="${esc(c.img)}">`:c.toy?`<img alt="" src="media/toy/${c.t}.webp" loading="lazy">`:c.art}</span>`;
const bar=p=>`<div class="pg" role="img" aria-label="${(p*100).toFixed(0)}% of the curve sold"><i style="width:${Math.max(3,p*100).toFixed(1)}%"></i></div>`;
const burst=(col,s=0)=>{const p=[];for(let i=0;i<40;i++){const a=i/40*6.283,q=i%2?168+((i*37+s*13)%23):214+((i*53+s*29)%36);p.push((260+Math.cos(a)*q).toFixed(0)+','+(260+Math.sin(a)*q).toFixed(0))}return`<svg class="st" viewBox="0 0 520 520" aria-hidden="true"><polygon points="${p.join(' ')}" fill="${col}"/></svg>`};
const pic=c=>c.toy?`<img alt="" src="media/stk/${c.t}.webp">`:av(c);
function spark(c){const a=c.h.slice(-1440),n=44,p=[];for(let i=0;i<n;i++)p.push(a[Math.round(i/(n-1)*(a.length-1))].c);const lo=Math.min(...p),d=Math.max(...p)-lo||1,pt=p.map((v,i)=>(i/(n-1)*200).toFixed(1)+' '+(47-(v-lo)/d*42).toFixed(1)).join('L'),col=p[n-1]>=p[0]?'#4ade80':'#ff8080';return`<svg class="sk" viewBox="0 0 200 52" preserveAspectRatio="none" aria-hidden="true"><path d="M${pt}L200 52L0 52Z" fill="${col}" opacity=".13"/><path d="M${pt}" fill="none" stroke="${col}" stroke-width="2.200" vector-effect="non-scaling-stroke"/></svg>`}
const inner=c=>{const g=chg(c),p=prog(c);return`<div class="top">${av(c)}<div><h3>${esc(c.name)}</h3><span class="mut sm">$${esc(c.t)}, ${ago(c.born)==='now'?'just launched':ago(c.born)+' old'}</span><div class="mc ds"><span data-m>${usd(capU(c))}</span></div></div></div>${spark(c)}<div class="end"><div class="row sp" style="margin-bottom:9px"><span class="pay">${cut(c.rate)} to holders</span><b class="${g<0?'r':'g'}" data-g>${pct(g)}</b></div>${bar(p)}<div class="row sp ft mut"><span data-p>${c.grad?'On PumpSwap':(p*100).toFixed(0)+'% to graduation'}</span><span>${usd(c.vol)} vol</span></div></div>`};
function toast(m){const d=document.createElement('div');d.textContent=m;$('#toast').append(d);setTimeout(()=>d.remove(),3400)}
function flash(e,up){if(!e)return;e.classList.remove('fu','fd');void e.offsetWidth;e.classList.add(up?'fu':'fd')}
const copy=async s=>{try{await navigator.clipboard.writeText(s);toast('Copied')}catch{toast('Copy was blocked by the browser')}};

/* ---------- home ---------- */
let bt='bump',lay='',fx=!still;
const SORT={bump:c=>c.bump||c.tx[0]?.t||c.born,hot:c=>c.hot,new:c=>c.born,near:c=>c.grad?-1:prog(c),grad:c=>capU(c),pay:c=>c.vol*c.rate};
const pick=()=>coins.filter(c=>bt==='grad'?c.grad:bt==='near'?!c.grad:bt==='new'?!c.grad:true).sort((a,b)=>SORT[bt](b)-SORT[bt](a));
function board(hit){const el=$('#board'),old={};for(const e of el.children)old[e.dataset.c]=e.getBoundingClientRect();el.className=lay;
 const have=Object.fromEntries([...el.children].map(e=>[e.dataset.c,e])),L=pick();for(const c of L){let e=have[c.id];if(!e){e=document.createElement('a');e.className='box card';e.href='#coin-'+c.id;e.dataset.c=c.id}e.innerHTML=inner(c);el.append(e);delete have[c.id]}Object.values(have).forEach(e=>e.remove());
 if(fx)for(const e of el.children){const a=old[e.dataset.c],b=e.getBoundingClientRect();if(a&&(a.top!==b.top||a.left!==b.left))e.animate([{transform:`translate(${a.left-b.left}px,${a.top-b.top}px)`},{transform:'none'}],{duration:450,easing:'cubic-bezier(.3,1.2,.4,1)'});else if(!a)e.animate([{opacity:0,transform:'scale(.94)'},{opacity:1,transform:'none'}],{duration:260})}
 if(hit&&fx){const e=el.querySelector(`[data-c="${hit.id}"]`);if(e){e.classList.add('bump');setTimeout(()=>e.classList.remove('bump'),420)}}
 $$('#tabs button').forEach(b=>b.ariaPressed=b.dataset.t===bt);$$('#lay button').forEach(b=>b.ariaPressed=b.dataset.l===lay)}
const pill=(x,s)=>`${av(x.c)}${s}`;
function shake(e,h){e.innerHTML=h;if(fx){e.classList.remove('sk1');void e.offsetWidth;e.classList.add('sk1')}}
let lastPill=0;const newest=()=>{const c=[...coins].sort((a,b)=>b.born-a.born)[0];$('#p2').href=href('#coin-'+c.id);shake($('#p2'),pill({c},`$${esc(c.t)} launched ${ago(c.born)==='now'?'just now':ago(c.born)+' ago'}`))};let hov=false,lastStage=0,lastBump=0,sn=0;
function stage(x,first){const el=$('#stage'),c=x.c,d=document.createElement('div');for(const o of[...el.children]){if(fx&&!o.classList.contains('out')){o.className='sc out';setTimeout(()=>o.remove(),160)}else o.remove()}
 d.className='sc'+(first||!fx?'':' new');d.innerHTML=burst(c.col,++sn)+`<div class="im"><div class="fl">${pic(c)}</div></div><div class="lb"><span class="tag">$${esc(c.t)}</span><span>${x.b?'Bought':'Sold'} ${usd(x.q*PX.PUMP)}, ${num(x.q*c.rate)} $PUMP to holders</span></div>`;el.append(d);el.href=href('#coin-'+c.id);el.ariaLabel=`$${c.t}, latest traded coin`}
let kid='';function king(){const c=coins.filter(c=>!c.grad).sort((a,b)=>cap(b)-cap(a))[0];if(!c)return;const e=$('#king');if(kid!==c.id){const was=kid;kid=c.id;e.innerHTML=`<div class="kv">${pic(c)}</div><div><span class="kt"><svg viewBox="0 0 26 22"><path d="M2 20h22l2-15-7 6-6-10-6 10-7-6Z"/></svg>King of the hill</span><h2>${esc(c.name)}</h2><p>${esc(c.about||'')}</p><a class="btn" href="#coin-${c.id}">Trade $${esc(c.t)}</a></div><div><span class="sm" style="margin:0">Market cap</span><b class="n" id="km"></b><div id="kb"></div><span class="sm" id="kp"></span></div>`;if(was&&fx)e.animate([{transform:'scale(.96) rotate(-1deg)'},{transform:'scale(1.02) rotate(.6deg)'},{transform:'none'}],{duration:450})}
 $('#km').textContent=usd(capU(c));$('#kb').innerHTML=bar(prog(c));$('#kp').textContent=(prog(c)*100).toFixed(0)+'% of the way to graduating'}
function facts(){$('#f1').textContent=Math.round(coins.reduce((a,c)=>a+c.paid,0)).toLocaleString('en');$('#f2').textContent=usd(coins.reduce((a,c)=>a+c.vol,0));$('#f3').textContent=coins.length}
function seen(x){const c=x.c;if(!lastPill||Date.now()-lastPill>1500){lastPill=Date.now();$('#p1').href=href('#coin-'+c.id);shake($('#p1'),pill(x,`${x.me?'You':esc(x.w.slice(0,5))} ${x.b?'bought':'sold'} ${usd(x.q*PX.PUMP)} of $${esc(c.t)}`))}if(view==='home'){facts();const n=Date.now();if(!hov&&n-lastStage>3200){lastStage=n;stage(x)}if(c.id===kid)king();
 const go=bt==='bump'&&n-lastBump>(fx?1700:6000)&&!$('#board:hover')&&!$('#board :focus-visible');if(go){lastBump=n;for(const k of coins)if(k.tx[0])k.bump=Math.min(k.bump||k.tx[0].t,k.tx[0].t);c.bump=n;board(c);return}const e=$(`#board [data-c="${c.id}"]`);if(e){const m=e.querySelector('[data-m]'),g=chg(c),q=e.querySelector('[data-g]');m.textContent=usd(capU(c));flash(m,x.b);q.textContent=pct(g);q.className=g<0?'r':'g'}}if(cur===c&&view==='coin')live(x)}

/* ---------- coin page ---------- */
let ch,ser,volS,kind='c',iv=1,unit='mc',tb='tx',big=false;const my={};
const socials=c=>[['X',c.xl],['Website',c.web]].filter(a=>/^https?:\/\//.test(a[1]||'')).map(([n,u])=>`<a class="chip" href="${esc(u)}" rel="noopener nofollow">${n}</a>`).join('');
function coin(c){cur=c;if(Date.now()-c.born<9e6)iv=1;side='b';pay='PUMP';tb='tx';document.title='$'+c.t+' on PumpChain';
$('#coin').innerHTML=`<div class="cw"><div>
<div class="ch o1">${av(c)}<div><h1>${esc(c.name)}</h1><div class="row chips"><span class="chip">$${esc(c.t)}</span><button class="chip" data-copy="${c.ca}" title="Copy address">${short(c.ca)}<span class="pay">Copy</span></button>${socials(c)}</div></div><div class="pr"><div class="big" id="cm"></div><div style="text-align:right" class="sm"><b id="cg"></b> <span class="mut">24h</span></div></div></div>
<div class="box stats o1"><div><span>Price</span><b id="s1"></b></div><div><span>Volume 24h</span><b id="s2"></b></div><div><span>Liquidity</span><b id="s3"></b></div><div><span>Holders</span><b id="s4"></b></div><div><span>Age</span><b id="s5"></b></div></div>
<div class="box o2"><div class="row sp cbar"><div class="seg" id="ivs">${[[1,'1m'],[5,'5m'],[15,'15m'],[60,'1h']].map(([v,l])=>`<button data-iv="${v}">${l}</button>`).join('')}</div><div class="row" style="gap:2px;flex-wrap:wrap"><div class="seg"><button data-k="c">Candles</button><button data-k="a">Line</button></div><div class="seg"><button data-u="mc">Market cap</button><button data-u="p">Price in $PUMP</button></div></div></div><div id="chart"></div>
<div class="cfoot"><div class="row sp"><b id="pt"></b><span class="mut sm" id="pr"></span></div><div id="pl"></div></div></div>
<div class="box" id="tabbox"><div class="row sp tb" style="flex-wrap:wrap"><div class="seg" id="ts">${[['tx','Live trades'],['ho','Holders'],['pa','Payouts'],['ch','Chat']].map(([v,l])=>`<button data-tb="${v}">${l}</button>`).join('')}</div><label class="sm mut row" style="gap:8px;min-height:44px" id="bigl"><input type="checkbox" id="big" ${big?'checked':''} style="width:20px;height:20px;accent-color:#86efac">Over $100 only</label></div><div id="tab"></div></div>
</div><div>
<div class="box trade o3" id="trade"></div>
<div class="pay2 o4" id="earn"></div>
<div class="box info o4">${c.toy?`<div class="meme"><img alt="" src="media/toy/${c.t}.webp"><b>${esc(c.cap2[0])}</b><b>${esc(c.cap2[1])}</b></div>`:c.img?`<div class="meme"><img alt="" src="${esc(c.img)}"></div>`:''}<h3>Token info</h3>${c.about?`<p class="sm" style="margin-bottom:10px;overflow-wrap:anywhere">${esc(c.about)}</p>`:''}<dl>
<div><dt>Pair</dt><dd>$PUMP</dd></div><div><dt>Holder cut</dt><dd>${cut(c.rate)} of each trade</dd></div><div><dt>Total fee</dt><dd id="i1"></dd></div><div><dt>Supply</dt><dd>1,000,000,000</dd></div><div><dt>Trades on</dt><dd id="i2"></dd></div><div><dt>Top 10 hold</dt><dd>${topPct(c).toFixed(1)}%</dd></div><div><dt>Creator holds</dt><dd>${(c.top.filter(h=>h.w===c.by).reduce((a,h)=>a+h.s,0)*100).toFixed(1)}%</dd></div><div><dt>Creator</dt><dd>${short(c.by)}</dd></div><div><dt>Launched</dt><dd>${new Date(c.born).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</dd></div>
<div><dt>Coin address</dt><dd><button data-copy="${c.ca}">${short(c.ca)} Copy</button></dd></div><div><dt>$PUMP address</dt><dd><button data-copy="${PUMP_MINT}">${short(PUMP_MINT)} Copy</button></dd></div></dl></div>
</div></div><div class="mbar"><button class="btn pri" data-jump="b">Buy</button><button class="btn sellb" data-jump="s">Sell</button></div>`;
 form();stats();tab();chart();press()}
function press(){const s=(k,v)=>$$(`#coin [data-${k}]`).forEach(b=>b.ariaPressed=b.dataset[k]===String(v));s('iv',iv);s('k',kind);s('u',unit);s('tb',tb)}
let pgKey='';
function stats(){const c=cur,g=chg(c),p=prog(c);$('#cm').textContent=usd(capU(c));$('#cg').textContent=pct(g);$('#cg').className=g<0?'r':'g';$('#s1').textContent='$'+tiny(price(c)*PX.PUMP);$('#s2').textContent=usd(c.vol);$('#s3').textContent=usd((c.grad?c.vq*2:Math.max(0,c.vq-VQ))*PX.PUMP);$('#s4').textContent=c.hold.toLocaleString('en');$('#s5').textContent=ago(c.born);
 $('#pt').textContent=c.grad?'Graduated to PumpSwap':(p*100).toFixed(1)+'% of the curve sold';$('#pr').textContent=c.grad?'Now trading in a pool':usd(Math.max(0,(Math.sqrt(K*CAPG/SUP)-c.vq))*PX.PUMP)+' more in buys to graduate';
 const k=c.id+Math.round(p*200);if(k!==pgKey||!$('#pl').firstChild){pgKey=k;$('#pl').innerHTML=bar(p)}
 $('#i1').textContent=+(fee(c)*100).toFixed(2)+'%';$('#i2').textContent=c.grad?'PumpSwap':'Pump curve';earn()}
function earn(){const c=cur,u=U.hold[c.id],day=c.vol/PX.PUMP*c.rate;let h;if(u&&u.n>0){const v=u.n*price(c)*PX.PUMP,ok=v>=MIN_USD,pl=v-u.cost;h=`<span>You've earned</span><b class="n">${num(u.rew+u.due)} $PUMP</b><p>${ok?`${num(u.due)} waiting for the next payout. Your ${num(u.n)} $${esc(c.t)} is worth ${usd(v)}, ${pl<0?'down':'up'} ${usd(Math.abs(pl))}.`:`Your bag is worth ${usd(v)}. Hold about $${MIN_USD} or more to be in the payouts.`}</p>`}
 else{const s=100/PX.PUMP/(cap(c)*out(c)/SUP*.92);h=`<span>Paid to holders so far</span><b class="n">${num(c.paid+c.vault)} $PUMP</b><p>At the last 24h volume, a $100 bag would get about ${num(day*s)} $PUMP a day before payout costs. It moves with volume and isn't guaranteed.</p>`}$('#earn').innerHTML=h}
const txr=(x,n)=>`<tr class="${n?'in ':''}${x.b?'b':'s'}"><td><span class="mut" data-ago="${x.t}">${ago(x.t)}</span></td><td class="${x.b?'g':'r'}" style="text-align:left">${x.b?'Buy':'Sell'}</td><td>${usd(x.q*PX.PUMP)}</td><td class="hm">${num(x.q)}</td><td>${num(x.n)}</td><td class="hm pay">+${num(x.q*x.c.rate)}</td><td>${x.me?'<b>You</b>':esc(short(x.w))}</td></tr>`;
const okTx=x=>!big||x.q*PX.PUMP>=100;
function tab(){const c=cur,e=$('#tab');if(!e||!c)return;$('#bigl').hidden=tb!=='tx';
 if(tb==='tx'){e.innerHTML=`<table><thead><tr><th>Time</th><th style="text-align:left">Type</th><th>Value</th><th class="hm">$PUMP</th><th>$${esc(c.t)}</th><th class="hm">To holders</th><th>Wallet</th></tr></thead><tbody id="txs">${c.tx.filter(okTx).slice(0,18).map(x=>txr(x)).join('')}</tbody></table>${c.tx.filter(okTx).length?'':'<p class="mut" style="padding:20px">No trades yet. Be the first to buy.</p>'}`}
 if(tb==='ho'){const rows=[...c.top.map(h=>({w:short(h.w),s:h.s,l:h.w===c.by?'Creator':''})),{w:c.grad?'PumpSwap pool':'Bonding curve',s:Math.max(0,1-out(c)/SUP),l:'Not counted'}];const u=U.hold[c.id];if(u&&u.n>0)rows.push({w:'You',s:u.n/SUP,l:''});rows.sort((a,b)=>b.s-a.s);e.innerHTML=`<table><thead><tr><th>Wallet</th><th style="width:38%"></th><th>Share</th><th>Value</th></tr></thead><tbody>${rows.map(h=>`<tr><td>${h.w} <span class="mut sm">${h.l}</span></td><td><span style="display:block;height:10px;border-radius:5px;background:${h.l==='Not counted'?'#5b6070':'var(--mint)'};width:${Math.max(1.5,h.s*100/Math.max(.01,rows[0].s))}%"></span></td><td>${(h.s*100).toFixed(2)}%</td><td>${usd(h.s*capU(c))}</td></tr>`).join('')}</tbody></table>`}
 if(tb==='pa')e.innerHTML=`<div class="row sp" style="padding:8px 20px 14px"><span class="mut">In the vault for the next payout</span><b class="pay">${num(c.vault)} $PUMP</b></div>${c.pays.length?`<table><thead><tr><th>Sent</th><th>$PUMP</th><th>Value</th><th>Wallets paid</th></tr></thead><tbody>${c.pays.slice(0,14).map(p=>`<tr><td>${ago(p.t)==='now'?'now':ago(p.t)+' ago'}</td><td class="pay">${num(p.q)}</td><td>${usd(p.q*PX.PUMP)}</td><td>${p.n.toLocaleString('en')}</td></tr>`).join('')}</tbody></table>`:'<p class="mut" style="padding:0 20px 20px">No payouts yet. The first goes out once enough trades have filled the vault.</p>'}`;
 if(tb==='ch')e.innerHTML=`<div class="say"><form id="sf"><input id="si" maxlength="180" placeholder="Say something about $${esc(c.t)}" aria-label="Message"><button class="btn pri">Post</button></form></div>${c.say.slice().sort((a,b)=>b.t-a.t).map(s=>`<div class="say"><span class="mut sm">${s.me?'You':short(s.w)}, ${ago(s.t)}</span><p style="overflow-wrap:anywhere">${esc(s.m)}</p></div>`).join('')}`}
function live(x){stats();flash($('#cm'),x.b);if(tb==='tx'&&okTx(x)){const b=$('#txs');if(b){b.insertAdjacentHTML('afterbegin',txr(x,true));while(b.children.length>18)b.lastChild.remove();const e=$('#tab > p');if(e)e.remove()}}if(tb==='pa')tab();tick();quote()}

/* chart (TradingView Lightweight Charts) */
const mul=()=>unit==='mc'?PX.PUMP:1/SUP;
function bars(c){const s=iv*60,m=mul(),o=[];for(const k of c.h){const t=Math.floor(k.t/s)*s;let b=o[o.length-1];if(!b||b.time!==t)o.push(b={time:t,open:k.o*m,high:k.h*m,low:k.l*m,close:k.c*m,v:0});b.high=Math.max(b.high,k.h*m);b.low=Math.min(b.low,k.l*m);b.close=k.c*m;b.v+=k.v}return o}
const vb=b=>({time:b.time,value:b.v,color:b.close>=b.open?'#4ade8044':'#ff808044'}),lb=b=>({time:b.time,value:b.close});
function chart(){const e=$('#chart');if(!e||!cur)return;if(ch){try{ch.remove()}catch{}ch=null}e.textContent='';const L=self.LightweightCharts;if(!L){e.innerHTML='<p class="mut" style="padding:40px 16px">Loading chart…</p>';return}
 ch=L.createChart(e,{autoSize:true,layout:{background:{color:'transparent'},textColor:'#a0a6b3',fontFamily:'Inter,sans-serif',fontSize:13},grid:{vertLines:{visible:false},horzLines:{color:'#262932'}},rightPriceScale:{borderVisible:false,scaleMargins:{top:.08,bottom:.22}},timeScale:{borderVisible:false,timeVisible:true,rightOffset:4,barSpacing:9},crosshair:{mode:0},localization:{priceFormatter:v=>unit==='mc'?usd(v):tiny(v)}});
 const pf={type:'custom',minMove:unit==='mc'?.01:1e-9,formatter:v=>unit==='mc'?usd(v):tiny(v)};
 ser=kind==='c'?ch.addCandlestickSeries({upColor:'#4ade80',downColor:'#ff8080',wickUpColor:'#4ade80',wickDownColor:'#ff8080',borderVisible:false,priceFormat:pf}):ch.addAreaSeries({lineColor:'#86efac',topColor:'#86efac55',bottomColor:'#86efac00',lineWidth:3,priceFormat:pf});
 volS=ch.addHistogramSeries({priceScaleId:'v',priceFormat:{type:'volume'},lastValueVisible:false,priceLineVisible:false});ch.priceScale('v').applyOptions({scaleMargins:{top:.84,bottom:0}});
 const b=bars(cur);ser.setData(kind==='c'?b:b.map(lb));volS.setData(b.map(vb));marks();if(b.length<30)ch.timeScale().fitContent()}
function marks(){const s=iv*60,a=(my[cur.id]||[]).map(m=>({time:Math.floor(m.t/1e3/s)*s,position:m.b?'belowBar':'aboveBar',color:m.b?'#ffffff':'#ff8080',shape:m.b?'arrowUp':'arrowDown',text:m.b?'You bought':'You sold'}));ser.setMarkers(a)}
function tick(){if(!ch)return;const s=iv*60,c=cur,last=c.h[c.h.length-1],t=Math.floor(last.t/s)*s,m=mul();let b=null;for(let i=c.h.length-1;i>=0&&c.h[i].t>=t;i--){const k=c.h[i];if(!b)b={time:t,close:k.c*m,high:k.h*m,low:k.l*m,v:0};b.open=k.o*m;b.high=Math.max(b.high,k.h*m);b.low=Math.min(b.low,k.l*m);b.v+=k.v}try{ser.update(kind==='c'?b:lb(b));volS.update(vb(b))}catch{chart()}}

/* trade box */
let side='b',pay='PUMP',slip=2;
function form(){const c=cur,b=side==='b',u=U.hold[c.id];$('#trade').innerHTML=`<div class="two"><button data-sd="b" aria-pressed="${b}">Buy</button><button class="sl" data-sd="s" aria-pressed="${!b}">Sell</button></div>
<div class="amt"><div class="row sp"><label for="am" class="sm mut">${b?'You pay':'You sell'}</label><span class="sm mut" id="tbal"></span></div><div class="row"><input id="am" inputmode="decimal" placeholder="0" autocomplete="off"><select id="pc" aria-label="Currency">${b?['PUMP','SOL','USDC'].map(p=>`<option ${p===pay?'selected':''}>${p}</option>`).join(''):`<option>${esc(c.t)}</option>`}</select></div></div>
<div class="qk">${(b?{PUMP:['5,000','25,000','100,000','Max'],SOL:['0.1','0.5','1','Max'],USDC:['20','50','100','Max']}[pay]:['25%','50%','75%','100%']).map(v=>`<button data-qk="${v}">${v}</button>`).join('')}</div>
<dl><div><dt>You get</dt><dd id="q1"></dd></div><div><dt>Price impact</dt><dd id="q2"></dd></div><div><dt>Sent to holders</dt><dd id="q3" class="pay"></dd></div><div><dt>Pump${c.grad?' and pool':''} fee</dt><dd id="q4"></dd></div><div style="align-items:center"><dt>Max slippage</dt><dd><select id="sl" aria-label="Max slippage" style="background:var(--up2);border:0;border-radius:9px;min-height:40px;padding:0 8px">${[1,2,5,10].map(v=>`<option value="${v}" ${v===slip?'selected':''}>${v}%</option>`).join('')}</select></dd></div></dl>
<button class="btn w ${b?'pri':'sellb'}" id="tgo"></button><p class="sm mut" id="tn" style="margin-top:9px;text-align:center"></p>`;balances();quote()}
const amt=()=>parseFloat(($('#am')?.value||'').replace(/,/g,''))||0;
const avail=()=>side==='b'?U.bal[pay]:(U.hold[cur.id]?.n||0);
function balances(){$('#conn').textContent=U.on?num(U.bal.PUMP)+' $PUMP':'Connect';$('#conn').title=U.on?'Open wallet':'';const e=$('#tbal');if(e&&cur)e.textContent=U.on?'Balance '+num(avail(),2):''}
function quote(){if(!$('#tgo')||!cur)return;const c=cur,b=side==='b',a=amt(),f=fee(c);let P,g,after;if(b){P=a*PX[pay]/PX.PUMP;const nt=K/(c.vq+P*(1-f));g=c.vt-nt;after=K/nt/nt}else{const nq=K/(c.vt+a);P=c.vq-nq;g=P*(1-f);after=nq/(K/nq)}
 const im=a?Math.abs(after/price(c)-1)*100:0;$('#q1').textContent=a?`${num(g,2)} ${b?'$'+c.t:'$PUMP'}`:'0';$('#q2').textContent=im.toFixed(im<1?2:1)+'%';$('#q2').className=im>10?'r':'';$('#q3').textContent=num(P*c.rate)+' $PUMP';$('#q4').textContent=num(P*(f-c.rate))+' $PUMP';
 const t=$('#tgo'),n=$('#tn');let m='',l=(b?'Buy $':'Sell $')+c.t,off=false;if(!U.on)l='Connect to trade';else if(!a){l='Enter an amount';off=true}else if(a>avail()*1.000001){l=`Not enough ${b?pay:'$'+c.t}`;off=true}
 if(b&&pay!=='PUMP')m=`Swaps ${pay} to $PUMP, then to $${c.t}`;if(im>10)m='This trade moves the price a lot. Try a smaller amount.';t.textContent=l;t.disabled=off;n.textContent=m}
function go(){if(!U.on)return connect();const c=cur,b=side==='b',a=Math.min(amt(),avail());if(!(a>0))return;const h=U.hold[c.id]||(U.hold[c.id]={n:0,cost:0,rew:0,due:0});(my[c.id]=my[c.id]||[]).push({t:Date.now(),b});
 if(b){U.bal[pay]-=a;const P=a*PX[pay]/PX.PUMP,n=trade(c,true,P,U.w,true);h.n+=n;h.cost+=P*PX.PUMP;toast(`Bought ${num(n)} $${c.t}`)}
 else{const part=a/h.n,P=trade(c,false,a,U.w,true);h.cost*=1-part;h.n-=a;if(h.n<1e-6)h.n=0;U.bal.PUMP+=P;toast(`Sold for ${num(P)} $PUMP`)}
 if(!still)$('#trade').animate([{transform:'scale(1)'},{transform:'scale(.97)'},{transform:'scale(1.015)'},{transform:'scale(1)'}],{duration:380});if(ch)marks();form();stats();if(tb==='ho')tab()}
const LOGO='<svg viewBox="-9 -8 66 64"><rect x="-9" y="-8" width="66" height="64" rx="16"/><g transform="translate(3 0)"><path class="lp" d="M12.800 4h15.800a15.500 15.500 0 0 1 -2.400 31h-6.200l-1.500 9H6.500Z"/><path class="la" d="M26 10.500 16.500 20h5l-1.200 7.500h7.500L29 20h5Z"/></g></svg>';
const WAL=[['Phantom','https://phantom.com/download',()=>self.phantom?.solana],['Solflare','https://solflare.com/download',()=>self.solflare],['Backpack','https://backpack.app/download',()=>self.backpack]];
const wd=$('#wd'),top=t=>`<div class="row sp"><h2>${t}</h2><button class="xx" data-close aria-label="Close">×</button></div>`;let after=null,wtok=0;
function wallet(msg=''){const f=WAL.map(([n,u,g])=>{let p;try{p=g()}catch{}return p?`<button data-w="${n}"><i>${n[0]}</i>${n}<span class="ok">Detected</span></button>`:`<a href="${u}" rel="noopener" target="_blank"><i>${n[0]}</i>${n}<span>Install</span></a>`});
 $('#wi').innerHTML=U.on?`${top('Wallet')}<div class="wb"><div><span class="mut">${esc(U.src)}</span><button data-copy="${esc(U.w)}" class="pay">${short(U.w)} Copy</button></div></div><div class="wb"><div><span>$PUMP</span><b>${Math.round(U.bal.PUMP).toLocaleString('en')}</b></div><div><span>SOL</span><b>${U.bal.SOL.toFixed(2)}</b></div><div><span>USDC</span><b>${U.bal.USDC.toFixed(2)}</b></div><div><span>Earned from holding</span><b class="pay">${num(U.got)} $PUMP</b></div></div><p class="sm mut">Balances are samples until trading goes live.</p><div class="row" style="margin-top:18px"><a class="btn pri" style="flex:1" href="#rewards">View rewards</a><button class="btn" style="flex:1" id="wout">Disconnect</button></div>`
 :`${top('Connect a wallet')}<div class="wl"><button class="dm" data-w="Demo"><i>${LOGO.replace(/<rect[^>]*>/,'')}</i>Demo wallet<span>Try it now</span></button>${f.join('')}</div>${msg?`<p class="err" role="alert" style="margin-bottom:12px">${esc(msg)}</p>`:''}<p class="sm mut">Connecting shares your public address and nothing else. PumpChain never asks for your seed phrase.</p>`;if(!wd.open)wd.showModal()}
async function hook(n){const id=++wtok;$('#wi').innerHTML=`${top(n==='Demo'?'Demo wallet':n)}<div class="cn">${LOGO}<p>${n==='Demo'?'Loading sample balances':'Approve the request in '+n}</p></div>`;let w='Demo'+key(40);try{if(n==='Demo')await new Promise(r=>setTimeout(r,still?100:1100));else{const p=WAL.find(a=>a[0]===n)[2](),r=await p.connect();w=String(r?.publicKey||p.publicKey)}}catch{if(id===wtok&&wd.open)wallet(n+' did not connect. Try again or use the demo wallet.');return}
 if(id!==wtok||!wd.open)return;U.on=true;U.w=w;U.src=n==='Demo'?'Demo wallet':n;wd.close();toast(n==='Demo'?'Demo wallet connected':n+' connected');sync();const a=after;after=null;a&&a()}
function sync(){balances();quote();if(cur)earn();if(view==='rewards')rewards()}
function connect(then){after=then||null;wallet()}
wd.addEventListener('close',()=>{wtok++});for(const d of[wd,$('#fd')])d.addEventListener('click',e=>{if(e.target===d||e.target.closest('a[href^="#"]'))d.close()});
$('#fd').addEventListener('close',()=>$('#fv').innerHTML='');
const FILMS=[['launch','Launch anything'],['bump','Buy it. Bump it.'],['paid','You get paid']];
$('#films').innerHTML=FILMS.map(([f,n])=>`<div class="fw"><button class="film" data-film="${f}" aria-label="Play film: ${n}"><img src="media/${f}.jpg" alt="" loading="lazy"><span><svg width="16" height="18" viewBox="0 0 13 14"><path d="M1 0v14l12-7Z" fill="#0c0d10"/></svg></span></button><p>${n}</p></div>`).join('');

/* ---------- rewards ---------- */
function rewards(){const mineL=coins.filter(c=>U.hold[c.id]?.n>0),due=Object.values(U.hold).reduce((a,h)=>a+h.due,0),best=[...coins].sort((a,b)=>b.vol*b.rate-a.vol*a.rate).slice(0,8);const nm=c=>`<a class="row" href="#coin-${c.id}">${av(c)}<span class="nm"><b>${esc(c.name)}</b><br><span class="mut sm">$${esc(c.t)}</span></span></a>`;
$('#rew').innerHTML=`<h1>Rewards</h1><div class="rh"><span class="n" id="rg">${num(U.got+due,2)}</span><p>${U.on?`$PUMP earned from coins you hold. ${num(due)} is waiting for the next payout, the rest is in your wallet.`:'$PUMP earned. Connect a wallet to see what your coins pay you.'}</p>${U.on?'':'<button class="btn" data-conn>Connect</button>'}</div>
${U.on?`<h2 style="margin-bottom:14px">Your coins</h2>${mineL.length?`<div class="box" style="margin-bottom:44px;padding:6px 0"><table><thead><tr><th>Coin</th><th>Worth</th><th class="hm">Profit</th><th>Earned</th></tr></thead><tbody>${mineL.map(c=>{const h=U.hold[c.id],v=h.n*price(c)*PX.PUMP,p=v-h.cost;return`<tr><td>${nm(c)}</td><td>${usd(v)}</td><td class="hm ${p<0?'r':'g'}">${usd(p)}</td><td class="pay">${num(h.rew+h.due)}</td></tr>`}).join('')}</tbody></table></div>`:'<p class="mut" style="margin-bottom:44px">You don\'t hold any coins yet. Buy one below to start earning.</p>'}`:''}
<h2 style="margin-bottom:14px">Top paying coins</h2><div class="box" style="padding:6px 0"><table><thead><tr><th>Coin</th><th class="hm">Holder cut</th><th>Paid, 24h</th><th class="hm">Volume, 24h</th><th>Total paid</th></tr></thead><tbody>${best.map(c=>`<tr><td>${nm(c)}</td><td class="hm">${cut(c.rate)}</td><td class="pay">${num(c.vol/PX.PUMP*c.rate)}</td><td class="hm">${usd(c.vol)}</td><td>${num(c.paid+c.vault)}</td></tr>`).join('')}</tbody></table></div><p class="sm mut" style="margin-top:12px">Amounts are in $PUMP. Past payouts don't promise future ones.</p>`}

/* ---------- launch ---------- */
let img='';const F=()=>({name:$('#ln').value.trim(),t:$('#lt').value.trim().replace(/^\$/,'').toUpperCase(),rate:$('#lr').value/1e4,about:$('#ld').value.trim()});
function preview(){const f=F(),r=f.rate;$('#lr').style.setProperty('--p',(r/.03*100)+'%');$('#rn').textContent=cut(r);$('#rt').textContent=`Every $1,000 traded sends about $${+(r*1000).toFixed(2)} in $PUMP to holders. Total fee on the curve is ${+((r+FEE.curve)*100).toFixed(2)}%. A higher cut pays more, but makes trading cost more.`;
 const c={name:f.name||'Your coin',t:f.t||'TICKER',img,art:anyArt(f.t||'x'),rate:r,born:Date.now(),vol:0,h:[{t:0,o:CAP0,c:CAP0},{t:1,o:CAP0,c:CAP0}]};setCap(c,CAP0);$('#pv').innerHTML=`<div class="box card">${inner(c)}</div>`;$('#dv').innerHTML=img?`<img alt="" src="${esc(img)}">`:c.art}
function readImg(f){if(!f)return;if(!/^image\/(png|jpeg|gif|webp)$/.test(f.type)){$('#le').textContent='That file is not a PNG, JPG, GIF or WebP.';return}if(f.size>4e6){$('#le').textContent='That picture is over 4 MB. Pick a smaller one.';return}const r=new FileReader();r.onload=()=>{img=r.result;$('#le').textContent='';preview()};r.readAsDataURL(f)}
const url=(s,h)=>{s=s.trim();if(!s||s===h)return'';if(!/^https?:\/\//.test(s))s='https://'+s;try{return new URL(s).href}catch{return''}};
function launch(e){e.preventDefault();const f=F(),b=parseFloat($('#lb').value.replace(/,/g,''))||0,er=m=>$('#le').textContent=m;if(!f.name){$('#ln').focus();return er('Give your coin a name.')}if(!/^[A-Z0-9]{1,10}$/.test(f.t)){$('#lt').focus();return er('Tickers use 1 to 10 letters or numbers.')}if(!U.on)return connect(()=>$('#lf').requestSubmit());if(b>U.bal.PUMP)return er(`Your first buy is more than your ${num(U.bal.PUMP)} $PUMP balance.`);er('');
 const c=add({...f,img,art:anyArt(f.t),born:Date.now(),vol:0,hold:1,xl:url($('#lx').value,'x.com/'),web:url($('#lw').value,'https://'),by:U.w,top:[]},true);setCap(c,CAP0);c.h.push({t:Math.floor(Date.now()/6e4)*60-60,o:CAP0,h:CAP0,l:CAP0,c:CAP0,v:0});c.hot=9e5;c.bump=Date.now();setTimeout(newest,2600);
 if(b>0){const h=U.hold[c.id]={n:0,cost:b*PX.PUMP,rew:0,due:0};U.bal.PUMP-=b;h.n=trade(c,true,b,U.w,true);my[c.id]=[{t:Date.now(),b:true}];c.top.push({w:U.w,s:h.n/SUP})}
 const o=document.createElement('div');o.className='join';o.innerHTML=burst(c.col,3)+av(c)+`<span class="tag">$${esc(c.t)} is live</span>`;document.body.append(o);
 setTimeout(()=>{nav('#coin-'+c.id);$('#lf').reset();img='';preview();o.animate([{opacity:1},{opacity:0}],{duration:350,fill:'forwards'}).onfinish=()=>o.remove()},still?900:2300);balances()}

/* ---------- routing and events ---------- */
const toPath=h=>{h=h.slice(1);return'/'+(h==='home'?'':h.replace(/^(coin|docs)-/,'$1/'))},href=h=>CLEAN?toPath(h):h;
const where=()=>CLEAN&&!location.hash?location.pathname.slice(1).replace(/\/$/,'').replace('/','-')||'home':location.hash.slice(1)||'home';
function nav(h){if(CLEAN){history.pushState(null,'',toPath(h));route()}else if(location.hash===h)route();else location.hash=h}
let seenIO;function clips(){if(seenIO)seenIO.disconnect();seenIO=new IntersectionObserver(es=>{for(const e of es){const v=e.target;if(e.isIntersecting&&fx){if(!v.src)v.src=`media/${v.dataset.v}.mp4`;v.play().catch(()=>{})}else v.pause()}},{threshold:.2});$$('video[data-v]').forEach(v=>{v.poster=`media/${v.dataset.v}.jpg`;v.muted=true;if(v.offsetParent)seenIO.observe(v)})}
function docs(id){const D=self.DOCS,i=Math.max(0,D.findIndex(d=>d[0]===id)),d=D[i];document.title=d[2]+' - PumpChain docs';let g='';$('#dn').innerHTML=D.map(x=>`${g!==x[1]?`<b>${g=x[1]}</b>`:''}<a href="#docs-${x[0]}" ${x===d?'aria-current="page"':''}>${x[2]}</a>`).join('');
 $('#dc').innerHTML=`<h1>${d[2]}</h1>${d[3]}<div class="pn">${i?`<a class="btn" href="#docs-${D[i-1][0]}">${D[i-1][2]}</a>`:'<span></span>'}${D[i+1]?`<a class="btn pri" href="#docs-${D[i+1][0]}">${D[i+1][2]}</a>`:''}</div>`;for(const p of $$('#dc pre')){const w=document.createElement('div');w.className='cd';p.replaceWith(w);w.append(p);const b=document.createElement('button');b.textContent='Copy';b.dataset.copy=p.textContent;w.append(b)}const a=$('#dn [aria-current]');if(a&&innerWidth<=900)$('#dn').scrollLeft=a.offsetLeft-60}
const VIEWS=['home','coin','launch','rewards','docs'];
function route(){let h=where(),c=null,d='';if(h==='how')h='docs';if(h.startsWith('coin-')){c=by[h.slice(5)];h=c?'coin':'home'}if(h.startsWith('docs')){d=h.slice(5);h='docs'}if(!VIEWS.includes(h))h='home';view=h;if(h!=='coin'){cur=null;if(ch){ch.remove();ch=null}document.title='PumpChain'}
 for(const v of VIEWS)$('#v-'+v).hidden=v!==h;$$('header nav a').forEach(a=>a.getAttribute('href')==='#'+h?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));$('#hits').hidden=true;
 if(h==='home'){board();facts();king()}if(h==='coin')coin(c);if(h==='rewards')rewards();if(h==='launch')preview();if(h==='docs')docs(d);clips();scrollTo(0,0)}
addEventListener('popstate',()=>CLEAN&&route());document.addEventListener('click',e=>{const a=e.target.closest('a');if(!CLEAN||!a||e.metaKey||e.ctrlKey||e.shiftKey)return;const r=a.getAttribute('href')||'';if(r[0]==='#'){e.preventDefault();nav(r)}else if(a===$('#stage')||a.id==='p1'||a.id==='p2'){e.preventDefault();history.pushState(null,'',r);route()}});
addEventListener('hashchange',route);
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b){if(!e.target.closest('.find'))$('#hits').hidden=true;return}const d=b.dataset;
 if(b.id==='conn'||'conn'in d)connect();if('close'in d)b.closest('dialog').close();if(d.w)hook(d.w);if(b.id==='wout'){U.on=false;wd.close();toast('Wallet disconnected');sync()}if(d.film){$('#fv').innerHTML=`<video src="media/${d.film}.mp4" poster="media/${d.film}.jpg" controls autoplay playsinline></video>`;$('#fd').showModal()}if(b.id==='toboard')$('#btop').scrollIntoView({behavior:still?'auto':'smooth'});if(d.t){bt=d.t;board()}if('l'in d){lay=d.l;board()}if(d.copy)copy(d.copy);
 if(d.iv){iv=+d.iv;chart();press()}if(d.k){kind=d.k;chart();press()}if(d.u){unit=d.u;chart();press()}if(d.tb){tb=d.tb;tab();press()}if(d.sd){side=d.sd;form()}
 if(d.jump){side=d.jump;form();$('#trade').scrollIntoView({block:'center',behavior:still?'auto':'smooth'})}
 if(d.qk){const v=d.qk,m=avail();$('#am').value=v==='Max'||v==='100%'?m:v.endsWith('%')?m*parseFloat(v)/100:v;quote()}if(b.id==='tgo')go()});
document.addEventListener('input',e=>{const i=e.target.id;if(i==='am')quote();if(i==='q')hits();if(['ln','lt','lr'].includes(i))preview()});
document.addEventListener('change',e=>{const i=e.target.id;if(i==='pc'&&side==='b'){pay=e.target.value;form()}if(i==='sl')slip=+e.target.value;if(i==='big'){big=e.target.checked;tab()}if(i==='fx'){fx=e.target.checked;document.body.classList.toggle('nofx',!fx);clips();try{localStorage.setItem('pc-fx',fx?1:0)}catch{}}if(i==='img')readImg(e.target.files[0])});
document.addEventListener('submit',e=>{if(e.target.id==='lf')launch(e);if(e.target.id==='sf'){e.preventDefault();const v=$('#si').value.trim();if(v){cur.say.push({me:1,w:U.w,t:Date.now(),m:v});tab();$('#si').focus()}}});
function hits(){const q=$('#q').value.trim().toLowerCase().replace(/^\$/,''),L=coins.filter(c=>!q||(c.name+' '+c.t+' '+c.ca).toLowerCase().includes(q)).slice(0,6);$('#hits').hidden=false;$('#hits').innerHTML=L.map(c=>`<a href="#coin-${c.id}">${av(c).replace('class="av"','class="av" style="width:40px;height:40px"')}<span class="nm" style="flex:1"><b>${esc(c.name)}</b><br><span class="mut sm">$${esc(c.t)}</span></span><span>${usd(capU(c))}</span></a>`).join('')||'<p class="mut">No coin matches that.</p>'}
$('#q').onfocus=hits;$('#q').onkeydown=e=>{if(e.key==='Enter'){const a=$('#hits a');if(a){nav(a.getAttribute('href'));e.target.value='';e.target.blur()}}};
document.addEventListener('keydown',e=>{if(e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){e.preventDefault();$('#q').focus()}if(e.key==='Escape'){$('#hits').hidden=true;$('#q').blur()}});
const dz=$('#drop');dz.ondragover=e=>{e.preventDefault();dz.classList.add('ov')};dz.ondragleave=()=>dz.classList.remove('ov');dz.ondrop=e=>{e.preventDefault();dz.classList.remove('ov');readImg(e.dataTransfer.files[0])};
$('#stage').onmouseenter=()=>hov=true;$('#stage').onmouseleave=()=>hov=false;

/* ---------- sample trades keep the market moving ---------- */
function bot(){if(document.hidden)return;const c=cur&&Math.random()<.6?cur:coins[Math.random()*Math.random()*coins.length|0];c.base=c.base||cap(c);const q=Math.min(Math.exp(7.3+(Math.random()+Math.random()+Math.random()-1.5)*2.6),c.vq*.04),up=Math.random()<(cap(c)>c.base*1.35?.4:cap(c)<c.base*.8?.68:.54);if(up)trade(c,true,q,key(44));else{const have=(out(c)-(U.hold[c.id]?.n||0))*.2,n=Math.min(q/price(c),have);if(n>1e3)trade(c,false,n,key(44))}}
setInterval(bot,800);setInterval(payout,16000);
setInterval(()=>{if(view==='home'&&bt!=='bump'&&!$('#board:hover')&&!$('#board :focus-visible'))board()},5000);
setInterval(()=>{$$('[data-ago]').forEach(e=>e.textContent=ago(+e.dataset.ago))},1000);
setInterval(()=>{if(view==='rewards'){const e=$('#rg');if(e)e.textContent=num(U.got+Object.values(U.hold).reduce((a,h)=>a+h.due,0),2)}},1000);

/* keep what you typed on the launch form when a new version loads */
const hot=self.claude?.hot,ids=['ln','lt','ld','lx','lw','lr','lb'];hot?.snapshot?.(()=>({v:ids.map(i=>$('#'+i).value)}));
const start=d=>{d?.v?.forEach((x,i)=>{if(x)$('#'+ids[i]).value=x});try{if(localStorage.getItem('pc-fx')==='0')fx=false}catch{}$('#fx').checked=fx;document.body.classList.toggle('nofx',!fx);preview();balances();stage(by.boi.tx[0],true);const z=by.screm;$('#p1').innerHTML=pill(z.tx[0],`${z.tx[0].w.slice(0,5)} bought ${usd(z.tx[0].q*PX.PUMP)} of $${z.t}`);newest();lastStage=Date.now();route()};
hot?.ready?hot.ready(start):start(hot?.data);
const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/lightweight-charts@4.2.3/dist/lightweight-charts.standalone.production.js';s.onload=()=>cur&&chart();s.onerror=()=>{const e=$('#chart');if(e)e.innerHTML='<p class="mut" style="padding:40px 16px">The chart library did not load. Refresh to try again.</p>'};document.head.append(s);
}
