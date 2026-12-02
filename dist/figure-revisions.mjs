const form = document.querySelector('.rev-filters');
const cards = Array.from(document.querySelectorAll('.rev-card'));
const message = document.getElementById('rev-count');

function filterRegister() {
  const {period, status} = form.elements;
  let matches = 0;
  for (const card of cards) {
    card.hidden = Boolean((period.value && card.dataset.period !== period.value)
      || (status.value && card.dataset.status !== status.value));
    if (!card.hidden) matches++;
  }
  message.textContent = matches ? matches + (matches === 1 ? ' comparison' : ' comparisons') :
    'No reviewed comparison matches these filters. Clear the filters to see the full register.';
}

function openLinkedRecord() {
  const card = cards.find(item => '#' + item.id === location.hash);
  if (!card) return;
  if (card.hidden) {
    form.reset();
    filterRegister();
  }
  card.open = true;
  card.scrollIntoView({block: 'start'});
}

form.hidden = false;
form.addEventListener('change', filterRegister);
form.addEventListener('reset', () => queueMicrotask(filterRegister));
window.addEventListener('hashchange', openLinkedRecord);
filterRegister();
openLinkedRecord();
