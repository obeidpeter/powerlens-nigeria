import {writeFile} from 'node:fs/promises';
import {headlineCases, edition, verdicts} from '../dist/headline-cases.mjs';

const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link = ([label,href]) => '<a href="'+esc(href)+'">'+esc(label)+'</a>';
const card = (claim, origin, i) => '<div class="headline-slip"><p class="headline-letter">Headline '+(i===0?'A':'B')+'</p><blockquote>'+esc(claim)+'</blockquote><p class="headline-origin">'+esc(origin)+'</p></div>';
function caseMarkup(item, index) {
  const next = headlineCases[(index+1)%headlineCases.length];
  const clues = item.clues.map(([label,a,b])=>'<details class="headline-clue"><summary>'+esc(label)+'</summary><div class="clue-evidence"><p><strong>Headline A</strong>'+esc(a)+'</p><p><strong>Headline B</strong>'+esc(b)+'</p></div></details>').join('');
  const actions = Object.entries(verdicts).map(([id,label])=>'<button type="button" data-verdict="'+esc(id)+'" aria-pressed="false">'+esc(label)+'</button>').join('');
  return '<article class="headline-case" id="'+esc(item.id)+'" aria-labelledby="title-'+esc(item.id)+'">'+
    '<header class="case-title"><div><p>'+esc(item.basis)+'</p><h2 tabindex="-1" id="title-'+esc(item.id)+'">'+esc(item.title)+'</h2></div><span>'+esc(item.period)+'</span></header>'+
    '<div class="headline-pair">'+item.claims.map((claim,i)=>card(claim,item.origins[i],i)).join('')+'</div>'+
    '<div class="headline-work"><div><h3>Inspect the evidence</h3>'+clues+'</div>'+
    '<section class="headline-judge" aria-label="Verdict"><div class="headline-choices" hidden><h3>What is your verdict?</h3><div class="verdict-buttons">'+actions+'</div></div>'+
    '<p class="verdict-status" role="status" aria-atomic="true"></p>'+
    '<details class="headline-answer"><summary>Read the editorial finding</summary><h3>'+esc(item.finding)+'</h3><p>'+esc(item.reason)+'</p><ul>'+item.sources.map(s=>'<li>'+link(s)+'</li>').join('')+'</ul></details>'+
    '<a class="next-comparison" href="#'+esc(next.id)+'">Next comparison · '+esc(next.title)+'</a></section></div></article>';
}

const document = `<!doctype html><html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#173f34"><title>Can both headlines be true? | PowerLens Nigeria</title><meta name="description" content="Compare pairs of electricity claims, inspect the dates, places and units, and check your verdict against the evidence."><link rel="canonical" href="https://powerlens-nigeria.mossy-gleam-3974.chatgpt.site/headlines.html"><link rel="icon" href="/assets/mark.svg"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/headlines.css"><script defer src="/shell.js"></script><script type="module" src="/headlines.mjs"></script></head>
<body><noscript><nav class="pl-wrap" aria-label="PowerLens home"><a href="/">PowerLens Nigeria home</a></nav></noscript><main id="content" class="headline-page pl-wrap">
<header class="headline-intro"><p class="headline-edition">Evidence desk · ${esc(edition)}</p><h1>Can both headlines be true?</h1><p>Two claims can tell very different stories about electricity. Open the evidence, choose a verdict and see how the editor reached a conclusion.</p></header>
<nav class="headline-index" aria-label="Choose a headline comparison">${headlineCases.map(x=>link([x.title,'#'+x.id])).join('')}</nav>
${headlineCases.map(caseMarkup).join('\n')}</main></body></html>`;
await writeFile(new URL('../dist/headlines.html',import.meta.url),document+'\n');
