// Keep search engines on the section's canonical URL. Social previews can carry
// the validated choices that distinguish one public view from another.
export function sharePreview(html, path, title, description) {
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  if (!canonical) return html;
  const content = {'og:url':new URL(path,canonical).href,'og:title':title,'twitter:title':title,
    'og:description':description,'twitter:description':description};
  return html.replace(/(<meta (?:property|name)="(og:title|twitter:title|og:description|twitter:description|og:url)" content=")[^"]*/g,
    (_match,opening,name) => opening + content[name].replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;'));
}
