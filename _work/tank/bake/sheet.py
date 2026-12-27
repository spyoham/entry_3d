import sys
from PIL import Image
out,cols,*fs=sys.argv[1:]; cols=int(cols); im=[Image.open(f).convert('RGB') for f in fs]; w=max(i.width for i in im); h=max(i.height for i in im); rows=(len(im)+cols-1)//cols
s=Image.new('RGB',(w*cols,h*rows),'white')
for k,i in enumerate(im): s.paste(i,(k%cols*w,k//cols*h))
s.save(out); print(s.size)
