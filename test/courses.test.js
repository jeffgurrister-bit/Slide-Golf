import test from "node:test";
import assert from "node:assert/strict";
import { generateCourse } from "../src/utils/generate.js";
import { COURSES } from "../src/data/courses.js";
import { FAMOUS_COURSES } from "../src/data/famousCourses.js";
import { PGA_EVENTS, getPGACourse, getNextPGA } from "../src/data/pga2027.js";

function check(c, { unique = true } = {}) {
  assert.equal(c.holes.length, 18, c.name);
  c.holes.forEach((h, i) => {
    assert.equal(h.num, i + 1);
    assert.ok([3, 4, 5].includes(h.par), c.name);
    assert.ok(h.range[0] >= 2 && h.range[0] <= h.range[1], `${c.name} #${h.num} ${h.range}`);
    assert.ok(h.range[1] <= (h.par - 2) * 9, `${c.name} #${h.num} par ${h.par} can't reach ${h.range}`);
  });
  if (unique) assert.equal(new Set(c.holes.map(h => h.range.join("-"))).size, 18, `${c.name} repeats a range`);
}

test("generated courses are reachable with 18 different ranges", () => {
  for (const d of ["Easy", "Medium", "Hard", "Expert"]) for (let i = 0; i < 3000; i++) check(generateCourse(d));
});
test("built-in, famous and tour courses are all playable", () => {
  COURSES.forEach(c => check(c, { unique: false }));
  FAMOUS_COURSES.forEach(c => check(c));
  PGA_EVENTS.forEach(c => check(c, { unique: false }));
  assert.equal(new Set(FAMOUS_COURSES.map(c => c.name)).size, FAMOUS_COURSES.length);
});
test("2027 tour runs week to week with no gaps or overlaps", () => {
  const ev = PGA_EVENTS.filter(e => e.start > "2027");
  assert.equal(ev.length, 32);
  ev.forEach((e, i) => {
    assert.equal((new Date(e.end) - new Date(e.start)) / 86400000, 6, e.tournament);
    assert.equal(new Date(e.start).getUTCDay(), 1, e.tournament + " starts on a Monday");
    if (i) assert.equal((new Date(e.start) - new Date(ev[i - 1].start)) / 86400000, 7, e.tournament);
  });
  assert.equal(getPGACourse(new Date(2027, 3, 8)).tournament, "The Masters");
  assert.equal(getPGACourse(new Date(2026, 11, 24)), undefined);
  assert.equal(getNextPGA(new Date(2026, 11, 24)).tournament, "The American Express");
});
