// Fills a calculator's grid-tariff field from a distribution company's approved band price.
// The field stays editable: the picker only writes a starting value and says where it came from.
import {bandsFor, coverageNote, referenceOrder, supplierChoices} from './trader-fuel.mjs';

const price = new Intl.NumberFormat('en-NG', {minimumFractionDigits:2, maximumFractionDigits:2});

export function bandChoices(supplier) {
  return Object.entries(bandsFor(supplier)).map(([band, {tariff, duration}]) =>
    ({band, tariff, label:'Band ' + band + ' · ₦' + price.format(tariff) + '/kWh · at least ' + duration + ' h/day'}));
}

// `input` is the tariff field. Returns the control to place beside it and a way to clear the choice.
export function mountTariffPicker(input, prefix = 'tariff-pick') {
  const doc = input.ownerDocument;
  const node = (tag, props = {}, text = '') => Object.assign(doc.createElement(tag), props, text ? {textContent:text} : {});
  const option = (value, label) => node('option', {value}, label);
  const box = node('div', {className:'tariff-pick', role:'group'});
  box.setAttribute('aria-labelledby', prefix + '-title');
  const company = node('select', {id:prefix + '-company'}), band = node('select', {id:prefix + '-band', disabled:true});
  const note = node('p', {className:'tariff-pick-note', hidden:true});
  company.append(option('', 'Choose a company'), ...supplierChoices().map(({key, label}) => option(key, label)));
  band.append(option('', 'Choose a band'));
  box.append(node('p', {id:prefix + '-title', className:'tariff-pick-title'}, 'Start from an approved price'),
    node('label', {htmlFor:company.id}, 'Distribution company'), company,
    node('label', {htmlFor:band.id}, 'Service band'), band, note);
  let writing = false;
  const describe = () => {
    note.hidden = !company.value;
    if (!company.value) return;
    const order = referenceOrder(company.value);
    note.replaceChildren(coverageNote(company.value) + ' ',
      node('a', {href:order.source}, order.label), ' · ', node('a', {href:order.page}, 'All ' + order.code + ' prices and where they apply'));
  };
  company.addEventListener('change', () => {
    band.replaceChildren(option('', 'Choose a band'), ...bandChoices(company.value).map(row => option(row.band, row.label)));
    band.disabled = !company.value;
    describe();
  });
  band.addEventListener('change', () => {
    const match = bandsFor(company.value)[band.value];
    if (!match) return;
    writing = true;
    input.value = String(match.tariff);
    input.dispatchEvent(new Event('input', {bubbles:true}));
    writing = false;
  });
  // A price typed by hand is no longer the band's price.
  input.addEventListener('input', () => {if (!writing) band.value = '';});
  return {element:box, clear() {band.value = '';}};
}
