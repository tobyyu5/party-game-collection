"use client";

import { useMemo, useState } from "react";
import GameHowTo from "@/components/game-how-to";

type Mode = "guess" | "know" | "truth";
type Phase = "setup" | "target" | "handoff" | "guess" | "reveal" | "leaderboard";
type Question = { q: string; options?: string[] };

const QUESTIONS: Question[] = [
  { q: "如果明天突然放假，你最想做什麼？" },
  { q: "你最不能接受朋友哪一種行為？" },
  { q: "你最想立刻學會哪一項技能？" },
  { q: "你最常因為什麼事情拖延？" },
  { q: "如果能免費去一個地方旅行，你會選哪裡？" },
  { q: "你最在意別人對你的哪一種印象？" },
  { q: "你覺得自己最像哪一種動物？" },
  { q: "你最想刪掉人生中的哪一段黑歷史？" },
  { q: "你最容易被哪一種小事收買？" },
  { q: "如果突然中了一百萬，你第一件事會做什麼？" },
  { q: "你最常使用哪一個表情符號？" },
  { q: "你最想和在場哪個人交換一天人生？" },
  { q: "你最害怕哪一種社交場合？" },
  { q: "你覺得自己最有魅力的地方是什麼？" },
  { q: "你最常對自己說的一句話是什麼？" },
  { q: "你最想重來一次的人生選擇是什麼？" },
  { q: "你最喜歡哪一種約會行程？" },
  { q: "你最不能沒有的日常小物是什麼？" },
  { q: "你最容易在哪種情況下失去理智？" },
  { q: "如果要在荒島生活，你會帶在場誰？" },
  { q: "你做過最衝動的一件事是什麼？" },
  { q: "你最希望別人主動理解你哪一點？" },
  { q: "如果能和一位名人吃飯，你會選誰？" },
  { q: "你覺得自己最需要改掉的習慣是什麼？" },
  { q: "哪一件小事最容易讓你心情變好？" },
  { q: "你最想和朋友一起完成什麼挑戰？" },
  { q: "如果明天要搬去另一個城市，你會選哪裡？" },
  { q: "你最常在哪件事情上花太多時間？" },
];

const CHOICE_QUESTIONS: Question[] = [
  { q: "突然多出一整天假期，你最想？", options: ["在家耍廢一整天", "立刻安排小旅行", "找朋友聚會", "完成拖很久的待辦"] },
  { q: "聚會中你通常是？", options: ["氣氛製造機", "安靜觀察的人", "到處聊天的人", "負責照顧大家的人"] },
  { q: "你最想收到哪種禮物？", options: ["實用生活用品", "有紀念價值的東西", "美食或大餐", "一趟旅行或體驗"] },
  { q: "遇到壓力時你通常會？", options: ["自己消化", "找朋友聊天", "先睡一覺", "立刻想辦法解決"] },
  { q: "旅行時你最重視？", options: ["美食", "風景與拍照", "行程充實", "放鬆不排行程"] },
  { q: "突然中了一百萬，你最可能先？", options: ["存起來", "買想要很久的東西", "安排旅行", "請大家吃飯"] },
];


const KNOW_QUESTIONS: Question[] = [
  { q: "最近有什麼事情讓你特別期待？" },
  { q: "你心情不好時，最希望朋友怎麼陪你？" },
  { q: "你最想和朋友一起完成哪件瘋狂的事？" },
  { q: "如果能安排一趟完全不用顧慮預算的旅行，你會怎麼安排？" },
  { q: "你覺得自己最容易被誤會的地方是什麼？" },
  { q: "你做過最不像自己的一件事是什麼？" },
  { q: "你最想收到哪一句真心的稱讚？" },
  { q: "如果能把一項生活技能練到滿級，你會選什麼？" },
  { q: "你最想和在場哪位朋友一起挑戰什麼？" },
  { q: "你理想中的完美週末會怎麼度過？" },
  { q: "你最珍惜朋友身上的哪個特質？" },
  { q: "有什麼事情是你一直想做，卻還沒開始的？" },
  { q: "你最想回到哪個人生階段再體驗一次？" },
  { q: "你覺得自己最值得驕傲的一件事是什麼？" },
  { q: "如果今天可以對十年前的自己說一句話，你會說什麼？" },
  { q: "你最不能接受別人用什麼方式對待你？" },
  { q: "你最想和大家分享的一個小秘密或冷知識是什麼？" },
  { q: "如果要用三個詞形容現在的自己，你會選哪三個？" },
];

