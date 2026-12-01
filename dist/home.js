(async () => {
 const slot=document.getElementById('atlas-quick');if(!slot)return;
 try{const res=await fetch('/data/atlas-states.json');if(!res.ok)return;const {states}=await res.json();const sel=document.createElement('select');sel.setAttribute('aria-label','Preview electricity access by state');const o=document.createElement('option');o.textContent='Choose a state';o.value='';sel.append(o);const note=document.createElement('p');note.setAttribute('aria-live','polite');const link=document.getElementById('atlas-link');const next=document.createElement('a');next.className='pl-textlink';next.hidden=true;next.textContent='Open profile';slot.append(sel,next,note);for(const s of states){const opt=document.createElement('option');opt.value=s.id;opt.textContent=s.name;sel.append(opt)}
 sel.addEventListener('change',()=>{const st=states.find(x=>x.id===sel.value);link.href=st?'/atlas.html?state='+encodeURIComponent(st.id):'/atlas.html';next.href=link.href;next.hidden=!st;note.textContent=st?(st.partial?'Survey sample covers seven LGAs. See the profile for coverage.':st.member_access_pct+'% of household members had access · NBS/UNICEF, 2021') : ''});}catch{/* The ordinary atlas link remains usable. */}
})();
(async()=>{
 try{const response=await fetch('/data/global.json');if(!response.ok)return;const data=await response.json(), current=[...data.tracker].filter(t=>/^\d{4}-\d{2}-\d{2}$/.test(t.latest)).sort((a,b)=>b.latest.localeCompare(a.latest))[0];
 if(current){document.getElementById('latest-period').textContent='Reform tracker · '+current.latest;const link=document.getElementById('latest-title');link.textContent=current.title;const item=current.id||current.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');link.href='/tracker.html?item='+encodeURIComponent(item);link.closest('article').querySelector('p').textContent=current.status+'. '+current.summary;}
 for (const card of document.querySelectorAll('.pl-stat')) {
  const id = card.querySelector('[data-review-indicator]')?.dataset.reviewIndicator;
  const record = data.indicators.find(item => item.id === id);
  const source = data.sources.find(item => item.id === record?.sourceId);
  if (!source || !Number.isFinite(record.value)) continue;
  const unit = card.querySelector('small');
  const prefix = id === 'collections' ? '₦' : '';
  const value = record.value.toLocaleString('en-NG', {maximumFractionDigits:2});
  card.querySelector('strong').firstChild.textContent = prefix + value + (unit.textContent === '%' ? '' : ' ');
  const publisher = source.organisation?.endsWith('(NERC)') ? 'NERC' : source.organisation;
  const link = card.querySelector('a');
  link.textContent = [publisher, record.period].filter(Boolean).join(' · ');
  if (/^https?:\/\//.test(source.url)) link.href = source.url;
 }
 }catch{/* The reviewed HTML snapshot remains available. */}
})();
