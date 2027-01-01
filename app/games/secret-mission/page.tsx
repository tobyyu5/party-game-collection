import GameHowTo from "@/components/game-how-to";
import GamePlanningRoom from "@/components/game-planning-room";
export default function GamePage() {
  return (
    <main className="page-shell">
      <nav className="topbar">
        <a className="brand" href="/" aria-label="一起玩首頁"><span className="brand-mark">玩</span><span>一起玩</span></a>
        <span className="topbar-note">GAME 10 / 10</span>
      </nav>
      <section className="hero" style={{ minHeight: "56vh" }}>
        <div className="hero-copy">
          <p className="eyebrow">GAME 10 · IN THE COLLECTION</p>
          <h1>秘密任務</h1>
          <p className="hero-description">在聚會過程中完成自己的隱藏任務。</p>
          <GameHowTo description="每位玩家將在聚會中嘗試完成不公開的任務；任務分配、成功判定與揭曉方式尚待確認。" items={[{label:"🎯 遊戲目標",value:"在不暴露任務的情況下完成挑戰"},{label:"🧩 核心玩法",value:"隱藏任務與觀察互動（細節待確認）"},{label:"📌 目前狀態",value:"玩法規格確認中，尚未開放遊玩"}]} />

          <p className="hero-description">這款遊戲已建立專屬入口與規格紀錄，詳細玩法及操作流程尚待確認，暫未開放正式遊玩。</p>
          <GamePlanningRoom gameSlug="secret-mission" title="秘密任務" />
          <a className="primary-link" href="/">返回遊戲選單 <span aria-hidden="true">↗</span></a>
        </div>
      </section>
      <footer className="footer"><span>MAKE A MOMENT. MAKE A MEMORY.</span><span>一起玩 © 2026</span></footer>
    </main>
  );
}
