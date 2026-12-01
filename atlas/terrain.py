"""Prepare an unexaggerated, 0.25-degree NOAA ETOPO1 terrain grid for lazy rendering."""
import csv, io, json, urllib.request, urllib.parse, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
base='https://coastwatch.pfeg.noaa.gov/erddap/griddap/etopo180.csv?'
url=base+urllib.parse.quote('altitude[(4):15:(14)][(2):15:(15)]',safe=':,()')
if len(sys.argv)>1: text=Path(sys.argv[1]).read_text()
else:
    with urllib.request.urlopen(url,timeout=25) as response:text=response.read().decode()
reader=csv.DictReader(io.StringIO(text));next(reader)
rows=list(reader);assert len(rows)==53*41
for i,r in enumerate(rows):
    assert float(r['latitude'])==4+(i//53)/4 and float(r['longitude'])==2+(i%53)/4
values=[int(r['altitude']) for r in rows]
result={'provider':'NOAA NGDC, ETOPO1. Amante and Eakins (2009), doi:10.7289/V5C8276M.','source':url,'units':'metres','step':0.25,'west':2,'south':4,'cols':53,'rows':41,'altitude':values,'usage':'NOAA public domain data. Historical geographical reference, reviewed 2026-12-01.'}
(ROOT/'dist'/'data'/'atlas-terrain.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
