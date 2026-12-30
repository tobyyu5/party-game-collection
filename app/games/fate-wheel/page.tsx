"use client";

import { useMemo, useState } from "react";

const PRESET = [
  "獲得一次免懲罰權", "模仿一種動物 15 秒", "指定一人接受稱讚",
  "全員一起拍手三次", "分享一個糗事", "做十秒鐘舞蹈",
  "指定一人和你猜拳，輸的人接受小懲罰", "下一輪優先旋轉",
  "喝一口自己選擇的飲料", "安全跳過一次",
];

const SUGGESTIONS = [
  "唱一段副歌", "模仿一種動物", "分享一個糗事", "做十秒鐘舞蹈",
  "指定一人猜拳", "講一個冷笑話", "用氣音說一句話", "稱讚左手邊的人",
  "全員一起拍手三次", "下一輪優先旋轉", "獲得一次免懲罰權",
  "安全跳過一次", "原地轉三圈", "用三個詞形容自己", "指定一人比手畫腳",
  "選一首歌哼十秒", "和全員擊掌", "說出最近的開心事",
  "做一個招牌姿勢", "指定下一位旋轉者",
];

export default function GamePage() {
  const [mode, setMode] = useState<"system" | "custom">("system");
  const [count, setCount] = useState(10);
  const [items, setItems] = useState(PRESET);
  const [result, setResult] = useState("");
  const [spinning, setSpinning] = useState(false);
  const [round, setRound] = useState(0);

  const activeItems = useMemo(() => mode === "system" ? PRESET : items.slice(0, count), [mode, items, count]);

  function chooseMode(next: "system" | "custom") {
    setMode(next);
    setResult("");
    if (next === "system") setItems(PRESET);
    else setItems(Array.from({ length: count }, (_, i) => items[i] || ""));
  }

  function changeCount(value: number) {
    setCount(value);
    setItems(old => Array.from({ length: value }, (_, i) => old[i] || ""));
    setResult("");
  }

  function spin() {
    if (spinning || activeItems.length < 1 || activeItems.some(x => !x.trim())) return;
    setSpinning(true);
    setResult("");
    window.setTimeout(() => {
      const picked = activeItems[Math.floor(Math.random() * activeItems.length)];
      setResult(picked);
      setRound(r => r + 1);
      setSpinning(false);
    }, 1800);
  }

  function addSuggestion(value: string) {
    const empty = items.findIndex((x, i) => i < count && !x.trim());
    if (empty >= 0) setItems(old => old.map((x, i) => i === empty ? value : x));
    else if (items.length < count) setItems(old => [...old, value]);
  }

  const ready = activeItems.length >= 5 && activeItems.length <= 20 && activeItems.every(x => x.trim());

  return (
    <main className="page-shell">
      <nav className="topbar">
        <a className="brand" href="/" aria-label="一起玩首頁"><span className="brand-mark">玩</span><span>一起玩</span></a>
        <span className="topbar-note">GAME 03 / 10</span>
      </nav>
      <section className="hero" style={{ minHeight: "auto", paddingBottom: 28 }}>
        <div className="hero-copy">
          <p className="eyebrow">GAME 03 · FATE WHEEL</p>
          <h1>命運轉盤</h1>
          <p className="hero-description">轉一下，看看這回合的命運會落在哪裡。</p>
        </div>
      </section>

      <section style={{ width: "min(920px, calc(100% - 32px))", margin: "0 auto 72px", color: "var(--foreground, #f8f8f8)" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12, marginBottom: 22 }}>
          <button onClick={() => chooseMode("system")} aria-pressed={mode === "system"} style={modeButton(mode === "system")}>
            <strong>系統獎懲轉盤</strong><span style={subText}>系統準備好的 10 個選項</span>
          </button>
          <button onClick={() => chooseMode("custom")} aria-pressed={mode === "custom"} style={modeButton(mode === "custom")}>
            <strong>主持人自訂</strong><span style={subText}>自選 5 至 20 個選項</span>
          </button>
        </div>

        {mode === "custom" && (
          <div style={panel}>
            <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <strong>轉盤選項數量</strong>
              <select value={count} onChange={e => changeCount(Number(e.target.value))} style={selectStyle}>
                {Array.from({ length: 16 }, (_, i) => i + 5).map(n => <option key={n} value={n}>{n} 個選項</option>)}
              </select>
            </label>
            <p style={subText}>直接輸入每格內容，或點選下方建議快速填入空格。</p>
            <div style={{ display: "grid", gap: 9, marginTop: 14 }}>
              {Array.from({ length: count }, (_, i) => (
                <label key={i} style={{ display: "grid", gridTemplateColumns: "34px 1fr", alignItems: "center", gap: 9 }}>
                  <span style={{ opacity: .65 }}>{String(i + 1).padStart(2, "0")}</span>
                  <input value={items[i] || ""} maxLength={40} placeholder={`輸入第 ${i + 1} 個選項`} onChange={e => setItems(old => old.map((x, j) => j === i ? e.target.value : x))} style={inputStyle} />
                </label>
              ))}
            </div>
            <div style={{ marginTop: 18 }}>
              <strong>點選建議選項加入</strong>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                {SUGGESTIONS.map(s => <button key={s} onClick={() => addSuggestion(s)} style={chip}>{s}</button>)}
              </div>
            </div>
          </div>
        )}

        <div style={{ ...panel, textAlign: "center", marginTop: 18 }}>
          <div style={{ fontSize: 13, opacity: .65, letterSpacing: 2 }}>FATE WHEEL · ROUND {round + 1}</div>
          <div style={{ width: 230, height: 230, borderRadius: "50%", margin: "22px auto", display: "grid", placeItems: "center", border: "10px solid #f0bd62", background: "conic-gradient(#d95f50 0 36deg,#e9a84d 36deg 72deg,#6d9b87 72deg 108deg,#647eb0 108deg 144deg,#9b79a9 144deg 180deg,#d95f50 180deg 216deg,#e9a84d 216deg 252deg,#6d9b87 252deg 288deg,#647eb0 288deg 324deg,#9b79a9 324deg 360deg)", boxShadow: "0 12px 40px #0005", transform: spinning ? "rotate(720deg)" : "rotate(0deg)", transition: spinning ? "transform 1.8s cubic-bezier(.12,.7,.15,1)" : "none" }}>
            <div style={{ width: 92, height: 92, borderRadius: "50%", background: "#20232b", display: "grid", placeItems: "center", border: "5px solid #f5d18a", fontWeight: 800 }}>命運</div>
          </div>
          <button className="primary-link" onClick={spin} disabled={spinning || (mode === "custom" && !ready)} style={{ border: 0, cursor: "pointer", opacity: spinning || (mode === "custom" && !ready) ? .5 : 1 }}>
            {spinning ? "命運轉動中…" : "開始旋轉"}
          </button>
          {mode === "custom" && !ready && <p style={{ ...subText, marginTop: 12 }}>請先填滿所有 {count} 個選項，才能開始旋轉。</p>}
          {result && <div style={{ marginTop: 22, padding: 18, borderRadius: 16, background: "#ffffff12", border: "1px solid #f0bd6266" }}>
            <div style={{ fontSize: 12, letterSpacing: 2, opacity: .7 }}>本輪結果</div>
            <div style={{ fontSize: 25, fontWeight: 800, marginTop: 8 }}>{result}</div>
            <button onClick={spin} disabled={spinning} style={{ ...chip, marginTop: 14 }}>再轉一次</button>
          </div>}
        </div>
        <p style={{ textAlign: "center", opacity: .55, fontSize: 12, marginTop: 18 }}>目前為單機互動初版；多人房間同步與主持人權限將在下一階段接入。</p>
        <a href="/" style={{ display: "block", textAlign: "center", marginTop: 18, color: "inherit", opacity: .7 }}>← 返回遊戲選單</a>
      </section>
      <footer className="footer"><span>MAKE A MOMENT. MAKE A MEMORY.</span><span>一起玩 © 2026</span></footer>
    </main>
  );
}

const panel: React.CSSProperties = { background: "#ffffff0b", border: "1px solid #ffffff20", borderRadius: 18, padding: 20 };
const subText: React.CSSProperties = { display: "block", fontSize: 13, opacity: .65, marginTop: 6 };
const selectStyle: React.CSSProperties = { padding: "10px 12px", borderRadius: 10, border: "1px solid #ffffff35", background: "#252832", color: "white" };
const inputStyle: React.CSSProperties = { width: "100%", padding: "11px 12px", borderRadius: 10, border: "1px solid #ffffff28", background: "#ffffff0c", color: "white", outline: "none" };
const chip: React.CSSProperties = { padding: "8px 12px", borderRadius: 999, border: "1px solid #ffffff30", background: "#ffffff0d", color: "inherit", cursor: "pointer", fontSize: 13 };
function modeButton(active: boolean): React.CSSProperties {
  return { textAlign: "left", padding: 17, borderRadius: 15, border: active ? "2px solid #f0bd62" : "1px solid #ffffff28", background: active ? "#f0bd6218" : "#ffffff0a", color: "inherit", cursor: "pointer" };
}
