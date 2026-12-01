# Nigerian Electricity Atlas

**Edition reviewed 1 December 2026.** The atlas covers 36 states, the Federal Capital Territory and all 774 local government areas or area councils. Open `/atlas.html` for the interactive edition and `/states/` for the lightweight directory. Every jurisdiction has a separate HTML profile. Map links retain the state, evidence layer, comparison states, selected distributor, night-image year and map view. The state evidence panel identifies the selected measure or reported project stage, its source and its geographic limits.

## What the maps measure

| Layer family | Period and geography | How to interpret it |
|---|---|---|
| Household member access | Nigeria MICS 2021, state tables SR.2.1 | The proportion of household members living in a household with electricity. The 2021 national urban/rural figures use different geography. Borno interviews covered seven LGAs. Its district-limited values appear in its profile and are excluded from whole-state comparisons and state-wide colour fills. |
| Interconnected and off-grid dwellings | MICS 2021, state tables | These categories count households. Household size can change the relationship between these shares and the member-based indicator. Four published categories sum to approximately 100% after rounding. |
| National grid connection, recent service and billing | NBS interviews, 19 April–5 May 2024, nine states | Connection uses all sampled dwellings. Recent supply uses connected dwellings. Billing type uses supplied dwellings. Any supply in the past 30 days is a very low service threshold. Do not infer hours, uninterrupted service or a nationwide estimate. |
| Population and density | 2006 census | A historical baseline by state. Density is the census total divided by full-resolution boundary area. A current population projection requires an identified base, growth assumptions and date. |
| Solar resource | Solargis/ESMAP Global Solar Atlas 2.0, 1994–2018 long-term model | State mean of modelled annual kWh per installed kWp for an optimally tilted free-standing plant. Weight valid cell centres by the cosine of latitude. Exclude missing and non-positive values, including coastal gaps. The symbols do not represent an engineering design. |
| Grid-connected generation | NERC Annual Report 2024, table 4.3 | Selected unambiguous state rows covering gas and hydro. Historical installed MW can differ from available MW and metered generation. Show selected names, fuel and installed MW. An omitted host state or plant does not indicate zero generation. |
| Distribution coverage | NERC's November 2026 MAF schedule, 2024 franchise table and Eko operations | A state colour indicates an overlap with a parent operator’s documented area. The scope includes Aba’s ring-fenced licence; Ekiti, Kogi, Niger, Lagos and Ogun illustrate why forcing one operator per state would be misleading. Use provider and regulator notices for local subsidiaries or exact service boundaries. |
| Selected project areas | Public documents dated 2015–26 | Independently sourced state footprints for substation investment, transmission investment, gas development, public-institution solar, community mini-grids, a wind rehabilitation proposal and an industrial hub. The profiles preserve whether evidence is a plan, financing, commissioning or a reported visit. Historical milestones do not establish current operation. |
| State markets | NERC’s May 2026 confirmation list, Q2 2026 report and individual transfer orders | A dated completed transition and an issued transfer order have separate colours. NERC records 16 completed transfers by the end of Q2, including Gombe. Akwa Ibom’s August order is separately identified. Jurisdictions absent from this reviewed evidence are marked unverified. |
| Night-time illumination | NASA Earth Observatory Black Marble 2012 and 2016 global 3 km grayscale composites | Both images use the same native-pixel crop. Switch years in 2D. Brightness can reflect several sources, including gas flaring. Image processing and atmospheric corrections also affect comparison. No access or reliability estimate is derived from these images. |
| Regional terrain | NOAA ETOPO1, 2009 compilation | Download the quarter-degree source subset when requested. Triangulate grid nodes and clip the mesh to state outlines. The 3D view exaggerates height to make broad relief visible. No quantitative local site or line-routing conclusions follow from this coarse surface. |
| Administrative reference | OSGOF/Ehealth/UNCS, OCHA/HDX COD-AB v01 | Source polygons are WGS84. Boundaries were made valid for humanitarian use on 17 April 2019 and reviewed on 30 October 2025. Historical boundaries and electoral constituencies require separate sources. |
| Settlement morphology | GRID3 Nigeria Settlement Extents v4.1, August 2026 | The separately licensed state table measures area represented by mapped settlement blocks. Built-up areas, small settlement areas and hamlets are morphology categories. Blocks crossing the simplified state boundary are excluded. These statistics cannot establish an administrative urban/rural population share. |

