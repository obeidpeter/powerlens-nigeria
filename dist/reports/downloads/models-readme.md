# Models and electricity education

The working public entry points are `/models.html` and `/learn.html`. The calculator runs locally in a standards-based browser and supports an exportable JSON scenario and a shareable URL. The education centre presents eight accessible lessons, a rotatable generic 3D scene, an interactive financial-flow diagram, four editable energy and billing worked examples, an illustrative supply and demand balance and service-band charts.

## Files and maintenance

| File | Responsibility |
|---|---|
| `dist/model-engine.mjs` | Input specifications, validation, numerical models, source links and limitations. Exports `models`, `defaults` and `evaluate`. |
| `dist/models-ui.mjs` | User inputs, comparison with the original baseline, responsive result charts, solar cash-flow curve, exports and shareable URLs. |
| `dist/models.html` | Public calculator route and seven direct model links. |
| `dist/lesson-data.mjs` | Versioned lesson text and citations. |
| `dist/learn-ui.mjs` | Accessible interactive teaching features, observed DisCo flow and generic rotated geometry. |
| `dist/learn.html` | Public education route, glossary, and eight direct lesson links. |
| `dist/model-pages.css` | Mobile and desktop layouts for both routes. |
| `dist/data/model-methods.md` | Downloadable equations, inputs, worked results, scope and source explanations. |
| `dist/data/electricity-lessons.md` | Downloadable text edition of the lessons. |
| `models/teaching-and-validation.md` | Classroom investigations, model acceptance checks and interpretation guidance. |
| `models/evidence.csv` | Source register for all lessons and background concepts. |
| `models/build-handbooks.mjs` | Rebuild both handbooks from versioned data. |
| `models/test-models.mjs` | Closed-form numerical tests, boundary cases, input validation and navigation coverage. |

## Updating and testing

From the project root, run `node --test models/test-models.mjs` after a model change. Run `node models/build-handbooks.mjs` to regenerate the plain-text editions. Numeric inputs accept finite values within the displayed interval. Percentages use 0–100. The engine converts percentages to fractions exactly once. For rates subject to compounding, the zero-rate limit is handled explicitly. The generation calculator caps a target full-year capacity factor at physical availability, avoiding multiplication of two overlapping full-year measures.

The months in the household and business tools are converted to 12 operating months. Generation scenarios use an ordinary 8,760-hour year. State and solar use 365 days. Electricity market volumes are whole-system annual totals. All seven models begin from illustrative assumptions. Any new observed baseline must carry its source, unit, geographic definition and reporting date.

## User privacy and failure handling

Calculation uses no network call and no browser storage. Any scenario URL produced by the copy action includes the edited values and can be opened by its recipient. Scenario inputs are validated on load as well as on edit. Document titles and application-generated numbers are rendered via text nodes. Education illustrations use fixed in-code labels and bounded numeric input. An invalid assumption removes stale results and displays an error. Direct navigation with an unrecognised model falls back to the tariff page. JavaScript-disabled visitors can download the methods and lessons directly.
