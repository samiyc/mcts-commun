import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { paired, signTest } from "../../src/measure.js";

/** The one-sided sign test computed exactly, in integers: at least `wins` heads out of `n` fair coins. */
function exact(wins, n) {
  let choose = 1n;
  let tail = 0n;
  for (let k = 0n; k <= BigInt(n); k += 1n) {
    if (k >= BigInt(wins)) tail += choose;
    choose = (choose * (BigInt(n) - k)) / (k + 1n);
  }
  return Number((tail * 10n ** 18n) / 2n ** BigInt(n)) / 1e18;
}

describe("signTest (src/measure.js; codingame, 14/12/2026)", () => {
  it("gives Green Circle's case: 13 seeds against 3, p = 697 / 65 536", () => {
    const result = signTest(13, 3);
    assert.deepEqual([result.n, result.wins, result.losses], [16, 13, 3]);
    assert.ok(Math.abs(result.p - 697 / 65_536) < 1e-12);
  });

  it("matches the exact sum for every case up to 60 discordant scenarios", () => {
    for (let n = 0; n <= 60; n += 1) {
      for (let wins = 0; wins <= n; wins += 1) assert.ok(Math.abs(signTest(wins, n - wins).p - exact(wins, n)) < 1e-12, `${wins} sur ${n}`);
    }
  });

  it("stays finite where 2 ** n overflows, and takes paired's counts", () => {
    assert.ok(Math.abs(signTest(2_500, 2_500).p - 0.5056) < 1e-3);
    assert.ok(signTest(2_700, 2_300).p < 1e-8);
    assert.equal(signTest(0, 0).p, 1);
    const r = paired([3, 1, 2, 2, 5], [1, 1, 3, 0, 4]);
    const fromPaired = signTest(r.wins, r.losses);
    assert.deepEqual([fromPaired.n, fromPaired.wins, fromPaired.losses], [4, 3, 1]);
    assert.ok(Math.abs(fromPaired.p - 5 / 16) < 1e-12);
    assert.throws(() => signTest(1.5, 2), /comptes entiers/);
  });
});
