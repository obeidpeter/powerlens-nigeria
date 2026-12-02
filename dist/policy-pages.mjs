const slug = value => String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const reports = '/reports/downloads/';

export async function renderTracker(d, ui) {
  const {controls, out, esc, p, dl, grid, sourceLinks, drawControls, field, search, vals, unique, match} = ui;
  const records = d.tracker || [];
  const url = new URL(location.href);
  const fragment = url.hash.slice(1);
  const pageAnchor = document.getElementById(fragment);
  const isDossierAnchor = pageAnchor && (pageAnchor.closest('.mon-workbench') || pageAnchor.id === 'tracker-commitments');
  const id = url.searchParams.get('item') || (isDossierAnchor ? '' : fragment);
  const record = records.find(i => (i.id || slug(i.title)) === id);
  const itemHref = i => '/tracker.html?item=' + encodeURIComponent(i.id || slug(i.title));
  if (!id) {
    drawControls(search('Find a commitment') + field('Status', unique(records.map(i=>i.status)), 'All statuses'), () => {
      const [term, status] = vals();
      const rows = records.filter(i=>(!status || status===i.status) && match([i.title,i.summary,i.owner].join(' '),term));
      out.innerHTML = '<p class="pl-count" role="status">' + rows.length + ' commitments</p>' + grid(rows.map(i =>
        '<article class="pl-entry"><div class="pl-cap">' + esc(i.status) + '</div><h3><a href="' +
        esc(itemHref(i)) + '">' + esc(i.title) + '</a></h3>' + p(i.summary) +
        dl([['Owner',i.owner],['Latest evidence',i.latest]]) + '<p><a href="/monitor-ledger.html#' + esc(i.id) + '">Open the evidence ledger</a></p></article>'));
    });
    return;
  }
  controls.innerHTML = '<p><a href="/tracker.html">Browse all commitments</a></p>';
  document.querySelector('.mon-workbench').hidden = true;
  document.querySelector('main > .story-related').hidden = true;
  const detailHead = document.getElementById('tracker-commitments');
  const title = document.createElement('h1');
  title.id = 'tracker-commitments-title';
  title.textContent = record?.title || 'Electricity reform tracker';
  detailHead.querySelector('h2').replaceWith(title);
  if (record) detailHead.querySelector('.pl-deck').textContent = record.summary;
  if (!record) {
    out.innerHTML = '<p class="pl-note" role="status">This commitment could not be found. Browse the tracker to select a published record.</p>';
    return;
  }
  const evidence = await ui.load('tracker-evidence');
  const registry = new Map([...d.sources,...evidence.sources].map(s=>[s.id,s]));
  const sources = ids => sourceLinks(ids, registry);
  let milestones = evidence.milestones[id] || [];
  if (id === 'national-metering-coverage') {
    const series = d.series.find(s=>s.id==='metering');
    milestones = (series?.points || []).filter(i=>Number.isFinite(i.value)).map(i=>({
      date:i.period, stage:'Active customer accounts with a meter',
      detail:i.value.toFixed(2)+'% of active distribution company accounts had a meter at the end of this month.',
      source:i.sourceId
    }));
  }
  document.title = record.title + ' | PowerLens Nigeria';
  const chronological = milestones.map(item =>
    '<li><strong>' + esc(item.date) + ' · ' + esc(item.stage) + '</strong>' + p(item.detail) + sources([item.source]) + '</li>'
  ).join('');
  const correctionPage = '/corrections.html?page=' + encodeURIComponent(itemHref(record));
  out.innerHTML = '<article id="'+esc(id)+'"><h2>Commitment and status</h2>' +
    dl([['Status',record.status],['Responsible institution',record.owner],['Target or deadline',record.deadline],
        ['Latest evidence published',record.latest]]) + sources(record.sourceIds) +
    (milestones.length?'<h2>Milestone history</h2><ol class="policy-history">'+chronological+'</ol>':'') +
    '<p><a href="/monitor-ledger.html#'+esc(id)+'">Inspect deadlines, evidence and open questions</a></p>' +
    '<p><a href="'+esc(correctionPage)+'">Suggest a sourced correction to this record</a></p></article>';
}

