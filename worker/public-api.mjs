// Public read-only JSON Lookup API (/api/v1/*) and Public Read-Only MCP server (/api/v1/mcp).
// Reads directly from PowerLens's bundled public datasets with zero duplication,
// zero authentication required for public data, CORS enabled, and exact NERC/SERC citations.

const publicApiHeaders = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'public, max-age=300',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, If-None-Match',
  'Access-Control-Expose-Headers': 'ETag',
  'X-Content-Type-Options': 'nosniff',
};

// Fast synchronous dual-32-bit FNV-1a ETag for JSON API responses (zero dependencies).
function computeEtag(text) {
  let h1 = 0x811c9dc5;
  let h2 = 0x84222325;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ ((c + i) & 0xffff), 0x01000193) >>> 0;
  }
  return '"pl-' + h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0') + '"';
}

function etagMatches(headerValue, etag) {
  if (!headerValue) return false;
  const clean = tag => tag.trim().replace(/^W\//i, '');
  const target = clean(etag);
  return headerValue.split(',').some(part => {
    const t = clean(part);
    return t === '*' || t === target;
  });
}

function apiJson(body, status = 200, request = null) {
  const payload = JSON.stringify(body);
  if (status === 200 && request && request.method === 'GET') {
    const etag = computeEtag(payload);
    const headers = {...publicApiHeaders, ETag: etag};
    if (etagMatches(request.headers.get('If-None-Match'), etag)) {
      return new Response(null, {status: 304, headers});
    }
    return new Response(payload, {status, headers});
  }
  return new Response(payload, {status, headers: publicApiHeaders});
}

function decodePublicText(files, href) {
  const entry = files?.[href];
  if (!entry?.data) return null;
  return new TextDecoder().decode(Uint8Array.from(atob(entry.data), ch => ch.charCodeAt(0))).replace(/^\uFEFF/, '');
}

// RFC-4180 CSV parser for embedded PowerLens public tables.
function parseCsv(text) {
  if (!text) return [];
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0];
  return rows.slice(1).map(cols => {
    const obj = {};
    for (let j = 0; j < headers.length; j++) obj[headers[j]] = cols[j] ?? '';
    return obj;
  });
}

const datasetCache = new WeakMap();

function loadDatasets(files) {
  let cache = datasetCache.get(files);
  if (cache) return cache;
  const jsonOf = href => {
    const raw = decodePublicText(files, href);
    return raw ? JSON.parse(raw) : null;
  };
  const csvOf = href => parseCsv(decodePublicText(files, href));
  cache = {
    get feeders() { return this._feeders ??= csvOf('/data/energy-caps.csv'); },
    get regulators() { return this._regulators ??= csvOf('/data/state-regulators.csv'); },
    get stateTariffs() { return this._stateTariffs ??= csvOf('/data/state-tariffs.csv'); },
    get stateMarkets() { return this._stateMarkets ??= jsonOf('/data/state-markets.json'); },
    get discoQuarterly() { return this._discoQuarterly ??= csvOf('/data/disco-quarterly.csv'); },
    get discoTariffs() { return this._discoTariffs ??= csvOf('/data/distributor-tariffs.csv'); },
    get gridDisturbances() { return this._gridDisturbances ??= jsonOf('/data/grid-disturbances.json'); },
    get moneyFlow() { return this._moneyFlow ??= jsonOf('/data/money-flow.json'); },
    get catalogue() { return this._catalogue ??= jsonOf('/data/catalogue.json'); },
  };
  datasetCache.set(files, cache);
  return cache;
}

function norm(s) {
  return String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function clampLimit(raw, fallback = 25, max = 100) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(max, Math.floor(n));
}

