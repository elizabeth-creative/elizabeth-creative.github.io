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

  /* ---------- layout (in real pixels, so titles stay readable on phones) ---------- */
  var pen = document.createElement("canvas").getContext("2d");
  var FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif";
  function textWidth(text, size) {
    pen.font = "600 " + size + "px " + FONT;
    return pen.measureText(text).width;
  }
  function wrap(text, size, max) {
    var lines = [];
    text.split(/\s+/).forEach(function (w) {
      var last = lines.length - 1;
      if (last >= 0 && (w === "-" || textWidth(lines[last] + " " + w, size) <= max)) lines[last] += " " + w;
      else lines.push(w);
    });
    return lines;
  }

  /* Title inside the bubble if it fits, otherwise underneath. Features are left off here; the track list has them. */
  function label(t) {
    var name = t.title.replace(/\s*[(\[](feat|ft|with)\b.*$/i, "");
    for (var size = 15; size >= 10; size--) {
      for (var max = t.r * 1.8; max > t.r * 0.8; max -= 4) {
        var lines = wrap(name, size, max), line = size * 1.2;
        var fits = lines.every(function (l, i) {
          var y = (Math.abs(i - (lines.length - 1) / 2) + 0.4) * line;
          return y < t.r && textWidth(l, size) / 2 < Math.sqrt(t.r * t.r - y * y) - 3;
        });
        if (fits) return { inside: true, lines: lines, size: size, line: line };
      }
    }
    var under = wrap(name, 11, 88);
    return {
      inside: false, lines: under, size: 11, line: 13, height: under.length * 13 + 3,
      width: Math.max.apply(null, under.map(function (l) { return textWidth(l, 11); }))
    };
  }

  /* Place the biggest songs first, each as close to the middle as it can get */
  function pack(tracks, width) {
    var most = Math.max.apply(null, tracks.map(function (t) { return t.plays; }));
    var big = Math.min(112, width * 0.2), pad = 5, out = [];
    function circleHitsBox(c, b) {
      var dx = Math.max(b.x - b.w / 2 - c.x, 0, c.x - b.x - b.w / 2), dy = Math.max(b.y - c.y, 0, c.y - b.y - b.h);
      return dx * dx + dy * dy < (c.r + pad) * (c.r + pad);
    }
    function box(o, x, y) { return o.label.inside ? null : { x: x, y: y + o.r + 3, w: o.label.width, h: o.label.height }; }
    tracks.forEach(function (t) {
      t.r = Math.max(5, big * Math.sqrt(t.plays / most));
      t.label = label(t);
      t.half = t.label.inside ? t.r : Math.max(t.r, t.label.width / 2);
    });
    tracks.slice().sort(function (a, b) { return b.r - a.r; }).forEach(function (o) {
      var best = null, side = width / 2 - o.half - 2;
      for (var reach = width; !best; reach *= 2) {
        for (var y = -reach; y <= reach; y += 4) {
          for (var x = -side; x <= side; x += 4) {
            var score = x * x * 0.45 + (y + (o.label.inside ? 0 : o.label.height / 2)) * (y + (o.label.inside ? 0 : o.label.height / 2));
            if (best && score >= best.score) continue;
            var c = { x: x, y: y, r: o.r }, mine = box(o, x, y);
            var free = out.every(function (q) {
              if (Math.hypot(q.x - x, q.y - y) < q.r + o.r + pad) return false;
              if (q.box && circleHitsBox(c, q.box)) return false;
              if (mine && circleHitsBox(q, mine)) return false;
              return !(mine && q.box && Math.abs(mine.x - q.box.x) < (mine.w + q.box.w) / 2 + 7 && mine.y < q.box.y + q.box.h + 3 && q.box.y < mine.y + mine.h + 3);
            });
            if (free) best = { x: x, y: y, score: score };
          }
        }
      }
      o.x = best.x; o.y = best.y; o.box = box(o, best.x, best.y);
      out.push(o);
    });
    return out;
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
    box.hidden = false;
    var out = pack(tracks, Math.min(box.clientWidth, 640));
    var x0 = edge(function (t) { return t.x - t.half; }, Math.min) - 2, x1 = edge(function (t) { return t.x + t.half; }, Math.max) + 2;
    var y0 = edge(function (t) { return t.y - t.r; }, Math.min) - 2, y1 = edge(function (t) { return t.box ? t.box.y + t.box.h : t.y + t.r; }, Math.max) + 2;
    var pic = svg("svg", { viewBox: [x0, y0, x1 - x0, y1 - y0].join(" "), role: "img", "aria-label": "Songs as bubbles, sized by plays" + (rated ? " and colored by rating" : "") });
    pic.style.maxWidth = x1 - x0 + "px";
    out.forEach(function (t, i) {
      var tier = TIERS.findIndex(function (x) { return t.rating >= x[0]; });
      var fill = !rated ? colors[i % 4] : t.rating === null ? "#dfe2e4" : colors[tier];
      var g = svg("g", {}), l = t.label;
      g.appendChild(svg("title", {}, t.title + (t.rating !== null ? ", " + t.rating + "/10" : "")));
      g.appendChild(svg("circle", { cx: t.x, cy: t.y, r: t.r, fill: fill }));
      l.lines.forEach(function (line, n) {
        var y = l.inside ? t.y + (n - (l.lines.length - 1) / 2) * l.line : t.box.y + (n + 0.5) * l.line;
        g.appendChild(svg("text", { x: t.x, y: y, "font-size": l.size, "font-weight": 600, "font-family": FONT, fill: l.inside ? textOn(fill) : "#3d4144", "text-anchor": "middle", "dominant-baseline": "central" }, line));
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
    function show(colors) {
      draw(box, tracks, colors);
      var width = box.clientWidth, timer;
      window.addEventListener("resize", function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          if (box.clientWidth !== width) { width = box.clientWidth; draw(box, tracks, colors); }
        }, 200);
      });
    }
    img.onload = function () {
      var colors;
      try { colors = palette(img); } catch (e) { colors = FALLBACK; }
      show(colors);
    };
    img.onerror = function () { show(FALLBACK); };
    img.src = box.dataset.cover;
  }

  window.albumPalette = palette;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
