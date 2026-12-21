const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(require.resolve("../script.js"), "utf8");

function loadStatistics(responses, date = "2026-11-01T19:00:00Z") {
  const requests = [];
  const elements = new Map();
  function element(tagName) {
    return {
      tagName, textContent: "", children: [],
      append(...children) { this.children.push(...children); },
      appendChild(child) { this.children.push(child); },
      replaceChildren(...children) { this.children = children; }
    };
  }
  const context = {
    URL,
    setTimeout: (run) => run(),            // no waiting before a retry
    Intl,
    Date: class extends Date {
      constructor(...args) {
        if (args.length) super(...args);
        else super(date);
      }
    },
    window: {},
    console: { error() {}, warn() {} },
    document: {
      addEventListener() {},
      querySelectorAll: () => [],
      createElement: element,
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, element("div"));
        return elements.get(id);
      }
    },
    async fetch(url, options) {
      requests.push(url);
      assert.equal(new URL(url).origin, "https://api.ftcscout.org");
      assert.equal(options, undefined, "Public API requests must not send credentials");
      const path = decodeURIComponent(new URL(url).pathname);
      const response = responses[path] || (path.startsWith("/rest/v1/events/search/") && { data: [] });
      assert.ok(response, `Unexpected API request: ${url}`);
      return {
        ok: (response.status || 200) === 200,
        status: response.status || 200,
        async json() { return response.data; }
      };
    }
  };
  vm.createContext(context);
  vm.runInContext(source.replace(/\}\)\(\);\s*$/, `
    globalThis.statistics = { computeTeamStats, fetchTelemetry, renderSchedule, renderCharts, rankLeague, loadLeagueRanking, season: FTC_CONFIG.season };
  })();`), context);
  return { ...context.statistics, requests, elements };
}

test("automatically rolls over on September 1 UTC, not January 1", () => {
  for (const [date, expected] of [
    ["2026-08-31T23:59:59.999Z", "2025"],
    ["2026-09-01T00:00:00.000Z", "2026"],
    ["2027-01-01T00:00:00.000Z", "2026"],
    ["2027-08-31T23:59:59.999Z", "2026"],
    ["2027-09-01T00:00:00.000Z", "2027"],
    ["2028-02-29T12:00:00.000Z", "2027"],
    ["2028-09-01T00:00:00.000Z", "2028"]
  ]) {
    assert.equal(loadStatistics({}, date).season, expected, date);
  }
});

function eventResponses(matches, season = 2026) {
  return {
    [`/rest/v1/teams/21592/events/${season}`]: {
      data: [{ eventCode: "ILPE1", stats: { rank: 2 } }]
    },
    [`/rest/v1/teams/12345/events/${season}`]: {
      data: [{ eventCode: "ILPE1", stats: { rank: 3 } }]
    },
    [`/rest/v1/events/${season}/ILPE1`]: {
      data: {
        code: "ILPE1",
        name: "Peoria Meet 1",
        type: "LeagueMeet",
        start: `${season}-10-31`,
        end: `${season}-10-31`,
        remote: false
      }
    },
    [`/rest/v1/events/${season}/ILPE1/matches`]: { data: matches }
  };
}

function scoredMatch(overrides = {}) {
  return {
    id: 1,
    hasBeenPlayed: true,
    tournamentLevel: "Quals",
    scores: {
      red: { totalPoints: 100, autoPoints: 30 },
      blue: { totalPoints: 80, autoPoints: 20 }
    },
    teams: [
      { teamNumber: 21592, alliance: "Red" },
      { teamNumber: 12345, alliance: "Blue" }
    ],
    ...overrides
  };
}

