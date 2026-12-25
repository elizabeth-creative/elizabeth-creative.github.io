/* Bubble picture on album pages.
   Size = plays, color = my rating. The colors are read from the album cover. */
(function () {
  var TIERS = [[9, "9–10"], [7, "7–8"], [5, "5–6"], [0, "1–4"]];
  var FALLBACK = ["#3d4144", "#6f777d", "#a3abb0", "#cfd4d7"];

  /* ---------- color helpers ---------- */
  function lab(c) {
    var v = c.map(function (x) {
      x /= 255;
      return x > 0.04045 ? Math.pow((x + 0.055) / 1.055, 2.4) : x / 12.92;
    });
    function f(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
    var x = f((0.4124 * v[0] + 0.3576 * v[1] + 0.1805 * v[2]) / 0.95047);
    var y = f(0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]);
    var z = f((0.0193 * v[0] + 0.1192 * v[1] + 0.9505 * v[2]) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
  function chroma(l) { return Math.hypot(l[1], l[2]); }
  function hex(c) {
    return "#" + c.map(function (x) { return ("0" + Math.round(x).toString(16)).slice(-2); }).join("");
  }
  function mix(c, to, t) { return c.map(function (x) { return x + (to - x) * t; }); }

  /* Four colors from the cover, the most vivid first */
  function palette(img) {
    var n = 72, canvas = document.createElement("canvas");
    canvas.width = canvas.height = n;
    var ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, n, n);
    var data = ctx.getImageData(0, 0, n, n).data, px = [], i, k;
    for (i = 0; i < data.length; i += 4) {
      var rgb = [data[i], data[i + 1], data[i + 2]];
      px.push({ rgb: rgb, lab: lab(rgb) });
    }

    /* group similar pixels (k-means, always starting the same way) */
    var centers = [px[0].lab], near = px.map(function () { return Infinity; });
    while (centers.length < 14) {
      var far = 0, last = centers[centers.length - 1];
      for (i = 0; i < px.length; i++) {
        near[i] = Math.min(near[i], dist(px[i].lab, last));
        if (near[i] > near[far]) far = i;
      }
      centers.push(px[far].lab);
    }
    var groups;
    for (var round = 0; round < 10; round++) {
      groups = centers.map(function () { return []; });
      px.forEach(function (p) {
        var best = 0;
        for (k = 1; k < centers.length; k++) {
          if (dist(p.lab, centers[k]) < dist(p.lab, centers[best])) best = k;
        }
        groups[best].push(p);
      });
      centers = centers.map(function (c, g) {
        if (!groups[g].length) return c;
        return [0, 1, 2].map(function (d) {
          return groups[g].reduce(function (s, p) { return s + p.lab[d]; }, 0) / groups[g].length;
        });
      });
    }

    /* use a real pixel from each group; skip specks and near-white (invisible on the page) */
    var found = [];
    groups.forEach(function (g, gi) {
      if (g.length < px.length * 0.006) return;
      var p = g.reduce(function (a, b) {
        return dist(b.lab, centers[gi]) < dist(a.lab, centers[gi]) ? b : a;
      });
      if (p.lab[0] < 90) found.push({ rgb: p.rgb, lab: p.lab, share: g.length / px.length });
    });
    if (!found.length) return FALLBACK;

    function appeal(c) { return (chroma(c.lab) + 12) * Math.pow(c.share, 0.3); }
    var picked = [found.reduce(function (a, b) { return appeal(b) > appeal(a) ? b : a; })];
    while (picked.length < 4) {
      var next = null, top = 0;
      found.forEach(function (c) {
        var gap = Math.min.apply(null, picked.map(function (p) { return dist(p.lab, c.lab); }));
        var score = gap * Math.pow(appeal(c), 0.5);
        if (gap > 13 && score > top) { top = score; next = c; }
      });
      if (!next) break;
      picked.push(next);
    }
    /* covers with only a few colors: add lighter or darker shades of them */
    for (var s = 0; picked.length < 4 && s < 12; s++) {
      var base = picked[s % picked.length];
      var shade = mix(base.rgb, base.lab[0] > 60 ? 0 : 255, 0.3 + 0.05 * s), sl = lab(shade);
      if (sl[0] < 90 && picked.every(function (p) { return dist(p.lab, sl) > 13; })) {
        picked.push({ rgb: shade, lab: sl });
      }
    }
    while (picked.length < 4) picked.push(picked[picked.length - 1]);

    function vivid(c) { return chroma(c.lab) + (100 - c.lab[0]) * 0.25; }
    picked.sort(function (a, b) { return vivid(b) - vivid(a); });
    return picked.map(function (c) { return hex(c.rgb); });
  }

  function textOn(color) {
    var c = [1, 3, 5].map(function (i) { return parseInt(color.substr(i, 2), 16); });
    return lab(c)[0] < 58 ? "#fff" : "#1d1f21";
  }

  /* ---------- layout ---------- */
  function pack(tracks) {
    var most = Math.max.apply(null, tracks.map(function (t) { return t.plays; })), out = [];
    tracks.forEach(function (t) { t.r = Math.max(9, 95 * Math.sqrt(t.plays / most)); });
    tracks.slice().sort(function (a, b) { return b.r - a.r; }).forEach(function (o) {
      if (!out.length) { o.x = o.y = 0; out.push(o); return; }
      var best = null;
      out.forEach(function (q) {
        for (var a = 0; a < 360; a += 3) {
          var d = q.r + o.r + 3;
          var x = q.x + d * Math.cos(a * Math.PI / 180), y = q.y + d * Math.sin(a * Math.PI / 180);
          if (!out.every(function (z) { return Math.hypot(z.x - x, z.y - y) >= z.r + o.r + 2.9; })) continue;
          var score = Math.hypot(x * 0.6 - 40, y * 1.25);
          if (!best || score < best.score) best = { x: x, y: y, score: score };
        }
      });
      o.x = best.x; o.y = best.y; out.push(o);
    });
    return out;
  }

  /* The song's name if it fits in the bubble, otherwise its track number */
  function label(t) {
    var name = t.title.replace(/\s*[(\[](feat|ft|with)\b.*$/i, "").replace(/\s+-\s+.*$/, "");
    var lines = [];
    name.split(/\s+/).forEach(function (w) {
      var last = lines.length - 1;
      if (last >= 0 && (lines[last] + " " + w).length <= 11) lines[last] += " " + w;
      else lines.push(w);
    });
    var fits = lines.every(function (l, i) {
      var y = (Math.abs(i - (lines.length - 1) / 2) + 0.5) * 17;
      return y < t.r && l.length * 4.1 < Math.sqrt(t.r * t.r - y * y) - 4;
    });
    return fits ? { lines: lines, size: 14 } : { lines: [String(t.number)], size: Math.min(14, t.r * 0.95) };
  }

  function svg(tag, attrs, text) {
    var e = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text) e.textContent = text;
    return e;
  }

  function draw(box, tracks, colors) {
    var rated = tracks.some(function (t) { return t.rating !== null; });
    function edge(fn, pick) { return pick.apply(null, tracks.map(fn)); }
    var out = pack(tracks);
    var x0 = edge(function (t) { return t.x - t.r; }, Math.min) - 2, x1 = edge(function (t) { return t.x + t.r; }, Math.max) + 2;
    var y0 = edge(function (t) { return t.y - t.r; }, Math.min) - 2, y1 = edge(function (t) { return t.y + t.r; }, Math.max) + 2;
    var pic = svg("svg", { viewBox: [x0, y0, x1 - x0, y1 - y0].join(" "), role: "img", "aria-label": "Songs as bubbles, sized by plays" + (rated ? " and colored by rating" : "") });
    pic.style.maxWidth = (x1 - x0) * 1.25 + "px";
    out.forEach(function (t, i) {
      var tier = TIERS.findIndex(function (x) { return t.rating >= x[0]; });
      var fill = !rated ? colors[i % 4] : t.rating === null ? "#dfe2e4" : colors[tier];
      var g = svg("g", {}), l = label(t);
      g.appendChild(svg("title", {}, t.title + (t.rating !== null ? ", " + t.rating + "/10" : "")));
      g.appendChild(svg("circle", { cx: t.x, cy: t.y, r: t.r, fill: fill }));
      l.lines.forEach(function (line, n) {
        g.appendChild(svg("text", { x: t.x, y: t.y + (n - (l.lines.length - 1) / 2) * 17, "font-size": l.size, "font-weight": 600, fill: textOn(fill), "text-anchor": "middle", "dominant-baseline": "central" }, line));
      });
      pic.appendChild(g);
    });
    var target = box.querySelector(".album-bubbles__picture");
    target.innerHTML = "";
    target.appendChild(pic);

    if (rated) {
      var key = box.querySelector(".album-bubbles__key");
      key.innerHTML = "<span>My rating</span>";
      TIERS.forEach(function (t, i) {
        var item = document.createElement("span"), dot = document.createElement("i");
        dot.style.background = colors[i];
        item.appendChild(dot);
        item.appendChild(document.createTextNode(t[1]));
        key.appendChild(item);
      });
    }
    box.hidden = false;
  }

  function start() {
    var box = document.querySelector(".album-bubbles");
    if (!box) return;
    var tracks = [];
    document.querySelectorAll(".album-track").forEach(function (li, i) {
      var plays = Number(li.dataset.plays);
      if (plays > 0) tracks.push({ number: i + 1, title: li.dataset.title, plays: plays, rating: li.dataset.rating ? Number(li.dataset.rating) : null });
    });
    if (!tracks.length) return;
    var img = new Image();
    img.onload = function () {
      var colors;
      try { colors = palette(img); } catch (e) { colors = FALLBACK; }
      draw(box, tracks, colors);
    };
    img.onerror = function () { draw(box, tracks, FALLBACK); };
    img.src = box.dataset.cover;
  }

  window.albumPalette = palette;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
