import test from "node:test";
import assert from "node:assert/strict";
import { generateRRSchedule, leagueProgress, computeStandings, effectivePlayoffSize, matchResult, matchDeadline, nextPlayoffSlot, headToHead, S1_PLAYOFFS, PLAYOFF_SIZE_OPTIONS } from "../src/data/league.js";

const P = n => Array.from({ length: n }, (_, i) => "P" + (i + 1));
function start(n, o = {}) {
  const lg = { id: "L", status: "active", players: P(n), ...o };
  const sched = generateRRSchedule(lg.players, o.scheduleType);
  lg.totalRounds = sched.length;
  const ms = sched.flatMap((wk, r) => wk.map(([a, b], i) => ({ id: `r${r}_${i}`, leagueId: "L", round: r + 1, matchNum: i, roundType: "regular", player1: a, player2: b, status: "pending", p1Total: null, p2Total: null })));
  return { lg, ms };
}
function apply(st) {
  let n = 0, p;
  while ((p = leagueProgress(st.lg, st.ms))) {
    assert.ok(++n < 10, "progression must settle, not loop");
    st.ms.push(...p.create.map(m => ({ ...m })));
    p.slots.forEach(s => Object.assign(st.ms.find(m => m.id === s.id), s.patch));
    if (p.status) st.lg.status = p.status;
    if (p.champion) st.champion = p.champion;
  }
}
const play = (m, t1, t2) => { Object.assign(m, { p1Total: t1, p2Total: t2, p1Par: 72, p2Par: 72, status: "complete" }); Object.assign(m, matchResult(m, false)); };
const strength = p => 60 + Number(p.slice(1)); // P1 best
const finish = st => {
  for (let i = 0; i < 400 && st.lg.status !== "complete"; i++) {
    const m = st.ms.find(x => x.status !== "complete" && x.player1 && x.player2);
    assert.ok(m, `stuck in ${st.lg.status}`);
    play(m, strength(m.player1), strength(m.player2));
    apply(st);
  }
};

test("every league size and playoff option plays through to a champion", () => {
  for (let n = 3; n <= 12; n++) for (const ov of [null, ...PLAYOFF_SIZE_OPTIONS]) for (const scheduleType of ["single", "double"]) {
    const st = start(n, { playoffSizeOverride: ov, scheduleType });
    finish(st);
    const po = st.ms.filter(m => m.roundType !== "regular");
    assert.equal(st.champion, "P1", `${n}p ps=${ov} ${scheduleType}`);
    const ps = effectivePlayoffSize(st.lg);
    assert.equal(po.length, ps ? ps - 1 : 0);
    po.forEach(m => assert.ok(m.player1 && m.player2 && m.player1 !== m.player2));
    assert.equal(new Set(po.flatMap(m => [m.player1, m.player2])).size, ps, "exactly the qualifiers play");
  }
});

test("random seasons with ties, forfeits, removals and subs always finish", () => {
  let seed = 7; const rnd = k => (seed = (seed * 16807) % 2147483647) % k;
  for (let g = 0; g < 400; g++) {
    const st = start(3 + rnd(10), { playoffSizeOverride: [null, 0, 2, 4, 8][rnd(5)] });
    for (let i = 0; i < 400 && st.lg.status !== "complete"; i++) {
      if (st.lg.status === "active" && rnd(25) === 0 && st.lg.players.length > 3) {
        const gone = st.lg.players[rnd(st.lg.players.length)];
        if (rnd(2)) { // removed
          st.lg.players = st.lg.players.filter(p => p !== gone);
          const policy = rnd(2);
          st.ms.filter(m => m.status !== "complete" && [m.player1, m.player2].includes(gone)).forEach(m => {
            if (policy) Object.assign(m, { status: "complete", winner: m.player1 === gone ? m.player2 : m.player1, forfeit: true });
            else st.ms.splice(st.ms.indexOf(m), 1);
          });
        } else { // subbed
          const sub = "S" + i;
          st.lg.players = st.lg.players.map(p => p === gone ? sub : p);
          st.ms.filter(m => m.status !== "complete").forEach(m => { if (m.player1 === gone) m.player1 = sub; if (m.player2 === gone) m.player2 = sub; });
        }
        apply(st); continue;
      }
      const m = st.ms.find(x => x.status !== "complete" && x.player1 && x.player2);
      assert.ok(m, "stuck");
      if (m.roundType === "regular" && rnd(10) === 0) Object.assign(m, { status: "complete", winner: null, doubleForfeit: true, forfeit: true });
      else play(m, 66 + rnd(6), 66 + rnd(6));
      apply(st);
      if (m.winner === "Tie" && m.roundType !== "regular") {
        assert.equal(st.lg.status, "playoffs", "a tied playoff match holds the bracket");
        m.winner = m.player1; m.suddenDeath = true; apply(st);
      }
    }
    assert.equal(st.lg.status, "complete");
    assert.ok(st.champion);
  }
});

