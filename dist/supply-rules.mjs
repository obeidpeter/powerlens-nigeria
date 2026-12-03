// What a service band commits a supplier to, for the supply diary.
// Every statement restates a paragraph of the supplier's newest NERC tariff order. atlas/tariffs.py
// refuses to build if one of those paragraphs stops reading the way it is described here.
import directory from './data/complaint-routes.mjs';
import {bandHours} from './service-bands.mjs';
import {orderNames, regulatorOverlap, serviceTerms, tariffsReviewed} from './tariff-model.mjs';

const page = (terms, number) => terms.url + '#page=' + number;
// NERC's standing order on compensation when a feeder misses its band. Read from the page images of the signed order.
export const compensationOrder = 'https://nerc.gov.ng/wp-content/uploads/2023/05/Order%20on%20Migration%20of%20Customers%20and%20Compensation%20for%20Service%20Failure%20under%20Service-Based%20Tariff%20Framework.PDF';
const compensation = code => ({
  text:'NERC’s Order NERC/2023/003 says customers on a feeder in Bands A to D “shall be compensated” where the feeder “has failed to meet up to 90% of the committed service levels within one (1) month”. '
    + 'A prepaid customer is to receive a token for units of energy, set for each distributor in the Order’s schedules. A postpaid customer’s bill is to be issued at the tariff for the service actually received. '
    + 'The distributor must tell customers by SMS, and by email where it has one. The Order describes no claim for a customer to file, so ask ' + code + ' in writing whether your feeder qualified.',
  source:{label:'Order NERC/2023/003, section 6, page 3', url:compensationOrder + '#page=3'}
});
const bandList = Object.entries(bandHours).map(([band,hours]) => band + ' ' + hours).join(', ');

// The supplier whose order applies: the one chosen, or the state's only supplier.
function appliedSupplier(diary) {
  const place = directory.states[diary.state];
  if (!place) return '';
  return diary.supplier || (place.suppliers.length === 1 ? place.suppliers[0] : '');
}

function bandADuties(terms) {
  const code = terms.code;
  const points = [
    code + ' must publish on its website, by 10 am each day, the average daily hours of supply on every Band A feeder over the last seven days.',
    'If ' + code + ' misses the committed hours on a Band A feeder two days in a row, it must publish the reasons by 10 am the next day and tell affected customers when the hours will be restored.',
    'If it misses them seven days in a row, the order says the feeder is automatically downgraded to the level of supply recorded.'
  ];
  if (terms.ordered.includes('compensation')) {
    points.push('In this order NERC told ' + code + ' to compensate customers on named Band A feeders that averaged more than 18 but less than 20 hours a day from ' + terms.period + '.');
  }
  if (terms.ordered.includes('downgrade')) {
    points.push('NERC also told ' + code + ' to downgrade other named Band A feeders and compensate their customers.');
  }
  return points;
}

export function serviceRules(diary) {
  const band = Object.hasOwn(bandHours, diary.band) ? diary.band : '';
  const place = directory.states[diary.state];
  // `after` holds paragraphs that read better below the list of duties.
  const paragraphs = [], points = [], after = [], links = [];
  if (!band) return {paragraphs:[{text:'Choose the band on your bill to see what it commits your supplier to.'}], points, after, links, checked:''};
  const hours = bandHours[band];
  const definition = 'Band ' + band + ' is a commitment of at least ' + hours + ' hours of supply a day. NERC’s tariff orders define five bands by minimum hours a day: ' + bandList + '.';
  if (!place) {
    paragraphs.push({text:definition}, {text:'Choose your state and supplier to see whose rules apply.'});
    return {paragraphs, points, after, links, checked:tariffsReviewed};
  }
  const supplier = appliedSupplier(diary);
  const terms = orderNames(diary.state, supplier) ? serviceTerms(supplier) : null;
  if (!terms) {
    paragraphs.push({text:definition});
    if (!supplier) {
      paragraphs.push({text:'Choose the supplier on your bill. More than one company supplies ' + place.name + ', and each has its own tariff order.'});
    } else if (place.scope === 'federal') {
      paragraphs.push({text:'PowerLens holds no NERC tariff order for this supplier in ' + place.name + '. Ask the supplier for its service-level commitment for your band and feeder.'});
    } else {
      paragraphs.push({text:'NERC’s tariff orders do not cover this supplier’s customers in ' + place.name + '. ' + place.regulator
        + ' is the regulator there and can set its own bands and remedies. Ask the supplier or the regulator which hours were committed for your feeder.'});
    }
    links.push(['Regulator and complaint route for ' + place.name, '/regulators.html#' + diary.state]);
    return {paragraphs, points, after, links, checked:tariffsReviewed};
  }
  const code = terms.code;
  paragraphs.push({text:definition, source:{label:'Appendix 1, page ' + terms.bandsPage, url:page(terms, terms.bandsPage)}});
  paragraphs.push({
    text:'The order holds ' + code + ' accountable for the hours it committed to each band. It measures the service level as the average hours of supply a day over one month. '
      + 'Compare your average for the month with the ' + hours + '-hour minimum before you rely on a single day.',
    source:{label:'Paragraph 18, page ' + terms.measurePage, url:page(terms, terms.measurePage)}
  });
  if (band === 'A') {
    points.push(...bandADuties(terms));
  } else {
    paragraphs.push({text:'The order’s daily publishing, two-day explanation and seven-day downgrade duties are written for Band A feeders only. '
      + 'For Band ' + band + ' it states the committed hours and adds no step of its own.'});
  }
  after.push(band === 'E'
    ? {text:'NERC’s Order NERC/2023/003 sets compensation for feeders in Bands A to D that miss their committed hours. It sets none for Band E.',
      source:{label:'Order NERC/2023/003, section 6, page 3', url:compensationOrder + '#page=3'}}
    : compensation(code));
  if (terms.feedersPage) {
    after.push({
      text:'The order lists every ' + code + ' feeder it covers with its band and minimum hours. Find your feeder to confirm the band on your bill.',
      source:{label:'Feeder list, from page ' + terms.feedersPage, url:page(terms, terms.feedersPage)}
    });
  } else if (terms.note) {
    after.push({text:terms.note + ' Ask ' + code + ' for the band and minimum hours of your feeder.'});
  }
  const overlap = regulatorOverlap(diary.state, supplier);
  if (overlap) {
    after.push({text:overlap + (place.scope === 'state' ? ' A state regulator can set its own service rules.' : '')
      + ' Ask ' + code + ' which order sets the hours for your feeder.'});
  }
  links.push([terms.label + (band === 'A' && terms.directionsPage ? ', paragraphs 18 to 20' : ', paragraphs 18 and 19'), page(terms, terms.measurePage)]);
  links.push([code + ' prices by band', '/distributors/' + supplier + '.html#tariffs']);
  links.push(['Regulator and complaint route for ' + place.name, '/regulators.html#' + diary.state]);
  return {paragraphs, points, after, links, checked:tariffsReviewed};
}
