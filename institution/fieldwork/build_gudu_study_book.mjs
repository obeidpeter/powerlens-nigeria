// Build the private Gudu five-trader workbook. From the project root, run
// The optional authoring environment uses @oai/artifact-tool and Python 3.
// node institution/fieldwork/build_gudu_study_book.mjs [output directory] [proof directory]
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import { Workbook, SpreadsheetFile } from '@oai/artifact-tool';

const outputDir = path.resolve(process.argv[2] || 'dist/field');
const proofDir = process.argv[3];
const book = Workbook.create();
const permits = book.worksheets.add('Permissions');
const days = book.worksheets.add('Daily records');
const colours = {
  navy: '#152C38', teal: '#075965', muted: '#405662', pale: '#EBF3F4',
  mint: '#DFF2E9', mintAlt: '#EAF6EE', output: '#F4F7F7', white: '#FFFFFF'
};
const cases = ['A', 'B', 'C', 'D', 'E'];
const evidence = ['Receipt', 'Written log', 'Estimate'];

function set(sheet, address, value) {
  sheet.getRange(address).values = [[value]];
}
function value(sheet, address) {
  return sheet.getRange(address).values[0][0];
}
function formula(sheet, address, expression) {
  sheet.getRange(address).formulas = [[expression]];
}
function note(sheet, rangeName, message, height, options = {}) {
  const row = sheet.getRange(rangeName);
  row.merge();
  set(sheet, rangeName.split(':')[0], message);
  row.format.wrapText = true;
  row.format.rowHeight = height;
  row.format.font = {name:'Calibri', size:options.size || 11, bold:options.bold || false, color:options.color || colours.navy};
  if (options.fill) row.format.fill = options.fill;
}
function canvas(sheet, columns, lastRow) {
  sheet.showGridLines = false;
  const region = sheet.getRange('A1:' + columns.at(-1)[0] + lastRow);
  region.format.font = {name:'Calibri', size:11, color:colours.navy};
  region.format.verticalAlignment = 'center';
  for (const [letter, width] of columns) {
    sheet.getRange(letter + '1:' + letter + lastRow).format.columnWidth = width;
  }
  sheet.getRange('A1:A'+lastRow).format.columnWidth = 2.71484375;
}
function headers(sheet, rangeName, labels) {
  const row = sheet.getRange(rangeName);
  row.values = [labels];
  row.format.fill = colours.teal;
  row.format.font = {name:'Calibri', size:11, color:colours.white, bold:true};
  row.format.wrapText = true;
  row.format.rowHeight = 39;
  row.format.horizontalAlignment = 'center';
}
function validate(range, rule, message) {
  range.dataValidation = {rule, ignoreBlanks:true, inCellDropDown:true, errorAlert:{show:true, style:'stop', title:'Check the entry', message}};
}
function band(sheet, area, text) {
  const row = sheet.getRange(area);
  set(sheet,'B2',text);
  row.format.font = {name:'Calibri', size:17, bold:true, color:colours.teal};
  row.format.borders = {bottom:{style:'thin',color:'#98B0B0'}};
  row.format.rowHeight = 32;
  set(sheet,'B3',sheet.name);
  sheet.getRange('B3').format.font = {name:'Calibri',size:11,color:colours.muted};
}

