const test = require("node:test");
const assert = require("node:assert");
const stages = require("../hangul-data.js");
const L = require("../hangul-logic.js");

const seeded = (seed) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

test("decompose: 가 と 안 と 英字", () => {
  assert.deepStrictEqual(L.decompose("가"), { l: "ㄱ", v: "ㅏ", t: "" });
  assert.strictEqual(L.decompose("안").t, "ㄴ");
  assert.strictEqual(L.decompose("a"), null);
});
test("isReadableAt: 段階ごとの読める・読めない", () => {
  assert.ok(L.isReadableAt(stages, 1, "아이"));
  assert.ok(!L.isReadableAt(stages, 1, "나"));
  assert.ok(L.isReadableAt(stages, 3, "나"));
  assert.ok(!L.isReadableAt(stages, 7, "안"));
  assert.ok(L.isReadableAt(stages, 8, "안"));
  assert.ok(!L.isReadableAt(stages, 8, "a"));
});
test("makeQuiz: 全段階・どの乱数でも形が正しい", () => {
  for (const s of stages) for (let seed = 1; seed <= 30; seed++) {
    const qs = L.makeQuiz(stages, s.no, seeded(seed));
    assert.strictEqual(qs.length, 10);
    const all = stages.flatMap((x) => x.chars);
    for (const q of qs) {
      assert.strictEqual(q.options.length, 4);
      assert.strictEqual(new Set(q.options).size, 4);
      assert.strictEqual(q.options[q.answer], q.kind === "hear" ? q.ch : q.kana);
      const ans = all.find((c) => c.ch === q.ch);
      const others = q.options.filter((_, i) => i !== q.answer)
        .map((o) => all.find((c) => (q.kind === "hear" ? c.ch : c.kana) === o));
      for (const o of others) { assert.notStrictEqual(o.say, ans.say); assert.notStrictEqual(o.kana, ans.kana); }
    }
  }
});
test("makeQuiz: 文字が n 以下の段階では全文字が1回は出る", () => {
  for (const s of stages) if (s.chars.length <= 10) {
    const got = new Set(L.makeQuiz(stages, s.no, seeded(7)).map((q) => q.ch));
    for (const c of s.chars) assert.ok(got.has(c.ch), `段階${s.no} ${c.ch}`);
  }
});
test("makeQuiz: 段階1はすべて段階1の文字", () => {
  const set = new Set(stages[0].chars.map((c) => c.ch));
  for (const q of L.makeQuiz(stages, 1, seeded(3))) assert.ok(set.has(q.ch));
});
test("makeQuiz: canSpeak:false なら全問 see", () => {
  for (const q of L.makeQuiz(stages, 4, seeded(5), { canSpeak: false })) assert.strictEqual(q.kind, "see");
});
test("passed: 8/10 は合格、7/10 と 0/0 は不合格", () => {
  assert.ok(L.passed(8, 10)); assert.ok(!L.passed(7, 10)); assert.ok(!L.passed(0, 0));
});
test("normalizeProgress / isUnlocked: 壊れた保存データでも動く", () => {
  for (const bad of [null, "x", { passed: 3 }]) assert.deepStrictEqual(L.normalizeProgress(bad), L.emptyProgress());
  assert.ok(L.isUnlocked(null, 1)); assert.ok(!L.isUnlocked(null, 2));
});
test("withPassed は元を変えずに次の段階を開く", () => {
  const p = L.emptyProgress(); const q = L.withPassed(p, 1);
  assert.ok(L.isUnlocked(q, 2)); assert.ok(!L.isUnlocked(p, 2));
});
test("cardsToAdd: すでにある言葉は足さない", () => {
  const out = L.cardsToAdd([{ id: "h-아이" }], [{ ko: "아이", ja: "子ども", kana: "アイ" }, { ko: "오이", ja: "きゅうり", kana: "オイ" }]);
  assert.deepStrictEqual(out, [{ id: "h-오이", ja: "きゅうり", en: "", ko: "오이", ko_kana: "オイ", cat: "ハングル" }]);
});
test("withRead: 読めた言葉を記録する", () => {
  assert.strictEqual(L.withRead(L.emptyProgress(), "아이").read["아이"], true);
});
