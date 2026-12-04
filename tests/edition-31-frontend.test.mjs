import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {matchesToolQuery} from '../dist/tools-install.mjs';
import dataset from '../dist/data/money-flow.mjs';
import {buildActualGraph, renderSankeySvg} from '../dist/money-flow-model.mjs';

const readDist = rel => readFileSync(new URL('../dist/' + rel, import.meta.url), 'utf8');

test('Tools directory filter matches multi-word queries and renders category pills and capability badges', () => {
  assert.equal(matchesToolQuery('Find my feeder, cap and tariff · Offline ready', ''), true);
  assert.equal(matchesToolQuery('Find my feeder, cap and tariff · Offline ready', 'feeder cap'), true);
  assert.equal(matchesToolQuery('Find my feeder, cap and tariff · Offline ready', 'solar battery'), false);

  const toolsHtml = readDist('tools.html');
  assert.ok(toolsHtml.includes('class="tools-jump-pills"'));
  assert.ok(toolsHtml.includes('id="tools-filter-bar"'));
  assert.ok(toolsHtml.includes('id="tools-search"'));
  assert.ok(toolsHtml.includes('class="reader-offline-note">Offline ready</p>'));
  assert.ok(toolsHtml.includes('reader-badge-lang'));
  assert.equal((toolsHtml.match(/data-tool-group/g) || []).length, 4);
  assert.ok((toolsHtml.match(/<article><h3><a href="/g) || []).length >= 24);
});

test('Homepage uses dark navy theme-color, links Follow the money to /money-flow.html, and highlights top consumer tools', () => {
  const indexHtml = readDist('index.html');
  assert.ok(indexHtml.includes('<meta name="theme-color" content="#07111f">'));
  assert.ok(!indexHtml.includes('content="#173f34"'));
  assert.ok(indexHtml.includes('href="/money-flow.html"'));
  assert.ok(indexHtml.includes('href="/feeder-finder.html"'));
  assert.ok(indexHtml.includes('href="/disconnection-check.html"'));
  assert.ok(indexHtml.includes('href="/service-window.html"'));
  assert.ok(indexHtml.includes('Browse all tools'));
});

test('Shared CSS & display scripts deliver Light Mode elevation, sticky header, tactile controls, scroll shadows and micro-feedback', () => {
  const styleCss = readDist('style.css');
  assert.ok(styleCss.includes('position: sticky;'));
  assert.ok(styleCss.includes('backdrop-filter: blur('));
  assert.ok(styleCss.includes('--shadow-card:'));
  assert.ok(styleCss.includes('radial-gradient(farthest-side'));
  assert.ok(styleCss.includes('font-variant-numeric:tabular-nums'));

  const displayCss = readDist('reader-display.css');
  assert.ok(displayCss.includes('--line-subtle:#d2dfe9'));
  assert.ok(displayCss.includes('box-shadow:var(--shadow-card)'));
  assert.ok(displayCss.includes('.pl-utilities .reader-theme::before'));

  const toolsCss = readDist('reader-tools.css');
  assert.ok(toolsCss.includes('.reader-step-badge'));
  assert.ok(toolsCss.includes('-webkit-slider-thumb'));
  assert.ok(toolsCss.includes(':has(input:checked)'));

  const displayJs = readDist('reader-display.js');
  assert.ok(displayJs.includes('reader-step-badge'));
  assert.ok(displayJs.includes('Copied ✓'));
});

test('Visualizations add Sankey data-from/data-to focus dimming, DisCo inline meters and State Markets progress bars', () => {
  const graph = buildActualGraph(dataset, {quarter: '2026-Q2', entity: 'all', lens: 'naira'});
  const svg = renderSankeySvg(graph);
  assert.ok(svg.includes('data-from="reg_value"') && svg.includes('data-to="billed"'));
  const mfCss = readDist('money-flow.css');
  assert.ok(mfCss.includes('.mf-svg.has-selection') && mfCss.includes('.mf-flow.is-connected'));

  const discoJs = readDist('disco-compare.mjs');
  assert.ok(discoJs.includes('score-bar-track') && discoJs.includes('score-bar-fill'));

  const smHtml = readDist('state-markets.html');
  assert.ok(smHtml.includes('class="sm-stage sm-stage-tariff"'));
  assert.ok(smHtml.includes('class="sm-meter-fill"'));
});
