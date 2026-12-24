/* =============================================================
   Марьян Кротов — интерактив
   ============================================================= */
(function () {
  'use strict';

  var root = document.documentElement;
  var STORAGE_KEY = 'mk-theme';

  /* Страницы существуют в двух языках: RU — /, EN — /en/.
     Язык определяется по атрибуту lang, строки берутся из справочника. */
  var isEN = (root.getAttribute('lang') || '').toLowerCase().indexOf('en') === 0;

  var I18N = {
    ru: {
      openMenu: 'Открыть меню',
      closeMenu: 'Закрыть меню',
      formGreeting: 'Здравствуйте, Марьян! Хочу обсудить проект.',
      formName: 'Имя: ',
      formCompany: 'Компания: ',
      formMessage: 'О проекте: ',
      formContact: 'Связь со мной: ',
      formFooter: '— Отправлено с сайта'
    },
    en: {
      openMenu: 'Open menu',
      closeMenu: 'Close menu',
      formGreeting: 'Hello, Marian! I would like to discuss a project.',
      formName: 'Name: ',
      formCompany: 'Company: ',
      formMessage: 'About the project: ',
      formContact: 'Best way to reach me: ',
      formFooter: '— Sent from the website'
    }
  };

  var t = I18N[isEN ? 'en' : 'ru'];

  /* ---------------------- Переключение темы ---------------------- */
  var toggle = document.getElementById('themeToggle');

  function currentTheme() {
    return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    try { localStorage.setItem(STORAGE_KEY, theme); } catch (e) {}
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0f1113' : '#f7f5f0');
  }

  if (toggle) {
    toggle.addEventListener('click', function () {
      applyTheme(currentTheme() === 'dark' ? 'light' : 'dark');
    });
  }

  // Следуем за системной темой, пока пользователь не выбрал вручную
  var prefersDark = window.matchMedia('(prefers-color-scheme: dark)');
  var onSchemeChange = function (e) {
    var stored = null;
    try { stored = localStorage.getItem(STORAGE_KEY); } catch (err) {}
    if (!stored) applyTheme(e.matches ? 'dark' : 'light');
  };
  if (prefersDark.addEventListener) prefersDark.addEventListener('change', onSchemeChange);
  else if (prefersDark.addListener) prefersDark.addListener(onSchemeChange);

  /* --------------------------- Шапка --------------------------- */
  var header = document.getElementById('siteHeader');
  var lastScroll = -1;

  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    if (y === lastScroll) return;
    lastScroll = y;
    if (header) header.classList.toggle('is-scrolled', y > 8);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ------------------------ Мобильное меню ---------------------- */
  var navToggle = document.getElementById('navToggle');
  var mobileNav = document.getElementById('mobileNav');

  function setNav(open) {
    if (!mobileNav || !navToggle) return;
    mobileNav.classList.toggle('is-open', open);
    mobileNav.hidden = !open;
    navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    navToggle.setAttribute('aria-label', open ? t.closeMenu : t.openMenu);
  }

  if (navToggle && mobileNav) {
    navToggle.addEventListener('click', function () {
      setNav(mobileNav.hidden);
    });
    mobileNav.addEventListener('click', function (e) {
      if (e.target.closest('a')) setNav(false);
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 1360 && !mobileNav.hidden) setNav(false);
    });
  }

  /* ------------------- Переключение языка ------------------------ */
  // Сохраняем относительную позицию прокрутки (в долях от высоты страницы),
  // чтобы при переключении языка оставаться в том же месте, даже если длина текста отличается.
  var LANG_SCROLL_KEY = 'mk-lang-scroll';
  try {
    var savedScroll = sessionStorage.getItem(LANG_SCROLL_KEY);
    if (savedScroll) {
      sessionStorage.removeItem(LANG_SCROLL_KEY);
      var parsed = JSON.parse(savedScroll);
      if (parsed && typeof parsed.r === 'number' && Date.now() - (parsed.ts || 0) < 10000) {
        var restoreScroll = function () {
          var maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
          window.scrollTo({ top: Math.round(parsed.r * maxY), behavior: 'auto' });
        };
        restoreScroll();
        window.addEventListener('load', restoreScroll, { once: true });
      }
    }
  } catch (e) {}

  var langLinks = document.querySelectorAll('[data-lang-link]');
  Array.prototype.forEach.call(langLinks, function (a) {
    if (window.location.hash) {
      var href = a.getAttribute('href');
      if (href && href.indexOf('#') === -1) a.setAttribute('href', href + window.location.hash);
    }
    a.addEventListener('click', function () {
      if (a.getAttribute('aria-current') === 'true') return;
      try {
        var maxY = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        sessionStorage.setItem(LANG_SCROLL_KEY, JSON.stringify({
          r: Math.min(1, Math.max(0, window.scrollY / maxY)),
          ts: Date.now()
        }));
      } catch (e) {}
    });
  });

  // Подсветка активного раздела
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav a'));
  var sections = navLinks
    .map(function (a) {
      var id = a.getAttribute('href');
      return id && id.charAt(0) === '#' ? document.querySelector(id) : null;
    })
    .filter(Boolean);

  if (sections.length && 'IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      var visible = entries.filter(function (e) { return e.isIntersecting; });
      if (!visible.length) return;
      var activeId = visible[0].target.id;
      navLinks.forEach(function (a) {
        a.style.color = a.getAttribute('href') === '#' + activeId ? 'var(--accent)' : '';
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    sections.forEach(function (s) { spy.observe(s); });
  }

  /* ------------------------- Появление ------------------------- */
  var revealEls = document.querySelectorAll('.reveal');
  if (revealEls.length && 'IntersectionObserver' in window) {
    var revealObs = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        obs.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    Array.prototype.forEach.call(revealEls, function (el) { revealObs.observe(el); });
  } else {
    Array.prototype.forEach.call(revealEls, function (el) { el.classList.add('is-in'); });
  }

  /* --------------------- Анимация диаграмм ---------------------- */
  var fills = document.querySelectorAll('.bar-fill');
  if (fills.length && 'IntersectionObserver' in window) {
    // Запоминаем целевую ширину до обнуления, иначе анимация стартует с нуля
    Array.prototype.forEach.call(fills, function (el) {
      el.setAttribute('data-width', el.style.width || '0%');
      el.style.width = '0%';
    });
    var fillObs = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        var target = el.getAttribute('data-width') || '0%';
        requestAnimationFrame(function () { el.style.width = target; });
        obs.unobserve(el);
      });
    }, { threshold: 0.35 });
    Array.prototype.forEach.call(fills, function (el) { fillObs.observe(el); });
  }

  /* ----------------------- Цели Метрики и GA4 -------------------- */
  // Цели создаются в интерфейсе Метрики (Настройка → Цели → Создать цель),
  // здесь — отправка сигнала со счётчика 114174819 и в Google Analytics 4.
  var GOALS = {
    form: 'form_submit',
    telegram: 'telegram_click',
    whatsapp: 'whatsapp_click',
    email: 'email_click',
    pdf: 'pdf_download',
    sample: 'sample_report_view'
  };

  function reachGoal(name) {
    if (!name) return;
    try {
      if (typeof window.ym === 'function') window.ym(114174819, 'reachGoal', name);
    } catch (e) {}
    try {
      if (typeof window.gtag === 'function') window.gtag('event', name);
    } catch (e) {}
  }

  /* UTM живут в адресе только на входной странице. Сохраняем их на время
     визита и дописываем ко внутренним ссылкам, чтобы метки не пропадали
     при переходе на другую страницу сайта. */
  var UTM_KEY = 'mk-utm';
  var UTM_NAMES = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

  function readUtm(search) {
    var params = new URLSearchParams(search || '');
    var out = {};
    UTM_NAMES.forEach(function (key) {
      var value = params.get(key);
      if (value) out[key] = value;
    });
    return out;
  }

  function storedUtm() {
    var current = readUtm(window.location.search);
    if (UTM_NAMES.some(function (key) { return current[key]; })) {
      try { sessionStorage.setItem(UTM_KEY, JSON.stringify(current)); } catch (e) {}
      return current;
    }
    try {
      var saved = sessionStorage.getItem(UTM_KEY);
      var parsed = saved ? JSON.parse(saved) : null;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function hasUtm(params) {
    return UTM_NAMES.some(function (key) { return params && params[key]; });
  }

  var visitUtm = storedUtm();

  function decorateLink(a, params) {
    if (!a || a.hasAttribute('download') || !hasUtm(params)) return;
    var href = a.getAttribute('href');
    if (!href || href.charAt(0) === '#' || href.indexOf('mailto:') === 0 || href.indexOf('tel:') === 0) return;
    var url;
    try { url = new URL(href, window.location.href); } catch (e) { return; }
    if (url.origin !== window.location.origin) return;
    UTM_NAMES.forEach(function (key) {
      if (params[key] && !url.searchParams.get(key)) url.searchParams.set(key, params[key]);
    });
    a.setAttribute('href', url.pathname + url.search + url.hash);
  }

  function decorateInternalLinks(params) {
    if (!hasUtm(params)) return;
    Array.prototype.forEach.call(document.querySelectorAll('a[href]'), function (a) {
      decorateLink(a, params);
    });
  }

  decorateInternalLinks(visitUtm);

  document.addEventListener('click', function (e) {
    var node = e.target;
    var a = node && node.closest ? node.closest('a[href]') : null;
    decorateLink(a, visitUtm);
  }, true);

  /* Источник заявки: метки этой страницы или сохранённые с входной. */
  function leadSource() {
    var src = visitUtm.utm_source;
    var cmp = visitUtm.utm_campaign;
    var ctr = visitUtm.utm_content;
    var parts = [src, cmp, ctr].filter(Boolean);
    if (!parts.length) return isEN ? 'Source: website' : 'Источник: сайт';
    return (isEN ? 'Source: ' : 'Источник: ') + parts.join(' / ');
  }

  /* --------------- Telegram-ссылки: цель + готовый текст --------- */
  Array.prototype.slice.call(document.querySelectorAll('a.tg-link')).forEach(function (a) {
    var topic = a.getAttribute('data-tg') || '';
    var lines = [isEN ? 'Hello, Marian! I would like to discuss a project.'
                     : 'Здравствуйте, Марьян! Хочу обсудить проект.'];
    if (topic) lines.push((isEN ? 'Topic: ' : 'Тема: ') + topic);
    lines.push(leadSource());
    a.setAttribute('href', 'https://t.me/MarianKrotov?text=' + encodeURIComponent(lines.join('\n')));
    a.addEventListener('click', function () { reachGoal(GOALS.telegram); });
  });

  /* WhatsApp: тот же текст, что у Telegram, и отдельная цель. */
  Array.prototype.slice.call(document.querySelectorAll('a.wa-link')).forEach(function (a) {
    var topic = a.getAttribute('data-wa') || '';
    var lines = [isEN ? 'Hello, Marian! I would like to discuss a project.'
                     : 'Здравствуйте, Марьян! Хочу обсудить проект.'];
    if (topic) lines.push((isEN ? 'Topic: ' : 'Тема: ') + topic);
    lines.push(leadSource());
    var waNumber = isEN ? '905825534054' : '79219310683';
    a.setAttribute('href', 'https://wa.me/' + waNumber + '?text=' + encodeURIComponent(lines.join('\n')));
    a.addEventListener('click', function () { reachGoal(GOALS.whatsapp); });
  });

  /* ------------------------ Скачивание PDF ----------------------- */
  Array.prototype.slice.call(document.querySelectorAll('a[download]')).forEach(function (a) {
    a.addEventListener('click', function () { reachGoal(GOALS.pdf); });
  });

  /* --------------------- Форма заявки → Яндекс Формы ---------------- */
  var form = document.getElementById('leadForm');

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var consent = form.querySelector('input[name="consent"]');
      var error = document.getElementById('leadError');
      var status = document.getElementById('leadStatus');
      var data = new FormData(form);
      var name = (data.get('name') || '').toString().trim();
      var contact = (data.get('contact') || '').toString().trim();
      if (!name || !contact || !consent || !consent.checked) {
        if (error) error.classList.add('is-visible');
        if (consent && !consent.checked) {
          consent.setAttribute('aria-invalid', 'true');
          if (consent.focus) consent.focus();
        }
        return;
      }
      if (error) error.classList.remove('is-visible');
      if (consent) consent.removeAttribute('aria-invalid');
      var button = form.querySelector('button[type="submit"]');
      if (button) button.disabled = true;
      if (status) {
        status.hidden = true;
        status.classList.remove('is-error');
      }
      fetch('/.netlify/functions/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name,
          company: (data.get('company') || '').toString().trim(),
          message: (data.get('message') || '').toString().trim(),
          contact: contact,
          website: (data.get('website') || '').toString().trim(),
          consent: true,
          source: leadSource(),
          utm: visitUtm
        })
      }).then(function (response) {
        return response.json().catch(function () { return {}; }).then(function (body) {
          return { ok: response.ok && body && body.ok, message: body && body.message };
        });
      }).then(function (result) {
        if (!result.ok) throw new Error(result.message || 'submit');
        reachGoal(GOALS.form);
        form.reset();
        if (status) {
          status.hidden = false;
          status.textContent = isEN
            ? 'The inquiry is saved. I will reply using the contact you left.'
            : 'Заявка сохранена. Отвечу по контакту, который вы указали.';
        }
      }).catch(function (err) {
        if (status) {
          status.hidden = false;
          status.classList.add('is-error');
          status.textContent = err && err.message && err.message !== 'submit'
            ? err.message
            : (isEN
              ? 'The inquiry was not sent. Write on Telegram, WhatsApp or by email.'
              : 'Заявку не удалось отправить. Напишите в Telegram, WhatsApp или на почту.');
        }
      }).then(function () {
        if (button) button.disabled = false;
      });
    });
  }

  /* ----------------------- Клик по e-mail ----------------------- */
  Array.prototype.slice.call(document.querySelectorAll('a.email-link')).forEach(function (a) {
    a.addEventListener('click', function () { reachGoal(GOALS.email); });
  });

  /* -------- Просмотр образца заключения (для ретаргетинга) ------ */
  if (document.body.getAttribute('data-page') === 'sample-report') reachGoal(GOALS.sample);

  /* --------------------------- Год ----------------------------- */
  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
})();

