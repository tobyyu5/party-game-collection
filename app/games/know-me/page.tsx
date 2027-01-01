"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import GameHowTo from "@/components/game-how-to";
import { PartyGameRoomProvider, usePartyGameRoom } from "@/components/party-game-room";

type Mode = "guess" | "know" | "truth";
type Phase = "setup" | "target" | "handoff" | "guess" | "reveal" | "leaderboard";
type Question = { q: string; options?: string[] };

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

function KnowMeContent() {
  const room = usePartyGameRoom();
  const appliedRevision = useRef(-1);
  const [mode, setMode] = useState<Mode>("guess");
  const players = room.snapshot?.players.map(player => player.name) ?? [];
  const [target, setTarget] = useState(0);
  const [lastTarget, setLastTarget] = useState<number | null>(null);
  const [lastQuestionByMode, setLastQuestionByMode] = useState<Record<Mode, string>>({ guess: "", know: "", truth: "" });
  const [question, setQuestion] = useState<Question>(CHOICE_QUESTIONS[0]);
  const [phase, setPhase] = useState<Phase>("setup");
  const [answer, setAnswer] = useState("");
  const [truth, setTruth] = useState<"true" | "false" | null>(null);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [scores, setScores] = useState<Record<number, number>>({});
  const [guessIndex, setGuessIndex] = useState(0);
  const [notice, setNotice] = useState("");

  const guessers = useMemo(() => players.map((name, index) => ({ name, index })).filter(p => p.index !== target), [players, target]);
  const currentGuesser = guessers[guessIndex];
  const currentPlayerId = phase === "target" ? room.snapshot?.players[target]?.id : (currentGuesser ? room.snapshot?.players[currentGuesser.index]?.id : undefined);
  const isMyTurn = Boolean(currentPlayerId && currentPlayerId === room.playerId);

  useEffect(() => {
    const snapshot = room.snapshot;
    if (!snapshot || snapshot.session.revision === appliedRevision.current) return;
    appliedRevision.current = snapshot.session.revision;
    const state = snapshot.session.state as Record<string, unknown>;
    if (typeof state.mode !== "string") return;
    const nextMode = state.mode as Mode;
    const nextTarget = Number(state.target ?? 0);
    setMode(nextMode); setTarget(nextTarget); setLastTarget(typeof state.lastTarget === "number" ? state.lastTarget : null);
    setLastQuestionByMode((state.lastQuestionByMode as Record<Mode, string>) ?? { guess: "", know: "", truth: "" });
    setQuestion((state.question as Question) ?? CHOICE_QUESTIONS[0]);
    setPhase((snapshot.session.phase as Phase) ?? "setup");
    setGuessIndex(Number(state.guessIndex ?? 0));
    setScores((state.scores as Record<number, number>) ?? {});
    if (snapshot.session.phase === "reveal" || snapshot.session.phase === "leaderboard") {
      const privateStates = snapshot.private_states ?? {};
      const targetPrivate = privateStates[snapshot.players[nextTarget]?.id ?? ""] ?? {};
      const revealedAnswer = typeof targetPrivate.answer === "string" ? targetPrivate.answer : "";
      const revealedTruth = (targetPrivate.truth === "true" || targetPrivate.truth === "false" ? targetPrivate.truth : null) as "true" | "false" | null;
      const revealedGuesses = guessers.map(player => String(privateStates[snapshot.players[player.index]?.id ?? ""]?.guess ?? ""));
      setAnswer(revealedAnswer); setTruth(revealedTruth); setGuesses(revealedGuesses);
      if (snapshot.session.phase === "reveal" && nextMode !== "know") {
        const updatedScores = { ...((state.scores as Record<number, number>) ?? {}) };
        guessers.forEach((player, index) => {
          const correct = nextMode === "truth" ? revealedGuesses[index] === revealedTruth : revealedGuesses[index] === revealedAnswer;
          updatedScores[player.index] = (updatedScores[player.index] ?? 0) + (correct ? 1 : 0);
        });
        setScores(updatedScores);
      }
    } else {
      setAnswer(""); setTruth(null); setGuesses([]);
    }
    setNotice("");
  }, [room.snapshot?.session.revision]);

  async function syncSetup() {
    if (!room.isHost || !room.snapshot) return;
    try {
      await room.saveSession({ phase: "setup", state: { mode } });
      setNotice("本局玩法已同步給所有玩家。");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "設定同步失敗。");
    }
  }

  async function start() {
    if (!room.isHost || !room.snapshot) return;
    if (players.length < 3 || players.length > 8) { setNotice("需要 3～8 位玩家才能開始。"); return; }
    const targetPool = players.map((_, i) => i).filter(i => players.length < 2 || i !== lastTarget);
    const nextTarget = targetPool[Math.floor(Math.random() * targetPool.length)];
    const pool = mode === "guess" ? CHOICE_QUESTIONS : mode === "know" ? KNOW_QUESTIONS : TRUTH_QUESTIONS;
    const previousQuestion = lastQuestionByMode[mode];
    const questionPool = pool.filter(item => pool.length < 2 || item.q !== previousQuestion);
    const nextQuestion = questionPool[Math.floor(Math.random() * questionPool.length)];
    const nextHistory = { ...lastQuestionByMode, [mode]: nextQuestion.q };
    try {
      const privateStates = Object.fromEntries(room.snapshot.players.map(player => [player.id, {}]));
      await room.initializePrivateStates(privateStates);
      await room.saveSession({ phase: "target", roundNumber: 1, state: { mode, target: nextTarget, lastTarget: nextTarget, lastQuestionByMode: nextHistory, question: nextQuestion, guessIndex: 0, scores }, privateState: {} });
      setTarget(nextTarget); setLastTarget(nextTarget); setQuestion(nextQuestion); setLastQuestionByMode(nextHistory);
      setAnswer(""); setTruth(null); setGuesses([]); setGuessIndex(0); setNotice(""); setPhase("target");
    } catch (error) { setNotice(error instanceof Error ? error.message : "無法開始多人遊戲。"); }
  }
  async function beginGuesses() {
    if (!answer.trim()) { setNotice(mode === "truth" ? "請先寫下一句陳述。" : mode === "guess" ? "請先選擇一個答案。" : "請先輸入你的答案。"); return; }
    if (mode === "truth" && truth === null) { setNotice("請選擇這句陳述是真的還是假的。"); return; }
    try {
      await room.saveSession({ phase: "handoff", state: { mode, target, lastTarget, lastQuestionByMode, question, guessIndex: 0, scores }, privateState: { answer, truth } });
      setNotice(""); setGuessIndex(0); setPhase("handoff");
    } catch (error) { setNotice(error instanceof Error ? error.message : "答案同步失敗。"); }
  }
  function chooseGuess(value: string) {
    setGuesses(old => { const next = old.slice(); next[guessIndex] = value; return next; });
    setNotice("");
  }
  async function submitGuess(value: string) {
    if (!value.trim()) { setNotice("先寫下你的猜測再交棒。"); return; }
    const nextIndex = guessIndex + 1;
    const nextPhase = nextIndex >= guessers.length ? "reveal" : "handoff";
    try {
      const snap = await room.saveSession({ phase: nextPhase, state: { mode, target, lastTarget, lastQuestionByMode, question, guessIndex: nextIndex, scores }, privateState: { ...room.snapshot?.private_state, guess: value.trim() } });
      if (nextPhase === "reveal" && mode !== "know") {
        const targetPrivate = snap.private_states?.[snap.players[target]?.id ?? ""] ?? {};
        const correctAnswer = mode === "truth" ? targetPrivate.truth : targetPrivate.answer;
        const updatedScores = { ...scores };
        guessers.forEach((player, index) => {
          const guess = snap.private_states?.[snap.players[player.index]?.id ?? ""]?.guess;
          const correct = mode === "truth" ? guess === correctAnswer : guess === correctAnswer;
          updatedScores[player.index] = (updatedScores[player.index] ?? 0) + (correct ? 1 : 0);
        });
        setScores(updatedScores);
      }
      setNotice(""); setGuessIndex(nextIndex); setPhase(nextPhase as Phase);
    } catch (error) { setNotice(error instanceof Error ? error.message : "猜測同步失敗。"); }
  }
  async function reset() {
    if (!room.isHost || !room.snapshot) return;
    try {
      await room.initializePrivateStates(Object.fromEntries(room.snapshot.players.map(player => [player.id, {}])));
      await room.saveSession({ phase: "setup", state: {}, privateState: {} });
      setPhase("setup"); setAnswer(""); setTruth(null); setGuesses([]); setGuessIndex(0); setScores({}); setLastTarget(null); setLastQuestionByMode({ guess: "", know: "", truth: "" }); setNotice("");
    } catch (error) { setNotice(error instanceof Error ? error.message : "重設失敗。"); }
  }
  async function finishGame() {
    if (!room.isHost) return;
    try { await room.saveSession({ phase: "leaderboard", state: { mode, target, lastTarget, lastQuestionByMode, question, guessIndex, scores } }); setPhase("leaderboard"); }
    catch (error) { setNotice(error instanceof Error ? error.message : "無法結束遊戲。"); }
  }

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
      ]} note="建議 3–8 人。主角答案與每位玩家的猜測會分開保存，揭曉前不會傳給其他玩家。" />

      {phase === "setup" && <>
        {notice && <p className="broken-warning">{notice}</p>}
        <section className="broken-panel">
          <div className="step-label">01 — 選擇遊戲模式</div>
          <div className="know-mode-grid">{MODES.map(item => <button key={item.id} className={mode === item.id ? "know-mode selected" : "know-mode"} disabled={!room.isHost} onClick={() => { setMode(item.id); setNotice(""); }}>
            <small>MODE {item.no}</small><strong>{item.title}</strong><span>{item.sub}</span><p>{item.detail}</p>
          </button>)}</div>
        </section>
        <p className="room-settings-summary">目前本局玩法：{MODES.find(item => item.id === mode)?.title ?? "尚未設定"}{room.isHost ? " · 調整後請同步設定" : " · 房主設定"}</p>
        <section className="broken-panel">
          <div className="step-label">02 — 已加入玩家</div>
          <p className="know-help">至少 3 人，最多 8 人；每回合會隨機指定一位主角。</p>
          <div className="know-player-list">{players.map((name, i) => <label key={room.snapshot?.players[i]?.id ?? i}><span>PLAYER {String(i + 1).padStart(2, "0")}</span><strong>{name}{room.snapshot?.players[i]?.is_host ? " · 房主" : ""}</strong></label>)}</div>
        </section>
        <button className="game-secondary" disabled={!room.isHost} onClick={() => void syncSetup()}>同步本局設定</button>
        <button className="game-primary" disabled={!room.isHost || players.length < 3} onClick={() => void start()}>開始遊戲 <span>↗</span></button>
      </>}

      {phase === "target" && isMyTurn && <section className="broken-panel">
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

      {phase === "handoff" && currentGuesser && isMyTurn && <section className="broken-panel">
        <div className="step-label">NEXT PLAYER · 安全交棒</div>
        <h2>等待玩家 {currentGuesser.name}</h2>
        <p className="know-help">其他玩家請不要偷看主角答案。輪到你時，會在自己的裝置看到猜測任務。</p>
        <div className="know-question"><small>準備好了嗎？</small><strong>{currentGuesser.name}，輪到你了。</strong></div>
        <button className="game-primary" onClick={() => { setNotice(""); setPhase("guess"); }}>我是 {currentGuesser.name}，開始猜測 <span>↗</span></button>
      </section>}

      {phase === "guess" && currentGuesser && isMyTurn && <section className="broken-panel">
        <div className="step-label">GUESS {guessIndex + 1} / {guessers.length}</div>
        <h2>輪到 {currentGuesser.name} 猜測</h2>
        <p className="know-help">{mode === "guess" ? "猜主角會選哪個選項，不要偷看他的選擇。" : mode === "know" ? "根據你對主角的了解，寫下最接近的答案。答案會在揭曉時一起公開，由大家判斷誰最接近。" : "判斷主角寫下的陳述是真是假。"}</p>
        <div className="know-question"><small>{players[target]} 的問題</small><strong>{question.q}</strong></div>
        {mode === "truth" ? <div className="know-truth-select"><button className={guesses[guessIndex] === "true" ? "selected" : ""} onClick={() => chooseGuess("true")}>我猜是真的</button><button className={guesses[guessIndex] === "false" ? "selected" : ""} onClick={() => chooseGuess("false")}>我猜是假的</button></div> : mode === "guess" ? <div className="know-choice-list">{question.options?.map(option => <button key={option} className={guesses[guessIndex] === option ? "selected" : ""} onClick={() => chooseGuess(option)}>{option}</button>)}</div> : <textarea className="broken-textarea" rows={3} value={guesses[guessIndex] || ""} onChange={e => setGuesses(old => { const next = old.slice(); next[guessIndex] = e.target.value; return next; })} placeholder="寫下你的猜測……" />}
        <button className="game-primary" onClick={() => submitGuess(guesses[guessIndex] || "")}>送出猜測，交給下一位 <span>↗</span></button>
        {notice && <p className="broken-warning">{notice}</p>}
      </section>}

      {phase !== "setup" && phase !== "reveal" && !isMyTurn && <section className="broken-panel"><h2>等待其他玩家完成回合</h2><p>目前輪到 {phase === "target" ? players[target] : currentGuesser?.name ?? "下一位玩家"} 操作，答案與猜測會在揭曉時同步。</p></section>}
      {phase === "reveal" && <section className="broken-panel">
        <div className="step-label">THE REVEAL · 揭曉答案</div>
        <h2>{mode === "guess" ? "誰猜中了他的選擇？" : mode === "know" ? "誰最了解他的想法？" : "誰看穿了真心話？"}</h2>
        <div className="know-question"><small>主角的問題</small><strong>{question.q}</strong><p>{answer}</p>{mode === "truth" && <b>{truth === "true" ? "主角設定：這是真的" : "主角設定：這是假的"}</b>}{mode === "know" && <small>本模式不自動判分，請大家一起討論哪個猜測最接近。</small>}</div>
        <div className="know-results">{guessers.map((p, i) => <article key={p.index}><strong>{p.name}</strong><p>{mode === "truth" ? (guesses[i] === truth ? "猜對真偽" : "猜錯真偽") : guesses[i]}</p>{(mode === "truth" || mode === "guess") && <small>{mode === "truth" ? (guesses[i] === truth ? "答對" : "答錯") : (guesses[i] === answer ? "猜中！" : "沒猜中")}</small>}</article>)}</div>
        {mode !== "know" && <section className="know-scoreboard"><div className="step-label">SCOREBOARD · 累積積分</div><div className="know-results">{guessers.map((p, i) => { const correct = mode === "truth" ? guesses[i] === truth : guesses[i] === answer; return <article key={p.index}><strong>{p.name}</strong><p>{correct ? "+1 分" : "0 分"}</p><small>累積 {scores[p.index] || 0} 分</small></article>; })}</div><p className="know-help">每猜中一次得 1 分；分數會累計到你按下「回到設定」為止。</p></section>}
        <div className="know-player-actions"><button className="game-secondary" disabled={!room.isHost} onClick={() => void reset()}>回到設定</button><button className="game-secondary" disabled={!room.isHost} onClick={() => void finishGame()}>結束本場・查看排名</button><button className="game-primary" disabled={!room.isHost} onClick={() => void start()}>再玩一回合 ↗</button></div>
      </section>}
      {phase === "leaderboard" && <section className="broken-panel"><div className="step-label">FINAL RANKING · 最終排行榜</div><h2>本場遊戲最終排名</h2><p className="know-help">依照「默契猜猜樂」與「真心大考驗」累積的答對次數排名；「誰最懂我」由現場自行討論，不列入積分。</p><div className="know-results">{players.map((name, playerIndex) => ({ name, score: scores[playerIndex] || 0, playerIndex })).sort((a, b) => b.score - a.score).map((item, index, list) => { const rank = index > 0 && item.score === list[index - 1].score ? list.findIndex(entry => entry.score === item.score) + 1 : index + 1; return <article key={item.playerIndex}><strong>第 {rank} 名 · {item.name}</strong><p>{item.score} 分</p><small>{list[0]?.score === 0 ? "尚未產生積分" : rank === 1 ? (list.filter(entry => entry.score === item.score).length > 1 ? "並列冠軍" : "本場冠軍") : "繼續加油"}</small></article>; })}</div><div className="know-player-actions"><button className="game-secondary" onClick={() => setPhase("setup")}>繼續設定</button><button className="game-primary" onClick={start}>再玩一回合 ↗</button></div></section>}
      {phase !== "setup" && <button className="broken-exit" disabled={!room.isHost} onClick={() => void reset()}>結束遊戲，返回設定</button>}
    </section>
    <footer className="footer"><span>MAKE A MOMENT. MAKE A MEMORY.</span><span>PARTY GAME CLUB · GAME 05</span></footer>
  </main>;
}

export default function KnowMePage() {
  return <PartyGameRoomProvider gameSlug="know-me" maxPlayers={8}><KnowMeContent /></PartyGameRoomProvider>;
}
