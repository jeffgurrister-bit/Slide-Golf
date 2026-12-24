// ─── SEASON 1 LEAGUE DATA ───────────────────────────────
export const S1_STANDINGS=[{r:1,seed:1,p:"Ryan Hangartner",pts:12,gp:6,w:6,l:0,t:0,tAdj:-23,aAdj:-4,aScr:68,tScr:405},{r:2,seed:2,p:"Jimmie Perkins",pts:11,gp:7,w:5,l:1,t:1,tAdj:-40,aAdj:-6,aScr:66,tScr:462},{r:3,seed:3,p:"Josh Baker",pts:8,gp:7,w:4,l:3,t:0,tAdj:-36,aAdj:-5,aScr:66,tScr:462},{r:4,seed:4,p:"Jeff Gurrister",pts:8,gp:7,w:4,l:3,t:0,tAdj:-29,aAdj:-4,aScr:70,tScr:493},{r:5,seed:5,p:"Tyler Shane",pts:8,gp:7,w:4,l:3,t:0,tAdj:26,aAdj:4,aScr:86,tScr:600},{r:6,seed:6,p:"Jon Basorka",pts:8,gp:7,w:4,l:3,t:0,tAdj:29,aAdj:4,aScr:86,tScr:599},{r:7,seed:7,p:"Jacob Schmiegelt",pts:4,gp:7,w:2,l:5,t:0,tAdj:2,aAdj:0,aScr:76,tScr:529},{r:8,seed:0,p:"Danny Zagorski",pts:3,gp:6,w:1,l:4,t:1,tAdj:-3,aAdj:-1,aScr:74,tScr:441},{r:9,seed:0,p:"Kevin Koerner",pts:2,gp:6,w:1,l:5,t:0,tAdj:50,aAdj:8,aScr:90,tScr:540},{r:10,seed:0,p:"Kevin Papiernik",pts:2,gp:6,w:1,l:5,t:0,tAdj:71,aAdj:12,aScr:94,tScr:563}];
export const S1_RESULTS=[[1,1,1,"Maitland Palms","Danny Zagorski",70,"Jimmie Perkins",70,"Tie",0],[2,1,1,"Maitland Palms","Josh Baker",71,"Kevin Papiernik",94,"Josh Baker",-23],[3,1,1,"Maitland Palms","Tyler Shane",91,"Jon Basorka",88,"Jon Basorka",-3],[4,1,1,"Maitland Palms","Kevin Koerner",90,"Jacob Schmiegelt",75,"Jacob Schmiegelt",-15],[5,1,1,"Maitland Palms","Ryan Hangartner",69,"Jeff Gurrister",76,"Ryan Hangartner",-7],[6,1,2,"Nebraska","Danny Zagorski",75,"Kevin Papiernik",90,"Danny Zagorski",-15],[7,1,2,"Nebraska","Jimmie Perkins",71,"Jon Basorka",92,"Jimmie Perkins",-21],[8,1,2,"Nebraska","Josh Baker",67,"Jacob Schmiegelt",77,"Josh Baker",-10],[9,1,2,"Nebraska","Tyler Shane",92,"Jeff Gurrister",75,"Jeff Gurrister",-17],[10,1,2,"Nebraska","Kevin Koerner",92,"Ryan Hangartner",70,"Ryan Hangartner",-22],[11,2,3,"Lanfear Oaks","Danny Zagorski",75,"Jon Basorka",88,"Jon Basorka",-4],[12,2,3,"Lanfear Oaks","Kevin Papiernik",89,"Jacob Schmiegelt",79,"Kevin Papiernik",-6],[13,2,3,"Lanfear Oaks","Jimmie Perkins",66,"Jeff Gurrister",74,"Jimmie Perkins",-3],[14,2,3,"Lanfear Oaks","Josh Baker",66,"Ryan Hangartner",66,"Ryan Hangartner",-1],[15,2,3,"Lanfear Oaks","Tyler Shane",84,"Kevin Koerner",89,"Tyler Shane",-6],[16,2,4,"Orland National","Danny Zagorski",76,"Jacob Schmiegelt",66,"Jacob Schmiegelt",-13],[17,2,4,"Orland National","Jon Basorka",75,"Jeff Gurrister",68,"Jon Basorka",-7],[18,2,4,"Orland National","Kevin Papiernik",95,"Ryan Hangartner",67,"Ryan Hangartner",-6],[19,2,4,"Orland National","Jimmie Perkins",62,"Kevin Koerner",90,"Jimmie Perkins",-8],[20,2,4,"Orland National","Josh Baker",62,"Tyler Shane",83,"Tyler Shane",-2],[21,3,5,"Nebraska","Danny Zagorski",73,"Jeff Gurrister",68,"Jeff Gurrister",-5],[22,3,5,"Nebraska","Jacob Schmiegelt",86,"Ryan Hangartner",67,"Ryan Hangartner",-14],[23,3,5,"Nebraska","Jon Basorka",92,"Kevin Koerner",90,"Kevin Koerner",-2],[24,3,5,"Nebraska","Kevin Papiernik",96,"Tyler Shane",91,"Tyler Shane",-5],[25,3,5,"Nebraska","Jimmie Perkins",66,"Josh Baker",62,"Josh Baker",-4],[26,3,6,"Maitland Palms","Danny Zagorski",72,"Ryan Hangartner",66,"Ryan Hangartner",-1],[27,3,6,"Maitland Palms","Jeff Gurrister",70,"Kevin Koerner",89,"Jeff Gurrister",-14],[28,3,6,"Maitland Palms","Jacob Schmiegelt",74,"Tyler Shane",77,"Tyler Shane",-2],[29,3,6,"Maitland Palms","Jon Basorka",85,"Josh Baker",64,"Josh Baker",-11],[30,3,6,"Maitland Palms","Kevin Papiernik",99,"Jimmie Perkins",64,"Jimmie Perkins",-25]];
export const S1_PLAYOFFS=[
  [31,4,7,"Lanfear Oaks","QF","Tyler Shane",82,"Jeff Gurrister",62,"Jeff Gurrister",-10],
  [32,4,7,"Lanfear Oaks","QF","Jimmie Perkins",63,"Jacob Schmiegelt",72,"Jimmie Perkins",-4],
  [33,4,7,"Lanfear Oaks","QF","Josh Baker",70,"Jon Basorka",79,"Jon Basorka",-1],
  [34,5,8,"Maitland Palms","SF","Ryan Hangartner",66,"Jeff Gurrister",64,"Jeff Gurrister",-2],
  [35,5,8,"Maitland Palms","SF","Jimmie Perkins",69,"Jon Basorka",81,"Jimmie Perkins",-12],
  [36,6,9,"Nebraska","F","Jeff Gurrister",62,"Jimmie Perkins",67,"Jeff Gurrister",-5]
];

