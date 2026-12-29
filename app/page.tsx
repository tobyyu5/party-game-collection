const games = [
  { number: "01", slug: "most-likely", title: "誰最有可能？", en: "MOST LIKELY", description: "用投票選出最符合題目的人。", status: "原型已建立", kind: "vote", tone: "rose" },
  { number: "02", slug: "undercover", title: "臥底就在我們之中", en: "UNDERCOVER", description: "身分與線索推理類派對遊戲。", status: "規劃中", kind: "mystery", tone: "sage" },
  { number: "03", slug: "fate-wheel", title: "命運轉盤", en: "FATE WHEEL", description: "轉動轉盤，決定下一個派對事件。", status: "規劃中", kind: "wheel", tone: "lavender" },
  { number: "04", slug: "broken-telephone", title: "崩壞傳聲筒", en: "BROKEN TELEPHONE", description: "訊息在傳遞過程中會變成什麼模樣？", status: "規劃中", kind: "message", tone: "sand" },
  { number: "05", slug: "know-me", title: "你真的認識我嗎？", en: "HOW WELL DO YOU KNOW ME?", description: "用問題與答案測試彼此的熟悉程度。", status: "規劃中", kind: "heart", tone: "blue" },
  { number: "06", slug: "reaction-test", title: "反應力大考驗", en: "REACTION TEST", description: "考驗反應速度與臨場專注力。", status: "規劃中", kind: "bolt", tone: "yellow" },
  { number: "07", slug: "whodunit", title: "誰是兇手？", en: "WHODUNIT", description: "透過線索找出事件背後的真相。", status: "規劃中", kind: "detective", tone: "lilac" },
  { number: "08", slug: "ranking-chaos", title: "排名大亂鬥", en: "RANKING CHAOS", description: "把選項排出名次，看看大家想法有多不同。", status: "規劃中", kind: "ranking", tone: "mint" },
  { number: "09", slug: "music-quiz", title: "音樂搶答王", en: "MUSIC QUIZ", description: "從音樂線索中搶先猜出正確答案。", status: "規劃中", kind: "music", tone: "peach" },
  { number: "10", slug: "secret-mission", title: "秘密任務", en: "SECRET MISSION", description: "在聚會過程中完成自己的隱藏任務。", status: "規劃中", kind: "secret", tone: "cream" },
  { number: "11", slug: "time-bomb", title: "Time Bomb Party", en: "TIME BOMB PARTY", description: "傳遞炸彈、盲按計時，在爆炸前把緊張感傳給下一位。", status: "原版已整合", kind: "bomb", tone: "charcoal", featured: true },
];

function BrandMark() {
  return (
    <svg viewBox="0 0 48 48" role="img" aria-label="Party Game Club symbol" className="brand-symbol">
      <rect x="2" y="2" width="44" height="44" rx="15" fill="currentColor" />
      <path d="M14 25.5 24 12l10 13.5-10 10.5-10-10.5Z" fill="#F6F4EF" />
      <circle cx="24" cy="25" r="4.2" fill="#777D68" />
    </svg>
  );
}

function GameIllustration({ kind }: { kind: string }) {
  return (
    <div className={`game-art art-${kind}`} aria-hidden="true">
      <span className="art-orbit" />
      <span className="art-shape art-shape-one" />
      <span className="art-shape art-shape-two" />
      <span className="art-shape art-shape-three" />
      <span className="art-glyph">
        {kind === "vote" ? "?" : kind === "mystery" ? "✦" : kind === "wheel" ? "◉" : kind === "message" ? "〰" : kind === "heart" ? "♥" : kind === "bolt" ? "↯" : kind === "detective" ? "⌕" : kind === "ranking" ? "↟" : kind === "music" ? "♫" : kind === "secret" ? "✳" : "✹"}
      </span>
    </div>
  );
}

export default function Home() {
  return (
    <main className="page-shell home-v1">
      <nav className="topbar">
        <a className="brand" href="/" aria-label="Party Game Club home">
          <BrandMark />
          <span className="brand-name">PARTY GAME <b>CLUB</b></span>
        </a>
        <div className="desktop-nav">
          <a href="#games">GAMES</a>
          <a href="#how-to-play">HOW TO PLAY</a>
          <a href="#about">ABOUT</a>
        </div>
        <a className="nav-profile" href="/profile" aria-label="Player profile"><span>PLAYER</span><span className="profile-dot">↗</span></a>
      </nav>

      <section className="hero hero-v1">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-line" /> A PLACE FOR GOOD TIMES</p>
          <h1>Gather Around.<br /><em>Play Together.</em></h1>
          <p className="hero-description">為每一次相聚，創造值得記住的時刻。<br />Choose a game, invite your friends, and let the fun begin.</p>
          <a className="primary-link" href="#games">EXPLORE GAMES <span aria-hidden="true">↘</span></a>
          <p className="hero-footnote">11 GAMES IN THE COLLECTION <span>·</span> MADE FOR FRIENDS</p>
        </div>
        <div className="hero-art hero-illustration" aria-label="抽象派對遊戲主視覺插畫">
          <div className="hero-sun" />
          <div className="hero-loop loop-a" /><div className="hero-loop loop-b" />
          <div className="hero-tile tile-back"><span>LET’S</span><b>PLAY</b></div>
          <div className="hero-tile tile-front"><span className="tile-star">✳</span><b>GOOD<br />TIMES<br />AHEAD.</b><small>PARTY GAME CLUB</small></div>
          <span className="hero-spark spark-a">✦</span><span className="hero-spark spark-b">✳</span><span className="hero-spark spark-c">●</span>
        </div>
      </section>

      <section className="games-section games-v1" id="games">
        <div className="section-heading">
          <div><p className="eyebrow">THE COLLECTION · 11 GAMES</p><h2>Explore Games<span>.</span></h2></div>
          <p className="section-aside">挑一款遊戲，讓今晚有點不一樣。<br />A little play goes a long way.</p>
        </div>
        <div className="game-grid game-grid-v1">
          {games.map((game) => (
            <a href={`/games/${game.slug}`} className={`game-card game-card-v1 tone-${game.tone} ${game.featured ? "featured-game" : ""}`} key={game.number}>
              <div className="card-top"><span className="game-number">GAME NO. {game.number}</span><span className="status">{game.status}</span></div>
              <GameIllustration kind={game.kind} />
              <div className="card-copy"><p className="game-english">{game.en}</p><h3>{game.title}</h3><p className="game-description">{game.description}</p></div>
              <span className="card-arrow" aria-hidden="true">↗</span>
            </a>
          ))}
        </div>
      </section>

      <section className="club-note" id="how-to-play">
        <div className="club-note-mark"><BrandMark /></div>
        <div><p className="eyebrow">MADE FOR EVERY GATHERING</p><h2>Less scrolling.<br /><em>More playing.</em></h2><p>不需要繁複準備。找個朋友、挑一款遊戲，讓聚會自然熱鬧起來。</p></div>
        <a href="#games" aria-label="Browse games">FIND YOUR GAME ↗</a>
      </section>

      <footer className="footer footer-v1" id="about">
        <div className="footer-brand"><BrandMark /><span>PARTY GAME CLUB</span></div>
        <span>GATHER. PLAY. REPEAT.</span>
        <span>© 2026 PARTY GAME CLUB</span>
      </footer>
    </main>
  );
}
