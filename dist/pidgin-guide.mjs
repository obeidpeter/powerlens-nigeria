/* Plain-language Nigerian Pidgin guides for core consumer tools.
   Official NERC citations and formal complaint exports stay in exact English. */

export const storageKey = 'powerlens-pidgin-guide-open';

export const pidginGuides = Object.freeze({
  '/receipt-check.html': {
    title: 'Nigerian Pidgin guide: How many units your money buy?',
    intro: 'Dis tool dey help you check how your DisCo share di money wey you pay for prepaid light, without asking for your meter number or token.',
    steps: [
      'Pick your state and di electricity company (DisCo) wey dey your receipt.',
      'Type di exact money wey you pay for light (no add POS or bank transfer charge) and di exact kWh units wey dem give you.',
      'Put di date wey you buy am. If NERC order cover your state and company, di checker go bring out di approved Band A–E price. If your state get hin own regulator or di price no dey, enter di rate wey dey your receipt.',
      'Put VAT, debt/recovery, or any other deduction wey show for di paper. If something missing, leave am blank — no guess zero.'
    ],
    rights: 'If di units wey dem give you small pass wetin your money suppose buy, tap “Start a complaint record” make you carry di exact question go meet your DisCo customer care. Official NERC order numbers go remain in English inside your complaint text.'
  },
  '/estimated-bill.html': {
    title: 'Nigerian Pidgin guide: Dem charge you pass NERC monthly cap?',
    intro: 'If you no get prepaid meter, your DisCo no fit just write any kWh wey dem like for your bill. NERC dey publish maximum cap (limit) for each feeder every month.',
    steps: [
      'Pick your state and your electricity company (DisCo).',
      'Type di feeder name wey dey your bill (NERC rules say your bill must show your feeder name) or pick your business unit.',
      'Enter only di kWh wey dem charge for dat month alone — no add old arrears or debt.',
      'Tap “Check the bill” to see whether your bill pass di NERC cap for your feeder.'
    ],
    rights: 'Under NERC Customer Protection Regulations 2023 (Sections 35, 36, 42 and 43), if DisCo bill you pass di approved cap, dem must review di bill and refund di extra charge for di next billing cycle. While dem dey review am, you only need to pay your 12-month average bill.'
  },
  '/supply-diary.html': {
    title: 'Nigerian Pidgin guide: You dey get di hours wey your Band promise?',
    intro: 'Each electricity band get minimum hours of light per day: Band A (20 hrs), Band B (16 hrs), Band C (12 hrs), Band D (8 hrs), Band E (4 hrs).',
    steps: [
      'Any time light come, tap “Light is on now”. Any time dem take am, tap “Light is off now”. Everything stay privately for your phone.',
      'Pick your Band, your state, and your DisCo make di diary show you di exact rules wey cover your feeder.',
      'If you forget to tap, open “Add or correct an earlier time” or enter di total hours for di whole day from memory.',
      'Check your 7-day and full-day average against your Band minimum, then download backup or carry am enter complaint.'
    ],
    rights: 'For Band A feeders under NERC orders: your DisCo must publish 7-day average hours by 10 am every day, explain within 2 days if light drop, and downgrade di feeder after 7 straight days below target. Under Order NERC/2023/003, Bands A–D feeders wey miss 90% of committed monthly hours qualify for compensation.'
  },
  '/complaint-record.html': {
    title: 'Nigerian Pidgin guide: How to arrange your electricity complaint',
    intro: 'If you get wahala with prepaid units, estimated bill, meter, or Band hours, written record with date and reference number dey work pass ordinary verbal talk.',
    steps: [
      'Pick your state and di DisCo wey dey your bill. No put your meter number, token, or personal phone number inside here.',
      'Write wetin you want make dem explain or fix, plus di amount in dispute if you know am.',
      'First report to your DisCo customer care and collect written complaint reference number. Log di date and wetin dem talk inside “Contact and reply log”.',
      'Use “Copy for WhatsApp” or “Print record” to send clean summary, and save separate cases on this phone if you get more than one issue.'
    ],
    rights: 'Under NERC Customer Protection Regulations 2023 (Section 43), DisCo get 15 working days to resolve complaint (and maximum 30 days even with written extension, or one billing cycle for bill reconciliation). Once 30 days pass without solution, carry your reference and dated record go your NERC Forum Office or state electricity regulator.'
  }
});

export function guideForPath(pathname) {
  return Object.hasOwn(pidginGuides, pathname) ? pidginGuides[pathname] : null;
}

function mountGuide() {
  if (typeof document === 'undefined' || typeof location === 'undefined') return;
  const guide = guideForPath(location.pathname);
  if (!guide) return;
  const main = document.querySelector('main');
  const header = main?.querySelector('header, .receipt-head');
  if (!main || !header || document.getElementById('pidgin-guide-bar')) return;

  let open = false;
  try { open = localStorage.getItem(storageKey) === '1'; } catch {}

  const bar = document.createElement('section');
  bar.id = 'pidgin-guide-bar';
  bar.className = 'pidgin-guide-bar';
  bar.setAttribute('aria-label', 'Nigerian Pidgin plain-language guide');

  const controls = document.createElement('div');
  controls.className = 'pidgin-guide-controls';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.id = 'pidgin-guide-toggle';
  toggle.className = 'pidgin-guide-toggle';
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-controls', 'pidgin-guide-panel');

  const badge = document.createElement('span');
  badge.className = 'pidgin-guide-badge';
  badge.textContent = 'Plain-language guide · Nigerian Pidgin (formal NERC citations remain in English)';
  controls.append(toggle, badge);

  const panel = document.createElement('div');
  panel.id = 'pidgin-guide-panel';
  panel.className = 'pidgin-guide-panel';
  panel.hidden = !open;

  const h2 = document.createElement('h2');
  h2.textContent = guide.title;
  const intro = document.createElement('p');
  intro.textContent = guide.intro;
  const list = document.createElement('ol');
  for (const step of guide.steps) {
    const li = document.createElement('li');
    li.textContent = step;
    list.append(li);
  }
  const rights = document.createElement('p');
  rights.className = 'pidgin-guide-rights';
  const strong = document.createElement('strong');
  strong.textContent = 'Your rights: ';
  rights.append(strong, guide.rights);
  panel.append(h2, intro, list, rights);

  const sync = () => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Hide Nigerian Pidgin guide' : 'Read guide in Nigerian Pidgin';
    panel.hidden = !open;
  };
  toggle.addEventListener('click', () => {
    open = !open;
    try { localStorage.setItem(storageKey, open ? '1' : '0'); } catch {}
    sync();
  });
  sync();

  bar.append(controls, panel);
  header.insertAdjacentElement('afterend', bar);
}

mountGuide();
