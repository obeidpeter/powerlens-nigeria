(() => {
  const contents = document.querySelector('.pl-report-contents details');
  if (!contents) return;

  const narrowScreen = window.matchMedia('(max-width: 600px)');
  function setDefaultView() {
    contents.open = !narrowScreen.matches && contents.querySelectorAll('li').length <= 10;
  }
  setDefaultView();
  narrowScreen.addEventListener('change', setDefaultView);

  const canonical = document.querySelector('link[rel="canonical"]')?.href || location.href;
  for (const group of document.querySelectorAll('.pl-report-heading')) {
    const heading = group.firstElementChild;
    const sectionUrl = new URL(canonical);
    sectionUrl.hash = heading.id;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pl-section-copy';
    button.title = 'Copy section link';
    button.setAttribute('aria-label', 'Copy link to ' + heading.textContent);
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a4 4 0 0 0 6 .5l4-4a4 4 0 0 0-5.7-5.7l-2 2"/><path d="M14 11a4 4 0 0 0-6-.5l-4 4a4 4 0 0 0 5.7 5.7l2-2"/></svg>';
    const feedback = document.createElement('div');
    feedback.className = 'pl-section-feedback';
    feedback.setAttribute('role', 'status');
    group.append(button, feedback);
    let timer;
    button.addEventListener('click', async () => {
      clearTimeout(timer);
      feedback.replaceChildren();
      try {
        await navigator.clipboard.writeText(sectionUrl.href);
        feedback.textContent = 'Section link copied.';
        timer = setTimeout(() => feedback.replaceChildren(), 2500);
      } catch {
        const label = document.createElement('label');
        label.textContent = 'Copy this section link';
        const field = document.createElement('input');
        field.type = 'text';
        field.readOnly = true;
        field.value = sectionUrl.href;
        label.append(field);
        feedback.append(label);
        field.focus();
        field.select();
      }
    });
  }
})();
