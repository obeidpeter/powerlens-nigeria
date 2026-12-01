(() => {
  const players = [...document.querySelectorAll('audio,video')];
  let selected = players[0];
  for (const player of players) {
    player.addEventListener('play', () => {
      selected = player;
      for (const other of players) if (other !== player) other.pause();
    });
  }
  document.querySelectorAll('[data-seek]').forEach(button => {
    button.addEventListener('click', () => {
      const player = selected;
      const seconds = Number(button.dataset.seek);
      const report = document.getElementById('chapter-status');
      const seek = () => {
        player.currentTime = seconds;
        player.play().then(() => { report.textContent = 'Playing ' + button.textContent.trim(); })
          .catch(() => { report.textContent = 'Chapter selected. Press Play in the player.'; });
      };
      if (player.readyState >= 1) seek();
      else {
        player.addEventListener('loadedmetadata', seek, {once:true});
        player.load();
      }
    });
  });
})();
