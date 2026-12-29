const plannedGames = [
  { number: "01", title: "誰是主角？", description: "用匿名投票選出最符合題目的人。", status: "開發中", tone: "peach" },
  { number: "02", title: "派對倒數", description: "在時間壓力下完成挑戰，氣氛逐步升溫。", status: "規劃中", tone: "blue" },
  { number: "03", title: "更多遊戲", description: "每一款遊戲都有自己的規則與節奏。", status: "即將推出", tone: "lavender" },
];

export default function Home() {
  return (
    <main className="page-shell">
      <nav className="topbar">
        <a className="brand" href="/" aria-label="一起玩首頁"><span className="brand-mark">玩</span><span>一起玩</span></a>
        <span className="topbar-note">PARTY GAME COLLECTION</span>
      </nav>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span className="live-dot" /> FRIENDS · GAMES · GOOD TIMES</p>
          <h1>聚在一起，<br /><em>玩點不一樣的。</em></h1>
          <p className="hero-description">為朋友聚會準備的遊戲收藏。打開手機、揪好朋友，接下來就交給遊戲。</p>
          <a className="primary-link" href="#games">探索遊戲 <span aria-hidden="true">↘</span></a>
        </div>
        <div className="hero-art" aria-label="派對遊戲裝飾圖形">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <div className="art-card"><span className="art-spark">✳</span><strong>GOOD<br />VIBES<br />ONLY.</strong><small>LET’S PLAY!</small></div>
          <span className="floating floating-one">✦</span><span className="floating floating-two">☺</span><span className="floating floating-three">✳</span>
        </div>
      </section>

      <section className="games-section" id="games">
        <div className="section-heading"><div><p className="eyebrow">THE COLLECTION</p><h2>遊戲選單<span>。</span></h2></div><p className="section-aside">挑一款遊戲，讓今晚有點不一樣。</p></div>
        <div className="game-grid">
          {plannedGames.map((game) => (
            <a href={game.number === "01" ? "/games/most-likely" : "#games"} className={`game-card ${game.tone}`} key={game.number}>
              <div className="card-top"><span className="game-number">{game.number} / GAME</span><span className="status">{game.status}</span></div>
              <div className="game-symbol" aria-hidden="true">{game.number === "01" ? "◎" : game.number === "02" ? "◷" : "✳"}</div>
              <h3>{game.title}</h3><p>{game.description}</p>
              <span className="card-arrow" aria-hidden="true">↗</span>
            </a>
          ))}
        </div>
      </section>

      <footer className="footer"><span>MAKE A MOMENT. MAKE A MEMORY.</span><span>一起玩 © 2026</span></footer>
    </main>
  );
}
