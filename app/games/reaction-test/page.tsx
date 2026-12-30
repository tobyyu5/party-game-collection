import GameHowTo from "@/components/game-how-to";
export default function GamePage() {
  return (
    <main className="page-shell">
      <nav className="topbar">
        <a className="brand" href="/" aria-label="一起玩首頁"><span className="brand-mark">玩</span><span>一起玩</span></a>
        <span className="topbar-note">GAME 06 / 10</span>
      </nav>
      <section className="hero" style={{ minHeight: "56vh" }}>
        <div className="hero-copy">
          <p className="eyebrow">GAME 06 · IN THE COLLECTION</p>
          <h1>反應力大考驗</h1>
          <p className="hero-description">考驗反應速度與臨場專注力。</p>
          <GameHowTo description="透過反應挑戰測試玩家的專注與速度；具體操作方式、判定標準與回合設計仍待確認。" items={[{label:"🎯 遊戲目標",value:"測試反應速度與專注力"},{label:"🧩 挑戰形式",value:"反應力挑戰（細節待確認）"},{label:"📌 目前狀態",value:"玩法規格確認中，尚未開放遊玩"}]} />

          <p className="hero-description">這款遊戲已建立專屬入口與規格紀錄，詳細玩法及操作流程尚待確認，暫未開放遊玩。</p>
          <a className="primary-link" href="/">返回遊戲選單 <span aria-hidden="true">↗</span></a>
        </div>
      </section>
      <footer className="footer"><span>MAKE A MOMENT. MAKE A MEMORY.</span><span>一起玩 © 2026</span></footer>
    </main>
  );
}
