import GameHowTo from "@/components/game-how-to";
export default function GamePage() {
  return (
    <main className="page-shell">
      <nav className="topbar">
        <a className="brand" href="/" aria-label="一起玩首頁"><span className="brand-mark">玩</span><span>一起玩</span></a>
        <span className="topbar-note">GAME 05 / 10</span>
      </nav>
      <section className="hero" style={{ minHeight: "56vh" }}>
        <div className="hero-copy">
          <p className="eyebrow">GAME 05 · IN THE COLLECTION</p>
          <h1>你真的認識我嗎？</h1>
          <p className="hero-description">用問題與答案測試彼此的熟悉程度。</p>
          <GameHowTo description="透過一連串關於自己的問題，看看朋友對你的了解有多少。實際題型與回合規則尚未定案。" items={[{label:"🎯 題目方向",value:"個人喜好、生活習慣與共同回憶"},{label:"🧩 遊戲目標",value:"比較大家對彼此的認識程度"},{label:"📌 目前狀態",value:"玩法規格確認中，尚未開放遊玩"}]} />

          <p className="hero-description">這款遊戲已建立專屬入口與規格紀錄，詳細玩法及操作流程尚待確認，暫未開放遊玩。</p>
          <a className="primary-link" href="/">返回遊戲選單 <span aria-hidden="true">↗</span></a>
        </div>
      </section>
      <footer className="footer"><span>MAKE A MOMENT. MAKE A MEMORY.</span><span>一起玩 © 2026</span></footer>
    </main>
  );
}
