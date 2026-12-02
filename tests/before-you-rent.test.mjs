import assert from 'node:assert/strict';
import test from 'node:test';
import {blankProperty,comparison,questions,problems,visibleField,decodePair,encodePair,viewingNotes,questionText} from '../dist/before-you-rent-model.mjs';

const property = data=>Object.assign(blankProperty(),data);
const result = data=>Object.fromEntries(comparison(property(data)));

test('an empty viewing starts with useful questions and no numerical assumptions',()=>{
  const blank=blankProperty();
  assert.equal(result({})['Grid power in the period checked'],'Not recorded');
  assert.equal(result({})['Charge for this tenant'],'Not recorded');
  assert.match(questionText(blank,1),/^Property B/);
  assert.ok(questions(blank).length>=5);
});
test('verified zeros retain their units and an incomplete check remains incomplete',()=>{
  assert.equal(result({window:'2',hours:'0'})['Grid power in the period checked'],'0 of 2 hours');
  assert.equal(result({hours:'0'})['Grid power in the period checked'],'0 hours · period unknown');
  assert.equal(result({backup:'gen',period:'week',fee:'0'})['Charge for this tenant'],'₦0 · per week');
  assert.equal(result({backup:'gen',period:'run'})['Charge for this tenant'],'Per generator run · amount unknown');
});
test('negative, excess, malformed and unrepresentable numeric entries are caught before export',()=>{
  assert.ok(problems(property({fee:'-1'})).fee);
  assert.ok(problems(property({window:'0'})).window);
  assert.ok(problems(property({window:'0.25',hours:'.75'})).hours);
  assert.ok(problems(property({fee:'4e2'})).fee);
  assert.ok(problems(property({fee:'1.001'})).fee);
  assert.ok(problems(property({fee:'9007199254740992'})).fee);
  assert.deepEqual(problems(property({window:'.75',hours:'0.25',fee:'250.50'})),{});
});
test('battery fees use their recorded basis and evidence without projecting a monthly cost',()=>{
  const p=property({backup:'battery',fee:'500',period:'refill',feeSource:'tenant'});
  assert.equal(Object.fromEntries(comparison(p))['Charge for this tenant'],'₦500 · per fuel purchase');
  assert.ok(questions(p).some(s=>s.includes('dated payment record')));
  assert.equal(result({backup:'battery',period:'included'})['Charge for this tenant'],'Included in another payment');
});
test('separate and shared meters receive appropriate follow-up questions',()=>{
  assert.equal(visibleField('split',property({meter:'billed'})),false);
  assert.equal(visibleField('access',property({meter:'unmetered'})),false);
  assert.ok(questions(property({meter:'sharedPrepaid'})).some(s=>s.includes('my share')));
  assert.ok(!questions(property({meter:'billed'})).some(s=>s.includes('my share')));
  assert.ok(questions(property({hours:'4',window:'8',supplySource:'landlord'})).some(s=>s.includes('dated record')));
});
test('private saved version excludes inapplicable fields and round-trips both viewing records',()=>{
  const a=property({window:'1.5',hours:'0',supplySource:'viewing',backup:'none',fee:'400',meter:'billed',split:'equal'});
  const data=encodePair([a,property({backup:'gen',period:'month',fee:'999.50'})]);
  const [one,two]=decodePair(data);
  assert.equal(one.hours,'0');assert.equal(one.split,'');assert.equal(one.fee,'');assert.equal(two.fee,'999.50');
  assert.match(viewingNotes([one,two]),/Property B/);
  const corrupted=JSON.parse(data);corrupted.properties[1].meter='unexpected';
  assert.throws(()=>decodePair(JSON.stringify(corrupted)));
  assert.throws(()=>decodePair('{"version":2,"properties":[]}'));
});
