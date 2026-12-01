(() => {
 function paint(){
  const edition=document.body.dataset.reviewed||'2026-12-01';
  const days=(Date.now()-Date.parse(edition+'T00:00:00Z'))/86400000;
  if(days<=45||document.querySelector('.edition-age'))return;
  const main=document.querySelector('main');if(!main)return;
  const note=document.createElement('p');note.className='pl-note edition-age';
  note.textContent='Archived edition. The last editorial review was '+edition+'. Read the source for any later release. The figures below retain their original reporting periods.';
  main.prepend(note);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',paint);else paint();
})();
