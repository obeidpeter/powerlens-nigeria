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
    const sourceAction = feature.querySelector('#hy-active-source');
    if (sourceAction) {
      const source = panels[index].querySelector('.hy-source-action');
      sourceAction.href = source.href;
      sourceAction.setAttribute('aria-label', source.getAttribute('aria-label'));
      feature.querySelector('#hy-active-credit').textContent = panels[index].querySelector('.hy-doc-org').textContent;
    }
    if (updateLink) history.replaceState(history.state, '', tabs[index].hash);
  }

  function selectFromLink() {
    const linked = tabs.findIndex(tab => tab.hash === location.hash);
    const first = tabs.findIndex(tab => tab.id === feature.dataset.firstMilestone);
    select(linked >= 0 ? linked : (first >= 0 ? first : tabs.length - 1));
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
        case 'ArrowUp':
        case 'ArrowLeft': position = (index - 1 + tabs.length) % tabs.length; break;
        case 'ArrowDown':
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
