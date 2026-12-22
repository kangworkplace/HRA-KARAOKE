// 노래방 가사 영상 재생기: 1920x1080 canvas에 KaraokeEngine 상태를 그린다.
(function () {
  const W = 1920, H = 1080;
  const FONT = '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  const MAX_W = W * 0.9;

  function fitFont(ctx, text, size) {
    ctx.font = `bold ${size}px ${FONT}`;
    const w = ctx.measureText(text).width;
    if (w > MAX_W) {
      size = Math.floor(size * MAX_W / w);
      ctx.font = `bold ${size}px ${FONT}`;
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

  function drawFrame(ctx, song, state, lastLyrics, logo) {
    const th = song.theme;
    ctx.save();
    ctx.globalAlpha = 1;
    drawBackground(ctx, song);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    switch (state.phase) {
      case 'intro':
        drawLogo(ctx, logo, H / 2 - 230, 150);
        line(ctx, song.title, H / 2 + 20, 120, th.accent);
        line(ctx, song.performers, H / 2 + 150, 56, th.text);
        break;
      case 'countdown':
        line(ctx, String(state.countdown), H / 2 + 10, 280, th.accent);
        line(ctx, song.title, H - 140, 56, th.dim);
        break;
      case 'interlude':
        line(ctx, state.prev, H / 2 - 260, 56, th.dim);
        line(ctx, '♪ 간주', H / 2 - 40, 96, th.accent);
        if (state.dots) line(ctx, '●'.repeat(state.dots).split('').join('  '), H / 2 + 90, 64, th.text);
        line(ctx, state.next, H / 2 + 260, 56, th.dim);
        break;
      case 'outro': // 마지막 가사 화면을 그대로 두고 전체를 검정으로 페이드
        if (lastLyrics) {
          line(ctx, lastLyrics.prev, H / 2 - 200, 56, th.dim);
          line(ctx, lastLyrics.current, H / 2, 96, th.accent);
          line(ctx, lastLyrics.next, H / 2 + 200, 56, th.dim);
        }
        break;
      case 'lyrics':
        line(ctx, state.prev, H / 2 - 200, 56, th.dim);
        line(ctx, state.current, H / 2, 96, th.accent);
        line(ctx, state.next, H / 2 + 200, 56, th.dim);
        break;
      default:
        break;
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
    const back = document.getElementById('back');
    if (back) back.hidden = true;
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
      if (s.phase === 'lyrics' && s.current != null) lastLyrics = s;
      if (s.phase === 'end' && !finished) { finished = true; audio.pause(); }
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
