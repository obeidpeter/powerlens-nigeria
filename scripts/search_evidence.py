"""Package dated search observations from the same inputs as the published national charts."""
import json


def figure_index(dist, revision):
    national = json.loads((dist / 'data/global.json').read_text())
    indicators = [
        {k: row[k] for k in ('id', 'label', 'definition', 'value', 'unit', 'period', 'geography', 'sourceId', 'status')}
        for row in national['indicators']
    ]
    series = [
        {**{k: row[k] for k in ('id', 'label', 'definition', 'unit')},
         'points': [[p['period'], p['value'], p.get('sourceId', row['sourceId'])]
                    for p in row['points'] if p.get('value') is not None]}
        for row in national['series']
    ]
    used = {row['sourceId'] for row in indicators}
    used.update(p[2] for row in series for p in row['points'])
    return {
        'edition': revision, 'indicators': indicators, 'series': series,
        'sources': {s['id']: {k: s[k] for k in ('title', 'url', 'date', 'organisation', 'geography')}
                    for s in national['sources'] if s['id'] in used}
    }
