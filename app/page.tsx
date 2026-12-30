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
function GameIcon({kind}:{kind:string}){
 const common={stroke:"#25241f",strokeWidth:5,strokeLinecap:"round" as const,strokeLinejoin:"round" as const,fill:"none"};
 return <svg className={`game-icon game-icon-${kind}`} viewBox="0 0 220 160" role="img" aria-label={kind}>
 {kind==="vote"&&<><circle cx="82" cy="78" r="42" {...common} fill="#e5dfc9"/><path d="m62 78 14 14 29-34" stroke="#77805b" strokeWidth="9" fill="none" strokeLinecap="round" strokeLinejoin="round"/><circle cx="151" cy="84" r="38" {...common} fill="#f3e9d8"/><path d="m138 70 26 27m0-27-26 27" stroke="#d9a35b" strokeWidth="8" strokeLinecap="round"/><path d="M72 28 79 15m93 8 9-12" stroke="#d9a35b" strokeWidth="7" strokeLinecap="round"/></>}
 {kind==="undercover"&&<><path d="M54 75q4-48 57-48t57 48v48H54Z" {...common} fill="#d9d1b6"/><path d="M52 70q58 18 118 0" stroke="#77805b" strokeWidth="13" fill="none" strokeLinecap="round"/><path d="M82 87h2m50 0h2" stroke="#25241f" strokeWidth="8" strokeLinecap="round"/><path d="M98 110q12 9 24 0" {...common}/><path d="m160 28 10-14 10 14-10 14Z" {...common} fill="#e5b54e"/></>}
 {kind==="wheel"&&<><circle cx="110" cy="82" r="62" {...common} fill="#e5d29a"/><circle cx="110" cy="82" r="8" {...common} fill="#77805b"/>{Array.from({length:8},(_,i)=><path key={i} d="M110 82V22" stroke="#25241f" strokeWidth="4" transform={`rotate(${i*45} 110 82)`}/>)}<path d="m95 13 15-18 15 18Z" {...common} fill="#d9a35b"/></>}
 {kind==="telephone"&&<><path d="M28 72q0-38 39-38t39 38v32H28Z" {...common} fill="#e7d6ae"/><path d="M114 82q0-38 39-38t39 38v32h-78Z" {...common} fill="#dfe3d4"/><path d="M47 70h3m35 0h3m45 10h3m35 0h3" stroke="#25241f" strokeWidth="7" strokeLinecap="round"/><path d="M48 120q20 17 40 0m48 0q20 17 40 0" {...common}/><path d="M92 57h28m-8-9 9 9-9 9" stroke="#d9a35b" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round"/></>}
 {kind==="know"&&<><path d="M47 37h54v72H47z" rx="15" {...common} fill="#e7e2d2"/><path d="m61 72 11 11 22-27" stroke="#77805b" strokeWidth="8" fill="none" strokeLinecap="round"/><path d="M119 50h54v72h-54z" {...common} fill="#f0e4d0"/><path d="m132 67 27 27m0-27-27 27" stroke="#d9a35b" strokeWidth="8" strokeLinecap="round"/></>}
 {kind==="reaction"&&<><rect x="66" y="70" width="88" height="62" rx="18" {...common} fill="#e7d7a8"/><circle cx="110" cy="101" r="20" {...common} fill="#d9a35b"/><path d="M108 23q-8-9-17 0l-5 35 8 18h33l10-23q4-13-8-16-8-2-13 7V37q0-14-8-14Z" {...common} fill="#fff8ec"/><path d="M110 100v-12m-6 6 6-6 6 6" stroke="#25241f" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round"/><path d="M45 48 30 33m145 15 15-15M110 8V0" stroke="#d9a35b" strokeWidth="7" strokeLinecap="round"/></>}
 {kind==="detective"&&<><circle cx="91" cy="69" r="38" {...common} fill="#e7e2d2"/><path d="m119 98 42 42" stroke="#25241f" strokeWidth="13" strokeLinecap="round"/><path d="M72 68q19-23 38 0m-31 16q12 11 24 0" stroke="#77805b" strokeWidth="5" fill="none" strokeLinecap="round"/><path d="m154 30 7-16 7 16-7 16Z" {...common} fill="#d9a35b"/><circle cx="175" cy="110" r="7" fill="#d9a35b"/></>}
 {kind==="ranking"&&<><rect x="48" y="88" width="124" height="35" rx="8" {...common} fill="#d9c58e"/><rect x="63" y="52" width="94" height="32" rx="8" {...common} fill="#e9dfc8"/><rect x="80" y="17" width="60" height="30" rx="8" {...common} fill="#77805b"/><path d="M110 17V4" stroke="#25241f" strokeWidth="5" strokeLinecap="round"/></>}
 {kind==="music"&&<><path d="M126 28v80q0 20-23 20-18 0-18-14t22-16q11-1 19 3V43l48-12v63q0 20-23 20-18 0-18-14t22-16q11-1 19 3" {...common} fill="#e5d29a"/><path d="M125 48 174 36" stroke="#25241f" strokeWidth="5"/></>}
 {kind==="secret"&&<><rect x="37" y="35" width="146" height="96" rx="12" {...common} fill="#e6ddca"/><path d="m42 43 68 55 68-55" {...common}/><path d="M42 125 91 82m87 43-49-43" {...common}/><rect x="132" y="14" width="48" height="38" rx="5" {...common} fill="#d9a35b"/><path d="M143 26h26m-26 10h18" stroke="#25241f" strokeWidth="4" strokeLinecap="round"/><circle cx="71" cy="72" r="9" fill="#77805b"/></>}
 {kind==="bomb"&&<><circle cx="110" cy="91" r="52" {...common} fill="#e7d6ae"/><path d="M110 39V22q0-14 15-14h12" stroke="#25241f" strokeWidth="7" fill="none" strokeLinecap="round"/><path d="m137 8 10-8m-2 20 14-3" stroke="#d9a35b" strokeWidth="7" strokeLinecap="round"/><path d="M110 91 139 65" stroke="#25241f" strokeWidth="7" strokeLinecap="round"/><circle cx="110" cy="91" r="7" fill="#77805b"/></>}
 </svg>
}
function HeroIllustration(){return <svg className="hero-sprite" viewBox="0 0 560 420" role="img" aria-label="一群朋友一起玩派對遊戲">
 <ellipse cx="285" cy="220" rx="225" ry="165" fill="#dfe1c6"/>
 <path d="M80 335q-30-65 18-104 31-24 70-3 8-83 100-99 89-15 126 66 47-45 91-4 39 36 13 101l-7 49H90Z" fill="#fff8ec" stroke="#25241f" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"/>
 <path d="M196 128q-9-70 64-75 71 3 73 75l-15 16H211Z" fill="#e7d29a" stroke="#25241f" strokeWidth="9" strokeLinejoin="round"/>
 <path d="M206 85q54 21 105 0" stroke="#77805b" strokeWidth="16" strokeLinecap="round"/>
 <path d="M238 170h3m58 0h3" stroke="#25241f" strokeWidth="12" strokeLinecap="round"/>
 <path d="M251 194q18 14 37 0" stroke="#25241f" strokeWidth="7" fill="none" strokeLinecap="round"/>
 <path d="M145 227q-3-48 35-55 36 2 37 43v65h-72Z" fill="#e9ded0" stroke="#25241f" strokeWidth="8"/>
 <path d="M365 218q0-46 39-48 40 4 41 49v61h-80Z" fill="#e9ded0" stroke="#25241f" strokeWidth="8"/>
 <path d="M158 220h2m42 0h2m176 0h2m42 0h2" stroke="#25241f" strokeWidth="9" strokeLinecap="round"/>
 <path d="M265 276q-35 2-61 49m92-48q38 0 60 49" fill="none" stroke="#25241f" strokeWidth="18" strokeLinecap="round"/>
 <path d="m300 226 56-67 70 58-56 67Z" fill="#fff8ec" stroke="#25241f" strokeWidth="8" strokeLinejoin="round"/>
 <text x="359" y="239" fontSize="68" fontWeight="800" textAnchor="middle" fill="#25241f">?</text>
 <path d="m104 102 18-23m-4 52 28-4m313-26 18-24m-14 61 29 4" stroke="#d9a35b" strokeWidth="10" strokeLinecap="round"/>
 </svg>}
export default function Home(){return <main className="page-shell home-v1 home-v2">
 <nav className="topbar"><a className="brand" href="/" aria-label="PARTY GAME CLUB 首頁"><span className="brand-name">PARTY GAME CLUB</span><span className="brand-by">by 晨</span></a><div className="desktop-nav"><a className="active" href="/">首頁</a><a href="#games">所有遊戲</a><a href="#how-to-play">玩法指南</a><a href="#about">關於</a></div></nav>
 <section className="hero hero-v1"><div className="hero-copy"><p className="eyebrow"><span className="eyebrow-line"/>為每一次相聚而設計</p><h1>聚在一起，<br/><em>玩出好時光。</em></h1><p className="hero-description">從破冰、猜心到派對挑戰，<br/>挑一款遊戲，讓今晚多一點笑聲。</p><a className="primary-link" href="#games">探索所有遊戲 <span>↘</span></a><p className="hero-footnote">11 款派對遊戲 <span>·</span> 為朋友相聚而生</p></div>
 <div className="hero-art hero-illustration"><div className="hero-sun"/><div className="hero-loop loop-a"/><div className="hero-loop loop-b"/><HeroIllustration/><span className="hero-caption">一群朋友 · 一場遊戲 · 很多笑聲</span></div></section>
 <section className="games-section games-v1" id="games"><div className="section-heading"><div><p className="eyebrow">今晚的好玩提案</p><h2>今晚玩哪一款<span>？</span></h2></div><p className="section-aside">每一款遊戲，都是聚會的新話題。<br/>Find a game. Make a memory.</p></div><div className="game-grid game-grid-v1">{games.map(game=><a href={game.slug === "time-bomb" ? "https://time-bomb-mzcs-4sn2gjsyh-toby-801d.vercel.app/" : `/games/${game.slug}`} className={`game-card game-card-v1 tone-${game.tone} ${game.featured?"featured-game":""}`} key={game.number}><div className="card-top"><span className="game-number">遊戲 {game.number}</span><span className="status">{game.status}</span></div><div className="game-art"><GameIcon kind={game.kind}/></div><div className="card-copy"><p className="game-english">{game.en}</p><h3>{game.title}</h3><p className="game-description">{game.description}</p></div><span className="card-arrow">↗</span></a>)}</div></section>
 <section className="club-note" id="how-to-play"><div className="club-note-mark"><BrandMark/></div><div><p className="eyebrow">為每一次相聚而存在</p><h2>少一點滑手機，<br/><em>多一點一起玩。</em></h2><p>不用複雜準備。找幾個朋友、選一款遊戲，讓聚會自然熱鬧起來。</p></div><a href="#games">挑選你的遊戲 ↗</a></section>
 <footer className="footer footer-v1" id="about"><div className="footer-brand"><BrandMark/><span>PARTY GAME CLUB</span></div><span>相聚 · 開玩 · 再來一次</span><span>DESIGNED & CURATED BY 晨</span></footer>
 </main>}
