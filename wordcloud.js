/*
 * wordcloud.js — full-page word art (plain browser JavaScript).
 *
 * EASIEST: put your words in words.js (a WORDS const) and load it first:
 *   <script src="words.js"></script>
 *   <script src="wordcloud.js"></script>
 * This works when you just double-click the page — no server needed.
 *
 * WORDS can be any of:
 *   const WORDS = [['audience', 10], ['discover', 6], 'crowd'];
 *   const WORDS = { audience: 10, discover: 6, crowd: 1 };
 *   const WORDS = ['audience:10', 'discover:6', 'crowd'];
 *   const WORDS = `paste a paragraph of text here`;
 *
 * If there is no WORDS const, it tries to load words.csv instead:
 *
 * words.csv can be any of these:
 *   word,weight          (optional header row)
 *   audience,10
 *   discover,6
 *   crowd                (no weight = 1; repeated words add up)
 * ...or one word per line, or a comma-separated list, or plain sentences
 * (common words like "the" and "and" are dropped).
 *
 * Note: browsers block fetch() from file:// pages. Serve the folder
 * (e.g. VS Code Live Server, `python -m http.server`, GitHub Pages).
 * If words.csv can't be loaded, a "Choose words.csv" button appears instead.
 *
 * Keys: R = reshuffle, S = download SVG, P = download PNG.
 */
