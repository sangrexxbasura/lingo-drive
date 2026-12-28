# ハングルを読めるようになる 実装手順書

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 8段階（母音 → 子音 → 濃音 → 複合母音 → パッチム）で、ハングルを「見て音が言える・聞いて文字が選べる・実在の言葉が読める」アプリの最初の画面を作る。

**Architecture:** 読み上げ・復習日・保存は既存の `app.js` をそのまま使い、小さな橋（`window.LD`）で新しい画面に渡す。段階の中身（`hangul-data.js`）と、問題づくり・合格判定・解放などの判断（`hangul-logic.js`）は画面と切り離した「ただの関数」にして、Node の標準テストで確かめる。画面（`hangul-ui.js`）は薄く保つ。

**Tech Stack:** 素の HTML / CSS / JavaScript（ビルドなし・外部ライブラリなし）。ブラウザ内蔵の音声合成（`ko-KR`）。テストは `node --test`（Node 標準）。

**Spec:** `docs/superpowers/specs/2026-12-29-hangul-reading-design.md`

## Global Constraints

- 追加料金ゼロ。外部ライブラリ・ビルド・API は使わない。静的ファイルだけ（GitHub Pages）。
- データは `localStorage` の `ld.` から始まるキーだけ。今回の新しいキーは `ld.hangul`（`Progress`）。
- 画面の文は全部日本語。「ベータ」「MVP」など専門用語は使わない。ボタン・見出しは短く。
- 純粋な関数のファイル（`hangul-data.js` `hangul-logic.js`）は、ブラウザでは `window.X` に、Node では `module.exports` に出す（下の書き方）。
  ```js
  if (typeof module !== "undefined") module.exports = X; else window.X = X;
  ```
- お手本の声は iPhone 内蔵の `ko-KR`。1文字だけを読ませず、音節（가・나 など）の音で聞かせる（Task 1 で実機確認）。
- **git の commit・push は KD さんが言ったときだけ**（KD さんの決まり）。各 Task の最後は確認で終わる。公開（push）の前に必ず KD さんに聞く。
- 今の4画面（自動再生・単語帳・一覧・自分/取込）は消さない。
- 作業を始める前に `git status` と `git worktree list` で、ほかの担当が同じフォルダで書いていないかを確かめる。

## Review Focus

仕様に書かれていないが、使う人が踏みそうな入力。それぞれ、持ち主の Task にテストか確認を入れた。

1. **韓国語の声が端末にない** → 「聞いて選ぶ」問題は出さず、「見て音を選ぶ」だけで続けられる（Task 3）。
2. **選択肢が足りない・音が同じ文字が混ざる**（ㅇ と ㅏ はどちらも「아」の音）→ 選択肢は必ず4つで、正解と同じ音・同じ読みの文字は混ぜない（Task 3）。
3. **保存データが空・壊れている・型が違う** → 段階1だけが開いている状態で動く（Task 3）。
4. **同じ言葉を2回「読めた」にする** → 単語帳に二重に入らない（Task 3）。
5. **「すべて消す」のあと** → 取り込んだハングルの言葉と、ハングルの進み具合も一緒に消える（Task 4）。

---

## 型（全 Task 共通）

```js
// Char: 学ぶ1文字
{ ch: "ㄱ", say: "가", kana: "ガ", hint: "カ行とガ行の中間。のどの奥で軽く" }
// Word: 実在の言葉
{ ko: "아이", ja: "子ども", kana: "アイ" }
// Stage
{ no: 1, title: "母音 基本", intro: "…", chars: Char[], words: Word[] }
// Progress（localStorage "ld.hangul"）
{ passed: { 1: true }, read: { "아이": true } }
// Question
{ kind: "hear" | "see", ch: "ㄱ", say: "가", kana: "ガ", options: string[4], answer: 0..3 }
//   hear = 声を聞いて文字を選ぶ（options は ch）／ see = 文字を見て音を選ぶ（options は kana）
// Card（既存の単語帳の形）
{ id: "h-아이", ja: "子ども", en: "", ko: "아이", ko_kana: "アイ", cat: "ハングル" }
```

