"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type ModeId = "color" | "command" | "chaos";
type Stage = "welcome" | "setup" | "rules" | "ready" | "countdown" | "playing" | "review" | "modeResult" | "final";
type Signal = { label: string; color: string; shape?: string; action: string; noAction?: boolean };

const MODES: { id: ModeId; number: string; title: string; subtitle: string; tone: string; description: string; rules: string[] }[] = [
  { id: "color", number: "01", title: "眼明手快", subtitle: "看顏色，做動作", tone: "mint", description: "看到顏色就立刻做出對應動作，灰色是陷阱，必須保持不動。", rules: ["紅色＝拍手", "藍色＝舉手", "綠色＝蹲下", "黃色＝摸頭", "灰色＝保持不動"] },
  { id: "command", number: "02", title: "指令陷阱", subtitle: "看懂文字，不要被騙", tone: "amber", description: "以文字指令為準。遇到「不要」指令時，改做指定動作以外的下一個動作；「不要動」則完全不動。", rules: ["拍手／舉手／蹲下／摸頭＝照文字做", "不要拍手＝舉手", "不要舉手＝蹲下", "不要蹲下＝摸頭", "不要摸頭＝拍手", "不要動＝保持不動"] },
  { id: "chaos", number: "03", title: "極限混亂", subtitle: "顏色 × 圖案，雙重判斷", tone: "violet", description: "同時判斷顏色與圖案，只有組合完全符合才做動作。", rules: ["紅色＋圓形＝拍手", "紅色＋三角形＝舉手", "藍色＋圓形＝蹲下", "藍色＋三角形＝摸頭", "灰色＋任意圖案＝保持不動"] },
];

const ACTIONS = ["拍手", "舉手", "蹲下", "摸頭"];
const COLORS = [
  { name: "紅色", value: "#e64b4b" }, { name: "藍色", value: "#3979dc" },
  { name: "綠色", value: "#299b69" }, { name: "黃色", value: "#e8b52f" },
  { name: "灰色", value: "#8b8d93" },
];
const LIMITS = [2000, 2000, 1500, 1500, 1200, 1500, 1200, 1000, 800, 600];
const SIGNAL_COUNTS = [1, 1, 1, 1, 1, 2, 3, 4, 5, 6];

function buildSignal(mode: ModeId): Signal {
  if (mode === "color") {
    const c = COLORS[Math.floor(Math.random() * COLORS.length)];
    return { label: c.name, color: c.value, action: ({ 紅色: "拍手", 藍色: "舉手", 綠色: "蹲下", 黃色: "摸頭", 灰色: "保持不動" } as Record<string, string>)[c.name], noAction: c.name === "灰色" };
  }
  if (mode === "command") {
    const options: Array<{ label: string; action: string; noAction?: boolean }> = [
      { label: "拍手", action: "拍手" }, { label: "舉手", action: "舉手" }, { label: "蹲下", action: "蹲下" }, { label: "摸頭", action: "摸頭" },
      { label: "不要拍手", action: "舉手" }, { label: "不要舉手", action: "蹲下" }, { label: "不要蹲下", action: "摸頭" }, { label: "不要摸頭", action: "拍手" }, { label: "不要動", action: "保持不動", noAction: true },
    ];
    const item = options[Math.floor(Math.random() * options.length)];
    return { label: item.label, color: "#f5f1e9", action: item.action, noAction: item.noAction };
  }
  const combos = [
    { c: "紅色", s: "圓形", action: "拍手" }, { c: "紅色", s: "三角形", action: "舉手" },
    { c: "藍色", s: "圓形", action: "蹲下" }, { c: "藍色", s: "三角形", action: "摸頭" },
    { c: "灰色", s: "圓形", action: "保持不動" }, { c: "灰色", s: "三角形", action: "保持不動" },
  ];
  const item = combos[Math.floor(Math.random() * combos.length)];
  return { label: item.c, color: ({ 紅色: "#e64b4b", 藍色: "#3979dc", 灰色: "#8b8d93" } as Record<string, string>)[item.c], shape: item.s, action: item.action, noAction: item.action === "保持不動" };
}

