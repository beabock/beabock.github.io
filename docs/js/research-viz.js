/* Project web and research map for research.html. Needs research-data.js and map-shapes.js. */
{
  const D = window.RESEARCH, S = window.MAP_SHAPES, NS = "http://www.w3.org/2000/svg";
  const sv = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const ht = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const nodes = {};
  nodes[D.center.id] = Object.assign({ kind: "center" }, D.center);
  D.themes.forEach(t => { nodes[t.id] = Object.assign({ kind: "theme" }, t); });
  D.projects.forEach(p => { nodes[p.id] = Object.assign({ kind: "project" }, p); });
  const tiesOf = id => D.ties.filter(t => t[0] === id || t[1] === id).map(t => ({ other: t[0] === id ? t[1] : t[0], why: t[2] }));
  const sitesOf = id => D.sites.filter(s => s.projects.includes(id));
  const SW = s => s.lon > -113.9 && s.lon < -107.5 && s.lat > 32.6 && s.lat < 38.85;
  const linkRow = (links, parent) => {
    if (!links || !links.length) return;
    const p = ht("p", "lk");
    links.forEach(([t, u]) => { const a = ht("a", "", t); a.href = u; p.appendChild(a); });
    parent.appendChild(p);
  };
  const chip = (label, onClick) => {
    const b = ht("button", "chip", label);
    b.type = "button";
    b.addEventListener("click", onClick);
    return b;
  };

  /* ---------------- Project web ---------------- */
  const webBox = document.getElementById("web");
  const webSvg = webBox && webBox.querySelector("svg");
  const webPanel = document.getElementById("web-panel");
  let webSel = null, pills = {};

  function wrapText(textEl, words, maxW, lineH) {
    let line = [], tspan = sv("tspan", { x: 0, dy: 0 }, textEl), lines = [tspan];
    words.forEach(w => {
      line.push(w);
      tspan.textContent = line.join(" ");
      if (tspan.getComputedTextLength() > maxW && line.length > 1) {
        line.pop();
        tspan.textContent = line.join(" ");
        line = [w];
        tspan = sv("tspan", { x: 0, dy: lineH }, textEl);
        tspan.textContent = w;
        lines.push(tspan);
      }
    });
    return lines.length;
  }

  function makePill(g, id, x, y, maxW, align) {
    const n = nodes[id];
    const pg = sv("g", { class: "pill " + n.kind, tabindex: 0, role: "button", "aria-label": n.label }, g);
    const rect = sv("rect", { rx: 18 }, pg);
    const text = sv("text", {}, pg);
    const lines = wrapText(text, n.label.split(" "), maxW - 28, 19);
    let w = 0;
    text.querySelectorAll("tspan").forEach(t => { w = Math.max(w, t.getComputedTextLength()); });
    const pw = w + 28, ph = 18 + lines * 19;
    const left = align === "left" ? x : x - pw / 2;
    rect.setAttribute("x", left); rect.setAttribute("y", y - ph / 2);
    rect.setAttribute("width", pw); rect.setAttribute("height", ph);
    text.setAttribute("transform", `translate(${left + 14},${y - ph / 2 + 23})`);
    text.querySelectorAll("tspan").forEach(t => t.setAttribute("x", 0));
    pg.addEventListener("click", () => selectNode(id, true));
    pg.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selectNode(id, true); } });
    pills[id] = { g: pg, x: left, y: y - ph / 2, w: pw, h: ph, cx: left + pw / 2, cy: y };
    return pills[id];
  }

  function drawWeb() {
    if (!webSvg) return;
    const W = webSvg.clientWidth || webBox.clientWidth;
    webSvg.textContent = "";
    pills = {};
    const back = sv("g", {}, webSvg), mid = sv("g", {}, webSvg), front = sv("g", {}, webSvg);
    let H;
    if (W >= 820) {
      const colW = W / 3;
      const top = 34, themeY = 128, row0 = 222, rowH = 66;
      const c = makePill(front, D.center.id, W / 2, top, Math.min(420, W), "mid");
      let maxRow = 0;
      D.themes.forEach((t, i) => {
        const x = colW * (i + 0.5);
        const tp = makePill(front, t.id, x, themeY, colW - 24, "mid");
        sv("path", { class: "spine", d: `M${W / 2},${c.y + c.h} C${W / 2},${themeY - 40} ${x},${c.y + c.h + 20} ${x},${tp.y}` }, back);
        const ps = D.projects.filter(p => p.theme === t.id);
        ps.forEach((p, j) => makePill(front, p.id, x, row0 + j * rowH, colW - 28, "mid"));
        maxRow = Math.max(maxRow, ps.length);
        sv("line", { class: "spine", x1: x, y1: tp.y + tp.h, x2: x, y2: row0 + (ps.length - 1) * rowH }, back);
      });
      const bottom = row0 + (maxRow - 1) * rowH + 30;
      const col = id => D.themes.findIndex(t => t.id === nodes[id].theme);
      D.ties.forEach(([a, b]) => {
        const A = pills[a], B = pills[b], ca = col(a), cb = col(b);
        let d;
        if (ca === cb) {
          const x = A.x + A.w, x2 = B.x + B.w, bulge = Math.min(Math.max(x, x2) + 40, W - 2);
          d = `M${x},${A.cy} C${bulge},${A.cy} ${bulge},${B.cy} ${x2},${B.cy}`;
        } else if (Math.abs(ca - cb) === 1) {
          const [L, R] = ca < cb ? [A, B] : [B, A];
          const x1 = L.x + L.w, x2 = R.x, mx = (x1 + x2) / 2;
          d = `M${x1},${L.cy} C${mx},${L.cy} ${mx},${R.cy} ${x2},${R.cy}`;
        } else {
          const yb = bottom + 40;
          d = `M${A.cx},${A.y + A.h} C${A.cx},${yb} ${B.cx},${yb} ${B.cx},${B.y + B.h}`;
        }
        sv("path", { class: "tie", "data-a": a, "data-b": b, d }, mid);
      });
      H = bottom + 50;
    } else {
      const maxW = W - 60, rowGap = 12;
      let y = 8;
      const place = (id, x, al) => {
        const tmp = makePill(front, id, x, 0, al === "left" ? W - x - 4 : maxW, al);
        const h = tmp.h;
        tmp.g.remove();
        const p = makePill(front, id, x, y + h / 2, al === "left" ? W - x - 4 : maxW, al);
        y += h + rowGap;
        return p;
      };
      const c = place(D.center.id, 0, "left");
      const spineX = 14;
      D.themes.forEach(t => {
        const tp = place(t.id, 0, "left");
        const ps = D.projects.filter(p => p.theme === t.id).map(p => place(p.id, 34, "left"));
        sv("path", { class: "spine", d: `M${spineX},${tp.y + tp.h} V${ps[ps.length - 1].cy}` + ps.map(p => `M${spineX},${p.cy} H34`).join("") }, back);
        y += 8;
      });
      sv("line", { class: "spine faint", x1: 6, y1: c.y + c.h, x2: 6, y2: y - 20 }, back);
      H = y;
    }
    webSvg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    webSvg.setAttribute("height", H);
    paintWeb();
  }

  function paintWeb() {
    if (!webSvg) return;
    const tied = webSel ? tiesOf(webSel).map(t => t.other) : [];
    const n = webSel && nodes[webSel];
    const parent = n && n.kind === "project" ? n.theme : null;
    const kids = n && n.kind === "theme" ? D.projects.filter(p => p.theme === webSel).map(p => p.id) : n && n.kind === "center" ? D.themes.map(t => t.id) : [];
    webBox.classList.toggle("has-sel", !!n && n.kind !== "center");
    for (const id in pills) {
      const g = pills[id].g;
      g.classList.toggle("sel", id === webSel);
      g.classList.toggle("tied", tied.includes(id));
      g.classList.toggle("near", id === parent || kids.includes(id));
      g.setAttribute("aria-pressed", id === webSel ? "true" : "false");
    }
    webSvg.querySelectorAll(".tie").forEach(p => {
      p.classList.toggle("on", !!webSel && (p.dataset.a === webSel || p.dataset.b === webSel));
    });
  }

  function selectNode(id, fromWeb) {
    webSel = id;
    paintWeb();
    if (!webPanel) return;
    const n = nodes[id];
    webPanel.textContent = "";
    const kind = n.kind === "theme" ? "Research theme" : n.kind === "center" ? "Future direction" : "Project in " + nodes[n.theme].label.toLowerCase();
    webPanel.appendChild(ht("p", "tag", kind));
    webPanel.appendChild(ht("h3", "", n.title));
    webPanel.appendChild(ht("p", "", n.blurb));
    linkRow(n.links, webPanel);
    const rel = [];
    if (n.kind === "project") rel.push({ other: n.theme, why: "" });
    if (n.kind === "theme") { D.projects.filter(p => p.theme === id).forEach(p => rel.push({ other: p.id, why: "" })); }
    if (n.kind === "center") D.themes.forEach(t => rel.push({ other: t.id, why: "" }));
    const ties = tiesOf(id);
    if (rel.length) {
      webPanel.appendChild(ht("p", "sub", n.kind === "project" ? "Part of" : "Includes"));
      const row = ht("div", "chips");
      rel.forEach(r => row.appendChild(chip(nodes[r.other].label, () => selectNode(r.other, true))));
      webPanel.appendChild(row);
    }
    if (ties.length) {
      webPanel.appendChild(ht("p", "sub", "Connects to"));
      const ul = ht("ul", "ties");
      ties.forEach(t => {
        const li = ht("li");
        li.appendChild(chip(nodes[t.other].label, () => selectNode(t.other, true)));
        li.appendChild(ht("span", "why", t.why));
        ul.appendChild(li);
      });
      webPanel.appendChild(ul);
    }
    const sites = n.kind === "project" ? sitesOf(id) : [];
    if (sites.length) {
      webPanel.appendChild(ht("p", "sub", "On the map"));
      const row = ht("div", "chips");
      const label = sites.length > 3 ? [["See all " + sites.length + " places", sites[0].id]] : sites.map(s => [s.name, s.id]);
      label.forEach(([t, sid]) => row.appendChild(chip(t, () => {
        selectSite(sid);
        document.getElementById("map").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      })));
      webPanel.appendChild(row);
    }
    if (fromWeb && pills[id]) pills[id].g.focus({ preventScroll: true });
  }

  /* ---------------- Research map ---------------- */
  const mapBox = document.getElementById("map");
  const mapSvg = mapBox && mapBox.querySelector("svg");
  const mapPanel = document.getElementById("map-panel");
  const siteList = document.getElementById("site-list");
  const viewBtns = mapBox ? mapBox.querySelectorAll("[data-view]") : [];
  let view = "sw", mapSel = null, marks = [], labels = [];

  const EE = { A1: 1.340264, A2: -0.081106, A3: 0.000893, A4: 0.003796, M: Math.sqrt(3) / 2 };
  function project(v, lon, lat) {
    if (v === "sw") {
      const p = S.sw.proj;
      return [(lon - p.lon0) * p.cos * p.k, (p.lat1 - lat) * p.k];
    }
    const l = lon * Math.PI / 180, ph = lat * Math.PI / 180;
    const th = Math.asin(EE.M * Math.sin(ph)), t2 = th * th, t6 = t2 * t2 * t2;
    const x = l * Math.cos(th) / (EE.M * (EE.A1 + 3 * EE.A2 * t2 + t6 * (7 * EE.A3 + 9 * EE.A4 * t2)));
    const y = th * (EE.A1 + EE.A2 * t2 + t6 * (EE.A3 + EE.A4 * t2));
    const p = S.world.proj;
    return [(x + p.xmax) * p.k, (p.ytop - y) * p.k];
  }

  const STATE_LABELS = [["Arizona", -112.7, 33.1], ["New Mexico", -108.1, 35.7], ["Utah", -112.2, 38.5], ["Colorado", -108.1, 38.5]];

  function drawMap() {
    if (!mapSvg) return;
    mapSvg.textContent = "";
    marks = []; labels = [];
    const V = view === "sw" ? S.sw : S.world;
    mapSvg.setAttribute("viewBox", `0 0 ${V.w} ${V.h}`);
    mapSvg.setAttribute("aria-label", view === "sw" ? "Map of study sites in Arizona, Utah and New Mexico" : "World map of study sites");
    const base = sv("g", {}, mapSvg), lab = sv("g", {}, mapSvg), mk = sv("g", {}, mapSvg);
    if (view === "sw") {
      for (const name in S.sw.shapes) sv("path", { class: name === "Mexico" ? "state mx" : "state", d: S.sw.shapes[name] }, base);
      STATE_LABELS.forEach(([t, lon, lat]) => {
        const [x, y] = project("sw", lon, lat);
        const e = sv("text", { class: "lbl-state", x, y, "text-anchor": "middle" }, lab);
        e.textContent = t;
        labels.push({ e, size: 12 });
      });
    } else {
      sv("path", { class: "land", d: S.world.land }, base);
    }
    const shown = D.sites.filter(s => (view === "sw") === SW(s));
    shown.forEach(s => addMarker(mk, s.id, project(view, s.lon, s.lat), s.cat, s.name, s.lab, () => selectSite(s.id)));
    if (view === "world") {
      const sw = D.sites.filter(SW);
      const lat = sw.reduce((a, s) => a + s.lat, 0) / sw.length, lon = sw.reduce((a, s) => a + s.lon, 0) / sw.length;
      addMarker(mk, "swcluster", project("world", lon, lat), "cluster", sw.length + " places in the Southwest", "l", () => setView("sw"));
    }
    sizeMap();
    paintMap();
  }

  function addMarker(parent, id, [x, y], cat, name, side, onPick) {
    const g = sv("g", { class: "mk " + cat, tabindex: 0, role: "button", "aria-label": name, "data-id": id }, parent);
    const shape = cat === "lab" ? sv("rect", {}, g) : sv("circle", {}, g);
    const hit = sv("circle", { class: "hit", cx: x, cy: y }, g);
    const t = sv("text", { y, "text-anchor": side === "l" ? "end" : "start" }, g);
    t.textContent = name;
    g.addEventListener("click", onPick);
    g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(); } });
    marks.push({ id, g, shape, hit, t, x, y, side, cat });
  }

  function sizeMap() {
    if (!mapSvg || !mapSvg.clientWidth) return;
    const V = view === "sw" ? S.sw : S.world;
    const k = Math.max(V.w / mapSvg.clientWidth, V.h / mapSvg.clientHeight || 0);
    mapBox.classList.toggle("tight", mapSvg.clientWidth < 560);
    marks.forEach(m => {
      const r = (m.cat === "cluster" ? 9 : 7) * k;
      if (m.shape.tagName === "rect") {
        m.shape.setAttribute("x", m.x - r); m.shape.setAttribute("y", m.y - r);
        m.shape.setAttribute("width", 2 * r); m.shape.setAttribute("height", 2 * r);
        m.shape.setAttribute("rx", 2 * k);
      } else {
        m.shape.setAttribute("cx", m.x); m.shape.setAttribute("cy", m.y); m.shape.setAttribute("r", r);
      }
      m.shape.setAttribute("stroke-width", 2.5 * k);
      m.hit.setAttribute("r", 22 * k);
      m.t.setAttribute("x", m.x + (m.side === "l" ? -1 : 1) * (r + 6 * k));
      m.t.setAttribute("dy", 5 * k);
      m.t.setAttribute("font-size", 14 * k);
      m.t.setAttribute("stroke-width", 4 * k);
    });
    labels.forEach(l => l.e.setAttribute("font-size", l.size * k));
    mapSvg.querySelectorAll(".state,.land").forEach(p => p.setAttribute("stroke-width", 1.2 * k));
  }

  function paintMap() {
    marks.forEach(m => {
      m.g.classList.toggle("sel", m.id === mapSel);
      m.g.setAttribute("aria-pressed", m.id === mapSel ? "true" : "false");
      if (m.id === mapSel) m.g.parentNode.appendChild(m.g);
    });
    viewBtns.forEach(b => b.setAttribute("aria-pressed", b.dataset.view === view ? "true" : "false"));
    if (siteList) siteList.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.id === mapSel ? "true" : "false"));
  }

  function setView(v) {
    if (v === view) return;
    view = v;
    const s = mapSel && D.sites.find(x => x.id === mapSel);
    if (s && SW(s) !== (v === "sw")) { mapSel = null; showSiteIntro(); }
    drawMap();
  }

  function showSiteIntro() {
    if (!mapPanel) return;
    mapPanel.textContent = "";
    mapPanel.appendChild(ht("p", "tag", "Research map"));
    mapPanel.appendChild(ht("h3", "", D.sites.length + " places in three countries"));
    mapPanel.appendChild(ht("p", "", "Select a marker or a place name for details. Most of the field sites are cottonwood populations along rivers in Arizona, Utah and New Mexico."));
  }

  function selectSite(id) {
    const s = D.sites.find(x => x.id === id);
    if (!s) return;
    mapSel = id;
    const want = SW(s) ? "sw" : "world";
    if (want !== view) { view = want; drawMap(); } else paintMap();
    if (!mapPanel) return;
    mapPanel.textContent = "";
    const kind = { field: "Field site", lab: "Lab and greenhouse", earlier: "Earlier work" }[s.cat];
    mapPanel.appendChild(ht("p", "tag", kind));
    mapPanel.appendChild(ht("h3", "", s.name));
    mapPanel.appendChild(ht("p", "place", s.place + (s.approx ? " (approximate location)" : "")));
    mapPanel.appendChild(ht("p", "", s.blurb));
    linkRow(s.links, mapPanel);
    if (s.projects.length) {
      mapPanel.appendChild(ht("p", "sub", "Project"));
      const row = ht("div", "chips");
      s.projects.forEach(pid => row.appendChild(chip(nodes[pid].label, () => {
        selectNode(pid, false);
        webBox.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      })));
      mapPanel.appendChild(row);
    }
  }

  function buildList() {
    if (!siteList) return;
    [["Arizona, Utah and New Mexico", D.sites.filter(SW)], ["Elsewhere", D.sites.filter(s => !SW(s))]].forEach(([title, list]) => {
      const wrap = ht("div", "grp");
      wrap.appendChild(ht("p", "sub", title));
      const row = ht("div", "chips");
      list.forEach(s => {
        const b = chip(s.name, () => selectSite(s.id));
        b.dataset.id = s.id;
        row.appendChild(b);
      });
      wrap.appendChild(row);
      siteList.appendChild(wrap);
    });
  }

  viewBtns.forEach(b => b.addEventListener("click", () => setView(b.dataset.view)));
  buildList();
  showSiteIntro();
  drawMap();
  drawWeb();
  selectNode(D.center.id, false);
  let lastW = webSvg ? webSvg.clientWidth : 0;
  const ro = new ResizeObserver(() => {
    sizeMap();
    if (webSvg && webSvg.clientWidth !== lastW) { lastW = webSvg.clientWidth; drawWeb(); }
  });
  if (mapSvg) ro.observe(mapSvg);
  if (webSvg) ro.observe(webSvg);
}
