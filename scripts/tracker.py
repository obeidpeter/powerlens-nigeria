"""Generate the scope ledger from a stable acceptance catalogue and signed-off results."""
import csv, json
from pathlib import Path
root = Path(__file__).resolve().parents[1]
catalogue = """Historical sector report|research|Readable synthesis from 1999 through the latest observations
Administration comparison|research|Every administration covered and comparability caveats attached
Electricity finance|research|Cash flows, debts and subsidy obligations distinguished
Root causes and systems|research|Interacting physical, financial and institutional causes explained
Solutions assessment|blueprint|Competing technologies evaluated for cost, suitability and limits
International cases|research|Evidence associated with transferable lessons and limits
Independent blueprint|blueprint|Claim audit, calculations, owners and six delivery horizons
Future scenarios|blueprint|Six pathways, three dates, transparent assumptions
Source register|research|Identifiers, direct source links, dates and scope
State intelligence and data gaps|atlas|37 profiles with coverage and missing data explicit
Brand and institutional positioning|institution|Naming conflicts, governance choices and clearance gates
Product requirements|product|Audience tasks and acceptance criteria
Information architecture|product|Every core section reachable
Design system|product|Typography, colour, component and responsive specifications
Journeys and interfaces|product|Documented phone and desktop flows
Chart and map specification|product|Data semantics, accessible alternatives and layer safeguards
Website source|release|Offline-reproducible public web source in archive
Frontend and backend|editorial|Verified integration of public exports and separate editor service
Schema and migrations|editorial|Reproducible database initialisation and migration
GIS data and maps|atlas|37 areas, licensed geometry, thematic and infrastructure views
Editorial data ingestion|editorial|Validated manual and automated inputs plus review and recovery
Seven calculators|models|All seven models exercised with documented boundaries
Administration|editorial|Role checks, independent review, scoped workflows and revision log
API contract|editorial|Read/write workflow and errors documented
Architecture|product|Decision record and alternatives
Automated tests|release|Recorded reproducible test commands and outputs
Security and performance|release|Defensive review, response sizes and identified limitations
Deployment and operations|release|Packaging, restoration and release instructions
Podcast strategy|institution|Editorial and production method
Twenty concepts|institution|Twenty original sourced concept briefs
Five production scripts|institution|Scripts, interview questions and production notes
Editorial calendar|institution|Scheduled issues and production owners
Sponsorship|institution|Labelled inventory, sales access, independence rules
Partnerships|institution|Prioritised institutional introductions and outreach
Three-year budget|institution|Three scenarios with income, costs and cash needs
Launch plan|institution|Conditions, responsibilities and outreach phases
Maintenance|institution|Daily through annual verification and operational tasks""".splitlines()
accepted=json.loads((root/'release/acceptance.json').read_text()) if (root/'release/acceptance.json').exists() else {}
with (root/'release/master-tracker.csv').open('w',newline='') as f:
 w=csv.writer(f); w.writerow(['id','deliverable','dependency','priority','weight','criterion','status','evidence','test_result','remaining','credit'])
 weight_total=credit_total=0
 for i,line in enumerate(catalogue,1):
  title,area,criterion=line.split('|'); weight=3 if i in (1,7,9,10,17,18,20,21,22,23,26,27,28) else 2 if i<29 else 1
  a=accepted.get(str(i),{}); checked=a.get('credit',0); weight_total+=weight;credit_total+=weight*checked
  w.writerow([i,title,area,'P0' if weight==3 else 'P1' if weight==2 else 'P2',weight,criterion,a.get('status','Implementation in progress'),a.get('evidence',''),a.get('test','Pending'),a.get('remaining','Complete and inspect deliverable'),checked])
print(f'{credit_total:.2f}/{weight_total} weighted acceptance points ({100*credit_total/weight_total:.1f}%)')
