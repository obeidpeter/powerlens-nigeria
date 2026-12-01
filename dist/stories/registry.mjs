export const scenes = [
  {id:'gudu', section:'Gudu Market, Abuja', title:'Will the chandelier come on?', excerpt:'A buyer is waiting. Press the switch and see what would let the trader finish the sale.', image:'/assets/gudu-off.webp', alt:'A lighting shop in Abuja with a brass chandelier above the counter.', load:()=>import('./street.mjs')},
  {id:'street', section:'Electricity and money', title:'Turn the street over', excerpt:'Lift the neighbourhood, trace the electricity and open the drawer beneath the bills.', image:'/assets/street-drawer.webp', alt:'A miniature street above a turbine, transformer and drawer of invoices.', load:()=>import('./street.mjs')},
  {id:'hours', section:'Market trading hours', title:'Six hours of power. Which six?', excerpt:'Give two markets the same hours of supply. Move them around the clock to see who can work.', load:()=>import('./trade.mjs')},
  {id:'fish', section:'Yenagoa, Bayelsa', title:'Keep the fish cold', excerpt:'Take a market cold room through the night. Try solar, insulation, stored power and ice-making.', load:()=>import('./trade.mjs')},
  {id:'meter', section:'Household affordability', title:'One meter, three front doors', excerpt:'Open a shared compound and see how a subsidised block of units reaches each household.', load:()=>import('./reform.mjs')},
  {id:'plan', section:'Reform blueprint', title:'What would you fix first?', excerpt:'Allocate a limited pilot budget, then check which repairs and payments can work together.', load:()=>import('./reform.mjs')},
  {id:'grant', section:'Bayelsa project evidence', title:'From a grant to a working light', excerpt:'Move from grant signing to measured service and inspect the evidence each stage requires.', load:()=>import('./outlook.mjs')},
  {id:'futures', section:'Nigeria in 2030, 2035 and 2040', title:'Walk into six electricity futures', excerpt:'Put two reform paths side by side and explore the national ranges and local assumptions.', load:()=>import('./outlook.mjs')}
];
export function sceneImage(scene) {
  return scene.image || '/assets/scenes/' + scene.id + '.webp';
}
export function initialState(story) {
  return Object.fromEntries(story.controls.map(control => [control.id, control.initial]));
}
