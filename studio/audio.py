import numpy as np,wave
import os;os.makedirs('out',exist_ok=True)
SR=44100;rs=np.random.RandomState(4)
def T(d):return np.arange(int(d*SR))/SR
def lp(x,k):
    X=np.fft.rfft(x);f=np.fft.rfftfreq(len(x),1/SR);return np.fft.irfft(X/(1+(f/k)**4),len(x))
def hp(x,k):return x-lp(x,k)
kick=lambda d=.32,f=48,p=130:(lambda t:np.sin(6.283*(f*t+p/28*(1-np.exp(-t*28))))*np.exp(-t*9))(T(d))
clap=lambda:(lambda t:hp(rs.randn(len(t)),900)*(np.exp(-t*26)+.6*np.exp(-np.maximum(0,t-.015)*30)*(t>.015)))(T(.2))*.35
hat=lambda d=.05:(lambda t:hp(rs.randn(len(t)),7000)*np.exp(-t*70))(T(d))*.4
pop=lambda f=420:(lambda t:np.sin(6.283*(f*t+f*1.6*t*t*6))*np.exp(-t*34))(T(.13))
boom=lambda:(lambda t:np.sin(6.283*(38*t+4*(1-np.exp(-t*20))))*np.exp(-t*2.6)+lp(rs.randn(len(t)),700)*np.exp(-t*9)*1.2)(T(1.6))
whoosh=lambda d=.35:(lambda t:hp(lp(rs.randn(len(t)),3500),350)*(t/d)**2.2)(T(d))*.9
ding=lambda f=1600:(lambda t:(np.sin(6.283*f*t)+.5*np.sin(6.283*f*1.5*t)+.25*np.sin(6.283*f*2.76*t))*np.exp(-t*11))(T(.5))*.35
sq=lambda f,d=.1:(lambda t:np.sign(np.sin(6.283*f*t))*np.exp(-t*14))(T(d))*.3
pl=lambda f,d=.35:(lambda t:lp(2*((f*t)%1)-1,1800)*np.exp(-t*9))(T(d))*.55
def chord(fs,d=2.2):t=T(d);return sum(np.sin(6.283*f*t)+.3*np.sin(12.566*f*t) for f in fs)/len(fs)*np.exp(-t*1.4)*np.minimum(1,t*60)*.7
slam=lambda:(lambda t:np.tanh(3*np.sin(6.283*(55*t+5*(1-np.exp(-t*35))))*np.exp(-t*12)+1.6*rs.randn(len(t))*np.exp(-t*38)))(T(.28))
n=lambda m:440*2**((m-69)/12)
def run(name,D,ev):
    L=np.zeros(int((D+2)*SR));Rr=L.copy()
    for t,s,g,p in ev:
        i=int(max(0,t)*SR);s=s[:len(L)-i];L[i:i+len(s)]+=s*g*min(1,1-p);Rr[i:i+len(s)]+=s*g*min(1,1+p)
    a=np.stack([L,Rr],1)[:int(D*SR)];a=np.tanh(a*1.05);a/=abs(a).max()/.89;f=int(.5*SR);a[-f:]*=np.linspace(1,0,f)[:,None]
    w=wave.open(f'out/{name}.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((a*32767).astype('<i2').tobytes());w.close()
# 1: bouncy house, balloon pops
e=[(.05,whoosh(.3),.5,0)]
for i in range(7):e.append((.62+i*.125,sq(n(72+i*2),.07),.5,(-1)**i*.4))
for i in range(5):
    s=1.5+i;e+=[(s,pop(520),1,.2),(s,clap(),.8,0),(s+.8,whoosh(.2),.8,.3)]
    for m,o in zip([(60,64,67),(62,65,69),(64,67,71),(65,69,72),(67,71,74)][i],range(3)):e.append((s+.02+o*.06,pl(n(m+12)),.5,o*.3-.3))
for b in range(14):
    s=1.5+b*.5;e+=[(s,kick(),.95,0),(s+.25,hat(),.6,.3),(s+.375,hat(),.35,-.3),(s+.25,pl(n([36,38,40,41,43,36,36][b//2]),.22),.8,0)]
    if b%2:e.append((s,clap(),.6,0))
for i in range(9):e.append((6.5+i*.11+.17,pop(180+i*45),.9,rs.rand()-.5))
e+=[(8.36,whoosh(.24),1,0),(8.6,boom(),.9,0),(8.6,chord([n(m) for m in(48,60,64,67,74)]),.8,0),(9.6,pop(700),.6,0)];run('f1',11,e)
# 2: arcade slams
B=60/140;e=[(.05,whoosh(.3),.6,-.3)]
for i in range(8):e.append((i*B/2,sq(n([57,57,60,57][i%4]),.08),.5,.2*(-1)**i))
e+=[(B*2.5,slam(),1,0),(B*2.5+.03,sq(n(84),.12),.7,0),(B*2.5+.1,sq(n(91),.2),.7,0)]
for b in range(8):
    s=B*(4+b);e+=[(s,slam(),.95,0),(s,sq(n(69+b*2),.09),.6,-.3),(s+B/4,sq(n(76+b*2),.09),.5,.3),(s+B/2,kick(.2),.6,0),(s+B/2,sq(n(81+b*2),.09),.4,0),(s+B*.75,hat(),.6,.3)]
for b in range(5):
    s=B*(12+b);e+=[(s,slam(),1.15,0),(s,kick(),1,0),(s+B/2,clap(),.9,0)]
    for q in range(4):e.append((s+q*B/4,sq(n([45,57,45,60][q]+[0,3,5,7,10][b]),.09),.7,.2*(-1)**q))
s=B*17;e+=[(s+.2,slam(),1,0)]+[(s+.2+i*.08,sq(n(m),.16),.6,0) for i,m in enumerate((72,76,79,84,88))]+[(s+B*k,kick(),.8,0) for k in(1,2,3)]+[(s+B*3.5-.25,whoosh(.25),1,0)]
s=B*20.5;e+=[(s,boom(),.9,0),(s,chord([n(m) for m in(45,57,60,64,71)]),.7,0),(s+.35,sq(n(84),.1),.4,0),(s+.43,sq(n(91),.25),.4,0),(s+1,pop(700),.6,0)];run('f2',B*20.5+2.7,e)
# 3: deep pulse, trade ticks, coin rain
B=.6;e=[]
for i in range(48):e.append((i*.035/3.2+.05+i*.02,ding(700+i*26)[:2600],.25,i/24-1))
for b in range(15):
    e+=[(b*B,kick(.5,40,90),.95 if b>=3 else .55,0)]
    if b>=3:e+=[(b*B+B/2,hat(),.5,.3),(b*B+B*.75,pl(n([33,33,36,31][b//4%4]),.3),.9,0)]
    if b>=6 and b%2:e.append((b*B,clap(),.7,0))
e+=[(3*B-.3,whoosh(.3),.9,0),(3*B,chord([n(m) for m in(45,57,64,69)],1.6),.7,0),(6*B-.2,whoosh(.2),.7,0),(11*B-.35,whoosh(.35),1.1,0),(11*B,boom(),.7,0),(11*B,chord([n(m) for m in(48,60,64,67,72)],2.6),.8,0)]
for i in range(10):e.append((6*B+i*.3,pop(300 if i%3==0 else 620),.8,rs.rand()*1.2-.6))
for i in range(46):e.append((11*B+.25+i*.052+rs.rand()*.02,ding(rs.choice([1568,1760,2093,2349,2637])),.42,rs.rand()*1.6-.8))
s=15.5*B;e+=[(s,boom(),.8,0),(s,chord([n(m) for m in(41,53,60,64,69)]),.8,0),(s+1,pop(700),.6,0)];run('f3',s+2.9,e)
