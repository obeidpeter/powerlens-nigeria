# Electricity school · five classroom and newsroom investigations

## 1. Follow the unit, then follow the naira

Ask two learners to trace the energy path and the settlement path separately. Have them describe where a meter changes information, where network losses reduce electricity received, and where unpaid invoices reduce cash. Use the 3D generic scene to talk about assets. Open the money lesson to see the September 2026 national DisCo figures.

Use a calculator to divide ₦270.49bn billed by ₦341.05bn of received value, then ₦222.86bn collected by ₦270.49bn billed. The rates are 79.31% and 82.39% respectively. Their product is roughly 65.35%. This product describes cash collected relative to received energy value using these rounded monthly amounts. NERC publishes a separate revenue recovery measure with its own definition. Do not substitute the product for that measure. Monthly totals can include payments of old bills. Ask what additional reconciliation would identify which invoices remain unpaid.

## 2. Examine the protected block

In the tariff model choose 120 kWh, a 50 kWh block, ₦40 protected tariff, ₦100 retail tariff, ₦10 levy and ₦150 cost per unit. The bill is ₦9,700 and the public contribution due is ₦8,300. Pay 50% of the public contribution and collect 80% of the bill. Total cash received is ₦11,910 and the remaining gap is ₦6,090. Dividing households sharing one meter across separate simulated accounts changes the total protected units. Discuss how to check eligibility and service obligations before a real policy decision.

## 3. Locate the limiting stage

In the national reform model enter 100 MW of available gas capacity, 100% fuel availability, zero other generation and zero new renewable capacity. Set the network delivery ceiling to 80 MW, grid spend to zero and physical losses to zero. The system delivers 0.7008 TWh in the year. Now set grid investment to ₦40bn and assume 1 extra deliverable MW per ₦bn. Delivery rises to 0.876 TWh. Reduce fuel availability to 50% and retest. Ask why building more network alone cannot increase this scenario’s current delivered energy. The gain per naira is an assumed input, so a real funding decision would need project-specific engineering and procurement evidence.

## 4. Measure a market stall

Choose one use such as lighting, a fan or refrigeration. Record its average power and operating hours, and identify when an outage would truly interrupt work. How much contribution would be lost per hour after accounting for costs saved and work deferred? Starting with the SME simulator, set the upgrade cost and backup hours from two quotes. Test lost contribution at half and twice the first estimate. Keep energy cash expense separate from economic loss. A freezer’s starting surge and stock spoilage need further data outside the calculator.

## 5. Compare solar payback methods

In the solar calculator set 5 kWh daily load, five equivalent peak sun hours, performance and matched-load shares of 100%, zero battery share and ₦100,000/kWp. Assume ₦100 per displaced kWh, no annual operating cost and no financing cost. The array is 1 kWp and the gross annual saving is ₦182,500. Over ten years the example has a net present value of ₦1,725,000. Now restore battery losses and replacement cost. Inspect the cumulative cash flow at a replacement year. The result is a screening exercise with constant prices and one repeated average day. Hourly and seasonal demand, shading and measured resource data are prerequisites for a design quote.

## Acceptance and limitations

The automated suite checks all seven default scenarios, bounded and invalid inputs, zero and negligible finance rates, nonpositive payback, correct loss ordering, receipt and obligation reconciliation, 37 selectable state labels, no extrapolation of a state’s observed baseline and the eight lesson entry points. It checks independent known answers for annual energy, household fuel, incremental SME economics, battery losses and annual grant support. Run the suite from the repository root with `node --test models/test-models.mjs`. JavaScript syntax checks cover each UI module.

For browser acceptance, open each deep link on desktop and mobile. Change an input, reset it, download a scenario and follow a copied URL. Check the interactive chart with a keyboard. Toggle to 3D and rotate the lesson model, then return to 2D. The animation has no automatic playback, can be paused and stops after 15 seconds. The no-script text edition includes the lessons and worked calculations. Local numerical and route checks do not independently certify cross-browser performance or WCAG compliance.
