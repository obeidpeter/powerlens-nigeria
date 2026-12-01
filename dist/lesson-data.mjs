export const references={
 nerc:['NERC consumer tariff guidance','https://nerc.gov.ng/faq/electricity-tariffs/'],
 cash:['NERC September 2026 commercial factsheet','https://nerc.gov.ng/media/nerc-publishes-september-commercial-performance-factsheet/'],
 meters:['NERC consumer FAQs','https://nerc.gov.ng/faq/'],
 outages:['NERC consumer outage guidance','https://nerc.gov.ng/faq/power-outage/'],
 grid:['NERC quarterly report, Q3 2025, section 2.2.4','https://nerc.gov.ng/wp-content/uploads/2026/01/2025_Q3-Report.pdf'],
 power:['EIA, measuring electricity','https://www.eia.gov/energyexplained/electricity/measuring-electricity.php'],
 chain:['EIA, delivery to consumers','https://www.eia.gov/energyexplained/electricity/delivery-to-consumers.php'],
 solar:['US Department of Energy, photovoltaic design','https://www.energy.gov/cmei/systems/solar-photovoltaic-system-design-basics'],
 battery:['US Department of Energy, storage basics','https://www.energy.gov/cmei/systems/solar-integration-solar-energy-and-storage-basics'],
 subsidy:['NERC Annual Report 2023, tariff shortfall treatment','https://nerc.gov.ng/wp-content/uploads/2024/09/2023_Annual_Report.pdf'],
 market:['NERC Q2 2026, market remittance and operations','https://nerc.gov.ng/resources/nerc-q2-2026-report-highlights/']
};
export const lessons={
 flow:{title:'How power reaches your home',lede:'A lamp needs a working path all the way from an energy source to its socket.',sections:[
 ['Start at the source','A gas-fired plant uses fuel to turn a generator. At a hydro station, moving water turns the turbine. Solar panels convert light directly into electricity. Different sources can supply the same interconnected grid.'],
 ['Travel and delivery','Transformers change voltage. Higher voltage helps move a given amount of power long distances with lower line losses. Local networks reduce voltage again and connect homes, hospitals and businesses. Operators continuously coordinate generation and demand.'],
 ['Read both directions','Electricity flows through networks towards users. Bills, payments and market settlements move information and cash back towards the businesses providing the service. The amount generated at a plant does not identify how much a nearby household received.']],sources:['chain','market'],model:'generation',cta:'Try the generation mix'},
 money:{title:'Where does the money go?',lede:'A bill and a payment record different events. Comparing them shows where the cash available to the electricity market narrows.',sections:[
 ['Read the September accounts','NERC valued electricity received by distribution companies at ₦341.05 billion in September 2026. They billed ₦270.49 billion and collected ₦222.86 billion during the month. Those are three different denominators.'],
 ['Where the difference appears','The first difference is ₦70.56 billion, which can reflect physical and commercial losses and billing issues. The second is ₦47.63 billion between monthly bills and monthly cash. Collection can include payment of older bills, so this comparison does not trace the same customer invoices. Specific causes require account-level evidence.'],
 ['From cash to fuel','Retail receipts and any public support feed market payments. Distribution and network services, generators and ultimately their suppliers have different contracts and settlement rules. A public tariff shortfall can squeeze cash even when customers pay their approved bills. Payment to an intermediary is a separate event from receipt by a gas supplier.']],sources:['cash','market','subsidy'],model:'reform',cta:'Try a national reform scenario'},
 grid:{title:'A dark street and a national collapse',lede:'A local outage can happen while most of the national grid is working.',sections:[
 ['What the operator balances','A grid must keep electricity supplied and electricity taken in balance from moment to moment. Frequency is one sign of that balance. Generator trips, demand changes and network events can disturb it.'],
 ['What a collapse means','A disturbance that spreads across much of the network can interrupt many users. In contrast, reduced supply allocation or a fault on a local distribution circuit can interrupt one area. Customers cannot identify the cause of a dark street from the darkness alone.'],
 ['What to record','Write down when supply stopped and returned, your service area and the reference number from your distribution company. A service-hours log helps distinguish repeated local interruptions from a reported national event.']],sources:['outages','grid'],model:'sme',cta:'Estimate business downtime'},
 units:{title:'What is a unit of electricity?',lede:'A kilowatt tells you how fast an appliance uses electricity. A kilowatt-hour tells you how much it used over time.',sections:[
 ['Follow the kettle','A kettle drawing 2 kW for half an hour uses 1 kWh. A lamp drawing 0.01 kW for 100 hours also uses 1 kWh. How long an appliance runs matters as much as its rated power.'],
 ['From households to a national system','One megawatt is 1,000 kW. A 100 MW plant running at constant output for ten hours generates 1,000 MWh, or 1 GWh. A peak MW figure cannot tell you annual energy or the daily hours a customer received.'],
 ['Measurement in practice','Some appliances cycle on and off. Use average measured power or an energy meter for an estimate. The rated maximum can overstate the total electricity used.']],sources:['power'],model:'generation',cta:'Compare annual generation'},
 meter:{title:'Read a meter and check a bill',lede:'A meter adds up the energy passing through a connection. For a cumulative register, the difference between two readings is the energy used in between.',sections:[
 ['A worked example','At the start of the month a register reads 1,240 kWh. At the end it reads 1,415 kWh. The difference is 175 kWh. At an assumed ₦120/kWh, the energy component is ₦21,000.'],
 ['Prepaid and postpaid','A prepaid meter tracks credit as units are used. A vending receipt can show the tariff and any deductions. A postpaid bill sets out a charge after consumption or approved estimation. Compare like-for-like reporting periods.'],
 ['A useful check','Keep the receipt, reading date and tariff. A simple multiplication estimates the energy charge. VAT, arrears or other line items can cause the total paid to differ. Contact your distribution company about an unexplained discrepancy.']],sources:['meters','nerc','power'],model:'tariff',cta:'Estimate a monthly bill'},
 tariffs:{title:'Tariffs, service bands and subsidies',lede:'The retail tariff determines the charge per unit. A service band sets a minimum supply-hours commitment under NERC’s service-based scheme.',sections:[
 ['How bands work','NERC lists service bands A through E with minimum daily hours of 20, 16, 12, 8 and 4 respectively. A service commitment and the hours actually received are separate measures. Check the current applicable order, your receipt and the regulator for your jurisdiction.'],
 ['What a subsidy funds','Where the approved retail price falls below the recognised cost, a public contribution can cover the tariff shortfall. Money promised, money recognised as due and money actually paid must be tracked separately.'],
 ['Who benefits from the first block?','Charging less for the first few units can help low-use accounts. A shared compound using one meter might appear to be one heavy consumer. Before changing prices, estimate how the rule works for tenants, shared accounts and households without meters.']],sources:['nerc','subsidy'],model:'tariff',cta:'Test a protected first block'},
 solar:{title:'Can daytime sun power an evening shop?',lede:'Solar panels make electricity when light reaches them. Batteries move some of that energy to a different hour.',sections:[
 ['Three parts to check','Panel capacity is rated in peak kW. Average output depends on sunlight and losses. The battery stores energy in kWh. The inverter must meet the power needed by equipment running at the same time.'],
 ['Count the evening load','Four 10 W lamps running for five hours need 0.2 kWh. A fridge and a freezer can use much more, including short starting surges. A system that covers the annual energy bill can still run short on a cloudy evening.'],
 ['Compare the right saving','Energy that replaces a running fuel generator may save more cash than energy that replaces grid units. Energy produced when the user cannot use or export it earns little. Check the load schedule, losses and battery replacement interval before estimating payback.']],sources:['solar','battery','power'],model:'solar',cta:'Size a solar investment'},
 efficiency:{title:'Saving electricity while keeping the service',lede:'Efficiency means meeting a need with fewer units. Start with comparable light, cooling or output.',sections:[
 ['Lighting example','If a 9 W lamp provides the light you need in place of a 60 W lamp, each hour saves 51 Wh. At five hours a day for 30 days, the difference is 7.65 kWh per lamp. These are example ratings. Compare the light output on real product labels.'],
 ['When the saving becomes cash','A unit saved on a grid meter avoids the marginal price for that unit. A generator with fixed costs and uneven fuel efficiency can save a different amount. Improving the efficiency of a critical load can also reduce the size of a battery needed for backup.'],
 ['Measure before buying','For a market stall, list lights, refrigeration and appliances with their hours. Identify the service that needs to stay available during an outage. Replace estimates with measured consumption and a supplier quote before spending.']],sources:['power','battery'],model:'household',cta:'Compare household supplies'}
};
export const flowSteps=[
 ['Fuel & resources','Gas must be procured and delivered. Water flows and sunlight vary with conditions.'],
 ['Generation','A plant converts an energy resource into electric power. Nameplate MW and achieved output answer different questions.'],
 ['Transmission & control','Bulk networks carry electricity. System operators coordinate available supply with demand.'],
 ['Distribution','Local wires and transformers connect the grid to users. Local service constraints can limit what arrives.'],
 ['Meter & bill','Meter records, tariffs and billing rules determine the charge for an account.'],
 ['Cash & settlement','Customer receipts and any subsidy payments fund service and contractual market obligations.']
];
