const games = [
  { number: "01", slug: "most-likely", title: "誰最有可能？", en: "MOST LIKELY TO", description: "用投票選出最符合題目的人。", status: "可遊玩", kind: "vote", tone: "olive" },
  { number: "02", slug: "undercover", title: "臥底就在我們之中", en: "UNDERCOVER", description: "找出藏在人群裡的那個人。", status: "即將推出", kind: "undercover", tone: "sand" },
  { number: "03", slug: "fate-wheel", title: "命運轉盤", en: "FATE WHEEL", description: "轉動轉盤，交給命運決定下一步。", status: "即將推出", kind: "wheel", tone: "sage" },
  { number: "04", slug: "broken-telephone", title: "崩壞傳聲筒", en: "BROKEN TELEPHONE", description: "一句話傳下去，最後會變成什麼？", status: "即將推出", kind: "telephone", tone: "clay" },
  { number: "05", slug: "know-me", title: "你真的認識我嗎？", en: "HOW WELL DO YOU KNOW ME", description: "看看彼此到底有多了解。", status: "即將推出", kind: "know", tone: "mist" },
  { number: "06", slug: "reaction-test", title: "反應力大考驗", en: "REACTION TEST", description: "比比看誰的反應最快。", status: "即將推出", kind: "reaction", tone: "gold" },
  { number: "07", slug: "whodunit", title: "誰是兇手？", en: "WHODUNIT", description: "觀察線索，找出事件真相。", status: "即將推出", kind: "detective", tone: "stone" },
  { number: "08", slug: "ranking-chaos", title: "排名大亂鬥", en: "RANKING CHAOS", description: "排出你的名次，看看大家合不合拍。", status: "即將推出", kind: "ranking", tone: "sage" },
  { number: "09", slug: "music-quiz", title: "音樂搶答王", en: "MUSIC QUIZ", description: "聽前奏、猜歌名，搶先答對。", status: "即將推出", kind: "music", tone: "clay" },
  { number: "10", slug: "secret-mission", title: "秘密任務", en: "SECRET MISSION", description: "不露痕跡地完成你的隱藏任務。", status: "即將推出", kind: "secret", tone: "mist" },
  { number: "11", slug: "time-bomb", title: "炸彈派對", en: "TIME BOMB PARTY", description: "傳遞倒數中的炸彈，別讓它在你手上爆炸。", status: "經典遊戲", kind: "bomb", tone: "dark", featured: true },
];

function BrandMark() {
  return (
    <svg viewBox="0 0 48 48" role="img" aria-label="Party Game Club" className="brand-symbol">
      <rect x="2" y="2" width="44" height="44" rx="15" fill="currentColor" />
      <path d="M14 25.5 24 12l10 13.5-10 10.5-10-10.5Z" fill="#F6F4EF" />
      <circle cx="24" cy="25" r="4.2" fill="#777D68" />
    </svg>
  );
}

function GameIcon({ kind }: { kind: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg className="game-icon" viewBox="0 0 160 140" aria-hidden="true">
      <circle className="icon-halo" cx="80" cy="70" r="53" fill="none" stroke="currentColor" strokeOpacity=".22" strokeWidth="1.2" strokeDasharray="3 6" />
      {kind === "vote" && <g {...common}><path d="M49 42h62v72H49z" /><path d="m64 77 11 11 23-27" /><path d="M61 28h38M68 18h24" /><path d="M111 95h17M119 87v16" /></g>}
      {kind === "undercover" && <g {...common}><path d="M43 111V75c0-21 15-37 37-37s37 16 37 37v36" /><path d="M55 70c8-8 17-12 25-12s17 4 25 12" /><path d="M63 83h.1M97 83h.1M69 99c7 6 15 6 22 0" /><path d="m119 31 8 8-8 8-8-8z" /></g>}
      {kind === "wheel" && <g {...common}><circle cx="80" cy="72" r="48" /><path d="M80 24v96M32 72h96M46 38l68 68M114 38l-68 68" /><circle cx="80" cy="72" r="9" /><path d="m71 20 9-12 9 12" /></g>}
      {kind === "telephone" && <g {...common}><path d="M45 42c-9 8-9 48 0 56 8 8 18 1 23-6l-12-15-10 5M115 42c9 8 9 48 0 56-8 8-18 1-23-6l12-15 10 5" /><path d="M65 55c10-8 20-8 30 0M65 85c10 8 20 8 30 0" /></g>}
      {kind === "know" && <g {...common}><path d="M80 113 42 78C14 50 54 23 80 51c26-28 66-1 38 27z" /><path d="M61 76h.1M99 76h.1M69 91c7 6 15 6 22 0" /></g>}
      {kind === "reaction" && <g {...common}><path d="m88 15-42 61h29l-4 49 43-69H85z" /><circle cx="31" cy="42" r="5" /><circle cx="128" cy="100" r="5" /></g>}
      {kind === "detective" && <g {...common}><circle cx="70" cy="62" r="33" /><path d="m95 87 31 31" /><path d="M48 55c12-13 30-17 45-8" /><path d="M55 71h.1M82 71h.1" /><path d="m48 26 44 0 12 14H37z" /></g>}
      {kind === "ranking" && <g {...common}><path d="M39 35h82M39 70h82M39 105h82" /><circle cx="53" cy="35" r="12" /><circle cx="80" cy="70" r="12" /><circle cx="107" cy="105" r="12" /><path d="M53 29v12M47 35h12M74 64h12M101 99h12" /></g>}
      {kind === "music" && <g {...common}><path d="M91 28v67c0 10-9 17-20 17-10 0-17-6-17-14s7-14 17-14c8 0 14 3 20 8" /><path d="m91 28 31-8v67" /><path d="M122 87c0 9-8 16-18 16-9 0-16-5-16-12" /></g>}
      {kind === "secret" && <g {...common}><rect x="40" y="35" width="80" height="72" rx="8" /><path d="M57 58h45M57 75h30" /><path d="m91 92 9 9 19-22" /><circle cx="111" cy="35" r="14" /></g>}
      {kind === "bomb" && <g {...common}><circle cx="77" cy="78" r="37" /><path d="M77 41c-2-12 7-22 18-24 9-2 16 4 18 12" /><path d="m109 24 10-9M76 57v24l16 10" /><path d="M48 48 39 39M111 98l10 10" /></g>}
    </svg>
  );
}

