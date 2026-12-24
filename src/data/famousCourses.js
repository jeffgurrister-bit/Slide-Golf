// ─── FAMOUS COURSES (curated, hand-sourced) ──────────────
// Adding a course is just an entry in COURSE_DATA below — pars + tip
// yardages + handicap ranks for 18 holes. Slide-golf ranges are derived
// from real yardage via the documented yardageToRange() helper.
//
// To add a new course: { id, name, location, level, par, yds, hcp } with par,
// yds (tips) and hcp (stroke index 1-18) as 18 space-separated numbers.
//
// PGA_2026 (32 courses) is also surfaced in the same picker — those have
// hand-curated ranges already and are the source of truth for tour stops.

import { PGA_2026 } from "./pga2026.js";

// ─── RANGE DERIVATION LOGIC ───────────────────────────────
//
// Higher numbers = longer = harder. Tighter spread = harder (less margin).
// The two axes interact: a long hole that's also handicap #1 will be both
// high and tight. An easy short par 4 will be lower and wider.
//
// Yardage → length tier:
//   par 3:  ≤145 → 0 (very short), 145-170 → 1, 170-195 → 2,
//           195-220 → 3, 220+ → 4 (very long)
//   par 4:  ≤340 → 0 (drivable/short), 340-380 → 1, 380-420 → 2,
//           420-460 → 3, 460+ → 4
//   par 5:  ≤510 → 0 (reachable in 2), 510-555 → 1, 555-590 → 2, 590+ → 3
//
// Tier → base slide range:
//   par 3 (always tight, single target): [3,3], [5,5], [6,6], [7,7], [8,8]
//   par 4: [8,10], [10,12], [12,14], [14,15], [15,17]
//   par 5: [14,16], [16,18], [18,19], [19,21]
//
// Handicap rank tightening (par 4/5 only):
//   hcp 1-6  (hardest)  → squeeze spread to 0-1, often pin to high value
//   hcp 7-12 (mid)      → keep base spread
//   hcp 13-18 (easiest) → keep base spread
//
// Course level modifier:
//   Expert → tighten everything one extra notch
//   Hard   → no modifier (default)
//   Medium → loosen by one if room
//   Easy   → loosen by one and shift down slightly
//
// After the tier conversion each course runs a dedup pass to ensure no two
// holes share the same range (the no-duplicate-per-course convention,
// par-3 courses excepted).
export function yardageToRange(par, yards, hcp = 10, level = "Hard") {
  // Tier from yardage.
  let tier;
  if (par === 3) {
    if (yards <= 145) tier = 0;
    else if (yards <= 170) tier = 1;
    else if (yards <= 195) tier = 2;
    else if (yards <= 220) tier = 3;
    else tier = 4;
  } else if (par === 4) {
    if (yards <= 340) tier = 0;
    else if (yards <= 380) tier = 1;
    else if (yards <= 420) tier = 2;
    else if (yards <= 460) tier = 3;
    else tier = 4;
  } else { // par 5
    if (yards <= 510) tier = 0;
    else if (yards <= 555) tier = 1;
    else if (yards <= 590) tier = 2;
    else tier = 3;
  }

  // Base range from tier.
  let lo, hi;
  if (par === 3) {
    const v = [3, 5, 6, 7, 8][tier];
    lo = v; hi = v;
  } else if (par === 4) {
    [lo, hi] = [[8, 10], [10, 12], [12, 14], [14, 15], [15, 17]][tier];
  } else {
    [lo, hi] = [[14, 16], [16, 18], [18, 19], [19, 21]][tier];
  }

  // Course level modifier (par 4/5 only — par 3 stays tight).
  if (par !== 3) {
    if (level === "Expert") {
      // Tighten one notch.
      if (hi > lo) hi = Math.max(lo, hi - 1);
    } else if (level === "Medium") {
      // Loosen one notch.
      hi = hi + 1;
    } else if (level === "Easy") {
      // Loosen one notch and shift down.
      lo = Math.max(2, lo - 1);
      hi = hi + 1;
    }
  }

  // Handicap-based tightening (par 4/5 only).
  if (par !== 3) {
    if (hcp <= 6) {
      // Hardest holes: tighten to single value at the high end of base.
      lo = hi;
    } else if (hcp >= 13) {
      // Easiest holes: keep wider, no change.
    }
    // 7-12: base spread.
  }

  return [lo, hi];
}

