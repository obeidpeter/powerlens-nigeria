"""Render the blank three-page A4 field kit. Run with a PDF output path."""
from pathlib import Path
import sys
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import simpleSplit

out=Path(sys.argv[1] if len(sys.argv)>1 else "dist/field/gudu-diary.pdf")
out.parent.mkdir(parents=True,exist_ok=True)
for name,file in [
    ("Body","/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
    ("Bold","/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
    ("Title","/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf"),
]:
    pdfmetrics.registerFont(TTFont(name,file))
pdf=Canvas(str(out),pagesize=A4,pageCompression=1)
pdf.setTitle("Gudu Market electricity diary | PowerLens Nigeria")
pdf.setAuthor("PowerLens Nigeria")
W,H=A4
M=42; CW=W-2*M
forest="#173F34"; ink="#233A2F"; muted="#52665B"; copper="#984422"; line="#ACBBB1"; pale="#EAF1EA"; white="#FFFFFF"
def word(x,y,txt,size=10,font="Body",color=ink):
    pdf.setFont(font,size);pdf.setFillColor(HexColor(color));pdf.drawString(x,H-y,txt)
def rect(x,y,w,h,fill=None,stroke=None):
    if fill:pdf.setFillColor(HexColor(fill))
    if stroke:pdf.setStrokeColor(HexColor(stroke));pdf.setLineWidth(.55)
    pdf.rect(x,H-y-h,w,h,fill=int(fill is not None),stroke=int(stroke is not None))
def rule(x,y,end):
    pdf.setLineWidth(.55);pdf.setStrokeColor(HexColor(line));pdf.line(x,H-y,end,H-y)
def p(y,t,x=M,w=CW,size=10.2,lh=16,font="Body",col=ink):
    lines=simpleSplit(t,font,size,w)
    for i,l in enumerate(lines):word(x,y+i*lh,l,size,font,col)
    return y+len(lines)*lh
def heading(y,t):
    word(M,y,t,16,"Title",forest);return y+22
def header(n,tag,title,deck):
    word(M,36,"PowerLens Nigeria",16,"Title",forest)
    word(W-116,35,f"FIELD FORM   {n} / 3",8,"Bold",muted)
    rule(M,48,W-M)
    word(M,69,tag,8.5,"Bold",copper)
    word(M,104,title,27,"Title",forest)
    return p(128,deck,size=10.5,lh=15)+10
def foot(n,txt):
    rule(M,H-42,W-M);word(M,H-26,txt,8.2,"Body",muted);word(W-M-8,H-26,str(n),9,"Bold",forest)
    pdf.showPage()
def field(x,y,l,end):
    word(x,y,l,9,"Bold",muted);a=x+pdfmetrics.stringWidth(l,"Bold",9)+6;rule(a,y+1,end)
def tick(x,y,txt):
    rect(x,y-10,11,11,None,muted);word(x+16,y,txt,10)
def table(y,widths,labels,rows,height,fill_day=True):
    hh=32
    rect(M,y,sum(widths),hh,forest)
    x=M
    for width,label in zip(widths,labels):
        parts=label.split('|')
        for i,l in enumerate(parts):word(x+6,y+13+i*12,l,8.8,"Bold",white)
        x+=width
    for row in range(rows):
        top=y+hh+row*height
        x=M
        for n,width in enumerate(widths):
            rect(x,top,width,height,pale if n==0 else white,line)
            if n==0 and fill_day:word(x+8,top+height/2+4,str(row+1),11,"Bold",forest)
            x+=width
    return y+hh+rows*height

# Page one is retained privately, separate from the numbered diary sheets.
y=header(1,"FIELD EDITOR  /  KEEP SEPARATELY","Permission to take part",
         "Gudu Market, Abuja. A PowerLens editor will invite three willing businesses to record seven consecutive days. Each business chooses whether to participate and whether an anonymised account may be published.")
field(M,y+8,"Case code",M+160);field(M+195,y+8,"Date",W-M); y+=45
y=heading(y,"What you are being asked to do")
y=p(y,"At the end of each day, record trading hours, outages during trading, backup hours and any cash paid for backup. Briefly describe work interrupted or postponed. A closed day counts. You can skip a question or stop taking part.")+9
y=heading(y,"What may be shared")
y=p(y,"The diary uses a case code. Keep business names, phone numbers, customer details, account numbers, meter numbers and receipt identifiers off the observation pages. The editor checks entries with you before writing about the case. Quotation, photography or audio needs separate permission.")+9
y=heading(y,"Make each choice separately")
y=p(y,"I agree to record a seven-day diary for editorial review.",font="Bold",size=10.1)+7
tick(M+4,y,"Yes");tick(M+82,y,"No");y+=35
y=p(y,"I agree that PowerLens may publish anonymised figures and a description of my business’s experience.",font="Bold",size=10.1)+7
tick(M+4,y,"Yes");tick(M+82,y,"No");y+=36
y=p(y,"An unmarked choice gives no permission. Ask the editor to explain the planned use before choosing.",size=9.4,col=muted)+15
y=heading(y,"Private editor record")
y=p(y,"Before inviting anyone, fill in the contact for questions or withdrawal and the date raw records will be reviewed for deletion. Give the participant the same contact details.",size=9.8)+13
field(M,y,"Editor contact",W-M);y+=32
field(M,y,"Raw record review date",W-M);y+=32
field(M,y,"Permission recorded by",M+270);field(M+295,y,"Date",W-M);y+=25
y=p(y,"Store this sheet separately. Start the diary only after the first choice is Yes. The second choice controls any anonymised publication.",size=9.5,col=muted)
assert y<H-60,y
foot(1,"Private permission record • Keep apart from daily observations")
y=header(2,"PARTICIPANT  /  SEVEN CONSECUTIVE DAYS","Electricity and backup spending",
         "Print one set for each business. Use Case A, Case B or Case C. Use hours or parts of an hour. Write 0 for confirmed none. Leave missing or unknown amounts blank.")
field(M,y+7,"Case code",M+155);field(M+185,y+7,"First calendar date",W-M);y+=33
y=table(y,[35,72,70,75,70,89,CW-411],["Day","Date","Trading|hours","Grid outage|hours","Backup|hours","Cash paid|for backup (₦)","Cash basis|R / E / N"],7,39)+27
y=heading(y,"What to enter")
y=p(y,"Trading hours are the hours the business was open. Count grid outages only within those hours. Backup hours are the portion of those outages when backup power actually supported work. Backup hours cannot exceed outage hours.")+8
y=p(y,"Record spending on the date cash was paid. R means the day’s amount is supported by receipts. E means some or all of the amount is estimated. N means no payment was made; enter 0. Never copy a receipt number onto the form.")+8
y=p(y,"For a confirmed closed day, enter 0 in all three hour columns. Spending on a closed day can still be recorded. Describe interrupted or postponed work on the next page.",size=10,col=muted)
assert y<H-60,y
foot(2,"Trading time and cash paid • Complete alongside the case notes on page 3")
y=header(3,"PARTICIPANT AND EDITOR  /  SAME SEVEN DAYS","What happened to the work?",
         "Use the same case code and dates as page 2. Record the work affected, whether it was postponed and whether it was completed later. Write “None” for a confirmed absence and leave unknowns blank.")
field(M,y+6,"Case code",M+155);field(M+185,y+6,"First calendar date",W-M);y+=31
y=table(y,[35,62,210,CW-307],["Day","Date","Interrupted work","Postponed or|made-up work"],7,46)+26
y=heading(y,"Weekly review with the participant")
field(M,y,"Days with complete hours",M+251);field(M+270,y,"Days with complete cash",W-M);y+=24
y=p(y,"Count each measure out of seven. Check dates, missing entries and unusually long outages. Separate receipt-backed and estimated spending. Summarise this case only.",size=9.5)+7
field(M,y,"Clarification agreed",W-M);y+=25;rule(M,y,W-M);y+=18
assert y<H-48,y
foot(3,"Anonymous case observations • Keep participant checks with the case record")
pdf.save()
