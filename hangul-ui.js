// ハングルの画面。判断は HangulLogic、読み上げ・保存・単語帳は window.LD にまかせる。
(() => {
  const S = window.HANGUL_STAGES, H = window.HangulLogic, LD = window.LD;
  const root = document.querySelector("#hangul-root");
  let view = { screen: "list" };
  const stopSound = () => { try { speechSynthesis.cancel(); } catch {} };

  const progress = () => H.normalizeProgress(LD.store.get("hangul", null));
  const save = (p) => LD.store.set("hangul", p);
  const stageOf = (no) => S[no - 1];
  let seqToken = 0;
  async function playSeq(items) {
    const my = ++seqToken;
    stopSound();
    for (const it of items) {
      if (my !== seqToken) return;
      await LD.speak(it.say, "ko");
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  function el(tag, cls, text, onclick) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (onclick) e.onclick = onclick;
    return e;
  }
  const go = (v) => { view = v; seqToken++; stopSound(); render(); };
  const button = (text, cls, fn) => el("button", cls, text, fn);

  // ---------- 一覧 ----------
  function renderList(p) {
    root.append(el("p", "hint", "全部で8段階。前の段階に合格すると次が開きます。"));
    for (const st of S) {
      const open = H.isUnlocked(p, st.no), done = p.passed[st.no] === true;
      const row = el("button", "hg-row" + (open ? "" : " locked"), null, () => {
        if (!open) return LD.toast("前の段階に合格すると開きます");
        go({ screen: "learn", no: st.no });
      });
      row.append(
        el("span", "hg-no", String(st.no)),
        (() => { const d = el("span", "hg-main"); d.append(el("b", null, st.title), el("small", null, st.chars.map((c) => c.ch).join("  "))); return d; })(),
        el("span", "hg-state", done ? "合格" : open ? "挑戦中" : "🔒")
      );
      root.append(row);
    }
  }

  // ---------- 学ぶ ----------
  function renderLearn(p) {
    const st = stageOf(view.no);
    root.append(el("h2", null, `${st.no}. ${st.title}`), el("p", "hint", st.intro));
    if (!LD.hasVoice("ko")) root.append(el("p", "hg-warn", "この端末では韓国語の声が見つかりません。音は出ませんが、文字と読みの練習はできます。"));
    const grid = el("div", "hg-grid");
    for (const c of st.chars) {
      const card = el("button", "hg-char", null, () => { stopSound(); LD.speak(c.say, "ko"); });
      card.append(el("div", "hg-ch", c.ch), el("div", "hg-kana", c.kana), el("div", "hg-hint", c.hint));
      grid.append(card);
    }
    root.append(grid, el("p", "hint", "文字を押すと音が鳴ります。"));
    root.append(el("h2", null, "発音のコツ"));
    const tips = el("ul", "hg-tips");
    for (const t of st.tips) tips.append(el("li", null, t));
    root.append(tips, el("h2", null, "聞き比べ"), el("p", "hint", "押すと、順番に聞かせます。違いを耳で確かめてください。"));
    for (const c of st.compare) {
      const row = el("button", "hg-cmp", null, () => playSeq(c.items));
      row.append(el("b", null, "▶ " + c.title), el("small", null, c.items.map((it) => it.label).join("  /  ")));
      root.append(row);
    }
    root.append(button("クイズに進む", "wide", () => startQuiz(st.no)));
    if (p.passed[st.no]) root.append(button("言葉を読む", "ghost", () => go({ screen: "words", no: st.no })));
    root.append(button("一覧に戻る", "ghost", () => go({ screen: "list" })));
  }

  // ---------- クイズ ----------
  function startQuiz(no) {
    const qs = H.makeQuiz(S, no, Math.random, { canSpeak: LD.hasVoice("ko") });
    go({ screen: "quiz", no, quiz: { qs, total: qs.length, i: 0, correct: 0, locked: false } });
  }

  function renderQuiz() {
    const q = view.quiz, cur = q.qs[q.i];
    root.append(el("div", "count", cur.extra ? "まちがえた問題をもう一度" : `第 ${q.i + 1} / ${q.total} 問`));
    const box = el("div", "card");
    if (cur.kind === "hear") {
      box.append(el("div", "hint", "聞こえた音の文字は？"), button("🔊 聞く", "wide", () => { stopSound(); LD.speak(cur.say, "ko"); }));
      setTimeout(() => { if (view.screen === "quiz" && view.quiz === q && q.qs[q.i] === cur) LD.speak(cur.say, "ko"); }, 150);
    } else {
      box.append(el("div", "hint", "この文字の音は？"), el("div", "hg-ch big", cur.ch));
    }
    const fb = el("div", "hg-fb", "下から選んでください");
    root.append(box, fb);
    const opts = el("div", "hg-opts");
    cur.options.forEach((label, idx) => {
      const b = button(label, "hg-opt", () => {
        if (q.locked) return;
        q.locked = true;
        const right = idx === cur.answer;
        [...opts.children].forEach((o) => o.classList.add("dim"));
        b.classList.remove("dim"); opts.children[cur.answer].classList.remove("dim");
        b.classList.add(right ? "right" : "wrong");
        if (!right) opts.children[cur.answer].classList.add("right");
        fb.className = "hg-fb " + (right ? "right" : "wrong");
        fb.textContent = right ? "⭕ 正解！" : `❌ 不正解　正解は「${cur.options[cur.answer]}」`;
        if (!right) { stopSound(); LD.speak(cur.say, "ko"); }
        if (!cur.extra) {
          if (right) q.correct++; else q.qs.push({ ...cur, extra: true });
        }
        setTimeout(() => {
          q.locked = false; q.i++;
          if (q.i >= q.qs.length) return go({ screen: "result", no: view.no, score: q.correct, total: q.total });
          stopSound(); render();
        }, right ? 900 : 2400);
      });
      opts.append(b);
    });
    root.append(opts);
  }

  // ---------- 結果 ----------
  function renderResult() {
    const { no, score, total } = view, ok = H.passed(score, total);
    root.append(el("h2", null, `${score} / ${total}`));
    if (ok) {
      const before = progress();
      save(H.withPassed(before, no));
      root.append(el("p", "hg-ok", "合格！"), el("p", "hint", no < S.length ? "次の段階が開きました。" : "すべての段階に合格しました。"));
      root.append(button("言葉を読む", "wide", () => go({ screen: "words", no })));
      if (no < S.length) root.append(button("次の段階へ", "ghost", () => go({ screen: "learn", no: no + 1 })));
    } else {
      root.append(el("p", "hint", "もう少し。8割（10問なら8問）以上で合格です。"));
      root.append(button("もう一度やる", "wide", () => startQuiz(no)), button("学ぶに戻る", "ghost", () => go({ screen: "learn", no })));
    }
    root.append(button("一覧に戻る", "ghost", () => go({ screen: "list" })));
  }

  // ---------- 言葉を読む ----------
  function renderWords(p) {
    const st = stageOf(view.no);
    if (!view.queue) view.queue = st.words.filter((w) => !p.read[w.ko]);
    root.append(el("h2", null, `${st.no}. ${st.title} の言葉`));
    if (!view.queue.length) {
      root.append(el("p", "hg-ok", "この段階の言葉はすべて読めました。"), el("p", "hint", "読めた言葉は単語帳（韓国語）に入っています。"));
      root.append(button("一覧に戻る", "wide", () => go({ screen: "list" })));
      return;
    }
    const w = view.queue[0];
    const box = el("div", "card");
    box.append(el("div", "hg-ch big", w.ko));
    if (!view.revealed) {
      box.append(el("div", "hint", "読めますか？声に出してから押してください。"));
      root.append(box, button("答えを見る", "wide", () => { view.revealed = true; render(); LD.speak(w.ko, "ko"); }));
    } else {
      box.append(el("div", "kana", w.kana), el("div", "big-ja", w.ja));
      root.append(box);
      const row = el("div", "grades");
      row.append(
        button("まだ", "again", () => { view.queue.push(view.queue.shift()); view.revealed = false; render(); }),
        button("もう一度聞く", "ghost", () => { stopSound(); LD.speak(w.ko, "ko"); }),
        button("読めた", "good", () => {
          save(H.withRead(progress(), w.ko));
          const added = LD.addCards(H.cardsToAdd(LD.store.get("imported", []), [w]));
          if (added) LD.toast("単語帳に入れました");
          view.queue.shift(); view.revealed = false; render();
        })
      );
      root.append(row);
    }
    root.append(button("一覧に戻る", "ghost", () => go({ screen: "list" })));
  }

  function render() {
    root.replaceChildren();
    const p = progress();
    if (view.screen === "list") renderList(p);
    else if (view.screen === "learn") renderLearn(p);
    else if (view.screen === "quiz") renderQuiz();
    else if (view.screen === "result") renderResult();
    else if (view.screen === "words") renderWords(p);
  }

  window.HangulUI = { render: () => { view = { screen: "list" }; render(); } };
  render();
})();