test("resetting or flipping a playoff match updates the next round until it starts", () => {
  const st = start(6);
  while (st.lg.status === "active") { const m = st.ms.find(x => x.status !== "complete"); play(m, strength(m.player1), strength(m.player2)); apply(st); }
  const sf = st.ms.find(m => m.roundType === "SF" && m.matchNum === 1), f = st.ms.find(m => m.roundType === "F");
  play(sf, 60, 70); apply(st); assert.equal(f.player1, sf.player1);
  play(sf, 70, 60); apply(st); assert.equal(f.player1, sf.player2);
  Object.assign(sf, { status: "pending", winner: null }); apply(st); assert.equal(f.player1, null);
  play(sf, 60, 70); apply(st); f.p1Total = 65; sf.winner = sf.player2; apply(st);
  assert.equal(f.player1, sf.player1, "a final already under way is left alone");
});

test("standings keep results against someone who left", () => {
  const ms = [{ status: "complete", roundType: "regular", player1: "A", player2: "Gone", winner: "A", p1Total: 70, p2Total: 80, p1Par: 72, p2Par: 72 },
    { status: "complete", roundType: "regular", player1: "B", player2: "A", winner: "B", forfeit: true }];
  const [x, y] = computeStandings(["A", "B"], ms);
  const a = [x, y].find(s => s.player === "A");
  assert.deepEqual([a.pts, a.w, a.l, a.avg, a.diff], [2, 1, 1, 70, -2]);
});

test("handicaps decide the winner without floating point noise", () => {
  const r = matchResult({ player1: "A", player2: "B", p1Total: 70, p2Total: 80 }, true, -5.3, 10.1);
  assert.deepEqual(r, { p1Adj: 75.3, p2Adj: 69.9, handicapApplied: true, winner: "B", margin: 5.4 });
  assert.equal(matchResult({ player1: "A", player2: "B", p1Total: 70, p2Total: 70 }, false).winner, "Tie");
});

test("deadlines", () => {
  const D = 86400000, lg = { weeklyDeadlineDays: 7, startedAt: 1000 };
  assert.equal(matchDeadline(lg, { roundType: "regular", round: 2 }), 1000 + 14 * D);
  assert.equal(matchDeadline(lg, { roundType: "regular", round: 99, catchUp: true }), null);
  assert.equal(matchDeadline(lg, { roundType: "regular", round: 1, deadlineOverride: 5 }), 5);
  assert.equal(matchDeadline(lg, { roundType: "SF", round: 9 }), null);
  assert.equal(matchDeadline({ startedAt: 1 }, { roundType: "regular", round: 1 }), null);
});

test("season 1 final and head-to-head", () => {
  const f = S1_PLAYOFFS.find(g => g[4] === "F");
  assert.equal(f[9], "Jeff Gurrister"); assert.equal(f[6] - f[8], f[10]);
  const j = headToHead("Jeff Gurrister", []).find(o => o.opp === "Jimmie Perkins");
  assert.deepEqual([j.w, j.l, j.t], [1, 1, 0]);
  assert.equal(nextPlayoffSlot({ roundType: "F", matchNum: 1 }, 4), null);
});
