'use strict';
(() => {
  const form = document.querySelector('#suggest'), status = document.querySelector('#correction-status');
  const send = document.querySelector('#send-correction'), save = document.querySelector('#save-correction');
  const target = new URL(location.href).searchParams.get('page');
  if (target && target.startsWith('/') && !target.startsWith('//')) form.elements.page.value = target.slice(0,320);
  let requestId, online = false;
  form.addEventListener('input', () => { requestId = null; status.replaceChildren(); });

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
      if (!record.closedAt) { line.append('Waiting for editorial review.'); return; }
      line.append('Review closed ' + record.closedAt.slice(0,10) + '. ');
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
  readJSON('/data/correction-channel.json').then(info => {
    if (info.enabled !== true) return;
    online = true; send.hidden = false; save.classList.add('secondary');
    document.querySelector('#channel-info').textContent = 'Submit to the editorial queue to receive a private status link. You can also download a local copy.';
  }).catch(() => {});
  addEventListener('hashchange', checkReceipt);
  checkReceipt();

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const item = Object.fromEntries(new FormData(form));
    item.format = 'powerlens-correction-v1';
    item.claim = item.claim.trim(); item.change = item.change.trim();
    if (!item.period.trim()) delete item.period;
    if (!/^\/[\w./#?=%&-]{0,319}$/.test(item.page) || item.page.startsWith('//')) {
      status.textContent = 'Enter a page path beginning with one slash.'; return;
    }
    try {
      const u = new URL(item.source);
      if (u.protocol !== 'https:' || u.username || u.password || u.port) throw new Error();
    } catch { status.textContent = 'Enter an HTTPS source link.'; return; }
    if (!item.claim || !item.change) { status.textContent = 'Describe the claim and correction.'; return; }
    if (event.submitter !== send || !online) {
      const url = URL.createObjectURL(new Blob([JSON.stringify(item,null,2)+'\n'], {type:'application/json'}));
      const a = document.createElement('a'); a.href = url; a.download = 'powerlens-correction.json';
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
      status.textContent = 'File prepared on your device. To deliver this copy, share it with your editorial contact.';
      return;
    }
    send.disabled = true; save.disabled = true; status.textContent = 'Sending to the editorial queue…';
    try {
      requestId ||= Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2,'0')).join('');
      const result = await readJSON('/corrections/intake', {
        method:'POST', headers:{'Content-Type':'application/json','Idempotency-Key':requestId}, body:JSON.stringify(item)
      });
      if (!receiptPattern.test(result.receipt)) throw new Error();
      const link = document.createElement('a'); link.href = '/corrections.html#receipt=' + result.receipt;
      link.textContent = 'Open and save your private status link';
      status.replaceChildren('The editorial queue received your correction. ', link);
    } catch { status.textContent = 'Receipt unconfirmed. Retry the submission or download a copy for your editorial contact.'; }
    finally { send.disabled = false; save.disabled = false; }
  });
})();
