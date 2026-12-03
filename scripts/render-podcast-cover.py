"""Render PowerLens Nigeria's original podcast show cover from its licensed display font."""
from argparse import ArgumentParser
from math import exp
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

SIZE = 3000
UNIT = SIZE / 1000


def colour(low, high, amount):
    return tuple(round(a + (b - a) * amount) for a, b in zip(low, high))


def dusk():
    # Build an original dusk gradient. No photographed location or external imagery is used.
    small = Image.new('RGB', (440, 440))
    pixels = []
    for y in range(small.height):
        yy = y / (small.height - 1)
        for x in range(small.width):
            xx = x / (small.width - 1)
            base = colour((7, 17, 32), (15, 57, 74), yy ** 1.2)
            blue = exp(-(((xx - 0.92) / 0.59) ** 2 + ((yy - 0.45) / 0.28) ** 2))
            amber = exp(-(((xx - 0.22) / 0.61) ** 2 + ((yy - 0.84) / 0.12) ** 2))
            base = colour(base, (16, 67, 90), 0.48 * blue)
            pixels.append(colour(base, (132, 82, 62), 0.77 * amber))
    small.putdata(pixels)
    return small.resize((SIZE, SIZE), Image.Resampling.BICUBIC)


def stroke(draw, points, ink, width):
    draw.line([(round(x*UNIT), round(y*UNIT)) for x, y in points], fill=ink,
              width=max(1, round(width*UNIT)), joint='curve')


def fill(draw, points, ink):
    draw.polygon([(round(x*UNIT), round(y*UNIT)) for x, y in points], fill=ink)


def wire(draw, origin, end, sag, ink, width):
    x0, y0 = origin
    x1, y1 = end
    steps = 110
    stroke(draw, [(x0 + (x1-x0)*k/steps,
                   y0 + (y1-y0)*k/steps + 4*sag*(k/steps)*(1-k/steps))
                  for k in range(steps+1)], ink, width)


def tower(draw, cx, top, scale, light, shade):
    # One open-truss steel pylon, with two crossarms, suspended insulators and a lattice base.
    def point(x, y):
        return cx + x*scale, top + y*scale
    def line(points, ink, width):
        stroke(draw, [point(x,y) for x,y in points], ink, width*scale)
    left = [(-3,0),(-19,66),(-17,122),(-25,176),(-34,218),(-56,285),(-74,348)]
    right = [(-x,y) for x,y in left]
    line(left,light,4.6)
    line(right,shade,4.6)
    for i in range(1,len(left)-1):
        line([left[i],right[i+1]],shade,2.5)
        line([right[i],left[i+1]],light,2.2)
        line([left[i],right[i]],shade,2.0)
    line([left[0],right[0]],light,3.7)
    for y, span, inner in [(65,93,19),(121,108,17)]:
        for side in (-1,1):
            crossarm=[(side*inner,y-19),(side*span,y),(side*span,y+5),(side*inner,y+5)]
            line(crossarm,light if side<0 else shade,3.0)
            line([(side*inner,y-14),(side*(span*.63),y+4),(side*(span*.70),y-7)],
                 shade,1.7)
            line([(side*(span-5),y+5),(side*(span-5),y+27)],light,2)
            for delta in (11,16,21):
                line([(side*(span-5)-3.5,y+delta),(side*(span-5)+3.5,y+delta)],shade,1.6)
    line([(-24,177),(24,177)],light,2.3)


def masthead(canvas, font_file):
    draw=ImageDraw.Draw(canvas)
    title_font = ImageFont.truetype(str(font_file), 615)
    width = draw.textbbox((0,0),'POWERLENS',font=title_font)[2]
    size = round(615 * (862*UNIT) / width)
    title_font = ImageFont.truetype(str(font_file), size)
    # Anchor by visible letter edges; the words retain the site typeface's native tracking.
    for text, y, ink in [('POWERLENS',71,'#f6f2e7'),('NIGERIA',244,'#56e0df')]:
        bounds=draw.textbbox((0,0),text,font=title_font)
        draw.text((round(68*UNIT)-bounds[0], round(y*UNIT)-bounds[1]),text,
                  font=title_font,fill=ink)


def render(font_file, output):
    canvas=dusk()
    draw=ImageDraw.Draw(canvas)
    # City silhouettes and a warm horizon keep the drawing recognisable at small sizes.
    line=[(-30,885),(30,872),(89,874),(140,861),(198,864),(251,852),(302,866),
          (378,852),(430,857),(503,848),(580,853),(645,842),(716,854),
          (780,852),(855,846),(922,859),(1030,850)]
    fill(draw,line+[(1030,1000),(-30,1000)],'#243d48')
    # Draw the conductors behind the pylons, with a long catenary-like dip between each pair.
    for y,span in [(65,93),(121,108)]:
        for side in (-1,1):
            a=(203+(span-5)*side*.63,650+(y+27)*.63)
            b=(748+(span-5)*side*1.55,384+(y+27)*1.55)
            line_ink = '#72939a' if side < 0 else '#527e8a'
            wire(draw,(-70,a[1]-13+side*9),a,16,line_ink,1.9)
            wire(draw,a,b,63,line_ink,2.4)
            wire(draw,b,(1060,b[1]+67+side*18),22,line_ink,2.4)
    tower(draw,203,650,.63,'#8ea5a4','#567c84')
    tower(draw,748,384,1.55,'#9fccc9','#6199a6')
    base=[(-10,914),(78,905),(156,914),(214,908),(273,912),(359,900),(412,899),
          (456,908),(496,903),(556,906),(590,898),(648,901),(692,898),(725,903),
          (779,894),(836,899),(891,893),(940,899),(1010,903)]
    fill(draw,base+[(1010,1002),(-10,1002)],'#112c39')
    # Street lights are points of warm light, not measured electricity data.
    for x,y,r in [(52,902,2.5),(66,904,1.4),(105,902,1.6),(231,899,2.0),
                  (239,901,1.3),(330,889,1.6),(370,890,2.0),(383,888,1.6),
                  (476,894,2.1),(531,889,1.3),(595,893,1.7),(876,888,2.1),
                  (922,891,1.4)]:
        draw.ellipse(tuple(round(v*UNIT) for v in (x-r,y-r,x+r,y+r)),fill='#efa970')
    masthead(canvas,font_file)
    output.parent.mkdir(parents=True,exist_ok=True)
    canvas.save(output,'JPEG',quality=86,subsampling=0,optimize=True,progressive=False)


if __name__ == '__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('output',type=Path)
    parser.add_argument('--asset-root',type=Path,default=Path(__file__).resolve().parents[1]/'dist/assets')
    opts=parser.parse_args()
    render(opts.asset_root/'barlow-condensed-bold.woff2',opts.output)