export default function Home() {
  return (
    <main className="page-shell home-v1 home-v2">
      <nav className="topbar">
        <a className="brand" href="/" aria-label="PARTY GAME CLUB 首頁">
          <BrandMark />
          <span className="brand-name">PARTY GAME <b>CLUB</b></span>
        </a>
        <div className="desktop-nav">
          <a href="#games">遊戲收藏</a>
          <a href="#how-to-play">怎麼玩</a>
          <a href="#about">關於我們</a>
        </div>
        <a className="nav-profile" href="/profile" aria-label="玩家個人頁"><span>玩家專區</span><span className="profile-dot">↗</span></a>
      </nav>

      <section className="hero hero-v1">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-line" /> 為每一次相聚而設計</p>
          <h1>聚在一起，<br /><em>玩出好時光。</em></h1>
          <p className="hero-description">從破冰、猜心到派對挑戰，<br />挑一款遊戲，讓今晚多一點笑聲。</p>
          <a className="primary-link" href="#games">探索所有遊戲 <span aria-hidden="true">↘</span></a>
          <p className="hero-footnote">11 款派對遊戲 <span>·</span> 為朋友相聚而生</p>
        </div>
        <div className="hero-art hero-illustration" aria-label="派對遊戲主視覺">
          <div className="hero-sun" />
          <div className="hero-loop loop-a" /><div className="hero-loop loop-b" />
          <div className="hero-tile tile-back"><span>一起</span><b>開玩</b></div>
          <div className="hero-tile tile-front"><span className="tile-mark" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M24 5v38M5 24h38M10.5 10.5l27 27m0-27-27 27" /></svg></span><b>今晚<br />玩點<br />不一樣</b><small>PARTY GAME CLUB</small></div>
          <span className="hero-spark spark-a" aria-hidden="true"></span><span className="hero-spark spark-b" aria-hidden="true"></span><span className="hero-spark spark-c" aria-hidden="true"></span>
        </div>
      </section>

      <section className="games-section games-v1" id="games">
        <div className="section-heading">
          <div><p className="eyebrow">遊戲收藏 · 11 款精選</p><h2>今晚玩哪一款<span>？</span></h2></div>
          <p className="section-aside">每一款遊戲，都是聚會的新話題。<br />Find a game. Make a memory.</p>
        </div>
        <div className="game-grid game-grid-v1">
          {games.map((game) => (
            <a href={`/games/${game.slug}`} className={`game-card game-card-v1 tone-${game.tone} ${game.featured ? "featured-game" : ""}`} key={game.number}>
              <div className="card-top"><span className="game-number">遊戲 {game.number}</span><span className="status">{game.status}</span></div>
              <div className="game-art"><GameIcon kind={game.kind} /></div>
              <div className="card-copy"><p className="game-english">{game.en}</p><h3>{game.title}</h3><p className="game-description">{game.description}</p></div>
              <span className="card-arrow" aria-hidden="true">↗</span>
            </a>
          ))}
        </div>
      </section>

      <section className="club-note" id="how-to-play">
        <div className="club-note-mark"><BrandMark /></div>
        <div><p className="eyebrow">為每一次相聚而存在</p><h2>少一點滑手機，<br /><em>多一點一起玩。</em></h2><p>不用複雜準備。找幾個朋友、選一款遊戲，讓聚會自然熱鬧起來。</p></div>
        <a href="#games">挑選你的遊戲 ↗</a>
      </section>

      <footer className="footer footer-v1" id="about">
        <div className="footer-brand"><BrandMark /><span>PARTY GAME CLUB</span></div>
        <span>相聚 · 開玩 · 再來一次</span>
        <span>DESIGNED & CURATED BY 晨</span>
      </footer>
    </main>
  );
}
