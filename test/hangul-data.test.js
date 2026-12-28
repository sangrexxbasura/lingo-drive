const test = require("node:test");
const assert = require("node:assert");
const stages = require("../hangul-data.js");
const L = require("../hangul-logic.js");

test("8段階が1〜8の順にある", () => {
  assert.deepStrictEqual(stages.map((s) => s.no), [1, 2, 3, 4, 5, 6, 7, 8]);
});
test("各段階の文字は4つ以上（選択肢が作れる）", () => {
  for (const s of stages) assert.ok(s.chars.length >= 4, `段階${s.no}`);
});
test("kana は全文字で重ならない", () => {
  const k = stages.flatMap((s) => s.chars.map((c) => c.kana));
  assert.strictEqual(new Set(k).size, k.length);
});
test("各段階に言葉が3つ以上ある", () => {
  for (const s of stages) assert.ok(s.words.length >= 3, `段階${s.no}`);
});
test("ch は段階をまたいでも重ならない", () => {
  const c = stages.flatMap((s) => s.chars.map((x) => x.ch));
  assert.strictEqual(new Set(c).size, c.length);
});
test("段階3の言葉に 나 と 아니 がある", () => {
  const w = stages[2].words.map((x) => x.ko);
  assert.ok(w.includes("나") && w.includes("아니"));
});
test("全部の言葉が、その段階までに習った文字だけで読める", () => {
  for (const s of stages) for (const w of s.words) assert.ok(L.isReadableAt(stages, s.no, w.ko), `${s.no}: ${w.ko}`);
});

test("各段階に発音のコツが2つ以上ある", () => {
  for (const s of stages) {
    assert.ok(Array.isArray(s.tips) && s.tips.length >= 2, `段階${s.no}`);
    for (const t of s.tips) assert.ok(typeof t === "string" && t.length > 10, `段階${s.no}`);
  }
});
test("各段階に聞き比べの組が1つ以上あり、2つ以上の音からなる", () => {
  for (const s of stages) {
    assert.ok(Array.isArray(s.compare) && s.compare.length >= 1, `段階${s.no}`);
    for (const c of s.compare) {
      assert.ok(c.title && c.items.length >= 2, `段階${s.no}`);
      for (const it of c.items) assert.ok(it.say && it.label, `段階${s.no}`);
    }
  }
});
test("聞き比べの音は、その段階までに習った文字だけでできている", () => {
  for (const s of stages) for (const c of s.compare) for (const it of c.items)
    assert.ok(L.isReadableAt(stages, s.no, it.say), `段階${s.no}: ${it.say}`);
});
