export const format=(n,unit)=>{
 if(n===null)return 'Unavailable';
 const digits=unit==='₦'||unit==='₦/year'?0:Math.abs(n)<0.1&&n!==0?3:2;
 const number=new Intl.NumberFormat('en-NG',{maximumFractionDigits:digits}).format(n);
 if(unit==='₦'||unit==='₦/year') return '₦'+number+(unit==='₦/year'?' / yr':'');
 if(unit==='₦ bn')return '₦'+number+'bn';
 return number+' '+unit;
};
export const scenarioFields = {
  tariff: ['use','price','block','low'],
  generation: ['gasMW','hydroMW','solarMW'],
  reform: ['fuel','gridSpend','meter','collection','sub'],
  household: ['use','grid','petrol','diesel'],
  solar: ['daily','sun','avoided','pvCost','batCost'],
  state: ['place','homes','daily','mw','price'],
};
export const assumptions = {
  tariff: 'Supply costs, extra charges and payment rates',
  generation: 'Plant availability, output and network losses',
  reform: 'Plant capacity, network costs and unpaid bills',
  household: 'Equipment prices, fuel use, maintenance and financing',
  solar: 'Battery use, equipment life and running costs',
  state: 'Business demand, network capacity and project financing',
};
export const fieldNames = id => ({
  'use': 'Electricity used in a month',
  'gasMW': 'Installed gas power capacity', 'hydroMW': 'Installed hydropower capacity', 'solarMW': 'Installed solar capacity',
  'place': 'State or FCT for this example', 'daily': id==='state'?'Daily use per household':'Electricity to replace each day',
});
export const guidance = {
  tariff: 'The customer bill is what this example household pays for one month. The public contribution is the amount needed to cover the gap to the modelled supply cost.',
  generation: 'Gross generation is what the plants produce. Delivered energy is what remains after network losses. A gigawatt-hour (GWh) is one million kilowatt-hours.',
  reform: 'The cash gap is the cost of supplying electricity that customer and public payments do not cover during this year. Arrears include unpaid amounts from earlier years.',
  household: 'Each amount is the estimated yearly cost of supplying the same household. Generator and solar totals include equipment costs spread over their useful lives. The solar installation is resized in proportion to the monthly use you enter. Open the comparison table to see how your figures differ from the starting example.',
  solar: 'Panel capacity and battery storage estimate the equipment needed. The installed cost combines both. Actual savings depend on the power replaced and how much solar output you use.',
  state: 'Energy delivered is what the proposed project can supply in a year. Unserved demand is the shortfall. Every location starts with the same example figures.',
};
