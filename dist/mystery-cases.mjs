// Each account, time and record is fictional and belongs to its case only.
export const conclusions = [
  ['circuit', 'The shared local circuit lost supply.'],
  ['balance', 'The household ran out of prepaid units.'],
  ['unknown', 'The available clues cannot establish the cause.']
];

export const cases = [
  {
    id: 'one-bright-shop', name: 'One bright shop', time: '19:10', hour: 19, shopLit: true,
    opening: 'The tailor is sewing under a light. The house next door is dark. Both addresses are on the same local circuit in this story.',
    clues: [
      {id:'tailor', title:'Ask the tailor', source:'Tailor’s account', detail:'“The grid went off before seven. This lamp and sewing machine are on my charged battery.” That explains the light inside the shop.', visual:'battery'},
      {id:'house', title:'Read the household diary', source:'Dated diary entry', detail:'The resident recorded 18 units on the meter earlier that evening. Credit is evidence of a balance at that time. It cannot tell us whether the circuit is supplying power now.', visual:'diary'},
      {id:'service', title:'Read the service update', source:'Matched service record', detail:'The distributor’s record identifies this circuit, including the house, and confirms an interruption from 18:50 to 20:05. The observation at 19:10 falls inside that interval.', visual:'record'}
    ],
    decisive:'service', answer:'circuit',
    reason:'The dated service record covers this house and time. The tailor’s own battery explains how a shop on the same circuit could stay lit.',
    supported:'The dated service record covers this house and time. It supports a local supply interruption.'
  },
  {
    id:'one-dark-house', name:'One dark house', time:'20:25', hour:20, shopLit:true,
    opening:'The house has gone dark. The tailor is still working next door. A customer says there must have been another street outage.',
    clues:[
      {id:'tailor', title:'Check the shop diary', source:'Shopkeeper’s dated account', detail:'The tailor recorded grid supply at 20:25 and says the workshop used no backup that night. This is evidence for the shop. It leaves the house’s own supply unexplained.', visual:'shop-diary'},
      {id:'house', title:'Read the household receipt', source:'Time-stamped account history', detail:'The household’s service account recorded a disconnection for exhausted prepaid units at 20:18. It recorded a reconnection after a credit purchase at 20:41. The householder confirms the lights returned then.', visual:'receipt'},
      {id:'service', title:'Read the service reply', source:'Customer-service reply', detail:'At 20:32 the distributor replied that it had no confirmed area-wide interruption on file. An empty incident list alone does not tell us what happened in this house.', visual:'reply'}
    ],
    decisive:'house',answer:'balance',
    reason:'The household’s own account identifies a disconnection for exhausted units and gives its time. Reconnection and the resident’s observation agree.',
    supported:'The household’s account identifies a disconnection for exhausted units during the observation, followed by reconnection after a credit purchase.'
  },
  {
    id:'two-dark-windows',name:'Two dark windows',time:'19:35',hour:19,shopLit:false,
    opening:'The house and the tailor’s window are both dark. A passer-by sees a small light on the pavement. Nobody has established which premises are receiving grid supply.',
    clues:[
      {id:'tailor', title:'Ask about the small light', source:'Stallholder’s account', detail:'A stallholder says the small light is a rechargeable lantern. Its light tells us nothing about supply to either building.', visual:'lantern'},
      {id:'house', title:'Read the last diary entry', source:'Earlier household observation', detail:'The last entry says the lights worked at 18:05. There is no observation from inside the house at 19:35 and no dated account record for that interval.', visual:'diary'},
      {id:'service', title:'Check the message being shared', source:'Undated forwarded message', detail:'The message describes a disruption in “the area”. It gives no time, circuit or source. It cannot be matched to this street.', visual:'message'}
    ],
    decisive:null,answer:'unknown',
    reason:'Dark windows and a rechargeable lantern leave more than one explanation open. A dated household service record or a distributor record covering this place and time would help.',
    supported:'The clues still lack a service record matched to this place and time. The cause remains open.'
  }
];

// Judge the conclusion against the evidence the reader has actually opened.
export function assess(story, opened, choice) {
  if (!conclusions.some(([id])=>id===choice)) throw new Error('Unknown conclusion');
  const enough = story.decisive && opened.includes(story.decisive);
  if (enough && choice === story.answer) return {title:'Supported by your evidence', body:story.supported, kind:'supported'};
  if (choice === 'unknown' && !enough) {
    const all=story.clues.every(clue=>opened.includes(clue.id));
    return {title:all?'The cause remains open':'A sound conclusion so far',body:all?story.reason:'The clues you have read leave multiple explanations open. Read another account and see whether the evidence changes your answer.',kind:'supported'};
  }
  if (enough) return {title:'Reconsider the matched record',body:story.supported,kind:'reconsider'};
  return {title:'That conclusion needs more evidence',body:'A lit or dark window alone does not establish the source of power or the cause of an interruption. Look for an account that names the address and time.',kind:'unproven'};
}

export function streetEvidence(story, opened) {
  return {hour:story.hour, shopLit:story.shopLit, pavementLight:story.id==='two-dark-windows',
    exhibits:story.clues.filter(c=>opened.includes(c.id)).map(c=>c.visual)};
}
