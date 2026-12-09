// Maskob i18n — English / Urdu / Bengali on top of the Arabic UI.
// Translates at display time only: stored data and internal comparisons stay Arabic.
(function () {
  var D = window.__MASKOB_I18N || { dict: {}, partial: [] };
  var LANGS = { ar: ['العربية', 'rtl', -1], en: ['English', 'ltr', 0], ur: ['اردو', 'rtl', 1], bn: ['বাংলা', 'ltr', 2] };
  var LOCALES = { ar: 'ar-u-nu-latn-ca-gregory', en: 'en-GB', ur: 'ur-PK-u-nu-latn', bn: 'bn-BD-u-nu-latn' };
  var KEY = 'maskob-lang';
  var lang = 'ar';
  try { lang = localStorage.getItem(KEY) || 'ar'; } catch (e) { }
  if (!LANGS[lang]) lang = 'ar';
  var idx = LANGS[lang][2], dir = LANGS[lang][1];
  window.MASKOB_LANG = lang;
  window.MASKOB_LOCALE = LOCALES[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = dir;

  var AR = /[؀-ۿ]/;
  var EDGE = ' \t\n:،,.;؛\\-—–·()|/«»"\'+…؟?!';
  var cache = new Map();
  var partialRe = null;
  if (idx >= 0 && D.partial.length) {
    var esc = D.partial.map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
    partialRe = new RegExp('(?<![\\u0600-\\u06FF])(' + esc.join('|') + ')(?![\\u0600-\\u06FF])', 'g');
  }
  function look(k) { var v = D.dict[k]; return v ? v[idx] : null; }
  function tr(s) {
    if (idx < 0 || !s || !AR.test(s)) return s;
    var c = cache.get(s); if (c !== undefined) return c;
    var a = 0, b = s.length;
    while (a < b && EDGE.indexOf(s[a]) >= 0) a++;
    while (b > a && EDGE.indexOf(s[b - 1]) >= 0) b--;
    var core = s.slice(a, b), hit = look(core), out;
    if (hit) out = s.slice(0, a) + hit + s.slice(b);
    else if (partialRe) out = s.replace(partialRe, function (m) { return look(m) || m; });
    else out = s;
    if (cache.size > 20000) cache.clear();
    cache.set(s, out);
    return out;
  }
  function trLines(s) { return typeof s === 'string' ? s.split('\n').map(tr).join('\n') : s; }
  window.MaskobT = tr;

  // ---- template (before the runtime compiles it)
  function trTemplate(t) {
    var piece = function (txt) {
      return txt.split(/(\{\{[\s\S]*?\}\})/).map(function (p) { return p.indexOf('{{') === 0 ? p : tr(p); }).join('');
    };
    t = t.replace(/(\s(?:placeholder|title|aria-label|alt)=")([^"]*)"/g, function (m, a, v) { return AR.test(v) ? a + piece(v) + '"' : m; });
    t = t.replace(/>([^<]+)</g, function (m, v) { return AR.test(v) ? '>' + piece(v) + '<' : m; });
    return t.replace(/dir="rtl"/g, 'dir="' + dir + '"');
  }
  if (idx >= 0 && typeof window.__dcTemplate === 'string') window.__dcTemplate = trTemplate(window.__dcTemplate);

  // ---- live DOM (values computed by the app: toasts, tables, menus…)
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, NOSCRIPT: 1 };
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  function doText(n) {
    var p = n.parentNode; if (!p || SKIP[p.nodeName] || (p.isContentEditable)) return;
    var v = n.nodeValue; if (!v || !AR.test(v)) return;
    var o = tr(v); if (o !== v) n.nodeValue = o;
  }
  function doEl(el) {
    if (SKIP[el.nodeName] && el.nodeName !== 'INPUT' && el.nodeName !== 'TEXTAREA') return;
    for (var i = 0; i < ATTRS.length; i++) {
      var v = el.getAttribute && el.getAttribute(ATTRS[i]);
      if (v && AR.test(v)) { var o = tr(v); if (o !== v) el.setAttribute(ATTRS[i], o); }
    }
    if (el.nodeName === 'HTML' || el.nodeName === 'BODY') return;
    var d = el.getAttribute && el.getAttribute('dir');
    if (d === 'rtl' && dir === 'ltr' && !el.hasAttribute('data-keep-dir')) el.setAttribute('dir', 'ltr');
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1 || SKIP[root.nodeName] && root.nodeName !== 'INPUT' && root.nodeName !== 'TEXTAREA') { if (root.nodeType === 1) doEl(root); return; }
    doEl(root);
    var w = document.createTreeWalker(root, 5, null), n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n); }
  }
  if (idx >= 0) {
    var start = function () {
      walk(document.body);
      new MutationObserver(function (ms) {
        for (var i = 0; i < ms.length; i++) {
          var m = ms[i];
          if (m.type === 'characterData') doText(m.target);
          else if (m.type === 'attributes') doEl(m.target);
          else for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
        }
      }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS.concat(['dir']) });
      document.title = tr(document.title);
    };
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
    var A = window.alert, C = window.confirm, P = window.prompt;
    window.alert = function (m) { return A.call(window, trLines(m)); };
    window.confirm = function (m) { return C.call(window, trLines(m)); };
    window.prompt = function (m, d) { return P.call(window, trLines(m), d); };
    // Excel exports: translate header/label cells that exactly match UI text
    var hookX = function () {
      var X = window.XLSX; if (!X || !X.utils || X.utils.__mi18n) return !!(X && X.utils);
      var cell = function (v) { return typeof v === 'string' && AR.test(v) && look(v.trim()) ? tr(v) : v; };
      var aoa = X.utils.aoa_to_sheet, js = X.utils.json_to_sheet;
      X.utils.aoa_to_sheet = function (rows, o) { return aoa.call(this, (rows || []).map(function (r) { return Array.isArray(r) ? r.map(cell) : r; }), o); };
      X.utils.json_to_sheet = function (rows, o) {
        rows = (rows || []).map(function (r) { var n = {}; Object.keys(r).forEach(function (k) { n[cell(k)] = cell(r[k]); }); return n; });
        if (o && o.header) o = Object.assign({}, o, { header: o.header.map(cell) });
        return js.call(this, rows, o);
      };
      X.utils.__mi18n = 1; return true;
    };
    var tries = 0, t = setInterval(function () { if (hookX() || ++tries > 120) clearInterval(t); }, 500);
  }

  // ---- language switcher (outside the app tree, also on the login screen)
  function switcher() {
    if (document.getElementById('mi18n')) return;
    var bar = document.createElement('div');
    bar.id = 'mi18n'; bar.setAttribute('data-noprint', ''); bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Language');
    bar.title = 'Language · اللغة · زبان · ভাষা';
    Object.keys(LANGS).forEach(function (k) {
      var btn = document.createElement('button');
      btn.type = 'button'; btn.textContent = LANGS[k][0]; btn.lang = k;
      if (k === lang) { btn.className = 'on'; btn.setAttribute('aria-pressed', 'true'); }
      btn.onclick = function () { if (k === lang) return; try { localStorage.setItem(KEY, k); } catch (e) { } location.reload(); };
      bar.appendChild(btn);
    });
    document.body.appendChild(bar);
  }
  var css = document.createElement('style');
  css.textContent = '#mi18n{position:fixed;top:8px;inset-inline-end:16px;z-index:2147483000;display:flex;gap:2px;padding:3px;border:1px solid #C9DCF0;border-radius:10px;background:#fff;box-shadow:0 2px 8px rgba(15,74,133,.10)}' +
    '#mi18n button{font:500 12px/1 "IBM Plex Sans Arabic","Noto Sans Bengali",sans-serif;padding:6px 10px;border:0;border-radius:7px;background:transparent;color:#0F4A85;cursor:pointer;white-space:nowrap}' +
    '#mi18n button:hover{background:#E8F0F9}#mi18n button.on{background:#1860A8;color:#fff;cursor:default}' +
    '@media (max-width:640px){#mi18n{top:auto;bottom:10px}}' +
    '@media print{#mi18n{display:none!important}}' +
    'html[lang=bn] body,html[lang=bn] input,html[lang=bn] select,html[lang=bn] button,html[lang=bn] textarea{font-family:"IBM Plex Sans Arabic","Noto Sans Bengali",sans-serif!important}' +
    'html[lang=ur] body,html[lang=ur] input,html[lang=ur] select,html[lang=ur] button,html[lang=ur] textarea{font-family:"IBM Plex Sans Arabic","Noto Naskh Arabic",sans-serif!important}';
  document.head.appendChild(css);
  if (lang === 'bn') { var f = document.createElement('link'); f.rel = 'stylesheet'; f.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;500;600;700&display=swap'; document.head.appendChild(f); }
  if (document.body) switcher(); else document.addEventListener('DOMContentLoaded', switcher);
})();
