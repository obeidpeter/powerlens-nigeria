import {headlineCases, verdicts} from './headline-cases.mjs';

const sections = Array.from(document.querySelectorAll('.headline-case'));
const menu = document.querySelector('.headline-index');
function showCurrent(moveFocus) {
  const fragment = location.hash.slice(1);
  const current = sections.find(section => section.id === fragment) || sections[0];
  for (const section of sections) section.hidden = section !== current;
  for (const link of menu.querySelectorAll('a')) {
    if (link.hash === '#' + current.id) link.setAttribute('aria-current','true');
    else link.removeAttribute('aria-current');
  }
  if (moveFocus) {
    current.querySelector('h2').focus({preventScroll:true});
    current.scrollIntoView({block:'start'});
  }
}
for (const [i,section] of sections.entries()) {
  const item = headlineCases[i];
  const choices = section.querySelector('.headline-choices');
  const answer = section.querySelector('.headline-answer');
  const status = section.querySelector('.verdict-status');
  choices.hidden = false;
  answer.hidden = true;
  for (const button of choices.querySelectorAll('button')) {
    button.addEventListener('click', () => {
      for (const option of choices.querySelectorAll('button')) option.setAttribute('aria-pressed', String(option === button));
      const correct = button.dataset.verdict === item.verdict;
      status.textContent = (correct ? 'Your verdict matches the evidence. ' : 'The editorial verdict is different. ') + verdicts[item.verdict] + '.';
      answer.hidden = false;
      answer.open = true;
    });
  }
}
showCurrent(false);
window.addEventListener('hashchange', () => showCurrent(true));
