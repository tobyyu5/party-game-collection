"use client";

import GameHowTo from "@/components/game-how-to";
import { PartyGameRoomProvider, usePartyGameRoom } from "@/components/party-game-room";

import { useEffect, useMemo, useRef, useState } from "react";
import { BROKEN_TELEPHONE_PROMPTS, type BrokenTelephoneDifficulty } from "@/lib/broken-telephone-prompts";

type Mode = "draw-chain" | "alternate" | "charades";
type StepKind = "text" | "draw" | "speak" | "act";
type Step = { player: number; kind: StepKind; value: string; label: string };

const MODES: { id: Mode; number: string; title: string; subtitle: string; flow: string }[] = [
  { id: "draw-chain", number: "01", title: "畫畫接力", subtitle: "文字先出發，接著讓畫面一路走樣。", flow: "文字描述 → 畫圖 → 畫圖 → …… → 文字描述" },
  { id: "alternate", number: "02", title: "圖文交替", subtitle: "文字與畫面輪流接棒，猜測越傳越歪。", flow: "畫圖 → 現場口頭描述 → 畫圖 → 現場口頭描述 → …… → 最後文字描述" },
  { id: "charades", number: "03", title: "動作接力", subtitle: "不能說話，只能靠動作把意思傳下去。", flow: "文字描述 → 比手畫腳 → 比手畫腳 → …… → 文字描述" },
];

