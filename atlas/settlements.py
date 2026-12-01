"""Summarise GRID3 settlement morphology using public area-level aggregate queries."""
import argparse, json, csv, urllib.request, urllib.parse, concurrent.futures, time
from pathlib import Path
from osgeo import ogr
SITE=Path(__file__).resolve().parents[1]
OUT=SITE/'dist'/'data'
API='https://services3.arcgis.com/BU6Aadhn6tbBEdyk/arcgis/rest/services/GRID3_NGA_settlement_extents_v4_1/FeatureServer/0/query'
def orientation(r, exterior):
    signed=sum(x*v-u*y for (x,y),(u,v) in zip(r,r[1:]))
    vertices=r[::-1] if (signed>0)==exterior else r
    return [[round(x,4),round(y,4)] for x,y in vertices]
def aggregate(feature):
    f=feature['properties'];g=ogr.CreateGeometryFromJson(json.dumps(feature['geometry'])).SimplifyPreserveTopology(.017)
    g=json.loads(g.ExportToJson());polys=[g['coordinates']] if g['type']=='Polygon' else g['coordinates']
    r=[orientation(r,i==0) for poly in polys for i,r in enumerate(poly)]
    stats=[dict(statisticType='count',onStatisticField='fid',outStatisticFieldName='blocks'),dict(statisticType='sum',onStatisticField='block_area_sqm',outStatisticFieldName='area_sqm')]
    q={'f':'json','where':'1=1','returnGeometry':'false','groupByFieldsForStatistics':'extent_type','outStatistics':json.dumps(stats),'geometryType':'esriGeometryPolygon','geometry':json.dumps({'rings':r,'spatialReference':{'wkid':4326}},separators=(',',':')),'inSR':'4326','spatialRel':'esriSpatialRelContains'}
    req=urllib.request.Request(API,data=urllib.parse.urlencode(q).encode())
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req,timeout=50) as resp: data=json.load(resp)
            if 'error' in data:raise ValueError(data['error'].get('message'))
            result={a['extent_type']:{'blocks':int(a['blocks']),'area_km2':round(a['area_sqm']/1e6,3)} for v in data['features'] for a in [v['attributes']]}
            if not all(k in result for k in ['Hamlet','Small Settlement Area','Built-up Area']):raise ValueError('Missing settlement type')
            print(f['name'],flush=True);return f['id'],result
        except Exception as e:
            if attempt==2:raise RuntimeError(f["name"]+' aggregation failed') from e
            time.sleep(1.5)
def main():
    data=json.loads((OUT/'atlas-boundaries.geojson').read_text())
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool: records=dict(pool.map(aggregate,data['features']))
    assert len(records)==37
    meta={'sources':['https://data.humdata.org/dataset/debb5cee-855b-433f-acc0-6a8127cd8805','https://data.humdata.org/dataset/cod-ab-nga'],'credit':'GRID3 NGA Settlement Extents v4.1. GRID3, CIESIN and supporting partners. PowerLens adapted by querying and aggregating by state. Boundaries from OSGOF/Ehealth/UNCS via OCHA/HDX.','license':'CC BY-SA 4.0 for the settlement summaries. https://creativecommons.org/licenses/by-sa/4.0/','period':'August 2026 data release','accessed':'2026-12-01','method':'Sum of block area and count of mapped blocks wholly contained in a simplified state polygon. Excludes cross-border blocks. Morphological classes differ from administrative urban/rural labels. Counts refer to blocks rather than settlements or people.'}
    (OUT/'atlas-settlements.json').write_text(json.dumps({'metadata':meta,'states':records},separators=(',',':'),ensure_ascii=False)+'\n')
    with (OUT/'atlas-settlements.csv').open('w',newline='') as f:
        w=csv.writer(f);w.writerow(['state_id','extent_type','mapped_blocks','contained_block_area_km2','release','license'])
        for id,classes in records.items():
            for typ,v in classes.items():w.writerow([id,typ,v['blocks'],v['area_km2'],meta['period'],'CC BY-SA 4.0'])
if __name__=='__main__':main()
