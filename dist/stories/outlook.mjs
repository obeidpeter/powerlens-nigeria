// A project announcement and a modelled national future are different kinds of evidence.
const milestones = [
  {
    label: 'Grant signed',
    headline: 'The signed agreement includes Bayelsa.',
    body: 'On 27 June 2025 the Rural Electrification Agency announced a performance-based agreement with Darway Coast Nigeria. Eleven mini-grids were planned across six states together. The announcement gives no count or named community for Bayelsa.',
    record: 'REA announcement, 27 June 2025',
    status: 'Documented',
    check: 'Read the signed-grant announcement'
  },
  {
    label: 'Installation',
    headline: 'Installation needs a named site and dated evidence.',
    body: 'The outline shows equipment that a mini-grid might use. To fill in this stage, match a named Bayelsa site to a dated installation or inspection record. Equipment in the illustration cannot establish that equipment has been delivered.',
    record: 'Site-level installation record',
    status: 'Unverified in this record',
    check: 'Match the site and inspection date'
  },
  {
    label: 'Commissioning',
    headline: 'Commissioning needs a recorded handover.',
    body: 'Look for a dated commissioning record naming the site and operator, with a reference that connects it to this grant. The grant notice supplies the starting milestone. The model keeps the community unlit at this stage.',
    record: 'Dated commissioning record',
    status: 'Unverified in this record',
    check: 'Match the operator and handover'
  },
  {
    label: 'Measured service',
    headline: 'A working light needs service evidence.',
    body: 'To report actual service, identify the connected customers, the measurement period and the hours of supply in their records. A commissioning date alone cannot tell a fish seller whether power lasted through the night.',
    record: 'Timed supply and connection records',
    status: 'Unverified in this record',
    check: 'Check the hours and customers served'
  }
];

function whole(value, fallback, min, max) {
  const n = value === '' || value == null ? NaN : Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
}

export const grant = {
  title: 'From a grant to a working light',
  question: 'What does a mini-grid grant tell us about electricity in Bayelsa?',
  intro: 'Follow a real grant through four possible milestones. The scene marks the documents a reader would need at each step.',
  primaryLabel: 'Explore the grant',
  controls: [
    {id: 'milestone', label: 'Evidence milestone', type: 'range', min: 0, max: 3, step: 1, initial: 0,
      format: value => milestones[whole(value, 0, 0, 3)].label}
  ],
  evaluate(state = {}) {
    const stage = whole(state.milestone, 0, 0, milestones.length - 1);
    const selected = milestones[stage];
    return {
      headline: selected.headline,
      body: selected.body,
      metrics: [
        {label: 'Selected milestone', value: selected.label},
        {label: 'Evidence status', value: selected.status},
        {label: 'Record for this step', value: selected.record},
        {label: 'Grant scope', value: '11 planned across six states'}
      ],
      visual: {stage, option: ['grant','install','commission','service'][stage], verifiedStage: 0,
        confirmed: stage === 0, outline: true, lit: false, level: 0, network: false,
        hour: 16, check: selected.check}
    };
  },
  evidence: [
    {label: 'REA grant announcement, 27 June 2025', url: 'https://nep.rea.gov.ng/posts/view.php?slug=news_2ND_PBG_GRANT_SIGNING_FOR_NIGERIA_DARES'},
    {label: 'Bayelsa atlas profile and project record', url: '/states/bayelsa.html'}
  ],
  note: 'The scene represents a possible mini-grid. The reviewed grant record does not identify a Bayelsa site, commissioning date or measured service hours.'
};

const pathways = [
  {id: 'baseline', name: 'Business as usual', equipment: 'Existing lines and a modest amount of local supply', responsibility: 'Deferred repairs and recurring arrears constrain service.'},
  {id: 'gradual', name: 'Gradual reform', network: true, equipment: 'Incremental network repairs', responsibility: 'Distributors maintain the repaired equipment and reconcile payments.'},
  {id: 'gas-grid', name: 'Gas and grid investment', network: true, equipment: 'Rehabilitated generation and a stronger network', responsibility: 'Generators need dependable fuel and distributors need the capacity to deliver it.'},
  {id: 'renewables', name: 'Renewables and storage', solar: true, battery: true, equipment: 'Solar supply and shared storage', responsibility: 'Operators must maintain storage and fund replacement.'},
  {id: 'local', name: 'Decentralised development', solar: true, battery: true, equipment: 'A local mini-grid and rooftop generation', responsibility: 'Local operators need regular customers, affordable connections and maintenance revenue.'},
  {id: 'combined', name: 'Comprehensive reform', network: true, solar: true, battery: true, equipment: 'Network rehabilitation alongside local generation', responsibility: 'Utilities, funders and local operators must deliver and verify improvements together.'}
];
const pathOptions = pathways.map(path => ({value: path.id, label: path.name}));
const horizons = [2030, 2035, 2040];
let sourceRows;
let inFlight;