function queryFeeders(data, {q = '', distributor = '', state = '', limit = 25} = {}) {
  const words = norm(q).split(' ').filter(Boolean);
  const distFilter = norm(distributor).replaceAll(' ', '-');
  const stateFilter = norm(state);
  const max = clampLimit(limit, 25, 100);
  const matched = [];
  for (const row of data.feeders) {
    if (distFilter && row.distributor_slug !== distFilter) continue;
    if (stateFilter && !norm(row.state_as_printed).includes(stateFilter)) continue;
    if (words.length) {
      const hay = norm(row.feeder + ' ' + row.business_unit + ' ' + row.state_as_printed + ' ' + row.distributor_slug);
      const joined = hay.replaceAll(' ', '');
      if (!words.every(w => hay.includes(w) || joined.includes(w))) continue;
    }
    matched.push({
      distributor: row.distributor_slug,
      state: row.state_as_printed,
      businessUnit: row.business_unit,
      feeder: row.feeder,
      capKwh: Number(row.cap_kwh),
      capMonth: row.cap_month,
      energyConsumedMonth: row.energy_consumed_month,
      sourceUrl: row.source_url + '#page=' + row.source_page,
      reviewed: row.reviewed,
    });
  }
  return {
    total: matched.length,
    returned: Math.min(matched.length, max),
    licence: 'CC BY 4.0 (PowerLens Nigeria compilation; underlying caps published by NERC)',
    records: matched.slice(0, max),
  };
}

function queryStateRegulatorAndTariffs(data, {state = ''} = {}) {
  const q = norm(state);
  const regulators = q
    ? data.regulators.filter(r => norm(r.jurisdiction).includes(q) || norm(r.regulator).includes(q))
    : data.regulators;
  const tariffsByState = new Map();
  for (const row of data.stateTariffs) {
    tariffsByState.set(norm(row.state_name), row);
  }
  const records = regulators.map(r => {
    const st = tariffsByState.get(norm(r.jurisdiction));
    return {
      jurisdiction: r.jurisdiction,
      distributors: r.distributor.split('|').map(s => s.trim()).filter(Boolean),
      regulator: r.regulator,
      status: r.status,
      transferDate: r.transfer_date || null,
      confirmedBy: r.confirmed_by || null,
      stateLicensees: r.state_licensees ? r.state_licensees.split('|').map(s => s.trim()).filter(Boolean) : [],
      contact: r.contact,
      sourceUrl: r.source,
      reviewed: r.reviewed,
      stateTariffOrder: st && st.order_number ? {
        orderNumber: st.order_number,
        utility: st.utility,
        band: st.band,
        stateRateNgnPerKwh: Number(st.state_rate_ngn_per_kwh),
        federalBenchmarkNgnPerKwh: Number(st.federal_benchmark_ngn_per_kwh),
        differenceNgnPerKwh: Number(st.difference_ngn_per_kwh),
        effective: st.effective,
        orderUrl: st.order_url,
        nercNoticeUrl: st.nerc_notice_url,
      } : null,
    };
  });
  return {
    total: records.length,
    licence: 'CC BY 4.0 (PowerLens Nigeria; sources cited per state)',
    records,
  };
}

function queryDiscoScorecard(data, {slug = '', quarter = ''} = {}) {
  const targetSlug = norm(slug).replaceAll(' ', '-');
  const rows = data.discoQuarterly;
  const quarters = [...new Set(rows.map(r => r.quarter))].sort();
  const activeQuarter = quarter && quarters.includes(quarter) ? quarter : (quarters.at(-1) || '2026-Q2');
  const filtered = rows.filter(r => r.quarter === activeQuarter && (!targetSlug || r.distributor_slug === targetSlug));
  const grouped = new Map();
  for (const r of filtered) {
    if (!grouped.has(r.distributor_slug)) {
      grouped.set(r.distributor_slug, {
        slug: r.distributor_slug,
        distributor: r.distributor,
        quarter: activeQuarter,
        metrics: {},
        sourceUrl: r.source_url,
        reviewed: r.reviewed,
      });
    }
    grouped.get(r.distributor_slug).metrics[r.measure] = r.value === '' ? null : Number(r.value);
  }
  const records = [...grouped.values()].map(rec => {
    const loss = rec.metrics.atcc_loss_pct;
    const target = rec.metrics.atcc_loss_target_pct;
    return {
      ...rec,
      atccLossGapPctPoints: loss != null && target != null ? Math.round((loss - target) * 100) / 100 : null,
    };
  });
  return {
    quarter: activeQuarter,
    availableQuarters: quarters,
    total: records.length,
    licence: 'CC BY 4.0 (PowerLens Nigeria compilation from NERC quarterly reports)',
    records,
  };
}

