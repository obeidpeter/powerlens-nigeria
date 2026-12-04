"""Shared, script-independent navigation for the electricity Atlas."""
from html import escape


def atlas_nav(section, state=None, subpage=False):
    query = '?state=' + escape(state, quote=True) if state else ''
    guide = '#local-guide' if section == 'guide' else '/atlas.html' + query + '#local-guide'
    national_map = '#national-map' if section == 'guide' else '/atlas.html' + query + '#national-map'
    compare = '#compare-title' if section == 'compare' else '/atlas-compare.html' + query
    map_link = ' data-atlas-link="explore"' if section == 'compare' or (section == 'profiles' and state) else ''
    compare_link = ' id="atlas-feature-compare" data-atlas-link="compare"' if section == 'guide' else ''
    if section == 'profiles' and state:
        compare_link = ' data-atlas-link="compare"'
    primary = [
        ('guide', 'Local guide', guide, map_link),
        ('map', 'National map', national_map, map_link),
        ('compare', 'Compare states', compare, compare_link),
        ('profiles', 'State profiles', '/states/', ''),
    ]
    tools = [
        ('night', 'Night lights', '/night-lights.html', ''),
        ('coverage', 'Survey coverage', '/atlas-coverage.html', ''),
        ('regulators', 'Find a regulator', '/regulators.html', ''),
        ('distributors', 'Find a distributor', '/distributors/', ''),
        ('markets', 'State markets', '/state-markets.html', ''),
    ]

    def item(key, label, href, extra):
        current = ''
        if key == section:
            value = 'location' if subpage or key == 'guide' else 'page'
            current = f' aria-current="{value}"'
        return f'<a class="atlas-route" data-atlas-section="{key}"{extra} href="{href}"{current}>{label}</a>'

    tool_section = ' atlas-more-current' if any(key == section for key, *_ in tools) else ''
    profile_state = f' data-profile-state="{escape(state, quote=True)}"' if section == 'profiles' and state else ''
    return (f'<nav class="atlas-view-nav" aria-label="PowerLens Atlas"{profile_state}>'
            '<div class="atlas-main-routes">' + ''.join(item(*row) for row in primary) + '</div>'
            f'<details class="atlas-more{tool_section}"><summary>More Atlas tools</summary>'
            '<div class="atlas-tool-routes">' + ''.join(item(*row) for row in tools) + '</div></details></nav>')
