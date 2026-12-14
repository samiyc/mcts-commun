import { paired, signTest } from "./measure.js";
import { createRng } from "./random.js";

/**
 * A descent on a grid of values, with held-out cards (codingame, 14/12/2026; Sami's yes the same day). Nine games of
 * mcts-codingame each wrote their `oracle/tune.js`, and the ants' one (a descent key by key, then a judgement on 400
 * maps never seen) gave a candidate at 57 % against the bot online. What they lacked each time is the split: tuned and
 * judged on the same cards, a tuning learns those cards and looks better than it is.
 *
 * So the cards come in two sets that never meet: `tune`, on which the descent compares settings, and `judge`, on which
 * only the start and the end are measured, once, after the descent. The verdict is read on `judge` alone.
 *
 * The descent, key by key in the grid's order: every value of a key is tried on the current best (in parallel, when
 * `measure` is asynchronous), and the one that beats it by more than `margin` is kept. A pass over every key that
 * changes nothing ends it, and so does `budget`, a number of measures fixed beforehand so that two descents compare:
 * one measure is one setting played on all the tuning cards, and a setting met again costs nothing.
 *
 * The game keeps its measure: `measure(setting, cards)` gives one score a card, in the cards' order (1 a win, 0.5 a
 * draw, 0 a loss for a duel; a length, a time, a score for an optimization), the more the better unless `maximize` is
 * false. A setting is a plain object, merged over `start`: `{ ...best, [key]: value }`.
 *
 * @typedef {Record<string, unknown>} Setting
 * @typedef {(setting: Setting, cards: any[]) => number[] | Promise<number[]>} Measure
 * @typedef {{ pass: number, key: string, setting: Setting, mean: number, kept: boolean, measures: number }} Step
 * @typedef {{ n: number, mean: number, low: number, high: number, wins: number, ties: number, losses: number, p: number }} Judgement
 * @typedef {{ grid: Record<string, unknown[]>, measure: Measure, tune: any[], judge: any[], start?: Setting,
 *   budget?: number, margin?: number, maximize?: boolean, cardKey?: (card: any) => string,
 *   onStep?: (step: Step) => void }} Options
 */

/** A setting's key, its names sorted: the same setting written in another order is met again. */
const keyOf = (setting) => JSON.stringify(Object.keys(setting).sort().map((name) => [name, setting[name]]));
const meanOf = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
/** A card's identity, to check the two sets never meet: its JSON for an object, its type and value otherwise. */
const cardOf = (card) => (card !== null && typeof card === "object" ? JSON.stringify(card) : `${typeof card}:${String(card)}`);

/**
 * `cards` shuffled with `seed` and split: `judge` (a quarter by default) held out, the rest to tune on.
 *
 * @template T
 * @param {T[]} cards
 * @param {{ judge?: number, seed?: number }} [options]
 * @returns {{ tune: T[], judge: T[] }}
 */
export function splitCards(cards, { judge = 0.25, seed = 1 } = {}) {
  if (!(judge > 0 && judge < 1)) throw new Error(`splitCards : une part de jugement entre 0 et 1, pas ${judge}`);
  const shuffled = createRng(seed).shuffle([...cards]);
  const held = Math.round(shuffled.length * judge);
  if (held < 1 || held >= shuffled.length) throw new Error(`splitCards : ${cards.length} carte(s) ne se partagent pas à ${judge}`);
  return { tune: shuffled.slice(held), judge: shuffled.slice(0, held) };
}

/** Throws unless the grid gives each key a non-empty list of values. */
function checkGrid(grid) {
  const keys = Object.keys(grid ?? {});
  if (keys.length === 0) throw new Error("descend : une grille d'au moins une clé");
  const empty = keys.find((key) => !Array.isArray(grid[key]) || grid[key].length === 0);
  if (empty !== undefined) throw new Error(`descend : la clé ${empty} n'a pas de valeurs`);
}

/** Throws unless both sets have cards and none is in both. */
function checkCards(tune, judge, cardKey) {
  if (!Array.isArray(tune) || tune.length === 0) throw new Error("descend : aucune carte de réglage");
  if (!Array.isArray(judge) || judge.length === 0) throw new Error("descend : aucune carte de jugement");
  const tuning = new Set(tune.map(cardKey));
  const both = judge.find((card) => tuning.has(cardKey(card)));
  if (both !== undefined) throw new Error(`descend : la carte ${cardKey(both)} sert au réglage et au jugement`);
}

/** `measure` on `cards`, checked: one finite score a card. */
async function scored(measure, setting, cards) {
  const scores = await measure(setting, cards);
  if (!Array.isArray(scores) || scores.length !== cards.length || !scores.every(Number.isFinite)) {
    throw new Error(`descend : la mesure doit rendre ${cards.length} nombre(s), une note par carte`);
  }
  return scores;
}