test("loads current-season results for the homepage and comparison teams", async () => {
  const stats = loadStatistics(eventResponses([
    scoredMatch(),
    scoredMatch({ id: 2, hasBeenPlayed: false, scores: null }),
    scoredMatch({ id: 3, scores: null }),
    scoredMatch({ id: 20001, tournamentLevel: "Finals" }),
    scoredMatch({ id: 4, teams: [{ teamNumber: 99999, alliance: "Red" }] })
  ]));

  await stats.fetchTelemetry();
  assert.equal(stats.elements.get("avg-score-card").textContent, "100");
  assert.equal(stats.elements.get("win-rate-card").textContent, "100%");
  assert.equal(stats.elements.get("league-record").textContent, "1-0-0");
  assert.equal(stats.elements.get("stats-status").textContent, "");

  const comparison = await stats.computeTeamStats(12345);
  assert.equal(comparison.avgScore, 80);
  assert.equal(comparison.avgAuto, 20);
  assert.equal(comparison.winRate, 0);
  assert.equal(comparison.totalMatches, 1);
  assert.equal(comparison.rawMatches[0].myAlliance, "blue");
  assert.equal(comparison.rawMatches[0].description, "Qualification 1");
  assert.deepEqual(Array.from(comparison.rawMatches[0].redTeams), [21592]);
  assert.deepEqual(Array.from(comparison.rawMatches[0].blueTeams), [12345]);
  assert.ok(stats.requests.some((url) => url.includes("/teams/12345/events/2026")));
});

test("explains when current-season scores have not been published", async () => {
  const stats = loadStatistics(eventResponses([]));
  await stats.fetchTelemetry();
  assert.equal(stats.elements.get("avg-score-card").textContent, "N/A");
  assert.match(stats.elements.get("stats-status").textContent, /no scored qualification/);
  const result = await stats.computeTeamStats(21592);
  assert.equal(result.eventChartSummaries.length, 0);
});

test("shows API failures instead of treating failed match requests as empty results", async () => {
  const responses = eventResponses([]);
  responses["/rest/v1/events/2026/ILPE1/matches"] = { status: 503, data: {} };
  const stats = loadStatistics(responses);
  await assert.rejects(stats.computeTeamStats(21592), /FTC Scout API returned 503/);
  await stats.fetchTelemetry();
  assert.equal(stats.elements.get("avg-score-card").textContent, "--");
  assert.match(stats.elements.get("stats-status").textContent, /Unable to load/);
  assert.match(stats.elements.get("schedule-status").textContent, /No upcoming events/);
});

test("loads next season automatically using the same REST score fields", async () => {
  const stats = loadStatistics(eventResponses([scoredMatch()], 2027), "2027-11-01T00:00:00Z");
  await stats.fetchTelemetry();
  assert.equal(stats.elements.get("avg-score-card").textContent, "100");
  assert.ok(stats.requests.every((url) => url.includes("/2027")));
});

test("renders upcoming events chronologically without requesting future matches", async () => {
  const responses = eventResponses([scoredMatch()]);
  responses["/rest/v1/teams/21592/events/2026"].data.unshift(
    { eventCode: "ILPE3", stats: null },
    { eventCode: "ILPE2", stats: null }
  );
  responses["/rest/v1/events/2026/ILPE2"] = {
    data: {
      code: "ILPE2", name: "Peoria Meet 2", start: "2026-11-14", end: "2026-11-14",
      venue: "School Gym", city: "Peoria", state: "IL"
    }
  };
  responses["/rest/v1/events/2026/ILPE3"] = {
    data: { code: "ILPE3", name: "Peoria Meet 3", start: "2026-12-05", end: "2026-12-06" }
  };
  const stats = loadStatistics(responses);
  await stats.fetchTelemetry();
  const cards = stats.elements.get("upcoming-events").children;
  assert.equal(cards.length, 2);
  assert.equal(cards[0].children[0].children[0].textContent, "Peoria Meet 2");
  assert.equal(cards[0].children[0].children[0].href, "https://ftcscout.org/events/2026/ILPE2");
  assert.equal(cards[0].children[1].textContent, "Nov 14, 2026");
  assert.equal(cards[0].children.length, 2, "No street address or venue on the public site");
  assert.equal(cards[1].children[1].textContent, "Dec 5, 2026 - Dec 6, 2026");
  assert.equal(stats.elements.get("schedule-status").textContent, "");
  assert.equal(stats.elements.get("avg-score-card").textContent, "100");
  assert.ok(!stats.requests.some((url) => /ILPE[23]\/matches/.test(url)));
});

test("keeps events on the schedule through their end date and clears stale cards", () => {
  const stats = loadStatistics({}, "2026-11-01T23:59:59Z");
  const event = { code: "ILPE2", name: "<b>Meet</b>", start: "2026-10-31", end: "2026-11-01" };
  stats.renderSchedule([event]);
  assert.equal(stats.elements.get("upcoming-events").children.length, 1);
  assert.equal(stats.elements.get("upcoming-events").children[0].children[0].children[0].textContent, "<b>Meet</b>");
  stats.renderSchedule([]);
  assert.equal(stats.elements.get("upcoming-events").children.length, 0);
  assert.match(stats.elements.get("schedule-status").textContent, /No upcoming/);
});