export default function ReactionTestGame() {
  const [stage, setStage] = useState<Stage>("welcome");
  const [modeIndex, setModeIndex] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [signalIndex, setSignalIndex] = useState(0);
  const [signal, setSignal] = useState<Signal | null>(null);
  const [players, setPlayers] = useState<string[]>(["玩家 1", "玩家 2", "玩家 3", "玩家 4"]);
  const [newName, setNewName] = useState("");
  const [questionErrors, setQuestionErrors] = useState<Record<string, number>>({});
  const [totalErrors, setTotalErrors] = useState<Record<string, number>>({});
  const [soundOn, setSoundOn] = useState(true);
  const [countdown, setCountdown] = useState(3);
  const audioRef = useRef<AudioContext | null>(null);
  const mode = MODES[modeIndex];
  const questionNumber = questionIndex + 1;
  const signalCount = SIGNAL_COUNTS[questionIndex];
  const isChain = questionIndex >= 5;

  const sortedPlayers = useMemo(() => [...players].sort((a, b) => (totalErrors[a] ?? 0) - (totalErrors[b] ?? 0)), [players, totalErrors]);

  const tone = useCallback((frequency: number, duration = 0.12, type: OscillatorType = "sine") => {
    if (!soundOn || typeof window === "undefined") return;
    try {
      const AudioContextClass = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = audioRef.current ?? new AudioContextClass();
      audioRef.current = ctx;
      if (ctx.state === "suspended") void ctx.resume();
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.045, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      oscillator.connect(gain); gain.connect(ctx.destination);
      oscillator.start(); oscillator.stop(ctx.currentTime + duration);
    } catch { /* Audio is an enhancement; gameplay remains usable without it. */ }
  }, [soundOn]);

  useEffect(() => {
    if (stage !== "countdown") return;
    setCountdown(3);
    const timer = window.setInterval(() => setCountdown(v => {
      if (v <= 1) { window.clearInterval(timer); setStage("playing"); return 0; }
      tone(420 + (4 - v) * 100, 0.1, "triangle");
      return v - 1;
    }), 850);
    return () => window.clearInterval(timer);
  }, [stage, tone]);

  useEffect(() => {
    if (!soundOn || !["countdown", "playing", "review"].includes(stage)) return;
    const ctx = audioRef.current;
    if (!ctx) return;
    if (ctx.state === "suspended") void ctx.resume();
    const roots = [220, 196, 164.81];
    const scales = [[0, 4, 7, 4, 2, 4, 7, 4], [0, 3, 7, 10, 7, 3, 5, 7], [0, 3, 5, 7, 10, 7, 5, 3]];
    const bpm = [88, 108, 126][modeIndex] + questionIndex * 3;
    const beatMs = 60000 / bpm;
    let beat = 0;
    const timer = window.setInterval(() => {
      if (!audioRef.current || audioRef.current.state !== "running") return;
      const root = roots[modeIndex];
      const semitone = scales[modeIndex][beat % scales[modeIndex].length];
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = modeIndex === 2 ? "sawtooth" : "triangle";
      oscillator.frequency.value = root * Math.pow(2, semitone / 12);
      gain.gain.setValueAtTime(modeIndex === 2 ? 0.009 : 0.012, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + beatMs / 1000 * 0.72);
      oscillator.connect(gain); gain.connect(ctx.destination);
      oscillator.start(); oscillator.stop(ctx.currentTime + beatMs / 1000 * 0.75);
      beat += 1;
    }, beatMs);
    return () => window.clearInterval(timer);
  }, [soundOn, stage, modeIndex, questionIndex]);

  useEffect(() => {
    if (stage !== "playing") return;
    const next = buildSignal(mode.id);
    setSignal(next);
    tone(560, 0.1, "square");
    const interval = questionIndex < 7 ? Math.max(650, LIMITS[questionIndex]) : questionIndex === 7 ? 850 + Math.random() * 500 : questionIndex === 8 ? 650 + Math.random() * 500 : 450 + Math.random() * 350;
    const timer = window.setTimeout(() => {
      if (signalIndex + 1 < signalCount) setSignalIndex(v => v + 1);
      else setStage("review");
    }, interval);
    return () => window.clearTimeout(timer);
  }, [stage, signalIndex, signalCount, mode.id, questionIndex, tone]);

  const startQuestion = () => { setSignalIndex(0); setSignal(null); setCountdown(3); tone(220, 0.08); setStage("countdown"); };
  const addPlayer = () => {
    const name = newName.trim();
    if (!name || players.some(p => p.toLowerCase() === name.toLowerCase())) return;
    setPlayers(v => [...v, name]); setNewName("");
  };
  const changeError = (name: string, delta: number) => {
    setQuestionErrors(v => ({ ...v, [name]: Math.max(0, (v[name] ?? 0) + delta) }));
  };
  const confirmQuestion = () => {
    const nextTotals = { ...totalErrors };
    players.forEach(p => { nextTotals[p] = (nextTotals[p] ?? 0) + (questionErrors[p] ?? 0); });
    setTotalErrors(nextTotals);
    setQuestionErrors({});
    if (questionIndex < 9) { setQuestionIndex(v => v + 1); setStage("ready"); }
    else {
      setStage("modeResult");
    }
  };
  const nextMode = () => {
    if (modeIndex < 2) { setModeIndex(v => v + 1); setQuestionIndex(0); setQuestionErrors({}); setStage("rules"); }
    else setStage("final");
  };
  const resetGame = () => {
    setStage("welcome"); setModeIndex(0); setQuestionIndex(0); setSignalIndex(0); setSignal(null);
    setQuestionErrors({}); setTotalErrors({});
  };

  return (
    <main className="game-page reaction-page">
      <header className="game-nav"><a href="/">← 一起玩</a><span>GAME 06 / REACTION TEST</span></header>
      <section className="game-wrap reaction-wrap">
        <p className="game-eyebrow">READY · SET · REACT</p>
        <h1>反應力大考驗<span>!</span></h1>
        <p className="game-intro">看清楚、反應快。三種模式，三十道挑戰，錯誤越少越接近反應力之王。</p>

        {stage === "welcome" && <div className="game-panel">
          <div className="reaction-kicker">THE ULTIMATE REFLEX CHALLENGE</div>
          <h2>準備好測試你的反應了嗎？</h2>
          <p>每個模式 10 道題目，從單次訊號一路挑戰到連續反應。全程累積失誤，不淘汰任何人。</p>
          <div className="mode-preview">{MODES.map(m => <div className={`mode-tile ${m.tone}`} key={m.id}><small>{m.number} / MODE</small><strong>{m.title}</strong><span>{m.subtitle}</span></div>)}</div>
          <button className="game-primary" onClick={() => setStage("setup")}>開始設定 <span>↗</span></button>
          <p className="reaction-footnote">目前開放主持人現場觀察玩法。跨裝置同步需要連線服務設定，完成後再開放手機加入。</p>
        </div>}

        {stage === "setup" && <div className="game-panel">
          <div className="step-label">01 — 玩家設定</div><h2>今天有哪些玩家？</h2><p>輸入參賽者暱稱，主持人會在每題結束後記錄各玩家的失誤次數。</p>
          <div className="setup-player-list">{players.map((p, i) => <div className="setup-player" key={p}><span><b>{String(i + 1).padStart(2, "0")}</b>{p}</span><button onClick={() => setPlayers(v => v.filter(x => x !== p))} aria-label={`移除${p}`}>×</button></div>)}</div>
          <div className="join-row"><input value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => e.key === "Enter" && addPlayer()} placeholder="輸入玩家暱稱" maxLength={12}/><button className="game-secondary" onClick={addPlayer}>新增</button></div>
          <button className="game-primary" disabled={players.length < 1} onClick={() => setStage("rules")}>確認玩家，進入模式一 <span>↗</span></button>
        </div>}

        {stage === "rules" && <div className="game-panel">
          <div className="step-label">MODE {mode.number} — 規則說明</div>
          <div className={`mode-banner ${mode.tone}`}><small>{mode.subtitle}</small><h2>{mode.title}</h2><p>{mode.description}</p></div>
          <div className="rule-list">{mode.rules.map((r, i) => <div key={r}><span>{String(i + 1).padStart(2, "0")}</span><b>{r}</b></div>)}</div>
          <div className="reaction-meta"><span>挑戰題數 <b>10 題</b></span><span>參賽人數 <b>{players.length} 人</b></span><span>計分方式 <b>累積失誤</b></span></div>
          <button className="game-primary" onClick={() => { setQuestionIndex(0); setQuestionErrors({}); setStage("ready"); }}>我知道了，開始挑戰 <span>↗</span></button>
        </div>}

        {stage === "ready" && <div className="game-panel">
          <div className="step-label">MODE {mode.number} · CHALLENGE {String(questionNumber).padStart(2, "0")} / 10</div>
          <div className="challenge-heading"><span>第 {questionNumber} 題</span><b>{isChain ? "連續訊號" : "單次訊號"}</b></div>
          <h2>{isChain ? `連續反應 · ${signalCount} 個訊號` : "準備接收訊號"}</h2>
          <p>{isChain ? "每個訊號出現時立即做出反應，不需要記住整串。" : "訊號出現後，依照本模式規則立刻反應。"}</p>
          <div className="reaction-meta"><span>反應時限 <b>{(LIMITS[questionIndex] / 1000).toFixed(1)} 秒</b></span><span>訊號數量 <b>{signalCount}</b></span></div>
          <button className="game-primary" onClick={startQuestion}>開始本題 <span>↗</span></button>
        </div>}

        {stage === "countdown" && <div className="game-panel">
          <div className="step-label">MODE {mode.number} · GET READY</div>
          <h2>集中精神！</h2>
          <div className="countdown-preview"><span>準備倒數</span><strong>{countdown}</strong></div>
          <p className="signal-hint">訊號即將出現，準備好就立刻反應！</p>
        </div>}

        {stage === "playing" && <div className="game-panel signal-panel">
          <div className="signal-topline"><span>MODE {mode.number} · Q{String(questionNumber).padStart(2, "0")}</span><b>{signalIndex + 1} / {signalCount}</b></div>
          <div className="signal-stage">
            {signal && <div className={`signal-card ${mode.id === "command" ? "command-signal" : ""}`} style={{ background: signal.color }}>
              {mode.id === "chaos" && <span className="signal-shape">{signal.shape === "圓形" ? "●" : "▲"}</span>}
              <strong style={{ color: mode.id === "command" ? "#20201e" : "#fff" }}>{signal.label}</strong>
              {mode.id === "chaos" && <small>{signal.shape}</small>}
            </div>}
          </div>
          <div className="signal-progress"><i style={{ width: `${((signalIndex + 1) / signalCount) * 100}%` }}/></div>
          <p className="signal-hint">{mode.id === "color" ? "依顏色做出對應動作" : mode.id === "command" ? "只看文字指令，不要被其他線索干擾" : "同時判斷顏色與圖案"}</p>
          <button className="sound-toggle" onClick={() => setSoundOn(v => !v)}>{soundOn ? "♫ 音效與背景音樂開啟" : "♪ 音效與背景音樂關閉"}</button>
        </div>}

        {stage === "review" && <div className="game-panel">
          <div className="step-label">CHALLENGE {String(questionNumber).padStart(2, "0")} — 記錄失誤</div>
          <h2>這題大家表現如何？</h2><p>主持人依現場觀察，為每位玩家記錄本題失誤。每次錯誤反應或漏掉應有反應都算 1 次。</p>
          <div className="error-list">{players.map(p => <div className="error-row" key={p}><div><b>{p}</b><span>本題失誤</span></div><div className="error-counter"><button onClick={() => changeError(p, -1)} aria-label={`減少${p}失誤`}>−</button><strong>{questionErrors[p] ?? 0}</strong><button onClick={() => changeError(p, 1)} aria-label={`增加${p}失誤`}>＋</button></div></div>)}</div>
          <button className="game-primary" onClick={confirmQuestion}>{questionIndex === 9 ? "完成本模式" : "確認紀錄，下一題"} <span>↗</span></button>
          <p className="reaction-footnote">現場觀察制由主持人人工判定；網站不會假裝能透過一般瀏覽器辨識玩家的身體動作。</p>
        </div>}

        {stage === "modeResult" && <div className="game-panel">
          <div className="step-label">MODE {mode.number} — RESULTS</div><h2>{mode.title}完成！</h2><p>本模式 10 題結束，失誤越少排名越前面。</p>
          <div className="leaderboard">{sortedPlayers.map((p, i) => <div className="leader-row" key={p}><span className="leader-rank">{String(i + 1).padStart(2, "0")}</span><b>{p}</b><strong>{totalErrors[p] ?? 0}<small> 次失誤</small></strong></div>)}</div>
          <button className="game-primary" onClick={nextMode}>{modeIndex < 2 ? `進入下一模式：${MODES[modeIndex + 1].title}` : "查看最終總排名"} <span>↗</span></button>
        </div>}

        {stage === "final" && <div className="game-panel final-panel">
          <div className="step-label">THE FINAL RESULT</div><div className="champion-mark">♛</div><h2>反應力之王</h2><p>三種模式、三十道挑戰，最後由累積失誤最少的人勝出。</p>
          <div className="leaderboard final-leaderboard">{sortedPlayers.map((p, i) => <div className={`leader-row ${i === 0 ? "champion" : ""}`} key={p}><span className="leader-rank">{String(i + 1).padStart(2, "0")}</span><b>{p}{i === 0 ? " 👑" : ""}</b><strong>{totalErrors[p] ?? 0}<small> 次失誤</small></strong></div>)}</div>
          <button className="game-primary" onClick={resetGame}>再玩一次 <span>↻</span></button>
        </div>}
      </section>
      <footer className="reaction-footer"><span>MAKE A MOMENT. MAKE A MEMORY.</span><a href="/">返回遊戲選單 ↗</a></footer>
    </main>
  );
}