// ─── LEAGUE FORMAT OPTIONS ──────────────────────────────
export const LEAGUE_FORMATS = {
  3: { name: "3-Player Showdown", playoffSize: 2, desc: "Round-robin → Championship Final" },
  4: { name: "4-Player Showdown", playoffSize: 2, desc: "Full round-robin → Championship Final" },
  5: { name: "5-Player Classic", playoffSize: 4, desc: "Full round-robin → Top 4 playoffs" },
  6: { name: "6-Player League", playoffSize: 4, desc: "Full round-robin → Top 4 playoffs" },
  7: { name: "7-Player Challenge", playoffSize: 4, desc: "Full round-robin → Top 4 playoffs" },
  8: { name: "8-Player Tournament", playoffSize: 4, desc: "Full round-robin → Top 4 playoffs" },
  9: { name: "9-Player Series", playoffSize: 6, desc: "Round-robin → Top 6 playoffs (1-2 seeds bye)" },
  10: { name: "10-Player League", playoffSize: 7, desc: "Round-robin → Top 7 playoffs (#1 seed bye)" },
  11: { name: "11-Player Series", playoffSize: 8, desc: "Round-robin → Top 8 playoffs" },
  12: { name: "12-Player Tournament", playoffSize: 8, desc: "Round-robin → Top 8 playoffs" },
};
export const MIN_LEAGUE_PLAYERS = 3;
export const MAX_LEAGUE_PLAYERS = 12;
// Allowed playoff size overrides. 0 = no playoffs, league ends after RR.
export const PLAYOFF_SIZE_OPTIONS = [0, 2, 4, 8];
// Returns the effective playoff size for a league. If override is null/undefined,
// uses the format default. If override is 0, no playoffs. Always clamped to a
// bracket the current player count can actually fill (so "Top 8" in a 5-player
// league becomes a Top 4, not a bracket with empty seats).
const BRACKET_SIZES = [8, 7, 6, 4, 2];
export function effectivePlayoffSize(league) {
  const n = league.players?.length || 0;
  const want = league.playoffSizeOverride != null ? league.playoffSizeOverride : (LEAGUE_FORMATS[n]?.playoffSize ?? 2);
  if (want === 0) return 0;
  return BRACKET_SIZES.find(x => x <= Math.min(want, n)) || 0;
}