test("includes zero-score ties", async () => {
  const responses = eventResponses([scoredMatch()]);
  responses["/rest/v1/teams/21592/events/2026"].data.push({ eventCode: "ILPE2", stats: { rank: 1 } });
  responses["/rest/v1/events/2026/ILPE2"] = {
    data: { code: "ILPE2", name: "Peoria Meet 2", type: "LeagueMeet", start: "2026-11-01", end: "2026-11-01" }
  };
  responses["/rest/v1/events/2026/ILPE2/matches"] = {
    data: [scoredMatch({
      scores: { red: { totalPoints: 0, autoPoints: 0 }, blue: { totalPoints: 0, autoPoints: 0 } }
    })]
  };
  const stats = await loadStatistics(responses).computeTeamStats(21592);
  assert.equal(stats.leagueRecord, "1-0-1");
  assert.equal(stats.avgScore, 50);
  assert.equal(stats.winRate, 50);
  assert.equal(stats.eventChartSummaries.length, 2);
});

test("uses league event types instead of hardcoded names for records", async () => {
  for (const [name, type] of [
    ["Peoria Meet 1", "LeagueMeet"],
    ["IL Peoria Western League Meet 1", "LeagueMeet"],
    ["Central Meet 1", "LeagueMeet"],
    ["Central League Tournament", "LeagueTournament"]
  ]) {
    const responses = eventResponses([scoredMatch()]);
    responses["/rest/v1/events/2026/ILPE1"].data.name = name;
    responses["/rest/v1/events/2026/ILPE1"].data.type = type;
    const stats = await loadStatistics(responses).computeTeamStats(21592);
    assert.equal(stats.leagueRecord, "1-0-0", name);
    assert.equal(stats.allMatches[0].chartLabel, `${name} Q1`, name);
    assert.equal(stats.eventChartSummaries[0].shortName, name, name);
  }
});

test("does not classify non-league events as league meets even with Peoria names", async () => {
  for (const type of ["Qualifier", "Scrimmage", "Championship"]) {
    const responses = eventResponses([scoredMatch()]);
    responses["/rest/v1/events/2026/ILPE1"].data.type = type;
    const stats = await loadStatistics(responses).computeTeamStats(21592);
    assert.equal(stats.leagueRecord, "0-0-0", type);
    assert.equal(stats.totalMatches, 1, type);
  }
});

test("matches the five-score screenshot average and keeps actual qualification numbers", async () => {
  const values = [[3, 66], [7, 73], [9, 78], [16, 79], [18, 130]];
  const responses = eventResponses(values.map(([id, totalPoints], index) => scoredMatch({
    id,
    scores: {
      red: { totalPoints, autoPoints: 0 },
      blue: { totalPoints: index === 0 ? totalPoints + 1 : totalPoints - 1, autoPoints: 0 }
    }
  })).reverse());
  responses["/rest/v1/events/2026/ILPE1"].data.name = "Central Meet 1";
  const stats = await loadStatistics(responses).computeTeamStats(21592);
  assert.equal(stats.avgScore, 85.2);
  assert.equal(stats.winRate, 80);
  assert.equal(stats.leagueRecord, "4-1-0");
  assert.equal(stats.eventChartSummaries.length, 1);
  assert.equal(stats.eventChartSummaries[0].matchCount, 5);
  assert.deepEqual(Array.from(stats.allMatches, match => match.label), ["Q3", "Q7", "Q9", "Q16", "Q18"]);
});

