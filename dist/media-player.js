'use strict';
(() => {
  const target = document.getElementById('published-media');
  if (!target) return;
  const node = (tag, text = '') => {
    const el = document.createElement(tag);
    el.textContent = text;
    return el
  };
  const link = (text, url) => {
    const a = node('a', text);
    try {
      const u = new URL(url, location.href);
      if (u.protocol === 'https:' || u.origin === location.origin) a.href = u.href
    } catch {}
    a.rel = 'noopener noreferrer';
    return a
  };

  function episode(r) {
    const d = r.data,
      box = node('article');
    box.id = 'episode-' + r.id;
    box.className = 'published-episode';
    box.append(node('h3', r.title), node('small', d.category + ' · Published ' + r.reviewedAt.slice(0, 10)), node('p', r.summary));
    let player = null;
    if (d.format === 'youtube') {
      const btn = node('button', 'Load video from YouTube');
      btn.type = 'button';
      btn.onclick = () => {
        const f = node('iframe');
        f.src = 'https://www.youtube-nocookie.com/embed/' + d.youtubeId;
        f.title = r.title;
        f.allowFullscreen = true;
        f.width = '560';
        f.height = '315';
        f.style.maxWidth = '100%';
        btn.replaceWith(f)
      };
      box.append(btn);
    } else {
      player = node(d.format);
      player.preload = 'none';
      player.controls = true;
      player.style.maxWidth = '100%';
      player.setAttribute('aria-label', r.title);
      player.append(Object.assign(node('source'), {
        src: d.assetUrl,
        type: d.mime
      }));
      box.append(player);
    }
    if (d.chapters?.length) {
      const ch = node('ol');
      for (const c of d.chapters) {
        const item = node('li'),
          stamp = Math.floor(c.seconds / 60) + ':' + String(c.seconds % 60).padStart(2, '0');
        if (player) {
          const b = node('button', stamp + ' ' + c.title);
          b.type = 'button';
          b.onclick = () => {
            const seek = () => {
              player.currentTime = c.seconds;
              player.play().catch(() => {})
            };
            if (player.readyState < 1) {
              player.addEventListener('loadedmetadata', seek, {
                once: true
              });
              player.load()
            } else seek();
          };
          item.append(b)
        } else item.append(link(stamp + ' ' + c.title, 'https://www.youtube.com/watch?v=' + d.youtubeId + '&t=' + c.seconds + 's'));
        ch.append(item);
      }
      box.append(node('h4', 'Chapters'), ch)
    }
    const transcript = node('details');
    transcript.append(node('summary', 'Read transcript'));
    for (const line of d.transcript.split(/\n\s*\n/)) transcript.append(node('p', line));
    box.append(transcript);
    for (const g of (d.guests || [])) box.append(node('h4', g.name), node('p', g.bio));
    box.append(node('p', d.credits), link(r.sourceTitle, r.sourceUrl));
    for (const u of (d.relatedUrls || [])) box.append(node('br'), link('Supporting resource · ' + new URL(u).hostname, u));
    const a = link('Episode and searchable transcript', '/editorial/' + r.id + '.html');
    box.append(node('br'), a);
    return box;
  }
  async function read(url, optional = false) {
    const response = await fetch(url);
    if (optional && response.status === 404) return {episodes: []};
    if (!response.ok) throw Error();
    return response.json();
  }
  function editionCard(record) {
    const box = node('article');
    box.className = 'published-episode';
    const heading = node('h3');
    heading.append(link(record.title, record.path));
    box.append(heading, node('p', record.summary), link('Read the searchable transcript', record.path + '#transcript'));
    return box;
  }
  Promise.all([read('/data/editorial.json'),read('/media/editions.json', true)]).then(([release, catalogue]) => {
    const items = release.items.filter(r => r.kind === 'media');
    const editions = catalogue.episodes;
    if (!items.length && !editions.length) {
      target.replaceChildren(node('p', 'No recordings have been published yet.'), link('Podcast RSS feed', '/media/feed.xml'));
      return;
    }
    const lbl = node('label', 'Search recordings and transcripts '),
      search = node('input');
    search.type = 'search';
    lbl.append(search);
    const list = node('div'),
      status = node('p');
    status.setAttribute('role', 'status');
    target.replaceChildren(lbl, status, list, link('Podcast RSS feed', '/media/feed.xml'));
    const render = () => {
      const q = search.value.trim().toLowerCase();
      const records = items.filter(r => JSON.stringify([r.title, r.summary, r.data.category, r.data.guests, r.data.transcript]).toLowerCase().includes(q));
      const matches = editions.filter(r => [r.title, r.summary, r.transcript].join(' ').toLowerCase().includes(q));
      const count = records.length + matches.length;
      status.textContent = count + ' recording' + (count === 1 ? '' : 's');
      list.replaceChildren(...matches.map(editionCard), ...records.map(episode));
    };
    search.oninput = render;
    render();
    const id = location.hash.slice(1);
    if (id.startsWith('episode-')) document.getElementById(id)?.scrollIntoView();
  }).catch(() => target.replaceChildren(node('p', 'Published recordings could not be loaded. Reload the page or check the podcast feed.'), link('Podcast RSS feed', '/media/feed.xml')))
    .finally(() => target.setAttribute('aria-busy', 'false'));
})();
