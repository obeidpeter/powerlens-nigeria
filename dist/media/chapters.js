(() => {
  const edition = document.querySelector('.media-edition');
  if (!edition) return;
  const film = edition.querySelector('video');
  const audio = edition.querySelector('audio');
  const toggle = edition.querySelector('#audio-toggle');
  const slider = edition.querySelector('#audio-position');
  const elapsed = edition.querySelector('#audio-elapsed');
  const report = edition.querySelector('#chapter-status');
  const feature = edition.classList.contains('episode-feature');
  const listen = edition.querySelector('#episode-listen');
  const currentPassage = edition.querySelector('#episode-current-passage');
  const chapterButtons = [...edition.querySelectorAll('.recording-chapters [data-seek]')];
  const passageButtons = [...edition.querySelectorAll('.recording-passages [data-seek]')];
  const tabs = [...edition.querySelectorAll('.recording-tabs a')];
  const panels = tabs.map(tab => document.getElementById(tab.hash.slice(1)));
  let selected = feature ? audio : film;
  let pendingAudioPosition = null;

  function clock(seconds) {
    const whole = Math.floor(seconds);
    return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
  }

  function highlight(buttons, position) {
    let current;
    for (const button of buttons) {
      if (Number(button.dataset.start ?? button.dataset.seek) <= position + .001) current = button;
    }
    for (const button of buttons) {
      if (button === current) button.setAttribute('aria-current', 'time');
      else button.removeAttribute('aria-current');
    }
    return current;
  }

  function sync(player) {
    if (player === audio) {
      const position = pendingAudioPosition ?? audio.currentTime;
      slider.value = position;
      const duration=Number(slider.max);
      slider.style.setProperty('--played', Math.min(100,100*position/duration)+'%');
      elapsed.textContent = clock(position);
      slider.setAttribute('aria-valuetext', clock(position) + ' of ' + clock(Number(slider.max)));
      toggle.toggleAttribute('data-playing', !audio.paused && !audio.ended);
      toggle.lastElementChild.textContent = audio.paused || audio.ended ? 'Play audio' : 'Pause audio';
      if (listen) listen.textContent = audio.paused || audio.ended ? 'Listen' : 'Pause';
    }
    if (player === selected) {
      const position = player === audio ? pendingAudioPosition ?? player.currentTime : player.currentTime;
      highlight(chapterButtons, position);
      const activePassage = highlight(passageButtons, position);
      if (currentPassage && activePassage) {
        const spoken = activePassage.closest('li').querySelector('p').textContent;
        if (currentPassage.textContent!==spoken) currentPassage.textContent=spoken;
      }
    }
  }

  for (const player of [film, audio]) {
    player.addEventListener('play', () => {
      selected = player;
      (player === film ? audio : film).pause();
      sync(player);
    });
    for (const event of ['pause', 'ended', 'timeupdate', 'seeked']) {
      player.addEventListener(event, () => sync(player));
    }
    player.addEventListener('error', () => {
      report.textContent = 'The recording could not load. Use the download link or read the transcript.';
      if (player === audio) {
        edition.querySelector('.audio-controls').hidden = true;
        if (listen) listen.hidden=true;
        audio.hidden = false;
      }
    });
  }

  function play(player, title) {
    player.play().then(() => {
      report.textContent = title ? 'Playing ' + title + ' in the ' + (player === audio ? 'podcast.' : 'film.') : '';
    }).catch(error => {
      if (error.name !== 'AbortError') report.textContent = 'Press Play to start the selected recording.';
    });
  }

  audio.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(audio.duration) && audio.duration>0) {
      slider.max=String(audio.duration);
      const total=edition.querySelector('#audio-duration');
      if (total) total.textContent=clock(audio.duration);
    }
    if (pendingAudioPosition !== null) {
      audio.currentTime = pendingAudioPosition;
      pendingAudioPosition = null;
    }
    sync(audio);
  });
  slider.addEventListener('input', () => {
    const seconds = Number(slider.value);
    selected = audio;
    film.pause();
    if (audio.readyState < 1) {
      pendingAudioPosition = seconds;
      if (audio.networkState === HTMLMediaElement.NETWORK_EMPTY || audio.networkState === HTMLMediaElement.NETWORK_IDLE) audio.load();
    } else {
      pendingAudioPosition = null;
      audio.currentTime = seconds;
    }
    sync(audio);
  });

  function toggleAudio() {
    if (!audio.paused) {
      audio.pause();
      return;
    }
    if (selected === film && film.currentTime > 0 && !film.ended) {
      if (audio.readyState < 1) pendingAudioPosition = film.currentTime;
      else audio.currentTime = film.currentTime;
    }
    play(audio);
  }
  toggle.addEventListener('click', toggleAudio);
  if (listen) {
    listen.hidden=false;
    listen.addEventListener('click',toggleAudio);
  }
  edition.querySelector('.audio-controls').hidden = false;
  audio.hidden = true;

  for (const button of [...chapterButtons, ...passageButtons]) {
    button.addEventListener('click', () => {
      const seconds = Number(button.dataset.start ?? button.dataset.seek);
      if (selected === audio && audio.readyState < 1) pendingAudioPosition = seconds;
      else {
        if (selected === audio) pendingAudioPosition = null;
        selected.currentTime = seconds;
      }
      play(selected, button.dataset.title);
    });
  }

  function show(index, moveFocus = false) {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
    if (moveFocus) tabs[index].focus();
  }

  function activate(index, moveFocus = false) {
    if (location.hash !== tabs[index].hash) history.pushState(null, '', tabs[index].hash);
    show(index, moveFocus);
  }

  function fromLocation() {
    if (feature) {
      if (location.hash==='#transcript') edition.querySelector('#episode-all-passages').open=true;
      return;
    }
    const index = tabs.findIndex(tab => tab.hash === location.hash);
    show(index < 0 ? 1 : index);
  }

  const tablist=edition.querySelector('.recording-tabs');
  if (tablist) tablist.setAttribute('role', 'tablist');
  tabs.forEach((tab, index) => {
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panels[index].id);
    panels[index].setAttribute('role', 'tabpanel');
    panels[index].tabIndex = 0;
    tab.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      activate(index);
    });
    tab.addEventListener('keydown', event => {
      const next = {'ArrowRight':(index + 1) % tabs.length, 'ArrowLeft':(index + tabs.length - 1) % tabs.length,
        'Home':0, 'End':tabs.length - 1};
      if (event.key === ' ') {
        event.preventDefault();
        activate(index);
      } else if (Object.hasOwn(next, event.key)) {
        event.preventDefault();
        activate(next[event.key], true);
      }
    });
  });
  if (feature) {
    const fullTranscript=edition.querySelector('#episode-all-passages');
    fullTranscript.open=location.hash==='#transcript';
    edition.querySelector('#transcript-tab').addEventListener('click',()=>{
      fullTranscript.open=true;
      edition.querySelector('#episode-transcript-heading').focus({preventScroll:true});
    });
    let expandedBeforePrint;
    window.addEventListener('beforeprint',()=>{
      expandedBeforePrint=fullTranscript.open;
      fullTranscript.open=true;
    });
    window.addEventListener('afterprint',()=>{
      if (expandedBeforePrint!==undefined) fullTranscript.open=expandedBeforePrint;
    });
    sync(audio);
  }
  fromLocation();
  window.addEventListener('hashchange', fromLocation);
  window.addEventListener('popstate', fromLocation);

  const query = edition.querySelector('#transcript-query');
  const count = edition.querySelector('#transcript-count');
  const rows = [...edition.querySelectorAll('.recording-passages li')];
  query.addEventListener('input', () => {
    const needle = query.value.trim().toLocaleLowerCase();
    const matches = rows.filter(row => {
      row.hidden = !row.querySelector('p').textContent.toLocaleLowerCase().includes(needle);
      return !row.hidden;
    }).length;
    count.textContent = needle ? matches + (matches === 1 ? ' passage' : ' passages') + ' found' : '';
  });
  edition.querySelector('.transcript-controls').hidden = false;
})();
