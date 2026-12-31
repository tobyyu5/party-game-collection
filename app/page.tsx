const games = [
  { number: "01", slug: "most-likely", title: "誰最有可能？", description: "用投票選出最符合題目的人。", status: "原型已建立", tone: "peach" },
  { number: "02", slug: "undercover", title: "臥底就在我們之中", description: "身分與線索推理類派對遊戲。", status: "規劃中", tone: "blue" },
  { number: "03", slug: "fate-wheel", title: "命運轉盤", description: "轉動轉盤，決定下一個派對事件。", status: "規劃中", tone: "lavender" },
  { number: "04", slug: "broken-telephone", title: "崩壞傳聲筒", description: "訊息在傳遞過程中會變成什麼模樣？", status: "規劃中", tone: "peach" },
  { number: "05", slug: "know-me", title: "你真的認識我嗎？", description: "用問題與答案測試彼此的熟悉程度。", status: "規劃中", tone: "blue" },
  { number: "06", slug: "reaction-test", title: "反應力大考驗", description: "三種模式、三十道挑戰，測試你的反應極限。", status: "現場模式原型", tone: "lavender" },
  { number: "07", slug: "whodunit", title: "誰是兇手？", description: "透過線索找出事件背後的真相。", status: "規劃中", tone: "peach" },
  { number: "08", slug: "ranking-chaos", title: "排名大亂鬥", description: "把選項排出名次，看看大家想法有多不同。", status: "規劃中", tone: "blue" },
  { number: "09", slug: "music-quiz", title: "音樂搶答王", description: "從音樂線索中搶先猜出正確答案。", status: "規劃中", tone: "lavender" },
  { number: "10", slug: "secret-mission", title: "秘密任務", description: "在聚會過程中完成自己的隱藏任務。", status: "規劃中", tone: "peach" },
  { number: "11", slug: "time-bomb", title: "Time Bomb Party", description: "傳遞炸彈、盲按計時，在爆炸前把緊張感傳給下一位。", status: "原版已整合", tone: "blue" },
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
        <div className="section-heading"><div><p className="eyebrow">THE COLLECTION · 11 GAMES</p><h2>遊戲選單<span>。</span></h2></div><p className="section-aside">挑一款遊戲，讓今晚有點不一樣。</p></div>
        <div className="game-grid">
          {games.map((game) => (
            <a href={`/games/${game.slug}`} className={`game-card ${game.tone}`} key={game.number}>
              <div className="card-top"><span className="game-number">{game.number} / GAME</span><span className="status">{game.status}</span></div>
              <div className="game-symbol" aria-hidden="true">{game.number === "01" ? "◎" : game.number === "03" ? "◉" : game.number === "09" ? "♫" : game.number === "11" ? "◷" : "✳"}</div>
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
