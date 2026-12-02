import {initialState,scenes} from './registry.mjs';

function selectedValue(control, raw) {
  if (control.type === 'checkbox') {
    if (raw === '0' || raw === 'false') return false;
    if (raw === '1' || raw === 'true') return true;
    return control.initial;
  }
  if (control.type === 'select') {
    return control.options.find(option => String(option.value) === raw)?.value ?? control.initial;
  }
  if (!raw.trim() || !Number.isFinite(Number(raw))) return control.initial;
  const value = Number(raw);
  if (control.type === 'button') return Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(value)));
  const step = control.step || 1;
  return Math.min(control.max, Math.max(control.min,
    control.min + Math.round((value - control.min) / step) * step));
}

function finiteParam(params, name, fallback) {
  const value = params.get(name);
  return value?.trim() && Number.isFinite(Number(value)) ? Number(value) : fallback;
}

export function restoreExperiment(sceneId, story, search, defaultMode) {
  const query = new URLSearchParams(search);
  const state = initialState(story);
  for (const control of story.controls) {
    if (!query.has(control.id)) continue;
    const raw = query.get(control.id);
    // Older Gudu links stored the number of times the switch was pressed.
    if (sceneId === 'gudu' && control.id === 'press' && /^\d+$/.test(raw)) {
      state.press = String(Number(raw) % 2);
    } else {
      state[control.id] = selectedValue(control, raw);
    }
  }
  const mode = query.get('viewMode');
  const focus = query.get('side');
  const paired = sceneId === 'hours' || sceneId === 'futures';
  return {
    state,
    mode: ['light', '3d'].includes(mode) ? mode : defaultMode,
    camera: {
      yaw: finiteParam(query, 'yaw', 0) % (Math.PI * 2),
      zoom: Math.max(.65, Math.min(1.65, finiteParam(query, 'zoom', 1))),
      focus: paired && ['left', 'right'].includes(focus) ? focus : 'both',
    },
  };
}

export function experimentURL(origin, sceneId, story, state, mode, camera) {
  const url = new URL('/stories/' + sceneId + '.html', origin);
  for (const control of story.controls) url.searchParams.set(control.id, String(state[control.id]));
  if (scenes.find(scene => scene.id === sceneId)?.calculator) return url.href;
  url.searchParams.set('viewMode', mode);
  if (camera.yaw) url.searchParams.set('yaw', String(camera.yaw % (Math.PI * 2)));
  if (camera.zoom !== 1) url.searchParams.set('zoom', String(camera.zoom));
  if (camera.focus !== 'both' && (sceneId === 'hours' || sceneId === 'futures')) {
    url.searchParams.set('side', camera.focus);
  }
  return url.href;
}

export function cardSettings(story, state) {
  return story.controls.map(control => {
    const raw = state[control.id];
    if (control.id === 'press') return ['Wall switch', raw % 2 ? 'On' : 'Off'];
    if (control.id === 'lift') return ['Street layer', ['Street', 'Network', 'Accounts'][raw % 3]];
    const selected = control.type === 'select' && control.options.find(o => String(o.value) === String(raw));
    const value = control.type === 'checkbox' ? (raw ? 'Yes' : 'No') :
      (selected ? selected.label : control.format ? control.format(raw) : String(raw));
    return [control.label, String(value)];
  });
}
