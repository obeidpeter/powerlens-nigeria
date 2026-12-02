(() => {
  const trail = document.querySelector('[data-evidence-trail]');
  if (!trail) return;
  const list = trail.querySelector('.trail-choices');
  const choices = [...list.querySelectorAll('.trail-choice')];
  const panels = choices.map(choice => document.getElementById(choice.hash.slice(1)));

  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-orientation', 'vertical');
  choices.forEach((choice, index) => {
    choice.setAttribute('role', 'tab');
    choice.setAttribute('aria-controls', panels[index].id);
    panels[index].setAttribute('role', 'tabpanel');
    panels[index].setAttribute('aria-labelledby', choice.id);
    panels[index].tabIndex = 0;
  });

  function select(index) {
    choices.forEach((choice, i) => {
      const active = i === index;
      choice.tabIndex = active ? 0 : -1;
      choice.setAttribute('aria-selected', String(active));
      panels[i].hidden = !active;
    });
  }
  function readFragment() {
    const selected = choices.findIndex(choice => choice.hash === location.hash);
    if (selected >= 0) select(selected);
    else if (!location.hash) select(choices.length - 1);
  }
  function activate(index) {
    select(index);
    history.replaceState(history.state, '', choices[index].hash);
  }

  choices.forEach((choice, index) => {
    choice.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button !== 0) return;
      event.preventDefault();
      activate(index);
    });
    choice.addEventListener('keydown', event => {
      const next = {
        ArrowDown: (index + 1) % choices.length,
        ArrowUp: (index + choices.length - 1) % choices.length,
        Home: 0, End: choices.length - 1
      }[event.key];
      if (event.key === ' ') {
        event.preventDefault();
        activate(index);
      } else if (next !== undefined) {
        event.preventDefault();
        activate(next);
        choices[next].focus();
      }
    });
  });
  select(choices.length - 1);
  readFragment();
  window.addEventListener('hashchange', readFragment);
})();
