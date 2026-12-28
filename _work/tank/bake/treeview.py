import numpy as np, os; from PIL import Image
S=256; O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','out'); K=6; s=np.zeros((K*S,8*S,3))
for k in range(K):
    a=np.fromfile(os.path.join(O,f'tree_{k}.bin'),np.float32).reshape(8,S,S,8)
    for v in range(8):
        q=a[v]; c=(np.clip(q[...,:3]/255*3,0,1)**.4545*255*(0.35+0.65*q[...,7:8])) if v%2 else (q[...,4:7]*.5+.5)*255; al=q[...,3:4]; s[k*S:k*S+S,v*S:v*S+S]=c*al+190*(1-al)
    m=a[...,3]>0.2; print(k,'filled',a[...,3].mean().round(3),'light',a[...,7][m].mean().round(3),'colour',a[...,:3][m].mean(0).round(1))
Image.fromarray(np.clip(s,0,255).astype(np.uint8)).save(os.path.join(O,'look_treekinds.png'))
