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

// "Open now" badge and today's row, from the visitor's clock
(function () {
  var hours = window.SITE_HOURS || [];
  var names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var now = new Date();
  var today = names[now.getDay()];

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

  var cur = now.getHours() * 60 + now.getMinutes();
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
    var next = entry(names[(now.getDay() + i) % 7]);
    if (next && !next.closed) {
      text.textContent = 'Closed · opens ' + (i === 1 ? 'tomorrow' : next.day) + ' ' + pretty(next.open);
      return;
    }
  }
  text.textContent = 'Closed';
})();

// The walk-up. Scroll progress through .scene drives either
//  - a film: a frame sequence drawn to a canvas (content.json "film"), or
//  - a fallback push-in on the still photo toward the front door.
(function () {
  var scene = document.querySelector('.scene');
  var shot = document.getElementById('shot');
  if (!scene || !shot) return;
  var title = document.getElementById('title');
  var wash = document.getElementById('door-wash');
  var enter = document.getElementById('enter');
  var cue = document.getElementById('scroll-cue');
  var header = document.getElementById('site-header');
  var canvas = document.getElementById('film');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var phone = window.matchMedia('(max-width: 820px)').matches;
  var loop = document.getElementById('loop');
  if (phone && loop && loop.getAttribute('data-src') && !still) {
    loop.src = loop.getAttribute('data-src');
    var playing = loop.play();
    if (playing && playing.catch) playing.catch(function () {});
  }
  var film = !still && !phone && window.SITE_FILM && canvas && canvas.getContext ? window.SITE_FILM : null;
  var ticking = false, frames = [], ctx = null, lastDrawn = -1;

  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  function span(p, a, b) { return clamp((p - a) / (b - a)); }
  function ease(t) { return t * t * (3 - 2 * t); }

  if (film) {
    document.body.classList.add('has-film');
    ctx = canvas.getContext('2d');
    var dir = (window.innerWidth <= 820 && film.dir_small) ? film.dir_small : film.dir;
    var loaded = 0;
    for (var i = 0; i < film.count; i++) {
      (function (i) {
        var img = new Image();
        img.decoding = 'async';
        img.onload = function () {
          loaded++;
          if (loaded === film.count) { canvas.classList.add('is-ready'); lastDrawn = -1; frame(); }
        };
        img.src = dir + '/f' + ('00' + (i + 1)).slice(-3) + '.' + film.ext;
        frames[i] = img;
      })(i);
    }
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

  function frame() {
    ticking = false;
    var total = scene.offsetHeight - window.innerHeight;
    var p = total > 0 ? clamp((window.scrollY - scene.offsetTop) / total) : 1;
    header.classList.toggle('is-solid', p >= 1);
    var skip = document.getElementById('skip-film');
    if (skip) skip.classList.toggle('is-on', p > 0.1 && p < 0.9);
    if (still || phone) return;

    if (film) {
      draw(Math.round(span(p, 0.04, 0.8) * (film.count - 1)));
      wash.style.opacity = (0.55 * ease(span(p, 0.78, 0.92))).toFixed(3);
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

    var word = span(p, film ? 0.82 : 0.72, film ? 0.95 : 0.9);
    enter.style.opacity = word.toFixed(3);
    enter.style.transform = 'scale(' + (0.92 + 0.08 * word).toFixed(4) + ')';
  }

  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { sizeCanvas(); onScroll(); });
  sizeCanvas();
  frame();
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
      img.alt = cap.textContent = btn.querySelector('img').alt;
      box.showModal();
    } else if (ev.target === box) {
      box.close();
    }
  });
})();
