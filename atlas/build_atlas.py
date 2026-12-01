"""Regenerate the published atlas from the identified public source files.
Usage and inputs are documented in atlas/README.md. Uses Python GDAL and pdftotext.
"""
from pathlib import Path
import argparse
import csv
import hashlib
import json
import re
import subprocess
import tempfile
import zipfile
from osgeo import ogr, gdal
from collections import defaultdict

SITE = Path(__file__).resolve().parents[1]
OUT = SITE / 'dist' / 'data'
DATE = '2026-12-01'

def normal(name):
    return {'FCT Abuja':'Federal Capital Territory','FCT, Abuja':'Federal Capital Territory','Nassarawa':'Nasarawa','Borno (7 LGAs)':'Borno'}.get(name,name)

def slug(name):
    return 'fct' if name == 'Federal Capital Territory' else name.lower().replace(' ','-')

def dump(path, value):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(value,ensure_ascii=False,separators=(',',':'))+'\n')

def write_csv(path, records):
    with path.open('w',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(records[0]));w.writeheader();w.writerows(records)

def pdf_page(path, start, end=None):
    args=['pdftotext','-layout','-f',str(start),'-l',str(end or start),str(path),'-']
    return subprocess.check_output(args,text=True)

def numeric_rows(text, names):
    rows={}
    for l in text.splitlines():
        parts=re.split(r'\s{2,}',l.strip())
        if len(parts)>1 and normal(parts[0]) in names:
            rows[normal(parts[0])]=[float(x.replace(',','')) for x in parts[1:] if re.fullmatch(r'[0-9.,]+',x)]
    return rows

def simplify(g,tolerance):
    source=ogr.CreateGeometryFromJson(json.dumps(g))
    geom=source.SimplifyPreserveTopology(tolerance)
    if geom is None or geom.IsEmpty(): raise ValueError("Empty boundary")
    def fix(item):
        if isinstance(item[0],list): return [fix(i) for i in item]
        return [round(x,4) for x in item[:2]]
    obj=json.loads(geom.ExportToJson())
    return dict(type=obj['type'],coordinates=fix(obj['coordinates']))

def features(objects):
    return {'type':'FeatureCollection','features':objects,
        'attribution':'OSGOF, Ehealth, UNCS, OCHA Nigeria, OCHA FIS and HDX. Adapted for national-scale display. CC BY 3.0 IGO.',
        'source':'https://data.humdata.org/dataset/cod-ab-nga','license':'https://creativecommons.org/licenses/by/3.0/igo/'}

def rings(geometry):
    return geometry['coordinates'] if geometry['type']=='Polygon' else [r for p in geometry['coordinates'] for r in p]