function indexScenarios(bundle) {
  if (!Array.isArray(bundle?.scenarios)) throw new Error('Missing national scenarios');
  const index = new Map();
  for (const path of pathways) {
    for (const year of horizons) {
      const row = bundle.scenarios.find(row => row.name === path.name && row.year === year);
      if (!row || ![row.lowTWh, row.netTWh, row.highTWh].every(Number.isFinite) ||
          row.lowTWh > row.netTWh || row.netTWh > row.highTWh) {
        throw new Error('Incomplete national scenario table');
      }
      index.set(path.id + '/' + year, row);
    }
  }
  return index;
}

export async function loadFutureData(bundle) {
  if (bundle !== undefined) {
    sourceRows = indexScenarios(bundle);
    return;
  }
  if (sourceRows) return;
  if (!inFlight) {
    inFlight = (async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch('/data/blueprint.json', {credentials: 'same-origin', signal: controller.signal});
        if (!response.ok) throw new Error('National scenario table unavailable');
        sourceRows = indexScenarios(await response.json());
      } finally {
        clearTimeout(timeout);
      }
    })().catch(() => { sourceRows = null; }).finally(() => { inFlight = null; });
  }
  await inFlight;
}

function scenarioSide(pathId, fallback, hours, clock, year) {
  const path = pathways.find(row => row.id === pathId) || fallback;
  const row = sourceRows?.get(path.id + '/' + year);
  const localHours = whole(hours, 12, 0, 24);
  const lit = (clock + 24 - 8) % 24 < localHours;
  const range = row ? row.lowTWh.toFixed(1) + '–' + row.highTWh.toFixed(1) + ' TWh' : 'Table unavailable';
  const central = row ? row.netTWh.toFixed(1) + ' TWh' : 'Table unavailable';
  return {
    path, range, central,
    visual: {
      option: path.id, solar: !!path.solar, battery: !!path.battery, network: !!path.network,
      localHours, hour: clock, lit, level: localHours / 24, year
    }
  };
}

function clockLabel(value) {
  return String(value).padStart(2, '0') + ':00';
}

export const futures = {
  title: 'Walk into Nigeria’s six electricity futures',
  question: 'What would two reform paths build on the same street?',
  intro: 'Choose a national pathway for each street. Set local daytime and evening supply separately, then visit the same hour on both sides.',
  primaryLabel: 'Compare two futures',
  controls: [
    {id: 'pathA', label: 'Street A · national path', type: 'select', initial: 'gas-grid', options: pathOptions},
    {id: 'pathB', label: 'Street B · national path', type: 'select', initial: 'local', options: pathOptions},
    {id: 'year', label: 'Comparison year', type: 'select', initial: '2035', options: horizons.map(year => ({value: String(year), label: String(year)}))},
    {id: 'hoursA', label: 'Street A · assumed hours supplied per day', type: 'range', initial: 8, min: 0, max: 24, step: 1, format: value => value + ' h'},
    {id: 'hoursB', label: 'Street B · assumed hours supplied per day', type: 'range', initial: 16, min: 0, max: 24, step: 1, format: value => value + ' h'},
    {id: 'clock', label: 'Visit the streets at', type: 'range', initial: 19, min: 0, max: 23, step: 1, format: clockLabel}
  ],
  prepare: loadFutureData,
  evaluate(state = {}) {
    const selectedYear = Number(state.year);
    const year = horizons.includes(selectedYear) ? selectedYear : 2035;
    const clock = whole(state.clock, 19, 0, 23);
    const a = scenarioSide(state.pathA, pathways[2], state.hoursA ?? 8, clock, year);
    const b = scenarioSide(state.pathB, pathways[4], state.hoursB ?? 16, clock, year);
    const describe = side => side.visual.lit ? 'has supply' : 'is outside its supply window';
    const explanation = a.path.id === b.path.id
      ? 'Both streets use ' + a.path.name.toLowerCase() + '. You can give them different daily hours under the same national trajectory. ' + a.path.responsibility
      : 'Street A features ' + a.path.equipment.toLowerCase() + '. ' + a.path.responsibility + ' Street B features ' + b.path.equipment.toLowerCase() + '. ' + b.path.responsibility;
    const dataNote = sourceRows ? '' : ' The national table could not be loaded. Open the model tables below to read the figures.';
    return {
      headline: 'At ' + clockLabel(clock) + ', street A ' + describe(a) + ' and street B ' + describe(b) + '.',
      body: explanation + dataNote,
      metrics: [
        {label: 'A · national delivery in ' + year, value: a.central},
        {label: 'B · national delivery in ' + year, value: b.central},
        {label: 'A · national sensitivity range', value: a.range},
        {label: 'B · national sensitivity range', value: b.range},
        {label: 'A · local assumption', value: a.visual.localHours + ' h/day'},
        {label: 'B · local assumption', value: b.visual.localHours + ' h/day'}
      ],
      visual: {...a.visual, stage: horizons.indexOf(year), year, sides: [a.visual, b.visual], left: a.visual, right: b.visual}
    };
  },
  evidence: [
    {label: 'PowerLens national pathways and assumptions', url: '/future.html'},
    {label: 'Model equations, baselines and sensitivity tests', url: '/reports/blueprint-03-electricity-futures.html'}
  ],
  note: 'TWh measures modelled national energy delivered in a year. The ranges come from input sensitivities. Street lights follow your separate local supply windows beginning at 08:00 each day.'
};