// Apply yardageToRange to every hole in a course, then dedup pass to ensure
// no two holes share a range (par-3 courses are exempt — too few options).
function buildHoles(course) {
  const nums = str => str.split(" ").map(Number);
  const par = nums(course.par), yds = nums(course.yds), hcp = course.hcp ? nums(course.hcp) : [];
  const holes = par.map((p, i) => ({
    num: i + 1,
    par: p,
    range: yardageToRange(p, yds[i], hcp[i], course.level),
  }));
  if (course.par3) return holes;
  // Dedup: shift duplicates by ±1 on either end while preserving sanity.
  for (let pass = 0; pass < 30; pass++) {
    const seen = new Set();
    let dirty = false;
    holes.forEach((h) => {
      const k = `${h.range[0]}-${h.range[1]}`;
      if (seen.has(k)) {
        dirty = true;
        outer: for (let dist = 1; dist < 8; dist++) {
          for (let dlo = -dist; dlo <= dist; dlo++) {
            for (let dhi = -dist; dhi <= dist; dhi++) {
              if (Math.abs(dlo) + Math.abs(dhi) !== dist) continue;
              const nl = h.range[0] + dlo;
              const nh = h.range[1] + dhi;
              if (nl < 2 || nh > 23 || nl > nh) continue;
              if (h.par === 3 && nl !== nh) continue;
              const nk = `${nl}-${nh}`;
              if (!seen.has(nk)) {
                h.range = [nl, nh];
                break outer;
              }
            }
          }
        }
      }
      seen.add(`${h.range[0]}-${h.range[1]}`);
    });
    if (!dirty) break;
  }
  return holes;
}