function queryGridDisturbances(data, {quarter = '', classification = ''} = {}) {
  const ledger = data.gridDisturbances || {quarters: [], incidents: [], annual_benchmarks: [], reviewed: ''};
  const qFilter = String(quarter || '').trim().toUpperCase();
  const cFilter = norm(classification);
  const incidents = (ledger.incidents || []).filter(item =>
    (!qFilter || item.quarter.toUpperCase() === qFilter)
    && (!cFilter || norm(item.classification).includes(cFilter))
  );
  return {
    reviewed: ledger.reviewed,
    totalIncidents: incidents.length,
    quarters: ledger.quarters,
    annualBenchmarks: ledger.annual_benchmarks,
    incidents,
    licence: 'CC BY 4.0 (PowerLens Nigeria compilation from NERC reports)',
  };
}

function queryMoneyFlow(data, {quarter = '', entity = ''} = {}) {
  const mf = data.moneyFlow || {quarters: [], entities: [], records: [], reviewed: '', latestQuarter: ''};
  const qFilter = String(quarter || '').trim().toUpperCase();
  const eFilter = norm(entity).replaceAll(' ', '-');
  const qSources = mf.quarterSources || {};
  const bTable = mf.basisTable || {};
  const records = (mf.records || [])
    .filter(item => (!qFilter || item.quarter.toUpperCase() === qFilter) && (!eFilter || item.entity_slug === eFilter))
    .map(item => {
      const qsrc = qSources[item.quarter] || {};
      return {
        ...item,
        regulatory_value_basis: bTable[item.regulatory_value_basis] || item.regulatory_value_basis,
        source_report: item.source_report || qsrc.report || '',
        source_url: item.source_url || qsrc.url || '',
        reviewed: item.reviewed || qsrc.reviewed || mf.reviewed || '',
      };
    });
  return {
    reviewed: mf.reviewed,
    latestQuarter: mf.latestQuarter,
    availableQuarters: (mf.quarters || []).map(q => q.id),
    total: records.length,
    cautions: mf.cautions || {},
    citationTable: mf.citationTable || {},
    records,
    licence: 'CC BY 4.0 (PowerLens Nigeria compilation from NERC quarterly reports)',
  };
}

