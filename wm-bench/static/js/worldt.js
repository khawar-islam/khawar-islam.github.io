/* WM-Bench project page: examples, taxonomy, statistics, leaderboard and analysis charts. */
(function () {
  "use strict";
  const D = window.WT;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fmt = (v, d = 2) => Number(v).toFixed(d);
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const catColor = Object.fromEntries(D.cats.map(c => [c.name, c.color]));
  const LINE_COLS = ["#2F5597", "#ED7D31", "#70AD47", "#C0504D", "#8064A2", "#7F7F7F"];

  /* Replay an animation each time an element enters the view while scrolling down.
     Entering from above (scrolling up) shows the final state without animating, and the
     animation is re-armed only after the element has left the view through the bottom. */
  function replay(el, play, reset) {
    if (!el) return;
    let shown = false;
    new IntersectionObserver(es => es.forEach(e => {
      const below = e.boundingClientRect.top > 0;
      if (e.isIntersecting && e.intersectionRatio >= 0.2 && !shown) { shown = true; play(reduce || !below); }
      else if (!e.isIntersecting && below && shown) { shown = false; if (reset) reset(); }
    }), { threshold: [0, 0.2] }).observe(el);
  }
  function chartOnScroll(el, make) {
    let ch = null;
    replay(el, instant => {
      if (!ch) { ch = make(); if (instant) ch.update("none"); }
      else if (instant) ch.update("none");
      else { ch.reset(); ch.update(); }
    });
  }

  /* count-up numbers */
  function countTo(el, instant) {
    const target = parseFloat(el.dataset.count || el.dataset.flowCount), dec = parseInt(el.dataset.dec || "0", 10), suf = el.dataset.suf || "";
    const show = v => (dec ? v.toFixed(dec) : Math.round(v).toLocaleString("en-US")) + suf;
    if (el._raf) cancelAnimationFrame(el._raf);
    if (instant) { el.textContent = show(target); return; }
    const t0 = performance.now();
    (function tick(t) { const p = Math.min(1, (t - t0) / 1600); el.textContent = show(target * (1 - Math.pow(1 - p, 3))); if (p < 1) el._raf = requestAnimationFrame(tick); })(t0);
  }
  $$("[data-count]").forEach(el => replay(el, inst => countTo(el, inst), () => { if (el._raf) cancelAnimationFrame(el._raf); el.textContent = "0"; }));

  /* example carousel items (bulma-carousel attaches after this script runs) */
  const mmss = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  $("#examples-carousel").innerHTML = D.examples.map(e => `
    <div class="item"><div class="ex-item">
      <div class="ex-frames">${e.frames.map(f => `<figure><img src="${f.src}" alt="${esc(e.category)}, ${esc(e.subtask)} example: video frame at ${mmss(f.t)}" loading="lazy" decoding="async"><span class="ts">${mmss(f.t)}</span></figure>`).join("")}</div>
      <div class="ex-text">
        <div class="ex-cat" style="color:${catColor[e.category]}">${esc(e.category)} &middot; ${esc(e.subtask)}</div>
        <div class="ex-row q"><span class="tag is-info is-light">Q</span><p>${esc(e.question)}</p></div>
        <div class="ex-row a"><span class="tag is-success is-light">A</span><p>${esc(e.answer)}</p></div>
        <div class="ex-row p"><span class="tag is-light">Model</span><p>${esc(e.prediction)}</p></div>
        <div class="ex-verdict"><span class="tag ${e.correct ? "is-success" : "is-danger"}">${e.correct ? "Judged correct" : "Judged wrong"}</span></div>
      </div></div></div>`).join("");

  /* Chart.js defaults */
  function chartDefaults() {
    Chart.defaults.font.family = "Inter, 'Segoe UI', -apple-system, sans-serif";
    Chart.defaults.font.size = 12;
    Chart.defaults.color = "#475569";
    Chart.defaults.borderColor = "#eef2f7";
    Chart.defaults.plugins.legend.labels.usePointStyle = true;
    // small legend dots, with a gap after the dot and a wider gap before the next entry
    Chart.defaults.plugins.legend.labels.boxHeight = 5;
    Chart.defaults.plugins.legend.labels.boxWidth = 13;
    Chart.defaults.plugins.legend.labels.padding = 18;
    // thin outline for the legend dots, so a thick line width does not enlarge them
    const baseLabels = Chart.defaults.plugins.legend.labels.generateLabels;
    Chart.defaults.plugins.legend.labels.generateLabels = chart => baseLabels(chart).map(l => ({ ...l, lineWidth: 1 }));
    Chart.defaults.plugins.tooltip.backgroundColor = "rgba(15,23,42,.94)";
    Chart.defaults.plugins.tooltip.padding = 10;
    Chart.defaults.animation.duration = reduce ? 0 : 1400;
    Chart.defaults.animation.easing = "easeOutQuart";
  }

  /* taxonomy sunburst */
  function sunburst() {
    const host = $("#sunburst"), info = $("#tax-info"), tip = $("#tip");
    const size = 560, R = size / 2;
    const data = { name: "root", children: D.cats.map(c => ({ name: c.name, abbr: c.abbr, color: c.color, cat: c,
      children: c.subs.map(s => ({ name: s.name, value: s.qa, defn: s.defn, color: c.color, cat: c })) })) };
    const root = d3.hierarchy(data).sum(d => d.value || 0);
    d3.partition().size([2 * Math.PI, R])(root);
    const r0 = R * .2, r1 = R * .52, r2 = R * .98;
    const rad = d => d.depth === 1 ? [r0, r1] : [r1 + 3, r2];
    const arc = d3.arc().startAngle(d => d.x0).endAngle(d => d.x1).padAngle(.006).padRadius(R)
      .innerRadius(d => rad(d)[0]).outerRadius(d => rad(d)[1]).cornerRadius(3);
    const svg = d3.select(host).append("svg").attr("viewBox", [-R, -R, size, size]);
    const nodes = root.descendants().filter(d => d.depth > 0);
    const fill = d => d.depth === 1 ? d.data.color : d3.interpolateRgb(d.data.color, "#ffffff")(.55);
    const paths = svg.append("g").selectAll("path").data(nodes).join("path").attr("fill", fill).attr("stroke", "#fff").attr("stroke-width", 1);
    const lbl = svg.append("g").attr("pointer-events", "none").attr("text-anchor", "middle");
    const catLabels = lbl.selectAll("text.c").data(nodes.filter(d => d.depth === 1)).join("text").attr("fill", "#fff").attr("font-weight", 800)
      .attr("font-size", 15).attr("dy", "0.35em").style("opacity", 0)
      .attr("transform", d => { const a = (d.x0 + d.x1) / 2, r = (r0 + r1) / 2; return `translate(${Math.sin(a) * r},${-Math.cos(a) * r})`; })
      .text(d => d.data.abbr + ".");
    const subLabels = lbl.selectAll("text.s").data(nodes.filter(d => d.depth === 2 && (d.x1 - d.x0) > .1)).join("text").attr("fill", "#0f172a")
      .attr("font-size", 10.5).style("opacity", 0)
      .attr("transform", d => { const a = (d.x0 + d.x1) / 2 * 180 / Math.PI, r = (r1 + r2) / 2 + 2; return `rotate(${a - 90}) translate(${r},0) rotate(${a < 180 ? 0 : 180})`; })
      .each(function (d) {
        // long subtask names go on two lines, split at the space closest to the middle
        const name = d.data.name, t = d3.select(this);
        if (name.length <= 20) { t.append("tspan").attr("x", 0).attr("dy", "0.35em").text(name); return; }
        const sp = [...name].map((ch, i) => ch === " " ? i : -1).filter(i => i > 0);
        const cut = sp.reduce((b, i) => Math.abs(i - name.length / 2) < Math.abs(b - name.length / 2) ? i : b, sp[0]);
        t.attr("font-size", 9.8);
        t.append("tspan").attr("x", 0).attr("dy", "-0.18em").text(name.slice(0, cut));
        t.append("tspan").attr("x", 0).attr("dy", "1.05em").text(name.slice(cut + 1));
      });
    const center = svg.append("g").attr("text-anchor", "middle").attr("pointer-events", "none");
    center.append("text").attr("dy", "-0.15em").attr("font-size", 30).attr("font-weight", 800).attr("fill", "#1e293b").text("29");
    center.append("text").attr("dy", "1.3em").attr("font-size", 12).attr("fill", "#64748b").text("subtasks");

    function panel(d) {
      const c = d.data.cat;
      info.innerHTML = d.depth === 1
        ? `<span class="tag" style="background:${c.color};color:#fff">${c.abbr}.</span><h3 class="title is-5">${esc(c.name)}</h3>
           <div class="kv"><div><b>${c.qa.toLocaleString()}</b>QA pairs</div><div><b>${c.videos}</b>videos</div><div><b>${fmt(c.dur_median)}</b>median minutes</div></div>
           <ul>${c.subs.map(s => `<li><span>${esc(s.name)}</span><span>${s.qa}</span></li>`).join("")}</ul>`
        : `<span class="tag" style="background:${c.color};color:#fff">${esc(c.name)}</span><h3 class="title is-5">${esc(d.data.name)}</h3>
           <p>The model must ${esc(d.data.defn)}.</p><div class="kv"><div><b>${d.value}</b>QA pairs</div><div><b>${d.value / 10}</b>videos</div></div>`;
    }
    paths.on("mouseenter", (ev, d) => {
      paths.transition("fade").duration(200).attr("opacity", n => (n === d || n.parent === d || d.parent === n) ? 1 : .35);
      panel(d); tip.innerHTML = `<b>${esc(d.data.name)}</b><br>${d.value.toLocaleString()} QA pairs`; tip.style.opacity = 1;
    }).on("mousemove", ev => { tip.style.left = ev.clientX + 14 + "px"; tip.style.top = ev.clientY + 14 + "px"; })
      .on("mouseleave", () => { paths.transition("fade").duration(200).attr("opacity", 1); tip.style.opacity = 0; });

    const zero = () => { paths.interrupt("grow").attr("d", d => arc({ ...d, x1: d.x0 })); catLabels.interrupt("grow").style("opacity", 0); subLabels.interrupt("grow").style("opacity", 0); };
    zero();
    replay(host, instant => {
      zero();
      if (instant) { paths.attr("d", arc); catLabels.style("opacity", 1); subLabels.style("opacity", 1); panel(root.children[0]); return; }
      // a named transition, so that the hover fade never interrupts the growth of the arcs
      paths.transition("grow").delay((d, i) => (d.depth - 1) * 500 + i * 18).duration(900).ease(d3.easeCubicOut)
        .attrTween("d", d => { const i = d3.interpolate(d.x0, d.x1); return t => arc({ ...d, x1: i(t) }); })
        .on("interrupt", function (d) { d3.select(this).attr("d", arc(d)); });
      catLabels.transition("grow").delay(900).duration(600).style("opacity", 1);
      subLabels.transition("grow").delay(1600).duration(600).style("opacity", 1);
      setTimeout(() => panel(root.children[0]), 900);
    }, zero);
  }

  /* statistics */
  function statistics() {
    chartOnScroll($("#ch-hist"), () => {
      const ctx = $("#ch-hist"), g = ctx.getContext("2d").createLinearGradient(0, 0, 0, 290);
      g.addColorStop(0, "#2563eb"); g.addColorStop(1, "#93c5fd");
      return new Chart(ctx, { type: "bar", data: { labels: D.hist.labels, datasets: [{ label: "Videos", data: D.hist.counts, backgroundColor: g, borderRadius: 5, maxBarThickness: 36 }] },
        options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, animation: { delay: c => c.type === "data" ? c.dataIndex * 70 : 0 },
          scales: { x: { grid: { display: false }, title: { display: true, text: "Duration (min)" } }, y: { title: { display: true, text: "Number of videos" } } } } });
    });
    chartOnScroll($("#ch-catqa"), () => {
      return new Chart($("#ch-catqa"), { type: "bar",
        data: { labels: D.cats.map(c => c.name.split(" and ").map((w, i, A) => i < A.length - 1 ? w + " and" : w)), datasets: [{ label: "QA pairs", data: D.cats.map(c => c.qa), backgroundColor: D.cats.map(c => c.color), borderRadius: 5, maxBarThickness: 24 }] },
        options: { indexAxis: "y", maintainAspectRatio: false, animation: { delay: c => c.type === "data" ? c.dataIndex * 120 : 0 },
          plugins: { legend: { display: false }, tooltip: { callbacks: { afterLabel: c => `${D.cats[c.dataIndex].videos} videos, median ${fmt(D.cats[c.dataIndex].dur_median)} min` } } },
          scales: { x: { title: { display: true, text: "QA pairs" } }, y: { grid: { display: false } } } } });
    });
  }

  /* leaderboard */
  function leaderboard() {
    const tbl = $("#lb");
    const COLS = { cat: D.cats.map((c, i) => ({ k: "c" + i, label: c.abbr + ".", title: c.name })).concat([{ k: "mean", label: "Mean", title: "Mean of the six categories" }]),
      overall: [{ k: "macro", label: "Macro" }, { k: "micro", label: "Micro" }, { k: "sqa", label: "SQA" }, { k: "score", label: "Score" }] };
    const rows = D.models.map(m => { const r = { ...m }; m.per_cat.forEach((v, i) => { r["c" + i] = v; }); return r; });
    const maxOf = Object.fromEntries([...COLS.cat, ...COLS.overall].map(c => [c.k, Math.max(...rows.map(r => r[c.k]))]));
    let view = "cat", group = "all", sortKey = "mean", radar = null;
    const sel = new Set(rows.slice().sort((a, b) => b.mean - a.mean).slice(0, 3).map(r => r.name));
    function render(animate) {
      const cols = COLS[view];
      const rs = rows.filter(r => group === "all" || (group === "prop" ? r.prop : !r.prop && (group === "small" ? parseFloat(r.size) <= 5 : parseFloat(r.size) >= 7))).sort((a, b) => b[sortKey] - a[sortKey]);
      const top = Object.fromEntries(cols.map(c => { const v = rs.map(r => r[c.k]).sort((a, b) => b - a); return [c.k, v]; }));
      tbl.innerHTML = `<thead><tr><th>#</th><th>Model</th>${cols.map(c => `<th data-k="${c.k}" title="${c.title || c.label}" class="${c.k === sortKey ? "sorted" : ""}">${c.label}</th>`).join("")}</tr></thead>
        <tbody>${rs.map((r, i) => `<tr><td>${i < 3 ? `<span class="medal m${i + 1}">${i + 1}</span>` : i + 1}</td>
          <td class="name"><label><input type="checkbox" data-n="${r.name}" ${sel.has(r.name) ? "checked" : ""}>${r.name} <small>${r.size}</small></label></td>
          ${cols.map(c => `<td class="${r[c.k] === top[c.k][0] ? "best" : r[c.k] === top[c.k][1] ? "second" : ""}">${fmt(r[c.k])}<span class="bar"><i data-w="${100 * r[c.k] / maxOf[c.k]}"></i></span></td>`).join("")}</tr>`).join("")}</tbody>`;
      const grow = () => $$(".bar i", tbl).forEach(b => { b.style.width = b.dataset.w + "%"; });
      animate && !reduce ? requestAnimationFrame(() => requestAnimationFrame(grow)) : grow();
      $$("th[data-k]", tbl).forEach(th => th.onclick = () => { sortKey = th.dataset.k; render(true); });
      $$("input[type=checkbox]", tbl).forEach(cb => cb.onchange = () => { cb.checked ? sel.add(cb.dataset.n) : sel.delete(cb.dataset.n); updateRadar(); });
    }
    function updateRadar() {
      if (!radar) return;
      radar.data.datasets = rows.filter(r => sel.has(r.name)).map((r, i) => {
        const col = LINE_COLS[i % LINE_COLS.length];
        return { label: r.name, data: r.per_cat, borderColor: col, backgroundColor: col + "22", pointBackgroundColor: col, borderWidth: 2, pointRadius: 3 };
      });
      radar.update();
    }
    function toggle(groupSel, attr, set) {
      $$(groupSel + " button").forEach(b => b.onclick = () => {
        $$(groupSel + " button").forEach(x => { const on = x === b; x.classList.toggle("is-dark", on); x.classList.toggle("is-selected", on); });
        set(b.dataset[attr]); render(true);
      });
    }
    toggle("#lb-view", "view", v => { view = v; sortKey = v === "cat" ? "mean" : "macro"; });
    toggle("#lb-group", "g", g => { group = g; });
    render(false);
    $$(".bar i", tbl).forEach(b => { b.style.width = 0; });
    replay(tbl, instant => render(!instant), () => $$(".bar i", tbl).forEach(b => { b.style.width = 0; }));
    if (window.Chart) chartOnScroll($("#ch-radar"), () => {
      radar = new Chart($("#ch-radar"), { type: "radar", data: { labels: D.cats.map(c => c.abbr + "."), datasets: [] },
        options: { maintainAspectRatio: false, plugins: { legend: { position: "bottom" } },
          scales: { r: { suggestedMin: 0, suggestedMax: Math.ceil(Math.max(...rows.flatMap(r => r.per_cat)) / 10) * 10, ticks: { backdropColor: "transparent", stepSize: 10 }, pointLabels: { font: { size: 13, weight: "600" } } } } } });
      updateRadar();
      return radar;
    });
  }

  /* analysis */
  function analysis() {
    const riseY = c => c.chart.scales.y.getPixelForValue(0);
    chartOnScroll($("#ch-dur"), () => {
      const names = Object.keys(D.dur_acc);
      return new Chart($("#ch-dur"), { type: "line",
        data: { labels: D.dur_bins, datasets: names.map((n, i) => ({ label: n, data: D.dur_acc[n], borderColor: LINE_COLS[i], backgroundColor: LINE_COLS[i],
          borderWidth: 2.2, pointRadius: 3.5, pointHoverRadius: 6, tension: .3 })) },
        options: { maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
          animation: { y: { duration: 900, from: riseY, delay: c => c.type === "data" ? c.dataIndex * 180 + c.datasetIndex * 90 : 0 } },
          plugins: { legend: { position: "bottom" }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${fmt(c.parsed.y)}%` } } },
          scales: { y: { beginAtZero: true, title: { display: true, text: "Accuracy (%)" } }, x: { grid: { display: false }, title: { display: true, text: "Video duration" } } } } });
    });
    chartOnScroll($("#ch-diff"), () => {
      return new Chart($("#ch-diff"), { type: "line",
        data: { labels: Array.from({ length: D.cats[0].at_least.length - 1 }, (_, i) => String(i + 1)),
          datasets: D.cats.map(c => ({ label: c.abbr + ".", data: c.at_least.slice(1), borderColor: c.color, backgroundColor: c.color, borderWidth: 2.2, pointRadius: 0, pointHoverRadius: 5, tension: .3 })) },
        options: { maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
          animation: { y: { duration: 1200, from: riseY, delay: c => c.type === "data" ? c.dataIndex * 50 : 0 } },
          plugins: { legend: { position: "bottom" }, tooltip: { callbacks: { title: c => `Solved by at least ${c[0].label} models`, label: c => `${c.dataset.label} ${fmt(c.parsed.y)}%` } } },
          scales: { y: { min: 0, title: { display: true, text: "Questions (%)" } }, x: { grid: { display: false }, title: { display: true, text: "k models" } } } } });
    });
    chartOnScroll($("#ch-diag"), () => {
      const st = { "Qwen4-35B": ["#9DC3E6", "#2F5597"], "STEP3-VL-10B": ["#F4B183", "#C55A11"], "LLaVA-OneVision-7B": ["#A9D18E", "#4E7F2F"] };
      return new Chart($("#ch-diag"), { type: "bar",
        data: { labels: D.diag_conds, datasets: Object.keys(D.diag).map(n => ({ label: n, data: D.diag[n], backgroundColor: (st[n] || ["#ccc", "#999"])[0],
          borderColor: (st[n] || ["#ccc", "#999"])[1], borderWidth: 1.2, borderRadius: 4, maxBarThickness: 24 })) },
        options: { maintainAspectRatio: false, animation: { delay: c => c.type === "data" ? c.dataIndex * 90 + c.datasetIndex * 140 : 0 },
          plugins: { legend: { position: "top" }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${fmt(c.parsed.y)}%` } } },
          scales: { y: { beginAtZero: true, title: { display: true, text: "Accuracy (%)" } }, x: { grid: { display: false } } } } });
    });
  }

  /* construction flow: each step appears, then its arrow grows towards the next step */
  function flow() {
    const box = $("#flow"); if (!box) return;
    const steps = $$(".flow-step", box), svg = $("#flow-loop"), counts = $$("[data-flow-count]", box);
    let timers = [], loopRaf = null;
    const NS = "http://www.w3.org/2000/svg";
    function drawLoop() {
      // dashed arc from step 6 back to step 5, labelled as in the paper figure
      const dots = $$(".flow-dot", box), b = box.getBoundingClientRect();
      const c = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2 - b.left, r.top + r.height / 2 - b.top, el.offsetWidth / 2]; };
      const [x6, y6, rd] = c(dots[5]), [x5, y5] = c(dots[4]), ring = rd + 7, top = Math.min(y5, y6) - rd - 46;
      // the arc leaves step 6 at its top and ends on the upper right of step 5, so the head points down-left into step 5
      const sx = x6, sy = y6 - ring, tx = x5 + ring * .7, ty = y5 - ring * .7;
      const c1x = x6, c1y = top, c2x = x5 + ring * 1.6, c2y = top + 6;
      let ux = tx - c2x, uy = ty - c2y; const ul = Math.hypot(ux, uy); ux /= ul; uy /= ul;
      const hl = 12, hw = 6.5, bx = tx - ux * hl, by = ty - uy * hl;
      const d = `M ${sx} ${sy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${bx} ${by}`;
      const headD = `M ${tx} ${ty} L ${bx - uy * hw} ${by + ux * hw} L ${bx + uy * hw} ${by - ux * hw} Z`;
      svg.innerHTML = `<defs><mask id="flow-mask" maskUnits="userSpaceOnUse"><path id="flow-mask-path" d="${d}" stroke="#fff" stroke-width="14" fill="none"/></mask></defs>
        <path d="${d}" stroke="#c00000" stroke-width="2.2" stroke-dasharray="7 5" fill="none" mask="url(#flow-mask)"/>
        <path class="flow-loop-head" d="${headD}" fill="#c00000"/>
        <text x="${(x5 + x6) / 2}" y="${top + 2}" text-anchor="middle" font-size="13" fill="#c00000" font-style="italic">revise rejected items</text>`;
      const mp = $("#flow-mask-path", svg), L = mp.getTotalLength();
      mp.setAttribute("stroke-dasharray", L); mp.setAttribute("stroke-dashoffset", L);
      svg.querySelector("text").style.opacity = 0;
      svg.querySelector(".flow-loop-head").style.opacity = 0;
      return [mp, L];
    }
    function showLoop(instant) {
      if (getComputedStyle(svg).display === "none") return;
      const [mp, L] = drawLoop(), txt = svg.querySelector("text");
      const head = svg.querySelector(".flow-loop-head");
      if (instant) { mp.setAttribute("stroke-dashoffset", 0); txt.style.opacity = 1; head.style.opacity = 1; return; }
      const t0 = performance.now();
      (function tick(t) {
        const p = Math.min(1, (t - t0) / 900), e = 1 - Math.pow(1 - p, 3);
        mp.setAttribute("stroke-dashoffset", L * (1 - e)); txt.style.opacity = e; head.style.opacity = p > .85 ? (p - .85) / .15 : 0;
        if (p < 1) loopRaf = requestAnimationFrame(tick);
      })(t0);
    }
    function reset() {
      timers.forEach(clearTimeout); timers = []; if (loopRaf) cancelAnimationFrame(loopRaf);
      steps.forEach(st => st.classList.remove("on", "go")); svg.innerHTML = "";
      counts.forEach(el => { if (el._raf) cancelAnimationFrame(el._raf); el.textContent = "0"; });
    }
    function play(instant) {
      reset();
      if (instant) { steps.forEach(st => st.classList.add("on", "go")); counts.forEach(el => countTo(el, true)); showLoop(true); return; }
      const gap = 750;
      steps.forEach((st, i) => {
        timers.push(setTimeout(() => {
          st.classList.add("on");
          if (i < steps.length - 1) timers.push(setTimeout(() => st.classList.add("go"), 420));
          else counts.forEach(el => countTo(el, false));
          if (i === 5) timers.push(setTimeout(() => showLoop(false), 500));
        }, i * gap));
      });
    }
    replay(box, play, reset);
    window.addEventListener("resize", () => { if (svg.innerHTML) showLoop(true); });
  }

  if (window.Chart) { chartDefaults(); statistics(); analysis(); }
  if (window.d3) sunburst();
  leaderboard();
  flow();
})();
