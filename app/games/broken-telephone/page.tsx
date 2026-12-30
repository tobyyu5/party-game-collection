"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BROKEN_TELEPHONE_PROMPTS, type BrokenTelephoneDifficulty } from "@/lib/broken-telephone-prompts";

type Mode = "draw-chain" | "alternate" | "charades";
type StepKind = "text" | "draw" | "act";
type Step = { player: number; kind: StepKind; value: string; label: string };
type Player = { name: string };

const MODES: { id: Mode; number: string; title: string; subtitle: string; flow: string }[] = [
  { id: "draw-chain", number: "01", title: "畫畫接力", subtitle: "文字先出發，接著讓畫面一路走樣。", flow: "文字描述 → 畫圖 → 畫圖 → …… → 文字描述" },
  { id: "alternate", number: "02", title: "圖文交替", subtitle: "文字與畫面輪流接棒，猜測越傳越歪。", flow: "文字描述 → 畫圖 → 文字描述 → 畫圖 → …… → 文字描述" },
  { id: "charades", number: "03", title: "動作接力", subtitle: "不能說話，只能靠動作把意思傳下去。", flow: "文字描述 → 比手畫腳 → 比手畫腳 → …… → 文字描述" },
];

function kindFor(mode: Mode, index: number, total: number): StepKind {
  if (index === 0 || index === total - 1) return "text";
  if (mode === "draw-chain") return "draw";
  if (mode === "alternate") return index % 2 === 1 ? "draw" : "text";
  return "act";
}

