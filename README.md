# LingoDrive（試作）

タクシーの空車時間と隙間時間で、英語・韓国語の日常会話を身につけるための試作アプリ。
使ってみて「何が要るか」を確かめるためのもの。作り込みはしていない。

## 動かし方（Mac から iPhone へ）

```sh
cd ~/Desktop/CLAUDE/lingo-drive
python3 -m http.server 4330 --bind 0.0.0.0
```

iPhone を Mac と同じ Wi-Fi につなぎ、Safari で `http://<Mac の IP>:4330/` を開く
（IP は `ipconfig getifaddr en0` で確認）。共有ボタン →「ホーム画面に追加」。

## できること

- ハングル（8段階）: 母音 → 子音 → 濃音 → 複合母音 → パッチムの順に、見て・聞いて・クイズで覚える。合格（10問中8問）で次が開き、読めた言葉は単語帳に入る
- 自動再生: 日本語 → 考える間 → 外国語2回。ボタン1回で流れ続ける（空車用）
- 単語帳: めくって「もう一回 / OK / 簡単」。忘れかけたころにもう一度出す（停車中用）
- 一覧: 全部の言葉と次の復習日。押すと読み上げ
- 自分・取込: 暮らしの情報から Claude への頼み文を作ってコピー → 返ってきた JSON を貼って取り込む

## 中身

- `index.html` / `style.css` / `app.js`: 画面と動き（`app.js` の `window.LD` がハングルの画面への橋）
- `hangul-data.js`: ハングル8段階の文字と言葉 / `hangul-logic.js`: 問題づくり・合格・解放などの判断 / `hangul-ui.js`: ハングルの画面
- `voice-check.html`: 韓国語の声を聞き比べる使い捨てのページ
- `test/`: テスト（`node --test test/`）
- `data.js`: 最初から入っている言葉（仕事・日常、38個）
- データは iPhone のブラウザの中（localStorage）だけに保存する。読み上げは iPhone の内蔵音声を使う
