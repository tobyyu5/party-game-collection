import GameHowTo from "@/components/game-how-to";
export default function GamePage() {
  return (
    <main className="page-shell">
      <nav className="topbar">
        <a className="brand" href="/" aria-label="一起玩首頁"><span className="brand-mark">玩</span><span>一起玩</span></a>
        <span className="topbar-note">GAME 07 / 10</span>
      </nav>
      <section className="hero" style={{ minHeight: "56vh" }}>
        <div className="hero-copy">
          <p className="eyebrow">GAME 07 · IN THE COLLECTION</p>
          <h1>誰是兇手？</h1>
          <p className="hero-description">一起透過線索找出事件背後的真相。</p>
          <GameHowTo description="玩家將根據事件線索推理，嘗試找出真相與關鍵人物；線索呈現及答案揭曉流程尚待確認。" items={[{label:"🎯 遊戲目標",value:"整理線索、推理事件真相"},{label:"🧩 核心玩法",value:"共同分析線索（細節待確認）"},{label:"📌 目前狀態",value:"玩法規格確認中，尚未開放遊玩"}]} />

          <p className="hero-description">這款遊戲已建立專屬入口與規格紀錄，詳細玩法及操作流程尚待確認，暫未開放遊玩。</p>
          <a className="primary-link" href="/">返回遊戲選單 <span aria-hidden="true">↗</span></a>
        </div>
      </section>
      <footer className="footer"><span>MAKE A MOMENT. MAKE A MEMORY.</span><span>一起玩 © 2026</span></footer>
    </main>
  );
}
