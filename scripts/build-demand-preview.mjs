// Build the homepage chart from the same default inputs as the cost comparison.
import { mkdir, writeFile } from 'node:fs/promises';
import { compare } from '../dist/market-options-model.mjs';

const rows = compare().grid.hours;
const peak = rows.reduce((highest, row) => row.demand > highest.demand ? row : highest);
const ceiling = Math.ceil(peak.demand);
const left = 24, right = 428, top = 34, bottom = 129;
const x = hour => Number((left + (right-left) * hour / 24).toFixed(2));
// Demand is kWh per one-hour interval, numerically equal to its mean load in kW.
const y = demand => Number((bottom - (bottom-top) * demand/ceiling).toFixed(2));
let line = `M${left} ${y(rows[0].demand)}`;
for (const row of rows) {
  line += ` V${y(row.demand)} H${x(row.hour+1)}`;
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 450 160" role="img" aria-labelledby="title desc">
<title id="title">Illustrative hourly electricity demand</title>
<desc id="desc">The default PowerLens market scenario peaks at ${peak.demand.toFixed(2)} kW during the hour beginning at ${peak.hour}:00 WAT.</desc>
<defs>
  <pattern id="grid" width="${(right-left)/12}" height="${(bottom-top)/ceiling}" patternUnits="userSpaceOnUse" x="${left}" y="${top}"><path d="M0 0 V19 M0 0 H34" fill="none" stroke="#32495c" stroke-width="1"/></pattern>
  <linearGradient id="area" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#4ae7f2" stop-opacity=".34"/><stop offset="1" stop-color="#4ae7f2" stop-opacity=".04"/></linearGradient>
</defs>
<rect width="450" height="160" fill="#102233"/>
<rect x="${left}" y="${top}" width="${right-left}" height="${bottom-top}" fill="url(#grid)"/>
<path d="${line} V${bottom} H${left} Z" fill="url(#area)"/>
<path d="${line}" fill="none" stroke="#6cebf4" stroke-width="2.8" stroke-linejoin="round"/>
<circle cx="${(x(peak.hour)+x(peak.hour+1))/2}" cy="${y(peak.demand)}" r="3.8" fill="#e0fcff"/>
<g fill="#d7e7f2" font-family="system-ui,sans-serif" font-size="12">
<text x="${left}" y="21">Example load · kW</text><text x="${right}" y="21" text-anchor="end">Peak ${peak.demand.toFixed(2)} kW</text>
<text x="${left}" y="148">00:00</text><text x="${x(12)}" y="148" text-anchor="middle">12:00</text><text x="${right}" y="148" text-anchor="end">24:00 WAT</text>
</g></svg>\n`;
const destination = new URL('../dist/assets/grid-dark/', import.meta.url);
await mkdir(destination, { recursive: true });
await writeFile(new URL('demand.svg', destination), svg);
