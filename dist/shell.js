(() => {
  let theme = document.querySelector('meta[name="theme-color"]');
  if (!theme) {
    theme = document.createElement('meta');
    theme.name = 'theme-color';
    document.head.append(theme);
  }
  theme.content = '#07111f';
  const storyRoute = ['Electricity stories','/stories.html'];
  const products = [['Atlas','/atlas.html'],['History','/history.html'],['Intelligence','/intelligence.html'],['Solutions Lab','/solutions.html'],['Monitor','/tracker.html'],['Media','/media.html']];
  const routes = [
    ['Overview','/'],['State atlas','/atlas.html'],['Data centre','/data.html'],['Reform tracker','/tracker.html'],['Research library','/library.html'],['The lead story','/investigation.html'],['How we got here','/history.html'],['Education centre','/learn.html'],['Where does the money go?','/learn.html?lesson=money'],['Solutions lab','/solutions.html'],['Reform blueprint','/blueprint.html'],['Policy simulators','/models.html'],['Future scenarios','/future.html'],['International cases','/cases.html'],['Podcast and film','/media.html'],['About and methods','/about.html'],['Corrections','/corrections.html'],['Market power planner','/market.html'],['Street outage mystery','/street-mystery.html'],['Who gains from reform?','/reform-effects.html'],['Compare two headlines','/headlines.html'],['Gudu market diary','/gudu-week.html']
  ];
  const sectionRoutes = {
    '/atlas.html': ['/atlas-compare.html', '/atlas-coverage.html', '/night-lights.html', '/states/'],
    '/history.html': ['/history/', '/hydropower.html'],
    '/intelligence.html': ['/intelligence/', '/figure-revisions.html'],
    '/solutions.html': ['/market-power-options.html', '/service-window.html', '/receipt-check.html', '/before-you-rent.html', '/cost-per-sale.html', '/solar-quotes.html', '/market.html', '/models.html'],
    '/tracker.html': ['/bayelsa-grant.html', '/monitor-ledger.html', '/after-the-ribbon.html'],
    '/media.html': ['/media/', '/gudu-report.html']
  };
  function navlinks(pairs) {
    const hasExactPage = pairs.some(([, path]) => path === location.pathname);
    return pairs.map(([label, path]) => {
      const nested = !hasExactPage && sectionRoutes[path]?.some(route => route.endsWith('/')
        ? location.pathname.startsWith(route)
        : location.pathname === route);
      const current = location.pathname === path ? 'page' : nested ? 'location' : '';
      return '<a href="' + path + '"' + (current ? ' aria-current="' + current + '"' : '') + '>' + label + '</a>';
    }).join('');
  }
  const logo = '<a class="pl-logo" href="/" aria-label="PowerLens Nigeria home"><img width="34" height="34" alt="" src="/assets/mark.svg"><b>PowerLens</b><span>Nigeria</span></a>';
  if(!document.querySelector('.pl-head')){
    const h = document.createElement('header'); h.className='pl-head';
    h.innerHTML='<div class="pl-head-inner">'+logo+'<nav aria-label="Main" class="pl-nav">'+navlinks(products)+'</nav><div class="pl-utilities"><a href="/library.html" aria-label="Search the research library"><svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="8.5" cy="8.5" r="5.7"/><path d="m13 13 5 5"/></svg><span>Search</span></a><button type="button" class="pl-iconbtn" aria-expanded="false" aria-controls="pl-menu">Menu</button></div></div><nav id="pl-menu" class="pl-menu" aria-label="All sections" hidden>'+navlinks([routes[0],...products.map(([label,path])=>['PowerLens '+label,path]),['Compare states','/atlas-compare.html'],storyRoute,['Evidence register','/evidence-register.html'],...routes.slice(1).filter(([,path])=>!products.some(([,entry])=>entry===path))])+'</nav>';
    document.body.prepend(h);
    const main=document.querySelector('main');
    if(main){
      if(!main.id)main.id='content';
      main.tabIndex=-1;
      const skip=document.createElement('a');
      skip.className='pl-skip';
      skip.textContent='Skip to content';
      skip.href='#'+main.id;
      skip.addEventListener('click',()=>main.focus());
      document.body.prepend(skip);
    }
    const menuButton = h.querySelector('.pl-iconbtn');
    const menu = h.querySelector('#pl-menu');
    function setMenuOpen(open) {
      menu.hidden = !open;
      menuButton.setAttribute('aria-expanded', String(open));
      menuButton.textContent = open ? 'Close menu' : 'Menu';
    }
    menuButton.addEventListener('click', () => setMenuOpen(menu.hidden));
    h.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !menu.hidden) {
        setMenuOpen(false);
        menuButton.focus();
      }
    });
  }
  const freshness=document.createElement('script');freshness.src='/freshness.js';document.head.append(freshness);
  if(!document.querySelector('.pl-foot')){
    const f=document.createElement('footer');f.className='pl-foot';f.innerHTML='<div class="pl-foot-inner">'+logo+'<nav aria-label="Footer">'+navlinks([['Evidence register','/evidence-register.html'],routes[15],routes[16]])+'</nav></div>';document.body.append(f);
  }
  // Keep public evidence identifiers in the correction draft. Personal calculator inputs
  // and free-text library searches stay out of the referral URL.
  if (location.pathname !== '/corrections.html') {
    const keys = ['state', 'layer', 'disco', 'series', 'range', 'edition', 'item', 'lesson', 'model'];
    function setCorrectionContext(link) {
      if (!link || !(link.getAttribute('href') === '/corrections.html' || link.hasAttribute('data-page-correction'))) return;
      link.setAttribute('data-page-correction','');
      const from = new URL(location.href);
      const ref = new URL(from.pathname, location.origin);
      for (const key of keys) {
        const value = from.searchParams.get(key);
        if (value && /^[A-Za-z0-9_-]{1,80}$/.test(value)) ref.searchParams.set(key,value);
      }
      if (/^#[A-Za-z][\w-]{0,79}$/.test(from.hash) && document.getElementById(from.hash.slice(1))) ref.hash = from.hash;
      const page = ref.pathname + ref.search + ref.hash;
      link.href = '/corrections.html?' + new URLSearchParams({page:page.length <= 320 ? page : ref.pathname});
    }
    document.querySelectorAll('a[href="/corrections.html"]').forEach(setCorrectionContext);
    for (const action of ['focusin', 'pointerdown', 'click']) {
      document.addEventListener(action, event => setCorrectionContext(event.target.closest?.('a')));
    }
  }
})();
