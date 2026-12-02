// Both NASA images use the same geographic crop of the 13,500 × 6,750 global map.
export const extent = { width: 487, height: 375, west: 2, north: 14, pixelsPerDegree: 37.5 };
const maxZoom = 5;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function imagePoint(lon, lat) {
  return [(lon - extent.west) * extent.pixelsPerDegree, (extent.north - lat) * extent.pixelsPerDegree];
}

export function makeView(zoom = 1, cx = extent.width / 2, cy = extent.height / 2) {
  const scale = clamp(zoom, 1, maxZoom);
  const w = extent.width / scale;
  const h = extent.height / scale;
  return { x: clamp(cx - w / 2, 0, extent.width - w), y: clamp(cy - h / 2, 0, extent.height - h), w, h, scale };
}

export function wipeRect({ x, y, w, h }, percent) {
  return { x, y, width: w * clamp(percent, 0, 100) / 100, height: h };
}

const regions = {
  nigeria: { name: 'All Nigeria', zoom: 1, note: 'Look for clusters of light around cities and along the southern coast. Move the divider back and forth over one cluster at a time.' },
  delta: { name: 'Niger Delta', zoom: 3, center: [6.4, 5.35], note: 'Along the delta, gas flares can appear bright alongside settlements. A change in a bright patch can have several causes.' },
  lagos: { name: 'Lagos', zoom: 4, center: [3.4, 6.52], note: 'Trace the shape of the Lagos urban area near the coast. Compare the edges of the cluster as well as its brightest centre.' },
  abuja: { name: 'Abuja', zoom: 4, center: [7.47, 9.06], note: 'Follow the cluster around Abuja in the Federal Capital Territory. Slide slowly across the edges to see how the recorded light compares.' }
};

export function regionView(key) {
  const region = regions[key];
  return region.center ? makeView(region.zoom, ...imagePoint(...region.center)) : makeView();
}

export function boundaryPath(features) {
  return features.flatMap(({ geometry }) => {
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    return polygons.flatMap(polygon => polygon.map(ring => 'M' + ring.map(([lon, lat]) =>
      imagePoint(lon, lat).map(value => value.toFixed(2)).join(',')
    ).join('L') + 'Z'));
  }).join('');
}

function mount() {
  const get = id => document.getElementById('nl-' + id);
  const stage = get('stage');
  if (!stage) return;
  const map = get('map');
  const slider = get('split');
  const divider = get('divider');
  const outlines = get('outlines');
  const status = get('map-status');
  const locationButtons = [...document.querySelectorAll('[data-region]')];
  const panButtons = [...document.querySelectorAll('[data-pan]')];
  const directions = { west: [-.12, 0], east: [.12, 0], north: [0, -.12], south: [0, .12] };
  let view = makeView();
  let drag = null;

  function draw() {
    map.setAttribute('viewBox', [view.x, view.y, view.w, view.h].join(' '));
    const split = Number(slider.value);
    for (const [key, value] of Object.entries(wipeRect(view, split))) get('clip').setAttribute(key, value);
    divider.style.left = split + '%';
    get('before').hidden = split < 10;
    get('after').hidden = split > 90;
    get('percent').value = split + '%';
    slider.setAttribute('aria-valuetext', split + '% of the view shows 2012');
    get('zoom-level').value = Number(view.scale.toFixed(2)) + '×';
    get('pan').hidden = view.scale === 1;
    for (const btn of panButtons) {
      const [dx, dy] = directions[btn.dataset.pan];
      btn.disabled = (dx < 0 && view.x <= 0) || (dx > 0 && view.x + view.w >= extent.width)
        || (dy < 0 && view.y <= 0) || (dy > 0 && view.y + view.h >= extent.height);
    }
    get('zoom-in').disabled = view.scale >= maxZoom;
    get('zoom-out').disabled = view.scale <= 1;
    stage.dataset.zoomed = String(view.scale > 1);
  }

  function pickRegion(key) {
    view = regionView(key);
    for (const btn of locationButtons) btn.setAttribute('aria-pressed', String(btn.dataset.region === key));
    get('region-note').textContent = regions[key].note;
    status.textContent = regions[key].name + ' · ' + view.scale + '× zoom';
    draw();
  }

  function moveTo(next) {
    if (next.scale === 1) return pickRegion('nigeria');
    if (next.x === view.x && next.y === view.y && next.scale === view.scale) return;
    view = next;
    for (const btn of locationButtons) btn.setAttribute('aria-pressed', 'false');
    get('region-note').textContent = 'Compare a patch of light in this view, or select a place above to return to a named location.';
    status.textContent = '';
    draw();
  }

  function zoom(factor) {
    moveTo(makeView(view.scale * factor, view.x + view.w / 2, view.y + view.h / 2));
    status.textContent = 'Zoom ' + Number(view.scale.toFixed(2)) + '×';
  }

  function pan(dx, dy, from = view) {
    moveTo(makeView(from.scale, from.x + from.w / 2 + dx, from.y + from.h / 2 + dy));
  }

  function splitAt(clientX, box) {
    slider.value = String(Math.round(clamp((clientX - box.left) / box.width, 0, 1) * 100));
    draw();
  }

  slider.addEventListener('input', draw);
  for (const btn of locationButtons) btn.addEventListener('click', () => pickRegion(btn.dataset.region));
  for (const btn of panButtons) btn.addEventListener('click', () => {
    const [dx, dy] = directions[btn.dataset.pan];
    pan(dx * view.w, dy * view.h);
  });
  get('zoom-in').addEventListener('click', () => zoom(1.5));
  get('zoom-out').addEventListener('click', () => zoom(1 / 1.5));
  get('boundaries').addEventListener('change', event => {
    outlines.style.display = event.target.checked ? '' : 'none';
  });

  map.addEventListener('keydown', event => {
    const keys = { ArrowLeft: 'west', ArrowRight: 'east', ArrowUp: 'north', ArrowDown: 'south' };
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (keys[event.key]) {
      if (view.scale === 1) return;
      event.preventDefault();
      const [dx, dy] = directions[keys[event.key]];
      pan(dx * view.w, dy * view.h);
    } else if (['+', '=', '-'].includes(event.key)) {
      event.preventDefault();
      zoom(event.key === '-' ? 1 / 1.5 : 1.5);
    }
  });

  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    const box = stage.getBoundingClientRect();
    const split = divider.contains(event.target);
    if (!split && view.scale <= 1) return;
    drag = { id: event.pointerId, split, x: event.clientX, y: event.clientY, view, box };
    stage.setPointerCapture(event.pointerId);
    stage.dataset.panning = String(!split);
    if (split) splitAt(event.clientX, box);
  });
  stage.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    if (drag.split) return splitAt(event.clientX, drag.box);
    pan((drag.x - event.clientX) * drag.view.w / drag.box.width,
      (drag.y - event.clientY) * drag.view.h / drag.box.height, drag.view);
  });
  function endDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null;
    stage.dataset.panning = 'false';
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(type, endDrag);

  fetch('/data/atlas-boundaries.geojson').then(async response => {
    if (!response.ok) throw new Error('boundary file unavailable');
    const data = await response.json();
    outlines.setAttribute('d', boundaryPath(data.features));
  }).catch(() => {
    get('boundaries').checked = false;
    get('boundaries').disabled = true;
    get('boundaries').parentElement.append(' (unavailable)');
  });
  draw();
}

if (typeof document !== 'undefined') mount();
