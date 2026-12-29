export default function GamePage() {
  return (
    <main className="page-shell">
      <nav className="topbar">
        <a className="brand" href="/" aria-label="一起玩首頁"><span className="brand-mark">玩</span><span>一起玩</span></a>
        <span className="topbar-note">GAME 02 / 10</span>
      </nav>
      <section className="hero" style={{ minHeight: "56vh" }}>
        <div className="hero-copy">
          <p className="eyebrow">GAME 02 · IN THE COLLECTION</p>
          <h1>臥底就在我們之中</h1>
          <p className="hero-description">身分與線索推理類派對遊戲。</p>
          <p className="hero-description">這款遊戲已建立專屬入口與規格紀錄，詳細玩法及操作流程尚待確認，暫未開放遊玩。</p>
          <a className="primary-link" href="/">返回遊戲選單 <span aria-hidden="true">↗</span></a>
        </div>
      </section>
      <footer className="footer"><span>MAKE A MOMENT. MAKE A MEMORY.</span><span>一起玩 © 2026</span></footer>
    </main>
  );
}
