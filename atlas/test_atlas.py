"""Regression checks for geographic scope, survey denominators, files and source integrity."""
import json, csv, unittest, re
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit
SITE=Path(__file__).resolve().parents[1]
D=SITE/'dist'/'data'
class Links(HTMLParser):
    def __init__(self):
        super().__init__(); self.values=[]
    def handle_starttag(self,tag,attrs):
        self.values.extend(v for k,v in attrs if k in ('href','src') and v)
class AtlasTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.bundle=json.loads((D/'atlas-states.json').read_text())
        cls.states={s['id']:s for s in cls.bundle['states']}
        cls.geo=json.loads((D/'atlas-boundaries.geojson').read_text())
    def test_state_territories(self):
        self.assertEqual(len(self.states),37);self.assertEqual(len({s['pcode'] for s in self.states.values()}),37)
        self.assertEqual(sum(s['lga_count'] for s in self.states.values()),774)
        self.assertEqual(self.states['fct']['lga_count'],6)
        self.assertEqual({f['properties']['id'] for f in self.geo['features']},set(self.states))
    def test_boundaries(self):
        local=set()
        for k,s in self.states.items():
            l=json.loads((D/'atlas-lga'/f'{k}.geojson').read_text())
            self.assertEqual(len(l['features']),s['lga_count'])
            self.assertTrue(l['license'].startswith('https://creativecommons.org/licenses/by/3.0/igo'))
            for f in l['features']:
                self.assertEqual(f['properties']['state_id'],k);self.assertNotIn(f['properties']['pcode'],local)
                local.add(f['properties']['pcode'])
        for f in self.geo['features']:
            g=f['geometry'];polys=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
            for poly in polys:
                for r in poly:
                    self.assertTrue(len(r)>=4 and r[0]==r[-1])
                    self.assertTrue(all(2<=x<=15 and 4<=y<=14.1 for x,y in r))
    def test_census_and_solar(self):
        self.assertEqual(sum(s['census_people'] for s in self.states.values()),140431790)
        for s in self.states.values():
            self.assertGreater(s['pv_valid_cells'],100)
            self.assertLessEqual(1100,s['pvout_year']);self.assertLessEqual(s['pvout_year'],1900)
            self.assertAlmostEqual(s['census_density'],s['census_people']/s['area_sqkm'],delta=.06)
    def test_percentages_and_denomination(self):
        for s in self.states.values():
            totals=sum(s[f'hh_{k}_pct'] for k in ['grid','offgrid','none','missing'])
            self.assertAlmostEqual(totals,100,delta=.201)
            self.assertTrue(0<=s['member_access_pct']<=100)
        self.assertEqual(self.states['abia']['member_access_pct'],92.3)
        self.assertEqual(self.states['abia']['hh_grid_pct'],80.2)
        self.assertEqual(self.states['lagos']['member_access_pct'],99.5)
        self.assertEqual(self.states['fct']['member_access_pct'],76.5)
        self.assertEqual([s['id'] for s in self.states.values() if s['partial']],['borno'])
        self.assertEqual(sum(s['pilot_grid_pct'] is not None for s in self.states.values()),9)
        self.assertEqual(self.states['ekiti']['pilot_supply_pct'],66.6)
        self.assertEqual(self.states['ekiti']['pilot_estimated_billing_pct'],95.7)
        self.assertIsNone(self.states['fct']['pilot_supply_pct'])
    def test_sources_and_records(self):
        sources={r['id'] for r in self.bundle['sources']}
        self.assertEqual(len(sources),len(self.bundle['sources']))
        for r in self.bundle['sources']:
            self.assertTrue(all(r[k] for k in ['url','period','geography','method','licence','classification','limitations','publication','accessed','units']))
            self.assertTrue(r['url'].startswith('https://'))
        for s in self.states.values():
            self.assertTrue(s['distributors'])
            if s['transfer']: self.assertIn(s['transfer']['source'],sources)
            for p in s['projects']:self.assertIn(p['source'],sources);self.assertIn(s['name'],p['states'])
        self.assertEqual(self.states['akwa-ibom']['transfer']['status'],'Transfer order published')
        self.assertEqual(self.states['bayelsa']['transfer']['status'],'Transition confirmed')
        self.assertEqual(self.states['gombe']['transfer']['status'],'Transition confirmed')
        self.assertEqual(sum(s['transfer'] is not None and s['transfer']['status']=='Transition confirmed' for s in self.states.values()),16)
        self.assertEqual(len(self.states['ogun']['distributors']),3)
    def test_fallback_pages_and_downloads(self):
        tree=SITE/'dist'
        for f in list((tree/'states').glob('*.html'))+[tree/'atlas.html',tree/'atlas-compare.html']:
            doc=f.read_text();parser=Links();parser.feed(doc)
            for href in parser.values:
                if href.startswith('/'):
                    path=tree/urlsplit(href).path.lstrip('/')
                    self.assertTrue(path.exists(),f'{f.name}: {href}')
        self.assertEqual(len(list((tree/'states').glob('*.html'))),38)
        for k in self.states:
            self.assertIn('Electricity at home',(tree/'states'/f'{k}.html').read_text())
        with (D/'atlas-state-indicators.csv').open() as f:self.assertEqual(len(list(csv.DictReader(f))),37)
        with (D/'atlas-data-gaps.csv').open() as f:
            records=list(csv.DictReader(f));self.assertGreaterEqual(len(records),370);self.assertEqual({r['state'] for r in records},{s['name'] for s in self.states.values()})
        for y in [2012,2016]:self.assertEqual((D/f'atlas-night-{y}.png').read_bytes()[:8],b'\x89PNG\r\n\x1a\n')
    def test_flagship_coverage_and_project_register(self):
        tree = SITE / 'dist'
        with (D/'atlas-coverage.csv').open() as handle:
            coverage = list(csv.DictReader(handle))
        self.assertEqual({row['state_id'] for row in coverage}, set(self.states))
        sample = [row for row in coverage if row['indicator']=='Any grid supply in the previous 30 days']
        self.assertEqual(sum(r['status']=='Outside sample' for r in sample),28)
        self.assertTrue(all(r['value']=='' for r in sample if r['status']=='Outside sample'))
        borno = [r for r in coverage if r['state_id']=='borno' and r['source_id']=='mics']
        self.assertTrue(borno and all('Seven' in r['geographic_scope'] for r in borno))
        gaps = [r for r in coverage if r['indicator']=='Average daily electricity service']
        self.assertTrue(all(r['status']=='Unverified' and not r['value'] for r in gaps))
        with (D/'atlas-project-register.csv').open() as handle:
            projects = list(csv.DictReader(handle))
        self.assertEqual(len(projects),len({(r['state_id'],r['record_id']) for r in projects}))
        darway = [r for r in projects if 'Darway' in r['title'] and r['source_id']=='dares-grant']
        self.assertEqual(len(darway),6)
        self.assertEqual(len({r['record_id'] for r in darway}),1)
        self.assertTrue(all(r['precision']=='Multiple jurisdictions' for r in darway))
        bayelsa = [r for r in projects if r['source_id']=='renewvia-bayelsa']
        self.assertEqual({r['place'] for r in bayelsa},{'Akipelai community','Oloibiri community'})
        self.assertTrue(all(r['period']=='2020' for r in bayelsa))
        all_on = [r for r in projects if r['source_id']=='all-on-akeddei']
        self.assertEqual({r['place'] for r in all_on},{'Akeddei community','Oweikorogha community'})
        self.assertTrue(all(r['precision']=='Named community' and r['ledger_url'] for r in all_on))
        ledger=(tree/'monitor-ledger.html').read_text()
        for row in all_on:
            self.assertIn('id="'+row['ledger_url'].split('#')[1]+'"',ledger)
        for state in self.states:
            page = (tree/'states'/f'{state}.html').read_text()
            self.assertIn('id="coverage"',page)
            self.assertIn('id="projects"',page)
        for row in projects:
            page=(tree/'states'/f"{row['state_id']}.html").read_text()
            self.assertIn('id="project-'+row['record_id']+'"',page)
        directory=(tree/'atlas-coverage.html').read_text()
        self.assertEqual(directory.count('data-sample="outside"'),28)
        self.assertEqual(directory.count('data-sample="included"'),9)
        self.assertIn('commissioning record',(tree/'states'/'bayelsa.html').read_text())
        fct = next(r for r in projects if r['source_id']=='abuja-eep-commissioning')
        self.assertEqual((fct['state_id'],fct['stage'],fct['period']),('fct','Commissioning reported','2026-09-16'))
    def test_terrain(self):
        d=json.loads((D/'atlas-terrain.json').read_text())
        self.assertEqual((d['cols'],d['rows'],d['step'],d['west'],d['south']),(53,41,.25,2,4))
        self.assertEqual(len(d['altitude']),53*41)
        self.assertTrue(max(d['altitude'])>1300 and min(d['altitude'])<0)
        self.assertEqual(d['units'],'metres')
    def test_settlement_aggregates(self):
        payload=json.loads((D/'atlas-settlements.json').read_text())
        self.assertEqual(set(payload['states']),set(self.states))
        self.assertIn('CC BY-SA 4.0',payload['metadata']['license'])
        for classes in payload['states'].values():
            self.assertEqual(set(classes),{'Hamlet','Small Settlement Area','Built-up Area'})
            self.assertTrue(all(t['blocks']>0 and t['area_km2']>0 for t in classes.values()))
        for key in ['lagos','fct']:
            self.assertGreater(payload['states'][key]['Built-up Area']['area_km2'],payload['states'][key]['Hamlet']['area_km2'])
    def test_project_locations(self):
        for s in self.states.values():
            for p in s['projects']:
                self.assertTrue(set(p).issubset({'layer','title','status','period','source','states','award_scope','place','precision','context','related_source','ledger_id'}))
            for p in s['selected_plants']:
                self.assertEqual(p['state'],s['name']);self.assertTrue(set(p).issubset({'name','state','mw','fuel'}))
    def test_dares_developer_awards_keep_their_geography(self):
        groups = {
            'Al Futtaim Nigeria': {'Kano'},
            'ASHDAM Solar': {'Oyo'},
            'Darway Coast Nigeria': {'Abia','Bayelsa','Cross River','Delta','Imo','Rivers'},
            'Protergia': {'Ondo','Taraba'},
        }
        expected = set.union(*groups.values())
        source = next(x for x in self.bundle['sources'] if x['id']=='dares-grant')
        self.assertEqual(set(source['geography'].split(', ')),expected)
        with (D/'atlas-public-assets.csv').open() as f:
            exports = [row for row in csv.DictReader(f) if row['source']=='dares-grant']
        self.assertEqual(len(exports),10)
        self.assertEqual({row['state'] for row in exports},expected)
        for row in exports:
            name = row['state']
            state = next(s for s in self.states.values() if s['name']==name)
            projects = [p for p in state['projects'] if p['source']=='dares-grant']
            self.assertEqual(len(projects),1)
            project = projects[0]
            developer = project['title'].split(' · ')[-1]
            self.assertEqual(set(project['states']),groups[developer])
            self.assertEqual(project['award_scope'],row['award_scope'])
            self.assertEqual(row['milestone'],'Grant signed')
            self.assertEqual(row['period'],'2025-06-27')
            if len(groups[developer])>1:
                self.assertIn('collectively',project['award_scope'])
                self.assertIn('no individual state count',project['award_scope'])
            self.assertIn(project['award_scope'], (SITE/'dist/states'/f"{state['id']}.html").read_text())
if __name__=='__main__':unittest.main(verbosity=2)
