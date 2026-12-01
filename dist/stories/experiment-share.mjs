export function enableExperimentSharing(panel, getSnapshot) {
  const copy = panel.querySelector('[data-share="copy"]');
  const download = panel.querySelector('[data-share="card"]');
  const native = panel.querySelector('[data-share="native"]');
  const manual = panel.querySelector('.experiment-manual');
  const field = manual.querySelector('input');
  const status = panel.querySelector('.experiment-status');
  let cached, timer;

  function manualLink(url) {
    field.value = url;
    manual.hidden = false;
    field.focus();
    field.select();
    status.textContent = 'Select and copy the experiment link.';
  }

  function prepare(snapshot) {
    if (cached?.url === snapshot.url) return cached.promise;
    const entry = {url:snapshot.url};
    cached = entry;
    entry.promise = import('./experiment-card.mjs').then(module => module.createExperimentCard(snapshot)).then(blob => {
      entry.blob = blob;
      return blob;
    }).catch(error => {
      if (cached === entry) cached = null;
      throw error;
    });
    return entry.promise;
  }
  function schedule() {
    clearTimeout(timer);
    if (!panel.open) return;
    const snapshot = getSnapshot();
    if (!manual.hidden) field.value = snapshot.url;
    if (typeof navigator.canShare === 'function' && cached?.url !== snapshot.url) {
      timer = setTimeout(() => prepare(snapshot).catch(() => {}), 160);
    }
  }
  panel.addEventListener('toggle', schedule);
  for (const event of ['click', 'input', 'change', 'pointerup']) {
    panel.closest('main').addEventListener(event, e => {
      if (!panel.contains(e.target) && panel.open) {
        status.textContent = '';
        schedule();
      }
    });
  }

  copy.onclick = async () => {
    const {url} = getSnapshot();
    try {
      await navigator.clipboard.writeText(url);
      manual.hidden = true;
      status.textContent = 'Experiment link copied.';
    } catch { manualLink(url); }
  };
  download.onclick = async () => {
    const snapshot = getSnapshot();
    download.disabled = true;
    status.textContent = 'Preparing your result card…';
    try {
      const blob = await prepare(snapshot);
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.href = url;
      link.download = 'PowerLens-' + snapshot.id + '-experiment.png';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      status.textContent = 'Result card ready to save.';
    } catch {
      manualLink(snapshot.url);
      status.textContent = 'The card could not be saved. Copy the link to reopen these settings.';
    } finally { download.disabled = false; }
  };

  native.hidden = typeof navigator.share !== 'function';
  native.onclick = async () => {
    const snapshot = getSnapshot();
    const data = {title:snapshot.title, text:snapshot.headline, url:snapshot.url};
    if (cached?.url === snapshot.url && cached.blob && typeof File === 'function' && navigator.canShare) {
      const file = new File([cached.blob], 'PowerLens-' + snapshot.id + '.png', {type:'image/png'});
      const withCard = {...data,files:[file]};
      if (navigator.canShare(withCard)) data.files = [file];
    }
    try {
      await navigator.share(data);
      status.textContent = 'Experiment shared.';
    } catch (error) {
      if (error.name !== 'AbortError') manualLink(snapshot.url);
    }
  };
  panel.hidden = false;
}