## ファイル構成

| ファイル | 役目 |
|---|---|
| `voice-check.html`（新） | 実機で声を聞き比べる使い捨てのページ（Task 1） |
| `hangul-data.js`（新） | `HANGUL_STAGES: Stage[]`（8段階の文字と言葉） |
| `hangul-logic.js`（新） | 文字の分解・問題づくり・合格・解放・単語帳に足すカードの判断（純粋な関数） |
| `test/hangul-data.test.js` `test/hangul-logic.test.js`（新） | Node のテスト |
| `app.js`（変更） | 橋 `window.LD`、初期の言語を韓国語に、全消しの拡張、自動再生の絞り込み |
| `hangul-ui.js`（新） | ハングルの画面（一覧・学ぶ・クイズ・結果・言葉） |
| `index.html` `style.css`（変更） | 新しいタブと最初の画面 |
| `README.md`（変更） | できることの更新 |

---

### Task 1: 実機で韓国語の声を聞いて確かめる（使い捨て）

**Files:**
- Create: `voice-check.html`

**Interfaces:**
- Produces: KD さんの聞いた結果（Task 2 の `say` の決め方と、Task 5 以降の段階の作りに効く）。

- [ ] **Step 1: `voice-check.html` を作る。** 1ファイルで完結し、次を表示する: (a) `speechSynthesis.getVoices()` のうち韓国語の声の名前の一覧（なければ「韓国語の声が見つかりません」）。(b) 聞き比べの組を、ボタンで鳴らせる形で並べる。ボタンを押すと `lang = "ko-KR"`、`rate = 0.8` で読む。
  - 母音（単独）: 아 어 오 우 으 이 / 야 여 요 유
  - 子音の3つ組（息の強さ）: 가 카 까 / 다 타 따 / 바 파 빠 / 자 차 짜
  - 1文字だけ: ㄱ ㅏ ㅎ（単独の字がどう読まれるか）
  - パッチム: 안 암 앙 / 앗 앋
  - 画面の上に「どれがおかしい・同じに聞こえる？」と書く。
- [ ] **Step 2: Mac のサーバー（ポート 4330、起動中）で配信されているのを確かめる。** Run: `curl -s -o /dev/null -w "%{http_code}\n" http://localhost:4330/voice-check.html` / Expected: `200`（落ちていたら `python3 -m http.server 4330 --bind 0.0.0.0` を再び起動）。
- [ ] **Step 3: 確認（KD さんが iPhone で）。** `http://192.168.68.52:4330/voice-check.html`（Mac の IP は `ipconfig getifaddr en0`）を開いてもらい、次を聞き取る。**ここで止まって、結果を待つ。** ①韓国語の声が一覧に出るか ②母音・子音は聞き分けられるか ③가 카 까 の違いは分かるか ④単独の「ㄱ」は読めているか ⑤パッチムは分かるか。
- [ ] **Step 4: 結果を設計書の末尾に「実機の確認結果（日付）」として書き、メモリ `lingodrive-prototype-status` の iPhone の項を更新する。** 声が使えない・聞き分けが難しい項目があれば、該当する段階（5 激音 / 6 濃音 / 8 パッチム）の練習の仕方を KD さんと相談してから Task 2 の `say` と `hint` に反映する。

---

### Task 2: 段階のデータ

**Files:**
- Create: `hangul-data.js`, `test/hangul-data.test.js`

**Interfaces:**
- Consumes: Task 1 の結果（`say` の選び方）。型は上の `Char` `Word` `Stage`。
- Produces: `HANGUL_STAGES: Stage[]`（`no` が 1〜8 の順。Node では `require("../hangul-data.js")` が `Stage[]` そのもの）。

