# やさしい言葉の聞き流し 実装計画

> 進め方: KD さんの「作って」を受けて、この会話の中で自分で実装する（1タスク）。

**目的:** 1〜3語の汎用的な言葉を約100個入れ、自動再生で短い順に流す。
**設計書:** `docs/superpowers/specs/2027-01-01-easy-phrases-design.md`
**共通の決まり:** 韓国語は해요体、ko_kana 付き。id は `e0, e1, …`。絵文字は使わない。

## 確認の重点
- 全部に ja/en/ko/ko_kana があり、id が重ならない → テスト
- 言葉が短い（日本語14字以内、英語5語以内）→ テスト
- 「やさしい言葉」で仕事の文が流れない、「仕事の文」でやさしい言葉が流れない → ブラウザで確認

### Task 1: やさしい言葉とセット切り替え
**ファイル:** 作成 `easy-data.js`, `test/easy-data.test.js` / 変更 `app.js`（`deck()`, `buildPlayQueue()`, 設定）, `index.html`（選択欄と script）
**インターフェース:** `window.EASY_DECK`（ja/en/ko/ko_kana/cat の配列、短い順）。`settings.set` は `"easy" | "work" | "all"`、初期値 `"easy"`。
- [ ] 失敗するテストを書く（個数90以上、4項目あり、短さ、重複なし、短い順）→ 実行して失敗
- [ ] `easy-data.js` を作る（末尾で ja の長さ順に安定ソート。node からも読めるよう module.exports）
- [ ] `deck()` に `e` 始まりの id で足す。`buildPlayQueue()` で `settings.set` に合うものだけ使う
- [ ] 自動再生の画面に「言葉のセット」の選択欄を足し、変更を保存
- [ ] `node --test test/` が通ることと、ブラウザで3つのセットを確認
