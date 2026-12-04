/* Plain-language Nigerian Pidgin, Hausa, Yoruba and Igbo guides for core consumer tools.
   Official NERC citations and formal complaint exports always stay in exact English. */

export const storageKey = 'powerlens-pidgin-guide-open';
export const languageKey = 'powerlens-guide-language';

export const supportedLanguages = Object.freeze([
  {code: 'pcm', label: 'Nigerian Pidgin', native: 'Pidgin'},
  {code: 'ha', label: 'Hausa', native: 'Hausa'},
  {code: 'yo', label: 'Yoruba', native: 'Yorùbá'},
  {code: 'ig', label: 'Igbo', native: 'Igbo'},
]);

export const pidginGuides = Object.freeze({
  '/receipt-check.html': {
    title: 'Nigerian Pidgin guide: How many units your money buy?',
    intro: 'Dis tool dey help you check how your DisCo share di money wey you pay for prepaid light, without asking for your meter number or token.',
    steps: [
      'Pick your state and di electricity company (DisCo) wey dey your receipt.',
      'Type di exact money wey you pay for light (no add POS or bank transfer charge) and di exact kWh units wey dem give you.',
      'Put di date wey you buy am. If NERC order cover your state and company, di checker go bring out di approved Band A–E price. If your state get hin own regulator or di price no dey, enter di rate wey dey your receipt.',
      'Put VAT, debt/recovery, or any other deduction wey show for di paper. If something missing, leave am blank — no guess zero.'
    ],
    rights: 'If di units wey dem give you small pass wetin your money suppose buy, tap “Start a complaint record” make you carry di exact question go meet your DisCo customer care. Official NERC order numbers go remain in English inside your complaint text.'
  },
  '/estimated-bill.html': {
    title: 'Nigerian Pidgin guide: Dem charge you pass NERC monthly cap?',
    intro: 'If you no get prepaid meter, your DisCo no fit just write any kWh wey dem like for your bill. NERC dey publish maximum cap (limit) for each feeder every month.',
    steps: [
      'Pick your state and your electricity company (DisCo).',
      'Type di feeder name wey dey your bill (NERC rules say your bill must show your feeder name) or pick your business unit.',
      'Enter only di kWh wey dem charge for dat month alone — no add old arrears or debt.',
      'Tap “Check the bill” to see whether your bill pass di NERC cap, or use di multi-month calculator below to add 2–12 months together.'
    ],
    rights: 'Under NERC Customer Protection Regulations 2023 (Sections 35, 36, 42 and 43), if DisCo bill you pass di approved cap, dem must review di bill and refund di extra charge for di next billing cycle. While dem dey review am, you only need to pay your 12-month average bill.'
  },
  '/supply-diary.html': {
    title: 'Nigerian Pidgin guide: You dey get di hours wey your Band promise?',
    intro: 'Each electricity band get minimum hours of light per day: Band A (20 hrs), Band B (16 hrs), Band C (12 hrs), Band D (8 hrs), Band E (4 hrs).',
    steps: [
      'Any time light come, tap “Light is on now”. Any time dem take am, tap “Light is off now”. Everything stay privately for your phone.',
      'Pick your Band, your state, and your DisCo make di diary show you di exact rules wey cover your feeder.',
      'If you forget to tap, open “Add or correct an earlier time” or enter di total hours for di whole day from memory.',
      'Check di automatic 7-day Band A downgrade alert and monthly 90% bar, then carry am enter complaint.'
    ],
    rights: 'For Band A feeders under NERC orders: your DisCo must publish 7-day average hours by 10 am every day, explain within 2 days if light drop, and downgrade di feeder after 7 straight days below target. Under Order NERC/2023/003, Bands A–D feeders wey miss 90% of committed monthly hours qualify for compensation.'
  },
  '/complaint-record.html': {
    title: 'Nigerian Pidgin guide: How to arrange your electricity complaint',
    intro: 'If you get wahala with prepaid units, estimated bill, meter, or Band hours, written record with date and reference number dey work pass ordinary verbal talk.',
    steps: [
      'Pick your state and di DisCo wey dey your bill. No put your meter number, token, or personal phone number inside here.',
      'Write wetin you want make dem explain or fix, plus di amount in dispute if you know am.',
      'First report to your DisCo customer care and collect written complaint reference number. Log di date and wetin dem talk inside “Contact and reply log”.',
      'Use “Copy for WhatsApp” or generate a “Formal Petition” if 15 working days / 30 days pass without solution.'
    ],
    rights: 'Under NERC Customer Protection Regulations 2023 (Section 43), DisCo get 15 working days to resolve complaint (and maximum 30 days even with written extension). Once 30 days pass without solution, carry your formal petition go your NERC Forum Office or state electricity regulator.'
  },
  '/feeder-finder.html': {
    title: 'Nigerian Pidgin guide: How to find your feeder, cap and tariff',
    intro: 'Search your street, area or feeder name across all 11 DisCos to see your unmetered monthly cap and approved Band A–E prices.',
    steps: [
      'Pick your state or DisCo, or just type part of your feeder or area name inside di search box.',
      'Tap your feeder from di list to see di NERC monthly kWh cap and Band A–E prices.',
      'If your state get hin own electricity regulator (like Enugu EERC), compare di state price with NERC price.',
      'Tap any quick button below your feeder to open Estimated Bill, Receipt Check, or Supply Diary already pre-filled.'
    ],
    rights: 'NERC rules say your electricity bill must print your feeder name and tariff band. Keep screenshot or fact card for your area.'
  },
  '/get-a-meter.html': {
    title: 'Nigerian Pidgin guide: Free MAF meter vs. paid MAP meter',
    intro: 'Check whether your Band qualify for free Meter Acquisition Fund (MAF) meter or paid MAP meter, and count di 10-working-day installation limit.',
    steps: [
      'Pick your state, DisCo, and Band (if you know am).',
      'Choose MAF if dem tell you say na free meter rollout, or MAP if you pay for meter yourself.',
      'If you already pay for MAP meter, put di date wey you pay so di tool count di 10 working days.',
      'If anybody ask you for money for free MAF meter or charge pass DisCo published price, tap “Open in complaint record”.'
    ],
    rights: 'Under Order NERC/2026/121, MAF meters (Tranches A, B and C) na 100% FREE and dem write “NOT FOR SALE” on dem. Paid MAP meters must be installed within 10 working days.'
  },
  '/household-power.html': {
    title: 'Nigerian Pidgin guide: Check inverter surge before you buy solar',
    intro: 'Plenty solar systems dey trip because borehole pump, chest freezer, and normal AC dey pull 2.5× to 3.5× power when dem start.',
    steps: [
      'Put how many appliances you get and how many hours you dey use dem per day.',
      'Pick di inverter kVA wey installer quote you and your battery type (Lithium or Tubular).',
      'Slide your average NEPA/grid hours and current petrol or diesel price per litre.',
      'Check any red surge warning and compare monthly fuel cost against di solar quote.'
    ],
    rights: 'Always ask installer for written load audit, continuous watt rating, surge capacity, and battery warranty before paying.'
  },
  '/disconnection-check.html': {
    title: 'Nigerian Pidgin guide: Dem cut your light illegally?',
    intro: 'DisCo no get right to cut your light anyhow without following NERC Customer Protection Regulations 2023.',
    steps: [
      'Pick your state and DisCo, then tick everything wey happen to you.',
      'If you get bill due date, notice date, disconnection date, or payment date, open di date box to check exact days.',
      'Tap “Check my disconnection rights” to see di exact NERC section dem break.',
      'Copy di written demand for WhatsApp or open am inside Complaint Record.'
    ],
    rights: 'DisCo must give 10 working days’ written notice after due date (Sections 11–12), no fit cut you during active bill dispute or over neighbour debt (Section 13), and must reconnect within 48 hours after payment (Section 17). Never pay unreceipted cash bribe.'
  },
  '/meter-trouble.html': {
    title: 'Nigerian Pidgin guide: Prepaid meter wahala & old tenant debt',
    intro: 'Check wetin NERC rules say when token reject, meter enter tamper mode, meter spoil, or old tenant debt show on your prepaid meter.',
    steps: [
      'Pick di exact meter problem wey you dey face from di list.',
      'Pick your state, DisCo, and how many days don pass since you report am.',
      'Read di step-by-step checks and consumer safeguard — no enter your meter number or token here.',
      'Send di written request via WhatsApp or open Complaint Record.'
    ],
    rights: 'Never pay cash to clear tamper code or wipe debt informally. For replaced meters, photograph remaining kWh units before removal so DisCo transfer your unused credit.'
  },
  '/money-flow.html': {
    title: 'Nigerian Pidgin guide: Where your NEPA / DisCo money dey go?',
    intro: 'Dis chart dey follow every billion naira from power station reach DisCo hand, show how much light lost or no get paid, and how much go back to GenCos, NBET, and TCN.',
    steps: [
      'Pick any DisCo (like Eko, Ikeja, Abuja, Kano, or Kaduna) or “All 11 distribution companies”, and pick any quarter from 2025 Q1 to 2026 Q2.',
      'Switch between Naira money (₦ billion) and Physical electricity (GWh) to see both money loss and light loss.',
      'Tap any bar or coloured line inside di diagram to see di exact NERC report table and PDF page where di figure come from.',
      'Switch to “What-If policy sandbox” to slide metering, loss reduction, collections, and tariff buttons — modelled figures always carry clear warning badge.'
    ],
    rights: 'Every actual number here come straight from NERC quarterly reports. Money wey remain after upstream payment no be automatic DisCo profit — e still get escrow debt, network running cost, and taxes.'
  },
  '/shared-meter.html': {
    title: 'Nigerian Pidgin guide: How to share one compound light bill fairly',
    intro: 'If two or more flats or shops dey use one main meter, dis calculator dey share di bill cleanly using submeter readings or agreed percentage — and e show any balance wey nobody explain.',
    steps: [
      'Enter di dates wey di bill cover, di total money wey una pay, and how much of dat money na for light alone.',
      'Choose whether una get submeter readings (opening and closing kWh) or agreed percentage split.',
      'Label each flat or room (like Flat 1, Upstairs, BQ — no put personal names) and put each reading.',
      'Save di setup for your phone so next month you fit tap “Start next month” to carry closing readings enter opening automatically.'
    ],
    rights: 'Every tenant get right to see di original DisCo bill or prepaid receipt before paying shared money. Any unmeasured loss or arrears go show separately so nobody go pay hidden charge.'
  },
  '/before-you-rent.html': {
    title: 'Nigerian Pidgin guide: Light questions to ask before you pay house rent',
    intro: 'Plenty house rent wahala for Nigeria dey come from shared meter fight, landlord debt, and surprise diesel or service charge. Compare two flats side by side before you pay.',
    steps: [
      'Switch between Property A and Property B as you inspect each flat or shop — no enter house address.',
      'Record whether di flat get hin own meter, who dey check di units, and whether dem show you recent light bill.',
      'Enter any generator or estate service charge and how many hours of NEPA/grid light dem say dey come.',
      'Copy or send di automatic landlord questions on WhatsApp to ask anything wey still unclear before paying.'
    ],
    rights: 'Under NERC rules, previous tenant debt no suppose transfer to new tenant automatically. Always inspect recent bills and get meter and backup terms in writing before signing.'
  },
  '/service-window.html': {
    title: 'Nigerian Pidgin guide: Plan light for your shop working hours',
    intro: 'Whether you be tailor, barber, welder, or cold-room trader, check how grid, petrol, diesel, and solar with battery cover your exact opening hours.',
    steps: [
      'Tap “Edit appliances” to pick your shop opening and closing hours and tick di machines wey you dey use.',
      'Add any custom machine (like sewing machine, clipper, pressing iron, or freezer) with watts and hours.',
      'Compare which hours each power source go cover fully, partly, or leave you without light.',
      'Carry your shift straight enter “Compare solar quotes” or “Electricity cost per sale” with one tap.'
    ],
    rights: 'Knowing your real hourly load stop you from buying small inverter wey go trip or big generator wey dey chop fuel for nothing.'
  },
  '/cost-per-sale.html': {
    title: 'Nigerian Pidgin guide: How much light money dey enter one sale?',
    intro: 'Divide di money wey you spend on NEPA, petrol, or diesel during one shift by di haircuts, bags of ice, or goods wey you actually sell.',
    steps: [
      'Pick your business type (barber, ice seller, or custom product) and enter your total power spending for one shift.',
      'Enter how many items or services you produce during dat same shift.',
      'If any goods spoil or melt because light go off (like melted ice or bad fish), enter dat number separately.',
      'Check di exact naira power cost per sellable item so you fit price your work without running at loss.'
    ],
    rights: 'Keeping spoiled stock separate from normal running cost help you see di true cost of blackouts when comparing grid, generator, or solar backup.'
  },
  '/solar-quotes.html': {
    title: 'Nigerian Pidgin guide: Compare two solar installer quotes properly',
    intro: 'Plenty solar quotes dey write big battery numbers without saying how much usable AC power go reach your socket. Put two written quotes side by side to spot hidden gaps.',
    steps: [
      'Enter di hours wey you need backup light and your running load in kW (or bring am straight from Shop Planner or Household Power).',
      'Type di exact panel kWp, continuous inverter kW (or kVA), battery kWh, and price wey each installer write.',
      'Choose whether di battery number na nominal DC, usable DC, or usable AC — leave anything missing blank.',
      'Read di three sharp questions wey di tool write for each installer and send am to dem before paying deposit.'
    ],
    rights: 'Never pay for solar based on kVA alone or verbal promise. Demand written continuous kW output, usable battery kWh, and clear warranty terms.'
  }
});

