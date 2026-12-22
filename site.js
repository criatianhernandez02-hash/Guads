// Menu tabs
(function () {
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab'));
  function select(tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
  }
  tabs.forEach(function (tab, i) {
    tab.tabIndex = i === 0 ? 0 : -1;
    tab.addEventListener('click', function () { select(tab); });
    tab.addEventListener('keydown', function (ev) {
      var step = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      var next = tabs[(i + step + tabs.length) % tabs.length];
      select(next);
      next.focus();
    });
  });
})();

// "Open now" badge and today's row, on Davis time whatever the visitor's own clock says
(function () {
  var hours = window.SITE_HOURS || [];
  var names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var now = new Date(), day = now.getDay(), cur = now.getHours() * 60 + now.getMinutes();
  try {
    var at = {};
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(now).forEach(function (p) { at[p.type] = p.value; });
    if (names.indexOf(at.weekday) > -1) { day = names.indexOf(at.weekday); cur = +at.hour * 60 + +at.minute; }
  } catch (e) { /* very old browser: keep the visitor's clock */ }
  var today = names[day];

  var row = document.querySelector('.hours tr[data-day="' + today + '"]');
  if (row) row.classList.add('is-today');

  function mins(t) { var p = t.split(':'); return +p[0] * 60 + +p[1]; }
  function pretty(t) {
    var p = t.split(':'), h = +p[0], m = p[1];
    return (h % 12 || 12) + (m === '00' ? '' : ':' + m) + (h < 12 ? ' AM' : ' PM');
  }
  function entry(day) { return hours.filter(function (h) { return h.day === day; })[0]; }

  var status = document.getElementById('open-status');
  var text = document.getElementById('open-text');
  var h = entry(today);
  if (!status || !h) return;

  if (!h.closed && cur >= mins(h.open) && cur < mins(h.close)) {
    status.classList.add('is-open');
    text.textContent = 'Open now · until ' + pretty(h.close);
    return;
  }
  status.classList.add('is-closed');
  if (!h.closed && cur < mins(h.open)) {
    text.textContent = 'Closed · opens ' + pretty(h.open) + ' today';
    return;
  }
  for (var i = 1; i <= 7; i++) {
    var next = entry(names[(day + i) % 7]);
    if (next && !next.closed) {
      text.textContent = 'Closed · opens ' + (i === 1 ? 'tomorrow' : next.day) + ' ' + pretty(next.open);
      return;
    }
  }
  text.textContent = 'Closed';
})();