/** The tuning side: each setting's mean on the tuning cards, measured once, counted against the budget. */
function tuner({ measure, tune, budget }) {
  const means = new Map();
  let measures = 0;
  return {
    known: (setting) => means.has(keyOf(setting)),
    left: () => budget - measures,
    measures: () => measures,
    mean: (setting) => means.get(keyOf(setting)),
    async measure(settings) {
      const fresh = [...new Map(settings.filter((setting) => !means.has(keyOf(setting))).map((setting) => [keyOf(setting), setting])).values()];
      measures += fresh.length;
      const scores = await Promise.all(fresh.map((setting) => scored(measure, setting, tune)));
      fresh.forEach((setting, i) => means.set(keyOf(setting), meanOf(scores[i])));
    },
  };
}

/** One key tried on `best`: the best after it, and whether the budget cut its values short. */
async function along(key, best, { grid, tuning, better, onStep, steps, pass }) {
  const all = grid[key].map((value) => ({ ...best.setting, [key]: value }));
  const fresh = all.filter((setting) => !tuning.known(setting));
  const room = Math.max(0, tuning.left());
  const tried = all.filter((setting) => tuning.known(setting) || fresh.indexOf(setting) < room);
  await tuning.measure(tried);
  let found = best;
  for (const setting of tried) {
    const mean = tuning.mean(setting);
    const kept = better(mean, found.mean);
    if (kept) found = { setting, mean };
    if (fresh.includes(setting)) {
      const step = { pass, key, setting, mean, kept, measures: tuning.measures() };
      steps.push(step);
      onStep(step);
    }
  }
  return { best: found, cut: fresh.length > room };
}

/**
 * The descent itself, on the tuning cards only: the best setting, the passes made and why it stopped.
 * @returns {Promise<{ best: { setting: Setting, mean: number }, passes: number, stopped: "converged" | "budget" }>}
 */
async function descendOn(start, context) {
  let best = { setting: start, mean: context.tuning.mean(start) };
  for (let pass = 1; ; pass += 1) {
    const before = keyOf(best.setting);
    for (const key of Object.keys(context.grid)) {
      const result = await along(key, best, { ...context, pass });
      best = result.best;
      if (result.cut) return { best, passes: pass, stopped: "budget" };
    }
    if (keyOf(best.setting) === before) return { best, passes: pass, stopped: "converged" };
  }
}

/** The options with their defaults, checked. */
const DEFAULTS = { start: {}, budget: 100, margin: 0, maximize: true, cardKey: cardOf, onStep: () => {} };
/**
 * @param {Options} options
 * @returns {Required<Options>}
 */
function settled(options) {
  const given = /** @type {Options} */ (Object.fromEntries(Object.entries(options ?? {}).filter(([, value]) => value !== undefined)));
  const settings = { ...DEFAULTS, ...given };
  checkGrid(settings.grid);
  checkCards(settings.tune, settings.judge, settings.cardKey);
  if (!Number.isInteger(settings.budget) || settings.budget < 1) throw new Error(`descend : un budget entier d'au moins une mesure, pas ${settings.budget}`);
  if (!Number.isFinite(settings.margin) || settings.margin < 0) throw new Error(`descend : une marge positive ou nulle, pas ${settings.margin}`);
  return settings;
}

/** `best` against `start` on the held-out cards, measured once each, a gain positive: the paired gaps and the sign test. */
async function judged({ measure, judge, start, maximize }, best) {
  const same = keyOf(best) === keyOf(start);
  const [fromStart, fromBest] = await Promise.all([scored(measure, start, judge), same ? null : scored(measure, best, judge)]);
  const found = fromBest ?? fromStart;
  const gain = maximize ? paired(found, fromStart) : paired(fromStart, found);
  return { ...gain, p: signTest(gain.wins, gain.losses).p };
}

/**
 * Descends `grid` from `start` on the `tune` cards, then judges the setting found against `start` on the `judge`
 * cards, never seen before: `judging` is `paired(found, start)` on them (turned so that a gain is positive when
 * `maximize` is false), with the sign test's one-sided `p`. Defaults: `start` {}, `budget` 100 measures, `margin` 0,
 * `maximize` true.
 *
 * @param {Options} options
 * @returns {Promise<{ best: Setting, start: Setting, tuning: { start: number, best: number, measures: number,
 *   passes: number, stopped: "converged" | "budget", steps: Step[] }, judging: Judgement }>}
 */
export async function descend(options) {
  const settings = settled(options);
  const { start, grid, margin, onStep } = settings;
  const tuning = tuner(settings);
  const better = settings.maximize ? (mean, best) => mean > best + margin : (mean, best) => mean < best - margin;
  await tuning.measure([start]);
  const steps = [];
  const { best, passes, stopped } = await descendOn(start, { grid, tuning, better, onStep, steps });
  return {
    best: best.setting,
    start,
    tuning: { start: tuning.mean(start), best: best.mean, measures: tuning.measures(), passes, stopped, steps },
    judging: await judged(settings, best.setting),
  };
}
