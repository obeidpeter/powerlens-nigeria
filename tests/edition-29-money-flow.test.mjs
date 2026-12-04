import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import dataset from '../dist/data/money-flow.mjs';
import {
  buildActualGraph, computePer100, findRecord, policyPresets,
  renderSankeySvg, simulatePolicy,
} from '../dist/money-flow-model.mjs';

const origin = 'https://powerlens.invalid';
const fetchWorker = (path, init = {}) => worker.fetch(new Request(origin + path, init), {}, {});

test('Follow the Naira renders valid Sankey graphs for all 6 quarters × 12 entities in both Naira and Energy lenses', () => {
  assert.equal(dataset.quarters.length, 6);
  assert.equal(dataset.entities.length, 12);
  for (const q of dataset.quarters) {
    for (const ent of dataset.entities) {
      for (const lens of ['naira', 'energy']) {
        const graph = buildActualGraph(dataset, {quarter: q.id, entity: ent.slug, lens});
        assert.ok(graph.nodes.length >= 3, `${q.id} ${ent.slug} ${lens}`);
        assert.ok(graph.flows.length >= 2, `${q.id} ${ent.slug} ${lens}`);
        const svg = renderSankeySvg(graph);
        assert.match(svg, /^<svg class="mf-svg"[^>]+viewBox="0 0 980 450"/);
        assert.ok(svg.includes('</svg>'));
        assert.doesNotMatch(svg, /NaN|undefined/);
      }
    }
  }
});

test('National Q2 2026 Naira graph separates Federal Tariff Shortfall as its own debtor and flags retained residual as not profit', () => {
  const graph = buildActualGraph(dataset, {quarter: '2026-Q2', entity: 'all', lens: 'naira'});
  const ids = graph.nodes.map(n => n.id);
  assert.ok(ids.includes('reg_value'));
  assert.ok(ids.includes('fed_subsidy'));
  assert.ok(ids.includes('nbet_pool'));
  assert.ok(ids.includes('mo_paid'));
  assert.ok(ids.includes('retained'));
  assert.ok(graph.cautions.some(c => /NOT DisCo profit/i.test(c)));
  assert.ok(graph.cautions.some(c => /not dated treasury cash settlement/i.test(c)));

  const per100 = computePer100(findRecord(dataset, '2026-Q2', 'all'));
  assert.equal(per100.basis, 'regulatory-value');
  assert.equal(per100.billed, 78.67);
  assert.equal(per100.collected, 63.77);
  assert.ok(Math.abs((per100.unbilled + per100.uncollected + per100.remitted + per100.retained) - 100) <= 0.05);
});

test('Q1 2025 Naira graph respects the NERC methodology break without fabricating regulatory value', () => {
  const graph = buildActualGraph(dataset, {quarter: '2025-Q1', entity: 'all', lens: 'naira'});
  assert.ok(!graph.nodes.some(n => n.id === 'reg_value'));
  assert.ok(graph.cautions.some(c => /Q1 2025/i.test(c)));
  const per100 = computePer100(findRecord(dataset, '2025-Q1', 'all'));
  assert.equal(per100.basis, 'billed-value');
  assert.equal(per100.unbilled, 0);
});

test('What-If Policy Sandbox reproduces verified Q2 2026 baseline and models metering, loss and tariff trade-offs', () => {
  const baseSim = simulatePolicy(dataset, policyPresets.baseline.levers);
  assert.equal(baseSim.metrics.atccLossPct, 36.23);
  assert.equal(baseSim.metrics.deltaCashCollectedBn, 0);
  assert.equal(baseSim.metrics.adjustedSubsidyObligationBn, 321.26);

  // Hitting NERC allowed loss target unlocks substantial quarterly cash with 0% tariff increase.
  const targetSim = simulatePolicy(dataset, policyPresets['nerc-targets'].levers);
  assert.ok(targetSim.metrics.atccLossPct < 20, 'loss should drop below 20%');
  assert.ok(targetSim.metrics.deltaCashCollectedBn > 150, 'should unlock >₦150bn/qtr cash');
  assert.equal(targetSim.metrics.new200KwhBlended, targetSim.metrics.base200KwhBlended);

  // Enugu-style −23.4% tariff cut without loss reform lowers bills but increases required public subsidy.
  const cutSim = simulatePolicy(dataset, policyPresets['state-cut-tension'].levers);
  assert.ok(cutSim.metrics.newBandARate < cutSim.metrics.bandARate);
  assert.ok(cutSim.metrics.adjustedSubsidyObligationBn > 321.26);
  assert.ok(cutSim.cautions[0].includes('MODELLED SCENARIO'));

  const svg = renderSankeySvg(targetSim);
  assert.match(svg, /^<svg class="mf-svg"/);
  assert.doesNotMatch(svg, /NaN|undefined/);
});

test('Worker serves /money-flow.html, /naira shortcut, /api/v1/money-flow and public MCP tool get_money_flow_ledger', async () => {
  for (const alias of ['/naira', '/money-flow']) {
    const moved = await fetchWorker(alias);
    assert.equal(moved.status, 308, alias);
    assert.equal(moved.headers.get('Location'), origin + '/money-flow.html');
  }
  assert.equal((await fetchWorker('/money-flow.html')).status, 200);

  const apiRes = await fetchWorker('/api/v1/money-flow?quarter=2026-Q2&entity=all');
  assert.equal(apiRes.status, 200);
  assert.equal(apiRes.headers.get('Access-Control-Allow-Origin'), '*');
  const apiJson = await apiRes.json();
  assert.equal(apiJson.total, 1);
  assert.equal(apiJson.records[0].regulatory_value_ngn_billion, 946.57);
  assert.equal(apiJson.records[0].federal_subsidy_obligation_ngn_billion, 321.26);

  const mcpRes = await fetchWorker('/api/v1/mcp', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      jsonrpc: '2.0', id: 9, method: 'tools/call',
      params: {name: 'get_money_flow_ledger', arguments: {quarter: '2026-Q2', entity: 'kaduna'}},
    }),
  });
  const mcpJson = await mcpRes.json();
  assert.equal(mcpJson.result.isError, false);
  const data = JSON.parse(mcpJson.result.content[0].text);
  assert.equal(data.total, 1);
  assert.equal(data.records[0].atcc_loss_pct, 67.7);
});