const TRUTH_QUESTIONS: Question[] = [
  { q: "說一件你曾經做過、但在場的人可能完全不知道的事。" },
  { q: "說一件你曾經偷偷練習或學習的技能。" },
  { q: "說一個你曾經去過、但很少主動提起的地方。" },
  { q: "說一件你小時候深信不疑的事情。" },
  { q: "說一個你曾經買過、最後幾乎沒用過的東西。" },
  { q: "說一件你曾經因為害羞而沒做的事。" },
  { q: "說一個你曾經挑戰成功、原本以為做不到的目標。" },
  { q: "說一件你曾經為了朋友做過的瘋狂事。" },
  { q: "說一個你曾經迷上、現在想起來有點意外的興趣。" },
  { q: "說一件你曾經在旅行中遇到的意外插曲。" },
  { q: "說一個你曾經獨自完成、而且很有成就感的挑戰。" },
  { q: "說一件你曾經答應自己要戒掉、卻還沒成功的習慣。" },
  { q: "說一個你曾經認錯人或叫錯名字的尷尬經驗。" },
  { q: "說一件你曾經做過、家人可能不知道的事。" },
  { q: "說一個你曾經為了省錢做過的特別行動。" },
  { q: "說一件你曾經在公開場合出糗的經驗。" },
  { q: "說一個你曾經收到、至今還記得的禮物。" },
  { q: "說一件你曾經臨時起意就出發去做的事。" },
];

const MODES: { id: Mode; no: string; title: string; sub: string; detail: string }[] = [
  { id: "guess", no: "01", title: "默契猜猜樂", sub: "猜猜他會怎麼選", detail: "系統提供選項，主角先選一個答案，其他人各自猜他選哪個。" },
  { id: "know", no: "02", title: "誰最懂我", sub: "看誰真的了解你", detail: "主角自由輸入真實答案，其他人寫下自己的猜測，最後比對誰最接近。" },
  { id: "truth", no: "03", title: "真心大考驗", sub: "這句話是真的嗎？", detail: "指定玩家寫下一句關於自己的陳述，並標記真或假，其他人猜真假。" },
];