## Geographic processing and display

The display simplifies state and local boundaries with OGR’s topology-preserving algorithm at 0.008 and 0.006 degrees respectively, then rounds to four decimals. Processing retains each jurisdiction and each LGA. These polygons are for state-scale exploration. Adjacent independently generalised rings may show slight seams at large zoom. Source area attributes and full-resolution polygons are used for density and solar aggregation. GIS feature names, IDs and source P-codes remain separate from survey labels. The crosswalk normalises Nassarawa/Nasarawa and FCT Abuja. Borno’s qualifier is preserved as a boolean coverage flag in the data.

The 2D atlas uses a local equirectangular projection suited to national comparison. Lightweight SVG rendering requires no external map provider, WebGL or tile token. The optional 3D view rotates around the map centre, applies an oblique projection and extrudes each polygon by the selected observation. Height is scaled within each layer. In indicator layers it depicts the selected statistic. In the dedicated terrain layer the geometry follows the sampled local altitude, coloured in metres and vertically exaggerated. Night imagery and local overlays are accessible in 2D; the local overlay downloads only the selected state's file. Controls support mouse, touch, keyboard and native state selection. Readers can bypass cartography with the independent HTML directory.

Project footprints are published as broad participating jurisdictions. State shading does not map a physical corridor, facility footprint, operating topology or demand met by that asset. An adjacent shaded state need not be directly connected. Unverified records never receive a zero or a completed-project label. For two entries in the 2024 World Bank substation table the state field is ambiguous, so the footprint uses unambiguous rows only. NERC's plant table and licence inventory differ on some state labels and capacities, including Gbarain. The selected plant comparison excludes such records. State profile planning questions are conditional proposals that depend on local measurement and financing.

## Files used by readers

| File | Contents |
|---|---|
| `dist/atlas.html`, `dist/atlas.js`, `dist/atlas.css` | Application and controls |
| `dist/states/*.html` | 37 independent profiles and one directory |
| `dist/data/atlas-boundaries.geojson` | Simplified, attributed, machine-readable state boundaries |
| `dist/data/atlas-lga/{state}.geojson` | Local boundaries, split by parent state |
| `dist/data/atlas-state-indicators.csv` | 37 state rows, survey categories, census, area, historical density and solar potential |
| `dist/data/atlas-states.json` | Versioned editorial geography, sources, gaps, plants, projects and survey data |
| `dist/data/atlas-sources.csv` | Publication dates, reporting periods, URLs, geography, units, methods, rights and limitations |
| `dist/data/atlas-public-assets.csv` | Reviewed public asset or programme facts by state, with milestone, period and source ID. The June 2025 DARES awards include all ten named states. The award scope keeps multi-state planned totals together. Count each developer award once when aggregating the file. |
| `dist/data/atlas-data-gaps.csv` | Unavailable state metrics, survey exclusions and coverage reasons |
| `dist/data/atlas-settlements.csv`, `atlas-settlements.json` | Separately licensed GRID3 morphology summaries |
| `dist/data/atlas-night-2012.png`, `atlas-night-2016.png` | Credited, cropped NASA black-and-white night composites |
| `dist/data/atlas-terrain.json`, `atlas/terrain.py` | Lazy-loaded relief grid and NOAA subset downloader |
| `dist/data/atlas-preview.svg` | Static choropleth preview of 2021 household member access |
| `atlas/editorial-facts.json`, `source-checksums.json` | Source metadata, transcribed project milestones and reviewed source file SHA-256 hashes |
| `atlas/build_atlas.py`, `build_profiles.py`, `settlements.py`, `test_atlas.py` | Rebuild scripts and data validation |

