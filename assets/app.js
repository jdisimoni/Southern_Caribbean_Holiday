/* Caribbean voyage tracker. No build step, no dependencies. */
(function () {
  "use strict";

  const TRIP = window.TRIP || {};
  const DAYS = window.ITINERARY || [];
  const BENDS = window.ROUTE_BENDS || {};
  const params = new URLSearchParams(location.search);
  const DEMO = params.has("demo");
  let JOURNAL = window.JOURNAL || { days: {} };
  if (DEMO) JOURNAL = demoJournal();

  // "now" can be faked for previewing: ?now=2026-12-23T14:00-04:00
  const NOW_OVERRIDE = params.get("now") || (DEMO ? "2026-12-22T15:00:00-04:00" : null);
  const now = () => (NOW_OVERRIDE ? new Date(NOW_OVERRIDE) : new Date());

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  // Ship-local date (all ports are UTC-4)
  const shipDate = (d) => new Date(d.getTime() - 4 * 3600e3).toISOString().slice(0, 10);
  const entry = (n) => (JOURNAL.days && JOURNAL.days[n]) || {};
  const hasStory = (n) => { const e = entry(n); return !!(String(e.title || "").trim() || String(e.story || "").trim()); };

  /* ---------------- photos ---------------- */
  const IMG_RE = /\.(jpe?g|png|gif|webp|avif)$/i;
  let discovered = {}; // day -> [filename]

  function photosFor(n) {
    const e = entry(n);
    const listed = (e.photos || []).map((p) => {
      if (typeof p === "object") return p; // demo objects
      const [file, ...cap] = String(p).split("|");
      return { file: file.trim(), caption: cap.join("|").trim() };
    }).filter((p) => p.file || p.src);
    const seen = new Set(listed.map((p) => p.file));
    const extra = (discovered[n] || []).filter((f) => !seen.has(f)).map((f) => ({ file: f, caption: "" }));
    return listed.concat(extra).map((p) => ({
      src: p.src || `photos/day${n}/${encodeURIComponent(p.file)}`,
      caption: p.caption || "",
      day: n
    }));
  }
  const allPhotos = () => DAYS.flatMap((d) => photosFor(d.day));

  async function discoverPhotos() {
    const gh = TRIP.github || {};
    let owner = gh.owner, repo = gh.repo;
    if (!owner && location.hostname.endsWith(".github.io")) {
      owner = location.hostname.split(".")[0];
      repo = repo || location.pathname.split("/").filter(Boolean)[0] || `${owner}.github.io`;
    }
    if (!owner || !repo) return;
    const key = `tree:${owner}/${repo}`;
    try {
      const cached = JSON.parse(sessionStorage.getItem(key) || "null");
      if (cached && Date.now() - cached.t < 3 * 60e3) { discovered = cached.d; return; }
    } catch (e) {}
    for (const branch of [gh.branch || "main", "master"]) {
      try {
        const r = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`);
        if (!r.ok) continue;
        const j = await r.json();
        const d = {};
        (j.tree || []).forEach((t) => {
          const m = t.type === "blob" && t.path.match(/^photos\/day(\d+)\/([^/]+)$/);
          if (m && IMG_RE.test(m[2])) (d[m[1]] = d[m[1]] || []).push(m[2]);
        });
        Object.values(d).forEach((a) => a.sort((x, y) => x.localeCompare(y, undefined, { numeric: true })));
        discovered = d;
        try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), d })); } catch (e) {}
        return;
      } catch (e) { /* offline or rate-limited: fall back to journal list */ }
    }
  }

  /* ---------------- map geometry ---------------- */
  const LON0 = -73, LON1 = -59, LAT0 = 9.5, LAT1 = 19.5, W = 1000, H = 700;
  const px = (lon, lat) => [((lon - LON0) / (LON1 - LON0)) * W, ((LAT1 - lat) / (LAT1 - LAT0)) * H];
  const ports = DAYS.filter((d) => d.lat != null);

  // route = list of geo points with stop markers
  const route = [];
  ports.forEach((p, i) => {
    if (i > 0) (BENDS[`${ports[i - 1].day}-${p.day}`] || []).forEach(([lon, lat]) => route.push({ lon, lat }));
    route.push({ lon: p.lon, lat: p.lat, stop: p });
  });
  const pts = route.map((r) => px(r.lon, r.lat));
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = cum[cum.length - 1] || 1;
  const stopIdx = ports.map((p, i) => route.reduce((acc, r, k) => (r.stop === p ? k : acc), -1));

  function pointAt(dist) {
    dist = Math.max(0, Math.min(total, dist));
    for (let i = 1; i < cum.length; i++) {
      if (dist <= cum[i]) {
        const t = (dist - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
        return [pts[i - 1][0] + t * (pts[i][0] - pts[i - 1][0]), pts[i - 1][1] + t * (pts[i][1] - pts[i - 1][1])];
      }
    }
    return pts[pts.length - 1];
  }

  // schedule: [time, dist] knots
  const knots = [];
  ports.forEach((p, i) => {
    const d = cum[stopIdx[i]];
    if (p.arriveAt) knots.push([+new Date(p.arriveAt), d]);
    if (p.departAt) knots.push([+new Date(p.departAt), d]);
  });

  function shipState(t) {
    const ms = +t;
    if (!knots.length) return { dist: 0, phase: "pre" };
    if (ms < knots[0][0]) return { dist: 0, phase: "pre" };
    if (ms >= knots[knots.length - 1][0]) return { dist: total, phase: "done" };
    for (let i = 1; i < knots.length; i++) {
      const [t0, d0] = knots[i - 1], [t1, d1] = knots[i];
      if (ms < t1) {
        const dist = d0 + ((ms - t0) / (t1 - t0)) * (d1 - d0);
        if (d0 === d1) {
          const p = ports.find((pp, k) => cum[stopIdx[k]] === d0 && pp.departAt && +new Date(pp.departAt) === t1);
          return { dist, phase: "port", port: p };
        }
        const next = ports.find((pp, k) => cum[stopIdx[k]] === d1 && pp.arriveAt && +new Date(pp.arriveAt) === t1);
        return { dist, phase: "sailing", next };
      }
    }
    return { dist: total, phase: "done" };
  }

  function haversineNm(a, b) {
    const R = 3440.065, r = Math.PI / 180;
    const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const totalNm = route.slice(1).reduce((s, p, i) => s + haversineNm(route[i], p), 0);

  /* ---------------- render: hero ---------------- */
  function renderHero() {
    $("#kicker").textContent = TRIP.kicker || "";
    $("#title").textContent = TRIP.title || "";
    $("#titleAccent").textContent = TRIP.titleAccent || "";
    $("#sub").textContent = [TRIP.ship, TRIP.dates, `Round-trip from ${TRIP.homePort}`].filter(Boolean).join("  ·  ");
    $("#audience").textContent = TRIP.audience || "the crew back home";
    if (TRIP.heroImage) { const bg = $("#heroBg"); bg.style.backgroundImage = `url("${TRIP.heroImage}")`; bg.classList.add("on"); }
    const st = String(JOURNAL.status || "").trim();
    $("#latest").innerHTML = st ? `💬 “${esc(st)}”${JOURNAL.statusUpdated ? `<small>Posted ${esc(JOURNAL.statusUpdated)}</small>` : ""}` : "";
    $("#latest").hidden = !st;
    tickStatus();
    setInterval(tickStatus, 1000);
  }

  function tickStatus() {
    const t = now();
    const sail = new Date(TRIP.sailAway);
    const s = shipState(t);
    const today = DAYS.find((d) => d.date === shipDate(t));
    const cd = $("#countdown");
    if (t < sail) {
      $("#statusLabel").textContent = today ? `Day ${today.day} of ${DAYS.length} · ${today.kind === "embark" ? "Embarkation day" : "Getting there"}` : "Pre-departure";
      $("#statusMain").textContent = today ? (today.kind === "embark" ? "Boarding in San Juan · sail away at 8:00 PM" : (today.status || today.port) + " · ship sails in…") : "The adventure starts in…";
      let diff = Math.max(0, sail - t);
      const u = [["days", 864e5], ["hrs", 36e5], ["min", 6e4], ["sec", 1e3]].map(([l, m]) => { const v = Math.floor(diff / m); diff -= v * m; return `<div><b>${v}</b><span>${l}</span></div>`; });
      cd.innerHTML = u.join("");
      cd.hidden = false;
      return;
    }
    cd.hidden = true;
    if (s.phase === "done") {
      $("#statusLabel").textContent = "Voyage complete";
      $("#statusMain").textContent = "⚓ Back in San Juan — thanks for sailing along!";
      return;
    }
    const dayN = today ? today.day : "";
    $("#statusLabel").textContent = `Day ${dayN} of ${DAYS.length}${today && today.date === "2026-12-25" ? " · Merry Christmas! 🎄" : ""}`;
    if (s.phase === "port" && s.port) $("#statusMain").textContent = `${s.port.emoji} Docked in ${s.port.port}, ${s.port.country}`;
    else if (s.phase === "sailing" && s.next) $("#statusMain").textContent = `🛳️ Sailing toward ${s.next.port}${today && today.kind === "sea" ? " · sea day" : ""}`;
    else $("#statusMain").textContent = "🛳️ Out on the open water";
  }

  /* ---------------- render: stats ---------------- */
  function renderStats() {
    const posted = DAYS.filter((d) => hasStory(d.day)).length;
    const photos = allPhotos().length;
    const isles = new Set(DAYS.filter((d) => d.kind === "port").map((d) => d.country)).size;
    const stats = [
      [DAYS.length, "Days of adventure"],
      [DAYS.filter((d) => d.kind !== "pre").length - 1, "Nights at sea"],
      [isles, "Islands"],
      [`≈${Math.round(totalNm / 50) * 50}`, "Nautical miles"],
      [`${posted}/${DAYS.length}`, "Days posted"],
      [photos, "Photos"]
    ];
    $("#stats").innerHTML = stats.map(([b, s]) => `<div class="stat"><b>${b}</b><span>${s}</span></div>`).join("");
  }

  /* ---------------- render: map ---------------- */
  const P = (lon, lat) => px(lon, lat).map((v) => v.toFixed(1)).join(",");
  const poly = (arr) => arr.map(([lo, la]) => P(lo, la)).join(" ");
  const ISLES = [
    [-64.9, 18.33, 9, 4], [-64.62, 18.43, 6, 3], [-65.3, 18.32, 5, 3], [-63.05, 18.22, 6, 3], [-63.06, 18.05, 6, 4], [-62.83, 17.9, 4, 3],
    [-63.23, 17.63, 3, 3], [-62.98, 17.49, 3, 3], [-62.75, 17.33, 8, 4], [-62.59, 17.15, 4, 4], [-61.8, 17.08, 7, 6], [-61.8, 17.62, 5, 4],
    [-62.19, 16.74, 3, 4], [-61.55, 16.2, 14, 10], [-61.35, 15.42, 6, 11], [-61.0, 14.65, 9, 14], [-60.97, 13.9, 6, 10], [-61.2, 13.25, 5, 7],
    [-61.68, 12.12, 5, 7], [-59.55, 13.15, 6, 8], [-60.7, 11.25, 7, 4], [-61.3, 10.45, 20, 16], [-63.95, 11.0, 12, 6],
    [-69.97, 12.52, 5, 10, -45], [-68.95, 12.2, 5, 16, -45], [-68.27, 12.15, 5, 11, -30]
  ];
  const PR = [[-67.27, 18.37], [-67.0, 18.5], [-66.5, 18.48], [-66.0, 18.46], [-65.62, 18.37], [-65.6, 18.2], [-65.85, 18.0], [-66.3, 17.95], [-66.9, 17.95], [-67.2, 17.97], [-67.25, 18.15]];
  const HISP = [[-73.2, 19.8], [-71.7, 19.9], [-70.0, 19.7], [-69.2, 19.3], [-68.35, 18.6], [-68.7, 18.2], [-69.9, 18.4], [-71.1, 17.9], [-71.6, 17.6], [-72.5, 18.2], [-73.2, 18.2]];
  const SAM = [[-73.2, 11.2], [-72.3, 11.8], [-71.4, 12.4], [-71.1, 11.6], [-70.5, 11.3], [-70.2, 11.6], [-69.9, 12.15], [-69.75, 11.6], [-69.2, 11.45], [-68.4, 10.9], [-68.2, 10.5], [-67.0, 10.6], [-66.2, 10.6], [-65.0, 10.1], [-64.2, 10.6], [-63.0, 10.7], [-61.9, 10.7], [-61.0, 10.1], [-60.0, 9.9], [-58.8, 9.4], [-58.8, 9.2], [-73.2, 9.2]];

  function renderMap() {
    const svg = $("#mapSvg");
    const s = shipState(now());
    const frac = s.dist / total;
    let g = "";
    for (let lon = -72; lon <= -60; lon += 2) { const [x] = px(lon, 0); g += `<line class="grid-line" x1="${x}" y1="0" x2="${x}" y2="${H}"/>`; }
    for (let lat = 10; lat <= 19; lat += 2) { const [, y] = px(0, lat); g += `<line class="grid-line" x1="0" y1="${y}" x2="${W}" y2="${y}"/>`; }
    g += `<polygon class="land" points="${poly(HISP)}"/><polygon class="land" points="${poly(PR)}"/><polygon class="land" points="${poly(SAM)}"/>`;
    ISLES.forEach(([lo, la, rx, ry, rot]) => { const [x, y] = px(lo, la); g += `<ellipse class="isle" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"${rot ? ` transform="rotate(${rot} ${x} ${y})"` : ""}/>`; });
    g += `<text class="map-label" x="${px(-64, 19.1)[0]}" y="${px(-64, 19.1)[1]}">Atlantic Ocean</text>`;
    g += `<text class="map-label" x="${px(-67.6, 12.9)[0]}" y="${px(-67.6, 12.9)[1]}">Caribbean Sea</text>`;
    g += `<text class="map-label" x="${px(-67, 9.85)[0]}" y="${px(-67, 9.85)[1]}">South America</text>`;
    const d = "M" + pts.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" L");
    g += `<path class="route-base" d="${d}"/>`;
    g += `<path class="route-done" id="routeDone" d="${d}" pathLength="1000" style="stroke-dasharray:0 1000"/>`;

    // sea-day markers at noon
    DAYS.filter((x) => x.kind === "sea").forEach((x) => {
      const st = shipState(new Date(`${x.date}T12:00:00-04:00`));
      const [sx, sy] = pointAt(st.dist);
      g += `<g class="port-dot" data-day="${x.day}"><circle cx="${sx}" cy="${sy}" r="5" fill="rgba(126,232,250,.7)"/><text class="port-sub" x="${sx + 10}" y="${sy + 4}">${x.emoji} Day ${x.day} · at sea</text></g>`;
    });

    // ports (skip duplicate homecoming dot)
    const LABEL = { "San Juan": [12, -14, "start"], "Basseterre": [14, -6, "start"], "Fort-de-France": [14, 6, "start"], "Oranjestad": [-14, -10, "end"], "Willemstad": [0, 34, "middle"] };
    const homeDay = (DAYS.find((x) => x.kind === "home") || {}).day;
    ports.forEach((p) => {
      if (p.kind === "home") return;
      const [x, y] = px(p.lon, p.lat);
      const visited = s.dist >= cum[stopIdx[ports.indexOf(p)]] && s.phase !== "pre";
      const [dx, dy, anchor] = LABEL[p.port] || [12, -10, "start"];
      g += `<g class="port-dot${visited ? " visited" : ""}" data-day="${p.day}">
        <circle class="o" cx="${x}" cy="${y}" r="8"/>
        <text class="port-name" x="${x + dx}" y="${y + dy}" text-anchor="${anchor}">${esc(p.port)}</text>
        <text class="port-sub" x="${x + dx}" y="${y + dy + 15}" text-anchor="${anchor}">${p.kind === "embark" ? "Start & finish · " : ""}Day ${p.day}${p.kind === "embark" ? ` & ${homeDay}` : ""}</text></g>`;
    });

    // ship
    const [shx, shy] = pointAt(s.dist);
    const preDay = DAYS.find((x) => x.date === shipDate(now()) && x.kind === "pre");
    const label = s.phase === "pre" ? (preDay && preDay.day === 1 ? "Jay flying in ✈️" : preDay ? "Jay's in San Juan" : "Boarding soon") : s.phase === "done" ? "Home!" : s.phase === "port" ? `In ${s.port.port}` : "Sailing";
    g += `<g id="ship" transform="translate(${shx},${shy})">
      <circle class="ship-pulse" r="16"/><circle class="ship-core" r="9"/>
      <g class="ship-tag" transform="translate(-60,-52)"><rect width="120" height="26" rx="13"/><text x="60" y="17" text-anchor="middle">🛳️ ${esc(label)}</text></g></g>`;
    svg.innerHTML = g;

    requestAnimationFrame(() => setTimeout(() => { const rd = $("#routeDone"); if (rd) rd.style.strokeDasharray = `${(frac * 1000).toFixed(1)} 1000`; }, 150));
    svg.querySelectorAll(".port-dot").forEach((el) => el.addEventListener("click", () => openDay(+el.dataset.day)));

    const cap = s.phase === "pre" ? `Starting in San Juan. Watch the gold line grow as the ship sails ${DAYS.filter((d) => d.kind !== "pre").length - 1} nights around the Caribbean.`
      : s.phase === "done" ? `Full loop complete: roughly ${Math.round(totalNm).toLocaleString()} nautical miles.`
      : `Updated live from the published schedule. About ${Math.round((frac * 100))}% of the loop done.`;
    $("#mapCaption").textContent = cap;
  }

  /* ---------------- render: timeline ---------------- */
  function dayStatus(d) {
    const td = shipDate(now());
    return d.date < td ? "past" : d.date === td ? "today" : "upcoming";
  }
  const palms = (r) => (r > 0 ? `<span class="palms" title="${r}/5">${"🌴".repeat(Math.min(5, r))}</span>` : "");

  function storyHTML(txt) {
    return String(txt || "").trim().split(/\n\s*\n/).map((p) =>
      `<p>${esc(p.trim()).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>")}</p>`).join("");
  }

  function renderTimeline() {
    $("#timeline").innerHTML = DAYS.map((d) => {
      const st = dayStatus(d);
      const e = entry(d.day);
      const posted = hasStory(d.day);
      const ph = photosFor(d.day);
      const pillTxt = st === "today" ? "Today" : st === "past" ? "Sailed" : "Upcoming";
      const excerpt = String(e.story || "").trim().replace(/\s+/g, " ");
      const short = excerpt.length > 220 ? excerpt.slice(0, 220).replace(/\s\S*$/, "") + "…" : excerpt;
      const thumbs = ph.length ? `<div class="thumbs">${ph.slice(0, 4).map((p) => `<img loading="lazy" src="${esc(p.src)}" alt="" onerror="this.remove()">`).join("")}${ph.length > 4 ? `<div class="more">+${ph.length - 4}</div>` : ""}</div>` : "";
      let body;
      if (posted || ph.length) {
        body = `${e.title ? `<p class="day-title">${esc(e.title)} ${palms(e.rating)}</p>` : palms(e.rating)}
          ${short ? `<p class="day-excerpt">${esc(short).replace(/\*\*/g, "")}</p>` : ""}${thumbs}<span class="read-more">Open the full day →</span>`;
      } else if (st === "upcoming") {
        body = `<p class="day-fact">${esc(d.fact)}</p>`;
      } else {
        body = `<p class="day-pending">${st === "today" && d.kind === "pre" ? "Jay's on the move. The first dispatch lands once he's settled in 🌴" : st === "today" ? "Jay's out exploring. The dispatch lands when the Wi-Fi allows 🌴" : "Story pending… probably still on the beach. Check back soon!"}</p><p class="day-fact">${esc(d.fact)}</p>`;
      }
      const leg = d.day === DAYS[0].day && d.kind === "pre" ? `<div class="leg">✈️ Getting there</div>` : d.kind === "embark" ? `<div class="leg">🛳️ All aboard · the cruise begins</div>` : "";
      return `${leg}<div class="day ${st}" id="day-${d.day}">
        <div class="day-badge">${d.emoji}</div>
        <div class="day-card" data-day="${d.day}" tabindex="0" role="button">
          <div class="day-top"><span>Day ${d.day} · ${d.dow} ${fmtDate(d.date)}</span><span class="pill ${st}">${pillTxt}</span>${posted ? '<span class="pill posted">New post</span>' : ""}</div>
          <h3 class="day-port">${esc(d.port)}<small>${esc(d.country)}</small></h3>
          <div class="day-times">🕘 ${esc(d.times)}</div>
          ${d.link ? `<a class="day-link" href="${esc(d.link.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${esc(d.link.label)}</a>` : ""}
          ${body}
        </div></div>`;
    }).join("");
    document.querySelectorAll(".day-card").forEach((c) => {
      c.addEventListener("click", () => openDay(+c.dataset.day));
      c.addEventListener("keydown", (ev) => { if (ev.key === "Enter") openDay(+c.dataset.day); });
    });
  }
  function fmtDate(s) { const [, m, d] = s.split("-"); return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][+m - 1]} ${+d}`; }

  /* ---------------- modal ---------------- */
  function openDay(n) {
    const d = DAYS.find((x) => x.day === n); if (!d) return;
    const e = entry(n), ph = photosFor(n);
    const story = String(e.story || "").trim();
    $("#modalBody").innerHTML = `
      <div class="day-top"><span>Day ${d.day} · ${d.dow} ${fmtDate(d.date)}</span><span class="pill ${dayStatus(d)}">${dayStatus(d) === "past" ? "Sailed" : dayStatus(d) === "today" ? "Today" : "Upcoming"}</span></div>
      <div class="m-hero">${d.emoji}</div>
      <h3 class="m-port" id="modalTitle">${esc(d.port)} <small style="font-family:var(--body);font-size:1rem;color:var(--aqua);font-weight:500">${esc(d.country)}</small></h3>
      <div class="day-times">🕘 ${esc(d.times)}</div>
      ${d.link ? `<a class="day-link" href="${esc(d.link.url)}" target="_blank" rel="noopener">${esc(d.link.label)}</a>` : ""}
      ${e.title ? `<p class="m-title">${esc(e.title)} ${palms(e.rating)}</p>` : ""}
      ${story ? `<div class="m-story">${storyHTML(story)}</div>` : `<p class="day-pending">No dispatch yet for this day. ${dayStatus(d) === "upcoming" ? "It hasn't happened yet!" : "Stay tuned."}</p>`}
      ${String(e.favorite || "").trim() ? `<div class="m-fav"><b>⭐ Best of the day</b>${esc(e.favorite)}</div>` : ""}
      <p class="day-fact">💡 ${esc(d.fact)}</p>
      ${ph.length ? `<div class="m-grid">${ph.map((p, i) => `<img loading="lazy" src="${esc(p.src)}" alt="${esc(p.caption)}" data-i="${i}" onerror="this.remove()">`).join("")}</div>` : ""}`;
    $("#modalBody").querySelectorAll(".m-grid img").forEach((img) => img.addEventListener("click", () => openLightbox(ph, +img.dataset.i)));
    $("#dayModal").hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeModal() { $("#dayModal").hidden = true; document.body.style.overflow = ""; }
  document.addEventListener("click", (ev) => { if (ev.target.closest("[data-close]")) closeModal(); });

  /* ---------------- gallery ---------------- */
  let filter = 0;
  function renderGallery() {
    const all = allPhotos();
    const daysWith = DAYS.filter((d) => photosFor(d.day).length);
    $("#galleryLede").textContent = all.length ? `${all.length} snapshot${all.length === 1 ? "" : "s"} so far. Tap any photo to go full screen.` : "Photos will wash ashore here once the trip starts.";
    $("#filters").innerHTML = daysWith.length > 1 ? [`<button data-f="0" class="${filter ? "" : "on"}">All days</button>`]
      .concat(daysWith.map((d) => `<button data-f="${d.day}" class="${filter === d.day ? "on" : ""}">${d.emoji} Day ${d.day}</button>`)).join("") : "";
    $("#filters").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { filter = +b.dataset.f; renderGallery(); }));
    const list = filter ? all.filter((p) => p.day === filter) : all;
    $("#masonry").style.columns = list.length ? "" : "1";
    $("#masonry").innerHTML = list.length ? list.map((p, i) => {
      const d = DAYS.find((x) => x.day === p.day);
      return `<figure data-i="${i}"><img loading="lazy" src="${esc(p.src)}" alt="${esc(p.caption)}" onerror="this.parentNode.remove()"><figcaption>${d.emoji} Day ${p.day} · ${esc(d.port)}${p.caption ? ` — ${esc(p.caption)}` : ""}</figcaption></figure>`;
    }).join("") : `<div class="empty"><b>🐚</b>No photos yet. The first batch arrives once Jay lands in San Juan.</div>`;
    $("#masonry").querySelectorAll("figure").forEach((f) => f.addEventListener("click", () => openLightbox(list, +f.dataset.i)));
  }

  /* ---------------- lightbox ---------------- */
  let lbList = [], lbI = 0;
  function openLightbox(list, i) { lbList = list; lbI = i; showLb(); $("#lightbox").hidden = false; document.body.style.overflow = "hidden"; }
  function showLb() {
    const p = lbList[lbI]; if (!p) return;
    const d = DAYS.find((x) => x.day === p.day);
    $("#lbImg").src = p.src;
    $("#lbCap").textContent = `${d ? `${d.emoji} Day ${p.day} · ${d.port}` : ""}${p.caption ? ` — ${p.caption}` : ""}  (${lbI + 1}/${lbList.length})`;
  }
  function closeLb() { $("#lightbox").hidden = true; if ($("#dayModal").hidden) document.body.style.overflow = ""; }
  const step = (k) => { lbI = (lbI + k + lbList.length) % lbList.length; showLb(); };
  $("#lbPrev").addEventListener("click", (e) => { e.stopPropagation(); step(-1); });
  $("#lbNext").addEventListener("click", (e) => { e.stopPropagation(); step(1); });
  $("#lightbox").addEventListener("click", (e) => { if (e.target.id === "lightbox" || e.target.closest("[data-lbclose]")) closeLb(); });
  let tx = null;
  $("#lightbox").addEventListener("touchstart", (e) => { tx = e.touches[0].clientX; }, { passive: true });
  $("#lightbox").addEventListener("touchend", (e) => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1); tx = null; });
  document.addEventListener("keydown", (e) => {
    if (!$("#lightbox").hidden) { if (e.key === "Escape") closeLb(); if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); return; }
    if (e.key === "Escape") closeModal();
  });

  /* ---------------- bingo ---------------- */
  const LINES = (() => { const L = []; for (let i = 0; i < 5; i++) { L.push([0, 1, 2, 3, 4].map((j) => i * 5 + j)); L.push([0, 1, 2, 3, 4].map((j) => j * 5 + i)); } L.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]); return L; })();
  function renderBingo() {
    const items = (window.BINGO || []).slice(0, 25);
    if (items.length < 25) { $("#bingo").hidden = true; return; }
    let marks = store.get("vv-bingo", []);
    if (!marks.includes(12)) marks.push(12);
    const draw = () => {
      const wins = LINES.filter((l) => l.every((i) => marks.includes(i)));
      const winCells = new Set(wins.flat());
      $("#bingoBoard").innerHTML = items.map((t, i) => `<button class="cell${marks.includes(i) ? " on" : ""}${i === 12 ? " free" : ""}${winCells.has(i) ? " win" : ""}" data-i="${i}">${esc(t)}</button>`).join("");
      $("#bingoScore").textContent = wins.length ? `🎉 BINGO! ${wins.length} line${wins.length > 1 ? "s" : ""}. Screenshot it for the team chat.` : `${marks.length - 1} of 24 spotted`;
      $("#bingoBoard").querySelectorAll(".cell").forEach((c) => c.addEventListener("click", () => {
        const i = +c.dataset.i; if (i === 12) return;
        const before = LINES.filter((l) => l.every((k) => marks.includes(k))).length;
        marks = marks.includes(i) ? marks.filter((x) => x !== i) : marks.concat(i);
        store.set("vv-bingo", marks);
        draw();
        if (LINES.filter((l) => l.every((k) => marks.includes(k))).length > before) burst(["🎉", "🌴", "🦩", "🍹"]);
      }));
    };
    draw();
    $("#bingoReset").onclick = () => { marks = [12]; store.set("vv-bingo", marks); draw(); };
  }

  /* ---------------- snow / confetti ---------------- */
  function burst(chars, n = 36) {
    const box = $("#snow");
    for (let i = 0; i < n; i++) {
      const f = document.createElement("span");
      f.className = "flake";
      f.textContent = chars[i % chars.length];
      f.style.left = Math.random() * 100 + "vw";
      f.style.fontSize = 14 + Math.random() * 18 + "px";
      f.style.animationDuration = 4 + Math.random() * 5 + "s";
      f.style.animationDelay = Math.random() * 3 + "s";
      box.appendChild(f);
      setTimeout(() => f.remove(), 13000);
    }
  }
  $("#holidayBtn").addEventListener("click", () => burst(["❄️", "❄️", "🎄", "🌴", "⭐"], 60));

  /* ---------------- demo content (for ?demo preview only) ---------------- */
  function demoJournal() {
    const tile = (emoji, a, b) => ({ src: "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='800' height='${600 + Math.round(Math.random() * 300)}'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/></linearGradient></defs><rect width='100%' height='100%' fill='url(#g)'/><text x='50%' y='55%' font-size='180' text-anchor='middle'>${emoji}</text></svg>`) });
    return {
      status: "Sea day = pool day. Currently debating a third mocktail. 🍹",
      statusUpdated: "Tue Dec 22, 3:05 PM ship time",
      days: {
        1: { title: "Wheels up!", rating: 3, story: "Made the flight with five minutes to spare. Landed in San Juan to warm air and a piña colada.", photos: [tile("✈️", "#7ee8fa", "#0b3a5e")] },
        3: { title: "All aboard!", rating: 4, favorite: "Sail away party on the deck as San Juan lit up behind us.",
          story: "Wandered Old San Juan this morning: **blue cobblestones**, El Morro, and the best mofongo of my life.\n\nBoarded around 2 PM, found our Sea Terrace and claimed the hammock. Sail away at 8 was magic.",
          photos: [Object.assign(tile("🏰", "#ff9f68", "#0f5c86"), { caption: "El Morro" }), Object.assign(tile("🌅", "#ffc857", "#ff6b6b"), { caption: "Sail away" }), tile("🛳️", "#2ec4b6", "#06213a")] },
        4: { title: "Monkey business in St. Kitts", rating: 5, favorite: "A vervet monkey photobombed our selfie.",
          story: "Took a taxi up to Brimstone Hill Fortress. The view over to Statia and Saba was unreal.\n\nAfternoon at the beach, back aboard by 3:30.",
          photos: [Object.assign(tile("🐒", "#7ee8fa", "#1f6b5c"), { caption: "Our photobomber" }), tile("🏖️", "#f6e7c9", "#2ec4b6"), tile("⛰️", "#2c8a75", "#0b3a5e"), tile("🍹", "#ff6b6b", "#ffc857"), tile("🌴", "#2ec4b6", "#0f5c86")] },
        5: { title: "Bonjour, Martinique", rating: 4, story: "Croissants for breakfast, the Schœlcher Library, and a rum tasting I will not be reporting to HR.", photos: [tile("🌺", "#ff6b6b", "#7ee8fa"), tile("🥐", "#ffc857", "#ff9f68")] }
      }
    };
  }

  /* ---------------- boot ---------------- */
  function renderAll() { renderStats(); renderTimeline(); renderGallery(); }
  renderHero();
  renderMap();
  renderAll();
  renderBingo();
  const td = shipDate(now());
  if (td === "2026-12-24" || td === "2026-12-25") setTimeout(() => burst(["❄️", "🎄", "⭐", "🌴"], 40), 1200);
  if (!DEMO) discoverPhotos().then(renderAll);
  // refresh the map's ship position every 5 minutes for anyone leaving the tab open
  setInterval(renderMap, 5 * 60e3);
})();
