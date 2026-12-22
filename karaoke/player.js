// 노래방 가사 영상 재생기: 1920x1080 canvas에 KaraokeEngine 상태를 그린다.
(function () {
  const W = 1920, H = 1080;
  const FONT = '"Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  const MAX_W = W * 0.9;

  function fitFont(ctx, text, size) {
    ctx.font = `800 ${size}px ${FONT}`;
    const w = ctx.measureText(text).width;
    if (w > MAX_W) {
      size = Math.floor(size * MAX_W / w);
      ctx.font = `800 ${size}px ${FONT}`;
    }
  }

  function line(ctx, text, y, size, color) {
    if (text == null) return;
    fitFont(ctx, text, size);
    ctx.fillStyle = color;
    ctx.fillText(text, W / 2, y);
  }

  function drawBackground(ctx, song) {
    const th = song.theme;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, th.bg[0]);
    g.addColorStop(0.5, th.bg[1]);
    g.addColorStop(1, th.bg[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    if (song.id === 'cocktail') { // 아주 은은한 따뜻한 빛
      const r = ctx.createRadialGradient(W / 2, H * 0.55, 0, W / 2, H * 0.55, 900);
      r.addColorStop(0, 'rgba(255,157,77,0.10)');
      r.addColorStop(1, 'rgba(255,157,77,0)');
      ctx.fillStyle = r;
      ctx.fillRect(0, 0, W, H);
    } else if (song.id === 'million') { // 희미한 별 몇 개 (고정 배치)
      ctx.fillStyle = 'rgba(255,217,120,0.35)';
      for (let i = 0; i < 40; i++) {
        const x = (i * 947 + 131) % W, y = (i * 389 + 57) % (H * 0.45), s = 1 + (i % 3);
        ctx.fillRect(x, y, s, s);
      }
    }
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.5, W / 2, H / 2, H * 1.1); // 비네트
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function drawLogo(ctx, logo, cy, h) {
    if (!logo || !logo.complete || !logo.naturalWidth) return;
    const w = h * logo.naturalWidth / logo.naturalHeight;
    ctx.drawImage(logo, W / 2 - w / 2, cy - h / 2, w, h);
  }

  // TJ노래방식 한 줄: 흰 글씨 + 검은 테두리, 부른 만큼 왼쪽부터 wipe 색으로 채움
  const SLOT_Y = [H * 0.66, H * 0.84];
  const KSIZE = 92;
  function karaokeLine(ctx, slot, y, th) {
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    let size = KSIZE;
    ctx.font = `800 ${size}px ${FONT}`;
    let w = ctx.measureText(slot.text).width;
    if (w > MAX_W) { size = Math.floor(size * MAX_W / w); ctx.font = `800 ${size}px ${FONT}`; w = ctx.measureText(slot.text).width; }
    const x = (W - w) / 2;
    const wipe = th.wipe || th.accent;
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.round(size * 0.16);
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(slot.text, x, y);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(slot.text, x, y);
    if (slot.progress > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - 10, y - size, 10 + w * slot.progress, size * 2);
      ctx.clip();
      ctx.fillStyle = wipe;
      ctx.fillText(slot.text, x, y);
      ctx.restore();
    }
    if (slot.dots) {
      ctx.font = `800 44px ${FONT}`;
      const d = Array(slot.dots).fill('●').join(' ');
      ctx.lineWidth = 8;
      ctx.strokeText(d, x, y - size * 0.95);
      ctx.fillStyle = wipe;
      ctx.fillText(d, x, y - size * 0.95);
    }
    ctx.restore();
  }

  function titleCard(ctx, song, th, logo) {
    drawLogo(ctx, logo, H / 2 - 230, 150);
    line(ctx, song.title, H / 2 + 20, 120, th.accent);
    line(ctx, song.performers, H / 2 + 150, 56, th.text);
  }

  function drawFrame(ctx, song, state, lastLyrics, logo) {
    const th = song.theme;
    ctx.save();
    ctx.globalAlpha = 1;
    drawBackground(ctx, song);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    switch (state.phase) {
      case 'intro':
        titleCard(ctx, song, th, logo);
        break;
      case 'countdown':
        line(ctx, String(state.countdown), H / 2 + 10, 280, th.accent);
        line(ctx, song.title, H - 140, 56, th.dim);
        break;
      case 'interlude':
      case 'lyrics': {
        const k = state.karaoke;
        if (!k) break;
        if (k.beforeFirst) { titleCard(ctx, song, th, logo); break; }
        if (!k.slots[0] && !k.slots[1]) { line(ctx, '♪  간주 중  ♪', (SLOT_Y[0] + SLOT_Y[1]) / 2, 56, th.dim); break; }
        k.slots.forEach((slot, i) => { if (slot) karaokeLine(ctx, slot, SLOT_Y[i], th); });
        break;
      }
      case 'outro':
        break;
      default:
        break;
    }
    if (state.phase !== 'intro' && !(state.karaoke && state.karaoke.beforeFirst) && logo && logo.complete && logo.naturalWidth) {
      const lh = 64, lw = lh * logo.naturalWidth / logo.naturalHeight;
      ctx.globalAlpha = 0.9;
      ctx.drawImage(logo, 56, 44, lw, lh);
      ctx.globalAlpha = 1;
    }
    if (state.phase === 'outro' || state.phase === 'end') { // fade: 1 → 0 (검정 오버레이)
      ctx.globalAlpha = 1 - state.fade;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  if (typeof window === 'undefined') { module.exports = { drawFrame }; return; }

  const params = new URLSearchParams(location.search);
  const id = params.get('song');
  const logo = new Image();
  logo.src = '../assets/hra-logo-white.png';
  const canvas = document.getElementById('stage');
  const hint = document.getElementById('hint');
  const err = document.getElementById('err');

  function fail(msg) {
    canvas.hidden = true;
    hint.hidden = true;
    err.hidden = false;
    err.textContent = msg;
  }

  const ids = Object.keys(SONGS);
  const song = SONGS[id];
  if (!song) {
    fail(`곡을 찾을 수 없습니다 (song=${id || '없음'}). 사용 가능한 곡: ${ids.join(', ')}  예) ?song=${ids[0]}`);
    return;
  }

  const ctx = canvas.getContext('2d');
  const back = document.getElementById('back');
  const recordMode = params.get('record') === '1';
  let backTimer = null;
  function hideBack() { if (back) back.classList.add('off'); }
  function peekBack() {
    if (!back || recordMode) return;
    back.classList.remove('off');
    clearTimeout(backTimer);
    if (started && !finished) backTimer = setTimeout(hideBack, 3000);
  }
  if (recordMode) hideBack();
  ['mousemove', 'touchstart'].forEach((ev) => document.addEventListener(ev, peekBack, { passive: true }));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !recordMode) location.href = '../'; });
  if (document.fonts && document.fonts.load) document.fonts.load('800 92px Pretendard');
  const audio = new Audio(song.audio);
  audio.preload = 'auto';
  audio.addEventListener('error', () => fail('음원 파일(' + song.audio + ')을 불러오지 못했습니다.'));
  const playFail = (e) => { if (e && e.name === 'AbortError') return; fail('음원을 재생하지 못했습니다: ' + ((e && e.message) || e)); };
  let timeline = null;
  let started = false, running = false;
  let lastNow = 0, t = -1, lastLyrics = null, finished = false; // 영상 시각(초)

  function getTime() { return Math.max(0, t); }

  function start() {
    if (!timeline || started) return;
    started = true; running = true;
    hint.hidden = true;
    hideBack();
    lastNow = performance.now();
    t = 0;
  }

  function toggle() {
    if (!started) return start();
    running = !running;
    if (running) {
      lastNow = performance.now();
      if (t >= timeline.audioStart && !audio.ended && !finished) audio.play().catch(playFail);
    } else {
      audio.pause();
    }
  }

  function tick(now) {
    if (timeline) {
      if (started && running) {
        const dt = (now - lastNow) / 1000;
        lastNow = now;
        if (t < timeline.audioStart) {
          t += dt;
          if (t >= timeline.audioStart) { audio.currentTime = 0; audio.play().catch(playFail); t = timeline.audioStart; }
        } else if (audio.ended || audio.paused && audio.currentTime === 0) {
          t += dt; // 음원이 끝난 뒤(또는 재생 실패)에는 시계로 진행
        } else {
          t = Math.max(t, audio.currentTime + timeline.audioStart);
        }
      }
      const s = started ? KaraokeEngine.stateAt(timeline, t) : KaraokeEngine.stateAt(timeline, 0);
      s.karaoke = started ? KaraokeEngine.slotsAt(timeline, t) : null;
      if (s.phase === 'lyrics' && s.current != null) lastLyrics = s;
      if (s.phase === 'end' && !finished) { finished = true; audio.pause(); peekBack(); }
      drawFrame(ctx, song, s, lastLyrics, logo);
    }
    requestAnimationFrame(tick);
  }

  document.addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); if (e.repeat) return; toggle(); } });
  canvas.addEventListener('click', toggle);
  document.body.addEventListener('click', () => { if (!started) start(); });

  window.karaoke = { canvas, audio, start, getTime, getTotal: () => (timeline ? timeline.total : null) };

  fetch(song.timing)
    .catch((e) => { e.fetchFailure = true; throw e; })
    .then((r) => { if (!r.ok) { const er = new Error('HTTP ' + r.status); er.fetchFailure = true; throw er; } return r.json(); })
    .then((timing) => { timeline = KaraokeEngine.buildTimeline(song, timing); })
    .catch((e) => {
      if (e.fetchFailure) fail(`타이밍 파일(${song.timing})을 불러오지 못했습니다. http 서버로 열어야 합니다 (node karaoke/serve.js).`);
      else fail(`타이밍 파일(${song.timing}) 오류: ${e.message}`);
    });
  requestAnimationFrame(tick);
})();