canvas(permits, [['A',2],['B',17],['C',18],['D',19],['E',20],['F',49],['G',22]], 23);
band(permits, 'B2:G2', 'Gudu Market five-trader permissions');
set(permits, 'B5', 'Week beginning');
permits.getRange('B5').format.font = {name:'Calibri', bold:true, color:colours.teal};
permits.getRange('C5').format.fill = colours.mint;
permits.getRange('C5').setNumberFormat('dd mmm yyyy');
validate(permits.getRange('C5'), {type:'whole', operator:'between', formula1:1, formula2:2958459}, 'Enter the first Abuja calendar date for the seven-day week.');
note(permits, 'D5:G5', 'Enter the first local calendar date. All five cases use the same seven consecutive dates.', 30);
note(permits, 'B7:G7', 'Private field records for PowerLens Nigeria. Record each participant’s enrolment decision before gathering observations. Keep names and contact details separately and use only the fixed case codes here.', 34);
note(permits, 'B8:G8', 'After the week, review the entries with the participant. Ask separately about anonymous totals and exact anonymous words. Leave undecided permissions blank.', 32, {color:colours.muted});
headers(permits, 'B9:G9', ['Case code','Enrolled in private diary?','Anonymous figures approved?','Exact words approved?','Exact approved wording (up to 320 characters)','Permission check']);
validate(permits.getRange('C10:E14'), {type:'list',values:['Yes','No']}, 'Choose Yes or No, or leave an undecided permission blank.');
validate(permits.getRange('F10:F14'), {type:'textLength',operator:'lessThanOrEqual',formula1:320}, 'Use the exact approved words, up to 320 characters.');
permits.getRange('F10:F14').format.wrapText = true;
for (const [index, code] of cases.entries()) {
  const r = 10 + index;
  set(permits, 'B'+r, 'Case '+code);
  permits.getRange(`B${r}:G${r}`).format.rowHeight = 78;
  permits.getRange(`B${r}:G${r}`).format.borders = {bottom:{style:'thin',color:'#C4D4D1'}};
  permits.getRange(`C${r}:F${r}`).format.fill = index % 2 ? colours.mintAlt : colours.mint;
  permits.getRange('B'+r).format.fill = colours.pale;
  permits.getRange('G'+r).format.fill = colours.output;
  const choices = `COUNTIF(C${r}:E${r},"Yes")+COUNTIF(C${r}:E${r},"No")<>COUNTA(C${r}:E${r})`;
  const wording = `OR(NOT(ISTEXT(F${r})),LEN(TRIM(F${r}))=0,LEN(F${r})>320,ISNUMBER(SEARCH(CHAR(10),F${r})),ISNUMBER(SEARCH(CHAR(13),F${r})))`;
  formula(permits, 'G'+r,
    `=IF(COUNTA(C${r}:F${r})=0,"",IF(${choices},"Check choices",IF(C${r}<>"Yes",IF(COUNTA(D${r}:F${r})>0,"Check enrolment","Declined"),IF(AND(E${r}<>"Yes",F${r}<>""),"Remove wording",IF(AND(E${r}="Yes",${wording}),"Check wording",IF(OR(D${r}="",E${r}=""),"Await review","Reviewed"))))))`
  );
}
note(permits, 'B16:G16', 'Private handling and owner review', 28, {bold:true, color:colours.white, fill:colours.teal, size:13});
note(permits, 'B17:G17', 'Participation is voluntary. A trader can skip a question or withdraw before publication. On withdrawal, clear their daily entries, permissions and words and replace or delete earlier copies in your custody.', 38);
note(permits, 'B18:G18', 'A quotation requires the participant’s exact approved single-line wording. Remove identifying details, including names, numbers and locations within the market. If figures or wording change, clear the corresponding approval and ask again.', 38);
note(permits, 'B19:G19', 'After seven days and five enrolments, transcribe the coded records privately into the online five-trader workbook. It prepares the anonymous packet for the owner when the week has closed and at least one observed row has approval for totals.', 38);
note(permits, 'B20:G20', 'This spreadsheet contains private case records. Share only the online workbook’s approved aggregate and permitted exact words with the owner for review. The three-business event diary uses a separate form.', 36, {color:colours.muted});

canvas(days, [['A',2],['B',12],['C',8],['D',18],['E',18],['F',17],['G',17],['H',20],['I',20],['J',22]], 44);
band(days, 'B2:J2', 'Gudu Market daily observations');
note(days, 'B5:J5', 'Enter known figures in green cells after the trader enrols. Leave an unknown figure blank. Enter zero only when confirmed. On a confirmed closure, record zero operating hours. Record grid supply only where someone observed it.', 35);
note(days, 'B6:J6', 'Window, grid and operating hours allow up to two decimal places. Grid and operating hours each fit the window and may overlap. Record generator fuel or service fees in naira on the day paid, even if the fuel will last longer.', 35);
note(days, 'B7:J7', 'For every payment, including a confirmed zero, select Receipt, Written log (the trader’s record) or Estimate. Any partly estimated amount is an Estimate. Leave both amount and basis blank if the payment is unknown.', 35);
note(days, 'B8:J8', 'A partial row has at least one known figure. The row check flags entries to revisit before transcribing. Complete and partial rows still need the participant’s separate permission for anonymous totals.', 33, {color:colours.muted});
headers(days, 'B9:J9', ['Case code','Day','Abuja date','Observation window (h)','Grid available (h)','Business operating (h)','Generator paid (₦)','Payment evidence','Row check']);
days.getRange('D10:D44').setNumberFormat('dd mmm yyyy');
days.getRange('E10:G44').setNumberFormat('0.00');
days.getRange('H10:H44').setNumberFormat('#,##0.00');
validate(days.getRange('E10:G44'), {type:'decimal',operator:'between',formula1:0,formula2:24}, 'Enter hours between 0 and 24, using up to two decimal places.');
validate(days.getRange('H10:H44'), {type:'decimal',operator:'between',formula1:0,formula2:100000000}, 'Enter a non-negative naira amount up to 100,000,000, with up to two decimal places.');
validate(days.getRange('I10:I44'), {type:'list',values:evidence}, 'Choose Receipt, Written log or Estimate for a recorded amount.');
const start = 'Permissions!$C$5';
const validDate = `IFERROR(AND(ISNUMBER(${start}),${start}>=1,${start}<=2958459,MOD(${start},1)=0),FALSE)`;
for (const [index, code] of cases.entries()) {
  const first = 10 + index * 7, last = first + 6;
  const consent = `Permissions!$C$${10+index}`;
  days.getRange(`B${first}:J${last}`).format.rowHeight = 25;
  days.getRange(`B${first}:D${last}`).format.fill = colours.pale;
  days.getRange(`E${first}:I${last}`).format.fill = index % 2 ? colours.mintAlt : colours.mint;
  days.getRange(`J${first}:J${last}`).format.fill = colours.output;
  for (let r = first; r <= last; r++) {
    days.getRange(`B${r}:J${r}`).format.borders = {bottom:{style:'thin',color:r===last?'#90ABA7':'#D3E3DF'}};
    days.getRange(`B${r}:C${r}`).values = [['Case '+code, r-first+1]];
    formula(days, 'D'+r, `=IF(${validDate},${start}+C${r}-1,"")`);
    const numeric = `COUNT(E${r}:H${r})<>COUNTA(E${r}:H${r})`;
    const precision = ['E','F','G','H'].map(c => `IF(ISNUMBER(${c}${r}),ROUND(${c}${r},2)<>${c}${r},FALSE)`).join(',');
    const bounds = `OR(MIN(E${r}:H${r})<0,MAX(E${r}:G${r})>24,H${r}>100000000,AND(ISNUMBER(E${r}),OR(F${r}>E${r},G${r}>E${r})),${precision})`;
    const basis = `OR(AND(COUNT(H${r})=0,I${r}<>""),AND(COUNT(H${r})=1,NOT(OR(I${r}="Receipt",I${r}="Written log",I${r}="Estimate"))))`;
    formula(days, 'J'+r,
      `=IF(COUNTA(E${r}:I${r})=0,"",IF(OR(NOT(ISNUMBER(D${r})),${consent}<>"Yes"),"Check date / consent",IF(${numeric},"Check numbers",IF(${bounds},"Check figures",IF(${basis},"Check evidence",IF(COUNT(E${r}:H${r})=4,"Complete","Partial"))))))`
    );
  }
}
days.freezePanes.freezeRows(9);

