/* Album pages: colors for the S-F letters, and the graphs (tier list, flow, taste map, makeup, bubbles).
   Everything uses the main color of the album cover: darkest for S, lighter down to D, and plain white for F. */
(function () {
  var TIERS = { S: 10, A: 8, B: 6, C: 4, D: 2.5 }; /* how deep each color is, out of 10 */
  var OUTLINE = "#a9afb3";
  var FALLBACK = [61, 65, 68];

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

  /* The two main colors of the cover: the first is for ratings, the second for the lyric graphs */
  /* groups similar pixels of a picture (k-means, always starting the same way) */
  function pixelGroups(img, n, count, rounds) {
    var canvas = document.createElement("canvas");
    canvas.width = canvas.height = n;
    var ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, n, n);
    var data = ctx.getImageData(0, 0, n, n).data, px = [], i, k;
    for (i = 0; i < data.length; i += 4) {
      var rgb = [data[i], data[i + 1], data[i + 2]];
      px.push({ rgb: rgb, lab: lab(rgb) });
    }
    var centers = [px[0].lab], near = px.map(function () { return Infinity; });
    while (centers.length < count) {
      var far = 0, last = centers[centers.length - 1];
      for (i = 0; i < px.length; i++) {
        near[i] = Math.min(near[i], dist(px[i].lab, last));
        if (near[i] > near[far]) far = i;
      }
      centers.push(px[far].lab);
    }
    var groups;
    for (var round = 0; round < rounds; round++) {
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
    return { px: px, groups: groups, centers: centers };
  }

  /* the 6 main colors of a cover, dark to light: big or vivid areas first, skipping near-repeats */
  function coverPalette(img) {
    var found = pixelGroups(img, 100, 18, 12), list = [], picked = [];
    found.groups.forEach(function (g, gi) {
      if (g.length < found.px.length * 0.006) return;
      var p = g.reduce(function (a, b) { return dist(b.lab, found.centers[gi]) < dist(a.lab, found.centers[gi]) ? b : a; });
      list.push({ rgb: p.rgb, lab: p.lab, score: Math.sqrt(g.length / found.px.length) * (chroma(p.lab) + 18) });
    });
    list.sort(function (a, b) { return b.score - a.score; });
    for (var gap = 26; picked.length < 6 && gap > 8; gap -= 4) {
      list.forEach(function (c) {
        if (picked.length < 6 && picked.every(function (o) { return dist(o.lab, c.lab) > gap; })) picked.push(c);
      });
    }
    return picked.sort(function (a, b) { return a.lab[0] - b.lab[0]; }).map(function (c) { return hex(c.rgb); });
  }

  function coverColors(img) {
    var all = pixelGroups(img, 72, 14, 10), px = all.px, groups = all.groups, centers = all.centers;

    /* use a real pixel from each group; skip specks and near-white (invisible on the page) */
    var found = [];
    groups.forEach(function (g, gi) {
      if (g.length < px.length * 0.006) return;
      var p = g.reduce(function (a, b) {
        return dist(b.lab, centers[gi]) < dist(a.lab, centers[gi]) ? b : a;
      });
      if (p.lab[0] < 90) found.push({ rgb: p.rgb, lab: p.lab, share: g.length / px.length });
    });
    if (!found.length) return [FALLBACK, FALLBACK];

    /* The main color is vivid and covers a lot of the picture (counting similar shades together) */
    function hue(c) { return Math.atan2(c.lab[2], c.lab[1]) * 180 / Math.PI; }
    found.forEach(function (c) {
      var area = found.reduce(function (sum, o) {
        var gap = Math.abs(hue(c) - hue(o));
        var gray = chroma(c.lab) < 8, alike = gray ? chroma(o.lab) < 8 : chroma(o.lab) >= 8 && Math.min(gap, 360 - gap) < 25;
        return sum + (alike ? o.share : 0);
      }, 0);
      c.score = (chroma(c.lab) + 10) * Math.sqrt(area) * Math.pow(c.share, 0.15);
      /* most covers have a person on them: prefer the artwork's color over skin tones */
      if (hue(c) > 25 && hue(c) < 78 && chroma(c.lab) > 8 && chroma(c.lab) < 48) c.score *= 0.55;
    });
    function best(list) { return list.reduce(function (a, b) { return b.score > a.score ? b : a; }); }
    var main = best(found), others = found.filter(function (c) {
      var gap = Math.abs(hue(c) - hue(main));
      return chroma(c.lab) > 20 && (chroma(main.lab) < 8 || Math.min(gap, 360 - gap) > 45);
    });
    return [main.rgb, others.length ? best(others).rgb : FALLBACK];
  }
  function mainColor(img) { return coverColors(img)[0]; }

  /* 10/10 is the full color; lower ratings get lighter in even steps */
  function shade(color, rating) {
    var c = lab(color), h = Math.atan2(c[2], c[1]) * 180 / Math.PI;
    var yellow = h > 78 && h < 115 && chroma(c) > 35; /* dark yellow turns muddy, so keep it brighter */
    var deepest = Math.min(c[0], yellow ? 66 : 48), palest = yellow ? 94 : 91;
    var goal = palest - (palest - deepest) * Math.pow(Math.max(0, Math.min(1, (rating - 1) / 9)), 1.2);
    var to = lab(color)[0] > goal ? 0 : 255, low = 0, high = 1;
    for (var i = 0; i < 20; i++) {
      var mid = (low + high) / 2, l = lab(mix(color, to, mid))[0];
      if (to ? l < goal : l > goal) low = mid; else high = mid;
    }
    return hex(mix(color, to, low));
  }

  function tierColor(color, tier) {
    if (tier === "F") return "#ffffff";
    return TIERS[tier] ? shade(color, TIERS[tier]) : "#eceeef"; /* gray: not graded yet */
  }

  /* every circle gets a thin edge: a darker shade of its own color, or gray around white */
  function edgeColor(fill) {
    if (fill === "#ffffff") return OUTLINE;
    return hex(mix([1, 3, 5].map(function (i) { return parseInt(fill.substr(i, 2), 16); }), 0, 0.28));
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

  function fitInside(name, r) {
    for (var size = Math.max(9, Math.min(16, Math.round(r * 0.84) / 2)); size >= 9; size -= 0.5) {
      for (var max = r * 1.9; max > r * 0.6; max -= 3) {
        var lines = wrap(name, size, max), line = size * 1.12;
        var fits = lines.every(function (l, i) {
          var y = (Math.abs(i - (lines.length - 1) / 2) + 0.36) * line;
          return y < r && textWidth(l, size) / 2 < Math.sqrt(r * r - y * y) - 1.5;
        });
        if (fits) return { lines: lines, size: size, line: line };
      }
    }
    return null;
  }

  /* Title inside the bubble. Features are left off (the track list has them), and so is an
     ending like "- Interlude" when space is tight. Tiny bubbles get the title curved around the edge. */
  function label(t) {
    var name = t.title.replace(/\s*[(\[](feat|ft|with)\b.*$/i, ""), short = name.replace(/\s+-\s+.*$/, "");
    return fitInside(name, t.r) || fitInside(short, t.r) || { curved: short, size: 10 };
  }

  /* Place the biggest songs first, each as close to the middle as it can get */
  function pack(tracks, width) {
    var most = Math.max.apply(null, tracks.map(function (t) { return t.plays; }));
    var big = Math.min(150, width * 0.29), pad = 4, out = [];
    tracks.forEach(function (t) {
      t.r = Math.max(6, big * Math.sqrt(t.plays / most));
      t.label = label(t);
      t.half = t.r;
      if (t.label.curved) {
        /* the title sits on a circle just outside the bubble, wide enough to hold it */
        t.arc = Math.max(t.r + 3, textWidth(t.label.curved, 10) / 5);
        t.half = t.arc + 9;
      }
    });
    tracks.slice().sort(function (a, b) { return b.half - a.half; }).forEach(function (o) {
      var best = null, side = width / 2 - o.half - 2;
      for (var reach = width; !best; reach *= 2) {
        for (var y = -reach; y <= reach; y += 3) {
          for (var x = -side; x <= side; x += 3) {
            var score = x * x * 0.45 + y * y;
            if (best && score >= best.score) continue;
            if (out.every(function (q) { return Math.hypot(q.x - x, q.y - y) >= q.half + o.half + pad; })) {
              best = { x: x, y: y, score: score };
            }
          }
        }
      }
      o.x = best.x; o.y = best.y;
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

  function draw(box, tracks, color) {
    var rated = tracks.some(function (t) { return t.tier; });
    function edge(fn, pick) { return pick.apply(null, tracks.map(fn)); }
    box.hidden = false;
    var out = pack(tracks, Math.min(box.clientWidth, 680));
    var x0 = edge(function (t) { return t.x - t.half; }, Math.min) - 2, x1 = edge(function (t) { return t.x + t.half; }, Math.max) + 2;
    var y0 = edge(function (t) { return t.y - t.half; }, Math.min) - 2, y1 = edge(function (t) { return t.y + t.half; }, Math.max) + 2;
    var pic = svg("svg", { viewBox: [x0, y0, x1 - x0, y1 - y0].join(" "), role: "img", "aria-label": "Songs as bubbles, sized by plays" + (rated ? ", darker for songs I like more" : "") });
    pic.style.maxWidth = x1 - x0 + "px";
    out.forEach(function (t) {
      var fill = rated ? tierColor(color, t.tier) : shade(color, 10);
      var g = svg("g", {}), l = t.label;
      g.appendChild(svg("title", {}, t.title + (t.tier ? ", " + t.tier + " tier" : "")));
      g.appendChild(svg("circle", { cx: t.x, cy: t.y, r: t.r - 0.6, fill: fill, stroke: edgeColor(fill), "stroke-width": 1.2 }));
      var type = { "font-weight": 600, "font-family": FONT, "font-size": l.size, "text-anchor": "middle" };
      function text(extra, words) { return svg("text", Object.assign({}, type, extra), words); }
      if (l.curved) {
        var id = "bubble-title-" + t.number, R = t.arc;
        g.appendChild(svg("path", { id: id, fill: "none", d: "M" + t.x + " " + (t.y + R) + "a" + R + " " + R + " 0 1 1 0 " + -2 * R + "a" + R + " " + R + " 0 1 1 0 " + 2 * R }));
        var curve = text({ fill: "#3d4144" });
        curve.appendChild(svg("textPath", { href: "#" + id, startOffset: "50%" }, l.curved));
        g.appendChild(curve);
      } else {
        l.lines.forEach(function (line, n) {
          g.appendChild(text({ x: t.x, y: t.y + (n - (l.lines.length - 1) / 2) * l.line, fill: textOn(fill), "dominant-baseline": "central" }, line));
        });
      }
      pic.appendChild(g);
    });
    var target = box.querySelector(".album-bubbles__picture");
    target.innerHTML = "";
    target.appendChild(pic);
    box.querySelector(".album-bubbles__rated").hidden = !rated;
  }

  /* true once every song has a "rank" (1 = my favorite) */
  function allRanked(tracks) { return tracks.length > 1 && tracks.every(function (t) { return t.rank > 0; }); }

  /* Crowd match: of all pairs of songs, how often the one I rank higher has more plays (without ranks: pairs in different tiers) */
  function crowdMatch(tracks) {
    var order = "FDCBAS", pairs = 0, agree = 0, ranked = allRanked(tracks);
    tracks.forEach(function (a, i) {
      tracks.slice(i + 1).forEach(function (b) {
        if (ranked) {
          if (a.rank === b.rank || a.plays === b.plays) return;
          pairs++;
          if ((a.rank < b.rank) === (a.plays > b.plays)) agree++;
          return;
        }
        if (!a.tier || !b.tier || a.tier === b.tier || a.plays === b.plays) return;
        pairs++;
        if ((order.indexOf(a.tier) > order.indexOf(b.tier)) === (a.plays > b.plays)) agree++;
      });
    });
    return pairs < 5 ? null : Math.round(100 * agree / pairs);
  }

  /* ---------- graphs ---------- */
  var ORDER = ["S", "A", "B", "C", "D", "F"];
  var FEATURE = /\s*[(\[](?:feat|ft|with)\b\.?\s*([^)\]]*)[)\]]?.*$/i;
  function bare(title) { return title.replace(FEATURE, ""); }
  /* two versions of one song on an album: the one with a guest keeps the guest's name, like "fue mejor (SZA)" */
  function noFeature(title) {
    var name = bare(title), guest = title.match(FEATURE), versions = 0;
    if (!guest) return title;
    document.querySelectorAll(".album-track").forEach(function (li) { if (bare(li.dataset.title) === name) versions++; });
    return versions > 1 ? name + " (" + guest[1] + ")" : name;
  }
  function shortName(title) {
    var name = noFeature(title).replace(/\s+-\s+.*$/, "");
    /* a remix keeps "(Remix)" so it isn't mixed up with the original song */
    if (/\s-\s.*\bremix\b/i.test(title)) return (name.length > 20 ? name.slice(0, 18).trim() + "…" : name) + " (Remix)";
    if (name.length > 24) name = name.replace(/(\S)\s+\(.*$/, "$1"); /* a long name drops its "(...)" part first */
    return name.length > 24 ? name.slice(0, 22).trim() + "…" : name;
  }
  function el(tag, className, text) {
    var e = document.createElement(tag);
    if (className) e.className = className;
    if (text) e.textContent = text;
    return e;
  }
  function paint(e, color, tier) {
    var fill = tierColor(color, tier);
    e.style.background = fill;
    e.style.color = textOn(fill);
    e.style.borderColor = edgeColor(fill);
  }
  /* a blank graph with one light line per tier */
  function tierGrid(width, height, rowY, label) {
    var pic = svg("svg", { viewBox: "0 0 " + width + " " + height, role: "img", "aria-label": label, "font-family": FONT });
    ORDER.forEach(function (tier) {
      pic.appendChild(svg("line", { x1: 24, x2: width, y1: rowY(tier), y2: rowY(tier), stroke: "#eceeef" }));
      pic.appendChild(svg("text", { x: 4, y: rowY(tier), "font-size": 12, "font-weight": 600, fill: "#646769", "dominant-baseline": "central" }, tier));
    });
    return pic;
  }

  function tierList(box, tracks, color) {
    if (allRanked(tracks)) tracks = tracks.slice().sort(function (a, b) { return a.rank - b.rank; });
    ORDER.forEach(function (tier) {
      var row = el("div", "tier-board__row"), letter = el("b", "tier-board__letter", tier), songs = el("div", "tier-board__songs");
      paint(letter, color, tier);
      tracks.forEach(function (t) { if (t.tier === tier) songs.appendChild(el("span", "", noFeature(t.title))); });
      row.appendChild(letter);
      row.appendChild(songs);
      box.appendChild(row);
    });
  }

  function albumFlow(box, tracks, color) {
    var width = box.clientWidth, size = width < 500 ? 9.5 : 11;
    var names = tracks.map(function (t) { return shortName(t.title); });
    var longest = Math.max.apply(null, names.map(function (n) { return textWidth(n, size); }));
    var left = 40, step;
    for (var round = 0; round < 3; round++) { /* leave room on the left for the slanted names */
      step = (width - left - 14) / Math.max(1, tracks.length - 1);
      left = Math.max.apply(null, names.map(function (n, i) { return textWidth(n, size) * 0.66 + 2 - i * step; }).concat(40));
    }
    step = (width - left - 14) / Math.max(1, tracks.length - 1);
    function x(i) { return left + i * step; }
    function y(tier) { return 14 + ORDER.indexOf(tier) * 34; }
    var pic = tierGrid(width, y("F") + 24 + longest * 0.77, y, "My tier for each song, in album order");
    /* one smooth line through every song, with the album's color fading out below it */
    var deep = shade(color, 10), line = "M" + x(0) + " " + y(tracks[0].tier);
    tracks.slice(1).forEach(function (t, i) {
      var middle = (x(i) + x(i + 1)) / 2;
      line += "C" + [middle, y(tracks[i].tier), middle, y(t.tier), x(i + 1), y(t.tier)].join(" ");
    });
    var fade = svg("linearGradient", { id: "album-flow-fade", x1: 0, y1: 0, x2: 0, y2: 1 });
    fade.appendChild(svg("stop", { offset: 0, "stop-color": deep, "stop-opacity": 0.55 }));
    fade.appendChild(svg("stop", { offset: 1, "stop-color": deep, "stop-opacity": 0.04 }));
    pic.appendChild(fade);
    pic.appendChild(svg("path", { d: line + "L" + x(tracks.length - 1) + " " + y("F") + "L" + x(0) + " " + y("F") + "Z", fill: "url(#album-flow-fade)" }));
    pic.appendChild(svg("path", { d: line, fill: "none", stroke: deep, "stroke-width": 2.5, "stroke-linecap": "round" }));
    tracks.forEach(function (t, i) {
      /* invisible column, so hovering anywhere above a song shows its name and tier */
      var hover = svg("rect", { x: x(i) - step / 2, y: 0, width: step, height: y("F"), fill: "transparent" });
      hover.appendChild(svg("title", {}, t.title + ", " + t.tier + " tier"));
      pic.appendChild(hover);
      pic.appendChild(svg("text", { transform: "translate(" + (x(i) + 4) + "," + (y("F") + 20) + ") rotate(-50)", "text-anchor": "end", "font-size": size, fill: "#494e52" }, names[i]));
    });
    box.appendChild(pic);
  }

  /* the little box with a song's ranking, shared by every song on the Taste Map */
  var songTip = null, songTimer;
  function hideSongTip() {
    clearTimeout(songTimer);
    if (!songTip) return;
    songTip.hidden = true;
    document.querySelectorAll(".taste-song.is-lit").forEach(function (g) { g.classList.remove("is-lit"); });
    document.querySelectorAll(".taste-map.is-hovered").forEach(function (m) { m.classList.remove("is-hovered"); });
  }
  /* a song lights up right away, and its ranking pops up a moment later (at once when tapped) */
  function lightUp(box, g, text) {
    if (!songTip) {
      songTip = el("div", "tier-tip");
      songTip.hidden = true;
      songTip.setAttribute("aria-hidden", "true"); /* the same words are in each song's label */
      document.body.appendChild(songTip);
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") hideSongTip(); });
      document.addEventListener("click", function (e) { if (!e.target.closest(".taste-song")) hideSongTip(); });
    }
    function show() {
      clearTimeout(songTimer);
      songTip.textContent = text;
      songTip.style.left = songTip.style.top = "0";
      songTip.hidden = false;
      var r = g.querySelector(".taste-song__dot").getBoundingClientRect(), page = document.documentElement.clientWidth;
      var above = r.top - songTip.offsetHeight - 12;
      songTip.style.left = Math.max(8, Math.min(page - songTip.offsetWidth - 8, r.left + r.width / 2 - songTip.offsetWidth / 2)) + window.pageXOffset + "px";
      songTip.style.top = (above > 60 ? above : r.bottom + 12) + window.pageYOffset + "px";
    }
    function light(wait) {
      hideSongTip();
      box.classList.add("is-hovered");
      g.classList.add("is-lit");
      if (wait) songTimer = setTimeout(show, wait); else show();
    }
    g.addEventListener("mouseenter", function () { light(350); });
    g.addEventListener("mouseleave", hideSongTip);
    g.addEventListener("focus", function () { if (g.matches(":focus-visible")) light(0); });
    g.addEventListener("blur", hideSongTip);
    g.addEventListener("click", function () { light(0); });
  }

  function songHint(box, color, what) {
    var hint = el("p", "taste-hint", (window.matchMedia("(hover: hover)").matches ? "Hover over" : "Tap") + " a song to see its " + what);
    hideSongTip();
    hint.style.setProperty("--dot", shade(color, 10));
    box.appendChild(hint);
  }
  /* invisible area around a dot or its name, so they're easy to hit */
  function songArea(g, left, top, right, bottom) {
    g.appendChild(svg("rect", { x: left, y: top, width: right - left, height: bottom - top, fill: "transparent" }));
  }
  function songDot(box, t, cx, cy, r, color, text) {
    var fill = tierColor(color, t.tier), g = svg("g", { class: "taste-song", tabindex: 0, role: "img", "aria-label": t.title + ". " + text });
    g.appendChild(svg("circle", { class: "taste-song__glow", cx: cx, cy: cy, r: r * 2.1, fill: shade(color, 10) }));
    g.appendChild(svg("circle", { class: "taste-song__dot", cx: cx, cy: cy, r: r, fill: fill, stroke: edgeColor(fill), "stroke-width": 1.2 }));
    songArea(g, cx - r - 4, cy - r - 4, cx + r + 4, cy + r + 4);
    lightUp(box, g, text);
    return g;
  }

  /* my ranking from top to bottom, the ranking by plays from left to right, and a dashed line where they agree */
  function rankMap(box, tracks, color) {
    var width = box.clientWidth, small = width < 500, size = small ? 9.5 : 12, r = small ? 7 : 8.5, n = tracks.length;
    var mine = tracks.slice().sort(function (a, b) { return a.rank - b.rank; });
    var crowd = tracks.slice().sort(function (a, b) { return b.plays - a.plays; });
    var height = small ? 440 : 560, pad = r + 6, top = 24, bottom = height - 24, deep = shade(color, 10);
    function x(t) { return width - pad - crowd.indexOf(t) / (n - 1) * (width - 2 * pad); }
    function y(t) { return top + pad + mine.indexOf(t) / (n - 1) * (bottom - top - 2 * pad); }
    songHint(box, color, "ranking");
    var pic = svg("svg", { viewBox: "0 0 " + width + " " + height, role: "group", "aria-label": "My ranking of the songs against their ranking by plays", "font-family": FONT });
    pic.appendChild(svg("path", { d: "M0 " + top + "H" + width + "L0 " + bottom + "Z", fill: deep, opacity: 0.07 }));
    pic.appendChild(svg("path", { d: "M" + width + " " + top + "V" + bottom + "H0Z", fill: "#767c80", opacity: 0.09 }));
    pic.appendChild(svg("line", { x1: 0, y1: bottom, x2: width, y2: top, stroke: "#aeb4b8", "stroke-width": 1.5, "stroke-dasharray": "4 5" }));
    [["UNDERRATED", 0, 12, "start"], ["CROWD FAVORITE", width, 12, "end"], ["NOBODY’S FAVORITE", 0, height - 6, "start"], ["OVERRATED", width, height - 6, "end"]].forEach(function (c) {
      pic.appendChild(svg("text", { x: c[1], y: c[2], "text-anchor": c[3], "font-size": small ? 10 : 11, "font-weight": 700, fill: "#646769" }, c[0]));
    });
    /* put each name in the first free spot around its dot */
    var taken = tracks.map(function (t) { return { l: x(t) - r, r: x(t) + r, t: y(t) - r, b: y(t) + r }; });
    mine.forEach(function (t, i) {
      var name = shortName(t.title), w = textWidth(name, size), cx = x(t), cy = y(t), spot = null;
      var ranks = "My #" + (i + 1) + ", #" + (crowd.indexOf(t) + 1) + " by plays";
      var g = songDot(box, t, cx, cy, r, color, ranks);
      pic.appendChild(g);
      [[w / 2 + r + 5, 0], [-w / 2 - r - 5, 0], [0, -r - 8], [0, r + 8]].forEach(function (o) {
        if (spot) return;
        var mid = o[0] ? cx + o[0] : Math.max(w / 2 + 2, Math.min(width - w / 2 - 2, cx));
        var b = { l: mid - w / 2 - 2, r: mid + w / 2 + 2, t: cy + o[1] - size / 2, b: cy + o[1] + size / 2 };
        if (b.l >= 0 && b.r <= width && taken.every(function (q) { return b.r <= q.l || b.l >= q.r || b.b <= q.t || b.t >= q.b; })) spot = { x: mid, y: cy + o[1], box: b };
      });
      if (!spot) return; /* too crowded: the name still shows in the box when you hover the dot */
      taken.push(spot.box);
      songArea(g, spot.box.l - 2, spot.y - r - 3, spot.box.r + 2, spot.y + r + 3);
      /* the pale outline keeps the dashed line from running through the name */
      g.appendChild(svg("text", { x: spot.x, y: spot.y, "text-anchor": "middle", "dominant-baseline": "central", "font-size": size, fill: "#3d4144", stroke: "#f5f5f8", "stroke-width": 4, "stroke-linejoin": "round", "paint-order": "stroke" }, name));
    });
    box.appendChild(pic);
  }

  function tasteMap(box, tracks, color) {
    if (allRanked(tracks)) return rankMap(box, tracks, color);
    var width = box.clientWidth, small = width < 500, size = small ? 9.5 : 11, r = 7;
    var plays = tracks.map(function (t) { return t.plays; });
    var low = Math.log(Math.min.apply(null, plays)), high = Math.log(Math.max.apply(null, plays)), span = high - low || 1;
    function x(t) { return 60 + (Math.log(t.plays) - low) / span * (width - 100); }
    function y(tier) { return 48 + ORDER.indexOf(tier) * 56; }
    var height = y("F") + 52, pic = tierGrid(width, height, y, "My tier for each song against how many plays it has");
    var crowd = tracks.slice().sort(function (a, b) { return b.plays - a.plays; });
    pic.setAttribute("role", "group");
    songHint(box, color, "rating");
    [["UNDERRATED", 30, 12, "start"], ["CROWD FAVORITE", width, 12, "end"], ["NOBODY’S FAVORITE", 30, height - 5, "start"], ["OVERRATED", width, height - 5, "end"]].forEach(function (c) {
      pic.appendChild(svg("text", { x: c[1], y: c[2], "text-anchor": c[3], "font-size": small ? 10 : 11, "font-weight": 700, fill: "#767c80" }, c[0]));
    });
    /* put each name in the first free spot around its dot */
    var taken = tracks.map(function (t) { return { l: x(t) - r, r: x(t) + r, t: y(t.tier) - r, b: y(t.tier) + r, own: t }; });
    tracks.slice().sort(function (a, b) { return a.plays - b.plays; }).forEach(function (t) {
      var name = shortName(t.title), w = textWidth(name, size), cx = x(t), cy = y(t.tier), spot = null;
      var g = songDot(box, t, cx, cy, r, color, t.tier + " tier, #" + (crowd.indexOf(t) + 1) + " by plays");
      pic.appendChild(g);
      [[0, -15], [0, 16], [w / 2 + 11, 0], [-w / 2 - 11, 0], [0, -26], [0, 27]].forEach(function (o) {
        if (spot) return;
        var mid = Math.max(24 + w / 2, Math.min(width - w / 2, cx + o[0]));
        var b = { l: mid - w / 2 - 2, r: mid + w / 2 + 2, t: cy + o[1] - size / 2, b: cy + o[1] + size / 2 };
        if (taken.every(function (q) { return b.r <= q.l || b.l >= q.r || b.b <= q.t || b.t >= q.b; })) spot = { x: mid, y: cy + o[1], box: b };
      });
      if (!spot) return; /* too crowded: the name still shows when you hover the dot */
      taken.push(spot.box);
      songArea(g, spot.box.l, spot.box.t - 1, spot.box.r, spot.box.b + 1);
      g.appendChild(svg("text", { x: spot.x, y: spot.y, "text-anchor": "middle", "dominant-baseline": "central", "font-size": size, fill: "#3d4144" }, name));
    });
    box.appendChild(pic);
  }

  function albumMakeup(box, tracks, color) {
    ORDER.forEach(function (tier) {
      var count = tracks.filter(function (t) { return t.tier === tier; }).length;
      if (!count) return;
      var part = el("div", "album-mix__part");
      part.style.flexGrow = count;
      part.title = count + (count === 1 ? " song" : " songs") + " in " + tier + " tier";
      paint(part, color, tier);
      box.appendChild(part);
    });
  }

  function drawCharts(box, tracks, color) {
    box.hidden = false;
    [[".tier-board", tierList, tracks], [".album-flow", albumFlow, tracks], [".taste-map", tasteMap, tracks.filter(function (t) { return t.plays > 0; })], [".album-mix", albumMakeup, tracks]].forEach(function (c) {
      var target = box.querySelector(c[0]);
      if (!target || !c[2].length) return;
      target.innerHTML = "";
      c[1](target, c[2], color);
    });
  }

  /* ---------- lyric graphs ---------- */
  function slanted(x, y, title, size) {
    return svg("text", { transform: "translate(" + (x + 4) + "," + y + ") rotate(-50)", "text-anchor": "end", "font-size": size, fill: "#494e52" }, shortName(title));
  }
  function namesHeight(tracks, size) {
    return Math.max.apply(null, tracks.map(function (t) { return textWidth(shortName(t.title), size); })) * 0.77 + 22;
  }

  /* each song's Tone score, 0 to 100, as a dot on a stem that grows up or down from 50 (balanced) */
  function emotionalArc(box, tracks, color) {
    var width = box.clientWidth, small = width < 500, size = small ? 10.5 : 12.5, names = small ? 9.5 : 11, height = 210, left = small ? 58 : 74;
    var step = (width - left) / tracks.length, r = Math.min(14, step / 2 - 0.5), bottom = height - 16, top = 16;
    var pic = svg("svg", { viewBox: "0 0 " + width + " " + (height + namesHeight(tracks, names)), role: "img", "aria-label": "How positive or negative each song is, in album order", "font-family": FONT });
    function y(tone) { return bottom - tone / 100 * (bottom - top); }
    [100, 50, 0].forEach(function (v) { pic.appendChild(svg("line", { x1: left - 6, x2: width, y1: y(v), y2: y(v), stroke: v === 50 ? "#aeb4b8" : "#e6e8ea" })); });
    [["Positive", 100], ["Balanced", 50], ["Negative", 0]].forEach(function (l) {
      pic.appendChild(svg("text", { x: 0, y: y(l[1]), "dominant-baseline": "central", "font-size": size, "font-weight": 700, fill: "#3d4144" }, l[0]));
    });
    tracks.forEach(function (t, i) {
      var x = left + (i + 0.5) * step, g = svg("g", {});
      g.appendChild(svg("title", {}, shortName(t.title) + ": " + t.tone + " out of 100"));
      g.appendChild(svg("line", { x1: x, x2: x, y1: y(50), y2: y(t.tone), stroke: color, "stroke-width": 3 }));
      g.appendChild(svg("circle", { cx: x, cy: y(t.tone), r: r, fill: color }));
      if (r >= 7) g.appendChild(svg("text", { x: x, y: y(t.tone), "text-anchor": "middle", "dominant-baseline": "central", "font-size": Math.min(11, r * 0.95), "font-weight": 700, fill: textOn(color) }, String(t.tone)));
      pic.appendChild(g);
      pic.appendChild(slanted(x, height + 8, t.title, names));
    });
    box.appendChild(pic);
  }

  /* LIWC-22's narrative arc: the album in five equal parts (colored line) over a simplified typical story (gray) */
  var STORY = [
    ["Setting the scene", "Who, where and when", "scene", [100, 45, 20, 15, 15]],
    ["Moving the plot", "Things happening", "plot", [0, 50, 80, 95, 100]],
    ["Tension", "Figuring things out", "tension", [0, 60, 100, 95, 40]]
  ];
  function narrativeArc(box, arc, color) {
    function curve(values) {
      return values.map(function (v, i) {
        var x = 14 + i * 58, y = 10 + (100 - v) * 0.9;
        if (!i) return "M" + x + " " + y;
        return "C" + [x - 29, 10 + (100 - values[i - 1]) * 0.9, x - 29, y, x, y].join(" ");
      }).join("");
    }
    STORY.forEach(function (s) {
      if (!arc[s[2]]) return;
      var part = el("div"), pic = svg("svg", { viewBox: "0 0 260 120", role: "img", "aria-label": s[0] + ", from the start of the album to the end", "font-family": FONT });
      part.appendChild(el("b", "", s[0]));
      part.appendChild(el("small", "", s[1]));
      pic.appendChild(svg("path", { d: curve(s[3]) + "L246 100L14 100Z", fill: "#e4e7e9" }));
      pic.appendChild(svg("path", { d: curve(arc[s[2]]), fill: "none", stroke: color, "stroke-width": 3, "stroke-linecap": "round" }));
      pic.appendChild(svg("text", { x: 14, y: 115, "font-size": 10, fill: "#646769" }, "Start"));
      pic.appendChild(svg("text", { x: 246, y: 115, "text-anchor": "end", "font-size": 10, fill: "#646769" }, "End"));
      part.appendChild(pic);
      box.appendChild(part);
    });
  }

  /* one bar for the whole album; parts = [name, size, label]. */
  function splitBar(box, parts, color) {
    var bar = el("div", "split-bar"), below = el("div", "split-bar__below");
    box.appendChild(bar);
    box.appendChild(below);
    parts = parts.filter(function (p) { return p[1]; });
    parts.forEach(function (p) {
      var part = el("span"), fill = color;
      part.style.flexGrow = p[1];
      part.style.background = fill;
      part.style.color = textOn(fill);
      bar.appendChild(part);
    });
    /* labels go inside the bar, or all of them go below it if even one doesn't fit */
    var inside = parts.every(function (p, i) { return bar.children[i].offsetWidth > textWidth(p[0] + " " + p[2], 13) + 12; });
    parts.forEach(function (p, i) {
      var home = inside ? bar.children[i] : below.appendChild(el("span"));
      if (!inside) home.style.flexGrow = p[1];
      home.appendChild(el("b", "", p[0]));
      home.appendChild(document.createTextNode(" " + p[2]));
    });
  }

  /* one sentence under a graph that answers the question in its title */
  function verdict(box, text) {
    var line = el("p", "album-verdict");
    line.appendChild(el("b", "", "Verdict:"));
    line.appendChild(document.createTextNode(" " + text));
    box.appendChild(line);
  }
  function togetherVerdict(who) {
    var i = who.i || 0, we = who.we || 0, times = Math.max(i, we) / Math.max(1, Math.min(i, we));
    var most = i > we ? "“I”" : "“we”", least = i > we ? "“we”" : "“I”";
    if (times < 1.15) return "An even mix of “I” and “we.”";
    return "An album of " + most.replace("”", ".”") + " Words like " + most + " come up " + (times < 1.75 ? "a bit more" : "about " + Math.round(times) + " times as") + " often " + (times < 1.75 ? "than" : "as") + " words like " + least.replace("”", ".”");
  }
  function tenseVerdict(t) {
    var order = [["past", t.past || 0], ["present", t.present || 0], ["future", t.future || 0]].sort(function (a, b) { return b[1] - a[1]; });
    var close = order[1][1] < order[2][1] * 1.1;
    return "Mostly the " + order[0][0] + (close ? "." : ", with more about the " + order[1][0] + " than the " + order[2][0] + ".");
  }

  /* above the line = more intense sounds than the album's average, below = calmer */
  function soundBars(box, tracks, color) {
    var width = box.clientWidth, small = width < 500, size = small ? 10.5 : 12.5, names = small ? 9.5 : 11, height = small ? 170 : 200, left = small ? 46 : 58;
    var step = (width - left) / tracks.length, average = tracks.reduce(function (sum, t) { return sum + t.intensity; }, 0) / tracks.length;
    var scale = (height / 2 - 6) / (Math.max.apply(null, tracks.map(function (t) { return Math.abs(t.intensity - average); })) || 1);
    var pic = svg("svg", { viewBox: "0 0 " + width + " " + (height + namesHeight(tracks, names)), role: "img", "aria-label": "How intense or calm the sounds in each song are", "font-family": FONT });
    [["Intense", 14], ["Calm", height - 14]].forEach(function (l) {
      pic.appendChild(svg("text", { x: 0, y: l[1], "dominant-baseline": "central", "font-size": size, "font-weight": 700, fill: "#3d4144" }, l[0]));
    });
    tracks.forEach(function (t, i) {
      var up = (t.intensity - average) * scale;
      pic.appendChild(svg("rect", { x: left + i * step + 2, y: up > 0 ? height / 2 - up : height / 2, width: Math.max(1, step - 4), height: Math.max(1.5, Math.abs(up)), rx: 2, fill: color }));
      pic.appendChild(slanted(left + (i + 0.5) * step, height + 14, t.title, names));
    });
    pic.appendChild(svg("line", { x1: left, x2: width, y1: height / 2, y2: height / 2, stroke: "#aeb4b8" }));
    box.appendChild(pic);
  }

  function drawLyrics(box, tracks, color) {
    var data = JSON.parse(box.querySelector(".album-lyrics__data").textContent), t = data.tense || {};
    var total = (t.past || 0) + (t.present || 0) + (t.future || 0), who = data.pronouns || {};
    function share(n, all) { return Math.round((n || 0) / all * 100) + "%"; }
    var words = (who.i || 0) + (who.they || 0) + (who.you || 0) + (who.we || 0);
    var sounds = tracks.filter(function (s) { return s.intensity > 0; }), toned = tracks.filter(function (s) { return s.tone !== null; });
    function fill(name, ready, drawIt) {
      var target = box.querySelector(name);
      if (!target || !ready) return;
      target.innerHTML = "";
      drawIt(target);
    }
    box.hidden = false;
    fill(".album-tone", toned.length, function (e) { emotionalArc(e, toned, color); });
    fill(".album-arc", data.arc, function (e) {
      var key = box.querySelector(".album-arc__key i");
      if (key) key.style.background = color;
      narrativeArc(e, data.arc, color);
    });
    fill(".album-pronouns", words, function (e) {
      var ends = el("div", "split-bar__ends");
      ends.appendChild(el("b", "", "Alone"));
      ends.appendChild(el("b", "", "Together"));
      e.appendChild(ends);
      splitBar(e, [["I", who.i, share(who.i, words)], ["They", who.they, share(who.they, words)], ["You", who.you, share(who.you, words)], ["We", who.we, share(who.we, words)]], color);
      verdict(e, togetherVerdict(who));
    });
    fill(".album-tense", total, function (e) { splitBar(e, [["Past", t.past, share(t.past, total)], ["Present", t.present, share(t.present, total)], ["Future", t.future, share(t.future, total)]], color); verdict(e, tenseVerdict(t)); });
    fill(".album-sounds", sounds.length, function (e) { soundBars(e, sounds, color); });
  }

  function start() {
    var head = document.querySelector(".album-head"), box = document.querySelector(".album-bubbles"), charts = document.querySelector(".album-charts"), lyrics = document.querySelector(".album-lyrics");
    if (!head) return;
    var all = [], tracks;
    document.querySelectorAll(".album-track").forEach(function (li, i) {
      all.push({ number: i + 1, title: li.dataset.title, plays: Number(li.dataset.plays) || 0, tier: li.dataset.tier, rank: Number(li.dataset.rank) || 0, intensity: Number(li.dataset.intensity) || 0, tone: li.dataset.tone ? Number(li.dataset.tone) : null });
    });
    tracks = all.filter(function (t) { return t.plays > 0; });
    var graded = all.filter(function (t) { return ORDER.indexOf(t.tier) >= 0; });

    var match = crowdMatch(graded.filter(function (t) { return t.plays > 0; })); /* unrated tracks, like a short intro, don't count */
    if (match !== null) {
      document.querySelectorAll(".album-match").forEach(function (e) {
        e.querySelector("strong").textContent = match + "%";
        e.hidden = false;
      });
    }

    function show(color, second) {
      document.querySelectorAll(".album-tier").forEach(function (letter) {
        var fill = tierColor(color, letter.textContent);
        letter.style.background = fill;
        letter.style.color = textOn(fill);
        letter.style.borderColor = edgeColor(fill);
      });
      function drawAll() {
        if (box && tracks.length) draw(box, tracks, color);
        if (charts && graded.length) drawCharts(charts, graded, color);
        if (lyrics) drawLyrics(lyrics, all, second);
      }
      drawAll();
      var width = head.clientWidth, timer;
      window.addEventListener("resize", function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          if (head.clientWidth !== width) { width = head.clientWidth; drawAll(); }
        }, 200);
      });
    }

    /* optional: "bubble_color" in the post overrides the color from the cover */
    function picked(value) {
      return /^#[0-9a-f]{6}$/i.test(value) && [1, 3, 5].map(function (i) { return parseInt(value.substr(i, 2), 16); });
    }
    var chosen = picked(head.dataset.color), chosenLyric = picked(head.dataset.lyricColor); /* "lyric_color" does the same for the lyric graphs */
    /* optional: "palette" in the post overrides the squares beside the cover */
    var strip = document.querySelector(".album-palette");
    function drawPalette(colors) {
      if (!strip) return;
      strip.hidden = !colors.length;
      colors.forEach(function (c) { strip.appendChild(el("i")).style.background = c; });
    }
    var img = new Image();
    img.onload = function () {
      var colors, squares = strip && JSON.parse(strip.dataset.colors || "null");
      try { squares = squares || coverPalette(img); } catch (e) { squares = []; }
      drawPalette(squares);
      try { colors = coverColors(img); } catch (e) { colors = [FALLBACK, FALLBACK]; }
      show(chosen || colors[0], chosenLyric ? hex(chosenLyric) : shade(colors[1], 10));
    };
    img.onerror = function () { drawPalette([]); show(chosen || FALLBACK, chosenLyric ? hex(chosenLyric) : shade(FALLBACK, 10)); };
    img.src = head.dataset.cover;
  }

  /* The cover takes turns with the pictures in assets/images/cover-art/ (4 seconds each) */
  function coverArt() {
    var box = document.querySelector(".album-head__art"), extras = box ? box.querySelectorAll(".album-head__extra") : [];
    if (!extras.length) return;
    var pictures = box.querySelectorAll(".album-head__cover"), now = 0, timer = null, button = el("button", "album-head__pause");
    extras.forEach(function (img) { img.src = img.dataset.src; });
    function next() {
      var to = (now + 1) % pictures.length;
      if (!pictures[to].complete) return; /* still loading: try again next time */
      function hideOthers() { pictures.forEach(function (img, i) { if (i !== to) img.classList.remove("is-showing"); }); }
      /* the next picture fades in on top of the old one, so the cover never shows through */
      if (to) {
        pictures[to].classList.add("is-showing");
        setTimeout(hideOthers, 1000);
      } else hideOthers();
      now = to;
    }
    function play(on) {
      clearInterval(timer);
      timer = on ? setInterval(next, 4000) : null;
      button.textContent = on ? "\u275A\u275A" : "\u25B6\uFE0E";
      button.setAttribute("aria-label", on ? "Pause the pictures" : "Play the pictures");
    }
    button.type = "button";
    button.addEventListener("click", function () { play(!timer); });
    box.appendChild(button);
    play(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  /* Hover, tap or tab to any tier letter to see what it means */
  function tips() {
    var meanings = {}, tip = document.createElement("div");
    document.querySelectorAll(".album-key li").forEach(function (li) {
      meanings[li.querySelector(".album-tier").textContent] = { name: li.querySelector(".album-key__name").textContent, text: li.dataset.meaning };
    });
    tip.className = "tier-tip";
    tip.setAttribute("aria-hidden", "true"); /* the same words are in each letter's label */
    tip.hidden = true;
    document.body.appendChild(tip);
    function hide() { tip.hidden = true; }
    function attach(letter, m, label) {
      letter.tabIndex = 0;
      letter.setAttribute("role", "img");
      letter.setAttribute("aria-label", label + ", " + m.name + ": " + m.text);
      function show() {
        tip.innerHTML = "<b></b>";
        tip.firstChild.textContent = m.name;
        tip.appendChild(document.createTextNode(m.text));
        tip.style.left = tip.style.top = "0";
        tip.hidden = false;
        var r = letter.getBoundingClientRect(), page = document.documentElement.clientWidth;
        var left = Math.max(8, Math.min(page - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2));
        var above = r.top - tip.offsetHeight - 8;
        tip.style.left = left + window.pageXOffset + "px";
        tip.style.top = (above > 60 ? above : r.bottom + 8) + window.pageYOffset + "px";
      }
      letter.addEventListener("mouseenter", show);
      letter.addEventListener("focus", show);
      letter.addEventListener("click", show);
      letter.addEventListener("mouseleave", hide);
      letter.addEventListener("blur", hide);
    }
    document.querySelectorAll(".album-tier").forEach(function (letter) {
      var m = meanings[letter.textContent];
      if (m) attach(letter, m, letter.textContent + " tier");
    });
    document.querySelectorAll(".album-match:not([hidden]) strong").forEach(function (number) {
      attach(number, { name: "Crowd match", text: "How often the songs I rank higher also have more plays. 50% is a coin flip." }, number.textContent);
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") hide(); });
  }

  window.albumBubbles = { mainColor: mainColor, coverColors: coverColors, shade: shade };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { start(); tips(); coverArt(); });
  else { start(); tips(); coverArt(); }
})();
