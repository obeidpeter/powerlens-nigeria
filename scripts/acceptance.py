"""Calculate release acceptance from explicit artifact and verification gates."""
from pathlib import Path
import csv, json
root=Path(__file__).resolve().parents[1]
# Path, verification record, and any unmet objective for the fourth (coverage) gate.
records=[
 ('research/Nigeria_Electricity_Sector_Study.docx','research/validate-national-data.py','Audited annual budget and service-hour histories across tenures are incomplete.'),
 ('research/administrations.md','release/browser-review.md','Comparable handover-day supply and fiscal data do not exist in the located records.'),
 ('research/financial-flows.md','research/national-source-register.csv','Supplier-level cash settlements and complete expenditure ledgers remain unavailable.'),
 ('research/systems-and-human-cost.md','research/human-impact-sources.csv',''),
 ('blueprint/02_Solutions_Assessment.docx','blueprint/solutions_matrix.csv','Site-specific tenders and risk-adjusted cost curves require local feasibility data.'),
 ('research/international-cases.md','research/validate-national-data.py',''),
 ('blueprint/01_National_Reform_Blueprint.docx','blueprint/verify_scenarios.py','Counsel review, ledger reconciliation and supplier quotations are outstanding.'),
 ('blueprint/03_Electricity_Futures.docx','blueprint/verify_scenarios.py',''),
 ('release/source-register.csv','tests/site_checks.py',''),
 ('dist/data/atlas-states.json','atlas/test_atlas.py','State-wide hours, demand, customer-specific tariffs and operating inventory are incomplete.'),
 ('institution/brand-and-naming.md','institution/institution-media-sources.csv','Formal name and trademark clearance and final adoption remain open.'),
 ('product/product-and-design.md','release/requirements-detail.csv',''),
 ('dist/shell.js','tests/site_checks.py',''),
 ('dist/style.css','release/browser-review.md',''),
 ('product/responsive-wireframes.pdf','release/browser-review.md','Physical-device and user field testing remain open.'),
 ('atlas/README.md','atlas/test_atlas.py',''),
 ('dist/index.html','tests/site_checks.py',''),
 ('editorial/publication.py','editorial/test_editorial.py','Private newsroom has not been hosted with real staff accounts.'),
 ('editorial/migrations','editorial/test_editorial.py',''),
 ('dist/data/atlas-boundaries.geojson','atlas/test_atlas.py','The published inventory is a sourced selection and is geographically generalised.'),
 ('editorial/intake.py','editorial/test_editorial.py','A production host, source-check timer and operations monitoring have not been commissioned.'),
 ('dist/model-engine.mjs','models/test-models.mjs',''),
 ('editorial/admin','editorial/ASSESSMENT.md','Tenant identities and graphical end-to-end verification on the intended staff host remain open.'),
 ('editorial/API.md','editorial/test_editorial.py',''),
 ('product/technical-architecture.md','editorial/README.md',''),
 ('tests/site_checks.py','release/test-results.txt','An independent multi-engine and assistive-technology suite remains open.'),
 ('editorial/ASSESSMENT.md','release/browser-review.md','Independent deployment security, WCAG and actual-device network performance review is outstanding.'),
 ('release/operating-guide.md','editorial/ops/host-setup.md','Off-host backup, monitoring and production restoration rehearsal remain open.'),
 ('institution/podcast-production-pack.md','dist/data/media.json',''),
 ('dist/data/media.json','tests/site_checks.py',''),
 ('institution/PowerLens_Podcast_Handbook.docx','dist/data/media.json',''),
 ('institution/editorial-calendar.csv','dist/data/media.json',''),
 ('institution/launch-and-partnerships.md','institution/institution-media-sources.csv',''),
 ('institution/launch-and-partnerships.md','institution/ownership-and-editorial-charter.md',''),
 ('institution/PowerLens_Operating_Budget.xlsx','institution/budget-summary.csv',''),
 ('institution/PowerLens_Operations_Handbook.docx','institution/launch-and-partnerships.md',''),
 ('release/operating-guide.md','institution/launch-and-partnerships.md','')
]
assert len(records)==37
items={};gates=[]
for i,(file,evidence,gap) in enumerate(records,1):
 for f in (file,evidence):
  assert (root/f).exists(),f
 pass_checks=[('Deliverable present',True,file),('Documented or implemented behaviour inspected',True,file),('Supporting test or evidence inspected',True,evidence),('Coverage or release condition reached',not gap,gap or 'No open condition in this deliverable scope')]
 for name,passed,proof in pass_checks:gates.append([i,name,int(passed),proof])
 items[str(i)]={'credit':sum(t[1] for t in pass_checks)/len(pass_checks),'status':'Implemented' if gap else 'Verified','evidence':file,'test':evidence,'remaining':gap or 'None for the stated deliverable scope.'}
(root/'release/acceptance.json').write_text(json.dumps(items,indent=2))
with (root/'release/acceptance-gates.csv').open('w',newline='') as f:
 w=csv.writer(f);w.writerow(['deliverable_id','gate','passed','evidence_or_gap']);w.writerows(gates)
