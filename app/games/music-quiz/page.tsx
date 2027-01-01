import GameHowTo from "@/components/game-how-to";
import GamePlanningRoom from "@/components/game-planning-room";
export default function GamePage() {
  return (
    <main className="page-shell">
      <nav className="topbar">
        <a className="brand" href="/" aria-label="一起玩首頁"><span className="brand-mark">玩</span><span>一起玩</span></a>
        <span className="topbar-note">GAME 09 / 10</span>
      </nav>
      <section className="hero" style={{ minHeight: "56vh" }}>
        <div className="hero-copy">
          <p className="eyebrow">GAME 09 · IN THE COLLECTION</p>
          <h1>音樂搶答王</h1>
          <p className="hero-description">從音樂線索中搶先猜出正確答案。</p>
          <GameHowTo description="玩家根據播放的音樂或相關線索搶答；音源播放、搶答判定及計分方式尚待確認。" items={[{label:"🎯 遊戲目標",value:"根據音樂線索猜出答案"},{label:"🧩 核心玩法",value:"音樂辨識與搶答（細節待確認）"},{label:"📌 目前狀態",value:"玩法規格確認中，尚未開放遊玩"}]} />

          <p className="hero-description">這款遊戲已建立專屬入口與規格紀錄，詳細玩法及操作流程尚待確認，暫未開放正式遊玩。</p>
          <GamePlanningRoom gameSlug="music-quiz" title="音樂搶答王" />
          <a className="primary-link" href="/">返回遊戲選單 <span aria-hidden="true">↗</span></a>
        </div>
      </section>
      <footer className="footer"><span>MAKE A MOMENT. MAKE A MEMORY.</span><span>一起玩 © 2026</span></footer>
    </main>
  );
}