function buildOpenApiSpec(origin) {
  const jsonOk = desc => ({
    '200': {description: desc, content: {'application/json': {schema: {type: 'object'}}}},
    '304': {description: 'Not Modified (ETag matched If-None-Match header)'},
  });
  const qParam = (name, description, example) => ({
    name, in: 'query', required: false, description, schema: {type: 'string', ...(example ? {example} : {})},
  });
  return {
    openapi: '3.1.0',
    info: {
      title: 'PowerLens Nigeria Open Electricity Data API',
      version: '1.0.0',
      summary: 'Read-only verified Nigerian electricity tariff, feeder cap, state regulator, DisCo scorecard, money-flow and grid disturbance API.',
      license: {name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/'},
      contact: {name: 'PowerLens Nigeria', url: origin + '/contact.html'},
    },
    servers: [{url: origin, description: 'PowerLens Nigeria public edge endpoint'}],
    paths: {
      '/api/v1/': {
        get: {operationId: 'getApiIndex', summary: 'API index and endpoint discovery', responses: jsonOk('API directory and MCP discovery metadata')},
      },
      '/api/v1/openapi.json': {
        get: {operationId: 'getOpenApiSpec', summary: 'OpenAPI 3.1.0 machine-readable specification', responses: jsonOk('OpenAPI 3.1.0 JSON document')},
      },
      '/api/v1/feeders': {
        get: {
          operationId: 'lookupFeeders',
          summary: 'Search NERC monthly unmetered energy caps across 2,309 feeders',
          parameters: [
            qParam('q', 'Feeder, area or business unit search text', 'garki'),
            qParam('distributor', 'Distributor slug (abuja, eko, ikeja, kano, kaduna, etc.)', 'abuja'),
            qParam('state', 'State name or FCT', 'FCT'),
            qParam('limit', 'Maximum records returned (1–100, default 25)', '25'),
          ],
          responses: jsonOk('Matching feeder cap records with NERC PDF page citations'),
        },
      },
      '/api/v1/states': {
        get: {
          operationId: 'getStateRegulatorsAndTariffs',
          summary: 'Look up state electricity regulators, transfer status and verified state tariff orders',
          parameters: [qParam('state', 'State name or slug', 'enugu')],
          responses: jsonOk('State regulatory oversight and state tariff comparison records'),
        },
      },
      '/api/v1/state-markets': {
        get: {
          operationId: 'getStateMarkets',
          summary: 'Electricity Act 2023 state market transition milestones across all 37 jurisdictions',
          parameters: [qParam('stage', 'Optional transition stage filter', 'transition')],
          responses: jsonOk('State electricity market transition tracker records'),
        },
      },
      '/api/v1/discos': {
        get: {
          operationId: 'getDiscoScorecards',
          summary: 'Quarterly NERC DisCo billing, collection, ATC&C loss, metering and remittance scorecards',
          parameters: [
            qParam('slug', 'Distributor slug or "all"', 'abuja'),
            qParam('quarter', 'Reporting quarter (2025-Q1 to 2026-Q2)', '2026-Q2'),
          ],
          responses: jsonOk('Verified quarterly DisCo performance records'),
        },
      },
      '/api/v1/money-flow': {
        get: {
          operationId: 'getMoneyFlowLedger',
          summary: 'Follow the Naira: verified NESI money, energy, NBET/MO remittance and federal tariff-shortfall ledger',
          parameters: [
            qParam('quarter', 'Reporting quarter (2025-Q1 to 2026-Q2)', '2026-Q2'),
            qParam('entity', 'Entity slug ("all" or a DisCo slug)', 'all'),
          ],
          responses: jsonOk('Structured quarterly NESI money and energy flow rows with citations'),
        },
      },
      '/api/v1/grid-disturbances': {
        get: {
          operationId: 'getGridDisturbances',
          summary: 'NERC-sourced national grid total and partial system collapse ledger',
          parameters: [
            qParam('quarter', 'Optional quarter filter', '2026-Q1'),
            qParam('classification', 'Total collapse or Partial collapse', 'Total collapse'),
          ],
          responses: jsonOk('Grid collapse incidents and quarterly summaries'),
        },
      },
      '/api/v1/search': {
        get: {
          operationId: 'searchPowerLensEvidence',
          summary: 'Full-text search across PowerLens articles, tools, datasets and source evidence',
          parameters: [
            qParam('q', 'Search keywords', 'metering'),
            qParam('limit', 'Maximum results (1–50, default 15)', '15'),
          ],
          responses: jsonOk('Ranked catalogue search matches'),
        },
      },
      '/api/v1/mcp': {
        get: {operationId: 'discoverPublicMcp', summary: 'Public read-only MCP server metadata and tool list', responses: jsonOk('Public MCP discovery object')},
        post: {
          operationId: 'callPublicMcp',
          summary: 'JSON-RPC 2.0 public read-only MCP endpoint (6 tools, no auth required)',
          requestBody: {required: true, content: {'application/json': {schema: {type: 'object'}}}},
          responses: {'200': {description: 'JSON-RPC 2.0 response', content: {'application/json': {schema: {type: 'object'}}}}},
        },
      },
    },
  };
}

function queryCatalogueSearch(data, {q = '', limit = 15} = {}, origin = '') {
  const words = norm(q).split(' ').filter(Boolean);
  const max = clampLimit(limit, 15, 50);
  const entries = Array.isArray(data.catalogue) ? data.catalogue : (data.catalogue?.records || data.catalogue?.entries || []);
  const scored = [];
  for (const item of entries) {
    const title = item.title || '';
    const desc = item.description || item.summary || '';
    const url = item.url || item.href || '';
    const hay = norm(title + ' ' + desc + ' ' + (item.type || '') + ' ' + (item.topic || '') + ' ' + (item.section || '') + ' ' + url);
    if (words.length && !words.every(w => hay.includes(w))) continue;
    const titleHit = words.length && words.every(w => norm(title).includes(w)) ? 2 : 1;
    scored.push({
      score: titleHit,
      title,
      url: origin ? origin + url : url,
      path: url,
      type: item.type || 'page',
      topic: item.topic || '',
      description: desc,
    });
  }
  scored.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, 'en'));
  return {
    total: scored.length,
    returned: Math.min(scored.length, max),
    records: scored.slice(0, max).map(({score, ...rest}) => rest),
  };
}

