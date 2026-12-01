// Add a dated case to this list to include it in the next editorial edition.
export const edition = '1 December 2026';
export const verdicts = {
  both: 'Both claims hold up',
  conflict: 'A claim conflicts with the evidence',
  missing: 'More evidence is needed',
};
const datedChart = series => '/chart.html?series=' + series + '&range=recent&edition=9608639bc9abbc2ef6d5';

export const headlineCases = [
  {
    id:'meters', title:'The metering rollout', basis:'Official figures', period:'September and October 2026',
    claims:['Meter coverage rose across Nigeria’s distributors.', 'The pace of new metering slowed.'],
    origins:['PowerLens reading of NERC figures', 'PowerLens reading of NERC figures'],
    clues:[
      ['Dates', 'The coverage rate is measured at the end of September and at the end of October.', 'Deployment counts cover the whole of each month.'],
      ['Place', 'The rate covers active customers across the electricity distributors in NERC’s factsheet.', 'The new-meter figures cover the same distributors.'],
      ['Units and denominator', 'Metered customers rose from 63.99% to 64.69% of all active customers.', 'Distributors metered 162,455 additional customers in September and 144,694 in October.'],
    ],
    verdict:'both', finding:'Coverage rose while monthly installations slowed.',
    reason:'October added 144,694 newly metered customers, 17,761 fewer than September. Those additions still contributed to a larger share of active customers having meters. One headline tracks a share at month-end. The other tracks additions during the month.',
    sources:[['NERC metering factsheet for September and October 2026','https://nerc.gov.ng/resources/metering-factsheet-for-september-and-october-2026/'],['Explore the dated PowerLens metering series',datedChart('metering')]],
  },
  {
    id:'generation', title:'Available or generated?', basis:'Test a claim against NERC figures', period:'October 2026',
    claims:['Grid plants had 4,744 MW available on average.', 'Grid plants generated 4,744 MW on average.'],
    origins:['PowerLens reading of NERC figures', 'Claim to check'],
    clues:[
      ['Dates','The average covers October 2026.','The claim refers to that same monthly average.'],
      ['Place','NERC covers the grid-connected power plants in its national factsheet.','The claim refers to those same plants.'],
      ['Units and denominator','MW available is the amount of power plants could provide on average.', 'NERC reports 4,047 MW for average actual generation. Both measurements use MW.'],
    ],
    verdict:'conflict', finding:'The generation headline uses the wrong measure.',
    reason:'NERC recorded 4,744 MW of average available capacity and 4,047 MW of average output. The same unit appears in both measurements. The first describes available production capability and the second describes the power actually generated.',
    sources:[['NERC operational performance factsheet for October 2026','https://nerc.gov.ng/resources/operational-performance-factsheet-october-2026/'],['Explore the dated PowerLens generation series',datedChart('generation-month')]],
  },
  {
    id:'market-week', title:'A trader’s working week', basis:'Fictional teaching example', period:'Two illustrative weeks',
    claims:['National grid output rose over the week.', 'A tailor had fewer powered hours at work.'],
    origins:['Illustrative national log', 'Illustrative shop diary'],
    clues:[
      ['Dates','In the exercise, national output is averaged over each full week, including nights.', 'The sample diary covers the shop’s 40 opening hours in each of the same two weeks.'],
      ['Place','The illustrative log covers all plants connected to a national grid.', 'The diary covers one shop supplied by one local circuit.'],
      ['Units and denominator','Average power rose from 4,000 MW to 4,100 MW in this invented example.', 'Grid supply overlapped 24 of 40 opening hours in week one and 18 of 40 in week two. The shop had no backup in this example.'],
    ],
    verdict:'both', finding:'Both sample records can describe the same week.',
    reason:'The grid produced more power on average across the country. The local shop received six fewer hours of grid supply while open. Neither sample record provides the cause of the shop’s interruptions. These figures are invented for the exercise.',
    sources:[['Try two trading days with different supply windows','/stories/hours.html'],['See how the Gudu field diary records working hours','/gudu-diary.html']],
  },
  {
    id:'bayelsa', title:'From a grant to service', basis:'Inspect a grant announcement', period:'27 June 2025',
    claims:['A mini-grid grant agreement included Bayelsa.', 'Customers at a Bayelsa site received power all night.'],
    origins:['PowerLens reading of the REA announcement', 'Claim to check'],
    clues:[
      ['Dates','REA announced signed agreements on 27 June 2025.', 'The claim gives no night, observation period or dated service log.'],
      ['Place','The Darway Coast agreement covers sites across six states, including Bayelsa.', 'The claim refers to customers at one unnamed site in Bayelsa.'],
      ['Units and denominator','REA describes 11 planned mini-grids across all six states together.', 'Overnight service would need evidence of the hours delivered to customers at the particular site.'],
    ],
    verdict:'missing', finding:'The grant notice establishes the agreement. Overnight service needs separate evidence.',
    reason:'The announcement identifies the grant and the states it covers. To verify the second headline, match a named site and a date to a commissioning record and customer supply logs for the night in question. The grant notice leaves the service claim unresolved.',
    sources:[['REA announcement of the performance-based agreements','https://nep.rea.gov.ng/posts/view.php?slug=news_2ND_PBG_GRANT_SIGNING_FOR_NIGERIA_DARES'],['Follow the Bayelsa grant evidence in 3D','/stories/grant.html']],
  },
];