## Reproduce an edition

Use Linux with Python 3, Python GDAL/OGR bindings, NumPy and Poppler’s `pdftotext`. Save the inputs outside the web root. The source register provides the human-readable records. Retain a previous checked-out release for rollback.

1. Download the HDX COD-AB Nigeria v01 GeoJSON archive through its resource list. Verify its SHA-256 against the manifest before reproducing this exact edition.
2. Obtain the August 2022 NBS/UNICEF MICS full PDF, the NBS 2012 Annual Abstract PDF and the August 2024 NBS residential energy survey PDF. Check the table headers and the Borno footnote. The MICS results here are transcribed from PDF pages 41 and 42, the census from PDF page 37 and the nine-state results from PDF page 62.
3. Download Nigeria’s `Nigeria_GISdata_LTAym_YearlyMonthlyTotals_GlobalSolarAtlas-v2_AAIGRID.zip` from Global Solar Atlas. The yearly and monthly totals archive contains annual PVOUT values in kWh/kWp/year. The similarly named **AvgDailyTotals** file uses a different time basis. The annual raster range check detects misinterpreted units. Refer to Solargis metadata for the dispute-resolution provision attached to CC BY 4.0.
4. Obtain NASA's global grayscale `BlackMarble_2012_3km_gray.jpg` and `BlackMarble_2016_3km_gray.jpg` from its flat-map catalogue. Each is 13,500 × 6,750 pixels. The crop is 487 × 375 pixels against both datasets; no brightness adjustment or quantitative reclassification has been applied.
5. Run the build and the tests in a temporary release directory. If a publisher revises a PDF or spreadsheet layout, inspect the field extraction before approving release. Missing input, changed record counts, or unexpected percentages halt the rebuild. Upload only the validated output as one release.

```bash
/usr/bin/python3 atlas/build_atlas.py --boundaries input/ng-cod.geojson.zip --mics input/mics.pdf --census input/census.pdf --pilot input/nreds.pdf --night input/2016.jpg --night12 input/2012.jpg --pv input/pv-annual.zip
/usr/bin/python3 atlas/settlements.py
python3 atlas/terrain.py
python3 atlas/build_profiles.py
python3 atlas/test_atlas.py
node --check dist/atlas.js
node atlas/test_atlas_view.cjs  # requires jsdom 26 for the DOM round-trip regression tests
```

The settlement update uses only public ArcGIS server-side aggregate queries on GRID3’s published layer. It limits concurrency to four and retries failed reads. An incomplete 37-state set is rejected before publication. No individual building geometry or site list is stored. Keep the last verified release available when an upstream dataset is unavailable.

## Attribution

Administrative boundaries are derived from OSGOF, Ehealth and UNCS, contributed by OCHA Nigeria and distributed by OCHA FIS/HDX under [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/). PowerLens simplified and regrouped the records. Solar potential data © 2019 Solargis on behalf of the World Bank Group and ESMAP, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) with additional dispute-resolution terms in the [source download](https://globalsolaratlas.info/downloads/nigeria). PowerLens calculated the state averages. Relief data derive from [NOAA ETOPO1](https://doi.org/10.7289/V5C8276M), Amante and Eakins (2009), distributed as a public-domain product. Night imagery is credited to NASA Earth Observatory and NASA/NOAA Suomi NPP VIIRS, subject to [NASA media use guidance](https://www.nasa.gov/nasa-brand-center/images-and-media/). The settlement summaries are separately released under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), adapted from GRID3 Nigeria Settlement Extents v4.1. Official text and full PDFs remain at their publishers. The source register identifies all factual extractions.
