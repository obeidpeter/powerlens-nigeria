from pathlib import Path
import csv
root=Path(__file__).resolve().parents[1]
labels={'dist':'Public frontend or public output','research':'Sector research and evidence','blueprint':'Reform and scenario analysis','institution':'Institutional plan, media or finances','atlas':'GIS source processing and tests','editorial':'Private newsroom, release workflow or operations','product':'Product/design or architecture','release':'Release evidence, operations and status','models':'Calculations, education and validation','scripts':'Project maintenance or publication generation','tests':'Release regression tests'}
target=root/'release/file-inventory.csv'
def inventory():
 paths=[]
 for p in sorted(root.rglob('*')):
  rel=p.relative_to(root);parts=rel.parts
  if p.is_file() and not any(x in {'.git','__pycache__','.codex','node_modules'} for x in parts) and p.suffix not in {'.pyc','.zip','.sqlite','.db'} and p!=target:
   paths.append((str(rel),labels.get(parts[0],'Project index or hosting configuration'),p.stat().st_size))
 with target.open('w',newline='') as f:
  w=csv.writer(f);w.writerow(['file','purpose','bytes']);w.writerows(paths);w.writerow(['release/file-inventory.csv','This file inventory',''])
 return paths
if __name__=='__main__': print('Indexed files',len(inventory())+1)
