(() => {
  const feature = document.querySelector('[data-milestone-rail]');
  if (!feature) return;
  const rail = feature.querySelector('.hy-rail');
  const tabs = [...rail.querySelectorAll('.hy-milestone')];
  const panels = tabs.map(tab => document.getElementById(tab.hash.slice(1)));
  if (!tabs.length || panels.some(panel => !panel)) return;

  rail.setAttribute('role', 'tablist');
  tabs.forEach((tab, index) => {
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panels[index].id);
    panels[index].setAttribute('role', 'tabpanel');
    panels[index].setAttribute('aria-labelledby', tab.id);
    panels[index].tabIndex = 0;
  });

  function select(index, updateLink = false) {
    tabs.forEach((tab, position) => {
      const current = position === index;
      tab.setAttribute('aria-selected', String(current));
      tab.tabIndex = current ? 0 : -1;
      panels[position].hidden = !current;
    });
    if (updateLink) history.replaceState(history.state, '', tabs[index].hash);
  }

  function selectFromLink() {
    const linked = tabs.findIndex(tab => tab.hash === location.hash);
    select(linked >= 0 ? linked : tabs.length - 1);
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      select(index, true);
    });
    tab.addEventListener('keydown', event => {
      let position;
      switch (event.key) {
        case 'ArrowLeft': position = (index - 1 + tabs.length) % tabs.length; break;
        case 'ArrowRight': position = (index + 1) % tabs.length; break;
        case 'Home': position = 0; break;
        case 'End': position = tabs.length - 1; break;
        case ' ': position = index; break;
        default: return;
      }
      event.preventDefault();
      select(position, true);
      tabs[position].focus();
    });
  });
  window.addEventListener('hashchange', selectFromLink);
  selectFromLink();
})();