def preview(states, shapes):
    colors=['#cee5d7','#9ccdb8','#65aa95','#368975','#176356']
    out=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 660 520" role="img" aria-label="Nigerian state boundaries coloured by household member electricity access, 2021 MICS. Borno partial coverage is grey."><title>Nigerian household electricity access, 2021</title><desc>PowerLens adaptation of OCHA and OSGOF administrative boundaries, CC BY 3.0 IGO. Values from NBS/UNICEF, Table SR.2.1.</desc>']
    for f in shapes:
        s=states[f['properties']['name']]
        value=s['member_access_pct']; colour='#9aaba5' if s['partial'] else colors[min(int(value//20),4)]
        d=' '.join('M'+'L'.join(f'{(lon-2)*50+10:.1f},{(14.2-lat)*48:.1f}' for lon,lat in r)+'Z' for r in rings(f['geometry']))
        out.append(f'<path d="{d}" fill="{colour}" stroke="#f2f9f5" stroke-width="1.1" fill-rule="evenodd"><title>{s["name"]}</title></path>')
    out.append('</svg>'); (OUT/'atlas-preview.svg').write_text('\n'.join(out))

def main():
    p=argparse.ArgumentParser()
    for k in ['boundaries','mics','census','pilot','night','night12','pv']:
        p.add_argument('--'+k,type=Path,required=k!='pv')
    args=p.parse_args(); OUT.mkdir(parents=True,exist_ok=True)
    releases=json.loads((SITE/'atlas'/'editorial-facts.json').read_text())
    with zipfile.ZipFile(args.boundaries) as z:
        original=json.loads(z.read('nga_admin1.geojson'))['features']
        local=json.loads(z.read('nga_admin2.geojson'))['features']
    assert len(original)==37 and len(local)==774
    names={g['properties']['adm1_name'] for g in original}
    m_hh=numeric_rows(pdf_page(args.mics,41),names)
    m_people=numeric_rows(pdf_page(args.mics,42),names)
    census=numeric_rows(pdf_page(args.census,37),names)
    pilot=numeric_rows(pdf_page(args.pilot,62),names)
    assert len(m_hh)==len(m_people)==len(census)==37 and len(pilot)==9
    states={};shapes=[];lgas=defaultdict(list)
    for f in original:
        a=f['properties'];n=a['adm1_name'];h=m_hh[n];m=m_people[n];t=pilot.get(n)
        state={'id':slug(n),'pcode':a['adm1_pcode'],'name':n,'partial':n=='Borno',
            'member_access_pct':m[-2],'hh_grid_pct':h[1],'hh_offgrid_pct':h[2],
            'hh_none_pct':h[3],'hh_missing_pct':h[4],'census_people':int(census[n][4]),
            'area_sqkm':round(a['area_sqkm'],2),'pilot_grid_pct':t[0] if t else None,
            'pilot_supply_pct':t[4] if t else None,'pilot_estimated_billing_pct':t[9] if t else None,
            'distributors':[k for k,v in releases['territories'].items() if n in v],
            'transfer':releases['transfers'].get(n),
            'projects':[v for v in releases['projects'] if n in v['states']],
            'zone':next(k for k,v in releases['zones'].items() if n in v)}
        state['census_density']=round(state['census_people']/a['area_sqkm'],1)
        state['selected_plants']=[v for v in releases['plants'] if v['state']==n]
        states[n]=state
        shapes.append({'type':'Feature','properties':{'id':state['id'],'name':n,'pcode':a['adm1_pcode']},'geometry':simplify(f['geometry'],0.008)})
    for g in local:
        a=g['properties'];n=a['adm1_name'];lgas[n].append({'type':'Feature','properties':{'pcode':a['adm2_pcode'],'name':a['adm2_name'],'state_id':slug(n)},'geometry':simplify(g['geometry'],0.006)})
    for n,fs in lgas.items():
        states[n]['lga_count']=len(fs)
        dump(OUT/'atlas-lga'/f'{slug(n)}.geojson',features(fs))
    for year,source in [(2016,args.night),(2012,args.night12)]:
        night=gdal.Open(str(source));assert night.RasterXSize==13500 and night.RasterYSize==6750
        # Native pixels corresponding to the northeast/southwest degree bounds.
        img=gdal.Translate(str(OUT/f'atlas-night-{year}.png'),night,format='PNG',srcWin=[6825,2850,487,375])
        img=None
        (OUT/f'atlas-night-{year}.png.aux.xml').unlink(missing_ok=True)
    # Raster read and mask use GDAL's centre-in-polygon method; record land-coverage count.
    if args.pv:
        import numpy as np
        with zipfile.ZipFile(args.pv) as z, tempfile.TemporaryDirectory() as tmp:
            entry=next(n for n in z.namelist() if re.search(r'(?:/|^)PVOUT\.(?:asc|tif)$',n,re.I))
            raster_file=Path(tmp)/Path(entry).name;raster_file.write_bytes(z.read(entry))
            ds=gdal.Open(str(raster_file));gt=ds.GetGeoTransform(); band=ds.GetRasterBand(1)
            nodata=band.GetNoDataValue(); data=band.ReadAsArray()
            for f in original:
                geom=ogr.CreateGeometryFromJson(json.dumps(f['geometry']));xmin,xmax,ymin,ymax=geom.GetEnvelope()
                ix=max(0,int((xmin-gt[0])/gt[1])); iy=max(0,int((ymax-gt[3])/gt[5]))
                ex=min(ds.RasterXSize,int((xmax-gt[0])/gt[1])+2); ey=min(ds.RasterYSize,int((ymin-gt[3])/gt[5])+2)
                proxy=gdal.GetDriverByName('MEM').Create('',ex-ix,ey-iy,1,gdal.GDT_Byte)
                proxy.SetGeoTransform((gt[0]+ix*gt[1],gt[1],0,gt[3]+iy*gt[5],0,gt[5]))
                mem=ogr.GetDriverByName('Memory').CreateDataSource('');ly=mem.CreateLayer('layer',srs=ogr.CreateGeometryFromJson(json.dumps(f['geometry'])).GetSpatialReference())
                ft=ogr.Feature(ly.GetLayerDefn());ft.SetGeometry(geom);ly.CreateFeature(ft)
                gdal.RasterizeLayer(proxy,[1],ly,burn_values=[1])
                arr=data[iy:ey,ix:ex];inside=(proxy.GetRasterBand(1).ReadAsArray()>0)&(arr>0)
                if nodata is not None: inside &= arr!=nodata
                lat=gt[3]+(np.arange(iy,ey)+.5)*gt[5]
                weights=np.broadcast_to(np.cos(np.deg2rad(lat))[:,None],arr.shape)
                states[f['properties']['adm1_name']]['pvout_year']=round(float(np.average(arr[inside],weights=weights[inside])))
                states[f['properties']['adm1_name']]['pv_valid_cells']=int(inside.sum())
    for s in states.values():
        s.setdefault('pvout_year',None)
    dump(OUT/'atlas-boundaries.geojson',features(shapes))
    dump(OUT/'atlas-states.json',{'reviewed':DATE,'sources':releases['sources'],'gaps':releases['gaps'],'night_extent':[2,4,14.986666667,14],'states':list(states.values())})
    preview(states,shapes)
    rowkeys=['id','pcode','name','zone','partial','member_access_pct','hh_grid_pct','hh_offgrid_pct','hh_none_pct','hh_missing_pct','census_people','area_sqkm','census_density','lga_count','pilot_grid_pct','pilot_supply_pct','pilot_estimated_billing_pct','pvout_year']
    write_csv(OUT/'atlas-state-indicators.csv',[{k:s[k] for k in rowkeys} for s in states.values()])
    write_csv(OUT/'atlas-data-gaps.csv',[{'state':s['name'],'field':k,'status':'unavailable in this edition','reason':v} for s in states.values() for k,v in releases['gaps'].items()]+[{'state':s['name'],'field':'2024 NBS pilot indicators','status':'outside survey sample','reason':'The NBS pilot selected nine states.'} for s in states.values() if s['pilot_grid_pct'] is None]+[{'state':'Borno','field':'2021 whole-state MICS indicators','status':'partial coverage','reason':'The report covers seven LGAs in Borno.'}])
    write_csv(OUT/'atlas-sources.csv',releases['sources'])
    ports=[{'state':s['name'],'category':p['layer'],'item':p['title'],'milestone':p['status'],'period':p['period'],'source':p['source'],'award_scope':p.get('award_scope','')} for s in states.values() for p in s['projects']]
    ports.extend({'state':p['state'],'category':p['fuel'],'item':p['name'],'milestone':'Listed, selected grid-connected plants','period':'December 2024','source':'generation'} for p in releases['plants'])
    write_csv(OUT/'atlas-public-assets.csv',ports)
    manifest={k:hashlib.sha256(path.read_bytes()).hexdigest() for k,path in vars(args).items() if path}
    dump(SITE/'atlas'/'source-checksums.json',manifest)

if __name__=='__main__': main()