- [ ] **Step 1: テスト `test/hangul-data.test.js` を書く（`node:test` と `node:assert`）。** 名前と主張:
  - `8段階が1〜8の順にある`
  - `各段階の文字は4つ以上（選択肢が作れる）`
  - `kana は全文字で重ならない`（ㅓ と ㅗ のように近い音は「オ（口を大きく）」「オ（口をすぼめる）」などで書き分ける）
  - `各段階に言葉が3つ以上ある`
  - `ch の重なりは段階をまたいでもない`（パッチムの段階 8 の `ch` は「ㄴ（パッチム）」のように書き分ける）
  - `段階3の言葉に 나(私) と 아니(いいえ) がある`
  - 以降は Task 3 の `isReadableAt` ができてから通る: `全部の言葉が、その段階までに習った文字だけで読める`
- [ ] **Step 2: 失敗を確かめる。** Run: `node --test test/hangul-data.test.js` / Expected: FAIL（ファイルがない）。
- [ ] **Step 3: `hangul-data.js` を書く。** 段階は設計書の順（1 母音基本 ㅏㅓㅗㅜㅡㅣ／2 や行 ㅑㅕㅛㅠ／3 ㅇㄴㅁㄱ／4 ㄷㅂㅅㅈㅎㄹ／5 ㅊㅋㅌㅍ／6 ㄲㄸㅃㅆㅉ／7 複合母音 ㅐㅔㅘㅝㅢ など／8 パッチム）。`say` は、母音は「아」のように ㅇ をつけた音節、子音は母音 ㅏ をつけた音節（가）、複合母音は ㅇ+それ、パッチムは「안」「암」のような音節。言葉は、奥さんとの会話で出会いやすいもの（家族・食べ物・挨拶）を優先して選び、その段階までの文字だけで読める組み合わせにする。`ㅇ` が頭にくる音節（「音のない枠」）は全段階で使ってよい。パッチムは段階8だけ。段階1の `intro` に「ㅇ は音のない枠」と書く。
- [ ] **Step 4: Task 3 の後で通ることを確かめる。** Run: `node --test test/` / Expected: すべて PASS。

---

### Task 3: 問題づくり・合格・解放などの判断（純粋な関数）

**Files:**
- Create: `hangul-logic.js`, `test/hangul-logic.test.js`

**Interfaces:**
- Consumes: 上の型、`HANGUL_STAGES`（テストでは `require("../hangul-data.js")`）。
- Produces（`hangul-logic.js` の中身。ブラウザでは `window.HangulLogic`）:
  - `decompose(syllable: string): { l: string, v: string, t: string } | null` — ハングルの音節（U+AC00〜U+D7A3）を、互換字母（ㄱ、ㅏ など。`t` は終声で、なければ `""`）に分ける。音節でなければ `null`。
  - `isReadableAt(stages: Stage[], no: number, word: string): boolean` — 言葉のすべての音節で、`v` が段階 1〜`no` の文字に含まれ、`l` が `"ㅇ"` か段階 1〜`no` の文字に含まれ、`t` が `""`（`no` が 8 のときは段階 1〜7 の文字に含まれればよい）。音節以外が混ざれば `false`。
  - `makeQuiz(stages: Stage[], no: number, rng: () => number, opts?: { n?: number, canSpeak?: boolean }): Question[]` — `n` は既定 10、`canSpeak` は既定 `true`。`canSpeak` が `false` なら全問 `"see"`。最初の `min(n, 段階 no の文字数)` 問で、その段階の文字を1つずつ出す（順番はばらす）。残りはその段階から 7 割、前の段階から 3 割（段階1は全部その段階から）。選択肢は4つ。正解と同じ `say` または同じ `kana` を持つ文字は混ぜない。
  - `passed(correct: number, total: number): boolean` — `correct / total >= 0.8`（10問なら8問）。`total` が 0 なら `false`。
  - `emptyProgress(): Progress`、`normalizeProgress(raw: unknown): Progress` — 空・`null`・壊れた形は `emptyProgress()` に直す。
  - `isUnlocked(progress: Progress | null, no: number): boolean` — 段階1は常に開く。段階 n（n≥2）は `passed[n-1]` が真のとき開く。
  - `withPassed(progress: Progress, no: number): Progress`、`withRead(progress: Progress, ko: string): Progress` — 元を変えずに新しい値を返す。
  - `cardsToAdd(existing: { id: string }[], words: Word[]): Card[]` — `id` が `"h-" + ko` のカードが `existing` になければ、その言葉のカードを作って返す。

