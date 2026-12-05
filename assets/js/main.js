/* ==========================================================================
   «Сельские исследования» — скрипты сайта
   Без фреймворков. Каждый блок запускается, только если нужный
   элемент есть на странице.
   ========================================================================== */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Заявка на вступление в сеть ---------- */
  var participantJoinToggle = document.getElementById('participant-join-toggle');
  var participantJoinForm = document.getElementById('participant-join-form');
  if (participantJoinToggle && participantJoinForm) {
    participantJoinToggle.addEventListener('click', function () {
      var open = participantJoinToggle.getAttribute('aria-expanded') !== 'true';
      participantJoinToggle.setAttribute('aria-expanded', String(open));
      participantJoinForm.hidden = !open;
      if (open) participantJoinForm.querySelector('input').focus();
    });
    participantJoinForm.addEventListener('submit', function (event) { event.preventDefault(); });
  }

  /* ---------- Шапка: тень при прокрутке ---------- */
  var header = document.querySelector('.site-header');
  if (header) {
    var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 8); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ---------- Мобильное меню («бургер») ---------- */
  var burger = document.querySelector('.burger');
  var nav = document.getElementById('site-nav');
  if (burger && nav) {
    var setMenu = function (open) {
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
      nav.classList.toggle('is-open', open);
    };
    burger.addEventListener('click', function () {
      setMenu(burger.getAttribute('aria-expanded') !== 'true');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); burger.focus(); }
    });
    document.addEventListener('click', function (e) {
      if (header && !header.contains(e.target)) setMenu(false);
    });
    nav.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    window.matchMedia('(min-width: 1120px)').addEventListener('change', function (e) { if (e.matches) setMenu(false); });
  }

  /* ---------- Карусель партнёров ----------
     Бесконечная автопрокрутка, пауза при наведении/фокусе,
     стрелки для ручного листания. Новые партнёры добавляются
     в HTML — копии для бесконечной ленты создаются автоматически. */
  document.querySelectorAll('[data-carousel]').forEach(function (root) {
    var viewport = root.querySelector('.carousel__viewport');
    var track = root.querySelector('.carousel__track');
    if (!viewport || !track) return;
    var originals = Array.prototype.slice.call(track.children);
    if (!originals.length) return;

    root.classList.add('is-ready');

    var SPEED = 0.035;           // скорость автопрокрутки, пикселей в миллисекунду
    var pos = 0, target = null, paused = false, last = null, setWidth = 0;

    function gap() { return parseFloat(getComputedStyle(track).columnGap) || 0; }
    function itemStep() { return originals[0].getBoundingClientRect().width + gap(); }

    function build() {
      track.querySelectorAll('[data-clone]').forEach(function (n) { n.remove(); });
      var g = gap();
      setWidth = originals.reduce(function (sum, el) { return sum + el.getBoundingClientRect().width + g; }, 0);
      if (!setWidth) return;
      var total = setWidth;
      do {
        originals.forEach(function (el) {
          var c = el.cloneNode(true);
          c.setAttribute('data-clone', '');
          c.setAttribute('aria-hidden', 'true');
          c.querySelectorAll('a, button').forEach(function (n) { n.tabIndex = -1; });
          track.appendChild(c);
        });
        total += setWidth;
      } while (total < setWidth + viewport.clientWidth);
      pos = ((pos % setWidth) + setWidth) % setWidth;
    }

    function frame(t) {
      var dt = last === null ? 0 : Math.min(t - last, 64);
      last = t;
      if (target !== null) {
        var d = target - pos;
        pos += d * Math.min(1, dt / 110);
        if (Math.abs(d) < 0.5) { pos = target; target = null; }
      } else if (!paused && !reduceMotion.matches) {
        pos += SPEED * dt;
      }
      if (setWidth > 0) {
        if (pos >= setWidth) { pos -= setWidth; if (target !== null) target -= setWidth; }
        else if (pos < 0) { pos += setWidth; if (target !== null) target += setWidth; }
      }
      track.style.transform = 'translate3d(' + (-pos) + 'px,0,0)';
      requestAnimationFrame(frame);
    }

    function go(dir) {
      var step = itemStep();
      var base = target !== null ? target : pos;
      target = (Math.round(base / step) + dir) * step;
    }

    var prev = root.querySelector('[data-carousel-prev]');
    var next = root.querySelector('[data-carousel-next]');
    if (prev) prev.addEventListener('click', function () { go(-1); });
    if (next) next.addEventListener('click', function () { go(1); });

    root.addEventListener('mouseenter', function () { paused = true; });
    root.addEventListener('mouseleave', function () { paused = false; });
    root.addEventListener('focusin', function () { paused = true; });
    root.addEventListener('focusout', function () { paused = false; });
    document.addEventListener('visibilitychange', function () { last = null; });

    var resizeTimer;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(build, 150);
    });
    window.addEventListener('load', build);

    build();
    requestAnimationFrame(frame);
  });

  /* ---------- Публикации: сортировка по годам с группировкой ----------
     Порядок карточек в HTML не важен — скрипт сам сортирует их
     по атрибуту data-year (от новых к старым по умолчанию). */
  document.querySelectorAll('[data-pub-sort]').forEach(function (list) {
    var items = Array.prototype.slice.call(list.children);
    var container = document.createElement('div');
    container.className = 'year-groups';
    list.replaceWith(container);

    var buttons = document.querySelectorAll('[data-sort-order]');

    function render(order) {
      var sorted = items.slice().sort(function (a, b) {
        var diff = Number(b.dataset.year) - Number(a.dataset.year);
        return order === 'asc' ? -diff : diff;
      });
      container.innerHTML = '';
      var currentYear = null, ul = null;
      sorted.forEach(function (li) {
        if (li.dataset.year !== currentYear) {
          currentYear = li.dataset.year;
          var group = document.createElement('section');
          group.className = 'year-group';
          var count = sorted.filter(function (x) { return x.dataset.year === currentYear; }).length;
          var h = document.createElement('h3');
          h.className = 'year-group__title';
          h.innerHTML = currentYear + ' <span class="year-group__count">' + count + ' ' + plural(count, ['публикация', 'публикации', 'публикаций']) + '</span>';
          ul = document.createElement('ul');
          ul.className = 'pub-list';
          group.appendChild(h);
          group.appendChild(ul);
          container.appendChild(group);
        }
        ul.appendChild(li);
      });
      buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.sortOrder === order)); });
    }

    buttons.forEach(function (b) { b.addEventListener('click', function () { render(b.dataset.sortOrder); }); });
    render('desc');
  });

  /* ---------- Общий каталог реальных публикаций ---------- */
  var publicationData = Array.isArray(window.sitePublications) ? window.sitePublications : [];
  function publicationMeta(pub) {
    var parts = [pub.authors, '// ' + pub.journal, '— ' + pub.year];
    if (pub.volume) parts.push('Т. ' + pub.volume);
    if (pub.issue) parts.push('№ ' + pub.issue);
    if (pub.pages) parts.push('С. ' + pub.pages);
    return parts.join('. ').replace(/\. —/g, '. —').replace(/\. \. /g, '. ');
  }
  function makePublicationCard(pub, home) {
    var li = document.createElement('li');
    if (!home) { li.setAttribute('data-library-item', ''); li.dataset.type = pub.category || 'article'; li.dataset.year = pub.year || ''; }
    var card = document.createElement('article'); card.className = 'pub-card';
    var body = document.createElement('div'); body.className = 'pub-card__body';
    var year = document.createElement('span'); year.className = 'pub-card__year'; year.appendChild(document.createTextNode(pub.year || 'Год не указан'));
    if (!home) (pub.tags || []).forEach(function (tag) { var badge = document.createElement('span'); badge.className = 'pub-card__type'; badge.textContent = tag; year.appendChild(badge); });
    var title = document.createElement('h3'); title.className = 'pub-card__title'; title.textContent = pub.title;
    var meta = document.createElement('p'); meta.className = 'pub-card__meta';
    var metaText = publicationMeta(pub);
    var issueBreak = home && pub.doi === '10.15838/esc.2025.2.98.13' ? metaText.indexOf('№ 2.') : -1;
    if (issueBreak >= 0) {
      meta.appendChild(document.createTextNode(metaText.slice(0, issueBreak)));
      meta.appendChild(document.createElement('br'));
      meta.appendChild(document.createTextNode(metaText.slice(issueBreak)));
    } else {
      meta.appendChild(document.createTextNode(metaText));
    }
    if (pub.doi) {
      if (home && pub.doi === '10.19181/demis.2026.6.2.10') meta.appendChild(document.createElement('br'));
      meta.appendChild(document.createTextNode(' — '));
      var doi = document.createElement('a'); doi.href = 'https://doi.org/' + pub.doi; doi.textContent = 'DOI ' + pub.doi; meta.appendChild(doi);
    }
    body.append(year, title, meta); card.appendChild(body);
    var download = document.createElement('a'); download.className = 'pub-card__icon'; download.href = pub.pdf; download.setAttribute('download', ''); download.setAttribute('aria-label', 'Скачать PDF публикации'); download.textContent = 'PDF';
    card.appendChild(download); li.appendChild(card); return li;
  }

  var homePublications = document.querySelector('[data-home-publications]');
  if (homePublications) {
    publicationData.filter(function (p) { return p.showOnHome; })
      .map(function (p, index) { return { pub: p, index: index }; })
      .sort(function (a, b) { return (Number(b.pub.year) || -Infinity) - (Number(a.pub.year) || -Infinity) || a.index - b.index; })
      .forEach(function (entry) { homePublications.appendChild(makePublicationCard(entry.pub, true)); });
  }

  /* ---------- Библиотека: фильтр по типу и году, поиск ---------- */
  var library = document.querySelector('[data-library]');
  if (library) {
    var libraryList = library.querySelector('.pub-list');
    publicationData.forEach(function (pub) { libraryList.appendChild(makePublicationCard(pub, false)); });
    var items = Array.prototype.slice.call(library.querySelectorAll('[data-library-item]'));
    var chips = Array.prototype.slice.call(document.querySelectorAll('[data-filter-type]'));
    var yearSelect = document.getElementById('filter-year');
    var search = document.getElementById('filter-search');
    var countEl = document.getElementById('results-count');
    var emptyEl = document.getElementById('results-empty');
    var resetBtns = document.querySelectorAll('[data-filter-reset]');
    var state = { type: 'all', year: 'all', q: '' };

    var normalize = function (s) { return s.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim(); };

    // Заполняем список годов автоматически из карточек
    var years = items.map(function (i) { return i.dataset.year; })
      .filter(function (y, idx, arr) { return arr.indexOf(y) === idx; })
      .sort(function (a, b) { return b - a; });
    years.forEach(function (y) {
      var o = document.createElement('option');
      o.value = y; o.textContent = y;
      yearSelect.appendChild(o);
    });

    // Счётчики на кнопках типов
    chips.forEach(function (chip) {
      var t = chip.dataset.filterType;
      var n = t === 'all' ? items.length : items.filter(function (i) { return i.dataset.type === t; }).length;
      var badge = chip.querySelector('.chip__count');
      if (badge) badge.textContent = n;
    });

    function apply() {
      var q = normalize(state.q);
      var shown = 0;
      items.forEach(function (item) {
        var title = normalize(item.querySelector('.pub-card__title').textContent);
        var ok = (state.type === 'all' || item.dataset.type === state.type) &&
                 (state.year === 'all' || item.dataset.year === state.year) &&
                 (!q || title.indexOf(q) !== -1);
        item.hidden = !ok;
        if (ok) shown++;
      });
      countEl.textContent = shown + ' ' + plural(shown, ['материал', 'материала', 'материалов']);
      emptyEl.hidden = shown !== 0;
      chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.dataset.filterType === state.type)); });
    }

    chips.forEach(function (c) {
      c.addEventListener('click', function () { state.type = c.dataset.filterType; apply(); });
    });
    yearSelect.addEventListener('change', function () { state.year = yearSelect.value; apply(); });
    search.addEventListener('input', function () { state.q = search.value; apply(); });
    resetBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state = { type: 'all', year: 'all', q: '' };
        yearSelect.value = 'all';
        search.value = '';
        apply();
      });
    });

    // Сортировка каталога: новые материалы сверху
    var libList = library.querySelector('.pub-list');
    items.slice().sort(function (a, b) { return b.dataset.year - a.dataset.year; })
      .forEach(function (li) { libList.appendChild(li); });

    apply();
  }

  /* ---------- Проекты: кнопка «Подробнее» ---------- */
  document.querySelectorAll('[data-more-toggle]').forEach(function (btn) {
    var panel = document.getElementById(btn.getAttribute('aria-controls'));
    var label = btn.querySelector('.btn__label');
    if (!panel) return;
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      panel.classList.toggle('is-open', open);
      if (label) label.textContent = open ? 'Свернуть' : 'Подробнее';
    });
  });

  /* ---------- Склонение слов после числа ---------- */
  function plural(n, forms) {
    var n10 = n % 10, n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return forms[0];
    if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return forms[1];
    return forms[2];
  }
})();
