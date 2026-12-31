import GameHowTo from "@/components/game-how-to";

export default function TimeBombPage() {
  return (
    <main style={{ minHeight: "100vh", background: "#09090b", color: "#f4f4f5", padding: "max(18px, env(safe-area-inset-top)) 16px 24px" }}>
      <a href="/" style={{ display: "inline-block", color: "inherit", textDecoration: "none", fontSize: 14, marginBottom: 18 }}>← 遊戲收藏</a>
      <section style={{ width: "min(900px, 100%)", margin: "0 auto 20px" }}>
        <p style={{ fontSize: 12, letterSpacing: 2, opacity: .65 }}>GAME 10 / TIME BOMB PARTY</p>
        <h1 style={{ fontSize: "clamp(32px, 7vw, 54px)", fontWeight: 900, margin: "8px 0" }}>TIME BOMB Party</h1>
        <GameHowTo description="這款遊戲透過倒數計時與派對互動營造緊張感。以下先提供遊戲入口資訊；實際回合規則與操作說明以遊戲內畫面為準。" items={[{label:"⏱️ 遊戲核心",value:"在倒數計時的壓力下進行派對互動"},{label:"👥 遊玩方式",value:"依遊戲內房間與畫面提示參與"},{label:"🎮 操作流程",value:"開啟遊戲 → 依畫面提示進行 → 完成本局"}]} note="TIME BOMB Party 是獨立遊戲專案，與 PARTY GAME CLUB 其他遊戲分開維護。" />
      </section>
      <iframe title="Time Bomb Party" src="/time-bomb/index.html" allow="autoplay; clipboard-read; clipboard-write" style={{ display: "block", width: "100%", height: "min(82vh, 900px)", minHeight: 620, border: "1px solid rgba(255,255,255,.12)", borderRadius: 16, background: "#09090b" }} />
    </main>
  );
}
