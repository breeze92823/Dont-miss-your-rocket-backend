import assert from "assert";

import { AWARDS_MAX, COINS_MAX, FLIGHTS_MAX, PLANETS_MAX, PLAY_MIN_MAX, RARITY_MAX, SKIPS_MAX, STAT_MAX } from "../src/constants.js";
import { sanitizeProgress } from "../src/sanitize.js";

describe("sanitizeProgress", () => {
  it("rejects non-objects and bounds numbers", () => {
    assert.strictEqual(sanitizeProgress(null), null);
    assert.strictEqual(sanitizeProgress([1]), null);
    const out = sanitizeProgress({ coins: 1e40, flights: 2.7, dest: -2, hack: "x", trophies: 5 })!;
    assert.strictEqual(out.coins, COINS_MAX);
    assert.strictEqual(out.flights, 2);
    assert.strictEqual(out.dest, 0);
    assert.ok(!("hack" in out));
    assert.ok(!("trophies" in out), "fields of other games are dropped");
    assert.strictEqual(sanitizeProgress({ flights: 1e20 })!.flights, FLIGHTS_MAX);
  });

  it("keeps the rocket game's skips, play time, stats and awards, bounded", () => {
    const good = {
      freeSkips: 3,
      skipAlls: 1,
      playMin: 42.37,
      stats: { launches: 7, checkins: 9, sabotages: 2, best: 3, coinsEarned: 1234, planets: ["featheria", "dusty"] },
      awards: ["firstCheckin", "firstLaunch"],
    };
    const out = sanitizeProgress(good)!;
    assert.strictEqual(out.freeSkips, 3);
    assert.strictEqual(out.skipAlls, 1);
    assert.strictEqual(out.playMin, 42.3);
    assert.deepStrictEqual(out.stats, good.stats);
    assert.deepStrictEqual(out.awards, good.awards);

    const bad = sanitizeProgress({
      freeSkips: -4,
      skipAlls: 1e30,
      playMin: 1e30,
      stats: {
        launches: 1e30,
        checkins: "9",
        sabotages: 2.9,
        best: 99,
        coinsEarned: Infinity,
        planets: ["ok", "ok", 5, "<script>", ...Array.from({ length: 50 }, (_, i) => `p${i}`)],
        hack: 1,
      },
      awards: ["rich", "rich", null, "x".repeat(40), ...Array.from({ length: 50 }, (_, i) => `a${i}`)],
    })!;
    assert.strictEqual(bad.freeSkips, 0);
    assert.strictEqual(bad.skipAlls, SKIPS_MAX);
    assert.strictEqual(bad.playMin, PLAY_MIN_MAX);
    const st = bad.stats!;
    assert.strictEqual(st.launches, STAT_MAX);
    assert.strictEqual(st.checkins, 0, "a non-number counter is reset");
    assert.strictEqual(st.sabotages, 2);
    assert.strictEqual(st.best, RARITY_MAX);
    assert.strictEqual(st.coinsEarned, 0);
    assert.strictEqual(st.planets.length, PLANETS_MAX);
    assert.deepStrictEqual(st.planets.slice(0, 2), ["ok", "p0"], "deduped, junk ids dropped");
    assert.ok(!("hack" in st));
    assert.strictEqual(bad.awards!.length, AWARDS_MAX);
    assert.deepStrictEqual(bad.awards!.slice(0, 2), ["rich", "a0"]);

    const none = sanitizeProgress({ freeSkips: "5", playMin: NaN, stats: [1, 2], awards: "rich" })!;
    assert.ok(!("freeSkips" in none) && !("playMin" in none) && !("stats" in none));
    assert.deepStrictEqual(none.awards, []);
  });

  it("keeps Canteen / Training Room progress, bounded", () => {
    const out = sanitizeProgress({
      stats: { pukes: 3.9, reps: -4, bites: "lots", strength: 1e12 },
      rooms: { gear: ["dumbbell", "bag", "<script>"], pukes: ["classic"], puke: "galaxy", weight: 7, quests: { day: 20500, ids: ["puke1"], base: { pukes: 2, "bad key!": 1 }, done: [] } },
    })!;
    assert.strictEqual(out.stats!.pukes, 3);
    assert.strictEqual(out.stats!.reps, 0);
    assert.ok(!("bites" in out.stats!));
    assert.strictEqual(out.stats!.strength, STAT_MAX);
    assert.deepStrictEqual(out.rooms!.gear, ["dumbbell", "bag"]);
    assert.strictEqual(out.rooms!.puke, "galaxy");
    assert.strictEqual(out.rooms!.weight, 1);
    assert.deepStrictEqual(out.rooms!.quests.base, { pukes: 2 });
    assert.ok(!("rooms" in sanitizeProgress({ rooms: "x" })!));
  });
});