// The walk-up. It plays by itself, once: the first scroll, swipe, tap or key down the page starts it, and it runs
// through in about 1.5 s (PLAY_MS) whatever the visitor does next. It is drawn either as
//  - a film: a frame sequence drawn to a canvas (window.SITE_FILM), or
//  - a fallback push-in on the still photo toward the front door.
// It ends on the same picture as before: the film's last frame, the dark wash and "Pásale." Scrolling is never
// held back: the stage stays pinned for a short stretch (.scene in styles.css) while the film plays, and the page
// carries on. If the stage is already out of view when something asks for the film (a link to #menu, a restored
// scroll position), it goes straight to the end. Frames that are not in after 3 s (WAIT_MS) also go to the end.
// Reduced motion: no film; the room's last frame is shown under the title (on a phone, as the still video
// picture). Phones otherwise keep their video loop, as before.
(function () {
  var scene = document.querySelector('.scene');
  var shot = document.getElementById('shot');
  if (!scene || !shot) return;
  var title = document.getElementById('title');
  var wash = document.getElementById('door-wash');
  var enter = document.getElementById('enter');
  var cue = document.getElementById('scroll-cue');
  var header = document.getElementById('site-header');
  var skip = document.getElementById('skip-film');
  var canvas = document.getElementById('film');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var phone = window.matchMedia('(max-width: 820px)').matches;
  var loop = document.getElementById('loop');
  if (phone && loop && loop.getAttribute('data-src') && !still) {
    loop.src = loop.getAttribute('data-src');
    var playing = loop.play();
    if (playing && playing.catch) playing.catch(function () {});
    // The loop has no end, so it gets a pause button. The button follows the film, also when the phone refuses to autoplay.
    var toggle = document.getElementById('film-toggle');
    if (toggle) {
      var sync = function () {
        toggle.classList.toggle('is-paused', loop.paused);
        toggle.setAttribute('aria-label', loop.paused ? 'Play the film' : 'Pause the film');
      };
      loop.addEventListener('play', sync);
      loop.addEventListener('pause', sync);
      toggle.addEventListener('click', function () {
        if (!loop.paused) return loop.pause();
        var again = loop.play();
        if (again && again.catch) again.catch(function () {});
      });
      toggle.hidden = false;
      sync();
    }
  }
  var PLAY_MS = 1500, WAIT_MS = 3000;
  var film = !phone && window.SITE_FILM && canvas && canvas.getContext ? window.SITE_FILM : null;
  var frames = [], ctx = null, lastDrawn = -1, ready = false;
  var state = 'idle', t0 = 0, raf = 0, wait = 0, touchY = null;

  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  function span(p, a, b) { return clamp((p - a) / (b - a)); }
  function ease(t) { return t * t * (3 - 2 * t); }
  function src(i) { var c = window.SITE_FILM; return c.dir + '/f' + ('00' + (i + 1)).slice(-3) + '.' + c.ext; }

  if (phone) {
    // reduced motion on a phone: the loop stays still, on the room's last frame instead of the door
    if (still && loop && window.SITE_FILM) loop.poster = src(window.SITE_FILM.count - 1);
    header.classList.add('is-solid');
    return;
  }

  if (film) {
    document.body.classList.add('has-film');
    ctx = canvas.getContext('2d');
    var last = film.count - 1;
    if (still) {
      // reduced motion: only the last frame, shown at once under the title
      var end = new Image();
      end.decoding = 'async';
      end.onload = function () { sizeCanvas(); draw(last); canvas.classList.add('is-ready'); };
      end.src = src(last);
      frames[last] = end;
    } else {
      var loaded = 0;
      for (var i = 0; i < film.count; i++) {
        (function (i) {
          var img = new Image();
          img.decoding = 'async';
          img.onload = function () {
            loaded++;
            if (loaded === film.count) {
              ready = true;
              canvas.classList.add('is-ready');
              lastDrawn = -1;
              draw(state === 'ended' ? last : 0);
              if (state === 'waiting') play();
            }
          };
          img.src = src(i);
          frames[i] = img;
        })(i);
      }
    }
  } else {
    ready = true;
  }

  if (still) {
    header.classList.add('is-solid');
    window.addEventListener('resize', function () { sizeCanvas(); if (film) draw(film.count - 1); });
    return;
  }

  function sizeCanvas() {
    if (!film) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    lastDrawn = -1;
  }

  // draw a frame so it covers the canvas, like object-fit: cover
  function draw(idx) {
    var img = frames[idx];
    if (!img || !img.complete || !img.naturalWidth || idx === lastDrawn) return;
    var cw = canvas.width, ch = canvas.height;
    var s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
    var w = img.naturalWidth * s, h = img.naturalHeight * s;
    ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
    lastDrawn = idx;
  }

  // p runs 0 to 1 over PLAY_MS: the title lifts away, the camera walks to the door, the wash, then "Pásale."
  function render(p) {
    if (film) {
      draw(Math.round(span(p, 0.02, 0.84) * (film.count - 1)));
      wash.style.opacity = (0.55 * ease(span(p, 0.8, 0.94))).toFixed(3);
    } else {
      var push = ease(span(p, 0, 0.78));
      shot.style.transform = 'scale(' + (1 + push * push * 8).toFixed(4) + ')';
      wash.style.opacity = ease(span(p, 0.5, 0.8)).toFixed(3);
    }
    var out = span(p, 0, 0.16);
    title.style.opacity = (1 - out).toFixed(3);
    title.style.transform = 'translateY(' + (-60 * out).toFixed(1) + 'px)';
    title.style.pointerEvents = out > 0.6 ? 'none' : '';
    if (cue) cue.style.opacity = (0.8 * (1 - span(p, 0, 0.08))).toFixed(3);
    var word = span(p, film ? 0.84 : 0.72, film ? 1 : 0.9);
    enter.style.opacity = word.toFixed(3);
    enter.style.transform = 'scale(' + (0.92 + 0.08 * word).toFixed(4) + ')';
  }

  function inView() { return scene.getBoundingClientRect().bottom > window.innerHeight * 0.5; }

  function finish() {
    cancelAnimationFrame(raf);
    clearTimeout(wait);
    state = 'ended';
    render(1);
    if (skip) skip.classList.remove('is-on');
    header.classList.add('is-solid');
  }
  function tick(now) {
    var p = (now - t0) / PLAY_MS;
    if (p >= 1) return finish();
    render(p);
    raf = requestAnimationFrame(tick);
  }
  function play() {
    clearTimeout(wait);
    if (!inView()) return finish();
    state = 'playing';
    if (skip) skip.classList.add('is-on');
    t0 = performance.now();
    raf = requestAnimationFrame(tick);
  }
  function go() {
    if (state !== 'idle') return;
    if (!inView()) return finish();
    state = 'waiting';
    if (ready) return play();
    wait = setTimeout(function () { if (state === 'waiting') finish(); }, WAIT_MS);
  }

  window.addEventListener('wheel', function (ev) { if (ev.deltaY > 0) go(); }, { passive: true });
  window.addEventListener('scroll', function () {
    if (state === 'idle' && window.scrollY > 0) go();
    // past the stage the header is solid, as before, even while the film is still finishing
    if (scene.getBoundingClientRect().bottom <= window.innerHeight) header.classList.add('is-solid');
  }, { passive: true });
  window.addEventListener('touchstart', function (ev) { touchY = ev.touches.length === 1 ? ev.touches[0].clientY : null; }, { passive: true });
  window.addEventListener('touchmove', function (ev) { if (touchY !== null && ev.touches.length === 1 && touchY - ev.touches[0].clientY > 8) go(); }, { passive: true });
  scene.addEventListener('pointerdown', function (ev) { if (!(ev.target.closest && ev.target.closest('a, button'))) go(); });
  window.addEventListener('keydown', function (ev) {
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var k = ev.key, field = ev.target.closest && ev.target.closest('input, textarea, select, button, [contenteditable]');
    if (k === 'ArrowDown' || k === 'PageDown' || k === 'End' || (k === ' ' && !ev.shiftKey && !field)) go();
  });
  window.addEventListener('resize', function () {
    sizeCanvas();
    if (state === 'ended') render(1); else if (ready && film) draw(0);
  });
  sizeCanvas();
  if (window.scrollY > 0) go();
})();

// Fade sections in as they arrive
(function () {
  var els = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) { els.forEach(function (el) { el.classList.add('is-in'); }); return; }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
  }, { threshold: 0.15 });
  els.forEach(function (el) { io.observe(el); });
})();

// Dish photos open larger
(function () {
  var box = document.getElementById('lightbox');
  if (!box || !box.showModal) return;
  var img = document.getElementById('lightbox-img'), cap = document.getElementById('lightbox-cap');
  document.addEventListener('click', function (ev) {
    var btn = ev.target.closest && ev.target.closest('.dish-photo');
    if (btn) {
      img.src = btn.getAttribute('data-full');
      img.alt = btn.querySelector('img').alt;
      cap.textContent = img.alt.replace(/, AI-generated image$/, '');  // the line under the name says it in full
      box.showModal();
    } else if (ev.target === box) {
      box.close();
    }
  });
})();