const publicMcpTools = [
  {
    name: 'lookup_feeder_cap',
    description: 'Search Nigeria’s 2,309 NERC monthly unmetered energy caps by feeder name, business unit, state or DisCo slug, returning exact kWh caps and source PDF links.',
    annotations: {readOnlyHint: true, openWorldHint: false},
    inputSchema: {
      type: 'object', additionalProperties: false,
      properties: {
        q: {type: 'string', description: 'Feeder, area or business unit keywords (e.g. Garki, Lekki, Tukuntawa).'},
        distributor: {type: 'string', description: 'Optional DisCo slug (abuja, benin, eko, enugu, ibadan, ikeja, jos, kaduna, kano, port-harcourt, yola).'},
        state: {type: 'string', description: 'Optional Nigerian state or FCT name.'},
        limit: {type: 'integer', minimum: 1, maximum: 50},
      },
    },
  },
  {
    name: 'get_state_regulator_and_tariffs',
    description: 'Look up regulatory oversight status (Electricity Act 2023 transfer dates, state commissions, sub-DisCos, complaint contacts) and verified state vs. federal tariff orders for Nigeria’s 36 states and FCT.',
    annotations: {readOnlyHint: true, openWorldHint: false},
    inputSchema: {
      type: 'object', additionalProperties: false,
      properties: {
        state: {type: 'string', description: 'Optional state name or FCT (omit to list all 37 jurisdictions).'},
      },
    },
  },
  {
    name: 'get_disco_scorecard',
    description: 'Retrieve NERC quarterly performance scorecards (metering rate, collection efficiency, energy billed, market remittance, ATC&C loss and loss gap vs. target) across all 11 Nigerian DisCos (2025-Q1 to 2026-Q2).',
    annotations: {readOnlyHint: true, openWorldHint: false},
    inputSchema: {
      type: 'object', additionalProperties: false,
      properties: {
        slug: {type: 'string', description: 'Optional DisCo slug (e.g. abuja, eko, ikeja, kano) or "all".'},
        quarter: {type: 'string', description: 'Optional quarter (e.g. 2026-Q2, 2026-Q1, 2025-Q4). Defaults to latest.'},
      },
    },
  },
  {
    name: 'get_grid_disturbances',
    description: 'Retrieve the source-backed ledger of Nigeria’s national grid total and partial collapses from NERC quarterly and annual reports.',
    annotations: {readOnlyHint: true, openWorldHint: false},
    inputSchema: {
      type: 'object', additionalProperties: false,
      properties: {
        quarter: {type: 'string', description: 'Optional quarter filter (e.g. 2025-Q1, 2026-Q1).'},
        classification: {type: 'string', description: 'Optional filter: "total" or "partial".'},
      },
    },
  },
  {
    name: 'search_powerlens_evidence',
    description: 'Search PowerLens Nigeria’s published reports, tools, datasets, state profiles and evidence pages.',
    annotations: {readOnlyHint: true, openWorldHint: false},
    inputSchema: {
      type: 'object', additionalProperties: false,
      properties: {
        q: {type: 'string', description: 'Search query (e.g. metering, Band A, Zungeru, Enugu tariff).'},
        limit: {type: 'integer', minimum: 1, maximum: 50},
      },
      required: ['q'],
    },
  },
  {
    name: 'get_money_flow_ledger',
    description: 'Retrieve verified NESI electricity money, energy, DisCo remittance, escrow residual and federal tariff-shortfall flows across all 11 DisCos and national totals (2025-Q1 to 2026-Q2).',
    annotations: {readOnlyHint: true, openWorldHint: false},
    inputSchema: {
      type: 'object', additionalProperties: false,
      properties: {
        quarter: {type: 'string', description: 'Optional quarter (e.g. 2026-Q2, 2026-Q1, 2025-Q4).'},
        entity: {type: 'string', description: 'Optional entity slug ("all" or a DisCo slug such as abuja, eko, ikeja, kaduna).'},
      },
    },
  },
];

