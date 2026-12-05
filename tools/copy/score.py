# how far the copy is from the original: mean colour error (CIE Lab ΔE) over the whole page and over ink
import sys, numpy as np
from PIL import Image
from skimage.color import rgb2lab
a = Image.open(sys.argv[1]).convert('RGB'); b = Image.open(sys.argv[2]).convert('RGB').resize(a.size, Image.LANCZOS)
A = rgb2lab(np.asarray(a) / 255.); Bq = rgb2lab(np.asarray(b) / 255.)
d = np.sqrt(((A - Bq) ** 2).sum(-1)); ink = (np.asarray(a).sum(-1) < 680) | (np.asarray(b).sum(-1) < 680)
ia = np.asarray(a).sum(-1) < 680; ib = np.asarray(b).sum(-1) < 680
print('dE page %.2f  dE ink %.2f  ink IoU %.3f' % (d.mean(), d[ink].mean(), (ia & ib).sum() / (ia | ib).sum()))
