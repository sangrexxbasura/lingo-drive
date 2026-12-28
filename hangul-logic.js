// ハングル学習の「判断」だけをまとめた、画面に依存しない関数。
const HangulLogic = (() => {
  const L = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ".split("");
  const V = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ".split("");
  const T = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];

  function decompose(syllable) {
    if (typeof syllable !== "string" || [...syllable].length !== 1) return null;
    const code = syllable.codePointAt(0) - 0xac00;
    if (code < 0 || code > 11171) return null;
    return { l: L[Math.floor(code / 588)], v: V[Math.floor((code % 588) / 28)], t: T[code % 28] };
  }

  // 段階 1〜no で習った文字（互換字母だけ。「ㅐ ㅔ」「ㄴ（パッチム）」の飾りは無視）
  function learned(stages, no) {
    const s = new Set();
    for (const st of stages) if (st.no <= no) for (const c of st.chars) for (const ch of c.ch) if (ch >= "ㄱ" && ch <= "ㅣ") s.add(ch);
    return s;
  }

  function isReadableAt(stages, no, word) {
    const syl = [...word];
    if (!syl.length) return false;
    const upTo = learned(stages, no), upTo7 = learned(stages, Math.min(no, 7));
    return syl.every((c) => {
      const d = decompose(c);
      if (!d) return false;
      if (!upTo.has(d.v) || !(d.l === "ㅇ" || upTo.has(d.l))) return false;
      return d.t === "" || (no >= 8 && upTo7.has(d.t));
    });
  }

  function shuffle(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function makeQuiz(stages, no, rng, opts = {}) {
    const n = opts.n ?? 10, canSpeak = opts.canSpeak ?? true;
    const cur = stages[no - 1].chars;
    const prev = stages.slice(0, no - 1).flatMap((s) => s.chars);
    const pick = (arr) => arr[Math.floor(rng() * arr.length)];
    const targets = shuffle(cur, rng).slice(0, n);
    while (targets.length < n) targets.push(prev.length && rng() >= 0.7 ? pick(prev) : pick(cur));
    return targets.map((t) => {
      const kind = canSpeak && rng() < 0.5 ? "hear" : "see";
      const ok = (c) => c.ch !== t.ch && c.say !== t.say && c.kana !== t.kana;
      const pool = shuffle(cur.filter(ok), rng).concat(shuffle(prev.filter(ok), rng)).slice(0, 3);
      const answer = Math.floor(rng() * 4);
      const label = (c) => (kind === "hear" ? c.ch : c.kana);
      const options = pool.map(label);
      options.splice(answer, 0, label(t));
      return { kind, ch: t.ch, say: t.say, kana: t.kana, options, answer };
    });
  }

  const passed = (correct, total) => total > 0 && correct / total >= 0.8;
  const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);
  const emptyProgress = () => ({ passed: {}, read: {} });
  const normalizeProgress = (raw) => (isObj(raw)
    ? { passed: isObj(raw.passed) ? { ...raw.passed } : {}, read: isObj(raw.read) ? { ...raw.read } : {} }
    : emptyProgress());
  const isUnlocked = (progress, no) => no <= 1 || normalizeProgress(progress).passed[no - 1] === true;
  const withPassed = (progress, no) => { const p = normalizeProgress(progress); p.passed[no] = true; return p; };
  const withRead = (progress, ko) => { const p = normalizeProgress(progress); p.read[ko] = true; return p; };
  const cardsToAdd = (existing, words) => {
    const have = new Set(existing.map((c) => c.id));
    return words
      .filter((w) => !have.has("h-" + w.ko))
      .map((w) => ({ id: "h-" + w.ko, ja: w.ja, en: "", ko: w.ko, ko_kana: w.kana, cat: "ハングル" }));
  };

  return { decompose, isReadableAt, makeQuiz, passed, emptyProgress, normalizeProgress, isUnlocked, withPassed, withRead, cardsToAdd };
})();
if (typeof module !== "undefined") module.exports = HangulLogic; else window.HangulLogic = HangulLogic;
