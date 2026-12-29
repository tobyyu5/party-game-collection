const games = [
 {number:"01",slug:"most-likely",title:"誰最有可能？",en:"WHO'S MOST LIKELY?",description:"用投票選出最符合題目的人。",status:"可遊玩",kind:"vote",tone:"olive"},
 {number:"02",slug:"undercover",title:"臥底就在我們之中",en:"UNDERCOVER",description:"找出藏在人群裡的那個人。",status:"即將推出",kind:"undercover",tone:"sand"},
 {number:"03",slug:"fate-wheel",title:"命運轉盤",en:"FATE WHEEL",description:"轉動轉盤，交給命運決定下一步。",status:"即將推出",kind:"wheel",tone:"sage"},
 {number:"04",slug:"broken-telephone",title:"崩壞傳聲筒",en:"BROKEN TELEPHONE",description:"一句話傳下去，最後會變成什麼？",status:"即將推出",kind:"telephone",tone:"clay"},
 {number:"05",slug:"know-me",title:"你真的認識我嗎？",en:"HOW WELL DO YOU KNOW ME",description:"看看彼此到底有多了解。",status:"即將推出",kind:"know",tone:"mist"},
 {number:"06",slug:"reaction-test",title:"反應力大考驗",en:"REACTION TEST",description:"比比看誰的反應最快。",status:"即將推出",kind:"reaction",tone:"gold"},
 {number:"07",slug:"whodunit",title:"誰是兇手？",en:"WHODUNIT",description:"觀察線索，找出事件真相。",status:"即將推出",kind:"detective",tone:"stone"},
 {number:"08",slug:"ranking-chaos",title:"排名大亂鬥",en:"RANKING CHAOS",description:"排出你的名次，看看大家合不合拍。",status:"即將推出",kind:"ranking",tone:"sage"},
 {number:"09",slug:"music-quiz",title:"音樂搶答王",en:"MUSIC QUIZ",description:"聽前奏、猜歌名，搶先答對。",status:"即將推出",kind:"music",tone:"clay"},
 {number:"10",slug:"secret-mission",title:"秘密任務",en:"SECRET MISSION",description:"不露痕跡地完成你的隱藏任務。",status:"即將推出",kind:"secret",tone:"mist"},
 {number:"11",slug:"time-bomb",title:"炸彈派對",en:"TIME BOMB PARTY",description:"傳遞倒數中的炸彈，別讓它在你手上爆炸。",status:"經典遊戲",kind:"bomb",tone:"dark",featured:true},
];
function BrandMark(){return <svg viewBox="0 0 48 48" className="brand-symbol" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="15" fill="currentColor"/><path d="M14 25.5 24 12l10 13.5-10 10.5-10-10.5Z" fill="#F6F4EF"/><circle cx="24" cy="25" r="4.2" fill="#777D68"/></svg>}
function GameIcon({kind}:{kind:string}){return <span className={`game-icon game-icon-${kind}`} role="img" aria-label={kind}/>}
export default function Home(){return <main className="page-shell home-v1 home-v2">
 <nav className="topbar"><a className="brand" href="/" aria-label="PARTY GAME CLUB 首頁"><span className="brand-name">PARTY GAME CLUB</span><span className="brand-by">by 晨</span></a><div className="desktop-nav"><a className="active" href="/">首頁</a><a href="#games">所有遊戲</a><a href="#how-to-play">玩法指南</a><a href="#about">關於</a></div></nav>
 <section className="hero hero-v1"><div className="hero-copy"><p className="eyebrow"><span className="eyebrow-line"/>為每一次相聚而設計</p><h1>聚在一起，<br/><em>玩出好時光。</em></h1><p className="hero-description">從破冰、猜心到派對挑戰，<br/>挑一款遊戲，讓今晚多一點笑聲。</p><a className="primary-link" href="#games">探索所有遊戲 <span>↘</span></a><p className="hero-footnote">11 款派對遊戲 <span>·</span> 為朋友相聚而生</p></div>
 <div className="hero-art hero-illustration"><div className="hero-sun"/><div className="hero-loop loop-a"/><div className="hero-loop loop-b"/><div className="hero-mascots hero-sprite" role="img" aria-label="朋友們一起玩派對遊戲"/><span className="hero-caption">一群朋友 · 一場遊戲 · 很多笑聲</span></div></section>
 <section className="games-section games-v1" id="games"><div className="section-heading"><div><p className="eyebrow">今晚的好玩提案</p><h2>今晚玩哪一款<span>？</span></h2></div><p className="section-aside">每一款遊戲，都是聚會的新話題。<br/>Find a game. Make a memory.</p></div><div className="game-grid game-grid-v1">{games.map(game=><a href={`/games/${game.slug}`} className={`game-card game-card-v1 tone-${game.tone} ${game.featured?"featured-game":""}`} key={game.number}><div className="card-top"><span className="game-number">遊戲 {game.number}</span><span className="status">{game.status}</span></div><div className="game-art"><GameIcon kind={game.kind}/></div><div className="card-copy"><p className="game-english">{game.en}</p><h3>{game.title}</h3><p className="game-description">{game.description}</p></div><span className="card-arrow">↗</span></a>)}</div></section>
 <section className="club-note" id="how-to-play"><div className="club-note-mark"><BrandMark/></div><div><p className="eyebrow">為每一次相聚而存在</p><h2>少一點滑手機，<br/><em>多一點一起玩。</em></h2><p>不用複雜準備。找幾個朋友、選一款遊戲，讓聚會自然熱鬧起來。</p></div><a href="#games">挑選你的遊戲 ↗</a></section>
 <footer className="footer footer-v1" id="about"><div className="footer-brand"><BrandMark/><span>PARTY GAME CLUB</span></div><span>相聚 · 開玩 · 再來一次</span><span>DESIGNED & CURATED BY 晨</span></footer>
 </main>}
