"""Build the five-trader Gudu study's printable paper worksheets with ReportLab.

Run from the project root:
    python institution/fieldwork/build_gudu_study_form.py [output.pdf]
"""
from pathlib import Path
import sys

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import simpleSplit
from reportlab.pdfgen.canvas import Canvas

WIDTH, HEIGHT = A4
LEFT, RIGHT = 40, WIDTH - 40
CONTENT = RIGHT - LEFT
INK, MUTED, TEAL = "#152C38", "#405662", "#075965"
RULE, PALE = "#9EAEB3", "#EBF3F4"


def build(destination):
    destination.parent.mkdir(parents=True, exist_ok=True)
    pdf = Canvas(str(destination), pagesize=A4, pageCompression=1, invariant=1)
    pdf.setTitle("Gudu Market five-trader field sheets")
    pdf.setAuthor("PowerLens Nigeria")

    def line(x, y, end, colour=RULE):
        pdf.setStrokeColor(HexColor(colour))
        pdf.setLineWidth(.55)
        pdf.line(x, HEIGHT - y, end, HEIGHT - y)

    def word(x, y, label, size=10, face="Helvetica", colour=INK):
        pdf.setFont(face, size)
        pdf.setFillColor(HexColor(colour))
        pdf.drawString(x, HEIGHT - y, label)

    def box(x, y, w, h, fill):
        pdf.setFillColor(HexColor(fill))
        pdf.rect(x, HEIGHT-y-h, w, h, stroke=0, fill=1)

    def text(y, label, size=10.5, leading=15, colour=INK):
        for wrapped in simpleSplit(label, "Helvetica", size, CONTENT):
            word(LEFT, y, wrapped, size, colour=colour)
            y += leading
        return y

    def heading(y, label):
        word(LEFT, y, label, 14, "Helvetica-Bold", TEAL)
        return y + 20

    def field(x, y, label, end):
        word(x, y, label, 9, "Helvetica-Bold", MUTED)
        line(x + pdf.stringWidth(label, "Helvetica-Bold", 9) + 8, y+1, end)

    def checkbox(x, y, label):
        pdf.setLineWidth(.65)
        pdf.setStrokeColor(HexColor(INK))
        pdf.rect(x, HEIGHT-y-1, 10, 10, stroke=1, fill=0)
        word(x+15, y, label)

    def decision(y, question):
        word(LEFT, y, question, 10, "Helvetica-Bold")
        checkbox(LEFT+220, y, "Yes")
        checkbox(LEFT+276, y, "No")
        field(LEFT+335, y, "Date", RIGHT)
        return y+22

    def header(section, title):
        word(LEFT, 38, "POWERLENS NIGERIA", 13, "Helvetica-Bold", TEAL)
        pdf.setFillColor(HexColor(MUTED))
        pdf.setFont("Helvetica-Bold", 9)
        pdf.drawRightString(RIGHT, HEIGHT-37, "PRIVATE FIELD REPORTING")
        line(LEFT, 50, RIGHT)
        word(LEFT, 76, section, 9, "Helvetica-Bold", MUTED)
        word(LEFT, 110, title, 27, "Helvetica-Bold")
        return 134

    def finish(page):
        line(LEFT, 797, RIGHT)
        word(LEFT, 814, "Gudu Market, Abuja   /   Five-trader study", 9, colour=MUTED)
        pdf.setFont("Helvetica-Bold", 9)
        pdf.drawRightString(RIGHT, HEIGHT-814, f"{page} / 6")
        pdf.showPage()

    y = header("REPORTER GUIDE", "Seven days in Gudu Market")
    y = text(y, "Use one coded sheet per trader over the same seven consecutive Abuja dates. Cases A, B, C, D and E each have a sheet. The three-case event diary is a separate reporting exercise.")
    y = heading(y+18, "Before the first observation")
    y = text(y, "Arrange access with market management. Invite five willing traders with different electricity needs. Agree on the reporting week and explain that each trader may skip a question or withdraw before publication.")
    y = text(y+5, "Give participants the reporter's contact for questions or withdrawal. Store contact details separately from these coded sheets and the spreadsheet. Begin a trader's daily records only after they agree to enrol.")
    y = heading(y+18, "Record these four figures each day")
    fields = [
        ("Observation window", "The number of hours agreed for observation on that date."),
        ("Grid available", "The hours someone observed grid supply inside the window."),
        ("Business operating", "The hours the business actually operated in the window, including backup power."),
        ("Generator payments", "Naira paid that day for generator fuel or a generator service fee. Fuel bought that day may last several days.")
    ]
    for label, explanation in fields:
        word(LEFT, y, label, 10, "Helvetica-Bold", TEAL)
        description = simpleSplit(explanation, "Helvetica", 10.5, CONTENT-137)
        for i, s in enumerate(description):
            word(LEFT+137, y+15*i, s, 10.5)
        y += len(description)*15+10
    y = heading(y+7, "Identify the payment evidence")
    y = text(y, "Use a receipt, the trader's written log or the trader's estimate for each recorded amount, including a confirmed zero. If any part of the payment is estimated, classify the whole daily amount as Estimate.")
    y = text(y+5, "Leave an unknown figure blank. Enter zero only when confirmed. For a confirmed closed day, enter zero operating hours. Record grid hours only where someone observed supply. Grid and operating hours can overlap and each must fit the observation window.")
    y = heading(y+18, "At the end of the week")
    y = text(y, "Reconcile each case with its participant. Obtain separate decisions for including their figures in anonymous totals and for publishing a short, exact quotation. Read approved wording back. Remove any details that could identify the trader.")
    y = text(y+5, "Give the owner only the approved aggregate and exact approved words for private review. The online reporter workbook creates that packet after the week closes and all five traders enrol. The completed paper and Excel files contain private case records.")
    assert y < 782
    finish(1)

    for index, code in enumerate("ABCDE"):
        y = header(f"CASE {code}   /   SEVEN LOCAL DATES", f"Daily observations for Case {code}")
        field(LEFT, y+2, "Week beginning in Abuja", RIGHT)
        y = text(y+27, "Explain voluntary participation, skipped questions and withdrawal before publication. Record the enrolment choice before collecting observations.", size=10)
        y = decision(y+4, "Agrees to a private coded diary")
        y = text(y+1, "Use hours with up to two decimal places and generator payments in naira. Leave a missing figure blank. Write 0 only when confirmed.", size=10, colour=MUTED)

        widths = [32, 77, 78, 68, 77, 96, CONTENT-428]
        labels = [["Day"], ["Abuja date"], ["Observation", "window (h)"], ["Grid", "available (h)"], ["Business", "operating (h)"], ["Generator", "paid (NGN)"], ["Evidence", "R / L / E"]]
        box(LEFT, y, CONTENT, 34, TEAL)
        x = LEFT
        for w, lines in zip(widths, labels):
            for j, label in enumerate(lines):
                word(x+6, y+13+12*j, label, 9, "Helvetica-Bold", "#FFFFFF")
            x += w
        table_top = y+34
        for day in range(7):
            row_y = table_top+day*29
            box(LEFT, row_y, widths[0], 29, PALE)
            word(LEFT+11, row_y+18, str(day+1), 11, "Helvetica-Bold", TEAL)
            line(LEFT, row_y+29, RIGHT)
        x = LEFT
        for w in [0] + widths:
            x += w
            pdf.setStrokeColor(HexColor(RULE))
            pdf.line(x, HEIGHT-table_top, x, HEIGHT-table_top-203)
        y = table_top+219
        y = text(y, "R = receipt. L = trader's written log. E = trader's estimate, including any partly estimated amount. Choose an evidence category whenever a payment is recorded.", size=9.5, leading=13, colour=MUTED)
        y = text(y+3, "On a confirmed closed day, operating hours are 0. Record grid hours only if observed. Include fuel or a generator service fee on the date the money was paid.", size=9.5, leading=13, colour=MUTED)
        y = heading(y+16, "Participant review")
        y = decision(y, "Anonymous figures approved")
        y = decision(y+2, "Exact anonymous words approved")
        y = text(y, "Read the quotation back and record its exact approved wording below. Use up to 320 characters and remove names, phone numbers, locations within the market and other identifying details.", size=9.5, leading=13)
        for offset in [8, 29, 50]:
            line(LEFT, y+offset, RIGHT)
        y = text(y+69, "Changes to approved figures or wording require a fresh decision. On withdrawal, remove the case from the workbook and replace or delete earlier copies in your custody.", size=9.5, leading=13, colour=MUTED)
        assert y < 785, y
        finish(index+2)
    pdf.save()


if __name__ == "__main__":
    build(Path(sys.argv[1] if len(sys.argv)>1 else "dist/field/gudu-five-trader.pdf"))
