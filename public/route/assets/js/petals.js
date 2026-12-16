(() => {
  const videos = document.querySelectorAll('.film video');
  for (const video of videos) {
    const play = video.parentElement.querySelector('.play');
    const reset = () => {
      video.controls = false;
      play.hidden = false;
    };
    reset();
    play.addEventListener('click', async () => {
      play.hidden = true;
      video.controls = true;
      video.focus({preventScroll: true});
      try {
        await video.play();
      } catch {
        // Keep native controls available if playback requires another gesture.
        video.controls = true;
      }
    });
    video.addEventListener('play', () => {
      for (const other of videos) if (other !== video) other.pause();
    });
    video.addEventListener('ended', reset);
  }
})();
