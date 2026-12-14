import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { descend, splitCards } from "../../src/descent.js";
import { createRng } from "../../src/random.js";

/**
 * The descent with held-out cards (src/descent.js; codingame and Sami, 14/12/2026): it finds the top of a grid, judges
 * on cards it never tuned on, keeps to its budget, and the held-out cards unmask a tuning that only learnt its cards.
 */
const SEEDS = Array.from({ length: 200 }, (_, i) => 1000 + i);
const GRID = { a: [0, 1, 2, 3, 4], b: [0, 1, 2, 3, 4] };
/** A card's own luck, the same for every setting: what pairing on the same cards takes away. */
const luck = (card) => createRng(card).next() - 0.5;
/** A hill at a = 3, b = 1, plus each card's luck. */
const hill = (setting, cards) => cards.map((card) => luck(card) - (setting.a - 3) ** 2 - (setting.b - 1) ** 2);

/** `measure` recording the cards of each call, in order. */
function recorded(measure) {
  const calls = [];
  return { calls, measure: (setting, cards) => (calls.push({ setting, cards }), measure(setting, cards)) };
}

describe("the descent with held-out cards (src/descent.js)", () => {
  it("climbs to the top of the grid, and judges it against the start on the held-out cards only, after the descent", async () => {
    const { tune, judge } = splitCards(SEEDS);
    const { calls, measure } = recorded(hill);
    const found = await descend({ grid: GRID, measure, tune, judge, start: { a: 0, b: 0 } });
    assert.deepEqual(found.best, { a: 3, b: 1 });
    assert.deepEqual(found.start, { a: 0, b: 0 });
    assert.equal(found.tuning.stopped, "converged");
    assert.ok(Math.abs(found.tuning.best - found.tuning.start - 10) < 1e-9);
    const judged = calls.filter((call) => call.cards === judge);
    assert.deepEqual(judged.map((call) => call.setting), [{ a: 0, b: 0 }, { a: 3, b: 1 }]);
    assert.ok(calls.indexOf(judged[0]) === calls.length - 2, "the judging cards come last, once");
    assert.equal(calls.length - 2, found.tuning.measures, "a setting met again costs nothing");
    assert.equal(found.judging.n, judge.length);
    assert.ok(Math.abs(found.judging.mean - 10) < 1e-9);
    assert.equal(found.judging.wins, judge.length);
    assert.ok(found.judging.p < 1e-12);
  });

  it("refuses cards that serve both sides, an empty side, an empty grid and a measure that does not score each card", async () => {
    const options = { grid: GRID, measure: hill, tune: [1, 2, 3], judge: [4, 5] };
    await assert.rejects(descend({ ...options, judge: [5, 3] }), /la carte number:3 sert au réglage et au jugement/);
    await assert.rejects(descend({ ...options, tune: [{ map: 1 }], judge: [{ map: 1 }] }), /sert au réglage et au jugement/);
    await assert.rejects(descend({ ...options, judge: [] }), /aucune carte de jugement/);
    await assert.rejects(descend({ ...options, tune: [] }), /aucune carte de réglage/);
    await assert.rejects(descend({ ...options, grid: { a: [] } }), /la clé a n'a pas de valeurs/);
    await assert.rejects(descend({ ...options, grid: {} }), /une grille d'au moins une clé/);
    await assert.rejects(descend({ ...options, measure: () => [1] }), /la mesure doit rendre 3 nombre\(s\)/);
    await assert.rejects(descend({ ...options, measure: (_, cards) => cards.map(() => NaN) }), /une note par carte/);
    await assert.rejects(descend({ ...options, budget: 0 }), /un budget entier/);
    await assert.rejects(descend({ ...options, margin: -1 }), /une marge positive ou nulle/);
  });

  it("stops at its budget, a number of measures fixed beforehand, the start counted", async () => {
    const { tune, judge } = splitCards(SEEDS);
    const { calls, measure } = recorded(hill);
    const steps = [];
    const found = await descend({ grid: GRID, measure, tune, judge, start: { a: 0, b: 0 }, budget: 3, onStep: (step) => steps.push(step) });
    assert.equal(found.tuning.stopped, "budget");
    assert.equal(found.tuning.measures, 3);
    assert.equal(calls.filter((call) => call.cards === tune).length, 3);
    assert.deepEqual(steps.map((step) => step.setting), [{ a: 1, b: 0 }, { a: 2, b: 0 }]);
    assert.deepEqual(found.best, { a: 2, b: 0 });
    assert.deepEqual(found.tuning.steps, steps);
  });

  it("lowers a cost when maximize is false, the judged gain still positive", async () => {
    const { tune, judge } = splitCards(SEEDS, { judge: 0.5, seed: 7 });
    const cost = (setting, cards) => hill(setting, cards).map((score) => -score);
    const found = await descend({ grid: GRID, measure: cost, tune, judge, start: { a: 4, b: 4 }, maximize: false });
    assert.deepEqual(found.best, { a: 3, b: 1 });
    assert.ok(found.tuning.best < found.tuning.start);
    assert.ok(Math.abs(found.judging.mean - 10) < 1e-9);
  });

  it("keeps the start when nothing beats it by the margin, and judges it against itself", async () => {
    const { tune, judge } = splitCards(SEEDS);
    const flat = (setting, cards) => cards.map((card) => luck(card) + setting.a * 0.01);
    const found = await descend({ grid: { a: [0, 1, 2] }, measure: flat, tune, judge, start: { a: 0 }, margin: 0.05 });
    assert.deepEqual(found.best, { a: 0 });
    assert.equal(found.tuning.passes, 1);
    assert.deepEqual([found.judging.mean, found.judging.ties, found.judging.p], [0, judge.length, 1]);
  });

  it("measures the values of a key together when the measure is asynchronous", async () => {
    const { tune, judge } = splitCards(SEEDS);
    let running = 0;
    let most = 0;
    const slow = async (setting, cards) => {
      running += 1;
      most = Math.max(most, running);
      await new Promise((resolve) => setTimeout(resolve, 5));
      running -= 1;
      return hill(setting, cards);
    };
    const found = await descend({ grid: GRID, measure: slow, tune, judge, start: { a: 0, b: 0 } });
    assert.deepEqual(found.best, { a: 3, b: 1 });
    assert.equal(most, 4, "the four new values of a key at once");
  });

  it("unmasks a tuning that only learnt its cards: a gain on the tuning cards, none on the held-out ones", async () => {
    const { tune, judge } = splitCards(Array.from({ length: 60 }, (_, i) => i), { judge: 0.5 });
    // No setting is better than another: each (setting, card) draws its own luck.
    const noise = (setting, cards) => cards.map((card) => (createRng(card * 1009 + setting.a * 31 + setting.b).next() < 0.5 ? 1 : 0));
    const grid = { a: Array.from({ length: 10 }, (_, i) => i), b: Array.from({ length: 10 }, (_, i) => i) };
    const found = await descend({ grid, measure: noise, tune, judge, start: { a: 0, b: 0 } });
    assert.ok(found.tuning.best - found.tuning.start > 0.15, `a gain of ${found.tuning.best - found.tuning.start} on the tuning cards`);
    assert.ok(found.judging.p > 0.05, `p = ${found.judging.p} on the held-out cards`);
  });
});

describe("splitCards (src/descent.js)", () => {
  it("holds out a share of the cards, the same with the same seed, the two sets apart", () => {
    const { tune, judge } = splitCards(SEEDS);
    assert.deepEqual([tune.length, judge.length], [150, 50]);
    assert.deepEqual([...tune, ...judge].sort(), [...SEEDS].sort());
    assert.deepEqual(splitCards(SEEDS), { tune, judge });
    assert.notDeepEqual(splitCards(SEEDS, { seed: 2 }).judge, judge);
    assert.deepEqual(SEEDS.slice(0, 3), [1000, 1001, 1002], "the cards given are left as they were");
  });

  it("refuses a share outside 0 and 1, and cards too few to share", () => {
    assert.throws(() => splitCards(SEEDS, { judge: 1 }), /une part de jugement entre 0 et 1/);
    assert.throws(() => splitCards(SEEDS, { judge: 0 }), /une part de jugement entre 0 et 1/);
    assert.throws(() => splitCards([1], { judge: 0.25 }), /1 carte\(s\) ne se partagent pas/);
  });
});