function clear(sheet, range) {
  sheet.getRange(range).clear({applyTo:'contents'});
}
const blank = v => v == null || v === '';
function status(sheet, address, wanted) {
  book.recalculate();
  assert.equal(value(sheet, address), wanted, address+' should be '+wanted);
}
book.recalculate();
assert(blank(value(days,'D44')) && blank(value(days,'J44')) && blank(value(permits,'G14')));
set(permits,'C5',46357);
for (const [i, code] of cases.entries()) {
  for (let day = 1; day <= 7; day++) {
    const r = 9 + 7*i + day;
    assert.equal(value(days,'B'+r),'Case '+code);
    assert.equal(value(days,'C'+r),day);
    assert.equal(value(days,'D'+r),46357+day-1);
  }
}
days.getRange('E44:I44').values = [[8,5,8,0,'Written log']];
status(days,'J44','Check date / consent');
set(permits,'C14','Yes'); status(days,'J44','Complete');
set(days,'I44',''); status(days,'J44','Check evidence');
set(days,'I44','Receipt'); set(days,'F44',9); status(days,'J44','Check figures');
set(days,'F44',1.234); status(days,'J44','Check figures');
clear(days,'E44:I44'); set(days,'G44',0); status(days,'J44','Partial');
clear(days,'E44:I44'); set(days,'I44','Estimate'); status(days,'J44','Check evidence');
set(permits,'F14','Test wording'); status(permits,'G14','Remove wording');
set(permits,'E14','Yes'); status(permits,'G14','Await review');
set(permits,'D14','No'); status(permits,'G14','Reviewed');
clear(permits,'F14'); status(permits,'G14','Check wording');
// Return every test input to blank before exporting or rendering.
clear(days,'E44:I44'); clear(permits,'C14:F14'); clear(permits,'C5');
book.recalculate();
for (let r=10;r<=44;r++) assert(blank(value(days,'D'+r)) && blank(value(days,'J'+r)));
for (let r=10;r<=14;r++) assert(blank(value(permits,'G'+r)));
if (proofDir) {
  await fs.mkdir(proofDir,{recursive:true});
  for (const [sheetName,range,name] of [['Permissions','A1:G20','permissions'],['Daily records','A1:J16','daily'],['Daily records','B38:J44','case-e-days']]) {
    const rendered = await book.render({sheetName,range,scale:.8,format:'png'});
    await fs.writeFile(path.join(proofDir,name+'.png'),new Uint8Array(await rendered.arrayBuffer()));
  }
}
await fs.mkdir(outputDir,{recursive:true});
const filename = path.join(outputDir,'gudu-five-trader.xlsx');
await (await SpreadsheetFile.exportXlsx(book)).save(filename);
// The spreadsheet exporter omits saved print and calculation settings.
execFileSync('python3', [fileURLToPath(new URL('./finish_gudu_study_book.py', import.meta.url)), filename]);
await fs.rm(filename+'.inspect.ndjson',{force:true});
console.log('Verified all 35 case-days, zero and missing observations, evidence, consent, and private blank export.');
