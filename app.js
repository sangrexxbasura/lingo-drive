// LingoDrive 試作。データはこの端末（ブラウザ）の中だけに保存する。
(() => {
  const $ = (s) => document.querySelector(s);
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem("ld." + k)) ?? d; } catch { return d; } },
    set: (k, v) => localStorage.setItem("ld." + k, JSON.stringify(v)),
  };

  // ---------- データ ----------
  function deck() {
    const starter = window.STARTER_DECK.map((c, i) => ({ ...c, id: "s" + i }));
    const easy = (window.EASY_DECK || []).map((c, i) => ({ ...c, id: "e" + i }));
    return starter.concat(easy, store.get("imported", []));
  }
  let srs = store.get("srs", {});     // "id:lang" -> {due, ivl, ease, reps}
  let heard = store.get("heard", {}); // id -> 自動再生で聞いた回数
  const settings = Object.assign(
    { lang: "ko", set: "easy", think: 3, rateEn: 0.9, rateKo: 0.8, newPer: 10 },
    store.get("settings", {})
  );
  const saveSettings = () => store.set("settings", settings);
  const langsOf = () => (settings.lang === "both" ? ["en", "ko"] : [settings.lang]);
  const DAY = 86400000;
  // 自動再生で使う言葉のセット: easy=やさしい言葉（id が e）、work=それ以外（仕事の文・取り込み）、all=全部
  const inSet = (c) => settings.set === "all" || (settings.set === "easy") === c.id.startsWith("e");

  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.remove("hidden");
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add("hidden"), 2200);
  }

  // ---------- 読み上げ（iPhone の内蔵音声） ----------
  let voices = {};
  function loadVoices() {
    const all = speechSynthesis.getVoices();
    const pick = (pre) => {
      const c = all.filter((v) => v.lang.replace("_", "-").startsWith(pre));
      return c.find((v) => /premium|enhanced|拡張/i.test(v.name)) || c.find((v) => v.localService) || c[0];
    };
    voices = { ja: pick("ja"), en: pick("en-US") || pick("en"), ko: pick("ko") };
  }
  loadVoices();
  speechSynthesis.onvoiceschanged = loadVoices;

  function speak(text, lang) {
    return new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = { ja: "ja-JP", en: "en-US", ko: "ko-KR" }[lang];
      if (voices[lang]) u.voice = voices[lang];
      u.rate = lang === "en" ? settings.rateEn : lang === "ko" ? settings.rateKo : 1;
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      u.onend = finish; u.onerror = finish;
      // iPhone で終わりの合図が来ないことがあるので、長さから見積もった時間で打ち切る
      setTimeout(finish, 2500 + text.length * 250 / u.rate);
      speechSynthesis.speak(u);
    });
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---------- 自動再生 ----------
  let playing = false, wakeLock = null;

  function buildPlayQueue() {
    const now = Date.now(), langs = langsOf(), cards = deck().filter(inSet);
    const due = cards.filter((c) => langs.some((l) => c[l] && srs[c.id + ":" + l] && srs[c.id + ":" + l].due <= now));
    const fresh = cards
      .filter((c) => langs.some((l) => c[l]) && langs.every((l) => !srs[c.id + ":" + l]))
      .sort((a, b) => (heard[a.id] || 0) - (heard[b.id] || 0))
      .slice(0, settings.newPer);
    let q = due.concat(fresh);
    if (!q.length) q = cards.slice().sort(() => Math.random() - 0.5).slice(0, 20);
    return q;
  }

  async function playLoop() {
    while (playing) {
      const q = buildPlayQueue();
      for (let i = 0; i < q.length && playing; i++) {
        const c = q[i];
        $("#play-count").textContent = `${i + 1} / ${q.length}`;
        $("#play-ja").textContent = c.ja;
        $("#play-target").textContent = ""; $("#play-kana").textContent = "";
        await speak(c.ja, "ja");
        if (!playing) break;
        await wait(settings.think * 1000);
        for (const l of langsOf()) {
          if (!playing || !c[l]) continue;
          $("#play-target").textContent = c[l];
          $("#play-kana").textContent = l === "ko" ? c.ko_kana || "" : "";
          await speak(c[l], l); if (!playing) break;
          await wait(1200);
          await speak(c[l], l); if (!playing) break;
          await wait(2500); // まねて言う時間
        }
        heard[c.id] = (heard[c.id] || 0) + 1; store.set("heard", heard);
        await wait(800);
      }
    }
  }

  async function togglePlay() {
    const btn = $("#play-btn");
    if (playing) {
      playing = false; speechSynthesis.cancel();
      btn.textContent = "再生"; btn.classList.remove("stop");
      if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
      return;
    }
    playing = true; btn.textContent = "止める"; btn.classList.add("stop");
    // iPhone は、ボタンを押した直後に始めない読み上げを無音で捨てる。先に読み上げを始め、画面を明るく保つ頼みは待たない
    playLoop();
    try {
      navigator.wakeLock?.request("screen").then((l) => {
        if (playing) wakeLock = l; else l.release().catch(() => {});
      }, () => {});
    } catch {}
  }

  // ---------- 単語帳（忘れかけたころにもう一度出す） ----------
  let cur = null, sessionAgain = [];

  function nextCard() {
    const now = Date.now(), cards = deck(), langs = langsOf();
    const items = [];
    for (const c of cards) for (const l of langs) if (c[l]) items.push({ c, l, s: srs[c.id + ":" + l] });
    const due = items.filter((x) => x.s && x.s.due <= now).sort((a, b) => a.s.due - b.s.due);
    const fresh = items.filter((x) => !x.s);
    const learnedToday = store.get("newToday", { d: "", n: 0 });
    const today = new Date().toDateString();
    const newLeft = learnedToday.d === today ? Math.max(0, settings.newPer - learnedToday.n) : settings.newPer;
    $("#card-stats").textContent = `復習 ${due.length} ・ 今日の新しい言葉 あと ${Math.min(newLeft, fresh.length)}`;
    return due[0] || (newLeft > 0 ? fresh[0] : null) || sessionAgain.shift() || null;
  }

  function showCard() {
    cur = nextCard();
    $("#card-back").classList.add("hidden");
    $("#grade-btns").classList.add("hidden");
    $("#flip-btn").classList.remove("hidden");
    if (!cur) {
      $("#card-ja").textContent = "今日の分は終わりです";
      $("#flip-btn").classList.add("hidden");
      return;
    }
    $("#card-ja").textContent = cur.c.ja;
    $("#card-target").textContent = cur.c[cur.l];
    $("#card-kana").textContent = cur.l === "ko" ? cur.c.ko_kana || "" : "";
  }

  function flip() {
    if (!cur) return;
    $("#card-back").classList.remove("hidden");
    $("#grade-btns").classList.remove("hidden");
    $("#flip-btn").classList.add("hidden");
    speechSynthesis.cancel(); speak(cur.c[cur.l], cur.l);
  }

  function grade(g) {
    if (!cur) return;
    const key = cur.c.id + ":" + cur.l;
    const s = srs[key] || { ivl: 0, ease: 2.5, reps: 0 };
    if (!srs[key]) {
      const today = new Date().toDateString();
      const nt = store.get("newToday", { d: today, n: 0 });
      store.set("newToday", nt.d === today ? { d: today, n: nt.n + 1 } : { d: today, n: 1 });
    }
    if (g === 0) {
      s.reps = 0; s.ivl = 0; s.ease = Math.max(1.3, s.ease - 0.2);
      s.due = Date.now() + 60000;
      sessionAgain.push(cur);
    } else {
      s.ivl = s.reps === 0 ? (g === 2 ? 3 : 1) : s.reps === 1 ? (g === 2 ? 6 : 3) : Math.round(s.ivl * s.ease * (g === 2 ? 1.3 : 1));
      if (g === 2) s.ease += 0.15;
      s.reps++; s.due = Date.now() + s.ivl * DAY;
    }
    srs[key] = s; store.set("srs", srs);
    showCard();
  }

  // ---------- 一覧 ----------
  function renderList() {
    const langs = langsOf(), cards = deck().filter((c) => langs.some((l) => c[l]));
    $("#list-count").textContent = `全部で ${cards.length} 個`;
    $("#list").innerHTML = "";
    for (const c of cards) {
      const li = document.createElement("li");
      const st = langs.filter((l) => c[l]).map((l) => srs[c.id + ":" + l]).filter(Boolean);
      const meta = st.length ? `次の復習: ${new Date(Math.min(...st.map((s) => s.due))).toLocaleDateString("ja-JP")}` : "まだ覚えていない";
      li.innerHTML = `<div class="ja"></div><div class="en"></div><div class="ko"></div><div class="meta"></div>`;
      li.querySelector(".ja").textContent = c.ja;
      li.querySelector(".en").textContent = langs.includes("en") ? c.en || "" : "";
      li.querySelector(".ko").textContent = langs.includes("ko") && c.ko ? `${c.ko}（${c.ko_kana || ""}）` : "";
      li.querySelector(".meta").textContent = `${c.cat || ""} ・ ${meta}`;
      li.onclick = () => { speechSynthesis.cancel(); langs.forEach((l) => c[l] && speak(c[l], l)); };
      $("#list").appendChild(li);
    }
  }

  // ---------- 自分の情報・頼み文・取り込み ----------
  const pFields = ["job", "family", "life", "hobby", "scene", "num"];
  const profile = store.get("profile", {
    job: "タクシー運転手。外国人観光客のお客さんを乗せることがある。",
  });
  pFields.forEach((f) => {
    const el = $("#p-" + f);
    if (profile[f] != null) el.value = profile[f];
    el.addEventListener("input", () => { profile[f] = el.value; store.set("profile", profile); });
  });

  function buildPrompt() {
    const existing = deck().map((c) => c.ja).join(" / ");
    return `あなたは語学の先生です。以下の人が「日常会話ができるようになる」ための英語と韓国語の例文を ${profile.num || 50} 個作ってください。
その人が実際の生活でよく言いそうなこと・聞きそうなことを優先してください。

【仕事】${profile.job || "（未記入）"}
【家族構成】${profile.family || "（未記入）"}
【生活スタイル】${profile.life || "（未記入）"}
【趣味】${profile.hobby || "（未記入）"}
【話したい相手・場面】${profile.scene || "（未記入）"}

条件:
- 短く、自然な話し言葉にする（教科書的すぎない）
- 初心者向け。易しいものから順に並べる
- 韓国語は丁寧な「〜요」体を基本にする
- ko_kana には韓国語の読み方をカタカナで書く
- cat には「仕事」「家族」「趣味」「日常」などの分類を書く
- すでに持っている次の文とは重ならないようにする: ${existing}

出力は次の形の JSON の配列だけにしてください。説明文は書かないでください。
[{"ja":"日本語","en":"English","ko":"한국어","ko_kana":"カタカナ","cat":"分類"}]`;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    const ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.top = "-1000px";
    document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy"); ta.remove();
    return ok ? Promise.resolve() : Promise.reject();
  }

  function importDeck() {
    const raw = $("#import-box").value;
    const msg = $("#import-msg");
    try {
      const json = JSON.parse(raw.slice(raw.indexOf("["), raw.lastIndexOf("]") + 1));
      const known = new Set(deck().map((c) => c.ja));
      const stamp = Date.now();
      const add = json
        .filter((x) => x && x.ja && (x.en || x.ko) && !known.has(x.ja))
        .map((x, i) => ({ id: `u${stamp}-${i}`, ja: x.ja, en: x.en || "", ko: x.ko || "", ko_kana: x.ko_kana || "", cat: x.cat || "" }));
      store.set("imported", store.get("imported", []).concat(add));
      msg.textContent = `${add.length} 個を取り込みました（重なっていた ${json.length - add.length} 個は飛ばしました）。`;
      $("#import-box").value = "";
      renderList();
    } catch {
      msg.textContent = "読み取れませんでした。Claude の返事を [ から ] まで、そのまま貼ってください。";
    }
  }

  // ---------- 画面の切り替え・ボタン ----------
  function showTab(name) {
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.id === "tab-" + name));
    document.querySelectorAll("nav button").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
    if (name === "cards") showCard();
    if (name === "list") renderList();
  }
  document.querySelectorAll("nav button").forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));

  $("#lang").value = settings.lang;
  $("#set").value = settings.set;
  $("#set").onchange = (e) => { settings.set = e.target.value; saveSettings(); };
  $("#lang").onchange = (e) => { settings.lang = e.target.value; saveSettings(); sessionAgain = []; showCard(); renderList(); };

  const bindRange = (id, key, fmt = (v) => v) => {
    const el = $("#" + id), out = $("#" + id + "-v");
    el.value = settings[key];
    const upd = () => { settings[key] = parseFloat(el.value); if (out) out.textContent = fmt(settings[key]); saveSettings(); };
    el.oninput = upd; upd();
  };
  bindRange("think", "think");
  bindRange("rate-en", "rateEn", (v) => v.toFixed(2));
  bindRange("rate-ko", "rateKo", (v) => v.toFixed(2));
  $("#new-per").value = settings.newPer;
  $("#new-per").onchange = (e) => { settings.newPer = Math.max(0, parseInt(e.target.value) || 0); saveSettings(); };

  $("#play-btn").onclick = togglePlay;
  $("#flip-btn").onclick = flip;
  $("#card").onclick = flip;
  $("#speak-btn").onclick = () => { if (cur) { speechSynthesis.cancel(); speak(cur.c[cur.l], cur.l); } };
  document.querySelectorAll("#grade-btns button").forEach((b) => (b.onclick = () => grade(+b.dataset.g)));
  $("#copy-prompt").onclick = () =>
    copyText(buildPrompt()).then(() => toast("コピーしました。Claude アプリに貼って送ってください"), () => toast("コピーできませんでした"));
  $("#import-btn").onclick = importDeck;
  $("#reset-progress").onclick = () => {
    if (!confirm("覚えた記録を消します。よろしいですか？")) return;
    srs = {}; heard = {}; store.set("srs", srs); store.set("heard", heard); store.set("newToday", null);
    toast("記録を消しました");
  };
  $("#reset-all").onclick = () => {
    if (!confirm("取り込んだ言葉と記録をすべて消します。よろしいですか？")) return;
    store.set("imported", []); srs = {}; heard = {}; store.set("srs", srs); store.set("heard", heard); store.set("newToday", null);
    store.set("hangul", null);
    renderList(); toast("すべて消しました");
    if (window.HangulUI) window.HangulUI.render();
  };

  // ---------- ハングルの画面に渡す橋 ----------
  window.LD = {
    speak,
    hasVoice: (lang) => typeof speechSynthesis !== "undefined" && !!voices[lang],
    toast,
    store,
    addCards(cards) {
      const list = store.get("imported", []);
      const have = new Set(list.map((c) => c.id).concat(window.STARTER_DECK.map((_, i) => "s" + i)));
      const add = cards.filter((c) => !have.has(c.id));
      if (add.length) { store.set("imported", list.concat(add)); renderList(); }
      return add.length;
    },
  };
})();