// ─── PLAYOFF BRACKET BUILDER ────────────────────────────
// Returns an array of leagueMatches doc shapes (without createdAt) for the
// post-regular-season bracket. Caller is responsible for the actual addDoc
// calls and timestamping.
//
// `playoffSize` overrides fmt.playoffSize when provided (lets the creator
// pick a non-default bracket like "no playoffs" or "top 2"). championshipCourse
// is written onto the F match if set; other matches stay null and rely on
// course-of-the-week or free-pick.
export function buildPlayoffMatches(leagueId, totalRounds, sortedSeeds, fmt, opts = {}) {
  const ps = opts.playoffSize != null ? opts.playoffSize : fmt.playoffSize;
  const championshipCourse = opts.championshipCourse || null;
  if (ps === 0) return []; // No playoffs.
  const stub = { leagueId, course: null, p1Total: null, p2Total: null, p1Par: null, p2Par: null, p1Scores: null, p2Scores: null, winner: null, margin: null, status: "pending" };
  const seed = i => sortedSeeds[i]?.player || null;
  const finalStub = { ...stub, course: championshipCourse };
  const matches = [];
  if (ps <= 2) {
    matches.push({ ...finalStub, round: totalRounds + 1, matchNum: 1, roundType: "F", player1: seed(0), player2: seed(1) });
  } else if (ps <= 4) {
    matches.push({ ...stub, round: totalRounds + 1, matchNum: 1, roundType: "SF", player1: seed(0), player2: seed(3) });
    matches.push({ ...stub, round: totalRounds + 1, matchNum: 2, roundType: "SF", player1: seed(1), player2: seed(2) });
    matches.push({ ...finalStub, round: totalRounds + 2, matchNum: 1, roundType: "F", player1: null, player2: null });
  } else if (ps <= 7) {
    const qfPairs = ps >= 7
      ? [[seed(4), seed(3)], [seed(1), seed(6)], [seed(2), seed(5)]]
      : [[seed(2), seed(5)], [seed(3), seed(4)]];
    qfPairs.forEach((pair, i) => matches.push({ ...stub, round: totalRounds + 1, matchNum: i + 1, roundType: "QF", player1: pair[0], player2: pair[1] }));
    matches.push({ ...stub, round: totalRounds + 2, matchNum: 1, roundType: "SF", player1: seed(0), player2: null });
    matches.push({ ...stub, round: totalRounds + 2, matchNum: 2, roundType: "SF", player1: ps >= 7 ? null : seed(1), player2: null });
    matches.push({ ...finalStub, round: totalRounds + 3, matchNum: 1, roundType: "F", player1: null, player2: null });
  } else {
    // ps === 8: full QF→SF→F bracket, no byes
    const qfPairs = [[seed(0), seed(7)], [seed(3), seed(4)], [seed(1), seed(6)], [seed(2), seed(5)]];
    qfPairs.forEach((pair, i) => matches.push({ ...stub, round: totalRounds + 1, matchNum: i + 1, roundType: "QF", player1: pair[0], player2: pair[1] }));
    matches.push({ ...stub, round: totalRounds + 2, matchNum: 1, roundType: "SF", player1: null, player2: null });
    matches.push({ ...stub, round: totalRounds + 2, matchNum: 2, roundType: "SF", player1: null, player2: null });
    matches.push({ ...finalStub, round: totalRounds + 3, matchNum: 1, roundType: "F", player1: null, player2: null });
  }
  return matches;
}

// Returns the next-round slot a completing playoff match's winner should
// advance into, or null if there's nowhere to go. The geometry depends on
// the league's effective playoff size:
//   ps==2: just F, no advancement.
//   ps==4: SF1→F.player1, SF2→F.player2.
//   ps==6: QF1→SF1.player2 (seed 0 already in p1), QF2→SF2.player2 (seed 1 in p1).
//   ps==7: QF1→SF1.player2 (seed 0 in p1), QF2→SF2.player1, QF3→SF2.player2.
//   ps==8: QF1,2→SF1.player1/2; QF3,4→SF2.player1/2; SF1→F.p1, SF2→F.p2.
export function nextPlayoffSlot(match, playoffSize) {
  if (!match || match.roundType === "regular" || match.roundType === "F") return null;
  const ps = playoffSize;
  if (match.roundType === "SF") {
    return { roundType: "F", matchNum: 1, slot: match.matchNum === 1 ? "player1" : "player2" };
  }
  if (match.roundType === "QF") {
    if (ps === 8) {
      const sfNum = match.matchNum <= 2 ? 1 : 2;
      const slot = match.matchNum % 2 === 1 ? "player1" : "player2";
      return { roundType: "SF", matchNum: sfNum, slot };
    }
    if (ps === 7) {
      if (match.matchNum === 1) return { roundType: "SF", matchNum: 1, slot: "player2" };
      if (match.matchNum === 2) return { roundType: "SF", matchNum: 2, slot: "player1" };
      if (match.matchNum === 3) return { roundType: "SF", matchNum: 2, slot: "player2" };
    }
    if (ps === 6) {
      if (match.matchNum === 1) return { roundType: "SF", matchNum: 1, slot: "player2" };
      if (match.matchNum === 2) return { roundType: "SF", matchNum: 2, slot: "player2" };
    }
  }
  return null;
}