- [ ] **Step 1: テスト `test/hangul-logic.test.js` を書く。** 乱数は固定の種から作る（例: 簡単な線形合同法を `rng` として渡す）。名前と主張:
  - `decompose("가")` は `{l:"ㄱ",v:"ㅏ",t:""}`、`decompose("안")` は `t:"ㄴ"`、`decompose("a")` は `null`
  - `isReadableAt(stages, 1, "아이")` は真、`isReadableAt(stages, 1, "나")` は偽、`isReadableAt(stages, 3, "나")` は真、`isReadableAt(stages, 7, "안")` は偽、`isReadableAt(stages, 8, "안")` は真
  - `makeQuiz`: 全段階で、どの乱数でも ①ちょうど `n` 問 ②各問の `options` は4つで重ならない ③`options[answer]` が正解（`hear` は `ch`、`see` は `kana`）④正解以外の選択肢の文字は、正解と同じ `say` も同じ `kana` も持たない ⑤文字が `n` 以下の段階では、その段階の文字が全部1回は出る ⑥段階1の問題はすべて段階1の文字 ⑦（**Review Focus 1**）`canSpeak:false` で全問 `see`
  - `passed(8,10)` は真、`passed(7,10)` は偽、`passed(0,0)` は偽
  - （**Review Focus 3**）`normalizeProgress(null)`、`normalizeProgress("x")`、`normalizeProgress({passed: 3})` はどれも `emptyProgress()` と等しい。`isUnlocked(null, 1)` は真、`isUnlocked(null, 2)` は偽
  - `isUnlocked(withPassed(emptyProgress(), 1), 2)` は真で、元の `emptyProgress()` は変わらない
  - （**Review Focus 4**）`cardsToAdd([{id:"h-아이"}], [아이, 오이])` は 오이 だけのカード1枚を返し、そのカードは `cat:"ハングル"`、`en:""`、`id:"h-오이"`
- [ ] **Step 2: 失敗を確かめる。** Run: `node --test test/hangul-logic.test.js` / Expected: FAIL（関数がない）。
- [ ] **Step 3: `hangul-logic.js` を実装する。** `decompose` は Unicode の音節の計算（`0xAC00`、初声 `/588`、中声 `%588/28`、終声 `%28`）に、互換字母の対応表（初声19・中声21・終声28）を使う。ほかは上の仕様どおり。
- [ ] **Step 4: 全部のテストを通す。** Run: `node --test test/` / Expected: すべて PASS（Task 2 の「言葉が読める」テストも含む）。
- [ ] **Step 5: 確認。** `node --test test/` の出力に FAIL がないこと。

---

### Task 4: 既存のアプリとの橋

**Files:**
- Modify: `app.js`

**Interfaces:**
- Consumes: 既存の `speak(text, lang)`、`voices`、`store`、`toast`、`deck()`、`renderList()`、`#reset-all` の処理。
- Produces: `window.LD`
  - `speak(text: string, lang: "ko"): Promise<void>`（既存の `speak` と同じ）
  - `hasVoice(lang: "ko"): boolean`（`speechSynthesis` がなければ `false`、あれば `!!voices[lang]`）
  - `toast(msg: string): void`
  - `store: { get(key, default), set(key, value) }`（既存の `store`）
  - `addCards(cards: Card[]): number` — `imported` に追加して、実際に足した枚数を返す。`id` がすでにあれば足さない。足したら `renderList()` を呼ぶ。
  - 画面側が定義して、`app.js` が呼ぶ: `window.HangulUI.render(): void`（`HangulUI` がまだなければ何もしない）