test("chart options center a single event bar and show exact scores and full tooltip names", async () => {
  const responses = eventResponses([scoredMatch()]);
  responses["/rest/v1/events/2026/ILPE1"].data.name = "Central Meet 1";
  const charts = [];
  const stats = loadStatistics(responses);
  const context = vm.createContext({
    document: { addEventListener() {}, getElementById: id => ({ id }) },
    Date,
    window: {},
    Chart: class {
      constructor(canvas, config) { charts.push({ canvas, config }); }
      destroy() {}
    }
  });
  vm.runInContext(source.replace(/\}\)\(\);\s*$/, `
    globalThis.renderCharts = renderCharts;
  })();`), context);
  const result = await stats.computeTeamStats(21592);
  context.renderCharts(result.allMatches, result.eventChartSummaries);
  const line = charts[0].config;
  const bar = charts[1].config;
  assert.equal(line.data.datasets[0].tension, 0);
  assert.equal(line.data.datasets[0].label, "Alliance Total Score");
  assert.deepEqual(Array.from(line.data.labels), ["Q1"]);
  assert.equal(line.options.plugins.tooltip.callbacks.title([{ dataIndex: 0 }]), "Central Meet 1 Q1");
  assert.equal(bar.options.scales.x.offset, true);
  assert.equal(bar.data.datasets[0].maxBarThickness, 100);
  assert.equal(bar.options.plugins.tooltip.callbacks.title([{ dataIndex: 0 }]), "Central Meet 1");
  assert.equal(bar.options.plugins.tooltip.callbacks.footer([{ dataIndex: 0 }]), "1 scored qualification match");
  assert.equal(bar.data.datasets[0].data[0], result.avgScore);
});

test("reports invalid API response shapes and missing scores explicitly", async () => {
  for (const [path, data, message] of [
    ["/rest/v1/teams/21592/events/2026", {}, /invalid team event list/],
    ["/rest/v1/events/2026/ILPE1", {}, /invalid event details/],
    ["/rest/v1/events/2026/ILPE1/matches", {}, /invalid matches/],
    ["/rest/v1/events/2026/ILPE1/matches", [scoredMatch({ scores: { red: {}, blue: {} } })], /invalid scores/]
  ]) {
    const responses = eventResponses([]);
    responses[path] = { data };
    const stats = loadStatistics(responses);
    await assert.rejects(stats.computeTeamStats(21592), message);
  }
});

test("shows schedule failure when the event API fails", async () => {
  const responses = eventResponses([]);
  responses["/rest/v1/teams/21592/events/2026"] = { status: 503 };
  const stats = loadStatistics(responses);
  await stats.fetchTelemetry();
  assert.match(stats.elements.get("stats-status").textContent, /Unable to load/);
  assert.match(stats.elements.get("schedule-status").textContent, /Unable to load/);
});

test("handles a season with no registered events", async () => {
  const stats = loadStatistics({ "/rest/v1/teams/21592/events/2026": { data: [] } });
  await stats.fetchTelemetry();
  assert.equal(stats.elements.get("avg-score-card").textContent, "N/A");
  assert.match(stats.elements.get("stats-status").textContent, /no scored qualification/);
  assert.match(stats.elements.get("schedule-status").textContent, /No upcoming/);
});

test("ranks the league by ranking points over a team's best 10 matches, counting missing ones as 0", () => {
  const score = (totalPoints, extra = {}) => ({ totalPoints, totalPointsNp: totalPoints, autoPoints: 0, tips: 0, ...extra });
  const match = (red, blue, redScore, blueScore) => ({
    hasBeenPlayed: true, tournamentLevel: "Quals",
    scores: { red: redScore, blue: blueScore },
    teams: [{ teamNumber: red, alliance: "Red" }, { teamNumber: blue, alliance: "Blue" }]
  });
  const { rankLeague } = loadStatistics({});
  const times = (n, make) => Array.from({ length: n }, make);

  // 1 wins 10 then loses 5: only the best 10 count. 3 wins every match, but only played 5.
  const matches = [
    ...times(10, () => match(1, 2, score(50), score(40))),
    ...times(5, () => match(1, 2, score(10), score(20))),
    ...times(5, () => match(3, 4, score(200), score(5)))
  ];
  assert.deepEqual(Array.from(rankLeague(matches)), [1, 3, 2, 4]);

  // a bonus ranking point beats a higher score, and a surrogate match counts for nobody but its partner
  const bonus = match(5, 6, score(30, { swarmRp: true }), score(20));
  const plain = match(7, 8, score(90), score(20));
  assert.deepEqual(Array.from(rankLeague([plain, bonus])).slice(0, 2), [5, 7]);
  const surrogate = match(9, 10, score(90), score(20));
  surrogate.teams[0].surrogate = true;
  assert.equal(rankLeague([surrogate])[0], 10);
});
