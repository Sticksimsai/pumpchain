import numpy as np,cv2
from PIL import Image
from rembg import remove,new_session
S=new_session('isnet-general-use')
def cut(src,out,boxes=None,keep_bottom=None):
    im=Image.open(src).convert('RGB')
    if boxes: im=im.crop(boxes)
    im=im.resize((im.width*1000//im.height,1000),3) if im.height<1000 else im
    m=np.array(remove(im,session=S,only_mask=True,post_process_mask=False)).astype(np.float32)/255
    b=(m>.5).astype(np.uint8);n,l,s,_=cv2.connectedComponentsWithStats(b);k=1+s[1:,4].argmax()
    near=cv2.dilate((l==k).astype(np.uint8),np.ones((15,15)));m*=near
    rgba=np.dstack([np.array(im),(np.clip((m-.15)/.7,0,1)*255).astype(np.uint8)]);Image.fromarray(rgba).save(out+'-raw.png')
    a=np.pad(rgba,((70,70),(70,70),(0,0)));A=a[...,3].astype(np.float32)/255
    solid=(A>.5).astype(np.uint8);r=18
    w=cv2.dilate(solid,cv2.getStructuringElement(2,(2*r+1,)*2));w=cv2.morphologyEx(w,cv2.MORPH_CLOSE,cv2.getStructuringElement(2,(31,31)));W=cv2.GaussianBlur(w.astype(np.float32),(0,0),3);W=np.clip((W-.35)/.3,0,1)
    c=a[...,:3]*A[...,None]+255*(1-A[...,None]);f=np.dstack([c,W*255]).astype(np.uint8)
    y,x=np.where(W>.05);f=f[y.min():y.max()+1,x.min():x.max()+1];h,wd=f.shape[:2];q=max(h,wd)
    o=np.zeros((q,q,4),np.uint8);o[q-h:,(q-wd)//2:(q-wd)//2+wd]=f
    Image.fromarray(o).resize((640,640),1).save(out+'.png')
cut('squirrel.jpg','PNUT');cut('punch.jpg','PUNCH');cut('moodeng.jpg','MOO',(240,0,1288,789));cut('moodeng2.jpg','MOO2',(240,0,1288,789))
