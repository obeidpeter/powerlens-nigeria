"""Consolidate domain registers, retaining distinct uses of the same document."""
import csv
from pathlib import Path
root=Path(__file__).resolve().parents[1]
files=[('national','research/national-source-register.csv'),('state','dist/data/atlas-sources.csv'),('blueprint','blueprint/blueprint_source_register.csv'),('models','models/evidence.csv'),('human costs','research/human-impact-sources.csv'),('institution and media','institution/institution-media-sources.csv')]
fields={'record':'id','title':'title','publisher':'organisation','url':'url|direct_url','published':'date|publication|publication_date|date_or_vintage','reporting period':'period|reporting_period','accessed':'accessed','geographic coverage':'geography|geographic_coverage|coverage|scope','unit':'units|unit_or_measure','method':'method|definition_and_method|methodology|definition_method_and_limitations|method_and_limits','limitation':'limitations|known_limitations|definition_method_and_limitations|method_and_limits','classification':'status|classification|verification_status|evidence_class|verification_class','rights':'licence|rights|licence_and_reuse|reuse'}
with (root/'release/source-register.csv').open('w',newline='',encoding='utf-8-sig') as out:
 w=csv.DictWriter(out,fieldnames=['collection',*fields]);w.writeheader()
 for collection,path in files:
  for n,r in enumerate(csv.DictReader((root/path).open(encoding='utf-8-sig')),1):
   row={k:next((r.get(a) for a in alternatives.split('|') if r.get(a)), '') for k,alternatives in fields.items()}
   if not row['record']:row['record']=f'{collection}-{n}'
   if not row['publisher'] and row['url'].startswith('http'):row['publisher']=row['url'].split('/')[2]
   w.writerow({'collection':collection,**row})
