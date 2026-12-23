import numpy as np; from PIL import Image
S=256; s=np.zeros((3*S,8*S,3))
for k in range(3):
    a=np.fromfile(f'E:/entry_3d/_work/circuit/out/tree_{k}.bin',np.float32).reshape(8,S,S,8)
    for v in range(8):
        q=a[v]; c=q[...,:3]*q[...,7:8]*1.5 if v%2 else (q[...,4:7]*.5+.5)*255; al=q[...,3:4]; s[k*S:k*S+S,v*S:v*S+S]=c*al+150*(1-al)
    print(k,'alpha',a[...,3].mean().round(3),'ao',a[...,7][a[...,3]>0].mean().round(3),'col',a[...,:3][a[...,3]>0].mean(0).round(1))
Image.fromarray(np.clip(s,0,255).astype(np.uint8)).save('E:/entry_3d/_work/circuit/out/v9.png')
