import * as T from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
const q=new URLSearchParams(location.search),W=+q.get('w')||1920,H=+q.get('h')||928,D=8,BG='#86efac';
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(W,H);r.setPixelRatio(1);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.toneMapping=T.NoToneMapping;document.body.style.margin=0;document.body.append(r.domElement);
const s=new T.Scene();s.background=new T.Color(BG);s.environment=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.03).texture;s.environmentIntensity=.55;
const cam=new T.PerspectiveCamera(28,W/H,.1,80);cam.position.set(0,3.6,15);cam.lookAt(0,1.45,0);
const sun=new T.DirectionalLight('#fff6df',2.6);sun.position.set(-6,13,9);sun.castShadow=true;sun.shadow.mapSize.set(3072,3072);Object.assign(sun.shadow.camera,{left:-11,right:11,top:9,bottom:-9,near:1,far:40});sun.shadow.bias=-.0006;sun.shadow.normalBias=.02;sun.shadow.radius=5;s.add(sun,new T.HemisphereLight('#ffffff','#1f7f48',.75));
let sd=7;const R=()=>{sd|=0;sd=sd+0x6D2B79F5|0;let t=Math.imul(sd^sd>>>15,1|sd);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// coin
const face=(bump)=>{const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');x.fillStyle=bump?'#555':'#5fe08f';x.fillRect(0,0,512,512);x.translate(256,256);x.beginPath();x.arc(0,0,205,0,7);x.fillStyle=bump?'#555':'#8ff5b4';x.fill();x.lineWidth=12;x.strokeStyle=bump?'#999':'#2fb765';x.stroke();x.scale(6.6,6.6);x.translate(-21,-24);x.fillStyle=bump?'#eee':'#0f2a1b';x.fill(new Path2D('M12.8 4h15.8a15.5 15.5 0 0 1-2.4 31h-6.2l-1.5 9H6.5Z'));x.fillStyle=bump?'#555':'#f4fff7';x.fill(new Path2D('M26 10.5 16.5 20h5l-1.2 7.500h7.500L29 20h5Z'));const t=new T.CanvasTexture(c);if(!bump)t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};
const CR=.52,TH=.1,prof=[[0,-TH*.62],[CR*.84,-TH*.62],[CR*.88,-TH],[CR*.97,-TH],[CR,-TH*.7],[CR,TH*.7],[CR*.97,TH],[CR*.88,TH],[CR*.84,TH*.62],[0,TH*.62]].map(p=>new T.Vector2(...p));
const body=new T.LatheGeometry(prof,44),bm=new T.MeshStandardMaterial({color:'#27b562',metalness:.35,roughness:.32});
const fg=new T.CircleGeometry(CR*.845,40);fg.rotateX(-Math.PI/2);fg.translate(0,TH*.63,0);const fb=fg.clone();fb.rotateZ(Math.PI);const fm=new T.MeshStandardMaterial({map:face(),bumpMap:face(true),bumpScale:2.2,metalness:.15,roughness:.38});
const hill=(x,z)=>-2.62+2.75*Math.exp(-(((x-4.7)/3.5)**2))+(z<0?.16*z:-.06*z)+.1*Math.sin(x*1.7+z);
const coins=[];
for(let x=-9;x<10;x+=.5)for(let z=-3.9;z<5.6;z+=.58)for(let k=0;k<(k<0?0:2);k++){const X=x+(R()-.5)*.55,Z=z+(R()-.5)*.55;coins.push({x:X,z:Z,y:hill(X,Z)-k*.26+(R()-.5)*.2,rx:(R()-.5)*(R()<.25?2.3:.95),rz:(R()-.5)*(R()<.25?2.3:.95),ry:R()*6.3,k,j:R(),f:R()<.5})}
// cast: photo, x, z, size, how deep it sits, jumps [time, height]
const CAST=[['AAAA',7.25,-1.9,4.5,-.13,[[1.0,.8],[3.4,.5],[4.1,.9],[6.9,.7]]],['NUTTY',1.1,-1.7,3.5,.08,[[1.3,.9],[4.4,1.1],[6.6,.6]]],['BOI',3.85,-.3,4.1,.12,[[.1,.75],[2.5,1],[4.9,.6],[6.3,.85]]],['LMAO',6.35,.9,3.2,.1,[[.6,.6],[3.0,.45],[5.6,.7]]],['SCREM',.6,.9,3.1,.16,[[1.9,.7],[3.7,.95],[7.1,.75]]]];
const ld=new T.TextureLoader(),cast=await Promise.all(CAST.map(async([n,x,z,sz,dp,J],i)=>{const t=await ld.loadAsync('stk/'+n+'.webp');t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;const g=new T.PlaneGeometry(sz,sz);g.translate(0,sz/2,0);const m=new T.Mesh(g,new T.MeshStandardMaterial({map:t,alphaTest:.5,alphaToCoverage:true,roughness:.75,metalness:0,side:T.DoubleSide,envMapIntensity:.9}));m.castShadow=m.receiveShadow=true;
 // thickness, like a card standee
 const back=new T.Mesh(g,new T.MeshStandardMaterial({color:'#d9dedb',alphaMap:null,map:t,alphaTest:.5,alphaToCoverage:true,emissive:'#ffffff',emissiveIntensity:.0}));const G=new T.Group();G.add(m);for(let k=1;k<5;k++){const b=new T.Mesh(g,new T.MeshStandardMaterial({map:t,alphaTest:.5,alphaToCoverage:true,color:'#8a8f8c'}));b.position.z=-k*.022;G.add(b)}s.add(G);return{G,x,z,sz,dp,J,i,b:hill(x,z)-sz*dp}}));
const mod=(a,b)=>((a%b)+b)%b,AIR=.74;
const pose=(c,t)=>{let y=0,sq=1,w=Math.sin(t/D*Math.PI*2*3+c.i*1.7)*.035;for(const[j,h]of c.J){const u=mod(t-j,D);if(u>D-.16){const e=(u-(D-.16))/.16;sq*=1-.13*Math.sin(e*Math.PI/2)}else if(u<AIR){const p=u/AIR;y=4*h*p*(1-p);sq*=1+.1*(1-Math.abs(2*p-1))*(p<.5?1:.5)-.13*Math.max(0,1-p*9);w+=Math.sin(p*Math.PI)*(c.i%2?-1:1)*.16}else if(u<AIR+.38){const e=(u-AIR)/.38;sq*=1-.17*Math.sin(e*Math.PI*2)*Math.exp(-e*2.4)}}return{y,sq,w}};
const top=(c)=>c.b+c.sz*(1-.13);
// rain: each coin falls, bounces, rests, sinks. All of it is a function of time modulo the loop, so there is no seam
const fall=[];const GR=17;for(let i=0;i<120;i++){const left=false&&R(),x=left?-8.5+R()*7:-.6+Math.pow(R(),.85)*9.2,z0=-2.6+R()*6;let z=z0;for(let k=0;k<2;k++)for(const[,cx,cz,cs]of CAST)if(Math.abs(x-cx)<cs*.5+.5&&Math.abs(z-cz)<.72)z=cz+(z<cz-.3?-.8:.8);fall.push({t:i/120*D+R()*.05,x,z,g:hill(x,z)+.1,v:R()*2,a:(R()-.5)*16,b:(R()-.5)*12,rx:(R()-.5)*1.1,rz:(R()-.5)*1.1,ry:R()*6,dx:(R()-.5)*.9,dz:R()*.12})}
const TOP=7.4;
const N=coins.length+fall.length,mk=(g,m)=>{const o=new T.InstancedMesh(g,m,N);o.castShadow=o.receiveShadow=true;o.frustumCulled=false;s.add(o);return o},I=[mk(body,bm),mk(fg,fm),mk(fb,fm)];
const o=new T.Object3D(),put=(i)=>{o.updateMatrix();I.forEach(m=>m.setMatrixAt(i,o.matrix))};
window.N=N;window.frame=t=>{const P=cast.map(c=>{const p=pose(c,t);c.G.position.set(c.x,c.b+p.y,c.z);c.G.scale.set(1/Math.sqrt(p.sq),p.sq,1);c.G.rotation.set(-.07,0,p.w);return p});
 coins.forEach((c,i)=>{let y=c.y,rx=c.rx,rz=c.rz,x=c.x,z=c.z;if(c.k===0)for(const a of cast){const dx=c.x-a.x,dz=c.z-a.z,d=Math.hypot(dx,dz*1.2);if(d>2.1)continue;const f=(1-d/2.1);for(const[j,h]of a.J){for(const[off,am]of[[.03,1],[AIR,1.15]]){const v=GR*.17*f*am*h*(.35+c.j),u=mod(t-j-off-d*.05,D),L=2*v/GR;if(u<L){y+=v*u-GR*u*u/2;const e=Math.sin(u/L*Math.PI);rx+=e*(c.j-.5)*1.6;rz+=e*(c.f?1:-1)*.8;x+=dx/(d+.3)*e*.1}}}}
  o.position.set(x,y,z);o.rotation.set(rx,c.ry,rz);o.scale.setScalar(1);put(i)});
 fall.forEach((c,i)=>{const u=mod(t-c.t,D),h=TOP-c.g,t1=(-c.v+Math.sqrt(c.v*c.v+2*GR*h))/GR,vi=(c.v+GR*t1)*.33,t2=2*vi/GR,t3=t2*.38;let y,x=c.x,z=c.z,sp=0,S=1;if(u<t1){y=TOP-c.v*u-GR*u*u/2;sp=(t1-u)+.0;sp=(t1-u+t2)}else if(u<t1+t2){const e=u-t1;y=c.g+vi*e-GR*e*e/2;sp=t2-e}else if(u<t1+t2+t3){const e=u-t1-t2;y=c.g+GR*t3/2*e-GR*e*e/2}else y=c.g;const m=Math.min(1,Math.max(0,(u-t1)/(t2+t3)));x+=c.dx*(m-1)*1;z+=c.dz*(m-1);const rest=u-t1-t2-t3;if(rest>1.6){y-=.55*Math.min(1,(rest-1.6)/1.2);if(rest>2.8)S=.0001}
  o.position.set(x,y,z);o.rotation.set(c.rx+c.a*sp*.55,c.ry,c.rz+c.b*sp*.55);o.scale.setScalar(S);put(coins.length+i)});
 I.forEach(m=>m.instanceMatrix.needsUpdate=true);r.render(s,cam);return r.domElement.toDataURL('image/jpeg',.95).slice(23)};
window.ok=1;
