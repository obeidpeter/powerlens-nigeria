'use strict';
const cform = document.querySelector('#suggest'),
  cstatus = document.querySelector('#correction-status');
const cpath = new URL(location.href).searchParams.get('page');
if (cpath && cpath.startsWith('/') && !cpath.startsWith('//')) cform.elements.page.value = cpath.slice(0, 320);
cform.onsubmit = e => {
  e.preventDefault();
  const p = Object.fromEntries(new FormData(cform));
  p.format = 'powerlens-correction-v1';
  if (!/^\/[\w./#?=%&-]{0,320}$/.test(p.page) || p.page.startsWith('//')) {
    cstatus.textContent = 'Enter a local page path starting with one slash.';
    return
  }
  let u;
  try {
    u = new URL(p.source)
  } catch {}
  if (!u || u.protocol !== 'https:' || u.username || u.password || u.port) {
    cstatus.textContent = 'Enter a public HTTPS evidence link.';
    return
  }
  if (!p.change.trim() || !p.claim.trim()) {
    cstatus.textContent = 'Describe the claim and correction.';
    return
  }
  const blob = new Blob([JSON.stringify(p, null, 2) + '\n'], {
      type: 'application/json'
    }),
    a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = 'powerlens-correction.json';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  cstatus.textContent = 'Correction prepared. Share the downloaded file with your editorial contact.';
};
