// Regenerate the street casebook.
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {cases,conclusions} from '../dist/mystery-cases.mjs';
const dist=fileURLToPath(new URL('../dist/',import.meta.url));
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const reading=cases.map(story=>`<details><summary>${esc(story.name)} · ${story.time}</summary>
  <p>${esc(story.opening)}</p>
  <dl>${story.clues.map(c=>`<dt>${esc(c.source)}</dt><dd>${esc(c.detail)}</dd>`).join('')}</dl>
  <details><summary>Read the conclusion</summary><p>${esc(story.reason)}</p></details></details>`).join('');
const first=cases[0], title='Why is my street dark?', descr='Investigate three fictional evening outages. Compare the light in the windows with household accounts and dated service records.';
const page=`<!doctype html>
<html lang="en-NG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#173f34"><title>${title} | PowerLens Nigeria</title><meta name="description" content="${descr}">
<link rel="canonical" href="https://powerlens-nigeria.mossy-gleam-3974.chatgpt.site/street-mystery.html">
<meta property="og:title" content="${title}"><meta property="og:description" content="${descr}">
<link rel="icon" href="/assets/mark.svg"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/mystery.css">
<script defer src="/shell.js"></script><script type="module" src="/mystery-play.mjs"></script></head>
<body><noscript><nav class="pl-wrap" aria-label="Story navigation"><a href="/">PowerLens Nigeria</a> · <a href="/stories.html">Electricity stories</a></nav></noscript>
<main id="content" class="pl-wrap mystery"><header class="myst-head"><a href="/stories.html">Electricity stories</a>
<h1>${title}</h1><p>A glowing window can send you down the wrong trail. Choose a case, read the accounts and decide what the evidence supports.</p></header>
<nav class="myst-tabs" aria-label="Choose a case" hidden>${cases.map((c,i)=>`<button type="button" data-case="${c.id}" aria-pressed="${i===0}">${esc(c.name)}</button>`).join('')}</nav>
<section class="myst-grid" aria-label="Street investigation">
<article class="myst-notebook"><p class="myst-dateline" id="myst-time">Fictional case · ${first.time}</p><h2 id="myst-case-name">${esc(first.name)}</h2><p id="myst-opening">${esc(first.opening)}</p>
<section id="myst-clue-tools" hidden><h3>Which clue will you check?</h3><div id="myst-clues"></div>
<div id="myst-record" class="myst-record" aria-live="polite" aria-atomic="true"></div></section></article>
<section id="myst-decision" class="myst-decision" hidden><h2>What explains the dark house?</h2>
<form id="myst-form"><fieldset><legend>Choose the conclusion your clues support.</legend>
${conclusions.map(([id,n])=>`<label><input type="radio" name="diagnosis" value="${id}" required> ${esc(n)}</label>`).join('')}
</fieldset><button type="submit" class="myst-primary">Check my conclusion</button></form>
<div id="myst-feedback" role="status" aria-live="polite" aria-atomic="true"></div><div class="myst-next"><button type="button" id="myst-reset">Restart this case</button><button type="button" id="myst-next">Next case</button></div></section></section>
<section class="myst-reading"><h2>Read the casebook</h2><p>These imagined cases use everyday observations and fictional service records. Open a case to read every clue and its conclusion.</p>${reading}
<a href="/stories/gudu.html">Compare grid and backup power in Gudu</a></section></main></body></html>`;
await writeFile(path.join(dist,'street-mystery.html'),page);