export default function BrokenTelephonePage() {
  const [mode, setMode] = useState<Mode>("draw-chain");
  const [difficulty, setDifficulty] = useState<BrokenTelephoneDifficulty>("easy");
  const [players, setPlayers] = useState<Player[]>([{ name: "玩家 1" }, { name: "玩家 2" }, { name: "玩家 3" }, { name: "玩家 4" }, { name: "玩家 5" }]);
  const [phase, setPhase] = useState<"setup" | "handoff" | "turn" | "reveal">("setup");
  const [steps, setSteps] = useState<Step[]>([]);
  const [turn, setTurn] = useState(0);
  const [prompt, setPrompt] = useState("");
  const [draft, setDraft] = useState("");
  const [brush, setBrush] = useState("#25241f");
  const [notice, setNotice] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const modeInfo = MODES.find(item => item.id === mode)!;
  const currentKind = kindFor(mode, turn, players.length);
  const currentPlayer = players[turn];
  const previous = steps[steps.length - 1];
  const filteredPrompts = useMemo(() => BROKEN_TELEPHONE_PROMPTS.filter(item => item.difficulty === difficulty), [difficulty]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || phase !== "turn" || currentKind !== "draw") return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#fffdf8";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = 5;
  }, [phase, turn, currentKind]);

  function startGame() {
    if (players.length < 3) { setNotice("至少需要 3 位玩家才能開始。"); return; }
    if (mode === "alternate" && players.length % 2 === 0) { setNotice("圖文交替需要奇數人，才能確保最後一棒是文字描述。請增加或減少一位玩家。"); return; }
    const pool = filteredPrompts;
    const selected = pool[Math.floor(Math.random() * pool.length)];
    setPrompt(selected.prompt);
    setSteps([]);
    setTurn(0);
    setDraft("");
    setNotice("");
    setPhase("handoff");
  }

  function saveStep(value: string) {
    const trimmed = value.trim();
    if (currentKind !== "act" && !trimmed) { setNotice("先完成這一棒，再交給下一位。"); return; }
    const next: Step = { player: turn, kind: currentKind, value: currentKind === "act" ? "（現場比手畫腳，沒有文字紀錄）" : trimmed, label: currentKind === "text" ? "文字描述" : currentKind === "draw" ? "畫圖" : "比手畫腳" };
    const updated = [...steps, next];
    setSteps(updated);
    setDraft("");
    setNotice("");
    if (turn === players.length - 1) setPhase("reveal");
    else { setTurn(turn + 1); setPhase("handoff"); }
  }

  function pointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current; const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    drawingRef.current = true;
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath(); ctx.moveTo((event.clientX - rect.left) * canvas.width / rect.width, (event.clientY - rect.top) * canvas.height / rect.height);
    canvas.setPointerCapture(event.pointerId);
  }
  function pointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current; const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.strokeStyle = brush;
    ctx.lineTo((event.clientX - rect.left) * canvas.width / rect.width, (event.clientY - rect.top) * canvas.height / rect.height);
    ctx.stroke();
  }
  function pointerUp() { drawingRef.current = false; }
  function finishDrawing() {
    const data = canvasRef.current?.toDataURL("image/png");
    if (data) saveStep(data);
  }
  function clearDrawing() {
    const canvas = canvasRef.current; const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = "#fffdf8"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  function updatePlayer(index: number, name: string) {
    setPlayers(old => old.map((player, i) => i === index ? { name } : player));
  }
  function reset() { setPhase("setup"); setSteps([]); setPrompt(""); setTurn(0); setDraft(""); setNotice(""); }

  return <main className="game-page broken-page">
    <header className="game-nav"><a href="/">← PARTY GAME CLUB</a><span>GAME 04 / BROKEN TELEPHONE</span></header>
    <section className="game-wrap broken-wrap">
      <p className="game-eyebrow">PASS IT ON. WATCH IT CHANGE.</p>
      <h1>崩壞傳聲筒</h1>
      <p className="game-intro">一個題目，經過不同人的轉譯，最後會崩壞成什麼模樣？</p>

      {phase === "setup" && <>
        <section className="broken-panel">
          <div className="step-label">01 — 選擇傳遞方式</div>
          <div className="broken-mode-grid">{MODES.map(item => <button key={item.id} className={mode === item.id ? "broken-mode selected" : "broken-mode"} onClick={() => setMode(item.id)}>
            <small>MODE {item.number}</small><strong>{item.title}</strong><span>{item.subtitle}</span><b>{item.flow}</b>
          </button>)}</div>
        </section>
        <section className="broken-panel">
          <div className="step-label">02 — 選擇題目難度</div>
          <div className="broken-difficulty"><button className={difficulty === "easy" ? "selected" : ""} onClick={() => setDifficulty("easy")}><strong>簡單</strong><span>生活中看得到的物品或事物</span><small>100 題</small></button><button className={difficulty === "hell" ? "selected" : ""} onClick={() => setDifficulty("hell")}><strong>地獄</strong><span>一個主詞＋一個動作，加上情境修飾</span><small>100 題</small></button></div>
        </section>
        <section className="broken-panel">
          <div className="step-label">03 — 玩家名單</div>
          <div className="broken-player-list">{players.map((player, index) => <label key={index}><span>PLAYER {String(index + 1).padStart(2, "0")}</span><input value={player.name} maxLength={12} onChange={event => updatePlayer(index, event.target.value)} /></label>)}</div>
          <div className="broken-player-actions"><button onClick={() => setPlayers(old => old.length >= 12 ? old : [...old, { name: `玩家 ${old.length + 1}` }])} disabled={players.length >= 12}>＋ 增加玩家</button><button onClick={() => setPlayers(old => old.length <= 3 ? old : old.slice(0, -1))} disabled={players.length <= 3}>－ 移除最後一位</button><span>{players.length} 位玩家</span></div>
          {mode === "alternate" && players.length % 2 === 0 && <p className="broken-warning">圖文交替需要奇數人，確保最後一棒以文字描述收尾。</p>}
        </section>
        <button className="game-primary broken-start" onClick={startGame}>抽出題目，開始傳遞 <span>↗</span></button>
        {notice && <p className="broken-notice">{notice}</p>}
      </>}

      {phase === "handoff" && <section className="broken-panel broken-handoff">
        <div className="step-label">PASS THE PHONE · {turn + 1} / {players.length}</div>
        <h2>請交給 {currentPlayer.name}</h2>
        <p>確認只有這位玩家正在看螢幕，再開始這一棒。</p>
        <div className="broken-privacy">下一位玩家請勿偷看前面的紀錄。</div>
        <button className="game-primary" onClick={() => { setDraft(""); setNotice(""); setPhase("turn"); }}>我是 {currentPlayer.name}，開始這一棒 <span>↗</span></button>
      </section>}

      {phase === "turn" && <section className="broken-panel">
        <div className="step-label">PLAYER {turn + 1} / {players.length} · {currentPlayer.name}</div>
        <h2>{currentKind === "text" ? (turn === 0 ? "請把題目換句話說。" : "看完上一棒，寫下你的理解。") : currentKind === "draw" ? "請根據眼前內容畫下來。" : "請用動作把內容演出來。"}</h2>
        <p className="broken-turn-hint">{currentKind === "text" ? "不要直接照抄題目，也不要向其他玩家求證。" : currentKind === "draw" ? "不能寫字或數字，只能用圖畫表達。" : "不能說話、不能比字，只能用肢體動作傳達。"}</p>
        {turn === 0 ? <div className="broken-source"><small>本局原始題目</small><strong>{prompt}</strong></div> : previous && previous.kind !== "act" ? <div className="broken-previous"><small>上一棒留下的內容 · {previous.label}</small>{previous.kind === "draw" ? <img src={previous.value} alt="上一位玩家的畫作" /> : <strong>{previous.value}</strong>}</div> : <div className="broken-previous"><small>上一棒的表演</small><strong>請觀察上一位玩家的動作，不要詢問題目或看更早的紀錄。</strong></div>}
        {currentKind === "text" && <><textarea className="broken-textarea" value={draft} onChange={event => setDraft(event.target.value)} placeholder="寫下你理解到的內容……" rows={4} /><button className="game-primary" onClick={() => saveStep(draft)}>交出文字描述 <span>↗</span></button></>}
        {currentKind === "draw" && <><div className="broken-canvas-wrap"><canvas ref={canvasRef} width={900} height={560} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} /></div><div className="broken-draw-tools"><button onClick={() => setBrush("#25241f")} className={brush === "#25241f" ? "active" : ""}>黑筆</button><button onClick={() => setBrush("#d66b4f")} className={brush === "#d66b4f" ? "active" : ""}>紅筆</button><button onClick={() => setBrush("#66806a")} className={brush === "#66806a" ? "active" : ""}>綠筆</button><button onClick={clearDrawing}>清除畫布</button></div><button className="game-primary" onClick={finishDrawing}>完成畫作，交給下一位 <span>↗</span></button></>}
        {currentKind === "act" && <><div className="broken-act-card"><span>NO TALKING</span><strong>看著上一位玩家的動作，<br/>用自己的方式再演一次。</strong><small>表演完成後，按下按鈕交棒。不要說出你猜到的內容。</small></div><button className="game-primary" onClick={() => saveStep("")}>表演完成，交給下一位 <span>↗</span></button></>}
        {notice && <p className="broken-notice">{notice}</p>}
      </section>}

      {phase === "reveal" && <section className="broken-panel">
        <div className="step-label">THE BIG REVEAL · 全部揭曉</div>
        <h2>看看這個題目走鐘到哪裡。</h2>
        <div className="broken-source broken-final-source"><small>原始題目</small><strong>{prompt}</strong></div>
        <div className="broken-timeline">{steps.map((step, index) => <article key={index} className="broken-timeline-item"><div><small>PLAYER {step.player + 1} · {players[step.player]?.name}</small><b>{step.label}</b></div>{step.kind === "draw" ? <img src={step.value} alt={`玩家 ${step.player + 1} 的畫作`} /> : <p>{step.value}</p>}</article>)}</div>
        <div className="broken-reveal-actions"><button className="game-secondary" onClick={reset}>回到設定</button><button className="game-primary" onClick={startGame}>再玩一局 <span>↗</span></button></div>
      </section>}
      {phase !== "setup" && <button className="broken-exit" onClick={reset}>結束本局，返回設定</button>}
    </section>
    <footer className="footer"><span>MAKE A MOMENT. MAKE A MEMORY.</span><span>PARTY GAME CLUB · GAME 04</span></footer>
  </main>;
}
