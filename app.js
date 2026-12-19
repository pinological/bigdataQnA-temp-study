/* ST7082CEM study course. Plain JavaScript, no build step. Progress is saved in this browser only. */
(() => {
  "use strict";
  const C = window.COURSE;
  const QS = C.qs;
  const BY = new Map(QS.map((q) => [q.n, q]));
  const SEC = new Map(C.sections.map((s) => [s.id, s]));
  // High-probability picks (hp.js). If the file is missing the rest of the app still works.
  const HP = window.HP || { top: [], more: [], all: [], why: {} };
  const HPSET = new Set(HP.all);
  const HPRANK = new Map(HP.all.map((n, i) => [n, i]));
  const app = document.getElementById("app");

  /* ---------- tiny helpers ---------- */
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "on") for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
      else if (k.startsWith("aria-") || k.startsWith("data-") || k === "role") el.setAttribute(k, v === true ? "true" : v);
      else if (k === "style") el.style.cssText = v;
      else el[k] = v;
    }
    for (const kid of kids.flat(2)) {
      if (kid == null || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }
  const shuffle = (a) => {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const dayNum = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5);
  const TODAY = () => dayNum();
  const EXAM = (() => {
    const [y, m, d] = C.exam.split("-").map(Number);
    return dayNum(new Date(y, m - 1, d));
  })();
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, "0")}`;
  const LET = "ABCD";

  /* ---------- saved state ---------- */
  // Each person signs in with a name (no password). Every profile has its own saved data in this browser.
  const OLD = "st7082cem-course-v1"; // earlier single-user key, adopted by the first profile
  const PKEY = "st7082cem-profiles-v1";
  const UKEY = (id) => `st7082cem-p-${id}`;
  const DEF = () => ({ theme: "dark", q: {}, sessions: [], days: {}, mock: null, visits: [] });
  const jget = (k) => {
    try {
      return JSON.parse(localStorage.getItem(k));
    } catch {
      return null;
    }
  };
  let PF = jget(PKEY);
  if (!PF || !Array.isArray(PF.users)) PF = { users: [], active: null };
  let ME = null;
  let S = DEF();
  const savePF = () => {
    try {
      localStorage.setItem(PKEY, JSON.stringify(PF));
    } catch {
      /* storage blocked */
    }
  };
  const save = () => {
    if (!ME) return;
    try {
      localStorage.setItem(UKEY(ME.id), JSON.stringify(S));
    } catch {
      /* storage full or blocked: the course still works, progress is just not kept */
    }
  };
  function signIn(id) {
    ME = PF.users.find((u) => u.id === id);
    S = Object.assign(DEF(), jget(UKEY(id)) || {});
    if (!Array.isArray(S.visits)) S.visits = [];
    S.visits.push({ t: Date.now() }); // a new session starts
    S.visits = S.visits.slice(-100);
    ME.last = Date.now();
    PF.active = id;
    savePF();
    save();
    document.cookie = `st7082_user=${id}; max-age=31536000; path=/; SameSite=Lax`;
    document.body.classList.remove("login");
    const b = document.getElementById("user");
    b.hidden = false;
    b.textContent = ME.name;
    applyTheme();
  }
  function createUser(name) {
    const id = Math.random().toString(36).slice(2, 10);
    PF.users.push({ id, name, created: Date.now(), last: Date.now() });
    PF.active = id;
    if (PF.users.length === 1 && jget(OLD)) {
      localStorage.setItem(UKEY(id), localStorage.getItem(OLD)); // keep earlier progress
      localStorage.removeItem(OLD);
    }
    savePF();
  }
  function applyTheme() {
    document.documentElement.dataset.theme = S.theme;
    document.querySelector('meta[name="theme-color"]').content = S.theme === "dark" ? "#0b1220" : "#f6f2e8";
    const b = document.getElementById("theme");
    b.textContent = S.theme === "dark" ? "☀" : "☾";
    b.setAttribute("aria-label", S.theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
  }
  document.getElementById("theme").addEventListener("click", () => {
    S.theme = S.theme === "dark" ? "light" : "dark";
    localStorage.setItem("st7082cem-theme", S.theme);
    save();
    applyTheme();
  });
  document.getElementById("user").addEventListener("click", () => {
    const n = prompt("Name for this learner (only shown on this device):", ME.name);
    if (n && n.trim()) {
      ME.name = n.trim().replace(/\s+/g, " ").slice(0, 24);
      savePF();
      document.getElementById("user").textContent = ME.name;
    }
  });

  /* ---------- study data ---------- */
  const rec = (n) => S.q[n];
  const seen = (n) => !!(S.q[n] && S.q[n].r + S.q[n].w > 0);
  const mastered = (n) => !!(S.q[n] && S.q[n].box >= 3 && S.q[n].last === "r");
  const INTERVAL = [0, 1, 2, 4, 7];
  function record(n, ok) {
    const r = S.q[n] || (S.q[n] = { box: 0, due: 0, r: 0, w: 0, last: null, flag: false });
    if (ok) r.r++;
    else r.w++;
    r.last = ok ? "r" : "w";
    r.box = ok ? Math.min(4, r.box + 1) : 0;
    const t = TODAY();
    r.due = Math.min(t + INTERVAL[r.box], Math.max(t, EXAM - 1));
    S.days[t] = (S.days[t] || 0) + 1;
  }
  const dueList = () => QS.filter((q) => seen(q.n) && S.q[q.n].due <= TODAY()).sort((a, b) => S.q[a.n].box - S.q[b.n].box).map((q) => q.n);
  // New questions: the high-probability ones come first, in rank order, then the rest.
  const newList = () =>
    QS.filter((q) => !seen(q.n))
      .map((q) => q.n)
      .sort((a, b) => (HPRANK.has(a) ? HPRANK.get(a) : 999 + a) - (HPRANK.has(b) ? HPRANK.get(b) : 999 + b));
  function hpStats() {
    let m = 0, sn = 0, r = 0, w = 0;
    for (const n of HP.all) {
      const x = S.q[n];
      if (x) { r += x.r; w += x.w; if (x.r + x.w > 0) sn++; }
      if (mastered(n)) m++;
    }
    return { total: HP.all.length, mastered: m, seen: sn, acc: pct(r, r + w) };
  }
  // Unseen first (in rank order), then the ones missed last time, then the rest.
  function hpOrder(list = HP.all) {
    const fresh = list.filter((n) => !seen(n));
    const missed = list.filter((n) => seen(n) && S.q[n].last === "w");
    const rest = list.filter((n) => seen(n) && S.q[n].last !== "w");
    return [...fresh, ...shuffle(missed), ...shuffle(rest)];
  }
  const weakList = () => QS.filter((q) => seen(q.n) && (S.q[q.n].last === "w" || pct(S.q[q.n].r, S.q[q.n].r + S.q[q.n].w) < 60)).map((q) => q.n);
  const flagList = () => QS.filter((q) => S.q[q.n] && S.q[q.n].flag).map((q) => q.n);
  const daysLeft = () => EXAM - TODAY();
  function secStats(id) {
    const ids = QS.filter((q) => q.s === id).map((q) => q.n);
    let r = 0, w = 0, sn = 0, m = 0;
    for (const n of ids) {
      const x = S.q[n];
      if (x) {
        r += x.r;
        w += x.w;
        if (x.r + x.w > 0) sn++;
      }
      if (mastered(n)) m++;
    }
    return { ids, total: ids.length, seen: sn, mastered: m, acc: pct(r, r + w), tried: r + w };
  }
  function overall() {
    let r = 0, w = 0, sn = 0, m = 0;
    for (const q of QS) {
      const x = S.q[q.n];
      if (x) {
        r += x.r;
        w += x.w;
        if (x.r + x.w) sn++;
      }
      if (mastered(q.n)) m++;
    }
    return { r, w, seen: sn, mastered: m, acc: pct(r, r + w) };
  }
  function streak() {
    let n = 0;
    for (let d = TODAY(); S.days[d]; d--) n++;
    if (n === 0) for (let d = TODAY() - 1; S.days[d]; d--) n++;
    return n;
  }

  /* ---------- toast ---------- */
  function toast(t) {
    const el = h("div", { class: "toast", role: "status" }, t);
    document.body.append(el);
    setTimeout(() => el.remove(), 2200);
  }

  /* ---------- router ---------- */
  let cleanup = null;
  let focusMode = false;
  function setFocus(on) {
    focusMode = on;
    document.body.classList.toggle("focus", on);
  }
  function go(view, ...a) {
    if (cleanup) cleanup();
    cleanup = null;
    app.replaceChildren();
    window.scrollTo(0, 0);
    view(...a);
    app.focus({ preventScroll: true });
  }
  function route() {
    const r = (location.hash.replace(/^#\/?/, "") || "home").split("/")[0];
    setFocus(false);
    document.body.classList.remove("login");
    document.querySelectorAll(".nav a").forEach((a) => (a.dataset.r === r ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    if (r === "top") return go(viewTop);
    if (r === "mock") return go(viewMock);
    if (r === "browse") return go(viewBrowse);
    if (r === "stats") return go(viewStats);
    return go(viewHome);
  }
  window.addEventListener("hashchange", route);

  /* ---------- HOME ---------- */
  function ring(p) {
    return h("div", { class: "ring", style: `--p:${p}`, role: "img", "aria-label": `${p} percent` }, h("span", {}, `${p}%`));
  }
  function plan() {
    // Spread the sections over the days left, keeping the last day for mock exam and weak topics.
    const left = daysLeft();
    if (left < 1) return null;
    const studyDays = Math.max(1, left - 1);
    const days = Array.from({ length: studyDays }, () => ({ secs: [], count: 0 }));
    const total = QS.length;
    let di = 0;
    for (const s of C.sections) {
      const cnt = s.to - s.from + 1;
      if (di < studyDays - 1 && days[di].count + cnt / 2 > total / studyDays) di++;
      days[di].secs.push(s);
      days[di].count += cnt;
    }
    return days;
  }
  function viewHome() {
    const o = overall();
    const left = daysLeft();
    const due = dueList();
    const fresh = newList();
    const perDay = Math.min(40, left > 1 ? Math.ceil(fresh.length / (left - 1)) : fresh.length);
    const todayIds = [...due.slice(0, 40), ...fresh.slice(0, Math.max(perDay, left <= 0 ? 0 : 5))];
    const examDate = new Date(C.exam + "T09:00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

    // Live countdown to the start of exam day (00:00 on the exam date, local time). The exam start time is not in the question bank.
    const [ey, em, ed] = C.exam.split("-").map(Number);
    const examStart = new Date(ey, em - 1, ed).getTime();
    const cd = h("div", { class: "cd", role: "timer", "aria-label": "Time left until the exam day" });
    const tickCd = () => {
      const ms = examStart - Date.now();
      if (ms <= 0) { cd.replaceChildren(h("span", { class: "muted small" }, "Exam day. Good luck!")); return; }
      const t = Math.floor(ms / 1000);
      const parts = [[Math.floor(t / 86400), "days"], [Math.floor(t / 3600) % 24, "hours"], [Math.floor(t / 60) % 60, "min"], [t % 60, "sec"]];
      cd.replaceChildren(...parts.map(([v, l]) => h("div", { class: "cdu" }, h("b", {}, String(v).padStart(2, "0")), h("span", {}, l))));
    };
    tickCd();
    const cdIv = setInterval(tickCd, 1000);
    cleanup = () => clearInterval(cdIv);
    const hero = h(
      "section",
      { class: "hero" },
      h("div", {},
        h("p", { class: "eyebrow" }, `${C.code} · ${C.title}`),
        left > 0
          ? h("div", { class: "count" }, h("b", {}, String(left)), h("span", {}, left === 1 ? "day to go" : "days to go"))
          : left === 0
            ? h("div", { class: "count" }, h("b", { style: "font-size:44px" }, "Exam day"))
            : h("div", { class: "count" }, h("b", { style: "font-size:36px" }, "Exam date has passed")),
        cd,
        h("p", { class: "muted small" }, `Until ${examDate}`),
      ),
      h("div", { class: "card" },
        h("div", { class: "ringwrap" },
          ring(pct(o.mastered, QS.length)),
          h("div", { class: "stack", style: "gap:4px" },
            h("h2", { class: "h2" }, "Your readiness"),
            h("p", { class: "muted small" }, `${o.mastered} of ${QS.length} questions mastered · ${o.seen} seen`),
            h("p", { class: "small" }, o.r + o.w ? `Accuracy ${o.acc}% · ${streak()} day streak` : "Answer a few questions to start."),
          ),
        ),
      ),
      h("div", { class: "card stack" },
        h("div", { class: "row between" },
          h("div", {},
            h("h2", { class: "h2" }, "Today's session"),
            h("p", { class: "muted small" }, `${due.length} to review · ${Math.min(perDay, fresh.length)} new`),
          ),
          h("span", { class: "chip coral" }, `${todayIds.length} questions`),
        ),
        h("button", { class: "btn primary block", disabled: todayIds.length === 0, on: { click: () => practice("Today's session", todayIds) } }, todayIds.length ? "Start today's session" : "All done for today"),
        h("div", { class: "row" },
          h("button", { class: "btn", disabled: weakList().length === 0, on: { click: () => practice("Weak questions", shuffle(weakList())) } }, `Weak (${weakList().length})`),
          h("button", { class: "btn", disabled: flagList().length === 0, on: { click: () => practice("Flagged", flagList()) } }, `Flagged (${flagList().length})`),
          h("button", { class: "btn", on: { click: () => practice("Random 20", shuffle(QS.map((q) => q.n)).slice(0, 20)) } }, "Random 20"),
        ),
      ),
    );

    const grid = h("div", { class: "grid2" },
      C.sections.map((s) => {
        const st = secStats(s.id);
        return h("button", { class: "sec", on: { click: () => practice(s.title, sectionOrder(s.id)) }, "aria-label": `${s.title}, ${st.mastered} of ${st.total} mastered` },
          h("h3", {}, `${s.id}. ${s.title}`),
          h("div", { class: "bar green" }, h("i", { style: `width:${pct(st.mastered, st.total)}%` })),
          h("div", { class: "meta" }, h("span", {}, `${st.mastered}/${st.total} mastered`), h("span", {}, st.tried ? `${st.acc}% right` : "not started")),
        );
      }),
    );

    const days = plan();
    const planBox = days
      ? h("section", { class: "stack" },
          h("h2", { class: "h2" }, "Your plan to the exam"),
          h("div", { class: "plan" },
            days.map((d, i) => {
              const date = new Date();
              date.setDate(date.getDate() + i);
              if (!d.secs.length) return null;
              const done = d.secs.every((s) => secStats(s.id).seen === secStats(s.id).total);
              return h("div", { class: `day ${i === 0 ? "today" : ""} ${done ? "done" : ""}` },
                h("div", { class: "dot" }, done ? "✓" : String(i + 1)),
                h("div", {}, h("b", {}, i === 0 ? "Today" : date.toLocaleDateString(undefined, { weekday: "long" })), h("div", { class: "muted small" }, d.secs.map((s) => s.title).join(" · "))),
                h("span", { class: "chip" }, `${d.count} Q`),
              );
            }),
            h("div", { class: "day" },
              h("div", { class: "dot" }, "★"),
              h("div", {}, h("b", {}, "Day before the exam"), h("div", { class: "muted small" }, "One full mock exam, then your weak questions. Sleep early.")),
              h("span", { class: "chip coral" }, "Mock"),
            ),
          ),
        )
      : null;

    app.append(h("div", { class: "stack-lg" }, hero, hpCard(true), h("section", { class: "stack" }, h("h2", { class: "h2" }, "Topics"), grid), planBox));
  }

  /* ---------- HIGH PROBABILITY ---------- */
  function hpCard(link) {
    if (!HP.all.length) return null;
    const st = hpStats();
    const weak = HP.all.filter((n) => seen(n) && (S.q[n].last === "w" || pct(S.q[n].r, S.q[n].r + S.q[n].w) < 60));
    return h("section", { class: "card stack hpcard" },
      h("div", { class: "row between" },
        h("div", {},
          h("h2", { class: "h2" }, "★ High probability"),
          h("p", { class: "muted small" }, `${st.total} questions I rank as most likely to matter · ${st.mastered} mastered · ${st.seen} seen`),
        ),
        h("span", { class: "chip coral" }, "Top picks"),
      ),
      h("div", { class: "bar green" }, h("i", { style: `width:${pct(st.mastered, st.total)}%` })),
      h("div", { class: "row" },
        h("button", { class: "btn primary", on: { click: () => practice("Top 20 most likely", shuffle(HP.top)) } }, "Top 20"),
        h("button", { class: "btn primary", on: { click: () => practice("High probability", hpOrder()) } }, `All ${st.total}`),
        h("button", { class: "btn", disabled: weak.length === 0, on: { click: () => practice("High probability: weak", shuffle(weak)) } }, `Weak (${weak.length})`),
      ),
      link && h("a", { href: "#/top", class: "small", style: "color:var(--primary);font-weight:650" }, "See the list, why each one, and a mock exam →"),
    );
  }
  function viewTop() {
    const st = hpStats();
    const row = (n) => {
      const q = BY.get(n);
      const d = qDetails(q, false);
      d.append(h("div", { class: "note" }, h("small", {}, "Why it is likely"), HP.why[n] || ""));
      return d;
    };
    const byTopic = C.sections.map((s) => ({ s, ids: HP.more.filter((n) => BY.get(n).s === s.id) })).filter((x) => x.ids.length);
    app.append(
      h("div", { class: "stack-lg" },
        h("div", { class: "stack" },
          h("p", { class: "eyebrow" }, "Study the likely ones first"),
          h("h1", { class: "title" }, "★ High probability"),
          h("p", { class: "muted" }, `${HP.all.length} questions chosen out of 200, because they test the ideas that matter most: the core definitions, the classic comparisons, the calculations you can be asked directly, and the tools every Big Data course covers.`),
          h("div", { class: "warn" }, "This is my ranking, not inside information. Nobody outside the exam board knows the real paper. Use it to practise the best-value questions first, then keep going through the rest if you have time."),
        ),
        hpCard(false),
        h("div", { class: "card stack" },
          h("h2", { class: "h2" }, "Mock exam on these"),
          h("p", { class: "muted small" }, "Timed, no hints, answers only at the end."),
          h("div", { class: "row" },
            h("button", { class: "btn coral", on: { click: () => startMock(HP.top.length, 25, HP.top) } }, `Top ${HP.top.length} · 25 min`),
            h("button", { class: "btn coral", on: { click: () => startMock(HP.all.length, 60, HP.all) } }, `All ${HP.all.length} · 60 min`),
          ),
        ),
        h("section", { class: "stack" }, h("h2", { class: "h2" }, `Top ${HP.top.length}, strongest first`), HP.top.map(row)),
        h("section", { class: "stack" }, h("h2", { class: "h2" }, `The other ${HP.more.length}, by topic`),
          byTopic.map((x) => h("div", { class: "stack" }, h("h3", { class: "muted small", style: "margin-top:6px" }, `${x.s.id}. ${x.s.title}`), x.ids.map(row)))),
        h("p", { class: "muted small" }, `Your accuracy on these so far: ${st.seen ? st.acc + "%" : "not started"}.`),
      ),
    );
  }
  function sectionOrder(id) {
    const ids = QS.filter((q) => q.s === id).map((q) => q.n);
    const fresh = ids.filter((n) => !seen(n));
    const missed = ids.filter((n) => seen(n) && S.q[n].last === "w");
    const rest = ids.filter((n) => seen(n) && S.q[n].last !== "w");
    return [...fresh, ...shuffle(missed), ...shuffle(rest)];
  }

  /* ---------- PRACTICE (instant feedback) ---------- */
  function order(q) {
    return q.fixed ? [0, 1, 2, 3] : shuffle([0, 1, 2, 3]);
  }
  function practice(title, ids) {
    if (!ids.length) return toast("No questions here yet.");
    setFocus(true);
    go(viewPractice, { title, queue: ids.slice(), i: 0, right: 0, wrong: [], again: new Set(), start: Date.now(), total: ids.length });
  }
  function viewPractice(P) {
    const n = P.queue[P.i];
    if (n == null) return finishPractice(P);
    const q = BY.get(n);
    const ord = order(q);
    let answered = false;
    const keyHandler = (e) => {
      if (e.target.matches("input, textarea, select") || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      const idx = "1234".includes(k) && k ? Number(k) - 1 : "abcd".indexOf(k);
      if (idx >= 0 && idx < 4 && !answered) pick(idx);
      else if ((k === "enter" || k === " " || k === "arrowright") && answered) {
        e.preventDefault();
        next();
      } else if (k === "f") flagBtn.click();
    };
    document.addEventListener("keydown", keyHandler);
    cleanup = () => document.removeEventListener("keydown", keyHandler);

    const bar = h("div", { class: "bar" }, h("i", { style: `width:${pct(P.i, P.queue.length)}%` }));
    const flagBtn = h("button", { class: "iconbtn flagbtn", "aria-pressed": !!(rec(n) && rec(n).flag), "aria-label": "Flag this question for later", title: "Flag (F)", on: { click: () => {
      const r = S.q[n] || (S.q[n] = { box: 0, due: 0, r: 0, w: 0, last: null, flag: false });
      r.flag = !r.flag;
      save();
      flagBtn.setAttribute("aria-pressed", r.flag);
      toast(r.flag ? "Flagged" : "Flag removed");
    } } }, "⚑");
    const fb = h("div", { "aria-live": "polite" });
    const optsEl = h("div", { class: "opts", role: "group", "aria-label": "Answer options" });
    const btns = ord.map((oi, pos) => {
      const b = h("button", { class: "opt", on: { click: () => pick(pos) } }, h("span", { class: "l" }, LET[pos]), h("span", {}, q.o[oi]));
      optsEl.append(b);
      return b;
    });
    const nextBtn = h("button", { class: "btn primary block", style: "display:none", on: { click: () => next() } }, "Next →");

    function pick(pos) {
      if (answered) return;
      answered = true;
      const ok = ord[pos] === q.a;
      const correctPos = ord.indexOf(q.a);
      btns.forEach((b, i) => {
        b.disabled = true;
        if (i === correctPos) b.classList.add("good");
        else if (i === pos) b.classList.add("bad");
      });
      if (!(P.seenOnce || (P.seenOnce = new Set())).has(n)) record(n, ok);
      P.seenOnce.add(n);
      save();
      if (ok) P.right++;
      else {
        P.wrong.push(n);
        if (!P.again.has(n)) {
          P.again.add(n);
          P.queue.push(n); // see it once more at the end
        }
      }
      fb.append(
        h("div", { class: `fb ${ok ? "good" : "bad"}` },
          h("h3", {}, ok ? "Correct ✓" : `Not quite. The key says ${LET[correctPos]}.`),
          !ok && h("p", {}, `${LET[correctPos]}. ${q.o[q.a]}`),
          q.why && h("div", { class: "note" }, h("small", {}, "Study note"), q.why),
          q.dispute && h("div", { class: "warn" }, `A second check disagrees with the answer key here: ${q.dispute} Ask your lecturer if unsure.`),
        ),
      );
      nextBtn.style.display = "";
      nextBtn.textContent = P.i + 1 >= P.queue.length ? "See results" : "Next →";
      nextBtn.focus({ preventScroll: true });
      nextBtn.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    function next() {
      P.i++;
      go(viewPractice, P);
    }

    app.append(
      h("div", { class: "qtop" },
        h("button", { class: "iconbtn", "aria-label": "Leave practice", on: { click: () => { if (P.i === 0 || confirm("Leave this session? Your answers so far are saved.")) { location.hash = "#/"; route(); } } } }, "✕"),
        h("div", { class: "grow" }, h("div", { class: "row between small muted" }, h("span", {}, P.title), h("span", {}, `${Math.min(P.i + 1, P.queue.length)} / ${P.queue.length}`)), bar),
        flagBtn,
      ),
      h("div", { class: "card qcard" },
        h("div", { class: "row" }, h("span", { class: "chip primary" }, `${SEC.get(q.s).title}`), h("span", { class: "chip" }, `Q${q.n}`), HPSET.has(q.n) && h("span", { class: "chip coral" }, "★ likely")),
        q.ctx && h("p", { class: "muted small" }, q.ctx),
        h("p", { class: "qtext" }, q.q),
        optsEl,
        fb,
        nextBtn,
      ),
      h("p", { class: "muted small", style: "margin-top:12px;text-align:center" }, "Keys: 1–4 or A–D to answer, Enter for next, F to flag"),
    );
  }
  function finishPractice(P) {
    setFocus(false);
    const secs = Math.round((Date.now() - P.start) / 1000);
    const total = P.total;
    S.sessions.push({ t: Date.now(), mode: "practice", title: P.title, total, right: total - new Set(P.wrong).size, secs });
    S.sessions = S.sessions.slice(-60);
    save();
    const missed = [...new Set(P.wrong)];
    const first = total - missed.length;
    app.append(
      h("div", { class: "stack-lg" },
        h("div", { class: "card stack", style: "text-align:center" },
          h("p", { class: "eyebrow" }, P.title),
          h("div", { class: "ringwrap", style: "justify-content:center" }, ring(pct(first, total))),
          h("h1", { class: "title" }, first === total ? "Perfect round!" : `${first} of ${total} right first time`),
          h("p", { class: "muted" }, `${fmt(secs)} minutes. ${missed.length ? "The ones you missed will come back sooner." : "Nice and steady."}`),
          h("div", { class: "row", style: "justify-content:center" },
            missed.length > 0 && h("button", { class: "btn coral", on: { click: () => practice("Missed questions", shuffle(missed)) } }, `Retry ${missed.length} missed`),
            h("button", { class: "btn primary", on: { click: () => { location.hash = "#/"; route(); } } }, "Back to home"),
          ),
        ),
        missed.length > 0 && h("section", { class: "stack" }, h("h2", { class: "h2" }, "To review"), missed.map((n) => qDetails(BY.get(n), true))),
      ),
    );
  }

  /* ---------- MOCK EXAM ---------- */
  function viewMock() {
    if (S.mock && S.mock.endAt > Date.now() && !S.mock.done) return mockRun(S.mock);
    if (S.mock && !S.mock.done) { const M = S.mock; M.done = true; return mockResults(M, true); }
    S.mock = null;
    const opt = { n: 50, min: 50 };
    const nBox = h("div", { class: "seg" });
    const minInput = h("input", { class: "input", type: "number", min: 5, max: 300, value: opt.min, "aria-label": "Minutes" });
    const draw = () => {
      nBox.replaceChildren(
        ...[20, 50, 100, 200].map((n) =>
          h("button", { "aria-pressed": opt.n === n, on: { click: () => { opt.n = n; minInput.value = Math.round(n * 1); opt.min = Number(minInput.value); draw(); } } }, `${n} questions`),
        ),
      );
    };
    minInput.addEventListener("input", () => (opt.min = Number(minInput.value) || 1));
    draw();
    app.append(
      h("div", { class: "stack-lg" },
        h("div", { class: "stack" }, h("p", { class: "eyebrow" }, "Practice the real thing"), h("h1", { class: "title" }, "Mock exam"),
          h("p", { class: "muted" }, "Random questions from all topics, one timer, no hints. You see the answers only at the end. The real exam may be set up differently, so use this to build speed and find weak topics.")),
        h("div", { class: "card stack" },
          h("div", { class: "field" }, h("label", {}, "How many questions?"), nBox),
          h("div", { class: "field" }, h("label", {}, "Time limit (minutes)"), minInput),
          h("button", { class: "btn primary block", on: { click: () => startMock(opt.n, Math.max(1, Number(minInput.value) || opt.min)) } }, "Start the mock exam"),
        ),
        S.sessions.filter((s) => s.mode === "mock").length > 0 && h("section", { class: "stack" }, h("h2", { class: "h2" }, "Past mocks"),
          h("div", { class: "card" }, h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, "Date"), h("th", {}, "Score"), h("th", {}, "Time"))),
            h("tbody", {}, S.sessions.filter((s) => s.mode === "mock").slice(-8).reverse().map((s) => h("tr", {}, h("td", {}, new Date(s.t).toLocaleDateString()), h("td", {}, `${s.right}/${s.total} (${pct(s.right, s.total)}%)`), h("td", {}, fmt(s.secs)))))))),
      ),
    );
  }
  function startMock(n, minutes, pool) {
    let ids = [];
    if (pool) {
      ids = shuffle(pool).slice(0, n); // a chosen set, for example the high-probability questions
    } else {
      // Take questions evenly from every topic, then mix them.
      const per = Math.max(1, Math.round(n / C.sections.length));
      for (const s of C.sections) ids.push(...shuffle(QS.filter((q) => q.s === s.id).map((q) => q.n)).slice(0, per));
      ids = shuffle(ids).slice(0, n);
      if (ids.length < n) ids.push(...shuffle(QS.map((q) => q.n).filter((x) => !ids.includes(x))).slice(0, n - ids.length));
    }
    const orders = {};
    ids.forEach((x) => (orders[x] = order(BY.get(x))));
    S.mock = { pool: !!pool, ids, orders, ans: {}, flags: {}, i: 0, start: Date.now(), endAt: Date.now() + minutes * 60000, minutes, done: false };
    save();
    mockRun(S.mock);
  }
  function mockRun(M) {
    setFocus(true);
    app.replaceChildren();
    const timer = h("span", { class: "timer" }, "");
    const body = h("div", {});
    const gridWrap = h("details", { class: "card", style: "margin-top:14px" }, h("summary", { style: "cursor:pointer;font-weight:650" }, "All questions"), h("div", { class: "qgrid", style: "margin-top:12px" }));
    function tick() {
      const left = Math.round((M.endAt - Date.now()) / 1000);
      timer.textContent = fmt(left);
      timer.classList.toggle("low", left < 300);
      if (left <= 0) submit(true);
    }
    const iv = setInterval(tick, 1000);
    cleanup = () => clearInterval(iv);
    function drawGrid() {
      const g = gridWrap.querySelector(".qgrid");
      g.replaceChildren(...M.ids.map((x, i) => h("button", { class: `${M.ans[x] != null ? "done" : ""} ${i === M.i ? "cur" : ""} ${M.flags[x] ? "fl" : ""}`, "aria-label": `Question ${i + 1}${M.ans[x] != null ? ", answered" : ""}`, on: { click: () => { M.i = i; draw(); } } }, String(i + 1))));
    }
    function draw() {
      const x = M.ids[M.i];
      const q = BY.get(x);
      const ord = M.orders[x];
      body.replaceChildren(
        h("div", { class: "card qcard" },
          h("div", { class: "row between" }, h("span", { class: "chip primary" }, SEC.get(q.s).title), h("button", { class: "iconbtn flagbtn", "aria-pressed": !!M.flags[x], "aria-label": "Flag for review", on: { click: () => { M.flags[x] = !M.flags[x]; save(); draw(); } } }, "⚑")),
          q.ctx && h("p", { class: "muted small" }, q.ctx),
        h("p", { class: "qtext" }, q.q),
          h("div", { class: "opts" }, ord.map((oi, pos) => h("button", { class: `opt ${M.ans[x] === oi ? "picked" : ""}`, on: { click: () => { M.ans[x] = oi; save(); draw(); const c = document.getElementById("ansCount"); if (c) c.textContent = `${Object.keys(M.ans).length}/${M.ids.length} answered`; const ob = body.querySelectorAll(".opt")[pos]; if (ob) ob.focus({ preventScroll: true }); } } }, h("span", { class: "l" }, LET[pos]), h("span", {}, q.o[oi])))),
          h("div", { class: "row between" },
            h("button", { class: "btn", disabled: M.i === 0, on: { click: () => { M.i--; draw(); } } }, "← Back"),
            M.i < M.ids.length - 1 ? h("button", { class: "btn primary", on: { click: () => { M.i++; draw(); } } }, "Next →") : h("button", { class: "btn coral", on: { click: () => submit(false) } }, "Finish"),
          ),
        ),
      );
      drawGrid();
      save();
    }
    function submit(auto) {
      const answered = Object.keys(M.ans).length;
      if (!auto && answered < M.ids.length && !confirm(`You answered ${answered} of ${M.ids.length}. Finish anyway?`)) return;
      clearInterval(iv);
      cleanup = null;
      M.done = true;
      mockResults(M, auto);
    }
    app.append(
      h("div", { class: "qtop" },
        h("button", { class: "iconbtn", "aria-label": "Quit the mock exam", on: { click: () => { if (confirm("Quit this mock? You can come back and resume until the time ends.")) { location.hash = "#/"; route(); } } } }, "✕"),
        h("div", { class: "grow" }, h("div", { class: "row between small muted" }, h("span", {}, "Mock exam"), h("span", { id: "ansCount" }, `${Object.keys(M.ans).length}/${M.ids.length} answered`))),
        timer,
      ),
      body,
      gridWrap,
      h("div", { style: "margin-top:14px" }, h("button", { class: "btn ghost block", on: { click: () => submit(false) } }, "Submit now")),
    );
    tick();
    draw();
  }
  function mockResults(M, auto) {
    setFocus(false);
    app.replaceChildren();
    let right = 0;
    const per = {};
    const wrong = [];
    for (const x of M.ids) {
      const q = BY.get(x);
      const ok = M.ans[x] === q.a;
      record(x, ok);
      if (ok) right++;
      else wrong.push(x);
      const p = per[q.s] || (per[q.s] = { r: 0, t: 0 });
      p.t++;
      if (ok) p.r++;
    }
    const secs = Math.min(Math.round((Date.now() - M.start) / 1000), M.minutes * 60);
    S.sessions.push({ t: Date.now(), mode: "mock", total: M.ids.length, right, secs });
    S.sessions = S.sessions.slice(-60);
    S.mock = null;
    save();
    const score = pct(right, M.ids.length);
    app.append(
      h("div", { class: "stack-lg" },
        h("div", { class: "card stack", style: "text-align:center" },
          h("p", { class: "eyebrow" }, auto ? "Time is up" : "Mock exam finished"),
          h("div", { class: "ringwrap", style: "justify-content:center" }, ring(score)),
          h("h1", { class: "title" }, `${right} of ${M.ids.length} correct`),
          h("p", { class: "muted" }, `Time used: ${fmt(secs)}. ${Object.keys(M.ans).length < M.ids.length ? `${M.ids.length - Object.keys(M.ans).length} unanswered.` : ""}`),
          h("div", { class: "row", style: "justify-content:center" },
            wrong.length > 0 && h("button", { class: "btn coral", on: { click: () => practice("Mock mistakes", shuffle(wrong)) } }, `Practise ${wrong.length} mistakes`),
            h("button", { class: "btn primary", on: { click: () => { location.hash = "#/mock"; route(); } } }, "New mock"),
          ),
        ),
        h("section", { class: "stack" }, h("h2", { class: "h2" }, "By topic"),
          h("div", { class: "card stack" }, C.sections.filter((s) => per[s.id]).map((s) => h("div", { class: "stack", style: "gap:6px" }, h("div", { class: "row between small" }, h("span", {}, s.title), h("b", {}, `${per[s.id].r}/${per[s.id].t}`)), h("div", { class: `bar ${pct(per[s.id].r, per[s.id].t) < 60 ? "rose" : "green"}` }, h("i", { style: `width:${pct(per[s.id].r, per[s.id].t)}%` })))))),
        wrong.length > 0 && h("section", { class: "stack" }, h("h2", { class: "h2" }, "Review your mistakes"), wrong.map((x) => qDetails(BY.get(x), true, M.ans[x]))),
      ),
    );
  }

  /* ---------- READ / BROWSE ---------- */
  function qDetails(q, open, picked) {
    const d = h("details", { class: "q" },
      h("summary", {}, h("span", { class: "chip" }, `Q${q.n}`), HPSET.has(q.n) && h("span", { class: "chip coral" }, "★"), h("span", {}, q.ctx ? q.ctx + " " + q.q : q.q)),
      h("ul", { class: "ans" }, q.o.map((t, i) => h("li", { class: i === q.a ? "good" : "" }, `${LET[i]}. ${t}`, i === q.a ? " ✓" : "", picked === i && i !== q.a ? "  ← your answer" : ""))),
      q.why && h("div", { class: "note" }, h("small", {}, "Study note"), q.why),
      q.dispute && h("div", { class: "warn" }, `A second check disagrees with the answer key here: ${q.dispute}`),
    );
    if (open) d.open = true;
    return d;
  }
  function viewBrowse() {
    let sec = 0;
    let text = "";
    const list = h("div", { class: "stack" });
    const count = h("p", { class: "muted small" });
    const input = h("input", { class: "input", type: "search", placeholder: "Search a word, e.g. Spark, CAP, replica", "aria-label": "Search questions" });
    const select = h("select", { class: "input", "aria-label": "Topic" }, h("option", { value: 0 }, "All topics"), HP.all.length ? h("option", { value: -1 }, "★ High probability only") : null, C.sections.map((s) => h("option", { value: s.id }, `${s.id}. ${s.title}`)));
    function draw() {
      const t = text.trim().toLowerCase();
      const rows = QS.filter((q) => (!sec || (sec === -1 ? HPSET.has(q.n) : q.s === sec)) && (!t || (q.q + " " + q.o.join(" ")).toLowerCase().includes(t) || `q${q.n}` === t || String(q.n) === t));
      count.textContent = `${rows.length} question${rows.length === 1 ? "" : "s"}`;
      list.replaceChildren(...rows.slice(0, 60).map((q) => qDetails(q, false)), rows.length > 60 ? h("p", { class: "muted small" }, "Showing the first 60. Search or pick a topic to narrow down.") : null);
    }
    input.addEventListener("input", () => { text = input.value; draw(); });
    select.addEventListener("change", () => { sec = Number(select.value); draw(); });
    app.append(
      h("div", { class: "stack-lg" },
        h("div", { class: "stack" }, h("p", { class: "eyebrow" }, "Read mode"), h("h1", { class: "title" }, "All questions with answers"), h("p", { class: "muted" }, "Tap a question to see the correct answer and the study note. Good for a last read before the exam.")),
        h("div", { class: "stack" }, input, select, count),
        list,
      ),
    );
    draw();
  }

  /* ---------- PROGRESS ---------- */
  function viewStats() {
    const o = overall();
    const last14 = Array.from({ length: 14 }, (_, i) => TODAY() - 13 + i);
    const max = Math.max(1, ...last14.map((d) => S.days[d] || 0));
    const hard = QS.filter((q) => S.q[q.n] && S.q[q.n].w >= 1).sort((a, b) => S.q[b.n].w - S.q[a.n].w).slice(0, 8);
    const file = h("input", { type: "file", accept: "application/json", class: "sr", id: "imp", on: { change: async (e) => {
      try {
        const data = JSON.parse(await e.target.files[0].text());
        if (!data || typeof data.q !== "object") throw new Error();
        const q = {};
        for (const [k, v] of Object.entries(data.q)) if (BY.has(Number(k)) && v && typeof v === "object") q[k] = { box: Math.min(4, Math.max(0, +v.box || 0)), due: +v.due || 0, r: Math.max(0, +v.r || 0), w: Math.max(0, +v.w || 0), last: v.last === "r" || v.last === "w" ? v.last : null, flag: !!v.flag };
        S.q = q;
        S.days = data.days && typeof data.days === "object" && !Array.isArray(data.days) ? Object.fromEntries(Object.entries(data.days).map(([k, v]) => [k, +v || 0])) : {};
        S.sessions = Array.isArray(data.sessions) ? data.sessions.filter((x) => x && typeof x === "object").slice(-60) : [];
        S.mock = null;
        if (data.theme === "dark" || data.theme === "light") S.theme = data.theme;
        applyTheme();
        save();
        toast("Progress imported");
        route();
      } catch {
        toast("That file is not a progress backup");
      }
    } } });
    app.append(
      h("div", { class: "stack-lg" },
        h("div", { class: "stack" }, h("p", { class: "eyebrow" }, "Progress"), h("h1", { class: "title" }, "How you are doing")),
        h("div", { class: "tiles" },
          h("div", { class: "tile" }, h("b", {}, `${o.mastered}`), h("span", {}, "mastered")),
          h("div", { class: "tile" }, h("b", {}, o.r + o.w ? `${o.acc}%` : "–"), h("span", {}, "accuracy")),
          h("div", { class: "tile" }, h("b", {}, `${streak()}`), h("span", {}, "day streak")),
        ),
        h("section", { class: "stack card" }, h("h2", { class: "h2" }, "Questions per day"), h("div", { class: "spark", role: "img", "aria-label": "Questions answered in the last 14 days" }, last14.map((d) => h("i", { style: `height:${Math.max(4, pct(S.days[d] || 0, max))}%`, title: `${S.days[d] || 0}` })))),
        h("section", { class: "stack" }, h("h2", { class: "h2" }, "Topics, weakest first"),
          h("div", { class: "card stack" }, C.sections.map((s) => ({ s, st: secStats(s.id) })).sort((a, b) => (a.st.tried ? a.st.acc : 101) - (b.st.tried ? b.st.acc : 101)).map(({ s, st }) =>
            h("div", { class: "stack", style: "gap:6px" },
              h("div", { class: "row between small" }, h("span", {}, `${s.id}. ${s.title}`), h("b", {}, st.tried ? `${st.acc}%` : "–")),
              h("div", { class: `bar ${st.tried && st.acc < 60 ? "rose" : "green"}` }, h("i", { style: `width:${st.tried ? st.acc : 0}%` })),
              h("div", { class: "row between small muted" }, h("span", {}, `${st.seen}/${st.total} seen · ${st.mastered} mastered`), h("button", { class: "chip primary", style: "border:0", on: { click: () => practice(s.title, sectionOrder(s.id)) } }, "Practise")))))),
        hard.length > 0 && h("section", { class: "stack" }, h("h2", { class: "h2" }, "Questions you miss most"), hard.map((q) => qDetails(q, false))),
        h("section", { class: "card stack" },
          h("h2", { class: "h2" }, "Your data"),
          h("p", { class: "muted small" }, `Signed in as ${ME.name}. ${S.visits.length} session${S.visits.length === 1 ? "" : "s"} so far. Progress is saved in this browser only. Export a backup to move it to another device.`),
          h("div", { class: "row" },
            h("button", { class: "btn", on: { click: () => {
              const a = h("a", { href: URL.createObjectURL(new Blob([JSON.stringify(S)], { type: "application/json" })), download: "st7082cem-progress.json" });
              document.body.append(a);
              a.click();
              a.remove();
            } } }, "Export backup"),
            h("label", { class: "btn", htmlFor: "imp", tabIndex: 0, on: { keydown: (e) => e.key === "Enter" && e.target.click() } }, "Import backup"),
            file,
            h("button", { class: "btn ghost", on: { click: () => { if (confirm("Delete all your progress on this device?")) { S = Object.assign(DEF(), { theme: S.theme, visits: S.visits }); save(); route(); } } } }, "Reset"),
          ),
        ),
      ),
    );
  }

  /* ---------- start ---------- */
  S.theme = localStorage.getItem("st7082cem-theme") === "light" ? "light" : "dark";
  if (!(PF.active && PF.users.some((u) => u.id === PF.active))) createUser("Learner");
  signIn(PF.active);
  applyTheme();
  route();
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => undefined);
})();