async function handlePublicMcp(request, data, origin) {
  let rpc;
  try { rpc = await request.json(); } catch { return apiJson({jsonrpc: '2.0', id: null, error: {code: -32700, message: 'Parse error'}}, 400); }
  const id = rpc?.id ?? null;
  const ok = result => apiJson({jsonrpc: '2.0', id, result});
  const err = (code, message) => apiJson({jsonrpc: '2.0', id, error: {code, message}}, 400);
  if (rpc?.jsonrpc !== '2.0' || typeof rpc?.method !== 'string') return err(-32600, 'Invalid Request');
  if (rpc.method === 'server/discover') return ok({supportedVersions: ['2026-07-28'], capabilities: {tools: {}}});
  if (rpc.method === 'initialize') {
    return ok({
      protocolVersion: rpc.params?.protocolVersion || '2026-07-28',
      capabilities: {tools: {}},
      serverInfo: {name: 'PowerLens Nigeria public data', version: '1.0.0'},
    });
  }
  if (rpc.method.startsWith('notifications/')) return new Response(null, {status: 202, headers: publicApiHeaders});
  if (rpc.method === 'ping') return ok({});
  if (rpc.method === 'tools/list') return ok({tools: publicMcpTools});
  if (rpc.method !== 'tools/call') return err(-32601, 'Method not found');

  const name = rpc.params?.name;
  const args = rpc.params?.arguments || {};
  let output;
  if (name === 'lookup_feeder_cap') output = queryFeeders(data, args);
  else if (name === 'get_state_regulator_and_tariffs') output = queryStateRegulatorAndTariffs(data, args);
  else if (name === 'get_disco_scorecard') output = queryDiscoScorecard(data, args);
  else if (name === 'get_grid_disturbances') output = queryGridDisturbances(data, args);
  else if (name === 'search_powerlens_evidence') output = queryCatalogueSearch(data, args, origin);
  else if (name === 'get_money_flow_ledger') output = queryMoneyFlow(data, args);
  else return err(-32602, 'Unknown tool: ' + String(name));

  return ok({content: [{type: 'text', text: JSON.stringify(output)}], isError: false});
}

