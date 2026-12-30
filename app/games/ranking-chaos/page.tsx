import GameHowTo from "@/components/game-how-to";
export default function GamePage() {
  return (
    <main className="page-shell">
      <nav className="topbar">
        <a className="brand" href="/" aria-label="一起玩首頁"><span className="brand-mark">玩</span><span>一起玩</span></a>
        <span className="topbar-note">GAME 08 / 10</span>
      </nav>
      <section className="hero" style={{ minHeight: "56vh" }}>
        <div className="hero-copy">
          <p className="eyebrow">GAME 08 · IN THE COLLECTION</p>
          <h1>排名大亂鬥</h1>
          <p className="hero-description">把選項排出名次，看看大家想法有多不同。</p>
          <GameHowTo description="玩家需要對同一組選項進行排序，再比較彼此的排名差異；題目類型與計分方式尚待確認。" items={[{label:"🎯 遊戲目標",value:"排出個人心中的名次"},{label:"🧩 核心玩法",value:"比較不同玩家的排序結果"},{label:"📌 目前狀態",value:"玩法規格確認中，尚未開放遊玩"}]} />

          <p className="hero-description">這款遊戲已建立專屬入口與規格紀錄，詳細玩法及操作流程尚待確認，暫未開放遊玩。</p>
          <a className="primary-link" href="/">返回遊戲選單 <span aria-hidden="true">↗</span></a>
        </div>
      </section>
      <footer className="footer"><span>MAKE A MOMENT. MAKE A MEMORY.</span><span>一起玩 © 2026</span></footer>
    </main>
  );
}