// ─── ROUND ROBIN SCHEDULE GENERATOR ────────────────────
// Standard circle method. Returns N-1 rounds (or N for odd N, with byes).
// scheduleType "double" runs the schedule twice, so each pair plays each other
// twice. "single" (default) is the classic round-robin.
export function generateRRSchedule(players, scheduleType = "single") {
  const list = [...players];
  if (list.length % 2 !== 0) list.push("__BYE__");
  const total = list.length;
  const single = [];
  for (let r = 0; r < total - 1; r++) {
    const rm = [];
    for (let i = 0; i < total / 2; i++) {
      const p1 = list[i], p2 = list[total - 1 - i];
      if (p1 !== "__BYE__" && p2 !== "__BYE__") rm.push([p1, p2]);
    }
    single.push(rm);
    const last = list.pop();
    list.splice(1, 0, last);
  }
  return scheduleType === "double" ? [...single, ...single] : single;
}

// ─── COMPUTE STANDINGS ─────────────────────────────────
// Sort tiebreakers: (1) points desc, (2) diff vs par asc, (3) head-to-head
// record between the tied pair, (4) total score asc, (5) name asc.
// Results against someone who has since left the league still count for the
// player who stayed. Forfeits without a card count in W/L but not in scoring.
const r1 = v => Math.round(v * 10) / 10;
export function computeStandings(players, matches) {
  const stats = {};
  const h2h = {}; // h2h[a][b] = wins by a over b
  (players || []).forEach(p => {
    stats[p] = { player: p, pts: 0, w: 0, l: 0, t: 0, gp: 0, scored: 0, totalScore: 0, totalPar: 0 };
    h2h[p] = {};
  });
  matches.forEach(m => {
    if (m.status !== "complete" || m.roundType !== "regular") return;
    [["player1", "player2", "p1"], ["player2", "player1", "p2"]].forEach(([mine, theirs, k]) => {
      const me = m[mine], opp = m[theirs], s = stats[me];
      if (!s) return;
      s.gp++;
      if (m[k + "Total"] != null) {
        // Adjusted totals when handicap scoring applied, so +/- reflects the
        // same number that decided the winner.
        s.scored++;
        s.totalScore += m.handicapApplied && m[k + "Adj"] != null ? m[k + "Adj"] : m[k + "Total"];
        s.totalPar += m[k + "Par"] || 0;
      }
      if (m.winner === "Tie") { s.pts++; s.t++; }
      else if (m.winner === me) { s.pts += 2; s.w++; h2h[me][opp] = (h2h[me][opp] || 0) + 1; }
      else s.l++; // lost, or a double forfeit (both no-showed: no points, a loss each)
    });
  });
  return Object.values(stats)
    .map(s => ({ ...s, totalScore: r1(s.totalScore), diff: r1(s.totalScore - s.totalPar), avg: s.scored ? r1(s.totalScore / s.scored) : 0 }))
    .sort((a, b) => {
      if (b.pts !== a.pts) return b.pts - a.pts;
      if (a.diff !== b.diff) return a.diff - b.diff;
      const aOverB = (h2h[a.player]?.[b.player] || 0) - (h2h[b.player]?.[a.player] || 0);
      if (aOverB !== 0) return -aOverB; // more wins → lower index
      if (a.totalScore !== b.totalScore) return a.totalScore - b.totalScore;
      return a.player.localeCompare(b.player);
    });
}