export async function handlePublicApi(request, publicFiles = {}) {
  const url = new URL(request.url);
  const pathname = url.pathname;
  if (!pathname.startsWith('/api/v1')) return null;

  if (request.method === 'OPTIONS') {
    return new Response(null, {status: 204, headers: publicApiHeaders});
  }
  const data = loadDatasets(publicFiles);
  const origin = url.origin;

  if (pathname === '/api/v1/mcp') {
    if (request.method === 'POST') return handlePublicMcp(request, data, origin);
    if (request.method === 'GET') {
      return apiJson({
        name: 'PowerLens Nigeria Public Read-Only MCP Server',
        endpoint: origin + '/api/v1/mcp',
        transport: 'JSON-RPC 2.0 over HTTP POST',
        authentication: 'None (public read-only verified NERC & SERC datasets)',
        licence: 'CC BY 4.0',
        tools: publicMcpTools.map(t => ({name: t.name, description: t.description})),
      }, 200, request);
    }
    return apiJson({error: 'Use GET for discovery or POST for JSON-RPC 2.0 MCP calls.'}, 405);
  }

  if (request.method !== 'GET') return apiJson({error: 'Read-only API: use GET.'}, 405);

  if (pathname === '/api/v1' || pathname === '/api/v1/') {
    return apiJson({
      name: 'PowerLens Nigeria Open Electricity Data API',
      version: 'v1',
      licence: 'CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)',
      openapi: origin + '/api/v1/openapi.json',
      mcpEndpoint: origin + '/api/v1/mcp',
      endpoints: {
        openapi: origin + '/api/v1/openapi.json',
        feeders: origin + '/api/v1/feeders?q=garki&distributor=abuja&limit=25',
        states: origin + '/api/v1/states?state=enugu',
        stateMarkets: origin + '/api/v1/state-markets',
        discos: origin + '/api/v1/discos?slug=abuja&quarter=2026-Q2',
        moneyFlow: origin + '/api/v1/money-flow?quarter=2026-Q2&entity=all',
        gridDisturbances: origin + '/api/v1/grid-disturbances',
        search: origin + '/api/v1/search?q=metering&limit=15',
      },
      dataDictionary: origin + '/data-dictionary.html',
    }, 200, request);
  }

  if (pathname === '/api/v1/openapi.json') {
    return apiJson(buildOpenApiSpec(origin), 200, request);
  }

  const p = url.searchParams;
  if (pathname === '/api/v1/feeders') {
    return apiJson(queryFeeders(data, {q: p.get('q') || '', distributor: p.get('distributor') || '', state: p.get('state') || '', limit: p.get('limit') || 25}), 200, request);
  }
  if (pathname === '/api/v1/states') {
    return apiJson(queryStateRegulatorAndTariffs(data, {state: p.get('state') || ''}), 200, request);
  }
  if (pathname === '/api/v1/state-markets') {
    const sm = data.stateMarkets || {counts: {}, states: []};
    const stage = norm(p.get('stage') || '');
    const states = stage ? (sm.states || []).filter(s => norm(s.stage).includes(stage)) : (sm.states || []);
    return apiJson({...sm, total: states.length, states}, 200, request);
  }
  if (pathname === '/api/v1/discos') {
    return apiJson(queryDiscoScorecard(data, {slug: p.get('slug') || '', quarter: p.get('quarter') || ''}), 200, request);
  }
  if (pathname === '/api/v1/grid-disturbances') {
    return apiJson(queryGridDisturbances(data, {quarter: p.get('quarter') || '', classification: p.get('classification') || ''}), 200, request);
  }
  if (pathname === '/api/v1/money-flow') {
    return apiJson(queryMoneyFlow(data, {quarter: p.get('quarter') || '', entity: p.get('entity') || ''}), 200, request);
  }
  if (pathname === '/api/v1/search') {
    return apiJson(queryCatalogueSearch(data, {q: p.get('q') || '', limit: p.get('limit') || 15}, origin), 200, request);
  }
  return apiJson({error: 'Unknown /api/v1 route.'}, 404);
}
