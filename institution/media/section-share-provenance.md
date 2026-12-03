# PowerLens publication share artwork

These 1,200 × 630 RGB JPEGs use the existing PowerLens Grid After Dark visual identity. They accompany shared links. The six previously released feature cards keep their own artwork.

| Image | Source and use |
| --- | --- |
| `powerlens-nigeria.jpg` | PowerLens’s published editorial illustration of transmission pylons at dusk, `dist/assets/grid-dark/hero.webp`. |
| `powerlens-monitor.jpg` | PowerLens’s published editorial illustration of an infrastructure survey, `dist/assets/grid-dark/monitor-lead.webp`. |
| `nigeria-atlas.jpg` | National outlines and internal borders drawn from the 37 geographic features in `dist/data/atlas-boundaries.geojson`. A common colour keeps the map usable on links to any state or the FCT. |

The History, Intelligence, Solutions and reform-effects cards reuse the publication’s existing history-lead, intelligence-lead, solutions-lead and tenant-tariff-cover illustrations as JPEGs.

The typography uses the site’s Barlow Condensed Bold and Inter fonts under the SIL Open Font License. The font licences are in `dist/assets/Barlow-Condensed-LICENSE.txt` and `dist/assets/Inter-LICENSE.txt`. The site’s general terms for its editorial artwork are at `/licence.html`.

The Atlas boundaries credit OSGOF, Ehealth, UNCS, OCHA Nigeria, OCHA FIS and HDX. PowerLens simplified the original features for national display. This card projects and renders that published geometry. The geographic attribution and licence appear on the card. Its JPEG description also preserves the dataset and licence URLs. [Original Nigeria COD-AB boundaries](https://data.humdata.org/dataset/cod-ab-nga) · [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/)

Regenerate with `python scripts/build-section-share-art.py` when these source inputs change. The generator uses Pillow and the fonts, illustrations and geographic data checked into this repository.