- [ ] **Step 1: `app.js` を直す。** ①初期設定の `lang` を `"ko"` にする（保存済みの設定があればそれが優先される）。②`window.LD` を IIFE の最後に出す。③`#reset-all` の処理で `store.set("hangul", null)` も呼び、そのあと `window.HangulUI?.render()` を呼ぶ（**Review Focus 5**）。④`buildPlayQueue` の `due` と `fresh` で、選んだ言語に言葉がないカード（`langs.some((l) => c[l])` が偽）を除く（韓国語だけのカードが英語の自動再生に出ないように）。
- [ ] **Step 2: 確認（ブラウザ）。** `http://localhost:4330/` を開いて、既存の4画面がこれまでどおり動く（自動再生・単語帳・一覧）。コンソールにエラーがない。コンソールで `LD.addCards([{id:"x1",ja:"t",en:"",ko:"테",ko_kana:"テ",cat:"ハングル"}])` を2回続けて呼ぶと、1回目が `1`、2回目が `0`。確認後、「すべて消す」で `x1` が消える。

---

### Task 5: ハングルの画面（一覧と「学ぶ」）

**Files:**
- Create: `hangul-ui.js`
- Modify: `index.html`, `style.css`

**Interfaces:**
- Consumes: `window.LD`（Task 4）、`HANGUL_STAGES`（Task 2）、`window.HangulLogic`（Task 3）。
- Produces: `window.HangulUI.render(): void`。状態 `view = { screen: "list" | "learn" | "quiz" | "result" | "words", no?: number, quiz?: { qs: Question[], i: number, correct: number } }`。描画先は `#hangul-root`。進み具合は `LD.store.get("hangul")` を `normalizeProgress` で直して使い、保存は `LD.store.set("hangul", progress)`。

- [ ] **Step 1: `index.html` を直す。** ①`<section id="tab-hangul" class="tab active"><div id="hangul-root"></div></section>` を `#tab-play` の前に足し、`#tab-play` の `active` を外す。②`nav` の先頭に `<button data-tab="hangul" class="active">🔤<span>ハングル</span></button>` を足し、自動再生ボタンの `active` を外す。③`<script>` を `data.js`、`hangul-data.js`、`hangul-logic.js`、`app.js`、`hangul-ui.js` の順にする。④見出しの `<small>試作</small>` と `<title>` はそのまま。
- [ ] **Step 2: 一覧画面（`screen:"list"`）を実装する。** 8段階を縦に並べる。各行に、段階の番号・名前・文字の見出し（例: 「ㅏ ㅓ ㅗ ㅜ ㅡ ㅣ」）と、状態（「合格」「挑戦中」「ロック中」）を出す。ロック中は押せず、押すと `LD.toast("前の段階に合格すると開きます")`。押せる行は `screen:"learn"` に進む。先頭に「全部で8段階。前の段階に合格すると次が開きます」と一行。
- [ ] **Step 3: 「学ぶ」画面（`screen:"learn"`）を実装する。** 上に段階の名前と `intro`。文字をカードの格子で出し、各カードに `ch`（大きく）・`kana`・`hint`。カードを押すと `LD.speak(char.say, "ko")`。`LD.hasVoice("ko")` が偽なら上に「この端末では韓国語の声が見つかりません。音は出ませんが、文字と読みの練習はできます。」を出す。下に「クイズに進む」（`screen:"quiz"` へ。Task 6）と「一覧に戻る」。
- [ ] **Step 4: `style.css` に必要な見た目を足す。** 既存の色・ボタン（`wide`、`ghost`）を使い回し、新しく作るのは文字カードの格子（スマホで2〜3列）と段階の行だけ。文字は大きく（`ch` は 56px 以上）。
- [ ] **Step 5: 確認（ブラウザ・幅 390px）。** `http://localhost:4330/` を開くと最初にハングルの一覧が出る。段階1だけ押せて、段階2〜8は「ロック中」。段階1を開くと6枚のカードが出て、押すとコンソールにエラーが出ずに（声がなければメッセージが上に出て）動く。他の4画面は動く。

---

### Task 6: クイズと結果

**Files:**
- Modify: `hangul-ui.js`, `style.css`

**Interfaces:**
- Consumes: `HangulLogic.makeQuiz`、`passed`、`withPassed`、`isUnlocked`（Task 3）。`LD.hasVoice("ko")` を `canSpeak` に渡す。乱数は `Math.random`。
- Produces: `view.screen` の `"quiz"`、`"result"`。

