(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const header = document.querySelector('header.site');
  const heading = document.querySelector('#digital-title');
  const diagram = document.querySelector('#workflows');
  const soundButton = document.querySelector('.sound-toggle');

  // Only a deliberate click can create the audio context. Nothing persists between visits.
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  let audio;
  let tone;
  let lastSound = -Infinity;
  if (AudioEngine) {
    header.append(soundButton);
    soundButton.hidden = false;
    soundButton.addEventListener('click', async () => {
      const enable = soundButton.getAttribute('aria-pressed') !== 'true';
      soundButton.setAttribute('aria-pressed', String(enable));
      soundButton.title = enable ? 'Mute interaction sounds' : 'Enable interaction sounds';
      if (!enable) {
        tone?.stop();
        return;
      }
      try {
        audio ||= new AudioEngine();
        await audio.resume();
        chirp(630, 980);
      } catch {
        soundButton.hidden = true;
      }
    });
  }
  function chirp(start, end) {
    if (audio?.state !== 'running' || soundButton.getAttribute('aria-pressed') !== 'true') return;
    const now = audio.currentTime;
    if (now - lastSound < .45) return;
    lastSound = now;
    const envelope = audio.createGain();
    tone = audio.createOscillator();
    tone.frequency.setValueAtTime(start, now);
    tone.frequency.exponentialRampToValueAtTime(end, now + .13);
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(.032, now + .012);
    envelope.gain.exponentialRampToValueAtTime(.0001, now + .15);
    tone.connect(envelope).connect(audio.destination);
    tone.start(now);
    tone.stop(now + .16);
  }

  const sections = [...header.querySelectorAll('nav a[href^="#"]')];
  function updateNavigation() {
    const top = getComputedStyle(header).position === 'sticky' ? header.offsetHeight : 0;
    let current = sections[0];
    for (const link of sections) {
      if (document.querySelector(link.hash).getBoundingClientRect().top <= top + 64) current = link;
    }
    if (window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
      const target = sections.find(link => link.hash === location.hash);
      current = target && document.querySelector(target.hash).getBoundingClientRect().top >= top - 2
        ? target : sections.at(-1);
    }
    for (const link of sections) {
      if (link === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  updateNavigation();
  window.addEventListener('scroll', updateNavigation, {passive:true});
  window.addEventListener('resize', updateNavigation);
  window.addEventListener('hashchange', updateNavigation);

  // A stationary pointer over the page at load or during a scroll is not a gesture.
  function onEntry(element, enter, leave) {
    let inside = false;
    element.addEventListener('pointermove', event => {
      if (inside || event.pointerType !== 'mouse' || event.buttons) return;
      inside = true;
      enter();
    });
    element.addEventListener('pointerleave', () => {
      inside = false;
      leave?.();
    });
  }
  // Keep the original image and accessible title intact between interactions.
  const mark = heading.querySelector('img');
  const replay = document.createElement('button');
  replay.type = 'button';
  replay.setAttribute('aria-label', 'Digital Practice — replay title motion');
  mark.replaceWith(replay);
  replay.append(mark);
  function clearSlices() {
    replay.classList.remove('slicing');
    replay.querySelectorAll('.slice').forEach(slice => slice.remove());
  }
  function streak() {
    if (motion.matches || replay.classList.contains('slicing')) return;
    chirp(1040, 560);
    const bands = 17;
    for (let i = 0; i < bands; i++) {
      const slice = mark.cloneNode();
      slice.src = mark.src + '#type';
      slice.alt = '';
      slice.className = 'slice';
      slice.style.clipPath = 'inset(' + i*100/bands + '% 0 ' + (bands-1-i)*100/bands + '% 0)';
      slice.style.animationDelay = i*9 + 'ms';
      if (i === bands-1) slice.addEventListener('animationend', clearSlices, {once:true});
      replay.append(slice);
    }
    replay.classList.add('slicing');
  }
  onEntry(heading, streak);
  replay.addEventListener('click', streak);
  function motionPreference() {
    replay.disabled = motion.matches;
    if (motion.matches) clearSlices();
  }
  motionPreference();

  const video = diagram.querySelector('video');
  const controls = diagram.querySelector('.study-controls');
  const chapters = diagram.querySelector('.chapters');
  const fallback = diagram.querySelector('.original-study');
  const poster = diagram.querySelector('.study-poster');
  const play = controls.querySelector('.play');
  const timeline = controls.querySelector('.timeline');
  const clock = controls.querySelector('.study-time');
  const expand = controls.querySelector('.expand');
  if (!video.canPlayType('video/mp4') || video.error) return;
  video.controls = false;
  controls.hidden = false;
  chapters.hidden = false;
  fallback.hidden = true;
  let mode = 'idle';
  let scanTimer;
  let currentChapter;
  function sweep() {
    if (motion.matches) return;
    const screen = diagram.querySelector('.study-screen');
    screen.classList.remove('sweep');
    void screen.offsetWidth;
    screen.classList.add('sweep');
  }
  function time(seconds) {
    return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
  }
  function updateTime() {
    if (!Number.isFinite(video.duration)) return;
    const next = video.currentTime >= 19 ? 19 : 0;
    if (next !== currentChapter) {
      if (currentChapter !== undefined && !video.paused && !video.seeking) sweep();
      currentChapter = next;
      for (const button of chapters.querySelectorAll('button')) {
        if (+button.dataset.start === next) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
      }
    }
    timeline.max = video.duration;
    timeline.value = video.currentTime;
    timeline.style.setProperty('--elapsed', (video.currentTime / video.duration * 100) + '%');
    const value = time(video.currentTime) + ' / ' + time(video.duration);
    clock.textContent = value;
    timeline.setAttribute('aria-valuetext', value);
  }
  function updatePlay() {
    const label = video.paused ? 'Play' : 'Pause';
    play.classList.toggle('playing', !video.paused);
    play.querySelector('span').textContent = label;
    play.setAttribute('aria-label', label + ' studies');
  }
  function cancelScan() {
    clearTimeout(scanTimer);
    diagram.querySelector('.study-screen').classList.remove('sweep');
  }
  function reset() {
    cancelScan();
    mode = 'idle';
    poster.hidden = false;
    video.pause();
    if (video.currentTime) video.currentTime = 0;
    updateTime();
    updatePlay();
  }
  async function start() {
    cancelScan();
    try {
      await video.play();
      if (!video.paused) { poster.hidden = true; sweep(); }
    } catch (error) {
      if (error.name === 'AbortError') return;
      reset();
      fallback.hidden = false;
    }
  }
  function stopPreview() {
    if (mode === 'preview') reset();
  }
  onEntry(diagram.querySelector('.study-screen'), () => {
    if (mode !== 'idle' || motion.matches || video.error) return;
    mode = 'preview';
    chirp(400, 860);
    scanTimer = setTimeout(start, 220);
  });
  diagram.addEventListener('pointerleave', stopPreview);
  chapters.addEventListener('click', event => {
    const chapter = event.target.closest('button');
    if (!chapter) return;
    mode = 'manual';
    video.currentTime = Number(chapter.dataset.start);
    chirp(400, 860);
    start();
  });
  play.addEventListener('click', () => {
    cancelScan();
    mode = 'manual';
    if (video.paused) {
      chirp(400, 860);
      start();
    } else video.pause();
  });
  timeline.addEventListener('input', () => {
    cancelScan();
    mode = 'manual';
    video.currentTime = Number(timeline.value);
    poster.hidden = true;
    updateTime();
  });
  video.addEventListener('loadedmetadata', updateTime);
  video.addEventListener('timeupdate', updateTime);
  video.addEventListener('play', updatePlay);
  video.addEventListener('pause', () => { cancelScan(); updatePlay(); });
  video.addEventListener('ended', reset);
  video.addEventListener('error', () => {
    reset();
    controls.hidden = true;
    chapters.hidden = true;
    fallback.hidden = false;
  });
  updateTime();
  if (document.fullscreenEnabled || video.webkitEnterFullscreen) {
    expand.hidden = false;
    expand.addEventListener('click', async () => {
      mode = 'manual';
      cancelScan();
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else if (document.fullscreenEnabled) await diagram.requestFullscreen();
        else video.webkitEnterFullscreen();
      } catch { expand.hidden = true; }
    });
    document.addEventListener('fullscreenchange', () => {
      expand.setAttribute('aria-label', document.fullscreenElement ? 'Exit full screen' : 'View studies full screen');
    });
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && mode !== 'idle' && !document.fullscreenElement) reset();
    });
    observer.observe(diagram);
  }
  motion.addEventListener('change', () => {
    motionPreference();
    stopPreview();
  });
  window.addEventListener('pagehide', reset);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopPreview();
      video.pause();
      tone?.stop();
    }
  });
})();