const regionalGuides = Object.freeze({
  ha: {
    '/receipt-check.html': {
      title: 'Jagoran Hausa: Duba rasidin wutar lantarki (Prepaid)',
      intro: 'Wannan kayan aiki yana taimaka maka ka bincika yadda kamfanin rarraba wuta (DisCo) ya raba kuɗin da ka biya na katin wuta, ba tare da sanya lambar mita ko token ba.',
      steps: [
        'Zaɓi jiharka da kamfanin wutar lantarki (DisCo) da ke kan rasidinka.',
        'Shigar da ainihin kuɗin da ka biya (banda kuɗin POS ko banki) da adadin units (kWh) da aka ba ka.',
        'Sanya ranar sayen wutar don duba farashin Band A–E da NERC ta amince da shi.',
        'Shigar da VAT ko duk wani cire kuɗin bashi da ke jikin rasidin; idan babu, bar shi fanko.'
      ],
      rights: 'Idan units da aka ba ka sun yi ƙasa da abin da kuɗinka ya kamata ya saya, yi amfani da “Start a complaint record” don kai ƙorafi a rubuce. Lambobin dokokin NERC suna kasancewa cikin Turanci.'
    },
    '/estimated-bill.html': {
      title: 'Jagoran Hausa: Shin kuɗin kiyasin wuta ya wuce iyakar NERC?',
      intro: 'Idan ba ka da mita, kamfanin DisCo ba zai iya cajar ka kWh yadda ya ga dama ba. NERC tana fitar da iyakar kWh (monthly energy cap) na kowane feeder duk wata.',
      steps: [
        'Zaɓi jiharka da kamfanin wutarka (DisCo).',
        'Rubuta sunan feeder da ke kan takardar bill ɗinka ko zaɓi business unit ɗinka.',
        'Shigar da kWh na wannan watan kaɗai (banda tsohon bashi).',
        'Danna “Check the bill” ko yi amfani da lissafin watanni da yawa a ƙasa don ƙididdige kuɗin da aka ƙara maka.'
      ],
      rights: 'Ƙarƙashin NERC Customer Protection Regulations 2023 (Sections 35, 36, 42 da 43), idan aka caja ka fiye da iyakar cap, dole DisCo ta gyara ta dawo da ragowar a wata mai zuwa. Yayin bincike, za ka biya matsakaicin kuɗin watanni 12 da suka gabata ne kawai.'
    },
    '/supply-diary.html': {
      title: 'Jagoran Hausa: Kana samun awannin wuta na Band ɗinka?',
      intro: 'Kowane Band yana da mafi ƙarancin awannin wuta a rana: Band A (awa 20), Band B (16), Band C (12), Band D (8), Band E (4).',
      steps: [
        'Duk lokacin da wuta ta zo, danna “Light is on now”; idan ta ɗauke, danna “Light is off now”. Bayanan suna zama a wayarka ne kaɗai.',
        'Zaɓi Band ɗinka, jiharka da DisCo ɗinka.',
        'Idan ka manta, za ka iya ƙara lokacin da ya wuce ko jimillar awannin yini guda.',
        'Duba alamar kwanaki 7 a jere na Band A da ma’aunin kashi 90% na wata don shirya ƙorafi.'
      ],
      rights: 'A ƙarƙashin dokar NERC, idan feeder na Band A ya gaza bada awa 20 na tsawon kwanaki 7 a jere, dole a saukar da shi zuwa ƙaramin Band. Order NERC/2023/003 ta tanadi diyya idan wuta ta gaza kashi 90% a wata.'
    },
    '/complaint-record.html': {
      title: 'Jagoran Hausa: Yadda ake rubuta ƙorafin wutar lantarki',
      intro: 'Rubutaccen ƙorafi mai kwanan wata da lambar shaida (complaint reference) ya fi ƙarfi fiye da magana kawai.',
      steps: [
        'Zaɓi jiharka da DisCo. Kada ka rubuta lambar mitarka, token ko lambar wayarka a nan.',
        'Bayyana matsalar da adadin kuɗin da ake takaddama a kai.',
        'Fara kai ƙorafi ofishin kula da abokan ciniki na DisCo ka karɓi lambar shaida, sannan ka rubuta kwanan wata a nan.',
        'Yi amfani da WhatsApp ko “Formal Petition” idan kwanakin aiki 15 ko kwana 30 sun wuce ba tare da an warware ba.'
      ],
      rights: 'Ƙarƙashin NERC CPR 2023 (Section 43), DisCo tana da kwanakin aiki 15 (ƙarshe kwana 30) don magance ƙorafi. Bayan kwana 30, kai takardar ƙorafi ga NERC Forum Office ko hukumar kula da wuta ta jiharka.'
    },
    '/feeder-finder.html': {
      title: 'Jagoran Hausa: Nemo sunan feeder, iyakar cap da farashin wuta',
      intro: 'Bincika sunan unguwarku ko feeder a dukkan DisCos 11 don sanin iyakar kWh da farashin Band A–E.',
      steps: [
        'Zaɓi jiha ko DisCo, ko rubuta sunan unguwa ko feeder.',
        'Zaɓi feeder ɗinka don ganin iyakar wata da farashin kWh.',
        'Duba ko jiharka tana da hukumar wuta mai zaman kanta.',
        'Danna maɓallan ƙasa don buɗe sauran kayan aiki kai tsaye da bayanan feeder ɗinka.'
      ],
      rights: 'Dokar NERC ta wajabta wa DisCo ta rubuta sunan feeder da Band a jikin takardar bill ɗinka.'
    },
    '/get-a-meter.html': {
      title: 'Jagoran Hausa: Mita kyauta (MAF) da mita ta kuɗi (MAP)',
      intro: 'Duba ko ka cancanci mitar MAF kyauta ko ta MAP ta kuɗi, tare da lissafin kwanakin aiki 10 na sanya mita.',
      steps: [
        'Zaɓi jiharka, DisCo da Band ɗinka.',
        'Zaɓi MAF (kyauta) ko MAP (wanda ake biya).',
        'Idan ka riga ka biya MAP, sanya ranar biyan kuɗi don ƙirga kwanakin aiki 10.',
        'Idan aka nemi kuɗi a mitar MAF kyauta ko aka ƙara farashi, danna “Open in complaint record”.'
      ],
      rights: 'Ƙarƙashin Order NERC/2026/121, mitocin MAF kyauta ne 100% (“NOT FOR SALE”). Mitocin MAP da aka biya dole a sanya su cikin kwanakin aiki 10.'
    },
    '/household-power.html': {
      title: 'Jagoran Hausa: Gwada ƙarfin solar da janareta kafin saye',
      intro: 'Kayan aiki masu inji kamar famfon rijiya, firiza da AC suna jan wuta sau 2.5 zuwa 3.5 lokacin tashi.',
      steps: [
        'Shigar da kayan wutar gidanka da awannin amfani a rana.',
        'Zaɓi ƙarfin inverter (kVA) da nau’in baturi.',
        'Daidaita awannin wutar NEPA da farashin fetur ko dizal.',
        'Duba gargaɗin surge da kwatancen kuɗin wata-wata.'
      ],
      rights: 'Nemi rubutaccen ƙididdigar load da garantin baturi da inverter kafin biyan kuɗi.'
    },
    '/disconnection-check.html': {
      title: 'Jagoran Hausa: Shin an yanke maka wuta ba bisa ƙa’ida ba?',
      intro: 'Duba ko yanke wutarka ya saba wa dokar NERC Customer Protection Regulations 2023 (Sections 11–18).',
      steps: [
        'Zaɓi jiharka da DisCo, sannan ka yi alama kan abin da ya faru.',
        'Idan kana da kwanan watan sanarwa, yanke wuta ko biyan kuɗi, shigar da su.',
        'Danna “Check my disconnection rights” don ganin dokokin da aka karya.',
        'Aika buƙatar a rubuce ta WhatsApp ko ta hanyar Complaint Record.'
      ],
      rights: 'Dole DisCo ta ba da sanarwa a rubuce ta aƙalla kwanakin aiki 10 (Sections 11–12), ba ta da ikon yanke mai biya saboda bashin maƙwabta (Section 13), kuma dole ta mayar da wuta cikin awa 48 bayan biya (Section 17).'
    },
    '/meter-trouble.html': {
      title: 'Jagoran Hausa: Matsalar mitar prepaid da bashin tsohon mai haya',
      intro: 'Gano matakan doka idan token ya ƙi shiga, mita ta shiga tamper, mita ta lalace, ko an ɗora bashin tsohon mai haya.',
      steps: [
        'Zaɓi matsalar mita da kake fuskanta.',
        'Zaɓi jiha, DisCo da adadin kwanakin da suka wuce tun lokacin da ka kai rahoto.',
        'Bi matakan bincike ba tare da sanya lambar mita ko token a nan ba.',
        'Buɗe rubutaccen ƙorafi ko aika ta WhatsApp.'
      ],
      rights: 'Kada ka biya kuɗin hannu ba tare da rasidin hukuma ba. Kafin a cire tsohuwar mita, ɗauki hoton sauran units (kWh) don a mayar maka.'
    },
    '/money-flow.html': {
      title: 'Jagoran Hausa: Ina kuɗin wutar lantarki suke tafiya?',
      intro: 'Wannan zane yana bin duk biliyan naira daga tashoshin wuta zuwa kamfanonin DisCo, yana nuna asarar wuta, kuɗin da ba a tara ba, da tallafin gwamnati.',
      steps: [
        'Zaɓi kamfanin DisCo (kamar Abuja, Kano, Kaduna, Eko ko Ikeja) da kwata daga 2025 Q1 zuwa 2026 Q2.',
        'Canja tsakanin kuɗi (₦ billion) da makamashin wuta (GWh) don ganin yadda asara ke faruwa.',
        'Danna kowane layi ko akwati a cikin zanen don duba ainihin shafin rahoton NERC.',
        'Yi amfani da “What-If policy sandbox” don gwada tasirin raba mita, rage asara, da sauyin farashi.'
      ],
      rights: 'Dukkan alkaluman da aka tabbatar sun fito ne daga rahotannin kwata-kwata na NERC. Ragowar kuɗi bayan biyan NBET da MO ba ribar DisCo kai tsaye ba ce.'
    },
    '/shared-meter.html': {
      title: 'Jagoran Hausa: Raba kuɗin mita ta haɗin gwiwa cikin adalci',
      intro: 'Idan gidaje ko shaguna biyu ko fiye suna amfani da mita guda, wannan kayan aiki yana raba kuɗin wuta ta amfani da karatun ƙaramar mita ko yarjejeniyar kashi.',
      steps: [
        'Shigar da kwanakin da lissafin ya ƙunsa, jimillar kuɗin da aka biya, da ɓangaren kuɗin wuta.',
        'Zaɓi ko za a yi amfani da karatun ƙananan mitoci ko yarjejeniyar kaso.',
        'Sanya sunan ɗaki ko falo (kamar Flat 1, BQ — ba sunayen mutane ba) da karatun farko da na ƙarshe.',
        'Ajiye tsarin a wayarka domin wata mai zuwa ka danna “Start next month” don mayar da karatun ƙarshe ya zama na farko.'
      ],
      rights: 'Kowane mai haya yana da haƙƙin ganin ainihin rasidin DisCo kafin biyan kuɗin haɗin gwiwa. Duk kuɗin da ba a bayyana ba zai fito daban.'
    },
    '/before-you-rent.html': {
      title: 'Jagoran Hausa: Tambayoyin wutar lantarki kafin biyan kuɗin haya',
      intro: 'Kwatanta yanayin wutar lantarki na gidaje ko shaguna biyu kafin ka biya kuɗin haya don guje wa bashin tsohon mai haya da kuɗin janareto marasa tushe.',
      steps: [
        'Sauya tsakanin Gida A da Gida B yayin dubawa — kada ka shigar da ainihin adireshi.',
        'Rubuta ko gidan yana da mitarsa ta kansa, wa ke duba units, da ko an nuna maka rasidin baya-bayan nan.',
        'Shigar da kuɗin janareto ko service charge da adadin sa’o’in wutar NEPA da aka yi iƙirari.',
        'Kwafi ko tura tambayoyin da suka rage ta WhatsApp ga mai gida kafin ka sanya hannu.'
      ],
      rights: 'A ƙarƙashin dokokin NERC, ba za a ɗora wa sabon mai haya bashin tsohon mai haya ba. Nemi ganin rasidin baya-bayan nan a rubuce.'
    },
    '/service-window.html': {
      title: 'Jagoran Hausa: Shirya wutar lantarki don sa’o’in aikin shago',
      intro: 'Kwatanta wutar NEPA, janareton fetur, dizal, da sola mai batir bisa ainihin sa’o’in buɗe shagonka da kayan aikinka.',
      steps: [
        'Danna “Edit appliances” don zaɓar sa’o’in buɗewa da rufewa da injinan da kake amfani da su.',
        'Ƙara duk wani kayan aiki (kamar injin ɗinki, airon, ko firiza) tare da watts da sa’o’insa.',
        'Duba ko wace hanyar wuta za ta rufe dukkan sa’o’in aikinka ko za ta bar gibin duhu.',
        'Tura lissafin kai tsaye zuwa “Compare solar quotes” ko “Electricity cost per sale”.'
      ],
      rights: 'Sanin ainihin ƙarfin da shagonka ke buƙata yana kare ka daga siyan inverter ƙarama ko janareto mai cin mai fiye da kima.'
    },
    '/cost-per-sale.html': {
      title: 'Jagoran Hausa: Nawa kuɗin wuta yake ƙarawa a kowace siyarwa?',
      intro: 'Raba jimillar kuɗin wuta ko man janareto na aiki guda da adadin kayan ko hidimar da ka sayar.',
      steps: [
        'Zaɓi nau’in sana’arka (mai aski, mai sayar da ƙanƙara, ko wata sana’a) sannan ka shigar da kuɗin wuta.',
        'Shigar da adadin kayan da ka samar a wannan lokacin aikin.',
        'Idan wasu kaya sun lalace ko ƙanƙara ta narke saboda ɗaukewar wuta, shigar da adadin daban.',
        'Duba ainihin kuɗin wuta kan kowane abu da za a iya sayarwa don sanya farashi mai riba.'
      ],
      rights: 'Raba asarar kaya da kuɗin wuta na yau da kullum yana nuna ainihin tsadar rashin wuta ga sana’arka.'
    },
    '/solar-quotes.html': {
      title: 'Jagoran Hausa: Kwatanta takardun farashin sola guda biyu',
      intro: 'Gwada farashin sola guda biyu don ganin ainihin ƙarfin inverter (kW) da makamashin batir mai amfani (kWh AC) kafin ka biya.',
      steps: [
        'Shigar da sa’o’in da kake buƙatar batir da jimillar nauyin kayanka a kW.',
        'Shigar da adadin panels (kWp), continuous kW (ko kVA), girman batir (kWh), da farashi daga kowace takarda.',
        'Zaɓi ko adadin batir ɗin nominal DC ne, usable DC, ko usable AC — bar abin da babu a fanko.',
        'Kwafi tambayoyi uku masu muhimmanci ka tura wa kowane mai haɗa sola kafin ka biya kuɗi.'
      ],
      rights: 'Kada ka biya kuɗin sola bisa kVA kawai ko alƙawarin baki. Nemi rubutaccen ƙarfin continuous kW, usable kWh, da garanti.'
    }
  },
  yo: {
    '/receipt-check.html': {
      title: 'Ìtọ́sọ́nà Yorùbá: Ṣàyẹ̀wò ìwé-ẹ̀rí iná (Prepaid Receipt)',
      intro: 'Irínṣẹ́ yìí máa jẹ́ kó o mọ bí DisCo ṣe pín owó iná tí o san, láì béèrè nọ́mbà míítà tàbí token rẹ.',
      steps: [
        'Yan ìpínlẹ̀ rẹ àti ilé-iṣẹ́ iná (DisCo) tó wà lórí ìwé-ẹ̀rí rẹ.',
        'Tẹ owó gidi tí o san fún iná (má fi owó POS tàbí báńkì kún un) àti iye kWh tí wọ́n fún ọ.',
        'Fi ọjọ́ tí o rà á sí i láti rí iye owó Band A–E tí NERC fọwọ́ sí.',
        'Fi VAT tàbí ìyọkúrò gbèsè tí ó hàn lórí ìwé-ẹ̀rí sí i; tí kò bá sí, fi sílẹ̀ lófo.'
      ],
      rights: 'Tí units tí wọ́n fún ọ bá kéré sí ohun tí owó rẹ yẹ kó rà, tẹ “Start a complaint record” láti kọ ẹ̀sùn. Àwọn òfin NERC yóò dúró ní èdè Gẹ̀ẹ́sì nínú ìwé ẹ̀sùn rẹ.'
    },
    '/estimated-bill.html': {
      title: 'Ìtọ́sọ́nà Yorùbá: Ṣé bill àfọwọ́kọ rẹ kọjá ààlà NERC?',
      intro: 'Tí o kò bá ní míítà, DisCo kò lè kọ iye kWh tó wù ú. NERC máa ń tẹ ààlà oṣooṣù (monthly energy cap) jáde fún gbogbo feeder.',
      steps: [
        'Yan ìpínlẹ̀ rẹ àti ilé-iṣẹ́ iná (DisCo).',
        'Tẹ orúkọ feeder tó wà lórí bill rẹ tàbí yan business unit rẹ.',
        'Tẹ kWh oṣù yẹn nìkan — má fi gbèsè àtijọ́ kún un.',
        'Tẹ “Check the bill” tàbí lo ìṣirò oṣù púpọ̀ ní ìsàlẹ̀ láti mọ gbogbo owó tí wọ́n fi kún un.'
      ],
      rights: 'Lábẹ́ NERC Customer Protection Regulations 2023 (Sections 35, 36, 42 àti 43), tí wọ́n bá gba ju ààlà lọ, wọ́n gbọ́dọ̀ dá àṣejù padà ní oṣù tó tẹ̀lé. Nígbà ìwádìí, ìdajì ìpínlẹ̀ oṣù 12 tẹ́lẹ̀ nìkan ni o máa san.'
    },
    '/supply-diary.html': {
      title: 'Ìtọ́sọ́nà Yorùbá: Ṣé o ń rí wákàtí iná tí Band rẹ ṣèlérí?',
      intro: 'Band kọ̀ọ̀kan ní wákàtí iná tó kéré jù lójúmọ́: Band A (wákàtí 20), Band B (16), Band C (12), Band D (8), Band E (4).',
      steps: [
        'Nígbàkígbà tí iná bá dé, tẹ “Light is on now”; nígbà tí wọ́n bá mú un, tẹ “Light is off now”. Ìkọsílẹ̀ wà lórí fóònù rẹ nìkan.',
        'Yan Band rẹ, ìpínlẹ̀ rẹ àti DisCo rẹ.',
        'Tí o bá gbàgbé, ṣí “Add or correct an earlier time” tàbí kọ àpapọ̀ wákàtí ọjọ́ náà.',
        'Ṣàyẹ̀wò àmì ọjọ́ 7 lẹ́rà fún Band A àti ààlà 90% oṣooṣù láti gbé ẹ̀sùn dìde.'
      ],
      rights: 'Lábẹ́ òfin NERC, tí feeder Band A kò bá dé wákàtí 20 fún ọjọ́ 7 lẹ́rà, DisCo gbọ́dọ̀ sọ ọ́ kalẹ̀ sí Band tó bá a mu. Order NERC/2023/003 fún Bands A–D ní ẹ̀tọ́ ìsanpadà tí iná bá kéré sí 90% ní oṣù.'
    },
    '/complaint-record.html': {
      title: 'Ìtọ́sọ́nà Yorùbá: Bí a ṣe ń ṣètò ìwé ẹ̀sùn iná mànàmáná',
      intro: 'Ìwé ẹ̀sùn tí ó ní déètì àti nọ́mbà ìtọ́kasí (complaint reference) ṣiṣẹ́ ju ọ̀rọ̀ ẹnu lọ.',
      steps: [
        'Yan ìpínlẹ̀ àti DisCo rẹ. Má tẹ nọ́mbà míítà, token tàbí nọ́mbà fóònù rẹ síbí.',
        'Kọ ohun tí o fẹ́ kí wọ́n ṣàlàyé tàbí tún ṣe àti iye owó tí ẹ̀ ń jiyàn lé lórí.',
        'Kọ́kọ́ fi tó customer care DisCo létí kí o sì gba nọ́mbà ẹ̀sùn, lẹ́yìn náà kọ ọ́ sílẹ̀ níbí.',
        'Lo WhatsApp tàbí “Formal Petition” tí ọjọ́ iṣẹ́ 15 tàbí ọjọ́ 30 bá kọjá láì rí ojútùú.'
      ],
      rights: 'Lábẹ́ NERC CPR 2023 (Section 43), DisCo ní ọjọ́ iṣẹ́ 15 (ó pọ̀ jù ọjọ́ 30) láti yanjú ẹ̀sùn. Lẹ́yìn ọjọ́ 30, gbé ẹ̀sùn rẹ lọ sí NERC Forum Office tàbí aláṣẹ iná ìpínlẹ̀ rẹ.'
    },
    '/feeder-finder.html': {
      title: 'Ìtọ́sọ́nà Yorùbá: Wá feeder, ààlà kWh àti owó iná rẹ',
      intro: 'Ṣàwárí orúkọ agbègbè tàbí feeder rẹ láàárín gbogbo DisCos 11 láti rí ààlà kWh àti iye owó Band A–E.',
      steps: [
        'Yan ìpínlẹ̀ tàbí DisCo, tàbí tẹ apá kan orúkọ agbègbè rẹ.',
        'Tẹ feeder rẹ láti rí ààlà kWh oṣooṣù àti owó Band A–E.',
        'Ṣe àfiwé owó aláṣẹ ìpínlẹ̀ àti ti NERC níbi tí ó bá wà.',
        'Tẹ bọ́tìnì ìsàlẹ̀ láti ṣí Estimated Bill tàbí Receipt Check tààrà.'
      ],
      rights: 'Òfin NERC sọ pé bill rẹ gbọ́dọ̀ fi orúkọ feeder àti Band rẹ hàn.'
    },
    '/get-a-meter.html': {
      title: 'Ìtọ́sọ́nà Yorùbá: Míítà ọ̀fẹ́ (MAF) àti míítà sísan (MAP)',
      intro: 'Ṣàyẹ̀wò bóyá o yẹ fún míítà MAF ọ̀fẹ́ tàbí MAP, kí o sì ka ọjọ́ iṣẹ́ 10 tí wọ́n gbọ́dọ̀ fi gbé e kalẹ̀.',
      steps: [
        'Yan ìpínlẹ̀, DisCo àti Band rẹ.',
        'Yan MAF (ọ̀fẹ́) tàbí MAP (tí o san owó fún).',
        'Tí o bá ti san owó MAP, fi ọjọ́ ìsanwó sí i láti ka ọjọ́ iṣẹ́ 10.',
        'Tí ẹnìkan bá béèrè owó fún MAF ọ̀fẹ́ tàbí owó àṣejù, tẹ “Open in complaint record”.'
      ],
      rights: 'Lábẹ́ Order NERC/2026/121, míítà MAF jẹ́ ọ̀fẹ́ 100% (“NOT FOR SALE”). Wọ́n gbọ́dọ̀ gbé míítà MAP tí o sanwó fún kalẹ̀ láàárín ọjọ́ iṣẹ́ 10.'
    },
    '/household-power.html': {
      title: 'Ìtọ́sọ́nà Yorùbá: Ṣàyẹ̀wò agbára solar àti generator',
      intro: 'Ọ̀pọ̀ solar máa ń pa nítorí borehole pump, freezer àti AC máa ń fa iná ní ìlọ́po 2.5 sí 3.5 nígbà tí wọ́n bá bẹ̀rẹ̀.',
      steps: [
        'Fi àwọn ohun èlò ilé rẹ àti wákàtí lílò wọn sí i.',
        'Yan kVA inverter àti irú bátìrì.',
        'Ṣàtúnṣe wákàtí iná ìjọba àti iye owó epo petrol tàbí diesel.',
        'Ṣàyẹ̀wò ìkìlọ̀ surge kí o sì fi owó epo oṣooṣù wé owó solar.'
      ],
      rights: 'Béèrè fún ìwé ìṣirò ẹrù iná àti ìdánilójú (warranty) ní kíkọ ṣáájú sísan owó.'
    },
    '/disconnection-check.html': {
      title: 'Ìtọ́sọ́nà Yorùbá: Ṣé wọ́n gé iná rẹ láìtọ́?',
      intro: 'Ṣàyẹ̀wò ìgéná tàbí ìfàṣẹ́yìn ìdápadà iná rẹ lábẹ́ NERC Customer Protection Regulations 2023 (Sections 11–18).',
      steps: [
        'Yan ìpínlẹ̀ àti DisCo rẹ, kí o sì fọwọ́ sí gbogbo ohun tó ṣẹlẹ̀.',
        'Fi ọjọ́ ìkìlọ̀, ọjọ́ ìgéná àti ọjọ́ ìsanwó sí i tí o bá ní wọn.',
        'Tẹ “Check my disconnection rights” láti rí àwọn òfin tí wọ́n tẹ̀ lójú.',
        'Fi lẹ́tà ránṣẹ́ lórí WhatsApp tàbí ṣí i nínú Complaint Record.'
      ],
      rights: 'DisCo gbọ́dọ̀ fún ọ ní ìkìlọ̀ kíkọ ọjọ́ iṣẹ́ 10 (Sections 11–12), kò lè gé iná rẹ nítorí gbèsè aládùúgbò tàbí bill tí ẹ̀ ń jiyàn lé (Section 13), ó sì gbọ́dọ̀ dá iná padà láàárín wákàtí 48 lẹ́yìn ìsanwó (Section 17).'
    },
    '/meter-trouble.html': {
      title: 'Ìtọ́sọ́nà Yorùbá: Ìṣòro míítà prepaid àti gbèsè ayálégbé àtijọ́',
      intro: 'Mọ àwọn ẹ̀tọ́ rẹ tí token bá kọ̀, míítà bá wọ tamper mode, míítà bá bàjẹ́ tàbí gbèsè ẹni tẹ́lẹ̀ wà lórí rẹ̀.',
      steps: [
        'Yan ìṣòro míítà tí o ń dojú kọ.',
        'Yan ìpínlẹ̀, DisCo àti iye ọjọ́ tí o ti fi tó wọn létí.',
        'Tẹ̀lé àwọn ìgbésẹ̀ náà láì tẹ nọ́mbà míítà tàbí token rẹ síbí.',
        'Fi ìbéèrè kíkọ ránṣẹ́ lórí WhatsApp tàbí Complaint Record.'
      ],
      rights: 'Má san owó ọwọ́ láìsí ìwé-ẹ̀rí DisCo fún tamper tàbí yíyọ gbèsè. Ya fọ́tò units tó kù kí wọ́n tó yọ míítà àtijọ́.'
    },
    '/money-flow.html': {
      title: 'Ìtọ́sọ́nà Yorùbá: Níbo ni owó iná mànàmáná ń lọ?',
      intro: 'Àwòrán yìí ń tọpa gbogbo bílíọ̀nù náírà láti ilé-iṣẹ́ agbára iná dé ọwọ́ DisCo, ó sì fi bí iná ṣe ń ṣòfò, owó tí a gbà, àti ìrànwọ́ ìjọba hàn.',
      steps: [
        'Yan ilé-iṣẹ́ DisCo rẹ (bíi Eko, Ikeja, Abuja, Kano tàbí Kaduna) àti ìdámẹ́rin ọdún láti 2025 Q1 dé 2026 Q2.',
        'Yí padà láàárín owó Náírà (₦ billion) àti agbára iná (GWh).',
        'Tẹ ìlà tàbí àpótí èyíkéyìí láti rí ojú-ìwé ìròyìn NERC gangan.',
        'Lo “What-If policy sandbox” láti dán ipa pínpín míítà, dídín àdánù kù àti ìyípadà owó iná wò.'
      ],
      rights: 'Gbogbo nọ́mbà gidi wá tààrà láti ìròyìn NERC. Owó tó kù lẹ́yìn sísan NBET àti MO kì í ṣe èrè tààrà fún DisCo.'
    },
    '/shared-meter.html': {
      title: 'Ìtọ́sọ́nà Yorùbá: Bí a ṣe ń pín owó míítà àjọlò ní tọ̀nà',
      intro: 'Tí ilé tàbí ṣọ́ọ̀bù méjì tàbí jù bẹ́ẹ̀ lọ bá ń lo míítà kan, irinṣẹ́ yìí máa pín owó iná pẹ̀lú kíkà míítà kékeré tàbí ìpín àdéhùn, ó sì fi èyí tí kò ṣe kedere hàn.',
      steps: [
        'Tẹ ọjọ́ tí owó náà bo, gbogbo owó tí ẹ san, àti iye owó tó jẹ́ ti iná nìkan.',
        'Yan bóyá ẹ ní kíkà míítà kékeré (opening àti closing kWh) tàbí ìpín àdéhùn (%).',
        'Fi orúkọ ilé kọ̀ọ̀kan sí i (bíi Flat 1, Upstairs, BQ — má fi orúkọ ènìyàn sí i) kí o tẹ kíkà míítà.',
        'Fipamọ́ sórí fóònù rẹ kí o lè tẹ “Start next month” ní oṣù tó ń bọ̀ láti gbé closing di opening.'
      ],
      rights: 'Olùgbé kọ̀ọ̀kan ní ẹ̀tọ́ láti rí ìwé-ẹ̀rí DisCo gidi kí ó tó san owó àjọpín. Ìyàtọ̀ tàbí gbèsè á hàn lọ́tọ̀.'
    },
    '/before-you-rent.html': {
      title: 'Ìtọ́sọ́nà Yorùbá: Ìbéèrè iná mànàmáná kí o tó san owó ilé',
      intro: 'Ṣe àfiwé ètò iná àti owó jẹ́nẹ́rétọ̀ fún ilé tàbí ṣọ́ọ̀bù méjì kí o tó san owó ilé, láì tẹ àdírẹ́sì gidi.',
      steps: [
        'Yí padà láàárín Property A àti Property B nígbà tí o bá ń yẹ ilé wò.',
        'Kọ bóyá ilé náà ní míítà tirẹ̀, ẹni tó ń rí iye units, àti bóyá wọ́n fi ìwé-ẹ̀rí iná tuntun hàn ọ́.',
        'Tẹ owó jẹ́nẹ́rétọ̀ tàbí service charge àti iye wákàtí iná NEPA tí wọ́n sọ.',
        'Da àwọn ìbéèrè tó ṣẹ́kù kọ tàbí fi ránṣẹ́ sí onílé lórí WhatsApp kí o tó fọwọ́ sí ìwé.'
      ],
      rights: 'Lábẹ́ òfin NERC, gbèsè olùgbé àtijọ́ kò gbọdọ̀ di ti olùgbé tuntun láìsí àlàyé. Ní ìwé-ẹ̀rí àti àdéhùn iná ní àkọsílẹ̀.'
    },
    '/service-window.html': {
      title: 'Ìtọ́sọ́nà Yorùbá: Ṣètò agbára iná fún àkókò iṣẹ́ ṣọ́ọ̀bù rẹ',
      intro: 'Ṣe àfiwé iná NEPA, jẹ́nẹ́rétọ̀ epo bẹntiróòlù, díísẹ́lì, àti sóólà pẹ̀lú bátìrì fún àwọn wákàtí tí ṣọ́ọ̀bù rẹ ń ṣiṣẹ́.',
      steps: [
        'Tẹ “Edit appliances” láti yan wákàtí ṣíṣí àti títì ṣọ́ọ̀bù rẹ àti àwọn ẹ̀rọ rẹ.',
        'Fi ẹ̀rọ mìíràn kún un (bíi ẹ̀rọ ìránṣọ, ayọ̀nù tàbí fírísà) pẹ̀lú watts àti wákàtí.',
        'Wo irú orísun iná tó bo gbogbo wákàtí iṣẹ́ rẹ àti iye owó ojoojúmọ́.',
        'Gbé ètò rẹ lọ tààrà sí “Compare solar quotes” tàbí “Electricity cost per sale”.'
      ],
      rights: 'Mímọ iye agbára tí ṣọ́ọ̀bù rẹ ń lò gan-an máa dáàbò bò ọ́ kúrò lọ́wọ́ ríra inverter kékeré tàbí jẹ́nẹ́rétọ̀ tó ń jẹ epo jù.'
    },
    '/cost-per-sale.html': {
      title: 'Ìtọ́sọ́nà Yorùbá: Èló ni owó iná lórí ọjà kọ̀ọ̀kan tí o tà?',
      intro: 'Pín gbogbo owó iná tàbí epo tí o ná lórí iṣẹ́ kan sí iye irun gígé, àpò yìnyín tàbí ọjà tí o tà.',
      steps: [
        'Yan irú iṣẹ́ rẹ (onírun, olùyìnyín tàbí ọjà mìíràn) kí o tẹ gbogbo owó iná fún àkókò iṣẹ́ náà.',
        'Tẹ iye ọjà tàbí iṣẹ́ tí o ṣe jáde ní àkókò kan náà.',
        'Tí ọjà kan bá bàjẹ́ tàbí yìnyín bá yọ́ nítorí àìsí iná, tẹ iye yẹn lọ́tọ̀.',
        'Wo iye náírà iná lórí ọjà kọ̀ọ̀kan tó ṣeé tà kí o lè fi iye títọ́ tà á.'
      ],
      rights: 'Pípa ọjà tó bàjẹ́ mọ́ lọ́tọ̀ máa fi iye gidi tí àìsí iná ń náni hàn ọ́ nígbà tí o bá ń ṣe àfiwé jẹ́nẹ́rétọ̀ àti sóólà.'
    },
    '/solar-quotes.html': {
      title: 'Ìtọ́sọ́nà Yorùbá: Ṣe àfiwé ìwé iye owó sóólà méjì',
      intro: 'Ṣàyẹ̀wò ìwé iye owó sóólà méjì láti mọ agbára inverter gidi (kW) àti agbára bátìrì tó ṣeé lò (kWh AC) kí o tó sanwó.',
      steps: [
        'Tẹ àwọn wákàtí tí o nílò iná àti gbogbo agbára ẹ̀rọ rẹ ní kW (tàbí gbé e wá láti Household Power / Shop Planner).',
        'Tẹ agbára pánẹ́lì (kWp), continuous kW (tàbí kVA), bátìrì (kWh), àti iye owó lórí ìwé kọ̀ọ̀kan.',
        'Yan bóyá bátìrì náà jẹ́ nominal DC, usable DC, tàbí usable AC — fi èyí tí kò sí sílẹ̀ lófo.',
        'Da àwọn ìbéèrè mẹ́ta fún olùṣètò kọ̀ọ̀kan kọ kí o bi wọ́n kí o tó sanwó àkọ́kọ́.'
      ],
      rights: 'Má sanwó sóólà lórí kVA nìkan tàbí ìlérí ẹnu. Béèrè fún continuous kW, usable kWh, àti ìwé ìdánilójú (warranty) ní àkọsílẹ̀.'
    }
  },
  ig: {
    '/receipt-check.html': {
      title: 'Ntụziaka Igbo: Lelee akwụkwọ ịzụta ọkụ (Prepaid Receipt)',
      intro: 'Ngwaọrụ a na-enyere gị aka ịhụ otú DisCo si kesaa ego ị kwụrụ maka ọkụ prepaid, n’etinyeghị nọmba mita ma ọ bụ token gị.',
      steps: [
        'Họrọ steeti gị na ụlọ ọrụ ọkụ (DisCo) dị n’akwụkwọ nnata gị.',
        'Tinye kpọmkwem ego ị kwụrụ maka ọkụ (ewepụla ụgwọ POS ma ọ bụ ụlọ akụ) na kWh e nyere gị.',
        'Tinye ụbọchị ị zụtara ya ka ị hụ ọnụ ahịa Band A–E nke NERC kwadoro.',
        'Tinye VAT ma ọ bụ ego ụgwọ e wepụrụ ma ọ bụrụ na ọ dị n’akwụkwọ ahụ; ma ọ dịghị, hapụ ya n’efu.'
      ],
      rights: 'Ọ bụrụ na units e nyere gị pere mpe karịa ego gị, pịa “Start a complaint record” iji zipu mkpesa edere ede. Nọmba iwu NERC ga-anọ n’asụsụ Bekee.'
    },
    '/estimated-bill.html': {
      title: 'Ntụziaka Igbo: Bill amụma gị ọ karịrị oke NERC?',
      intro: 'Ọ bụrụ na i nweghị mita, DisCo enweghị ikike ịgụ gị kWh ọ bụla masịrị ha. NERC na-ebipụta oke kWh (monthly energy cap) maka feeder ọ bụla kwa ọnwa.',
      steps: [
        'Họrọ steeti gị na DisCo gị.',
        'Tinye aha feeder dị na bill gị ma ọ bụ họrọ business unit gị.',
        'Tinye naanị kWh nke ọnwa ahụ — etinyela ụgwọ ochie.',
        'Pịa “Check the bill” ma ọ bụ jiri ngụkọ ọtụtụ ọnwa n’okpuru gbakọọ ego a na-anapụ gị n’ụzọ gabigara oke.'
      ],
      rights: 'N’okpuru NERC Customer Protection Regulations 2023 (Sections 35, 36, 42 na 43), ọ bụrụ na bill karịrị cap, DisCo ga-enyocha ya ma weghachi ego gabigara oke n’ọnwa na-abịa. Mgbe a na-enyocha ya, ị ga-akwụ naanị nkezi bill ọnwa 12 gara aga.'
    },
    '/supply-diary.html': {
      title: 'Ntụziaka Igbo: Ị na-enweta awa ọkụ Band gị kwere nkwa?',
      intro: 'Band ọ bụla nwere opekempe awa ọkụ kwa ụbọchị: Band A (awa 20), Band B (16), Band C (12), Band D (8), Band E (4).',
      steps: [
        'Mgbe ọ bụla ọkụ batara, pịa “Light is on now”; mgbe ọ pụrụ, pịa “Light is off now”. Ihe niile na-anọ na ekwentị gị naanị.',
        'Họrọ Band gị, steeti gị na DisCo gị.',
        'Ọ bụrụ na i chezọrọ, tinye oge gara aga ma ọ bụ ngụkọta awa nke ụbọchị ahụ.',
        'Lelee akara ụbọchị 7 n’usoro nke Band A na oke 90% kwa ọnwa tupu izipu mkpesa.'
      ],
      rights: 'N’okpuru iwu NERC, ọ bụrụ na feeder Band A erughị awa 20 ruo ụbọchị 7 n’usoro, a ga-ewetu ya na Band dị ala. Order NERC/2023/003 nyere Bands A–D ikike nkwụghachi ma ọ bụrụ na ọkụ erughị 90% n’ọnwa.'
    },
    '/complaint-record.html': {
      title: 'Ntụziaka Igbo: Otú e si ede akwụkwọ mkpesa ọkụ',
      intro: 'Mkpesa edere ede nwere ụbọchị na nọmba ntụaka (complaint reference) ka okwu ọnụ ike.',
      steps: [
        'Họrọ steeti na DisCo gị. Etinyela nọmba mita, token ma ọ bụ nọmba ekwentị gị ebe a.',
        'Dee ihe ị chọrọ ka ha kọwaa ma ọ bụ dozie, yana ego a na-arụ ụka maka ya.',
        'Buru ụzọ kọọrọ customer care nke DisCo ma nweta nọmba mkpesa, wee dee ya ebe a.',
        'Jiri WhatsApp ma ọ bụ “Formal Petition” ma ọ bụrụ na ụbọchị ọrụ 15 ma ọ bụ ụbọchị 30 agafee n’edozighị ya.'
      ],
      rights: 'N’okpuru NERC CPR 2023 (Section 43), DisCo nwere ụbọchị ọrụ 15 (kachasị ụbọchị 30) idozi mkpesa. Mgbe ụbọchị 30 gachara, kpọga akwụkwọ mkpesa gị na NERC Forum Office ma ọ bụ ụlọ ọrụ nlekọta ọkụ steeti gị.'
    },
    '/feeder-finder.html': {
      title: 'Ntụziaka Igbo: Chọta feeder, cap na ọnụ ahịa ọkụ gị',
      intro: 'Chọọ aha ebe obibi ma ọ bụ feeder gị n’ime DisCos 11 niile iji hụ cap kwa ọnwa na ọnụ ahịa Band A–E.',
      steps: [
        'Họrọ steeti ma ọ bụ DisCo, ma ọ bụ tinye akụkụ aha feeder gị.',
        'Pịa feeder gị ka ị hụ oke kWh na ọnụ ahịa Band A–E.',
        'Tụlee ọnụ ahịa steeti (dịka Enugu EERC) na nke NERC ebe ọ dị.',
        'Jiri bọtịnụ dị n’okpuru mepee Estimated Bill ma ọ bụ Receipt Check ozugbo.'
      ],
      rights: 'Iwu NERC kwuru na bill gị ga-egosipụta aha feeder na Band gị.'
    },
    '/get-a-meter.html': {
      title: 'Ntụziaka Igbo: Mita efu (MAF) na mita a kwụrụ ụgwọ (MAP)',
      intro: 'Lelee ma Band gị ruru eru maka mita MAF efu ma ọ bụ MAP, ma gụọ ụbọchị ọrụ 10 maka itinye mita.',
      steps: [
        'Họrọ steeti, DisCo na Band gị.',
        'Họrọ MAF (efu) ma ọ bụ MAP (a kwụrụ ụgwọ).',
        'Ọ bụrụ na ị kwụrụ ụgwọ MAP, tinye ụbọchị ị kwụrụ ya iji gụọ ụbọchị ọrụ 10.',
        'Ọ bụrụ na mmadụ rịọ gị ego maka MAF efu ma ọ bụ kwụọ gị karịa ọnụ ahịa e bipụtara, pịa “Open in complaint record”.'
      ],
      rights: 'N’okpuru Order NERC/2026/121, mita MAF bụ efu 100% (“NOT FOR SALE”). A ga-etinye mita MAP a kwụrụ ụgwọ n’ime ụbọchị ọrụ 10.'
    },
    '/household-power.html': {
      title: 'Ntụziaka Igbo: Lelee ike solar na generator tupu ịzụta',
      intro: 'Ọtụtụ solar na-anyụ n’ihi na borehole pump, freezer na AC na-adọrọ ike okpukpu 2.5 ruo 3.5 mgbe ha na-amalite.',
      steps: [
        'Tinye ngwaọrụ ụlọ gị na awa ole ị na-eji ha kwa ụbọchị.',
        'Họrọ kVA inverter na ụdị batrị.',
        'Hazie awa ọkụ NEPA na ọnụ ahịa mmanụ petrol ma ọ bụ diesel.',
        'Lelee ịdọ aka ná ntị surge ma tụlee ụgwọ mmanụ kwa ọnwa na ọnụ ahịa solar.'
      ],
      rights: 'Rịọ onye na-etinye solar ka o nye gị nyocha load na akwụkwọ nkwa batrị edere ede tupu ị kwụọ ụgwọ.'
    },
    '/disconnection-check.html': {
      title: 'Ntụziaka Igbo: E bepụrụ ọkụ gị n’ụzọ megidere iwu?',
      intro: 'Lelee ma mbepụ ọkụ ma ọ bụ igbu oge ijikọta ọkụ gị mebiri NERC Customer Protection Regulations 2023 (Sections 11–18).',
      steps: [
        'Họrọ steeti na DisCo gị, wee kaa akara ihe niile mere.',
        'Tinye ụbọchị ọkwa, ụbọchị mbepụ ma ọ bụ ụbọchị ịkwụ ụgwọ ma ọ bụrụ na i nwere ha.',
        'Pịa “Check my disconnection rights” ka ị hụ iwu e mebiri.',
        'Zipu arịrịọ edere ede site na WhatsApp ma ọ bụ Complaint Record.'
      ],
      rights: 'DisCo ga-enye gị ọkwa edere ede nke opekata mpe ụbọchị ọrụ 10 (Sections 11–12), enweghị ike ibepụ ọkụ gị n’ihi ụgwọ ndị agbata obi ma ọ bụ bill a na-arụ ụka (Section 13), ma ga-ejikọta ọkụ n’ime awa 48 mgbe ị kwụsịrị ụgwọ (Section 17).'
    },
    '/meter-trouble.html': {
      title: 'Ntụziaka Igbo: Nsogbu mita prepaid na ụgwọ onye bi mgbe gara aga',
      intro: 'Mara ikike gị mgbe token jụrụ, mita banyere tamper mode, mita mebiri, ma ọ bụ ụgwọ onye bi tupu gị pụtara na mita gị.',
      steps: [
        'Họrọ nsogbu mita ị na-eche ihu.',
        'Họrọ steeti, DisCo na ụbọchị ole gafere kemgbe ị kọrọ ya.',
        'Soro nzọụkwụ nyocha n’etinyeghị nọmba mita ma ọ bụ token gị ebe a.',
        'Zipu arịrịọ edere ede site na WhatsApp ma ọ bụ Complaint Record.'
      ],
      rights: 'Ekwela ịkwụ ego n’aka n’enweghị akwụkwọ nnata DisCo maka tamper ma ọ bụ iwepụ ụgwọ. See foto units fọdụrụ tupu e wepụ mita ochie.'
    },
    '/money-flow.html': {
      title: 'Ntụziaka Igbo: Ebee ka ego ọkụ eletrik na-aga?',
      intro: 'Chaatị a na-esochi ijeri naira ọ bụla site n’ụlọ ọrụ mmepụta ọkụ ruo n’aka DisCo, na-egosi mfu ọkụ, ego a na-anataghị, na enyemaka gọọmentị.',
      steps: [
        'Họrọ DisCo (dịka Enugu, Eko, Ikeja, Abuja ma ọ bụ Kaduna) na nkeji iri na abụọ site na 2025 Q1 ruo 2026 Q2.',
        'Gbanwee n’etiti ego Naira (₦ billion) na ike ọkụ (GWh).',
        'Pịa akara ma ọ bụ eriri ọ bụla iji hụ kpọmkwem ibe akụkọ NERC ebe ọnụ ọgụgụ ahụ si bịa.',
        'Jiri “What-If policy sandbox” nwalee mmetụta itinye mita, ibelata mfu ọkụ na mgbanwe ọnụ ahịa.'
      ],
      rights: 'Ọnụ ọgụgụ niile a kwadoro sitere kpọmkwem n’akụkọ NERC. Ego fọdụrụ mgbe e kwụsịrị NBET na MO abụghị uru DisCo kpọmkwem.'
    },
    '/shared-meter.html': {
      title: 'Ntụziaka Igbo: Otu e si ekewa ụgwọ mita jikọtara ọnụ n’ụzọ ziri ezi',
      intro: 'Ọ bụrụ na ụlọ ma ọ bụ ụlọ ahịa abụọ ma ọ bụ karịa na-eji otu mita, ngwaọrụ a na-ekewa ụgwọ ọkụ site na submeter ma ọ bụ nkwekọrịta pasentị.',
      steps: [
        'Tinye ụbọchị ụgwọ ahụ kpuchiri, mkpokọta ego e kwụrụ, na ego nke bụ maka ọkụ naanị.',
        'Họrọ ma ị ga-eji ọnụọgụ submeter (opening na closing kWh) ma ọ bụ nkwekọrịta pasentị.',
        'Tinye aha ụlọ nke ọ bụla (dịka Flat 1, Upstairs, BQ — etinyela aha mmadụ) na ọnụọgụ mita.',
        'Chekwaa ya n’ekwentị gị ka ị pịa “Start next month” n’ọnwa na-abịa iji mee closing bụrụ opening.'
      ],
      rights: 'Onye obibi ọ bụla nwere ikike ịhụ akwụkwọ nnata DisCo tupu ọ kwụọ ụgwọ jikọtara ọnụ. Ego ọ bụla a na-akọwaghị ga-apụta iche.'
    },
    '/before-you-rent.html': {
      title: 'Ntụziaka Igbo: Ajụjụ ọkụ eletrik tupu ị kwụọ ụgwọ ụlọ',
      intro: 'Tụlee nhazi ọkụ na ụgwọ jenareto nke ụlọ ma ọ bụ ụlọ ahịa abụọ tupu ị kwụọ ụgwọ ụlọ, n’etinyeghị adreesị gị.',
      steps: [
        'Gbanwee n’etiti Property A na Property B mgbe ị na-elele ụlọ abụọ ahụ.',
        'Detuo ma ụlọ ahụ nwere mita nke ya, onye na-enyocha units, na ma e gosiri gị akwụkwọ ụgwọ ọhụrụ.',
        'Tinye ụgwọ jenareto ma ọ bụ service charge na awa ọkụ NEPA ha kwuru.',
        'Detuo ma ọ bụ ziga ajụjụ ndị fọdụrụ na WhatsApp nye onye nwe ụlọ tupu ị banye nkwekọrịta.'
      ],
      rights: 'N’okpuru iwu NERC, ụgwọ onye biara mbụ ekwesịghị ịgafe n’aka onye ọhụrụ n’amaghị ama. Rịọ akwụkwọ ụgwọ ọhụrụ n’edemede.'
    },
    '/service-window.html': {
      title: 'Ntụziaka Igbo: Hazie ọkụ maka awa ọrụ ụlọ ahịa gị',
      intro: 'Tụlee ọkụ NEPA, jenareto mmanụ ụgbọala, diesel, na solar nwere batrị maka awa ụlọ ahịa gị na-arụ ọrụ.',
      steps: [
        'Pịa “Edit appliances” iji họrọ awa ị na-emeghe na imechi ụlọ ahịa gị na ngwaọrụ gị.',
        'Tinye ngwaọrụ ndị ọzọ (dịka ígwè akwa, ígwè ikpo akwa ma ọ bụ friza) na watts na awa ha.',
        'Hụ ebe ike ọkụ nke ga-ekpuchi awa ọrụ gị niile yana ụgwọ kwa ụbọchị.',
        'Buga atụmatụ gị ozugbo na “Compare solar quotes” ma ọ bụ “Electricity cost per sale”.'
      ],
      rights: 'Ịmara kpọmkwem ike ọkụ ụlọ ahịa gị chọrọ na-echebe gị ịzụta obere inverter ma ọ bụ jenareto na-eri mmanụ karịrị akarị.'
    },
    '/cost-per-sale.html': {
      title: 'Ntụziaka Igbo: Ego ole ka ọkụ na-agbakwunye n’otu ngwaahịa?',
      intro: 'Kewaa mkpokọta ego ị mefuru n’ọkụ ma ọ bụ mmanụ jenareto n’otu oge ọrụ site n’ọnụọgụ ngwaahịa ma ọ bụ ọrụ ị rere.',
      steps: [
        'Họrọ ụdị azụmahịa gị (onye na-akpụ isi, onye na-ere ice, ma ọ bụ ngwaahịa ọzọ) ma tinye ụgwọ ọkụ.',
        'Tinye ọnụọgụ ngwaahịa ma ọ bụ ọrụ ị rụpụtara n’otu oge ọrụ ahụ.',
        'Ọ bụrụ na ngwaahịa mebiri ma ọ bụ ice gbazere n’ihi enweghị ọkụ, tinye ọnụọgụ ahụ iche.',
        'Lee kpọmkwem ego ọkụ dị n’otu ngwaahịa a ga-ere ka ị ghara ire n’efu.'
      ],
      rights: 'Idebe ngwaahịa mebiri emebi iche na-enyere gị aka ịhụ ezigbo ọnụ ahịa nkwụsị ọkụ mgbe ị na-atụle solar ma ọ bụ jenareto.'
    },
    '/solar-quotes.html': {
      title: 'Ntụziaka Igbo: Tụlee akwụkwọ ọnụ ahịa solar abụọ',
      intro: 'Tụlee akwụkwọ ọnụ ahịa solar abụọ iji hụ ezigbo ike inverter (kW) na ike batrị a ga-eji arụ ọrụ (kWh AC) tupu ị kwụọ ụgwọ.',
      steps: [
        'Tinye awa ị chọrọ ọkụ batrị na mkpokọta ike ngwaọrụ gị na kW (ma ọ bụ bubata ya site na Household Power / Shop Planner).',
        'Tinye ike panels (kWp), continuous kW (ma ọ bụ kVA), ike batrị (kWh), na ọnụ ahịa dị n’akwụkwọ nke ọ bụla.',
        'Họrọ ma ọnụọgụ batrị bụ nominal DC, usable DC, ma ọ bụ usable AC — hapụ ihe na-adịghị n’efu.',
        'Detuo ajụjụ atọ dị mkpa maka onye na-etinye solar nke ọ bụla tupu ị kwụọ ego.'
      ],
      rights: 'Ekwela ịkwụ ụgwọ solar dabere na kVA naanị ma ọ bụ nkwa ọnụ. Rịọ continuous kW, usable kWh, na akwụkwọ ikike (warranty) n’edemede.'
    }
  }
});

