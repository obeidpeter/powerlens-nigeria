import {readFile, rename, writeFile, unlink} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {dates, lagosTime} from '../dist/gudu-week-model.mjs';
import {checkReview, reportMarkup} from '../dist/gudu-report-model.mjs';

export async function publish(packetFile, page, approved, today = lagosTime().slice(0,10)) {
  if (!approved) throw Error('Review the packet, verify coverage and confirm permission for the exact accounts. Pass --approve to prepare the public edition.');
  const packet = checkReview(JSON.parse(await readFile(packetFile, 'utf8')));
  if (dates(packet.start)[6] >= today) throw Error('The seven-day field week must have ended in Abuja.');
  const original = await readFile(page, 'utf8');
  const start = '<!-- GUDU_EDITION_START -->', end = '<!-- GUDU_EDITION_END -->';
  if (original.split(start).length !== 2 || original.split(end).length !== 2 || original.indexOf(start) > original.indexOf(end)) throw Error('Cannot locate the public edition in the page.');
  const text = original.slice(0,original.indexOf(start)+start.length)+'\n'+reportMarkup(packet)+'\n'+original.slice(original.indexOf(end));
  const temp = page+'.'+randomUUID()+'.tmp';
  try { await writeFile(temp,text,{flag:'wx'}); await rename(temp,page); } finally { await unlink(temp).catch(()=>{}); }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const [flag,path,...extra] = process.argv.slice(2);
    if (!path || extra.length) throw Error('Usage: node scripts/publish-gudu-report.mjs --approve review.json');
    await publish(path,fileURLToPath(new URL('../dist/about/gudu-study.html',import.meta.url)),flag==='--approve');
    console.log('Owner-reviewed edition prepared. Inspect the public page before releasing the site.');
  } catch (err) { console.error(err.message); process.exitCode = 1; }
}
