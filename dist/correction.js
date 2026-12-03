'use strict';
(() => {
  const form = document.querySelector('#suggest'), status = document.querySelector('#correction-status');
  const send = document.querySelector('#send-correction'), save = document.querySelector('#save-correction');
  const copy = document.querySelector('#copy-correction');
  const notePanel = document.querySelector('#prepared-note');
  const noteBox = document.querySelector('#readable-note');
  const params = new URL(location.href).searchParams;
  const pagePattern = /^\/(?!\/)[\w./#?=%&-]{0,319}$/;

  function articlePath(value) {
    const text = value.trim();
    const path = text.startsWith(location.origin + '/') ? text.slice(location.origin.length) : text;
    return pagePattern.test(path) ? path : null;
  }

  function fieldError(name, message) {
    status.textContent = message;
    const field = form.elements[name];
    field.setAttribute('aria-invalid','true');
    field.setAttribute('aria-describedby','correction-status');
    field.focus();
  }

  function sourceURL(value) {
    if (!value || value.length > 2048 || /[\s\x00-\x1f\\]/.test(value)) return false;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password && !url.port;
    } catch { return false; }
  }

  const page = params.get('page');
  if (page && pagePattern.test(page)) form.elements.page.value = page;
  for (const name of ['claim','period']) {
    const field = form.elements[name];
    const value = params.get(name);
    if (value && !value.includes('\0') && value.length <= field.maxLength) field.value = value;
  }
  const source = params.get('source');
  if (sourceURL(source)) form.elements.source.value = source;

  let requestId, online = false;
  form.addEventListener('input', event => {
    event.target.removeAttribute?.('aria-invalid');
    if (event.target.getAttribute?.('aria-describedby') === 'correction-status') event.target.removeAttribute('aria-describedby');
    requestId = null;
    status.replaceChildren();
    notePanel.hidden = true;
    noteBox.value = '';
  });

  async function readJSON(path, options = {}) {
    const res = await fetch(path, {cache:'no-store', redirect:'error', ...options});
    if (!res.ok) throw new Error('Unavailable');
    return res.json();
  }
  const receiptPattern = /^[a-f0-9]{48}$/;
  async function checkReceipt() {
    const receipt = new URLSearchParams(location.hash.slice(1)).get('receipt');
    const panel = document.querySelector('#receipt-panel'), line = document.querySelector('#receipt-status');
    panel.hidden = !receipt;
    if (!receipt) return;
    const fragment = location.hash;
    line.textContent = 'Checking receipt…';
    if (!receiptPattern.test(receipt)) { line.textContent = 'Check the receipt link and try again.'; return; }
    try {
      const record = await readJSON('/corrections/receipt/' + receipt);
      if (location.hash !== fragment) return;
      if (typeof record.receivedAt !== 'string') throw new Error();
      line.textContent = 'Received ' + record.receivedAt.slice(0,10) + '. ';
      if (!record.closedAt) {
        if (record.triagedAt) line.append('Preliminary evidence review recorded ' + record.triagedAt.slice(0,10) + '. Independent editorial decision pending.');
        else line.append('Waiting for editorial review.');
        return;
      }
      line.append('Review closed ' + record.closedAt.slice(0,10) + '. ');
      if (record.decision === 'amended' || record.decision === 'no_change') {
        const amended = record.decision === 'amended';
        line.append(amended ? 'The editor amended the publication. ' : 'The editor kept the publication as written. ');
        if (record.publicNote) line.append(record.publicNote + ' ');
        if (amended && typeof record.publishedPage === 'string' && /^\/(?!\/)/.test(record.publishedPage)) {
          const article = new URL(record.publishedPage, location.origin);
          if (article.origin === location.origin) {
            const link = document.createElement('a');
            link.href = article.href; link.textContent = 'Read the amended page'; line.append(link);
          }
        }
        return;
      }
      // Local editorial-desk receipts identify an approved revision by record ID.
      if (!record.revision) { line.append('The desk closed the request without a revised record.'); return; }
      line.append('An editor linked approved revision ' + record.revision + '. ');
      const release = await readJSON('/data/editorial.json').catch(() => null);
      if (location.hash !== fragment) return;
      const published = release?.items?.find(item => item.id === record.recordId && item.revision >= record.revision);
      if (published) {
        const link = document.createElement('a');
        link.href = '/editorial/' + encodeURIComponent(published.id) + '.html';
        link.textContent = 'Open the published record'; line.append(link);
      } else { line.append('Publication of the linked revision has yet to be confirmed in this edition.'); }
    } catch {
      if (location.hash === fragment) line.textContent = 'The receipt could not be checked. Keep the link and try again later.';
    }
  }
  const retry = document.querySelector('#retry-channel');
  async function checkChannel() {
    if (retry) retry.hidden = true;
    try {
      const info = await readJSON('/data/correction-channel.json');
      if (info.enabled !== true || info.canSubmit === false) {
        document.querySelector('#channel-info').textContent = info.canSubmit === false
          ? 'Sending requires a signed-in session. You can copy or download a draft to keep on this device.'
          : 'Online intake is currently unavailable. Copy or download a draft to keep for later.';
        return;
      }
      online = true; send.hidden = false; copy.classList.add('secondary');
      document.querySelector('#channel-info').textContent = info.mode === 'interim-ai'
        ? 'Send a correction for preliminary AI-assisted evidence review. Keep your private receipt link to see the site owner’s final decision and any amended page.'
        : 'Submit to the editorial queue to receive a private status link. You can also copy the note or download it for an editor.';
      document.querySelector('#review-queue').hidden = !info.reviewer;
    } catch {
      document.querySelector('#channel-info').textContent = 'We could not check whether online submission is available. Your draft is still here. You can copy it, download it, or try again.';
      if (retry) retry.hidden = false;
    }
  }
  retry?.addEventListener?.('click', checkChannel);
  checkChannel();
  addEventListener('hashchange', checkReceipt);
  checkReceipt();

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const item = Object.fromEntries(new FormData(form));
    item.format = 'powerlens-correction-v1';
    item.claim = item.claim.trim(); item.change = item.change.trim();
    if (!item.period.trim()) delete item.period;
    item.page = articlePath(item.page);
    if (!item.page) { fieldError('page', 'Paste a link to a page on this PowerLens site, or enter its path, such as /atlas.html.'); return; }
    if (!sourceURL(item.source)) { fieldError('source', 'Paste the full supporting source link, beginning with https://.'); return; }
    if (!item.claim) { fieldError('claim', 'Enter the passage or number you want checked.'); return; }
    if (!item.change) { fieldError('change', 'Describe what you think should change.'); return; }
    if (event.submitter === copy) {
      const sections = [
        'PowerLens Nigeria · Correction for editorial review',
        'Page\n' + new URL(item.page, location.origin).href,
        'Claim to review\n' + item.claim,
        item.period && 'Reporting period\n' + item.period,
        'Proposed correction\n' + item.change,
        'Supporting source\n' + item.source
      ];
      noteBox.value = sections.filter(Boolean).join('\n\n');
      notePanel.hidden = false;
      try {
        await navigator.clipboard.writeText(noteBox.value);
        status.textContent = 'Correction note copied. You can paste it into a message for the editor.';
      } catch {
        noteBox.focus();
        noteBox.select();
        status.textContent = 'Copy the selected note and keep it on this device.';
      }
      return;
    }
    if (event.submitter !== send || !online) {
      const url = URL.createObjectURL(new Blob([JSON.stringify(item,null,2)+'\n'], {type:'application/json'}));
      const a = document.createElement('a'); a.href = url; a.download = 'powerlens-correction.json';
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
      status.textContent = 'File prepared on your device. To save this draft, keep it on this device.';
      return;
    }
    send.disabled = true; status.textContent = 'Sending to the editorial queue…';
    try {
      requestId ||= Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2,'0')).join('');
      const result = await readJSON('/corrections/intake', {
        method:'POST', headers:{'Content-Type':'application/json','Idempotency-Key':requestId}, body:JSON.stringify(item)
      });
      if (!receiptPattern.test(result.receipt)) throw new Error();
      const link = document.createElement('a'); link.href = '/corrections.html#receipt=' + result.receipt;
      link.textContent = 'Open and save your private status link';
      status.replaceChildren('The editorial queue received your correction. ', link);
    } catch { status.textContent = 'Receipt unconfirmed. Retry the submission or download a copy to keep.'; }
    finally { send.disabled = false; }
  });
})();
