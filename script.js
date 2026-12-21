(function () {
  const now = new Date();
  // FTC seasons use their starting year; roll over on September 1 (UTC).
  const season = now.getUTCFullYear() - (now.getUTCMonth() < 8 ? 1 : 0);
  const FTC_CONFIG = {
    team: "21592",
    season: String(season)
  };

  // Replace with your Cloudflare Web Analytics token.
  const CLOUDFLARE_ANALYTICS_TOKEN = "8b8eef7d668245e7b746314e741c8691";

  const BASE_URL = "https://api.ftcscout.org/rest/v1";

  let scoreTrendChart = null;
  let eventAvgChart = null;
  let ourCachedStats = null;
  let compareRadarChart = null;
  let h2hCharts = [];

  const TEAM_COLORS = ["#0f172a", "#4f46e5", "#dc2626", "#059669"];
  // radar on white: same colours as the table badges, soft fills so the stars stay readable on top of each other
  const RADAR_LINE = TEAM_COLORS;
  const RADAR_FILL = ["rgba(15,23,42,0.12)", "rgba(79,70,229,0.12)", "rgba(220,38,38,0.10)", "rgba(5,150,105,0.12)"];
  const TEAM_BG     = [
    "rgba(15,23,42,0.35)",
    "rgba(79,70,229,0.3)",
    "rgba(220,38,38,0.3)",
    "rgba(5,150,105,0.3)"
  ];

  let compareTeams = []; // [{number, name, stats, auto}], max 3; auto = we picked it, not the visitor

  async function scoutFetch(path) {
    const url = `${BASE_URL}/${path}`;
    let response = await fetch(url).catch(() => null);
    if (!response || response.status === 429 || response.status >= 500) {
      // FTC Scout turns a visitor away for 10 seconds after about 30 quick requests; wait it out and ask once more
      await new Promise((resolve) => setTimeout(resolve, 11000));
      response = await fetch(url);
    }
    if (!response.ok) {
      throw new Error(`FTC Scout API returned ${response.status} for ${path}`);
    }
    return response.json();
  }

  // Every event in Illinois in one request, so the page doesn't have to ask about each one.
  let regionEvents;
  function loadRegionEvents() {
    regionEvents ||= scoutFetch(`events/search/${FTC_CONFIG.season}?region=USIL&limit=500`)
      .then((events) => (Array.isArray(events) ? events : []))
      .catch(() => []);
    return regionEvents;
  }

  // Matches at an event, fetched once per visit however many teams were there.
  const eventMatches = new Map();
  function loadMatches(code) {
    if (!eventMatches.has(code)) {
      const loading = scoutFetch(`events/${FTC_CONFIG.season}/${encodeURIComponent(code)}/matches`);
      loading.catch(() => eventMatches.delete(code));
      eventMatches.set(code, loading);
    }
    return eventMatches.get(code);
  }

  // League ranking, worked out the way FIRST does it (Competition Manual, section 14): each team's
  // best 10 matches from every meet in the league, where a match they haven't played counts as 0.
  // Sorted by ranking points, then match points without penalties, hive tips and auto points.
  // It gives the same order as the official page, which other websites can't read from:
  // https://ftc-events.firstinspires.org/2026/region/USIL/league/CI
  const LEAGUE_MATCHES = 10;

  function rankLeague(matches) {
    const teams = new Map();
    for (const m of matches) {
      if (!m.hasBeenPlayed || m.tournamentLevel !== "Quals" || !m.scores) continue;
      for (const t of m.teams || []) {
        if (!teams.has(t.teamNumber)) teams.set(t.teamNumber, []);
        if (t.surrogate) continue;                      // a fill-in match doesn't count for that team
        const [us, them] = t.alliance === "Red" ? [m.scores.red, m.scores.blue] : [m.scores.blue, m.scores.red];
        const bonus = Object.keys(us).filter((key) => /rp$/i.test(key) && us[key] === true).length;
        const result = us.totalPoints > them.totalPoints ? 3 : us.totalPoints === them.totalPoints ? 1 : 0;
        const points = t.dq || t.noShow ? 0 : result + bonus;
        teams.get(t.teamNumber).push([points, us.totalPointsNp, us.tips || 0, us.autoPoints]);
      }
    }
    const compare = (a, b) => {
      const i = a.findIndex((value, k) => value !== b[k]);
      return i < 0 ? 0 : b[i] - a[i];
    };
    return [...teams]
      .map(([number, played]) => {
        const best = played.sort(compare).slice(0, LEAGUE_MATCHES);
        return { number, totals: [0, 1, 2, 3].map((i) => best.reduce((sum, match) => sum + match[i], 0)) };
      })
      .sort((a, b) => compare(a.totals, b.totals))
      .map((team) => team.number);
  }

  // Team numbers in our league, first place first. Empty before the first meet.
  async function loadLeagueRanking(ourEvents) {
    const ours = ourEvents.filter((e) => e.leagueCode).pop();
    if (!ours) return [];
    const today = new Date().toISOString().slice(0, 10);
    const meets = (await loadRegionEvents())
      .filter((e) => e.type === "LeagueMeet" && e.leagueCode === ours.leagueCode && e.start <= today);
    return rankLeague((await Promise.all(meets.map((e) => loadMatches(e.code)))).flat());
  }

  async function loadTeamEvents(teamNumber) {
    const participations = await scoutFetch(`teams/${teamNumber}/events/${FTC_CONFIG.season}`);
    if (!Array.isArray(participations)) {
      throw new Error("FTC Scout returned an invalid team event list.");
    }
    const known = await loadRegionEvents();
    const events = await Promise.all(participations.map(async (participation) => {
      const event = known.find((e) => e.code === participation.eventCode) || await scoutFetch(
        `events/${FTC_CONFIG.season}/${encodeURIComponent(participation.eventCode)}`
      );
      if (!event.code || typeof event.name !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(event.start) ||
          !/^\d{4}-\d{2}-\d{2}$/.test(event.end)) {
        throw new Error("FTC Scout returned invalid event details.");
      }
      return { ...event, rank: participation.stats?.rank ?? null, scout: participation.stats || null };
    }));
    return events.sort((a, b) => a.start.localeCompare(b.start));
  }

  function renderSchedule(events) {
    const root = document.getElementById("upcoming-events");
    if (!root) return;
    root.replaceChildren();
    const today = new Date().toISOString().slice(0, 10);
    const upcoming = events.filter((event) => event.end >= today);
    setText("schedule-status", upcoming.length ? "" : "No upcoming events listed on FTC Scout yet.");
    const dateFormat = new Intl.DateTimeFormat("en-US", {
      month: "short", day: "numeric", year: "numeric", timeZone: "UTC"
    });

    for (const event of upcoming) {
      const card = document.createElement("article");
      card.className = "feature-card";
      const heading = document.createElement("h3");
      const link = document.createElement("a");
      link.href = `https://ftcscout.org/events/${FTC_CONFIG.season}/${encodeURIComponent(event.code)}`;
      link.textContent = event.name;
      heading.appendChild(link);
      const dates = document.createElement("p");
      const start = dateFormat.format(new Date(`${event.start}T00:00:00Z`));
      dates.textContent = event.start === event.end
        ? start
        : `${start} - ${dateFormat.format(new Date(`${event.end}T00:00:00Z`))}`;
      card.append(heading, dates);       // no venue / street address on the public site
      root.appendChild(card);
    }
  }

  function getScriptUrl() {
    const scripts = document.getElementsByTagName("script");
    const thisScript =
      document.currentScript ||
      Array.from(scripts).find((s) => (s.src || "").includes("script.js"));
    return thisScript ? new URL(thisScript.src) : null;
  }

  function resolveFromRoot(relPath) {
    const scriptUrl = getScriptUrl();
    if (!scriptUrl) return relPath;
    return new URL(relPath, new URL(".", scriptUrl)).href;
  }

  function injectCloudflareAnalytics() {
    if (!CLOUDFLARE_ANALYTICS_TOKEN || CLOUDFLARE_ANALYTICS_TOKEN === "PASTE_CLOUDFLARE_TOKEN_HERE") {
      return;
    }

    if (document.querySelector('script[data-cf-beacon]')) return;

    const beacon = document.createElement("script");
    beacon.defer = true;
    beacon.src = "https://static.cloudflareinsights.com/beacon.min.js";
    beacon.setAttribute(
      "data-cf-beacon",
      JSON.stringify({ token: CLOUDFLARE_ANALYTICS_TOKEN })
    );
    document.head.appendChild(beacon);
  }

  function createStats() {
    return {
      wins: 0,
      losses: 0,
      ties: 0,
      rank: null
    };
  }

  function isStateEvent(eventName) {
    const name = (eventName || "").toLowerCase();
    return name.includes("illinois championship");
  }

  function isLeagueEvent(event) {
    return event.type === "LeagueMeet" || event.type === "LeagueTournament";
  }

  function formatMatchLabel(description) {
    return (description || "").replace("Qualification ", "Q");
  }

  function shortEventName(eventName) {
    const name = (eventName || "").toLowerCase();

    if (name.includes("solomon division")) return "State";
    if (name.includes("illinois championship")) return "State";
    return eventName;
  }

  function average(values) {
    if (!values.length) return 0;
    return values.reduce((sum, v) => sum + v, 0) / values.length;
  }

  function round(value, digits = 0) {
    const factor = Math.pow(10, digits);
    return Math.round(value * factor) / factor;
  }

  function formatPercent(value) {
    return `${round(value, 1)}%`;
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function destroyCharts() {
    [scoreTrendChart, eventAvgChart].forEach((chart) => {
      if (chart) chart.destroy();
    });
    scoreTrendChart = null;
    eventAvgChart = null;
  }

  async function injectNavbar() {
    const placeholder = document.getElementById("navbar-placeholder");
    if (!placeholder) return;

    const scriptUrl = getScriptUrl();
    try {
      const res = await fetch(new URL("navbar.html", scriptUrl).href, {
        cache: "no-cache"
      });
      const html = await res.text();
      placeholder.innerHTML = html;

      // Resolve relative paths so the navbar works from any page/subdirectory
      placeholder.querySelectorAll("img[src]").forEach((img) => {
        const src = img.getAttribute("src");
        if (src && src.startsWith("./"))
          img.src = resolveFromRoot(src.slice(2));
      });
      placeholder.querySelectorAll("a[href]").forEach((a) => {
        const href = a.getAttribute("href");
        if (href && href.startsWith("./"))
          a.href = resolveFromRoot(href.slice(2));
      });

      window.toggleMenu = () => {
        const menu = placeholder.querySelector(".nav-menu");
        const toggle = placeholder.querySelector(".menu-toggle");
        menu?.classList.toggle("open");
        toggle?.classList.toggle("open");
      };

      // Mobile: tap on dropdown trigger toggles submenu
      placeholder.querySelectorAll(".dropdown > a").forEach((trigger) => {
        trigger.addEventListener("click", (e) => {
          if (window.innerWidth <= 768) {
            e.preventDefault();
            trigger.closest(".dropdown")?.classList.toggle("open");
          }
        });
      });

      // Highlight the active nav link based on current page
      const currentPath = window.location.pathname;
      placeholder.querySelectorAll(".nav-menu a[href]").forEach((a) => {
        const linkPath = new URL(a.href).pathname;
        if (linkPath === currentPath) a.classList.add("active");
      });
    } catch (err) {
      console.error("Navbar error:", err);
    }
  }

  async function loadCarousel() {
    const container = document.getElementById("updates");
    if (!container) return;

    try {
      const res = await fetch(resolveFromRoot("updates.json"), {
        cache: "no-cache"
      });
      const items = await res.json();

      container.innerHTML = items
        .map(
          (item) => `
        <a href="${resolveFromRoot(item.link)}" class="latest-card">
          <img src="${resolveFromRoot(item.image)}" alt="${item.title}" />
          <div class="card-caption">${item.date} – ${item.title}</div>
        </a>`
        )
        .join("");

      startStackCarousel(container);
    } catch (err) {
      console.error("Carousel error:", err);
    }
  }

  function startStackCarousel(container) {
    let paused = false;

    // Pause only while a real mouse hovers; taps on phones never send a matching "leave".
    container.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse") paused = true;
    });

    container.addEventListener("pointerleave", () => {
      paused = false;
    });

    setInterval(() => {
      if (
        paused ||
        document.hidden
      ) {
        return;
      }

      const cards = container.querySelectorAll(".latest-card");
      if (cards.length < 2) return;

      cards[0].classList.add("fade-out");

      setTimeout(() => {
        cards[0].classList.remove("fade-out");
        container.appendChild(cards[0]);
      }, 300);
    }, 3000);
  }

  async function loadAwards() {
    const awardsRoot = document.getElementById("hero-awards");
    if (!awardsRoot) return;

    try {
      const res = await fetch(resolveFromRoot("awards.json"), {
        cache: "no-cache"
      });
      if (!res.ok) throw new Error(`Awards file returned ${res.status}`);

      const awards = await res.json();

      if (!Array.isArray(awards) || awards.length === 0) {
        awardsRoot.innerHTML = `<div class="hero-award-item">No awards added yet.</div>`;
        return;
      }

      awardsRoot.innerHTML = awards
        .map((item) => `
            <div class="hero-award-item">
              <div class="hero-award-wreath">
                <div class="hero-award-top">${item.award.replace(/ Award$/, "").replace(" ", "<br>")}</div>
                <div class="hero-award-place">${item.placement || "Award"}</div>
              </div>
              <div class="hero-award-season">${item.season || ""}</div>
              <div class="hero-award-meta">${item.event}</div>
            </div>`)
        .join("");
    } catch (err) {
      console.error("Awards error:", err);
      awardsRoot.innerHTML = `<div class="hero-award-item">Unable to load awards right now.</div>`;
    }
  }

  function renderCharts(allMatches, eventSummaries) {
    destroyCharts();

    if (typeof Chart === "undefined") return;

    const labels = allMatches.map((m) => m.label);
    const scoreValues = allMatches.map((m) => m.myScore);

    const eventLabels = eventSummaries.map((e) => e.shortName);
    const eventAvgValues = eventSummaries.map((e) => round(e.avgScore, 1));

    const commonOptions = {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        x: {
          ticks: {
            autoSkip: true,
            maxTicksLimit: 6,
            maxRotation: 25,
            minRotation: 25
          }
        },
        y: {
          beginAtZero: true
        }
      }
    };

    const scoreCtx = document.getElementById("scoreTrendChart");
    if (scoreCtx) {
      scoreTrendChart = new Chart(scoreCtx, {
        type: "line",
        data: {
          labels,
          datasets: [
            {
              label: "Alliance Total Score",
              data: scoreValues,
              tension: 0,
              pointRadius: 4
            }
          ]
        },
        options: {
          ...commonOptions,
          plugins: {
            ...commonOptions.plugins,
            tooltip: {
              callbacks: {
                title: (items) => items.length ? allMatches[items[0].dataIndex].chartLabel : ""
              }
            }
          },
          scales: {
            x: {
              ...commonOptions.scales.x,
              title: { display: true, text: "Qualification matches (event order)" }
            },
            y: {
              ...commonOptions.scales.y,
              title: { display: true, text: "Alliance points" }
            }
          }
        }
      });
    }

    const eventAvgCtx = document.getElementById("eventAvgChart");
    if (eventAvgCtx) {
      eventAvgChart = new Chart(eventAvgCtx, {
        type: "bar",
        data: {
          labels: eventLabels,
          datasets: [
            {
              label: "Average Alliance Score",
              data: eventAvgValues,
              maxBarThickness: 100
            }
          ]
        },
        options: {
          ...commonOptions,
          plugins: {
            ...commonOptions.plugins,
            tooltip: {
              callbacks: {
                title: (items) => items.length ? eventSummaries[items[0].dataIndex].name : "",
                footer: (items) => items.length
                  ? `${eventSummaries[items[0].dataIndex].matchCount} scored qualification ${
                    eventSummaries[items[0].dataIndex].matchCount === 1 ? "match" : "matches"
                  }`
                  : ""
              }
            }
          },
          scales: {
            x: {
              ...commonOptions.scales.x,
              offset: true,
              title: { display: true, text: "Events with scored matches" }
            },
            y: {
              ...commonOptions.scales.y,
              title: { display: true, text: "Average alliance points" }
            }
          }
        }
      });
    }
  }

  async function computeTeamStats(teamNumber, events) {
    if (!events) events = await loadTeamEvents(teamNumber);
    const leagueStats = createStats();
    const stateStats = createStats();
    const allMatches = [];
    const rawMatchRecords = [];
    let bestScoreMatch = null;
    const eventChartSummaries = [];

    const today = new Date().toISOString().slice(0, 10);
    // start every download now; the loop below then takes the results in order
    for (const event of events) if (event.start <= today && !event.remote) loadMatches(event.code).catch(() => {});
    for (const event of events) {
      if (event.start > today || event.remote) continue;
      const matches = await loadMatches(event.code);
      if (!Array.isArray(matches)) {
        throw new Error(`FTC Scout returned invalid matches for ${event.code}.`);
      }

      const eventRank = event.rank;
      const eventName = event.name || "";
      const eventIsState = isStateEvent(eventName);
      const eventIsLeague = isLeagueEvent(event);

      if (eventIsState && eventRank !== null) {
        stateStats.rank = eventRank;
      }

      const qualificationMatches = [...matches]
        .sort((a, b) => a.id - b.id)
        .filter((m) => m.hasBeenPlayed && m.tournamentLevel === "Quals" && m.scores)
        .map((m) => {
          const myTeam = (m.teams || []).find(
            (t) => String(t.teamNumber) === String(teamNumber)
          );
          if (!myTeam) return null;

          if (myTeam.alliance !== "Red" && myTeam.alliance !== "Blue") {
            throw new Error(`FTC Scout returned an invalid alliance for match ${m.id}.`);
          }
          const isRed = myTeam.alliance === "Red";
          const myAllianceScores = isRed ? m.scores.red : m.scores.blue;
          const opponentScores = isRed ? m.scores.blue : m.scores.red;
          const myScore = myAllianceScores?.totalPoints;
          const oppScore = opponentScores?.totalPoints;
          const auto = myAllianceScores?.autoPoints;
          if (![myScore, oppScore, auto].every(Number.isFinite)) {
            throw new Error(`FTC Scout returned invalid scores for match ${m.id}.`);
          }
          // REST omits the computed description getter; qualification IDs end in the match number.
          const description = `Qualification ${m.id % 1000}`;

          const win = myScore > oppScore;
          const tie = myScore === oppScore;

          if (eventIsState) {
            if (win) stateStats.wins++;
            else if (tie) stateStats.ties++;
            else stateStats.losses++;
          } else if (eventIsLeague) {
            if (win) leagueStats.wins++;
            else if (tie) leagueStats.ties++;
            else leagueStats.losses++;
          }

          const matchRecord = {
            eventName: event.name,
            label: formatMatchLabel(description),
            chartLabel: `${shortEventName(event.name)} ${formatMatchLabel(description)}`,
            auto,
            myScore,
            oppScore,
            win,
            tie
          };

          allMatches.push(matchRecord);
          rawMatchRecords.push({
            eventCode: event.code,
            eventName: event.name,
            description,
            redTeams: (m.teams || []).filter(t => t.alliance === "Red").map(t => +t.teamNumber),
            blueTeams: (m.teams || []).filter(t => t.alliance === "Blue").map(t => +t.teamNumber),
            redScore: m.scores.red.totalPoints,
            blueScore: m.scores.blue.totalPoints,
            myAlliance: isRed ? "red" : "blue",
            myScore,
            oppScore,
            win,
            tie
          });

          if (!bestScoreMatch || myScore > bestScoreMatch.myScore) {
            bestScoreMatch = matchRecord;
          }

          return matchRecord;
        })
        .filter(Boolean);

      if (qualificationMatches.length) {
        eventChartSummaries.push({
          name: event.name,
          shortName: shortEventName(event.name),
          matchCount: qualificationMatches.length,
          avgScore: average(qualificationMatches.map((m) => m.myScore))
        });
      }
    }

    const totalMatches = allMatches.length;
    const totalWins = allMatches.filter((m) => m.win).length;
    const totalScores = allMatches.map((m) => m.myScore);
    const totalAutos = allMatches.map((m) => m.auto);

    const avgScore = average(totalScores);
    const avgAuto = average(totalAutos);
    const bestScore = totalScores.length ? Math.max(...totalScores) : 0;
    const winRate = totalMatches ? (totalWins / totalMatches) * 100 : 0;

    const profile = { matches: 0, total: 0, auto: 0, autoHive: 0, dcHive: 0, tips: 0, flower: 0, garden: 0, park: 0, rp: 0 };
    for (const event of events) {
      const st = event.scout, n = st?.qualMatchesPlayed || 0, a = st?.avg;
      if (!a || !n) continue;
      profile.matches += n;
      profile.total += (a.totalPoints || 0) * n;
      profile.auto += (a.autoPoints || 0) * n;
      profile.autoHive += (a.autoHivePoints || 0) * n;
      profile.dcHive += (a.dcHivePoints || 0) * n;
      profile.tips += (a.tips || 0) * n;
      profile.flower += (a.dcFlowerPoints || 0) * n;
      profile.garden += (a.dcGardenPoints || 0) * n;
      profile.park += ((a.autoParkPoints || 0) + (a.dcParkPoints || 0)) * n;
      profile.rp += (st.rp || 0) * n;
    }
    for (const k of Object.keys(profile)) if (k !== "matches") profile[k] = profile.matches ? round(profile[k] / profile.matches, 1) : 0;

    return {
      profile,
      avgScore: round(avgScore, 1),
      bestScore,
      bestScoreMatch,
      winRate: round(winRate, 1),
      avgAuto: round(avgAuto, 1),
      leagueRecord: `${leagueStats.wins}-${leagueStats.losses}-${leagueStats.ties}`,
      stateRecord: `${stateStats.wins}-${stateStats.losses}-${stateStats.ties}`,
      leagueWins: leagueStats.wins,
      leagueTotal: leagueStats.wins + leagueStats.losses + leagueStats.ties,
      stateWins: stateStats.wins,
      stateTotal: stateStats.wins + stateStats.losses + stateStats.ties,
      totalMatches,
      allMatches,
      rawMatches: rawMatchRecords,
      eventChartSummaries,
      leagueStats,
      stateStats
    };
  }

  async function fetchTelemetry() {
    setText("stats-status", `Loading ${FTC_CONFIG.season}-${Number(FTC_CONFIG.season) + 1} season statistics...`);
    let scheduleLoaded = false;
    try {
      const events = await loadTeamEvents(FTC_CONFIG.team);
      renderSchedule(events);
      scheduleLoaded = true;
      const stats = await computeTeamStats(FTC_CONFIG.team, events);
      ourCachedStats = stats;

      showLeague(events);
      setText("state-rank", stats.stateStats.rank !== null ? `#${stats.stateStats.rank}` : "N/A");

      setText("avg-score", stats.totalMatches ? `${stats.avgScore}` : "N/A");
      setText("avg-score-card", stats.totalMatches ? `${stats.avgScore}` : "N/A");

      setText("win-rate", stats.totalMatches ? formatPercent(stats.winRate) : "N/A");
      setText("win-rate-card", stats.totalMatches ? formatPercent(stats.winRate) : "N/A");

      setText("best-score", stats.bestScoreMatch ? `${stats.bestScore}` : "N/A");
      setText(
        "best-score-detail",
        stats.bestScoreMatch ? `${shortEventName(stats.bestScoreMatch.eventName)} ${stats.bestScoreMatch.label}` : ""
      );

      setText("avg-auto", stats.totalMatches ? `${stats.avgAuto}` : "N/A");
      setText("league-record", stats.leagueRecord);
      setText("state-record", stats.stateRecord);
      // no state cards until we've been to state
      const wentToState = stats.stateTotal > 0 || stats.stateStats.rank !== null;
      document.querySelectorAll(".state-only").forEach((card) => { card.hidden = !wentToState; });

      renderCharts(stats.allMatches, stats.eventChartSummaries);
      setText(
        "stats-status",
        stats.totalMatches
          ? ""
          : "FTC Scout has no scored qualification matches for this season yet."
      );
    } catch (e) {
      console.error("Telemetry error:", e);
      destroyCharts();
      setText("stats-status", "Unable to load statistics from FTC Scout. Please try again later.");
      if (!scheduleLoaded) {
        setText("schedule-status", "Unable to load the schedule from FTC Scout. Please try again later.");
      }

      [
        "league-rank",
        "state-rank",
        "avg-score",
        "avg-score-card",
        "win-rate",
        "win-rate-card",
        "best-score",
        "best-score-detail",
        "avg-auto",
        "league-record",
        "state-record"
      ].forEach((id) => setText(id, id === "best-score-detail" ? "" : "--"));
    }
  }

  // ─── Multi-team compare engine ─────────────────────────────────────────────

  function allCompareTeamStats() {
    return [ourCachedStats, ...compareTeams.map(t => t.stats)];
  }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  }

  function allCompareLabels() {
    return [
      "FBNF · #21592",
      ...compareTeams.map(t => t.name ? `${t.name} · #${t.number}` : `#${t.number}`)
    ];
  }

  function renderSlots() {
    const el = document.getElementById("compare-slots");
    if (!el) return;

    // Our team fixed chip
    let html = `<div class="compare-slot compare-slot--us">FBNF · #21592</div>`;

    for (let i = 0; i < 3; i++) {
      const team = compareTeams[i];
      if (team) {
        const label = team.name ? `${team.name} · #${team.number}` : `#${team.number}`;
        const color = TEAM_COLORS[i + 1];
        html += `<div class="compare-slot compare-slot--filled" style="border-color:${color};color:${color}">
          <span class="slot-label">${escapeHtml(label)}</span>
          <button class="slot-remove" onclick="removeCompareTeam(${i})" aria-label="Remove">&times;</button>
        </div>`;
      } else {
        html += `<div class="compare-slot compare-slot--empty">+ Slot ${i + 2}</div>`;
      }
    }
    el.innerHTML = html;
  }

  window.removeCompareTeam = function (idx) {
    compareTeams.splice(idx, 1);
    renderSlots();
    if (compareTeams.length === 0) {
      document.getElementById("compare-table").hidden = true;
      if (compareRadarChart) { compareRadarChart.destroy(); compareRadarChart = null; }
      h2hCharts.forEach(c => c.destroy()); h2hCharts = [];
    } else {
      renderCompareTable();
      renderCompareRadar();
    }
  };

  function renderCompareTable() {
    const tableEl = document.getElementById("compare-stats-table");
    if (!tableEl || !ourCachedStats) return;

    const allTeams  = allCompareTeamStats();
    const allLabels = allCompareLabels();
    const n         = allTeams.length;
    const labelFr   = n <= 2 ? "1.6fr" : n === 3 ? "1.4fr" : "1.2fr";
    const colStyle  = `${labelFr} ${Array(n).fill("1fr").join(" ")}`;

    const prof = (k, unit = "") => ({
      display: allTeams.map(t => t.profile && t.profile.matches ? `${t.profile[k]}${unit}` : "N/A"),
      raw:     allTeams.map(t => t.profile && t.profile.matches ? t.profile[k] : null)
    });
    const metrics = [
      { label: "Avg Score", ...prof("total") },
      { label: "Auto", ...prof("auto") },
      { label: "Auto Hive", ...prof("autoHive") },
      { label: "TeleOp Hive", ...prof("dcHive") },
      { label: "Hive Tips", ...prof("tips") },
      { label: "Flower", ...prof("flower") },
      { label: "Garden", ...prof("garden") },
      { label: "Park", ...prof("park") },
      { label: "Ranking Pts", ...prof("rp") },
      {
        label: "Win Rate",
        display: allTeams.map(t => t.totalMatches ? formatPercent(t.winRate) : "N/A"),
        raw:     allTeams.map(t => t.totalMatches ? t.winRate : null)
      },
      {
        label: "Best Score",
        display: allTeams.map(t => t.bestScore ? String(t.bestScore) : "N/A"),
        raw:     allTeams.map(t => t.bestScore || null)
      }
    ];

    // Header
    let html = `<div class="compare-header-row" style="grid-template-columns:${colStyle}">
      <div class="compare-hcell compare-label-col">Stat</div>
      ${allLabels.map((lbl, i) => `
        <div class="compare-hcell compare-val-col">
          <span class="compare-badge" style="background:${TEAM_COLORS[i]}">${escapeHtml(lbl).replace(" · ", "<br>")}</span>
        </div>`).join("")}
    </div>`;

    // Data rows
    for (const metric of metrics) {
      const nums    = metric.raw;
      const maxVal  = nums ? Math.max(...nums.filter(v => v != null), -Infinity) : null;

      html += `<div class="compare-row" style="grid-template-columns:${colStyle}">
        <div class="compare-cell compare-label-col">${metric.label}</div>
        ${metric.display.map((disp, i) => {
          let cls = "compare-cell compare-val-col";
          const rawV = nums ? nums[i] : null;
          if (maxVal != null && rawV != null && nums.filter(v => v != null).length > 1) {
            if (rawV === maxVal) cls += " compare-cell--winner";
          }
          return `<div class="${cls}">${disp}</div>`;
        }).join("")}
      </div>`;
    }

    tableEl.innerHTML = html;
  }

  function renderCompareRadar() {
    const radarCtx = document.getElementById("compareRadarChart");
    if (!radarCtx || typeof Chart === "undefined" || !ourCachedStats) return;

    if (compareRadarChart) { compareRadarChart.destroy(); compareRadarChart = null; }

    const allTeams  = allCompareTeamStats();
    const allLabels = allCompareLabels();

    const P = t => t.profile || {};
    const axisGetters = [
      t => P(t).total || 0,
      t => P(t).auto || 0,
      t => P(t).autoHive || 0,
      t => P(t).dcHive || 0,
      t => P(t).tips || 0,
      t => P(t).flower || 0,
      t => P(t).garden || 0,
      t => P(t).park || 0,
      t => P(t).rp || 0,
      t => t.totalMatches ? t.winRate : 0
    ];
    const axisLabels = ["Avg Score", "Auto", "Auto Hive", "TeleOp Hive", "Hive Tips", "Flower", "Garden", "Park", "Ranking Pts", "Win Rate"];
    const UNITS = ["", "", "", "", "", "", "", "", "", "%"];
    // hide spokes nobody has scored on yet (e.g. Flower before endgame scoring starts); they come back once someone does
    for (let k = axisGetters.length - 1; k >= 0; k--) {
      if (allTeams.every(t => !axisGetters[k](t))) { axisGetters.splice(k, 1); axisLabels.splice(k, 1); UNITS.splice(k, 1); }
    }

    // Per-axis normalization so all teams fit 0-100
    const normData = allTeams.map(() => []);
    const rawData  = allTeams.map(() => []);

    for (let axis = 0; axis < axisGetters.length; axis++) {
      const vals = allTeams.map(t => axisGetters[axis](t));
      const mx   = Math.max(...vals, 0.001);
      vals.forEach((v, i) => {
        normData[i].push(Math.round((v / mx) * 100));
        rawData[i].push(round(v, 1));
      });
    }

    compareRadarChart = new Chart(radarCtx, {
      type: "radar",
      data: {
        labels: axisLabels,
        datasets: allTeams.map((t, i) => ({
          label: allLabels[i],
          data: normData[i],
          fill: true,
          backgroundColor: RADAR_FILL[i],
          borderColor: RADAR_LINE[i],
          borderWidth: i === 0 ? 2.5 : 1.8,
          pointBackgroundColor: RADAR_LINE[i],
          pointBorderColor: RADAR_LINE[i],
          pointBorderWidth: 0,
          pointRadius: 2,
          pointHoverRadius: 5
        }))
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { left: 10, right: 10, top: 10, bottom: 10 } },
        animation: { duration: 600, easing: "easeOutQuart" },
        plugins: {
          legend: {
            display: true,
            position: "top",
            labels: { usePointStyle: true, pointStyle: "circle", boxWidth: 8, padding: 14, color: "#1f2937", font: { size: 12, weight: "600" } }
          },
          tooltip: {
            backgroundColor: "rgba(15,23,42,0.97)",
            titleColor: "#f8fafc",
            titleFont: { size: 12, weight: "bold" },
            bodyColor: "#94a3b8",
            bodyFont: { size: 12 },
            padding: 12,
            cornerRadius: 10,
            callbacks: {
              title: ctx => ctx[0].label.replace("\n", " "),
              label: ctx => {
                const idx = ctx.dataIndex;
                const raw = rawData[ctx.datasetIndex][idx];
                const unit = UNITS[idx];
                return `  ${ctx.dataset.label}: ${raw}${unit}`;
              }
            }
          }
        },
        scales: {
          r: {
            min: 0,
            max: 100,
            ticks: { display: false, stepSize: 25, backdropColor: "transparent", color: "transparent" },
            grid: {
              color: "rgba(100,116,139,0.30)",
              lineWidth: 1,
              borderDash: [2, 4]
            },
            angleLines: {
              color: "rgba(100,116,139,0.22)",
              lineWidth: 1
            },
            pointLabels: {
              color: "#374151",
              font: { size: 12, weight: "600" },
              padding: 12
            }
          }
        }
      }
    });
  }

  function findHeadToHead(rawMatches, otherTeamNumber) {
    const n = +otherTeamNumber;
    return (rawMatches || []).filter(m =>
      m.redTeams.includes(n) || m.blueTeams.includes(n)
    ).map(m => {
      const theyAreRed = m.redTeams.includes(n);
      const sameAlliance = (theyAreRed && m.myAlliance === "red") ||
                           (!theyAreRed && m.myAlliance === "blue");
      return {
        eventName: m.eventName,
        description: m.description,
        sameAlliance,
        ourScore: m.myScore,
        theirScore: theyAreRed ? m.redScore : m.blueScore,
        win: m.win,
        tie: m.tie
      };
    });
  }

  function renderCompareH2H() {
    const h2hEl = document.getElementById("compare-h2h");
    if (!h2hEl || !ourCachedStats?.rawMatches) return;

    h2hCharts.forEach(c => c.destroy());
    h2hCharts = [];

    const sections = compareTeams.map((team, i) => {
      const matches = findHeadToHead(ourCachedStats.rawMatches, team.number);
      if (matches.length === 0) return null;
      const label = team.name ? `${team.name} · #${team.number}` : `#${team.number}`;
      const color = TEAM_COLORS[i + 1];
      const canvasId = `h2h-chart-${i}`;
      const opponentMatches = matches.filter(m => !m.sameAlliance);
      const partnerMatches  = matches.filter(m => m.sameAlliance);
      return { team, i, label, color, canvasId, opponentMatches, partnerMatches };
    }).filter(Boolean);

    if (sections.length === 0) {
      h2hEl.innerHTML = "";
      h2hEl.hidden = true;
      return;
    }

    h2hEl.innerHTML = `<div class="h2h-container">
      <div class="h2h-title">Head to Head</div>
      ${sections.map(s => `
        <div class="h2h-section">
          <div class="h2h-heading">vs <span style="color:${s.color}">${escapeHtml(s.label)}</span></div>
          ${s.opponentMatches.length > 0 ? `<div class="h2h-chart-wrap"><canvas id="${s.canvasId}"></canvas></div>` : ""}
          ${s.partnerMatches.length > 0 ? `<div class="h2h-partners">Partnered ${s.partnerMatches.length}× · alliance scores: ${s.partnerMatches.map(m => `${shortEventName(m.eventName)} ${formatMatchLabel(m.description)} — ${m.ourScore}`).join(", ")}</div>` : ""}
        </div>
      `).join("")}
    </div>`;
    h2hEl.hidden = false;

    sections.forEach(s => {
      if (s.opponentMatches.length === 0) return;
      const canvas = document.getElementById(s.canvasId);
      if (!canvas) return;

      const chart = new Chart(canvas, {
        type: "bar",
        data: {
          labels: s.opponentMatches.map(m => `${shortEventName(m.eventName)} · ${formatMatchLabel(m.description)}`),
          datasets: [
            {
              label: "FBNF · #21592",
              data: s.opponentMatches.map(m => m.ourScore),
              backgroundColor: TEAM_BG[0],
              borderColor: TEAM_COLORS[0],
              borderWidth: 2,
              borderRadius: 6
            },
            {
              label: s.label,
              data: s.opponentMatches.map(m => m.theirScore),
              backgroundColor: TEAM_BG[s.i + 1],
              borderColor: s.color,
              borderWidth: 2,
              borderRadius: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              display: true,
              position: "top",
              labels: { color: "#6b7280", font: { size: 11, weight: "600" }, usePointStyle: true }
            },
            tooltip: {
              backgroundColor: "rgba(15,23,42,0.95)",
              titleColor: "#f8fafc",
              bodyColor: "#94a3b8",
              padding: 10,
              cornerRadius: 8
            }
          },
          scales: {
            x: {
              grid: { color: "rgba(148,163,184,0.08)" },
              ticks: { color: "#6b7280", font: { size: 11 } }
            },
            y: {
              beginAtZero: true,
              grid: { color: "rgba(148,163,184,0.08)" },
              ticks: { color: "#6b7280", font: { size: 11 } }
            }
          }
        }
      });
      h2hCharts.push(chart);
    });
  }

  function refreshCompare() {
    if (compareTeams.length === 0) return;
    renderCompareTable();
    renderCompareRadar();
    document.getElementById("compare-table").hidden = false;
  }

  function showCompareError(text) {
    const errorEl = document.getElementById("compare-error");
    errorEl.textContent = text;
    errorEl.hidden = !text;
  }

  // ─── Team search: a number adds that team, a name lists the matches to pick from ───

  const LIST_MAX = 8;
  let searchId = 0; // so a slow answer to an old search can't replace a newer one

  function hideTeamList() {
    searchId++;
    const list = document.getElementById("compare-results");
    list.hidden = true;
    list.replaceChildren();
  }

  async function findTeams(text) {
    const found = await scoutFetch(`teams/search?searchText=${encodeURIComponent(text)}`);
    const teams = (Array.isArray(found) ? found : [])
      .filter((t) => String(t.number) !== FTC_CONFIG.team && !compareTeams.some((c) => c.number === t.number));
    // teams we're likely to play first, otherwise in FTC Scout's order (best match first)
    const near = (t) => (t.country === "USA" && t.state === "IL" ? 0 : 1);
    return teams.sort((a, b) => near(a) - near(b));
  }

  function showTeamList(teams) {
    const list = document.getElementById("compare-results");
    list.replaceChildren(...teams.slice(0, LIST_MAX).map((team) => {
      const button = document.createElement("button");
      button.type = "button";
      const name = document.createElement("strong");
      name.textContent = team.name;
      const detail = document.createElement("span");
      detail.textContent = [`#${team.number}`, team.city, team.country === "USA" ? team.state : team.country]
        .filter(Boolean).join(" · ");
      button.append(name, detail);
      button.addEventListener("click", () => pickTeam(team.number));
      const item = document.createElement("li");
      item.append(button);
      return item;
    }));
    if (teams.length > LIST_MAX) {
      const more = document.createElement("li");
      more.className = "compare-results-more";
      more.textContent = `${teams.length - LIST_MAX} more. Type more of the name, or use the team number.`;
      list.append(more);
    }
    list.hidden = !teams.length;
  }

  async function pickTeam(teamNumber) {
    hideTeamList();
    if (await addCompareTeam(teamNumber)) document.getElementById("compare-team-input").value = "";
  }

  // submit = they pressed Enter or Add Team, instead of still typing
  async function searchTeams(submit) {
    const text = document.getElementById("compare-team-input").value.trim();
    hideTeamList();
    const id = searchId;
    if (submit) showCompareError("");
    if (/^#?\d+$/.test(text)) {
      if (!submit) return;
      const number = Number(text.replace("#", ""));
      if (String(number) === FTC_CONFIG.team) return showCompareError("That's us! Pick a different team.");
      if (compareTeams.some((t) => t.number === number)) return showCompareError(`Team ${number} is already in the comparison.`);
      return pickTeam(number);
    }
    if (text.length < (submit ? 2 : 3)) {
      if (submit) showCompareError("Type a team name or number.");
      return;
    }
    const shown = compareTeams.find((t) => t.name.toLowerCase() === text.toLowerCase());
    if (submit && shown) showCompareError(`${shown.name} (#${shown.number}) is already in the comparison.`);
    try {
      const teams = await findTeams(text);
      if (id !== searchId) return;
      if (submit && teams.length === 1 && !shown) return pickTeam(teams[0].number);
      showTeamList(teams);
      if (submit && !teams.length && !shown) showCompareError(`No other team found for "${text}". Check the spelling, or use the team number.`);
    } catch (err) {
      console.error("Team search:", err);
      if (submit && id === searchId) showCompareError("Couldn't search FTC Scout right now. Try the team number, or try again later.");
    }
  }

  // auto = part of the line-up we pick ourselves
  async function addCompareTeam(teamNumber, auto = false) {
    const btn     = document.getElementById("compare-btn");
    const loadingEl = document.getElementById("compare-loading");
    if (!btn || !loadingEl) return false;
    // A visitor's pick takes the place of the last team we picked; their own picks are never replaced.
    const slot = () => {
      if (compareTeams.some((t) => t.number === teamNumber)) return -1;
      return compareTeams.length < 3 ? compareTeams.length : auto ? -1 : compareTeams.findLastIndex((t) => t.auto);
    };
    if (slot() < 0) {
      if (!auto) showCompareError("Remove a team first to add another.");
      return false;
    }
    btn.disabled = true;
    if (!auto) showCompareError("");
    loadingEl.hidden = false;
    loadingEl.textContent = `Fetching stats for team ${teamNumber}…`;

    try {
      const [theirStats, teamName] = await Promise.all([
        computeTeamStats(teamNumber),
        scoutFetch(`teams/${teamNumber}`).then(team => team.name)
      ]);

      if (!ourCachedStats) {
        showCompareError("Our stats haven't loaded yet — please wait a moment and try again.");
        return false;
      }
      if (!theirStats.totalMatches) {
        if (!auto) showCompareError(`${teamName} (#${teamNumber}) hasn't played any matches this season yet.`);
        return false;
      }
      const at = slot();
      if (at < 0) return false;

      compareTeams[at] = { number: teamNumber, name: teamName, stats: theirStats, auto };
      if (!auto) setText("compare-default-note", "");
      renderSlots();
      refreshCompare();
      return true;

    } catch (err) {
      if (!auto) showCompareError(`Could not load team ${teamNumber}. Check that the number is right.`);
      console.error("Compare error:", err);
      return null; // couldn't load, as opposed to false: loaded but not added
    } finally {
      loadingEl.hidden = true;
      btn.disabled = false;
    }
  }

  // Our league rank, and the teams the comparison starts with: the top 3 in the league. When we're in
  // the top 3 ourselves, that's the teams around us. It follows the results, so nobody has to update it.
  async function showLeague(events) {
    try {
      const ranking = await loadLeagueRanking(events);
      const rank = ranking.indexOf(Number(FTC_CONFIG.team)) + 1;
      setText("league-rank", rank ? `#${rank}` : "N/A");
      setText("league-rank-detail", rank ? `of ${ranking.length} teams` : "");
      if (!rank) return;

      let shown = 0;
      for (const number of ranking.filter((n) => n !== Number(FTC_CONFIG.team)).slice(0, 3)) {
        if (compareTeams.some((c) => !c.auto)) return;       // a visitor started picking
        if (await addCompareTeam(number, true)) shown++;
      }
      if (!shown || compareTeams.some((c) => !c.auto)) return;
      const group = shown === 1 ? "team" : `${shown} teams`;
      setText("compare-default-note", rank === 1
        ? `We're #1 in our league! Showing the ${group} right behind us.`
        : rank <= 3
          ? `We're #${rank} in our league. Showing the ${group} closest to us.`
          : `We're #${rank} in our league. Showing the top ${group}.`);
    } catch (err) {
      console.error("League ranking:", err);
      setText("league-rank", "N/A");
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    setText("compare-season", `${FTC_CONFIG.season}-${Number(FTC_CONFIG.season) + 1}`);
    injectCloudflareAnalytics();
    injectNavbar();
    loadCarousel();
    loadAwards();
    if (document.getElementById("snapshot")) fetchTelemetry();     // only the homepage shows the stats
    renderSlots();

    const compareInput = document.getElementById("compare-team-input");
    if (compareInput) {
      let typing;
      compareInput.addEventListener("input", () => {
        clearTimeout(typing);
        showCompareError("");
        typing = setTimeout(searchTeams, 350, false);
      });
      document.getElementById("compare-form").addEventListener("submit", (e) => {
        e.preventDefault();
        clearTimeout(typing);
        searchTeams(true);
      });
      document.getElementById("compare-form").addEventListener("keydown", (e) => {
        if (e.key === "Escape") hideTeamList();
      });
    }
  });
})();