export const languageGuides = Object.freeze({
  pcm: pidginGuides,
  ha: regionalGuides.ha,
  yo: regionalGuides.yo,
  ig: regionalGuides.ig,
});

export function guideForPath(pathname) {
  return Object.hasOwn(pidginGuides, pathname) ? pidginGuides[pathname] : null;
}

export function guideForPathAndLanguage(pathname, lang = 'pcm') {
  const table = Object.hasOwn(languageGuides, lang) ? languageGuides[lang] : pidginGuides;
  return Object.hasOwn(table, pathname) ? table[pathname] : guideForPath(pathname);
}

export function guideWhatsappText(pathname, lang = 'pcm', pageUrl = '') {
  const guide = guideForPathAndLanguage(pathname, lang);
  if (!guide) return '';
  const lines = [
    '*' + guide.title + '*',
    '',
    guide.intro,
    '',
    ...guide.steps.map((step, i) => (i + 1) + '. ' + step),
    '',
    '*Your rights:* ' + guide.rights,
    pageUrl ? '\nOpen tool: ' + pageUrl : '',
  ].filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''));
  return lines.join('\n');
}

function mountGuide() {
  if (typeof document === 'undefined' || typeof location === 'undefined') return;
  if (!guideForPath(location.pathname)) return;
  const main = document.querySelector('main');
  const header = main?.querySelector('header, .receipt-head');
  if (!main || !header || document.getElementById('pidgin-guide-bar')) return;

  let open = false;
  let lang = 'pcm';
  try { open = localStorage.getItem(storageKey) === '1'; } catch {}
  try {
    const saved = localStorage.getItem(languageKey);
    if (saved && Object.hasOwn(languageGuides, saved)) lang = saved;
  } catch {}

  const bar = document.createElement('section');
  bar.id = 'pidgin-guide-bar';
  bar.className = 'pidgin-guide-bar';
  bar.setAttribute('aria-label', 'Plain-language guide in Nigerian languages');

  const controls = document.createElement('div');
  controls.className = 'pidgin-guide-controls';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.id = 'pidgin-guide-toggle';
  toggle.className = 'pidgin-guide-toggle';
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-controls', 'pidgin-guide-panel');

  const pickerWrap = document.createElement('div');
  pickerWrap.className = 'pidgin-lang-picker';
  pickerWrap.setAttribute('role', 'group');
  pickerWrap.setAttribute('aria-label', 'Choose guide language');
  const langButtons = [];
  for (const item of supportedLanguages) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pidgin-lang-btn';
    btn.dataset.lang = item.code;
    btn.textContent = item.native;
    btn.addEventListener('click', () => {
      lang = item.code;
      open = true;
      try {
        localStorage.setItem(languageKey, lang);
        localStorage.setItem(storageKey, '1');
      } catch {}
      sync();
    });
    langButtons.push(btn);
    pickerWrap.append(btn);
  }

  const badge = document.createElement('span');
  badge.className = 'pidgin-guide-badge';
  badge.textContent = 'Plain-language guide · Pidgin, Hausa, Yorùbá, Igbo (formal NERC citations remain in English)';
  controls.append(toggle, pickerWrap, badge);

  const panel = document.createElement('div');
  panel.id = 'pidgin-guide-panel';
  panel.className = 'pidgin-guide-panel';
  panel.hidden = !open;

  const h2 = document.createElement('h2');
  const intro = document.createElement('p');
  const list = document.createElement('ol');
  const rights = document.createElement('p');
  rights.className = 'pidgin-guide-rights';
  const shareRow = document.createElement('p');
  shareRow.className = 'pidgin-guide-share';
  const waLink = document.createElement('a');
  waLink.id = 'pidgin-guide-whatsapp';
  waLink.className = 'pidgin-wa-link';
  waLink.target = '_blank';
  waLink.rel = 'noopener';
  shareRow.append(waLink);
  panel.append(h2, intro, list, rights, shareRow);

  const sync = () => {
    const guide = guideForPathAndLanguage(location.pathname, lang);
    const activeInfo = supportedLanguages.find(item => item.code === lang) || supportedLanguages[0];
    bar.dataset.open = open ? 'true' : 'false';
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Hide ' + activeInfo.label + ' guide' : 'Plain-language guide: Pidgin · Hausa · Yorùbá · Igbo';
    pickerWrap.hidden = !open;
    badge.hidden = !open;
    panel.hidden = !open;
    panel.lang = activeInfo.code;
    for (const btn of langButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang));
    }
    if (guide) {
      h2.textContent = guide.title;
      intro.textContent = guide.intro;
      list.replaceChildren();
      for (const step of guide.steps) {
        const li = document.createElement('li');
        li.textContent = step;
        list.append(li);
      }
      rights.replaceChildren();
      const strong = document.createElement('strong');
      strong.textContent = 'Your rights: ';
      rights.append(strong, guide.rights);
      const msg = guideWhatsappText(location.pathname, lang, location.origin + location.pathname);
      waLink.href = 'https://wa.me/?text=' + encodeURIComponent(msg);
      waLink.textContent = 'Share ' + activeInfo.native + ' guide on WhatsApp';
    }
  };
  toggle.addEventListener('click', () => {
    open = !open;
    try { localStorage.setItem(storageKey, open ? '1' : '0'); } catch {}
    sync();
  });
  sync();

  bar.append(controls, panel);
  header.insertAdjacentElement('afterend', bar);
}

mountGuide();