// ─── COURSE DATA ──────────────────────────────────────────
// Cards are published scorecards: par, yards and stroke index in hole order.
// `hcp` is left out where no reliable stroke index was found; those holes use
// yardageToRange's neutral default instead of a guess.
const COURSE_DATA = [
  { id: "cog-hill-4-dubsdread", name: "Cog Hill No. 4 (Dubsdread)", location: "Lemont IL · BMW Championship", level: "Hard",
    par: "4 3 4 4 5 3 4 4 5 4 5 3 4 3 5 4 4 4",
    yds: "458 224 443 462 507 240 431 379 613 383 607 216 480 215 523 456 423 494",
    hcp: "9 17 7 5 3 15 11 13 1 14 2 18 6 16 4 10 12 8" },
  { id: "pinehurst-no-2", name: "Pinehurst No. 2", location: "Pinehurst NC · US Open", level: "Hard", // Blue tees
    par: "4 4 4 4 5 3 4 5 3 5 4 4 4 4 3 5 3 4",
    yds: "393 439 350 474 508 203 393 469 174 580 455 419 375 433 183 513 185 415",
    hcp: "11 3 9 1 15 5 7 17 13 18 8 10 6 2 12 16 14 4" },
  { id: "oakmont", name: "Oakmont Country Club", location: "Oakmont PA · US Open", level: "Expert", // 2025 U.S. Open card
    par: "4 4 4 5 4 3 4 3 4 4 4 5 3 4 4 3 4 4",
    yds: "488 346 462 611 408 200 485 289 472 461 400 632 182 379 507 236 312 502", },
  { id: "bethpage-black", name: "Bethpage Black", location: "Farmingdale NY · US Open / PGA", level: "Hard",
    par: "4 4 3 5 4 4 5 3 4 4 4 4 5 3 4 4 3 4",
    yds: "430 389 230 517 478 408 553 210 460 502 435 516 608 158 484 490 207 411",
    hcp: "7 13 17 1 3 11 9 15 5 8 10 4 6 18 2 12 14 16" },
  { id: "winged-foot-west", name: "Winged Foot (West)", location: "Mamaroneck NY · US Open", level: "Expert",
    par: "4 4 3 4 5 4 3 4 5 3 4 5 3 4 4 5 4 4",
    yds: "451 475 243 461 516 321 167 493 572 194 384 633 219 452 426 490 469 460",
    hcp: "3 9 11 7 5 13 17 1 15 14 12 6 16 10 4 18 2 8" },
  { id: "whistling-straits", name: "Whistling Straits (Straits)", location: "Kohler WI · PGA Championship / Ryder Cup", level: "Hard",
    par: "4 5 3 4 5 4 3 4 4 4 5 3 4 4 4 5 3 4",
    yds: "493 597 188 494 603 409 221 506 442 391 645 163 402 396 503 568 249 520",
    hcp: "15 7 17 1 5 13 9 3 11 12 6 18 14 16 4 10 8 2" },
  { id: "cypress-point", name: "Cypress Point Club", location: "Pebble Beach CA", level: "Hard",
    par: "4 5 3 4 5 5 3 4 4 5 4 4 4 4 3 3 4 4",
    yds: "421 548 162 384 493 518 168 363 292 480 437 404 365 388 143 231 393 346",
    hcp: "5 1 17 7 11 3 15 9 13 16 4 2 14 8 18 6 10 12" },
  { id: "st-andrews-old", name: "St. Andrews (Old Course)", location: "Scotland · The Open", level: "Hard",
    par: "4 4 4 4 5 4 4 3 4 4 3 4 4 5 4 4 4 4",
    yds: "376 453 397 480 568 412 371 175 352 380 174 348 465 614 455 423 495 357", },
  { id: "royal-liverpool", name: "Royal Liverpool (Hoylake)", location: "England · The Open", level: "Hard", // 2023 Open card
    par: "4 4 4 4 5 3 4 4 3 4 4 4 3 4 5 4 3 5",
    yds: "459 453 426 367 520 201 481 436 218 507 392 449 194 454 620 461 136 609", },
  { id: "carnoustie", name: "Carnoustie Golf Links", location: "Scotland · The Open", level: "Expert",
    par: "4 4 4 4 4 5 4 3 4 4 4 4 3 5 4 3 4 4",
    yds: "406 463 358 412 415 578 410 183 478 466 380 479 176 514 472 248 461 499", },
  { id: "royal-lytham", name: "Royal Lytham & St. Annes", location: "England · The Open", level: "Hard",
    par: "3 4 4 4 3 4 5 4 3 4 5 3 4 4 4 4 4 4",
    yds: "206 437 458 393 220 492 592 416 165 386 597 198 343 444 467 333 463 408", },
  { id: "pacific-dunes", name: "Pacific Dunes", location: "Bandon OR", level: "Hard",
    par: "4 4 5 4 3 4 4 4 4 3 3 5 4 3 5 4 3 5",
    yds: "370 368 499 463 199 316 464 400 406 206 148 529 444 145 539 338 208 591",
    hcp: "9 11 7 3 17 13 1 5 15 14 18 6 2 16 10 12 8 4" },
  { id: "bandon-dunes", name: "Bandon Dunes", location: "Bandon OR", level: "Hard",
    par: "4 3 5 4 4 3 4 4 5 4 4 3 5 4 3 4 4 5",
    yds: "386 189 543 410 428 161 383 359 558 362 384 199 553 359 163 363 389 543",
    hcp: "13 15 3 5 1 17 7 11 9 8 2 18 6 16 14 10 12 4" },
  { id: "spyglass-hill", name: "Spyglass Hill", location: "Pebble Beach CA · AT&T Pro-Am", level: "Hard",
    par: "5 4 3 4 3 4 5 4 4 4 5 3 4 5 3 4 4 4",
    yds: "595 349 165 370 197 446 529 399 431 407 528 178 460 560 130 476 325 408",
    hcp: "3 13 17 9 15 7 11 1 5 12 10 16 4 6 18 2 14 8" },
  { id: "royal-county-down", name: "Royal County Down", location: "Northern Ireland", level: "Expert",
    par: "5 4 4 3 4 4 3 4 4 3 4 5 4 3 4 4 4 5",
    yds: "539 444 475 229 440 396 144 429 483 196 442 545 446 212 468 337 433 548",
    hcp: "13 9 3 15 7 11 17 1 5 18 8 16 2 12 4 14 10 6" },
  { id: "fields-ranch-east", name: "Fields Ranch East (PGA Frisco)", location: "Frisco TX · PGA Championship 2027", level: "Hard",
    par: "5 4 5 3 4 4 4 3 4 4 4 4 3 5 4 4 3 5",
    yds: "633 460 609 233 500 534 345 179 477 484 413 497 280 600 358 544 141 576",
    hcp: "9 5 17 11 7 1 13 15 3 8 12 4 10 2 14 6 18 16" },
  { id: "renaissance-club", name: "The Renaissance Club", location: "North Berwick, Scotland · Scottish Open", level: "Hard", // 2026 Scottish Open card
    par: "5 4 3 4 3 4 5 4 3 4 4 5 4 4 3 4 3 4",
    yds: "594 511 204 418 161 488 576 448 218 464 493 600 422 347 147 505 203 483", },
  { id: "silverado-north", name: "Silverado Resort (North)", location: "Napa CA · Sompo Championship", level: "Medium",
    par: "4 3 4 4 5 4 3 4 5 4 3 4 4 4 3 5 4 5",
    yds: "432 193 399 378 536 431 209 344 521 409 174 363 413 389 187 521 355 539",
    hcp: "3 17 7 5 11 1 9 13 15 4 18 16 2 12 10 6 14 8" },
  { id: "liberty-national", name: "Liberty National Golf Club", location: "Jersey City NJ · BMW Championship 2027", level: "Hard",
    par: "4 3 4 3 4 5 4 5 4 5 3 4 5 3 4 4 4 4",
    yds: "398 219 395 193 427 538 484 611 474 513 250 431 563 150 481 325 445 490",
    hcp: "15 17 11 13 5 9 3 1 7 12 8 14 10 18 4 16 6 2" },
];

// PGA tour courses already shipped — surface in same picker so users don't
// have to wait for "tournament of the week" to play Augusta etc.
const pgaAsFamous = PGA_2026.map((p) => ({
  id: "pga-" + p.start,
  name: p.name,
  location: p.tournament,
  level: p.level,
  holes: p.holes,
}));

const newAsFamous = COURSE_DATA.map((c) => ({
  id: c.id,
  name: c.name,
  location: c.location,
  level: c.level,
  holes: buildHoles(c),
}));

// Combined list, deduped by name (PGA wins when there's overlap).
const seenNames = new Set(pgaAsFamous.map((c) => c.name));
export const FAMOUS_COURSES = [
  ...pgaAsFamous,
  ...newAsFamous.filter((c) => !seenNames.has(c.name)),
].sort((a, b) => a.name.localeCompare(b.name));
