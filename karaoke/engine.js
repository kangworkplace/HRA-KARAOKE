(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KaraokeEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const DEFAULTS = { introSec: 4, countdownSec: 5, interludeMinGap: 6, interludeDotsSec: 3, outroSec: 2 };

  function buildTimeline(song, timing, opts) {
    const o = Object.assign({}, DEFAULTS, opts);
    if (timing.lines.length !== song.lines.length) {
      throw new Error('타이밍 줄 수(' + timing.lines.length + ')가 가사 줄 수(' + song.lines.length + ')와 다릅니다');
    }
    const audioStart = o.introSec + o.countdownSec;
    return {
      opts: o,
      audioStart,
      audioDuration: timing.audioDuration,
      total: audioStart + timing.audioDuration + o.outroSec,
      lines: song.lines.map((text, i) => ({ text, start: timing.lines[i].start, end: timing.lines[i].end })),
    };
  }

  function text(lines, i) {
    return i >= 0 && i < lines.length ? lines[i].text : null;
  }

  // 간주 중이면 남은 초에 따라 dots(3→1) 또는 null
  function dotsAt(o, a, nextStart) {
    const remaining = nextStart - a;
    return remaining <= o.interludeDotsSec ? Math.max(1, Math.ceil(remaining)) : null;
  }

  function stateAt(tl, t) {
    const o = tl.opts;
    const base = { phase: null, countdown: null, dots: null, lineIndex: null, prev: null, current: null, next: null, fade: 1 };
    const make = (extra) => Object.assign({}, base, extra);

    if (t >= tl.total) return make({ phase: 'end', fade: 0 });
    if (t < o.introSec) return make({ phase: 'intro' });
    if (t < tl.audioStart) {
      return make({ phase: 'countdown', countdown: Math.max(1, Math.ceil(tl.audioStart - t)) });
    }
    const a = t - tl.audioStart;
    const lines = tl.lines;
    if (a >= tl.audioDuration) {
      return make({ phase: 'outro', fade: Math.max(0, (tl.total - t) / o.outroSec) });
    }
    if (lines.length === 0) return make({ phase: 'lyrics' });

    // 현재 줄 = start <= a 인 마지막 줄
    let idx = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].start <= a) idx = i;
      else break;
    }

    if (idx === -1) {
      const first = lines[0].start;
      if (first >= o.interludeMinGap - 1e-9) {
        return make({ phase: 'interlude', dots: dotsAt(o, a, first), next: lines[0].text });
      }
      return make({ phase: 'lyrics', next: lines[0].text });
    }

    const nextLine = lines[idx + 1];
    if (nextLine && a >= lines[idx].end && nextLine.start - lines[idx].end >= o.interludeMinGap - 1e-9) {
      return make({
        phase: 'interlude',
        dots: dotsAt(o, a, nextLine.start),
        prev: lines[idx].text,
        next: nextLine.text,
      });
    }
    return make({
      phase: 'lyrics',
      lineIndex: idx,
      prev: text(lines, idx - 1),
      current: lines[idx].text,
      next: text(lines, idx + 1),
    });
  }

  // ---- 노래방 가사 보기 ----
  const LEAD = 5;
  function syllables(str) {
    let ko = 0, en = 0;
    for (const ch of str) {
      if (/[\uAC00-\uD7A3]/.test(ch)) ko++;
      else if (/[A-Za-z]/.test(ch)) en++;
    }
    return ko + en / 3.2;
  }
  function wipeEnd(lines, i) {
    const L = lines[i], next = lines[i + 1];
    const est = Math.max(1.5, syllables(L.text) * 0.36);
    const gap = next ? next.start - L.start : Infinity;
    return L.start + Math.min(est, gap * 0.92);
  }
  // 고정 2줄: 지금 부르는(또는 곧 부를) 줄 + 그다음 줄. 첫 줄 LEAD초 전까지는 제목 카드.
  function pairAt(tl, t) {
    const o = tl.opts, lines = tl.lines;
    const a = t - tl.audioStart;
    const out = { current: null, next: null, beforeFirst: false, firstShow: 0 };
    if (lines.length === 0) return out;
    out.firstShow = Math.max(0, lines[0].start - LEAD);
    if (a < 0 || a >= tl.audioDuration) return out;
    if (a < out.firstShow) { out.beforeFirst = true; return out; }
    let j = 0;
    while (j < lines.length && wipeEnd(lines, j) <= a) j++;
    if (j >= lines.length) return out;
    const st = lines[j].start, we = wipeEnd(lines, j);
    const prevEnd = j === 0 ? 0 : wipeEnd(lines, j - 1);
    let dots = null;
    if (a < st && st - prevEnd >= o.interludeMinGap - 1e-9) dots = dotsAt(o, a, st);
    out.current = { index: j, text: lines[j].text, progress: Math.min(1, Math.max(0, (a - st) / (we - st))), dots };
    if (j + 1 < lines.length) out.next = { index: j + 1, text: lines[j + 1].text };
    return out;
  }

  return { DEFAULTS, buildTimeline, stateAt, pairAt };
});
