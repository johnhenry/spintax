import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { parse, count, choose, compile, range } from "../src/index.mjs";

describe("decimal-step ranges", () => {
  it("includes the end value exactly once", () => {
    assert.deepEqual(
      [...parse("{0,0.6,0.1}")],
      ["0", "0.1", "0.2", "0.3", "0.4", "0.5", "0.6"]
    );
    assert.equal([...parse("{0,1,0.1}")].at(-1), "1");
    assert.deepEqual([...parse("{0,1,0.3}")], ["0", "0.3", "0.6", "0.9", "1"]);
    assert.deepEqual([...parse("{-0.3,0,0.1}")], ["-0.3", "-0.2", "-0.1", "0"]);
  });

  it("keeps count() and parse() in agreement", () => {
    for (let e = 1; e <= 100; e++) {
      for (const step of [0.1, 0.2, 0.3, 0.7, 0.01, 0.05]) {
        const template = `{0,${e / 10},${step}}`;
        const values = [...parse(template)];
        assert.equal(values.length, count(template), template);
        assert.equal(new Set(values).size, values.length, template);
        assert.equal(values.at(-1), String(e / 10), template);
      }
    }
  });

  it("does not repeat the end when the step is itself inexact", () => {
    const values = [...range(0, 0.9, 0.1 * 3)];
    assert.equal(values.length, 4);
    assert.equal(values.at(-1), 0.9);
    assert.equal(range(0, 0.9, 0.1 * 3).size(), 4);
    assert.deepEqual([...range(0, 1, 1 / 3)].length, 4);
  });

  it("still omits an off-step end when includeEnd is false", () => {
    assert.deepEqual([...range(0, 1, 0.3, false)], [0, 0.3, 0.6, 0.9]);
    assert.deepEqual([...range(0, 0.3, 0.1, false)], [0, 0.1, 0.2, 0.3]);
  });
});

describe("zero and negative steps", () => {
  it("throws instead of looping forever", () => {
    for (const template of ["{1,5,0}", "{1,5,-1}", "{5,5,0}"]) {
      assert.throws(() => parse(template), RangeError, template);
      assert.throws(() => count(template), RangeError, template);
      assert.throws(() => choose(template), RangeError, template);
    }
    assert.throws(() => range(1, 5, 0), RangeError);
  });

  it("leaves descending ranges empty", () => {
    for (const template of ["{5,1}", "{5,1,0}", "{5,1,-1}"]) {
      assert.deepEqual([...parse(template)], [], template);
      assert.equal(count(template), 0, template);
    }
  });
});

describe("range bounds", () => {
  it("reads prefixed integers the same way it validates them", () => {
    assert.deepEqual([...parse("{0x1,0x3}")], ["1", "2", "3"]);
  });
});

describe("choose() with huge ranges", () => {
  it("picks by index without materializing the range", () => {
    const picker = choose("{1,1000000000000} {0,1,0.3}");
    assert.equal(picker(0, 0), "1 0");
    assert.equal(picker(999999999999, 4), "1000000000000 1");
    assert.equal(picker(5, 3), "6 0.9");
    assert.match(picker(), /^\d+ [\d.]+$/);
  });

  it("still yields undefined for an index outside the range", () => {
    assert.equal(choose("{1,3}")(3), "undefined");
    assert.equal(choose("{1,3}")(-1), "undefined");
    assert.equal(choose("{1,3}")(0.5), "undefined");
  });
});

describe("compile() with custom generators", () => {
  it("expands any object with a values() method", () => {
    const fromArray = { values: () => ["a", "b"] };
    assert.deepEqual([...compile`${fromArray}`], ["a", "b"]);
    assert.deepEqual([...compile`${fromArray}${[1, 2]}`], ["a1", "a2", "b1", "b2"]);
  });
});

describe("descending ranges with a step", () => {
  it("are empty even when the step does not divide the distance", () => {
    assert.deepEqual([...parse("{5,1,3}")], []);
    assert.equal(count("{5,1,3}"), 0);
  });
});