export default function KnowMePage() {
  const [mode, setMode] = useState<Mode>("guess");
  const [players, setPlayers] = useState(["玩家 1", "玩家 2", "玩家 3", "玩家 4"]);
  const [target, setTarget] = useState(0);
  const [lastTarget, setLastTarget] = useState<number | null>(null);
  const [lastQuestionByMode, setLastQuestionByMode] = useState<Record<Mode, string>>({ guess: "", know: "", truth: "" });
  const [question, setQuestion] = useState<Question>(QUESTIONS[0]);
  const [phase, setPhase] = useState<Phase>("setup");
  const [answer, setAnswer] = useState("");
  const [truth, setTruth] = useState<"true" | "false" | null>(null);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [scores, setScores] = useState<Record<number, number>>({});
  const [guessIndex, setGuessIndex] = useState(0);
  const [notice, setNotice] = useState("");

  const guessers = useMemo(() => players.map((name, index) => ({ name, index })).filter(p => p.index !== target), [players, target]);
  const currentGuesser = guessers[guessIndex];

  function updatePlayer(index: number, value: string) {
    setPlayers(old => old.map((name, i) => i === index ? value : name));
  }
  function removePlayer() {
    if (players.length <= 3) return;
    const removedIndex = players.length - 1;
    setPlayers(old => old.slice(0, -1));
    setScores(old => { const next = { ...old }; delete next[removedIndex]; return next; });
    setNotice("");
  }
  function start() {
    const clean = players.map((name, i) => name.trim() || `玩家 ${i + 1}`);
    const normalized = clean.map(name => name.toLocaleLowerCase());
    if (new Set(normalized).size !== normalized.length) { setNotice("玩家名稱不能重複，請先調整名單。"); return; }
    setPlayers(clean);
    const targetPool = clean.map((_, i) => i).filter(i => clean.length < 2 || i !== lastTarget);
    const nextTarget = targetPool[Math.floor(Math.random() * targetPool.length)];
    setTarget(nextTarget);
    setLastTarget(nextTarget);
    const pool = mode === "guess" ? CHOICE_QUESTIONS : mode === "know" ? KNOW_QUESTIONS : TRUTH_QUESTIONS;
    const previousQuestion = lastQuestionByMode[mode];
    const questionPool = pool.filter(item => pool.length < 2 || item.q !== previousQuestion);
    const nextQuestion = questionPool[Math.floor(Math.random() * questionPool.length)];
    setQuestion(nextQuestion);
    setLastQuestionByMode(old => ({ ...old, [mode]: nextQuestion.q }));
    setAnswer("");
    setTruth(null);
    setGuesses([]);
    setGuessIndex(0);
    setNotice("");
    setPhase("target");
  }
  function beginGuesses() {
    if (!answer.trim()) { setNotice(mode === "truth" ? "請先寫下一句陳述。" : mode === "guess" ? "請先選擇一個答案。" : "請先輸入你的答案。"); return; }
    if (mode === "truth" && truth === null) { setNotice("請選擇這句陳述是真的還是假的。"); return; }
    setNotice("");
    setGuessIndex(0);
    setPhase("handoff");
  }
  function chooseGuess(value: string) {
    setGuesses(old => { const next = old.slice(); next[guessIndex] = value; return next; });
    setNotice("");
  }
  function submitGuess(value: string) {
    if (!value.trim()) { setNotice("先寫下你的猜測再交棒。"); return; }
    const next = guesses.slice();
    next[guessIndex] = value.trim();
    setGuesses(next);
    setNotice("");
    if (guessIndex + 1 >= guessers.length) {
      if (mode !== "know") {
        setScores(old => {
          const updated = { ...old };
          guessers.forEach((player, index) => {
            const correct = mode === "truth" ? next[index] === truth : next[index] === answer;
            if (correct) updated[player.index] = (updated[player.index] || 0) + 1;
            else if (updated[player.index] === undefined) updated[player.index] = 0;
          });
          return updated;
        });
      }
      setPhase("reveal");
    }
    else { setGuessIndex(guessIndex + 1); setPhase("handoff"); }
  }
  function reset() { setPhase("setup"); setAnswer(""); setTruth(null); setGuesses([]); setGuessIndex(0); setScores({}); setLastTarget(null); setLastQuestionByMode({ guess: "", know: "", truth: "" }); setNotice(""); }

  return <main className="game-page know-me-page">
    <header className="game-nav"><a href="/">← PARTY GAME CLUB</a><span>GAME 05 / KNOW ME</span></header>
    <section className="game-wrap">
      <p className="game-eyebrow">HOW WELL DO YOU KNOW EACH OTHER?</p>
      <h1>你真的認識我嗎？</h1>
      <p className="game-intro">朋友之間的了解程度，今天就來驗收。</p>
      <GameHowTo description="選擇一種玩法並輸入玩家名稱。每回合系統指定一位主角，主角先回答，其他人輪流猜測；最後揭曉答案，看看誰最懂彼此。" items={[
        { label: "01 默契猜猜樂", value: "猜指定玩家會怎麼回答問題。" },
        { label: "02 誰最懂我", value: "主角與猜測者各自作答，揭曉後由大家判斷誰最接近。" },
        { label: "03 真心大考驗", value: "主角寫下一句陳述，其他人判斷真假。" },
        { label: "遊玩方式", value: "現場共用一支手機，輪流操作。" },
      ]} note="建議 3–8 人。這個版本先以單支手機輪流遊玩為主。" />

      {phase === "setup" && <>
        {notice && <p className="broken-warning">{notice}</p>}
        <section className="broken-panel">
          <div className="step-label">01 — 選擇遊戲模式</div>
          <div className="know-mode-grid">{MODES.map(item => <button key={item.id} className={mode === item.id ? "know-mode selected" : "know-mode"} onClick={() => { setMode(item.id); setNotice(""); }}>
            <small>MODE {item.no}</small><strong>{item.title}</strong><span>{item.sub}</span><p>{item.detail}</p>
          </button>)}</div>
        </section>
        <section className="broken-panel">
          <div className="step-label">02 — 玩家名單</div>
          <p className="know-help">至少 3 人，最多 8 人；每回合會隨機指定一位主角。</p>
          <div className="know-player-list">{players.map((name, i) => <label key={i}><span>PLAYER {String(i + 1).padStart(2, "0")}</span><input value={name} onChange={e => updatePlayer(i, e.target.value)} maxLength={12} /></label>)}</div>
          <div className="know-player-actions"><button disabled={players.length <= 3} onClick={removePlayer}>－ 移除玩家</button><button disabled={players.length >= 8} onClick={() => { setPlayers(p => [...p, `玩家 ${p.length + 1}`]); setNotice(""); }}>＋ 新增玩家</button></div>
        </section>
        <button className="game-primary" onClick={start}>開始遊戲 <span>↗</span></button>
      </>}

      {phase === "target" && <section className="broken-panel">
        <div className="step-label">YOUR TURN · 主角回合</div>
        <h2>請交給主角：{players[target]}</h2>
        <p className="know-help">{mode === "guess" ? "其他玩家先不要看螢幕。主角從選項中選出最符合自己的答案。" : mode === "know" ? "其他玩家先不要看螢幕。主角自由輸入自己的真實答案。" : "其他玩家先不要看螢幕。主角寫下一句關於自己的陳述，並私下設定真偽。"}</p>
        <div className="know-question"><small>本回合問題</small><strong>{question.q}</strong></div>
        {mode === "truth" && <p className="know-help">請寫下一句關於自己的陳述，可以是真的，也可以是假的；再私下標記真偽。</p>}
        {mode === "guess" ? <div className="know-choice-list">{question.options?.map(option => <button key={option} className={answer === option ? "selected" : ""} onClick={() => setAnswer(option)}>{option}</button>)}</div> : <textarea className="broken-textarea" rows={3} value={answer} onChange={e => setAnswer(e.target.value)} placeholder={mode === "truth" ? "寫下一句關於自己的陳述……" : "寫下你的真實答案……"} />}
        {mode === "truth" && <div className="know-truth-select"><button className={truth === "true" ? "selected" : ""} onClick={() => setTruth("true")}>這是真的</button><button className={truth === "false" ? "selected" : ""} onClick={() => setTruth("false")}>這是假的</button></div>}
        <button className="game-primary" onClick={beginGuesses}>完成回答，交給下一位 <span>↗</span></button>
        {notice && <p className="broken-warning">{notice}</p>}
      </section>}

      {phase === "handoff" && currentGuesser && <section className="broken-panel">
        <div className="step-label">PASS THE PHONE · 安全交棒</div>
        <h2>請把手機交給 {currentGuesser.name}</h2>
        <p className="know-help">上一位玩家請先放下手機，不要查看答案或猜測內容。下一位玩家拿到手機後，再按下方按鈕開始。</p>
        <div className="know-question"><small>準備好了嗎？</small><strong>{currentGuesser.name}，輪到你了。</strong></div>
        <button className="game-primary" onClick={() => { setNotice(""); setPhase("guess"); }}>我是 {currentGuesser.name}，開始猜測 <span>↗</span></button>
      </section>}

      {phase === "guess" && currentGuesser && <section className="broken-panel">
        <div className="step-label">GUESS {guessIndex + 1} / {guessers.length}</div>
        <h2>輪到 {currentGuesser.name} 猜測</h2>
        <p className="know-help">{mode === "guess" ? "猜主角會選哪個選項，不要偷看他的選擇。" : mode === "know" ? "根據你對主角的了解，寫下最接近的答案。答案會在揭曉時一起公開，由大家判斷誰最接近。" : "判斷主角寫下的陳述是真是假。"}</p>
        <div className="know-question"><small>{players[target]} 的問題</small><strong>{question.q}</strong></div>
        {mode === "truth" ? <div className="know-truth-select"><button className={guesses[guessIndex] === "true" ? "selected" : ""} onClick={() => chooseGuess("true")}>我猜是真的</button><button className={guesses[guessIndex] === "false" ? "selected" : ""} onClick={() => chooseGuess("false")}>我猜是假的</button></div> : mode === "guess" ? <div className="know-choice-list">{question.options?.map(option => <button key={option} className={guesses[guessIndex] === option ? "selected" : ""} onClick={() => chooseGuess(option)}>{option}</button>)}</div> : <textarea className="broken-textarea" rows={3} value={guesses[guessIndex] || ""} onChange={e => setGuesses(old => { const next = old.slice(); next[guessIndex] = e.target.value; return next; })} placeholder="寫下你的猜測……" />}
        <button className="game-primary" onClick={() => submitGuess(guesses[guessIndex] || "")}>送出猜測，交給下一位 <span>↗</span></button>
        {notice && <p className="broken-warning">{notice}</p>}
      </section>}

      {phase === "reveal" && <section className="broken-panel">
        <div className="step-label">THE REVEAL · 揭曉答案</div>
        <h2>{mode === "guess" ? "誰猜中了他的選擇？" : mode === "know" ? "誰最了解他的想法？" : "誰看穿了真心話？"}</h2>
        <div className="know-question"><small>主角的問題</small><strong>{question.q}</strong><p>{answer}</p>{mode === "truth" && <b>{truth === "true" ? "主角設定：這是真的" : "主角設定：這是假的"}</b>}{mode === "know" && <small>本模式不自動判分，請大家一起討論哪個猜測最接近。</small>}</div>
        <div className="know-results">{guessers.map((p, i) => <article key={p.index}><strong>{p.name}</strong><p>{mode === "truth" ? (guesses[i] === truth ? "猜對真偽" : "猜錯真偽") : guesses[i]}</p>{(mode === "truth" || mode === "guess") && <small>{mode === "truth" ? (guesses[i] === truth ? "答對" : "答錯") : (guesses[i] === answer ? "猜中！" : "沒猜中")}</small>}</article>)}</div>
        {mode !== "know" && <section className="know-scoreboard"><div className="step-label">SCOREBOARD · 累積積分</div><div className="know-results">{guessers.map((p, i) => { const correct = mode === "truth" ? guesses[i] === truth : guesses[i] === answer; return <article key={p.index}><strong>{p.name}</strong><p>{correct ? "+1 分" : "0 分"}</p><small>累積 {scores[p.index] || 0} 分</small></article>; })}</div><p className="know-help">每猜中一次得 1 分；分數會累計到你按下「回到設定」為止。</p></section>}
        <div className="know-player-actions"><button className="game-secondary" onClick={reset}>回到設定</button><button className="game-secondary" onClick={() => setPhase("leaderboard")}>結束本場・查看排名</button><button className="game-primary" onClick={start}>再玩一回合 ↗</button></div>
      </section>}
      {phase === "leaderboard" && <section className="broken-panel"><div className="step-label">FINAL RANKING · 最終排行榜</div><h2>本場遊戲最終排名</h2><p className="know-help">依照「默契猜猜樂」與「真心大考驗」累積的答對次數排名；「誰最懂我」由現場自行討論，不列入積分。</p><div className="know-results">{players.map((name, playerIndex) => ({ name, score: scores[playerIndex] || 0, playerIndex })).sort((a, b) => b.score - a.score).map((item, index, list) => { const rank = index > 0 && item.score === list[index - 1].score ? list.findIndex(entry => entry.score === item.score) + 1 : index + 1; return <article key={item.playerIndex}><strong>第 {rank} 名 · {item.name}</strong><p>{item.score} 分</p><small>{list[0]?.score === 0 ? "尚未產生積分" : rank === 1 ? (list.filter(entry => entry.score === item.score).length > 1 ? "並列冠軍" : "本場冠軍") : "繼續加油"}</small></article>; })}</div><div className="know-player-actions"><button className="game-secondary" onClick={() => setPhase("setup")}>繼續設定</button><button className="game-primary" onClick={start}>再玩一回合 ↗</button></div></section>}
      {phase !== "setup" && <button className="broken-exit" onClick={reset}>結束遊戲，返回設定</button>}
    </section>
    <footer className="footer"><span>MAKE A MOMENT. MAKE A MEMORY.</span><span>PARTY GAME CLUB · GAME 05</span></footer>
  </main>;
}