(function () {
  'use strict';

  // ---------- Settings you can tweak ----------
  var CONFIG = {
    csvFile: 'words.csv',
    background: '#f8f9fb',
    maxWords: 80,
    gap: 4,                 // space between words (px)
    margin: 0.04,           // empty edge around the cloud, as a share of the page
    fontFamily: "'Source Sans 3','Source Sans Pro','Segoe UI',Arial,sans-serif",
    palette: [
      '#3d1f66', '#5b1f6b', '#7a2e7a', '#9b3a96', '#2f3f8f', '#3a5a9a',
      '#264f73', '#1f6b6b', '#2e9282', '#3a9a8c', '#2f7d3a', '#3f8f4a',
      '#4a6b1f', '#6b7a1f', '#8a9a3a', '#9a8a3a', '#9a6a3a', '#8a4a2a',
      '#9a3a3a', '#7a2a2a', '#2a2a5a'
    ]
  };

  var STOP_WORDS = new Set((
    'a an the and or but if then so of to in on at by for with from as is are was were be been ' +
    'being it its this that these those there their them they we you your our us i me my he she ' +
    'his her him not no yes do does did done have has had can could will would should may might ' +
    'must shall just also very too than into onto over under up down out about all any some each ' +
    'more most much many such what which who whom whose when where why how only own same other ' +
    'both few again once here off while because until nor'
  ).split(/\s+/));

  // ---------- Read the CSV ----------
  function splitCsvLine(line) {
    var cells = [], cur = '', quoted = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (ch === '"') {
        if (quoted && line[i + 1] === '"') { cur += '"'; i++; }
        else quoted = !quoted;
      } else if ((ch === ',' || ch === ';') && !quoted) {
        cells.push(cur); cur = '';
      } else cur += ch;
    }
    cells.push(cur);
    return cells.map(function (c) { return c.trim(); }).filter(Boolean);
  }

  function parseWords(raw) {
    var counts = new Map();
    function add(word, n) {
      word = word.trim();
      if (word) counts.set(word, (counts.get(word) || 0) + n);
    }
    function addCell(t) {
      var weighted = t.match(/^(.+?)\s*[:=]\s*(\d+(?:\.\d+)?)$/);
      if (weighted) return add(weighted[1], parseFloat(weighted[2]));
      if (/\s/.test(t)) {
        (t.toLowerCase().match(/[\p{L}\p{N}'’-]+/gu) || []).forEach(function (w) {
          w = w.replace(/^['’-]+|['’-]+$/g, '');
          if (w.length > 2 && !STOP_WORDS.has(w)) add(w, 1);
        });
        return;
      }
      add(t, 1);
    }

    raw.replace(/^﻿/, '').split(/\r?\n/).forEach(function (line, index) {
      var cells = splitCsvLine(line);
      if (!cells.length) return;
      // "word,weight" row
      if (cells.length === 2 && /^\d+(\.\d+)?$/.test(cells[1])) {
        add(cells[0], parseFloat(cells[1]));
        return;
      }
      // Skip a header row like "word,weight" / "words,count"
      if (index === 0 && cells.length === 2 && /^(words?|text|term)$/i.test(cells[0])) return;
      cells.forEach(addCell);
    });

    var words = Array.from(counts, function (e) { return { text: e[0], weight: e[1] }; });
    words.sort(function (a, b) { return b.weight - a.weight; });
    words = words.slice(0, CONFIG.maxWords);

    // All the same weight? Vary sizes so it still looks like word art.
    if (words.length > 1 && words.every(function (w) { return w.weight === words[0].weight; })) {
      words.forEach(function (w) { w.weight = 1 + Math.pow(Math.random(), 3) * 9; });
      words.sort(function (a, b) { return b.weight - a.weight; });
    }
    return words;
  }

  // ---------- Measure text with a canvas ----------
  var ctx = document.createElement('canvas').getContext('2d');
  function measure(text, size) {
    ctx.font = size + 'px ' + CONFIG.fontFamily;
    var m = ctx.measureText(text);
    var above = m.actualBoundingBoxAscent !== undefined ? m.actualBoundingBoxAscent : size * 0.74;
    var below = m.actualBoundingBoxDescent !== undefined ? m.actualBoundingBoxDescent : size * 0.23;
    return { w: m.width, above: above, below: below };
  }

  // ---------- Spiral layout ----------
  function layout(words, width, height) {
    var C = CONFIG;
    var mx = width * C.margin, my = height * C.margin;
    var inner = { left: mx, right: width - mx, top: my, bottom: height - my };
    var cx = width / 2, cy = height / 2;
    var aspect = (inner.right - inner.left) / (inner.bottom - inner.top);

    // Font sizes scale with the page and with how many words there are
    var maxFont = Math.min(width * 0.13, height * 0.22) * Math.min(1, Math.sqrt(35 / words.length) * 1.1);
    var minFont = Math.max(12, maxFont * 0.24);

    var maxW = words[0].weight, minW = words[words.length - 1].weight;
    var placed = [];

    function hits(r) {
      return placed.some(function (p) {
        return r.x1 < p.x2 + C.gap && r.x2 + C.gap > p.x1 &&
               r.y1 < p.y2 + C.gap && r.y2 + C.gap > p.y1;
      });
    }

    words.forEach(function (word) {
      var t = maxW === minW ? 1 : (word.weight - minW) / (maxW - minW);
      var size = minFont + (maxFont - minFont) * Math.sqrt(t);
      var limit = (inner.right - inner.left) * 0.9;
      while (measure(word.text, size).w > limit && size > 10) size *= 0.95;

      var done = false;
      for (var tries = 0; tries < 8 && !done; tries++) {
        var box = measure(word.text, size);
        var h = box.above + box.below;
        var start = Math.random() * Math.PI * 2;
        var step = Math.max(1, Math.min(width, height) / 600);
        for (var i = 0; i < 12000; i++) {
          var theta = i * 0.08;
          var r = step * theta;
          var x = cx + r * Math.cos(theta + start) * aspect * 0.8;
          var y = cy + r * Math.sin(theta + start);
          var rect = { x1: x - box.w / 2, x2: x + box.w / 2, y1: y - h / 2, y2: y + h / 2 };
          if (rect.x1 < inner.left || rect.x2 > inner.right ||
              rect.y1 < inner.top || rect.y2 > inner.bottom) {
            if (r > Math.max(width, height)) break;
            continue;
          }
          if (!hits(rect)) {
            rect.text = word.text;
            rect.size = size;
            rect.x = x;
            rect.baseline = rect.y1 + box.above;
            rect.colour = C.palette[Math.floor(Math.random() * C.palette.length)];
            placed.push(rect);
            done = true;
            break;
          }
        }
        if (!done) size *= 0.85;
      }
    });

    // Centre the group on the page
    if (placed.length) {
      var minX = Math.min.apply(null, placed.map(function (p) { return p.x1; }));
      var maxX = Math.max.apply(null, placed.map(function (p) { return p.x2; }));
      var minY = Math.min.apply(null, placed.map(function (p) { return p.y1; }));
      var maxY = Math.max.apply(null, placed.map(function (p) { return p.y2; }));
      var dx = cx - (minX + maxX) / 2, dy = cy - (minY + maxY) / 2;
      placed.forEach(function (p) { p.x += dx; p.baseline += dy; });
    }
    return placed;
  }

  // ---------- Build the SVG ----------
  function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function toSvg(placed, width, height) {
    var texts = placed.map(function (p) {
      return '<text x="' + p.x.toFixed(1) + '" y="' + p.baseline.toFixed(1) +
        '" font-size="' + p.size.toFixed(1) + '" fill="' + p.colour + '">' + esc(p.text) + '</text>';
    }).join('');
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height + '" ' +
      'width="' + width + '" height="' + height + '" style="display:block">' +
      '<rect width="' + width + '" height="' + height + '" fill="' + CONFIG.background + '"/>' +
      '<g font-family="' + esc(CONFIG.fontFamily) + '" text-anchor="middle">' + texts + '</g></svg>';
  }

  // ---------- Page setup ----------
  var root, toolbar, words = [], svg = '', size = { w: 0, h: 0 };

  function setupPage() {
    document.documentElement.style.cssText = 'margin:0;height:100%';
    document.body.style.cssText = 'margin:0;height:100%;overflow:hidden;background:' + CONFIG.background;

    root = document.createElement('div');
    root.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:' + CONFIG.background;
    document.body.appendChild(root);

    // Small toolbar, bottom-right, only visible on hover
    toolbar = document.createElement('div');
    toolbar.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:2147483647;display:flex;gap:6px;' +
      'opacity:0;transition:opacity .2s';
    toolbar.onmouseenter = function () { toolbar.style.opacity = '1'; };
    toolbar.onmouseleave = function () { toolbar.style.opacity = '0'; };
    addButton(toolbar, 'Reshuffle', draw);
    addButton(toolbar, 'Reload words', function () { location.reload(); });
    addButton(toolbar, 'SVG', downloadSvg);
    addButton(toolbar, 'PNG', downloadPng);
    document.body.appendChild(toolbar);

    var timer;
    window.addEventListener('resize', function () {
      clearTimeout(timer);
      timer = setTimeout(draw, 200);
    });
    document.addEventListener('keydown', function (e) {
      if (e.target.tagName === 'INPUT') return;
      var k = e.key.toLowerCase();
      if (k === 'r') draw();
      if (k === 's') downloadSvg();
      if (k === 'p') downloadPng();
    });
  }

  function addButton(parent, label, fn) {
    var b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = 'font:13px system-ui,sans-serif;padding:6px 10px;border:0;border-radius:5px;' +
      'background:rgba(0,0,0,.65);color:#fff;cursor:pointer';
    b.onclick = fn;
    parent.appendChild(b);
    return b;
  }

  function draw() {
    if (!words.length) return;
    size = { w: window.innerWidth, h: window.innerHeight };
    svg = toSvg(layout(words, size.w, size.h), size.w, size.h);
    root.innerHTML = svg;
  }

  function message(text, withPicker) {
    root.innerHTML = '<div style="height:100%;display:flex;flex-direction:column;gap:14px;align-items:center;' +
      'justify-content:center;font:18px system-ui,sans-serif;color:#333;text-align:center;padding:20px"></div>';
    var box = root.firstChild;
    var p = document.createElement('div');
    p.textContent = text;
    box.appendChild(p);
    if (withPicker) {
      var input = document.createElement('input');
      input.type = 'file';
      input.accept = '.csv,.txt,text/csv,text/plain';
      input.style.display = 'none';
      input.onchange = function () {
        var f = input.files[0];
        if (f) f.text().then(useText);
      };
      box.appendChild(input);
      addButton(box, 'Choose ' + CONFIG.csvFile, function () { input.click(); }).style.fontSize = '16px';
    }
  }

  function useText(text) {
    words = parseWords(text);
    if (!words.length) return message(CONFIG.csvFile + ' has no words in it.', true);
    draw();
  }

  // Turn the WORDS const from words.js into the same text format the CSV uses
  function wordsConstToText(list) {
    if (typeof list === 'string') return list;
    if (!Array.isArray(list)) {
      // { audience: 10, discover: 6 }
      return Object.keys(list).map(function (k) { return '"' + k + '",' + list[k]; }).join('\n');
    }
    return list.map(function (item) {
      if (Array.isArray(item)) return '"' + item[0] + '",' + (item[1] || 1);            // ['audience', 10]
      if (item && typeof item === 'object') return '"' + (item.text || item.word) + '",' + (item.weight || item.size || 1); // {text, weight}
      return '"' + String(item).replace(/"/g, '""') + '"';                             // 'audience' or 'audience:10'
    }).join('\n');
  }

  function loadCsv() {
    // Prefer the WORDS const from words.js (works when opening the page as a file)
    if (typeof WORDS !== 'undefined') return useText(wordsConstToText(WORDS));
    if (typeof window.WORDS !== 'undefined') return useText(wordsConstToText(window.WORDS));

    message('Loading ' + CONFIG.csvFile + '…');
    fetch(CONFIG.csvFile + '?t=' + Date.now())
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.text();
      })
      .then(useText)
      .catch(function () {
        message('Could not load ' + CONFIG.csvFile + ' (if you opened the page as a file, browsers block this).', true);
      });
  }

  // ---------- Downloads ----------
  function download(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function downloadSvg() {
    if (svg) download(new Blob([svg], { type: 'image/svg+xml' }), 'wordcloud.svg');
  }

  function downloadPng() {
    if (!svg) return;
    var scale = 2; // sharper image
    var img = new Image();
    img.onload = function () {
      var c = document.createElement('canvas');
      c.width = size.w * scale;
      c.height = size.h * scale;
      var g = c.getContext('2d');
      g.scale(scale, scale);
      g.drawImage(img, 0, 0);
      c.toBlob(function (b) { download(b, 'wordcloud.png'); });
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  // ---------- Start ----------
  function start() {
    setupPage();
    loadCsv();
  }
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
})();