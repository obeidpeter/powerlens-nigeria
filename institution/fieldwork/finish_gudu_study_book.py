"""Set Excel print and calculation defaults on a freshly generated Gudu workbook."""
from pathlib import Path
import os
import sys
import tempfile
from xml.etree import ElementTree as ET
from zipfile import ZipFile

SHEET = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
DRAWING = "http://schemas.openxmlformats.org/drawingml/2006/main"
RELATION = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
for prefix, uri in [("x", SHEET), ("a", DRAWING), ("r", RELATION)]:
    ET.register_namespace(prefix, uri)
X = "{" + SHEET + "}"
A = "{" + DRAWING + "}"


def format_part(name, content):
    sheets = {"xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml"}
    if name not in sheets | {"xl/workbook.xml", "xl/styles.xml", "xl/theme/theme1.xml"}:
        return content
    root = ET.fromstring(content)
    if name == "xl/workbook.xml":
        assert [sheet.get("name") for sheet in root.find(X+"sheets")] == ["Permissions", "Daily records"]
        names = ET.SubElement(root, X+"definedNames")
        for index, sheet, area in [(0, "Permissions", "$B$2:$G$20"), (1, "Daily records", "$B$2:$J$44")]:
            entry = ET.SubElement(names, X+"definedName", name="_xlnm.Print_Area", localSheetId=str(index))
            entry.text = f"'{sheet}'!{area}"
        titles = ET.SubElement(names, X+"definedName", name="_xlnm.Print_Titles", localSheetId="1")
        titles.text = "'Daily records'!$1:$9"
        ET.SubElement(root, X+"calcPr", calcMode="autoNoTable", fullCalcOnLoad="1",
                      iterate="1", iterateCount="100", iterateDelta="0.001")
    elif name in sheets:
        properties = ET.Element(X+"sheetPr")
        ET.SubElement(properties, X+"pageSetUpPr", fitToPage="1")
        root.insert(0, properties)
        margins = root.find(X+"pageMargins")
        for side in ("left", "right", "top", "bottom"):
            margins.set(side, "0.25")
        after_margins = list(root).index(margins)+1
        root.insert(after_margins, ET.Element(X+"pageSetup", paperSize="9", orientation="landscape",
                                              fitToWidth="1", fitToHeight="0"))
    elif name == "xl/styles.xml":
        for font in root.find(X+"fonts"):
            font.find(X+"name").set("val", "Calibri")
        for collection in ("cellXfs", "cellStyleXfs"):
            for style in root.find(X+collection):
                align = style.find(X+"alignment")
                if align is None:
                    align = ET.Element(X+"alignment")
                    style.insert(0,align)
                align.set("vertical","center")
                style.set("applyAlignment","1")
    else:
        for latin in root.findall(".//"+A+"latin"):
            latin.set("typeface","Calibri")
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)


def finish(filename):
    fd, temp_name = tempfile.mkstemp(dir=filename.parent, suffix=".xlsx")
    os.close(fd)
    try:
        with ZipFile(filename) as source, ZipFile(temp_name, "w") as final:
            for item in source.infolist():
                final.writestr(item, format_part(item.filename, source.read(item)))
        os.chmod(temp_name, filename.stat().st_mode)
        os.replace(temp_name, filename)
    finally:
        Path(temp_name).unlink(missing_ok=True)


if __name__ == "__main__":
    finish(Path(sys.argv[1]))