export function renderBlueprint(d, ui) {
  const {out, esc, p, dl, src, details} = ui;
  const phases = d.phases || [];
  const phaseId = phase => 'phase-' + slug(phase.period);
  const links = phases.map(phase=>'<a href="#'+phaseId(phase)+'">'+esc(phase.period)+'</a>');
  const documents = '<div class="pl-actions"><a class="pl-primary" href="/reports/blueprint-04-proposal-audit.html">Read the claim audit</a>' +
    '<a href="'+reports+'blueprint-01-national-reform-blueprint.docx" download>Download blueprint (Word)</a>' +
    '<a href="'+reports+'blueprint-proposal_claim_audit.csv" download>Download claim audit (CSV)</a></div>';
  const phaseCards = phases.map(phase=>
    '<article class="pl-entry" id="'+phaseId(phase)+'"><span class="pl-cap">'+esc(phase.period)+'</span><h3>'+esc(phase.title)+'</h3>'+
    dl([['Responsible institution',phase.owner]]) + p(phase.action) +
    details('Funding, dependencies and delivery measures',
      dl([['Cost basis',phase.cost],['Funding',phase.funding],['Dependencies',phase.dependencies],['How to measure delivery',phase.kpi]])) +
    src(phase.sources) + '</article>'
  ).join('');
  const findings = d.findings.map(f=>
    '<details class="policy-finding"><summary>'+esc(f.title)+' · '+esc(f.verdict)+'</summary>'+p(f.detail)+src(f.sources)+'</details>'
  ).join('');
  out.innerHTML = '<h2>Programme of action</h2><nav class="policy-jumps" aria-label="Jump to reform phase">'+links.join('')+
    '<a href="#claim-audit">Claim audit</a></nav>'+documents+p(d.summary)+'<div class="pl-grid">'+phaseCards+
    '</div><section id="claim-audit"><h2>Review of the original proposal</h2>'+
    '<p><a href="/reports/blueprint-04-proposal-audit.html">Read the complete audit</a> · <a href="' + reports +
    'blueprint-04-proposal-audit.docx" download>Download the audit (Word)</a></p>'+
    details('Explore the '+d.findings.length+' findings', findings)+'</section>';
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

const costHeader = 'Additional distributed-generation capital cost (US$bn)';
const csvCell = value => '"' + String(value).replaceAll('"', '""') + '"';
export function renderFutures(d, ui) {
  const {out, esc, p, dl, table, field, drawControls, vals, unique, details} = ui;
  const horizons = unique(d.scenarios.map(i=>String(i.year)));
  const pathways = unique(d.scenarios.map(i=>i.name));
  const url = new URL(location.href);
  const requestedHorizon = url.searchParams.get('horizon');
  const requestedPath = url.searchParams.get('pathway');
  const initialPath = pathways.find(name=>slug(name)===requestedPath || name===requestedPath) || '';
  const invalid = (requestedHorizon && !horizons.includes(requestedHorizon)) ||
    (requestedPath && requestedPath!=='all' && !initialPath);
  if (invalid) {
    out.innerHTML='<p class="pl-note">This scenario link names an unavailable horizon or pathway. <a href="/future.html">Choose a published scenario</a>.</p>';
    return;
  }
  const maxTWh = Math.ceil(Math.max(...d.scenarios.map(i=>i.netTWh))/10)*10;
  drawControls(field('Horizon',horizons,null,requestedHorizon || '2030') +
    field('Pathway',pathways,'Compare all pathways',initialPath), () => {
    const [year, pathway] = vals();
    const selected = d.scenarios.filter(i=>String(i.year)===year && (!pathway || i.name===pathway));
    const view = new URL(location.href);
    view.searchParams.set('horizon',year);
    view.searchParams.set('pathway',pathway ? slug(pathway) : 'all');
    history.replaceState(null,'',view);
    const headers = ['Pathway','Grid growth (% per year)','Net electricity (TWh)','Sensitivity range (TWh)',costHeader];
    const values = selected.map(i=>[i.name,i.growth,i.netTWh,i.lowTWh+'–'+i.highTWh,
      i.illustrativeNewDistributedCapexLowUSDbn+'–'+i.illustrativeNewDistributedCapexHighUSDbn]);
    const exportHeaders = ['Horizon','Pathway','Annual grid growth (%)','Net electricity (TWh)',
      'Downside net electricity (TWh)','Upside net electricity (TWh)',costHeader+' low',costHeader+' high'];
    const exportRows = selected.map(i=>[i.year,i.name,i.growth,i.netTWh,i.lowTWh,i.highTWh,
      i.illustrativeNewDistributedCapexLowUSDbn,i.illustrativeNewDistributedCapexHighUSDbn]);
    const csv = [exportHeaders,...exportRows].map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
    const csvHref = 'data:text/csv;charset=utf-8,' + encodeURIComponent('\ufeff' + csv);
    const assumptions = selected.map(i=>{
      const a = (d.scenarioAssumptions||[]).find(s=>s.name===i.name);
      return details(i.name, p(i.note) + (a ? dl([['Annual grid growth',a.growth+'%'],
        ['Physical grid losses',a.physicalLoss+'%'],['New distributed capacity',a.distributedGWPerYear+' GW per year'],
        ['Distributed capacity factor',(Number(a.distributedCF)*100).toFixed(0)+'%']]) : ''));
    }).join('');
    const chart = selected.map(i=>'<div class="policy-bar"><span>'+esc(i.name)+'</span><meter aria-label="'+
      esc(i.name)+' net electricity, TWh" min="0" max="'+maxTWh+'" value="'+i.netTWh+'"></meter><b>'+
      esc(i.netTWh)+' TWh</b></div>').join('');
    out.innerHTML = '<h2>Net electricity in '+esc(year)+'</h2><p class="pl-source">The bars share a 0–'+maxTWh+
      ' TWh scale across all three horizons.</p>'+chart+table(headers,values)+
      p('The energy range varies grid growth, physical losses and distributed capacity together. The cost range prices additional independent solar capacity at US$0.9–2.0 billion per GW in constant dollars. It excludes the rest of the national power system.')+
      '<div class="pl-actions"><a class="pl-secondary" download="powerlens-futures-'+year+'-'+(pathway?slug(pathway):'all')+
      '.csv" href="'+esc(csvHref)+'">Download this comparison (CSV)</a><a href="'+esc(view.pathname+view.search)+'">Link to this comparison</a></div>'+
      '<h2>Scenario assumptions</h2>'+p(d.scenarioMethod)+assumptions+
      '<p><a href="/reports/blueprint-03-electricity-futures.html">Read the scenario methods</a> · <a href="'+
      reports+'blueprint-scenario_assumptions.csv" download>Download all assumptions (CSV)</a></p>';
  });
}