// ─── MATCH RESULT ──────────────────────────────────────
// Fields to write when both totals are in. h1/h2 are the players' league
// handicaps (null = none). Shared by saving a round and editing one so the
// two can never disagree.
export function matchResult(m, useHcp, h1, h2) {
  const a1 = useHcp && h1 != null ? r1(m.p1Total - h1) : m.p1Total;
  const a2 = useHcp && h2 != null ? r1(m.p2Total - h2) : m.p2Total;
  const out = useHcp ? { p1Adj: a1, p2Adj: a2, handicapApplied: true } : {};
  out.winner = a1 < a2 ? m.player1 : a2 < a1 ? m.player2 : "Tie";
  out.margin = r1(Math.abs(a1 - a2));
  return out;
}

// Has anything happened in this match yet (a card in, or a decision made)?
export const matchStarted = m => m.status === "complete" || m.p1Total != null || m.p2Total != null;

// When a match auto-forfeits, or null for never. Catch-up matches have made-up
// round numbers past the schedule, so only an explicit extension applies.
const DAY = 86_400_000;
export function matchDeadline(lg, m) {
  if (!lg.weeklyDeadlineDays || !lg.startedAt || m.roundType !== "regular") return null;
  if (m.deadlineOverride) return m.deadlineOverride;
  if (m.catchUp) return null;
  return lg.startedAt + (m.round - 1) * 7 * DAY + lg.weeklyDeadlineDays * DAY;
}

// ─── LEAGUE PROGRESSION ────────────────────────────────
// Given a league and all its matches, returns what has to be written next, or
// null if nothing does:
//   { create: [match docs with ids], slots: [{id, patch}], status, champion }
// Pure and idempotent: App runs it on every snapshot, so a season can never
// get stuck because one phone went offline half way through an update.
export const playoffMatchId = (leagueId, m) => `${leagueId}_po_${m.roundType}${m.matchNum}`;
export function leagueProgress(lg, matches) {
  const out = { create: [], slots: [], status: null, champion: null };
  if (lg.status === "active") {
    const reg = matches.filter(m => m.roundType === "regular");
    if (!reg.length || !reg.every(m => m.status === "complete")) return null;
    if (matches.length > reg.length) return { ...out, status: "playoffs" };
    const seeds = computeStandings(lg.players, reg);
    const ps = effectivePlayoffSize(lg);
    if (ps === 0) return { ...out, status: "complete", champion: seeds[0]?.player || null };
    const lastRound = Math.max(lg.totalRounds || 0, ...reg.map(m => m.round || 0));
    out.create = buildPlayoffMatches(lg.id, lastRound, seeds.slice(0, ps), null, { playoffSize: ps, championshipCourse: lg.championshipCourse })
      .map(m => ({ ...m, id: playoffMatchId(lg.id, m) }));
    return { ...out, status: "playoffs" };
  }
  if (lg.status !== "playoffs") return null;
  const ps = effectivePlayoffSize(lg);
  matches.forEach(m => {
    const slot = nextPlayoffSlot(m, ps);
    if (!slot) return;
    const next = matches.find(x => x.roundType === slot.roundType && x.matchNum === slot.matchNum);
    if (!next || matchStarted(next)) return;
    // Winner goes through; an undecided (or reset) match leaves the seat open.
    const who = m.status === "complete" && m.winner && m.winner !== "Tie" ? m.winner : null;
    if ((next[slot.slot] || null) !== who) out.slots.push({ id: next.id, patch: { [slot.slot]: who } });
  });
  const final = matches.find(m => m.roundType === "F");
  if (final?.status === "complete" && final.winner && final.winner !== "Tie") { out.status = "complete"; out.champion = final.winner; }
  return out.status || out.slots.length ? out : null;
}

// ─── HEAD-TO-HEAD ──────────────────────────────────────
// Every league result for one player grouped by opponent, Season 1 included.
export function headToHead(player, matches) {
  const rec = {};
  const add = (a, b, winner) => {
    if (a !== player && b !== player) return;
    const opp = a === player ? b : a;
    const o = rec[opp] = rec[opp] || { opp, w: 0, l: 0, t: 0 };
    if (winner === "Tie") o.t++; else if (winner === player) o.w++; else o.l++;
  };
  S1_RESULTS.forEach(g => add(g[4], g[6], g[8]));
  S1_PLAYOFFS.forEach(g => g[9] && add(g[5], g[7], g[9]));
  (matches || []).forEach(m => { if (m.status === "complete" && m.player1 && m.player2) add(m.player1, m.player2, m.winner); });
  return Object.values(rec).sort((a, b) => (b.w + b.l + b.t) - (a.w + a.l + a.t) || b.w - a.w || a.opp.localeCompare(b.opp));
}
