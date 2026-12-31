const test = require("node:test");
const assert = require("node:assert");
const deck = require("../easy-data.js");

test("やさしい言葉は90個以上ある", () => assert.ok(deck.length >= 90, String(deck.length)));
test("全部に ja / en / ko / ko_kana / cat がある", () => {
  for (const c of deck) for (const k of ["ja", "en", "ko", "ko_kana", "cat"]) assert.ok(c[k], `${c.ja} の ${k}`);
});
test("短い（日本語14字以内、英語5語以内）", () => {
  for (const c of deck) {
    assert.ok([...c.ja].length <= 14, c.ja);
    assert.ok(c.en.split(/\s+/).length <= 5, c.en);
  }
});
test("日本語が重ならない", () => {
  const ja = deck.map((c) => c.ja);
  assert.strictEqual(new Set(ja).size, ja.length);
});
test("短い順に並んでいる", () => {
  for (let i = 1; i < deck.length; i++) assert.ok([...deck[i - 1].ja].length <= [...deck[i].ja].length, deck[i].ja);
});
