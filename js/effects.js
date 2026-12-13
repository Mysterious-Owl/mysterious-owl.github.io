// ── Scroll effects: progress bar, active nav, hero rotator, count-up,
//    quote scrub, stacking cards, pinned horizontal projects,
//    timeline fill, number highlights, skill marquees ──
(function () {
  'use strict';

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  // Every scroll-linked effect registers here and runs once per frame.
  const onScroll = [];
  let ticking = false;
  function frame() {
    ticking = false;
    onScroll.forEach(fn => fn());
  }
  function request() {
    if (!ticking) { ticking = true; requestAnimationFrame(frame); }
  }
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', () => { layout(); request(); });

  const layoutFns = [];
  function layout() { layoutFns.forEach(fn => fn()); }

  // ── Reading progress ──
  const bar = $('.scroll-progress');
  if (bar) onScroll.push(() => {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty('--p', max > 0 ? (scrollY / max).toFixed(4) : 0);
  });

  // ── Active nav link ──
  const links = $$('.nav-links a[href^="#"]');
  const targets = links.map(a => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
  if (targets.length) onScroll.push(() => {
    const line = innerHeight * 0.35;
    let current = null;
    targets.forEach(t => { if (t.getBoundingClientRect().top <= line) current = t.id; });
    links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + current));
  });

  // ── Hero rotating phrase ──
  const rot = $('.rotator');
  if (rot && !reduce) {
    const words = rot.dataset.words.split('|');
    let i = 0;
    setInterval(() => {
      if (document.hidden) return;
      rot.classList.add('out');
      setTimeout(() => {
        i = (i + 1) % words.length;
        rot.textContent = words[i];
        rot.classList.remove('out');
        rot.classList.add('in');
        void rot.offsetWidth;          // restart the transition from below
        rot.classList.remove('in');
      }, 350);
    }, 2400);
  }

  // ── Metric count-up ──
  const counters = $$('[data-count]');
  if (counters.length && !reduce) {
    const fmt = (el, v) => (el.dataset.prefix || '') + Math.round(v) + (el.dataset.suffix || '');
    counters.forEach(el => { el.textContent = fmt(el, 0); });
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      const el = e.target, end = +el.dataset.count, t0 = performance.now(), dur = 1400;
      (function tick(t) {
        const k = clamp((t - t0) / dur, 0, 1);
        el.textContent = fmt(el, end * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(tick);
      })(t0);
    }), { threshold: 0.6 });
    counters.forEach(el => io.observe(el));
  }

  // ── Quote: words light up with scroll ──
  $$('.scrub-text').forEach(p => {
    // Wrap each word in a span, keeping <span class="key"> phrases intact.
    const wrap = text => text.split(/(\s+)/).filter(Boolean).map(t => {
      if (/^\s+$/.test(t)) return document.createTextNode(' ');
      const s = document.createElement('span'); s.className = 'w'; s.textContent = t; return s;
    });
    const rebuilt = document.createDocumentFragment();
    Array.from(p.childNodes).forEach(node => {
      if (node.nodeType === 3) wrap(node.nodeValue).forEach(n => rebuilt.appendChild(n));
      else if (node.classList && node.classList.contains('key')) {
        const key = node.cloneNode(false);
        wrap(node.textContent).forEach(n => key.appendChild(n));
        rebuilt.appendChild(key);
      }
    });
    p.replaceChildren(rebuilt);
    const spans = $$('.w', p), keys = $$('.key', p);
    const markKeys = () => keys.forEach(k => {
      const ws = $$('.w', k);
      k.classList.toggle('lit', ws.length > 0 && ws[ws.length - 1].classList.contains('lit'));
    });
    if (reduce) { spans.forEach(s => s.classList.add('lit')); markKeys(); return; }
    onScroll.push(() => {
      const r = p.getBoundingClientRect();
      const k = clamp((innerHeight * 0.85 - r.top) / (innerHeight * 0.4), 0, 1);  // fully lit when the quote top reaches 45% of the screen
      const n = Math.round(k * spans.length);
      spans.forEach((s, i) => s.classList.toggle('lit', i < n));
      markKeys();
    });
  });

  // ── Stacking cards: the card underneath shrinks and dims ──
  const stack = $$('.stack-card');
  if (stack.length && !reduce) onScroll.push(() => {
    for (let i = 0; i < stack.length - 1; i++) {
      const a = stack[i].getBoundingClientRect(), b = stack[i + 1].getBoundingClientRect();
      const cover = clamp(1 - (b.top - a.top) / a.height, 0, 1);
      stack[i].style.setProperty('--cover', cover.toFixed(3));
    }
  });

  // ── Personal projects: vertical scroll moves cards sideways (desktop + mobile) ──
  const hs = $('.hscroll');
  if (hs) {
    const track = $('.hscroll-track', hs);
    const tall = window.matchMedia('(min-height: 560px)');
    const pinEl = $('.hscroll-pin', hs);
    let distance = 0;
    layoutFns.push(() => {
      const pin = !reduce && tall.matches;
      hs.classList.toggle('pinned', pin);
      track.style.transform = '';
      if (!pin) { hs.style.height = ''; distance = 0; return; }
      const last = track.lastElementChild;
      const padR = parseFloat(getComputedStyle(track).paddingRight) || 0;
      distance = Math.max(0, last.getBoundingClientRect().right - track.getBoundingClientRect().left + padR - document.documentElement.clientWidth);
      // pin height uses svh, so mobile address-bar show/hide doesn't change it
      hs.style.height = (pinEl.offsetHeight + distance) + 'px';
    });
    onScroll.push(() => {
      if (!distance) return;
      const k = clamp(-hs.getBoundingClientRect().top / distance, 0, 1);
      track.style.transform = `translate3d(${-k * distance}px,0,0)`;
    });
  }

  // ── Timeline fill + dots ──
  const tl = $('.timeline');
  if (tl) {
    const fill = $('.timeline-fill', tl), dots = $$('.timeline-dot', tl);
    onScroll.push(() => {
      const r = tl.getBoundingClientRect(), line = innerHeight * 0.6;
      fill.style.setProperty('--fill', reduce ? 1 : clamp((line - r.top) / r.height, 0, 1).toFixed(4));
      dots.forEach(d => d.classList.toggle('lit', reduce || d.getBoundingClientRect().top < line));
    });
  }

  // ── Highlight numbers in work cards and experience bullets ──
  const NUM = /(~?₹?\d[\d,.]*(?:%|M\+|\+)|~?\d+\s+min(?:utes)?\/?(?:case)?)/g;
  $$('.stack-card .card-desc, .timeline-bullets li').forEach(el => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      if (!NUM.test(node.nodeValue)) return;
      NUM.lastIndex = 0;
      const frag = document.createDocumentFragment();
      node.nodeValue.split(NUM).forEach((part, i) => {
        if (!part) return;
        if (i % 2) { const m = document.createElement('mark'); m.className = 'hl'; m.textContent = part; frag.appendChild(m); }
        else frag.appendChild(document.createTextNode(part));
      });
      node.parentNode.replaceChild(frag, node);
    });
  });
  const marks = $$('mark.hl');
  if (reduce) marks.forEach(m => m.classList.add('on'));
  else {
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -20% 0px' });
    marks.forEach(m => io.observe(m));
  }

  // ── Skill marquees: duplicate content so the loop is seamless ──
  if (!reduce) $$('.marquee-track').forEach(track => {
    const items = Array.from(track.children);
    // Repeat until one copy is wider than the screen, then double for the -50% loop.
    let copies = 1;
    while (track.scrollWidth * copies < innerWidth * 1.2 && copies < 6) copies++;
    for (let c = 1; c < copies; c++) items.forEach(n => track.appendChild(n.cloneNode(true)));
    Array.from(track.children).forEach(n => {
      const clone = n.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      track.appendChild(clone);
    });
    track.style.setProperty('--dur', Math.round(track.scrollWidth / 60) + 's');
  });

  // ── Flow diagrams and metric charts animate in when visible ──
  const anim = $$('.flow, .mchart');
  if (reduce) anim.forEach(el => el.classList.add('on'));
  else {
    const aio = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('on'); aio.unobserve(e.target); }
    }), { threshold: 0.4 });
    anim.forEach(el => aio.observe(el));
  }

  // ── Hero dot grid: dots near the cursor grow and take the accent colour ──
  const canvas = $('.hero-dots');
  if (canvas) {
    const hero = canvas.parentElement, ctx = canvas.getContext('2d');
    const GAP = 26, R = 150;
    let w = 0, h = 0, dpr = 1, mx = -9999, my = -9999, base = '', acc = '';
    const colors = () => {
      const cs = getComputedStyle(document.documentElement);
      base = cs.getPropertyValue('--t3').trim();
      acc = cs.getPropertyValue('--acc-rgb').trim();
    };
    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = hero.clientWidth; h = hero.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (let y = GAP / 2; y < h; y += GAP) {
        for (let x = GAP / 2; x < w; x += GAP) {
          const d = Math.hypot(x - mx, y - my);
          const k = d < R ? 1 - d / R : 0;
          ctx.beginPath();
          ctx.arc(x, y, 1 + k * 1.6, 0, Math.PI * 2);
          if (k > 0) ctx.fillStyle = `rgba(${acc}, ${0.25 + k * 0.6})`;
          else { ctx.fillStyle = base; ctx.globalAlpha = 0.35; }
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    };
    let pending = false;
    const redraw = () => { if (!pending) { pending = true; requestAnimationFrame(() => { pending = false; draw(); }); } };
    colors(); size(); draw();
    window.addEventListener('resize', () => { size(); redraw(); });
    new MutationObserver(() => { colors(); redraw(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (!reduce && window.matchMedia('(pointer: fine)').matches) {
      hero.addEventListener('pointermove', e => {
        const r = canvas.getBoundingClientRect();
        mx = e.clientX - r.left; my = e.clientY - r.top; redraw();
      });
      hero.addEventListener('pointerleave', () => { mx = my = -9999; redraw(); });
    }
  }

  // ── Cursor spotlight on cards ──
  if (!reduce && window.matchMedia('(pointer: fine)').matches) {
    const SPOT = '.card, .metric-card, .timeline-card, .acc-card, .contact-box';
    $$(SPOT).forEach(el => el.classList.add('spot'));
    document.addEventListener('pointermove', e => {
      const el = e.target.closest && e.target.closest(SPOT);
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      el.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  }

  layout();
  frame();
  window.addEventListener('load', () => { layout(); frame(); });
})();