- [ ] **Step 1: クイズ画面（`screen:"quiz"`）を実装する。** 「第 i / 10 問」。`hear` は大きな「🔊 もう一度聞く」ボタンと選択肢（文字）、表示のたびに自動で `LD.speak(q.say, "ko")`。`see` は `q.ch` を大きく出して選択肢（`kana`）。選択肢は4つの大きなボタン。押すと、正解は緑・不正解は赤で一瞬示し（二度押しは無視）、約0.8秒後に次の問題へ。不正解だった文字は、その回の最後の問題のあとに、もう一度だけ追加で出す（追加分は合格判定の分母に入れない）。
- [ ] **Step 2: 結果画面（`screen:"result"`）を実装する。** 点数「8 / 10」。`passed(correct, total)` が真なら「合格！」と次の段階が開いたことを出し、`withPassed` を保存して「言葉を読む」（`screen:"words"`、Task 7）と「次の段階へ」（最後の段階では出さない）。偽なら「もう少し。8問以上で合格です」と「もう一度やる」（新しいクイズ）「学ぶに戻る」。
- [ ] **Step 3: 確認（ブラウザ）。** 段階1のクイズを全部正解して「合格！」が出て、一覧で段階2が押せる。わざと3問まちがえると「もう少し」が出て、段階2は開かないまま。ブラウザで `speechSynthesis` がなくても（`hasVoice` が偽）、問題が「見て音を選ぶ」だけで最後まで進む。再読み込みしても合格が残っている。

---

### Task 7: 実在の言葉を読む

**Files:**
- Modify: `hangul-ui.js`, `style.css`

**Interfaces:**
- Consumes: `Stage.words`、`HangulLogic.cardsToAdd`、`withRead`、`LD.addCards`、`LD.store`。
- Produces: `view.screen === "words"`。

- [ ] **Step 1: 言葉の画面（`screen:"words"`）を実装する。** 段階の言葉を1つずつ出す。まず `ko` を大きく出して「読めますか？声に出してから押してください」。押すと、`kana` と `ja` を出して `LD.speak(word.ko, "ko")`、「読めた」「まだ」の2つのボタン。「読めた」は `LD.addCards(cardsToAdd(<LD.store.get("imported", [])>, [word]))` を呼んで `withRead` を保存し、足されたときだけ `LD.toast("単語帳に入れました")`。「まだ」は後ろに回して、あとでもう一度出す。全部「読めた」になったら「この段階の言葉はすべて読めました」と一覧に戻るボタン。
- [ ] **Step 2: 確認（ブラウザ）。** 段階1に合格して言葉に進み、「読めた」にした言葉が、単語帳の画面（言語を「韓国語」にして）に出る。同じ言葉を2回「読めた」にしても、一覧画面で2個にならない。「すべて消す」で、ハングルの進み具合も言葉も消える。

---

### Task 8: 仕上げ

**Files:**
- Modify: `README.md`、設計書（確認結果）

**Interfaces:**
- Consumes: 全 Task。

- [ ] **Step 1: `README.md` を直す。** 「できること」の先頭に「ハングル（8段階）」を足し、中身の一覧に新しいファイルを足す。動かし方の最後に `node --test test/` を足す。
- [ ] **Step 2: 通しの確認。** Run: `node --test test/` / Expected: すべて PASS。ブラウザで、幅 390px で、新しい状態（`localStorage` を空にして）から、段階1に合格 → 言葉を読む → 単語帳に出る → 段階2が開く、までを通す。
- [ ] **Step 3: 開発ダッシュボードを組み直す。** `list lingodrive` を読み、決まった内容（韓国語から・ハングル8段階・公開済み）に合わせて、残りのタスクを `update` / `move` / `add` / `done` で直す（理由に KD さんの言葉の要点を書く）。完了にしたものは KD さんに伝える。
- [ ] **Step 4: KD さんに、iPhone の実機で試してもらう（確認）。** 公開（push）は、ここで KD さんに聞く。許可が出たら公開して、公開先のアドレスで開けることを確かめる。コミットも KD さんが言ったとき。
