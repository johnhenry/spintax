import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { parse, count, choose } from "../src/index.mjs";

describe("custom delimiters are literal strings", () => {
  for (const [patternStart, patternEnd] of [
    ["[", "]"],
    ["*", "*"],
    ["(", ")"],
    ["|", "|"],
    ["$", "$"],
    ["+", "+"],
    ["<<", ">>"],
  ]) {
    it(`supports ${patternStart} ${patternEnd}`, () => {
      const options = { patternStart, patternEnd };
      const separatorChoices = patternStart === "|" ? "/" : "|";
      Object.assign(options, { separatorChoices });
      const template = `x ${patternStart}a${separatorChoices}b${patternEnd} y`;
      assert.deepEqual([...parse(template, options)], ["x a y", "x b y"]);
      assert.equal(count(template, options), 2);
      assert.equal(choose(template, options)(1), "x b y");
    });
  }

  it("supports a letter as the back reference marker", () => {
    const options = { backReferenceMarker: "d" };
    assert.deepEqual([...parse("{a|b}{d0}", options)], ["aa", "bb"]);
    assert.equal(count("{a|b}{d0}", options), 2);
    assert.equal(choose("{a|b}{d0}", options)(1), "bb");
  });

  it("supports a letter or a dot as the range separator", () => {
    assert.deepEqual([...parse("{1d3}", { separatorRange: "d" })], ["1", "2", "3"]);
    assert.deepEqual([...parse("{1..3}", { separatorRange: ".." })], ["1", "2", "3"]);
  });
});
