// Keep the no-script references identical to the signed order used by both calculators.
import {readFile,writeFile} from 'node:fs/promises';
import {periodLabel,tariffSource} from '../dist/trader-fuel.mjs';
for (const file of ['service-window.html','market-power-options.html']) {
  const path=new URL('../dist/'+file,import.meta.url);
  const html=await readFile(path,'utf8');
  const month=/<span data-planner-order-month>[^<]*<\/span>/;
  const source=/<a data-planner-order-source href="[^"]*">/;
  if (!month.test(html) || !source.test(html)) throw new Error('Missing signed tariff reference in '+file);
  const updated=html.replace(month,'<span data-planner-order-month>'+periodLabel+'</span>')
    .replace(source,'<a data-planner-order-source href="'+tariffSource.replaceAll('&','&amp;')+'">');
  if (updated!==html) await writeFile(path,updated);
}
