import {fuelShift} from './trader-fuel.mjs';
import {plannerLink} from './cost-per-sale-model.mjs';

const money = new Intl.NumberFormat('en-NG', {style:'currency',currency:'NGN',maximumFractionDigits:2});
export function mountPetrol(panel) {
  if (!panel?.querySelector) return {update() {}};
  panel.hidden = false;
  const field = name => panel.querySelector('[data-fuel="' + name + '"]');
  const form = panel.querySelector('form');
  let hours = [], target;
  const render = () => {
    const mode = field('mode').value;
    for (const name of ['spend','volume']) {
      const group = panel.querySelector('[data-mode="' + name + '"]');
      group.hidden = name !== mode;
      group.disabled = name !== mode;
    }
    const out = field('result'), share=field('share'), sale=field('sale');
    share.hidden = true;
    sale.hidden = true;
    try {
      const values = Object.fromEntries(['mode','spend','run','price','litres','kw'].map(name => [name,field(name).value]));
      const r = fuelShift(values,hours);
      const cover = r.full === null ? 'Enter continuous kW from the nameplate to check coverage.' :
        r.full + ' of ' + r.active + ' working hours fit the ' + r.capacity + ' kW running limit.';
      const note = r.working + ' = ' + money.format(r.hourly) + '/h. For ' + r.active + ' running hours: ' + money.format(r.dailyCost) + ' in petrol. ' + cover;
      out.textContent = note;
      share.href='https://wa.me/?text=' + encodeURIComponent('PowerLens · Owned petrol generator\n' + note + '\n' + location.origin + location.pathname);
      share.hidden=false;
      if(target) {
        sale.href=plannerLink('petrol',r,target);
        sale.hidden=false;
      }
    } catch(error) {out.textContent=error.message;}
  };
  form.addEventListener('input', render);
  form.addEventListener('change', render);
  form.addEventListener('submit', event=>{event.preventDefault();render();});
  field('print').addEventListener('click',()=>window.print());
  return {update(rows, shift) {hours=rows;target=shift;render();}, clear(){hours=[];target=null;render();}};
}
