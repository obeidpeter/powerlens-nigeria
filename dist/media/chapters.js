(() => {
  const edition = document.querySelector('.media-edition');
  if (!edition) return;
  const film = edition.querySelector('video');
  const audio = edition.querySelector('audio');
  const toggle = edition.querySelector('#audio-toggle');
  const slider = edition.querySelector('#audio-position');
  const elapsed = edition.querySelector('#audio-elapsed');
  const report = edition.querySelector('#chapter-status');
  const chapterButtons = [...edition.querySelectorAll('.recording-chapters [data-seek]')];
  const passageButtons = [...edition.querySelectorAll('.recording-passages [data-seek]')];
  const tabs = [...edition.querySelectorAll('.recording-tabs a')];
  const panels = tabs.map(tab => document.getElementById(tab.hash.slice(1)));
  let selected = film;
  let pendingAudioPosition = null;

  function clock(seconds) {
    const whole = Math.floor(seconds);
    return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
  }

  function highlight(buttons, position) {
    let current;
    for (const button of buttons) {
      if (Number(button.dataset.seek) <= position) current = button;
    }
    for (const button of buttons) {
      if (button === current) button.setAttribute('aria-current', 'time');
      else button.removeAttribute('aria-current');
    }
  }

  function sync(player) {
    if (player === audio) {
      const position = pendingAudioPosition ?? audio.currentTime;
      slider.value = position;
      elapsed.textContent = clock(position);
      slider.setAttribute('aria-valuetext', clock(position) + ' of ' + clock(Number(slider.max)));
      toggle.toggleAttribute('data-playing', !audio.paused && !audio.ended);
      toggle.lastElementChild.textContent = audio.paused || audio.ended ? 'Play audio' : 'Pause audio';
    }
    if (player === selected) {
      highlight(chapterButtons, player.currentTime);
      highlight(passageButtons, player.currentTime);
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

  toggle.addEventListener('click', () => {
    if (!audio.paused) {
      audio.pause();
      return;
    }
    if (selected === film && film.currentTime > 0 && !film.ended) {
      if (audio.readyState < 1) pendingAudioPosition = film.currentTime;
      else audio.currentTime = film.currentTime;
    }
    play(audio);
  });
  edition.querySelector('.audio-controls').hidden = false;
  audio.hidden = true;

  for (const button of [...chapterButtons, ...passageButtons]) {
    button.addEventListener('click', () => {
      const seconds = Number(button.dataset.seek);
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
    const index = tabs.findIndex(tab => tab.hash === location.hash);
    show(index < 0 ? 1 : index);
  }

  edition.querySelector('.recording-tabs').setAttribute('role', 'tablist');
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
