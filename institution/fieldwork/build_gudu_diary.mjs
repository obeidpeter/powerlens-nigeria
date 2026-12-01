import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {Workbook,SpreadsheetFile} from '@oai/artifact-tool';

const outputDir=path.resolve(process.argv[2] || 'dist/field');
const proofDir=process.argv[3];
const wb=Workbook.create();
const week=wb.worksheets.add('Weekly summary'), log=wb.worksheets.add('Daily log');
const forest='#173F34', dark='#263C35', mint='#E5F1E9', ivory='#F8F7F1', muted='#557163';
function set(sheet, cell, value) {sheet.getRange(cell).values=[[value]];}
function formula(sheet,cell,expression) {sheet.getRange(cell).formulas=[[expression]];}
function bar(sheet,range,label,fill=forest,size=13) {
  const row=sheet.getRange(range);row.merge();set(sheet,range.split(':')[0],label);
  row.format.fill=fill;row.format.font={name:'Calibri',size,bold:true,color:'#FFFFFF'};
  row.format.rowHeight=28;
}
function note(sheet,range,label,height=24) {
  const row=sheet.getRange(range);row.merge();set(sheet,range.split(':')[0],label);
  row.format.wrapText=true;row.format.rowHeight=height;row.format.font={name:'Calibri',size:11,color:dark};
}
function formatSheet(sheet,columns,rows) {
  sheet.showGridLines=false;
  columns.forEach((width,i)=>{const col=String.fromCharCode(65+i);sheet.getRange(col+'1:'+col+rows).format.columnWidth=width;});
  const area=sheet.getRange('A1:'+String.fromCharCode(64+columns.length)+rows);
  area.format.font={name:'Calibri',size:11,color:dark};area.format.verticalAlignment='center';
}
function headers(sheet,range,labels) {
  const area=sheet.getRange(range);area.values=[labels];area.format.fill=forest;
  area.format.font={name:'Calibri',bold:true,color:'#FFFFFF',size:11};
  area.format.wrapText=true;area.format.rowHeight=37;area.format.verticalAlignment='center';
}
formatSheet(week,[18,18,16,15,16,17,16,20,20],18);
formatSheet(log,[12,8,17,14,16,16,20,17,33,33,15,16],27);
bar(week,'A1:I1','PowerLens Nigeria   /   Gudu Market electricity diary',forest,17);
note(week,'A2:I2','Abuja • Three individual business cases • Seven consecutive calendar days',25);
set(week,'A4','Week starts');week.getRange('B4').format.fill=mint;week.getRange('B4').setNumberFormat('dd mmm yyyy');
note(week,'C4:I4','Enter the first calendar date in B4. Each case has one row for every date on the Daily log.',30);
week.getRange('B4').dataValidation={rule:{type:'whole',operator:'between',formula1:1,formula2:2958459}};
week.getRange('B4').format.font={name:'Calibri',size:12,bold:true,color:forest};
headers(week,'A6:I6',['Case code','Hours recorded (days / 7)','Trading hours','Outage hours','Backup hours','Unserved hours','Cash recorded (days / 7)','Receipted cash (₦)','Estimated cash (₦)']);
bar(week,'A12:I12','How to read the week',muted,12);
note(week,'A13:I13','Totals cover only rows marked Recorded. Read each subtotal with its coverage. Blank means no usable records for that measure.',34);
note(week,'A14:I14','Outage hours are grid outages within trading hours. Backup hours count only time when backup actually supported trading during an outage. Unserved hours = outage less backup.',36);
note(week,'A15:I15','Cash is recorded on the date paid and may buy fuel used on another day. Receipt and estimate subtotals are kept separate. If any part of the day’s payment is estimated, classify the whole day as Estimate.',36);
note(week,'A16:I16','Keep the consent sheet separately. Use Case A, B or C only. Exclude names, contact details, meter numbers, bank information and receipt identifiers.',32);
note(week,'A17:I17','These three cases describe their own weeks. Keep business closure, missed records and postponed work visible when interpreting them.',28);
bar(log,'A1:L1','PowerLens Nigeria   /   Seven-day observation log',forest,17);
note(log,'A2:L2','Enter observations in pale green cells. For a closed day, enter 0 trading, 0 outage and 0 backup hours; spending can still occur. Leave an unknown entry blank.',32);
note(log,'A3:L3','Cash basis: Receipt, Estimate or No payment. For confirmed zero spending, enter 0 and select No payment. Add interrupted and postponed work in plain words, using “None” when confirmed.',32);
headers(log,'A5:L5',['Case code','Day','Date','Trading hours','Grid outage hours','Backup hours','Backup cash paid (₦)','Cash basis','Interrupted work','Postponed or made-up work','Hour record','Cash record']);
const ids=['Case A','Case B','Case C'];
for(let k=0;k<3;k++) {
  const first=6+k*7,last=first+6,sumRow=7+k;
  const input=log.getRange('D'+first+':J'+last);
  input.format.fill=k%2?'#EFF5EE':mint;input.format.font={name:'Calibri',size:11,color:'#155046'};input.format.wrapText=true;
  log.getRange('A'+first+':C'+last).format.fill=k%2?'#F6F4EC':ivory;
  log.getRange('K'+first+':L'+last).format.fill=ivory;
  log.getRange('A'+first+':L'+last).format.rowHeight=28;
  for(let n=0;n<7;n++){
    const row=first+n;log.getRange('A'+row+':B'+row).values=[[ids[k],n+1]];
    formula(log,'C'+row,`=IF(AND(ISNUMBER('Weekly summary'!$B$4),'Weekly summary'!$B$4>=1,'Weekly summary'!$B$4<=2958459),'Weekly summary'!$B$4+B${row}-1,"")`);
    formula(log,'K'+row,`=IF(COUNTA(D${row}:F${row})=0,"",IF(AND(ISNUMBER(C${row}),COUNT(D${row}:F${row})=3,D${row}>=0,D${row}<=24,E${row}>=0,E${row}<=D${row},F${row}>=0,F${row}<=E${row}),"Recorded","Check"))`);
    formula(log,'L'+row,`=IF(COUNTA(G${row}:H${row})=0,"",IF(AND(ISNUMBER(C${row}),ISNUMBER(G${row}),OR(AND(G${row}=0,H${row}="No payment"),AND(G${row}>0,OR(H${row}="Receipt",H${row}="Estimate")))),"Recorded","Check"))`);
  }
  set(week,'A'+sumRow,ids[k]);
  const hr=`'Daily log'!K${first}:K${last}`,cash=`'Daily log'!L${first}:L${last}`;
  formula(week,'B'+sumRow,`=COUNTIF(${hr},"Recorded")`);
  for(const [dest,src] of [['C','D'],['D','E'],['E','F']])formula(week,dest+sumRow,`=IF(B${sumRow}=0,"",SUMIF(${hr},"Recorded",'Daily log'!${src}${first}:${src}${last}))`);
  formula(week,'F'+sumRow,`=IF(B${sumRow}=0,"",D${sumRow}-E${sumRow})`);
  formula(week,'G'+sumRow,`=COUNTIF(${cash},"Recorded")`);
  for(const [dest,basis] of [['H','Receipt'],['I','Estimate']]) {
    formula(week,dest+sumRow,`=IF(G${sumRow}=0,"",SUMIFS('Daily log'!G${first}:G${last},${cash},"Recorded",'Daily log'!H${first}:H${last},"${basis}"))`);
  }
}
log.getRange('C6:C26').setNumberFormat('dd mmm yyyy');
log.getRange('D6:F26').setNumberFormat('0.##');
log.getRange('G6:G26').setNumberFormat('#,##0.00');
log.getRange('H6:H26').dataValidation={rule:{type:'list',values:['Receipt','Estimate','No payment']}};
log.getRange('D6:F26').dataValidation={rule:{type:'decimal',operator:'between',formula1:0,formula2:24}};
log.getRange('K6:L26').conditionalFormats.addCustom('=K6="Check"',{fill:'#FAE7DC',font:{color:'#913B20'}});
week.getRange('A7:I9').format.rowHeight=33;
week.getRange('A7:I9').format.fill=ivory;
week.getRange('C7:F9').setNumberFormat('0.##');
week.getRange('H7:I9').setNumberFormat('#,##0.00');
log.freezePanes.freezeRows(5);
const totals=()=>week.getRange('B7:I7').values[0];
const blank=v=>v===''||v==null;
wb.recalculate();
assert.equal(totals()[0],0); assert(blank(totals()[1])); assert.equal(totals()[5],0); assert(blank(totals()[6]));
set(week,'B4',46357);
log.getRange('D6:H6').values=[[8,3,2,4700,'Receipt']];
log.getRange('D7:H7').values=[[0,0,0,0,'No payment']];
log.getRange('D8:H8').values=[[6,9,1,550,'Estimate']];
wb.recalculate();
assert.deepEqual(totals(),[2,8,3,2,1,3,4700,550]);
assert.equal(log.getRange('K8').values[0][0],'Check');
assert.equal(log.getRange('C12').values[0][0],46363);
set(log,'G9',100);set(log,'H9','No payment');wb.recalculate();assert.equal(log.getRange('L9').values[0][0],'Check');
log.getRange('D6:H9').clear({applyTo:'contents'});week.getRange('B4').clear({applyTo:'contents'});
wb.recalculate();assert.equal(totals()[0],0);assert(blank(totals()[1]));assert(blank(log.getRange('C6').values[0][0]));
const errors=await wb.inspect({kind:'match',searchTerm:'#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A|#NUM!|#NULL!',options:{useRegex:true,maxResults:6}});
console.log(errors.ndjson);
if(proofDir) {
  await fs.mkdir(proofDir,{recursive:true});
  for(const [sheetName,range,file] of [['Weekly summary','A1:I17','week'],['Daily log','A1:L13','log']]){
    const blob=await wb.render({sheetName,range,scale:.85,format:'png'});
    await fs.writeFile(path.join(proofDir,file+'.png'),new Uint8Array(await blob.arrayBuffer()));
  }
}
await fs.mkdir(outputDir,{recursive:true});
const workbookPath=path.join(outputDir,'gudu-diary.xlsx');
await (await SpreadsheetFile.exportXlsx(wb)).save(workbookPath);
const diagnostic=workbookPath+'.inspect.ndjson';
if (proofDir) {
  try { await fs.rename(diagnostic,path.join(proofDir,'export-inspect.ndjson')); }
  catch (error) { if (error.code!=='ENOENT') throw error; }
} else {
  await fs.rm(diagnostic,{force:true});
}
console.log('Verified blank, confirmed zero, separate hour/cash coverage, invalid hours and cash, date chaining and receipts versus estimates.');
