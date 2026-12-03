// Generate the default comparison from the same immutable editions and renderer as the browser.
import {readFile} from 'node:fs/promises';
import {compareEditions,selectFeaturedChange,featureMarkup} from '../dist/evidence-register.mjs';
const directory=new URL('../dist/data/evidence-editions/',import.meta.url);
const load=async name=>JSON.parse(await readFile(new URL(name+'.json',directory),'utf8'));
const manifest=await load('current');
const later=manifest.revisions.find(r=>r.id===manifest.edition);
const earlier=manifest.revisions.filter(r=>r.number<later.number).at(-1);
if (!earlier) {
  process.stdout.write(featureMarkup(null));
} else {
  const [before,after]=await Promise.all([load(earlier.id),load(later.id)]);
  const selected=selectFeaturedChange(compareEditions(before,after));
  process.stdout.write(featureMarkup(selected,earlier,later,manifest.sourceTitles));
}