/* ------------------------ Плашка согласия на cookies ----------------------- */
(function () {
  var KEY = 'mk-cookie-consent';
  try { if (localStorage.getItem(KEY)) return; } catch (e) {}

  var isEN = (document.documentElement.getAttribute('lang') || '').toLowerCase().indexOf('en') === 0;
  var bar = document.createElement('div');
  bar.id = 'cookieConsentBanner';
  bar.setAttribute('role', 'dialog');
  bar.setAttribute('aria-live', 'polite');
  bar.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;max-width:680px;margin:0 auto;padding:14px 18px;border:1px solid var(--border,#d8d4ca);border-radius:var(--radius,12px);background:var(--surface,#ffffff);color:var(--ink,#17191a);box-shadow:0 10px 30px rgba(0,0,0,.12);display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;font-size:14px;line-height:1.45;';

  var text = document.createElement('div');
  text.style.cssText = 'flex:1 1 320px;color:var(--ink-2,#4a4f52);';
  text.innerHTML = isEN
    ? 'We use analytics cookies (Yandex Metrica &amp; Google Analytics) to understand site traffic. <a href="/en/privacy/" style="color:var(--accent-ink,inherit);text-decoration:underline;">Privacy notice</a>'
    : 'Мы используем аналитические cookies (Яндекс.Метрика и Google Analytics) для оценки посещаемости. <a href="/privacy/" style="color:var(--accent-ink,inherit);text-decoration:underline;">Подробнее</a>';

  var actions = document.createElement('div');
  actions.style.cssText = 'display:flex;gap:8px;flex-shrink:0;';

  function makeBtn(label, primary) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText = primary
      ? 'padding:8px 14px;border-radius:8px;border:1px solid var(--accent,#1f5c4e);background:var(--accent,#1f5c4e);color:#fff;cursor:pointer;font:inherit;font-weight:500;'
      : 'padding:8px 14px;border-radius:8px;border:1px solid var(--border,#d8d4ca);background:transparent;color:var(--ink,#17191a);cursor:pointer;font:inherit;';
    return b;
  }

  function choose(val) {
    try { localStorage.setItem(KEY, val); } catch (e) {}
    try {
      if (typeof window.gtag === 'function') {
        window.gtag('consent', 'update', { analytics_storage: val });
      }
    } catch (e) {}
    bar.remove();
  }

  var btnDecline = makeBtn(isEN ? 'Decline' : 'Отклонить', false);
  var btnAccept = makeBtn(isEN ? 'Accept' : 'Принять', true);
  btnDecline.addEventListener('click', function () { choose('denied'); });
  btnAccept.addEventListener('click', function () { choose('granted'); });

  actions.appendChild(btnDecline);
  actions.appendChild(btnAccept);
  bar.appendChild(text);
  bar.appendChild(actions);

  if (document.body) document.body.appendChild(bar);
  else document.addEventListener('DOMContentLoaded', function () { document.body.appendChild(bar); });
})();
