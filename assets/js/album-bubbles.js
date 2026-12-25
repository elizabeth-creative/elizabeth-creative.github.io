/* Colors on album pages: the S-F letters and the bubble picture.
   Everything uses the main color of the album cover: darkest for S, lighter down to D, and plain white for F.
   Bubble size = plays. */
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

  /* The main color of the cover */
  function mainColor(img) {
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
    return found.reduce(function (a, b) { return b.score > a.score ? b : a; }).rgb;
  }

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

  /* Crowd match: of all pairs of songs I put in different tiers, how often the one I like more has more plays */
  function crowdMatch(tracks) {
    var order = "FDCBAS", pairs = 0, agree = 0;
    tracks.forEach(function (a, i) {
      tracks.slice(i + 1).forEach(function (b) {
        if (!a.tier || !b.tier || a.tier === b.tier || a.plays === b.plays) return;
        pairs++;
        if ((order.indexOf(a.tier) > order.indexOf(b.tier)) === (a.plays > b.plays)) agree++;
      });
    });
    return pairs < 5 ? null : Math.round(100 * agree / pairs);
  }

  function start() {
    var head = document.querySelector(".album-head"), box = document.querySelector(".album-bubbles");
    if (!head) return;
    var tracks = [];
    document.querySelectorAll(".album-track").forEach(function (li, i) {
      var plays = Number(li.dataset.plays);
      if (plays > 0) tracks.push({ number: i + 1, title: li.dataset.title, plays: plays, tier: li.dataset.tier });
    });

    var match = crowdMatch(tracks);
    if (match !== null) {
      document.querySelectorAll(".album-match").forEach(function (e) {
        e.querySelector("strong").textContent = match + "%";
        e.hidden = false;
      });
    }

    function show(color) {
      document.querySelectorAll(".album-tier").forEach(function (letter) {
        var fill = tierColor(color, letter.textContent);
        letter.style.background = fill;
        letter.style.color = textOn(fill);
        letter.style.borderColor = edgeColor(fill);
      });
      if (!box || !tracks.length) return;
      draw(box, tracks, color);
      var width = box.clientWidth, timer;
      window.addEventListener("resize", function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          if (box.clientWidth !== width) { width = box.clientWidth; draw(box, tracks, color); }
        }, 200);
      });
    }

    /* optional: "bubble_color" in the post overrides the color from the cover */
    if (/^#[0-9a-f]{6}$/i.test(head.dataset.color)) {
      show([1, 3, 5].map(function (i) { return parseInt(head.dataset.color.substr(i, 2), 16); }));
      return;
    }
    var img = new Image();
    img.onload = function () {
      var color;
      try { color = mainColor(img); } catch (e) { color = FALLBACK; }
      show(color);
    };
    img.onerror = function () { show(FALLBACK); };
    img.src = head.dataset.cover;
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
      attach(number, { name: "Crowd match", text: "How often the songs I rank higher also have more Spotify plays. 50% is a coin flip." }, number.textContent);
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") hide(); });
  }

  window.albumBubbles = { mainColor: mainColor, shade: shade };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { start(); tips(); });
  else { start(); tips(); }
})();
