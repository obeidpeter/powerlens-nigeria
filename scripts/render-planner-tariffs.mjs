// Keep the no-script references identical to the signed order used by both calculators.
import {readFile,writeFile} from 'node:fs/promises';
import {periodLabel,tariffSource,supplyBands} from '../dist/trader-fuel.mjs';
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

const startingPrice = new Intl.NumberFormat('en-NG',{minimumFractionDigits:2,maximumFractionDigits:4,useGrouping:false}).format(supplyBands.A.tariff);
for (const name of ['solutions-workbench.html','../dist/solutions.html','../dist/market-power-options.html']) {
  const path = new URL(name,import.meta.url);
  const html = await readFile(path,'utf8');
  const updated = html.replace(/(<input id="lab-tariff" value=")[^"]*/,'$1'+startingPrice)
    .replace(/(<span data-lab-reference>)[^<]*/, '$1'+periodLabel+' AEDC reference for the FCT and Nasarawa.')
    .replace(/(<dd data-rate-source>)[^<]*/, '$1₦'+startingPrice+'/kWh · '+periodLabel+' AEDC benchmark for the FCT and Nasarawa.');
  if (updated!==html) await writeFile(path,updated);
}
