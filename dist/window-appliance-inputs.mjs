import {maxCustomItems,tailoringExample} from './service-window-model.mjs';
import {clock} from './market-model.mjs';

export function mountAppliances(panel,addButton,exampleButton,from,until,presets,changed) {
  const rows=[];
  const input=(type,min,max,step) => {
    const e=document.createElement('input');e.type=type;e.required=true;
    if(min!==undefined) {e.min=min;e.max=max;e.step=step;}
    return e;
  };
  function add(row={},focus=false) {
    if(rows.length>=maxCustomItems) return;
    const fieldset=document.createElement('fieldset'),legend=document.createElement('legend');
    legend.textContent='Custom appliance';fieldset.append(legend);
    const label=input('text'); label.maxLength=50;label.value=row.label || '';
    const watts=input('number',0.001,1000000,'any');watts.value=row.watts ?? '';
    const quantity=input('number',1,1000,1);quantity.value=row.quantity ?? 1;
    const start=document.createElement('select');
    for(let i=0;i<24;i++) start.add(new Option(clock(i),String(i)));
    start.value=String(row.from ?? Number(from.value));
    const duration=input('number',1,24,1);duration.value=row.hours ?? ((Number(until.value)-Number(from.value)+24)%24 || 24);
    for(const [caption,control] of [['Appliance name',label],['Watts per appliance',watts],['Quantity',quantity],['Starts at',start],['Running hours',duration]]) {
      const wrap=document.createElement('label');wrap.append(caption,control);fieldset.append(wrap);
    }
    const remove=document.createElement('button');remove.type='button';remove.textContent='Remove appliance';fieldset.append(remove);
    const controls={fieldset,label,watts,quantity,start,duration};rows.push(controls);
    remove.addEventListener('click',()=>{
      rows.splice(rows.indexOf(controls),1);fieldset.remove();
      addButton.disabled=false;addButton.focus();changed();
    });
    panel.append(fieldset);addButton.disabled=rows.length>=maxCustomItems;
    if(focus) label.focus();
  }
  addButton.addEventListener('click',()=>{add({},true);changed();});
  function setTarget(target,notify=true) {
    from.value=String(target.from);until.value=String(target.until);
    for(const input of presets) input.checked=target.equipment.includes(input.value);
    rows.splice(0,rows.length);panel.replaceChildren();
    addButton.disabled=false;
    for(const row of target.custom || []) add(row);
    if(notify) changed();
  }
  exampleButton.addEventListener('click',()=>setTarget(tailoringExample));
  return {setTarget,
    get count() { return rows.length; },
    values(){return rows.map(r=>({label:r.label.value.trim(),watts:r.watts.valueAsNumber,quantity:r.quantity.valueAsNumber,
      from:Number(r.start.value),hours:r.duration.valueAsNumber}));}
  };
}