function BrokenTelephoneContent() {
  const room = usePartyGameRoom();
  const appliedRevision = useRef(-1);
  const players = room.snapshot?.players ?? [];
  const [mode, setMode] = useState<Mode>("draw-chain");
  const [difficulty, setDifficulty] = useState<BrokenTelephoneDifficulty>("easy");
  const [isFinalTurn, setIsFinalTurn] = useState(false);
  const [phase, setPhase] = useState<"setup" | "source" | "handoff" | "turn" | "reveal">("setup");
  const [steps, setSteps] = useState<Step[]>([]);
  const [turn, setTurn] = useState(0);
  const isMyTurn = Boolean(room.snapshot && players[turn]?.id === room.playerId);
  const [prompt, setPrompt] = useState("");
  const [draft, setDraft] = useState("");
  const [brush, setBrush] = useState("#25241f");
  const [notice, setNotice] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const currentKind: StepKind = isFinalTurn ? "text" : (mode === "draw-chain" ? "draw" : mode === "alternate" ? (turn % 2 === 1 ? "draw" : "speak") : "act");
  const previous = steps[steps.length - 1];
  const filteredPrompts = useMemo(() => BROKEN_TELEPHONE_PROMPTS.filter(item => item.difficulty === difficulty), [difficulty]);

  useEffect(() => {
    const snapshot = room.snapshot;
    if (!snapshot || snapshot.session.revision === appliedRevision.current) return;
    appliedRevision.current = snapshot.session.revision;
    const state = snapshot.session.state as Record<string, unknown>;
    if (typeof state.mode !== "string") return;
    setMode(state.mode as Mode);
    setDifficulty((state.difficulty === "hell" ? "hell" : "easy") as BrokenTelephoneDifficulty);
    setPhase((typeof state.phase === "string" ? state.phase : "setup") as "setup" | "source" | "handoff" | "turn" | "reveal");
    setTurn(typeof state.turn === "number" ? state.turn : 0);
    setIsFinalTurn(Boolean(state.isFinalTurn));
    const firstPlayerPrivate = snapshot.private_states?.[snapshot.players[0]?.id ?? ""] ?? {};
    const revealedPrompt = typeof firstPlayerPrivate.prompt === "string" ? firstPlayerPrivate.prompt : "";
    setPrompt(state.phase === "reveal" ? revealedPrompt : (typeof snapshot.private_state.prompt === "string" ? snapshot.private_state.prompt : ""));
    const privateSteps = state.phase === "reveal" ? snapshot.players.map(player => snapshot.private_states?.[player.id]?.step).filter(Boolean) as Step[] : [];
    setSteps(privateSteps.length ? privateSteps : (state.lastStep ? [state.lastStep as Step] : []));
  }, [room.snapshot?.session.revision]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || phase !== "turn" || currentKind !== "draw") return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#fffdf8";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = 5;
  }, [phase, turn, currentKind]);

  async function syncSetup() {
    if (!room.isHost || !room.snapshot) return;
    try {
      await room.saveSession({ phase: "setup", state: { mode, difficulty, phase: "setup", turn: 0, isFinalTurn: false, lastStep: null } });
      setNotice("傳遞方式與題目難度已同步給所有玩家。");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "設定同步失敗。");
    }
  }

  async function startGame() {
    if (!room.isHost) return;
    if (players.length < 4 || players.length > 8) { setNotice("崩壞傳聲筒需要 4～8 位玩家。"); return; }
    if (mode === "alternate" && players.length % 2 === 0) { setNotice("圖文交替模式需要奇數位玩家。"); return; }
    const pool = filteredPrompts;
    const selected = pool[Math.floor(Math.random() * pool.length)];
    const privateStates = Object.fromEntries(players.map((player, index) => [player.id, index === 0 ? { prompt: selected.prompt } : {}]));
    try {
      await room.initializePrivateStates(privateStates);
      await room.saveSession({ phase: "source", roundNumber: 1, state: { mode, difficulty, phase: "source", turn: 0, isFinalTurn: false, lastStep: null }, privateState: privateStates[room.playerId] as Record<string, unknown> });
      setPrompt(selected.prompt); setSteps([]); setTurn(0); setIsFinalTurn(false); setDraft(""); setNotice(""); setPhase("source");
    } catch (error) { setNotice(error instanceof Error ? error.message : "無法開始多人遊戲。"); }
  }

  function saveStep(value: string) {
    const trimmed = value.trim();
    if (currentKind !== "act" && currentKind !== "speak" && !trimmed) { setNotice("先完成這一棒，再交給下一位。"); return; }
    const next: Step = { player: turn, kind: currentKind, value: currentKind === "act" ? "（現場比手畫腳，沒有文字紀錄）" : currentKind === "speak" ? "（現場口頭描述，沒有文字紀錄）" : trimmed, label: currentKind === "text" ? "文字描述" : currentKind === "draw" ? "畫圖" : currentKind === "speak" ? "口頭描述" : "比手畫腳" };
    const updated = [...steps, next];
    const nextTurn = isFinalTurn ? turn : turn + 1;
    const nextFinalTurn = !isFinalTurn && nextTurn === players.length - 1;
    const nextPhase = isFinalTurn ? "reveal" : "handoff";
    void room.saveSession({
      phase: nextPhase,
      state: { mode, difficulty, phase: nextPhase, turn: nextTurn, isFinalTurn: nextFinalTurn, lastStep: next, ...(isFinalTurn ? { prompt } : {}) },
      privateState: { ...room.snapshot?.private_state, ...(prompt ? { prompt } : {}), step: next }
    }).then(() => {
      setSteps(updated); setDraft(""); setNotice("");
      if (isFinalTurn) setPhase("reveal");
      else { setTurn(nextTurn); setIsFinalTurn(nextFinalTurn); setPhase("handoff"); }
    }).catch(error => setNotice(error instanceof Error ? error.message : "同步失敗，請再試一次。"));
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
  function reset() {
    if (!room.isHost) { setNotice("請由房主重新開始遊戲。"); return; }
    void room.saveSession({ phase: "setup", state: {} }).catch(error => setNotice(error instanceof Error ? error.message : "重設失敗。"));
    setPhase("setup"); setSteps([]); setPrompt(""); setTurn(0); setIsFinalTurn(false); setDraft(""); setNotice("");
  }

  return <main className="game-page broken-page">
    <header className="game-nav"><a href="/">← PARTY GAME CLUB</a><span>GAME 04 / BROKEN TELEPHONE</span></header>
    <section className="game-wrap broken-wrap">
      <p className="game-eyebrow">PASS IT ON. WATCH IT CHANGE.</p>
      <h1>崩壞傳聲筒</h1>
      <p className="game-intro">只有第一位看得到題目，接下來靠畫圖與表演一路傳遞，最後會變成什麼模樣？</p>
      <GameHowTo description="第一位玩家獨自查看原始題目，之後每位玩家只能根據上一棒留下的內容繼續傳遞，不能回頭查看原題或更早的紀錄。最後一位以文字寫下理解，才公開原題與完整傳遞過程。" items={[{label:"👥 遊玩人數",value:"建議 4–8 人"},{label:"✏️ 畫畫接力",value:"原始文字 → 連續畫圖 → 最後文字描述"},{label:"🔁 圖文交替",value:"畫圖與現場口頭描述輪流接棒，最後一棒由玩家手動指定為文字描述"},{label:"🎭 動作接力",value:"原始文字 → 連續比手畫腳 → 最後文字描述"}]} note="每棒只看上一棒內容；第一位看完原題後就不再顯示，直到最後揭曉。" />


      {phase === "setup" && room.isHost && <>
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
        <p className="broken-player-hint">建議 4–8 人參與。每位玩家使用自己的裝置加入房間；第一位玩家只看原始題目，之後每一棒只能看上一棒的內容，最後一位負責文字描述。圖文交替模式需使用奇數人數。</p>
        <button className="game-secondary" onClick={() => void syncSetup()}>同步本局設定</button>
        <button className="game-primary broken-start" disabled={!room.isHost} onClick={() => void startGame()}>抽出題目，開始傳遞 <span>↗</span></button>
        {notice && <p className="broken-notice">{notice}</p>}
      </>}

      {phase !== "setup" && phase !== "reveal" && !isMyTurn && <section className="broken-panel"><h2>等待輪到你</h2><p>目前由 {players[turn]?.name ?? "下一位玩家"} 操作。你會在自己的回合看到需要的內容。</p></section>}
      {phase === "setup" && !room.isHost && <section className="broken-panel"><h2>目前設定</h2><p>傳遞方式：{MODES.find(item => item.id === mode)?.title ?? "尚未設定"}</p><p>題目難度：{difficulty === "hell" ? "地獄" : "簡單"}</p><p>等待房主同步設定並開始遊戲。</p></section>}
      {phase === "source" && isMyTurn && <section className="broken-panel broken-handoff">
        <div className="step-label">ORIGINAL PROMPT · 僅限第一位玩家</div>
        <h2>請記住這個題目</h2>
        <p>只有第一位玩家可以看原始題目。看完後按下交棒按鈕；下一位玩家會在自己的裝置看到上一棒留下的內容。</p>
        <div className="broken-source"><small>本局原始題目</small><strong>{prompt}</strong></div>
        <button className="game-primary" onClick={() => {
          const sourceStep: Step = { player: 0, kind: "text", value: prompt, label: "原始題目" };
          setTurn(1); setIsFinalTurn(false); setDraft(""); setNotice(""); setPhase("handoff");
          void room.saveSession({
            phase: "handoff",
            state: { mode, difficulty, phase: "handoff", turn: 1, isFinalTurn: false, lastStep: sourceStep },
            privateState: { ...room.snapshot?.private_state, prompt, step: sourceStep }
          }).catch(error => setNotice(error instanceof Error ? error.message : "同步失敗"));
        }}>看完了，交給下一位 <span>↗</span></button>
      </section>}

      {phase === "handoff" && isMyTurn && <section className="broken-panel broken-handoff">
        <div className="step-label">NEXT PLAYER · 第 {turn + 1} 棒</div>
        <h2>等待下一位玩家</h2>
        <p>只有目前輪到的玩家可以操作；其他玩家會看到等待畫面。</p>
        <div className="broken-privacy">下一位玩家請勿偷看前面的紀錄。</div>
        {turn > 0 && !isFinalTurn && (mode !== "alternate" || turn % 2 === 0) && <button className="game-secondary" onClick={() => { setIsFinalTurn(true); setDraft(""); setNotice(""); setPhase("turn"); void room.saveSession({ phase: "turn", state: { mode, difficulty, phase: "turn", turn, isFinalTurn: true, lastStep: previous } }).catch(error => setNotice(error instanceof Error ? error.message : "同步失敗")); }}>由我負責最後一棒（文字描述）</button>}
        {mode === "alternate" && turn % 2 === 0 && !isFinalTurn && <p className="broken-warning">這一棒請依照上一位的畫作，在現場口頭描述給下一位聽；下一位只能根據聽到的內容畫圖。</p>}
        <button className="game-primary" onClick={() => { setDraft(""); setNotice(""); setPhase("turn"); void room.saveSession({ phase: "turn", state: { mode, difficulty, phase: "turn", turn, isFinalTurn, lastStep: previous } }).catch(error => setNotice(error instanceof Error ? error.message : "同步失敗")); }}>開始這一棒 <span>↗</span></button>
      </section>}

      {phase === "turn" && isMyTurn && <section className="broken-panel">
        <div className="step-label">第 {turn + 1} 棒</div>
        <h2>{currentKind === "text" ? "看完上一棒，寫下你的理解。" : currentKind === "draw" ? "請根據眼前內容畫下來。" : currentKind === "speak" ? "看著上一棒的畫作，口頭描述給下一位。" : "請用動作把內容演出來。"}</h2>
        <p className="broken-turn-hint">{currentKind === "text" ? "不要直接照抄題目，也不要向其他玩家求證。" : currentKind === "draw" ? "只能根據上一位口頭描述的內容作畫，不能查看更早的紀錄。" : currentKind === "speak" ? "請把上一棒的畫作口頭描述給下一位；不可寫字、不可讓下一位直接看畫作。" : "不能說話、不能比字，只能用肢體動作傳達。"}</p>
        {previous && previous.kind !== "act" && previous.kind !== "speak" ? <div className="broken-previous"><small>上一棒留下的內容 · {previous.label}</small>{previous.kind === "draw" ? <img src={previous.value} alt="上一位玩家的畫作" /> : <strong>{previous.value}</strong>}</div> : <div className="broken-previous"><small>{previous?.kind === "speak" ? "上一棒的口頭描述" : "上一棒的表演"}</small><strong>{previous?.kind === "speak" ? "請依照剛才聽到的口頭描述畫圖，不可查看更早的畫作或原始題目。" : "請觀察上一位玩家的動作，不要詢問題目或看更早的紀錄。"}</strong></div>}
        {currentKind === "text" && <><textarea className="broken-textarea" value={draft} onChange={event => setDraft(event.target.value)} placeholder="寫下你理解到的內容……" rows={4} /><button className="game-primary" onClick={() => saveStep(draft)}>交出文字描述 <span>↗</span></button></>}
        {currentKind === "speak" && <><div className="broken-act-card"><span>ORAL DESCRIPTION</span><strong>請把畫作內容口頭描述給下一位玩家。</strong><small>描述完成後交棒；下一位只能聽你的描述，不能看這張畫。</small></div><button className="game-primary" onClick={() => saveStep("（現場口頭描述，沒有文字紀錄）")}>描述完成，交給下一位 <span>↗</span></button></>}
        {currentKind === "draw" && <><div className="broken-canvas-wrap"><canvas ref={canvasRef} width={900} height={560} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} /></div><div className="broken-draw-tools"><button onClick={() => setBrush("#25241f")} className={brush === "#25241f" ? "active" : ""}>黑筆</button><button onClick={() => setBrush("#d66b4f")} className={brush === "#d66b4f" ? "active" : ""}>紅筆</button><button onClick={() => setBrush("#66806a")} className={brush === "#66806a" ? "active" : ""}>綠筆</button><button onClick={clearDrawing}>清除畫布</button></div><button className="game-primary" onClick={finishDrawing}>完成畫作，交給下一位 <span>↗</span></button></>}
        {currentKind === "act" && <><div className="broken-act-card"><span>NO TALKING</span><strong>看著上一位玩家的動作，<br/>用自己的方式再演一次。</strong><small>表演完成後，按下按鈕交棒。不要說出你猜到的內容。</small></div><button className="game-primary" onClick={() => saveStep("")}>表演完成，交給下一位 <span>↗</span></button></>}
        {notice && <p className="broken-notice">{notice}</p>}
      </section>}

      {phase === "reveal" && <section className="broken-panel">
        <div className="step-label">THE BIG REVEAL · 全部揭曉</div>
        <h2>看看這個題目走鐘到哪裡。</h2>
        <div className="broken-source broken-final-source"><small>原始題目</small><strong>{prompt}</strong></div>
        <div className="broken-timeline">{steps.map((step, index) => <article key={index} className="broken-timeline-item"><div><small>第 {step.player + 1} 棒</small><b>{step.label}</b></div>{step.kind === "draw" ? <img src={step.value} alt={`第 ${step.player + 1} 棒的畫作`} /> : <p>{step.value}</p>}</article>)}</div>
        <div className="broken-reveal-actions"><button className="game-secondary" onClick={reset}>回到設定</button><button className="game-primary" onClick={startGame}>再玩一局 <span>↗</span></button></div>
      </section>}
      {phase !== "setup" && <button className="broken-exit" onClick={reset}>結束本局，返回設定</button>}
    </section>
    <footer className="footer"><span>MAKE A MOMENT. MAKE A MEMORY.</span><span>PARTY GAME CLUB · GAME 04</span></footer>
  </main>;
}

export default function BrokenTelephonePage() {
  return <PartyGameRoomProvider gameSlug="broken-telephone" maxPlayers={8}><BrokenTelephoneContent /></PartyGameRoomProvider>;
}
