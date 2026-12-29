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
 const base={stroke:"#242424",strokeWidth:5,strokeLinecap:"round" as const,strokeLinejoin:"round" as const};
 return <svg className="game-icon" viewBox="0 0 220 180" aria-hidden="true">
  <g {...base} fill="#F6F4EF">
  {kind==="vote"&&<><path d="M72 37h77q10 0 10 10v104H61V47q0-10 11-10Z" fill="#F7F2E7"/><path d="m83 93 19 19 39-43" fill="none"/><path d="M85 27h52" fill="none"/><path d="M45 113c-18-7-28 13-17 27 9 11 24 10 32 1M161 119c18-12 33 4 25 20-6 13-22 16-33 7" fill="#DDE1D2"/><circle cx="42" cy="93" r="4" fill="#242424" stroke="none"/><path d="m172 47 8-13 8 13" fill="#E7B94D"/></>}
  {kind==="undercover"&&<><path d="M58 146V88c0-32 22-55 52-55s52 23 52 55v58" fill="#E8E1D0"/><path d="m58 75 27-31 25 9 27-15 25 28" fill="#C9B48C"/><path d="M85 101h1m49 0h1M99 124q11 8 22 0" fill="none"/><path d="m161 39 18 17-18 17-18-17z" fill="#D9C7A0"/></>}
  {kind==="wheel"&&<><circle cx="110" cy="92" r="61" fill="#F5F0E5"/><path d="M110 31v122M49 92h122M67 49l86 86M153 49l-86 86" fill="none"/><path d="M110 31a61 61 0 0 1 61 61h-61Z" fill="#DDE1D2" stroke="none"/><path d="M110 92h61a61 61 0 0 1-61 61Z" fill="#E8D7B6" stroke="none"/><circle cx="110" cy="92" r="10" fill="#E7B94D"/><path d="m100 20 10-14 10 14" fill="#E7B94D"/></>}
  {kind==="telephone"&&<><path d="M61 51q-20 13-12 58 6 33 29 25l19-12-12-20-19 10M159 51q20 13 12 58-6 33-29 25l-19-12 12-20 19 10" fill="#E8DED2"/><path d="M84 68q26-22 52 0M89 115q21 17 42 0" fill="none"/><path d="m101 87 1 1m18-1 1 1" fill="none"/><path d="m178 45 9-12 9 12" fill="#E7B94D"/></>}
  {kind==="know"&&<><path d="M110 148 55 96C16 58 72 17 110 58c38-41 94 0 55 38Z" fill="#D8C7A0"/><path d="M86 89h1m45 0h1M96 111q14 12 28 0" fill="none"/><path d="m39 61-10-10m150 10 10-10" fill="none"/></>}
  {kind==="reaction"&&<><path d="m124 18-65 88h44l-8 58 68-98h-45z" fill="#E7B94D"/><path d="m40 46 8 9m-8 0 8-9m126 69 8 9m-8 0 8-9" fill="none"/></>}
  {kind==="detective"&&<><circle cx="98" cy="88" r="43" fill="#F4EFE4"/><path d="m129 119 39 39" fill="none"/><path d="M62 62q36-35 76-4l-8 13H54Z" fill="#C9B48C"/><path d="M82 91h1m29 0h1M91 108q9 8 18 0" fill="none"/><circle cx="97" cy="88" r="20" fill="#DDE1D2" fillOpacity=".45"/></>}
  {kind==="ranking"&&<><path d="M48 44h124M48 90h124M48 136h124" fill="none"/><circle cx="68" cy="44" r="16" fill="#E7B94D"/><circle cx="110" cy="90" r="16" fill="#DDE1D2"/><circle cx="152" cy="136" r="16" fill="#D8C7A0"/><path d="M68 36v16m-8-8h16M103 90h14" fill="none"/></>}
  {kind==="music"&&<><path d="M126 31v83q0 23-25 23-23 0-23-18 0-18 23-18 14 0 25 11" fill="#D8C7A0"/><path d="m126 31 43-10v83" fill="none"/><path d="M169 104q0 24-25 24-23 0-23-18" fill="#DDE1D2"/><path d="m46 53 8-13 8 13m-8-20v-9" fill="none"/></>}
  {kind==="secret"&&<><rect x="55" y="38" width="110" height="108" rx="15" fill="#F6F1E6"/><path d="M78 68h62M78 91h44" fill="none"/><path d="m102 119 14 13 28-31" fill="none"/><circle cx="160" cy="39" r="17" fill="#E7B94D"/></>}
  {kind==="bomb"&&<><circle cx="105" cy="101" r="48" fill="#DDE1D2"/><path d="M104 53q-2-21 20-28 16-4 24 11" fill="none"/><path d="m147 35 17-16" fill="none"/><path d="M105 77v25l19 12" fill="none"/><path d="m53 65-12-12m111 91 12 12" fill="none"/><circle cx="91" cy="95" r="3" fill="#242424" stroke="none"/><circle cx="119" cy="95" r="3" fill="#242424" stroke="none"/><path d="M95 115q10 8 20 0" fill="none"/></>}
  </g>
  <g fill="none" stroke="#E7B94D" strokeWidth="5" strokeLinecap="round"><path d="m34 40 5-9m10 15 8-6"/></g>
 </svg>
}
export default function Home(){return <main className="page-shell home-v1 home-v2">
 <nav className="topbar"><a className="brand" href="/" aria-label="PARTY GAME CLUB 首頁"><BrandMark/><span className="brand-name">PARTY GAME <b>CLUB</b></span><span className="brand-by">by 晨</span></a><div className="desktop-nav"><a href="#games">遊戲收藏</a><a href="#how-to-play">玩法介紹</a><a href="#about">關於我們</a></div><a className="nav-profile" href="/profile"><span>玩家專區</span><span className="profile-dot">↗</span></a></nav>
 <section className="hero hero-v1"><div className="hero-copy"><p className="eyebrow"><span className="eyebrow-line"/>為每一次相聚而設計</p><h1>聚在一起，<br/><em>玩出好時光。</em></h1><p className="hero-description">從破冰、猜心到派對挑戰，<br/>挑一款遊戲，讓今晚多一點笑聲。</p><a className="primary-link" href="#games">探索所有遊戲 <span>↘</span></a><p className="hero-footnote">11 款派對遊戲 <span>·</span> 為朋友相聚而生</p></div>
 <div className="hero-art hero-illustration"><div className="hero-sun"/><div className="hero-loop loop-a"/><div className="hero-loop loop-b"/><div className="hero-mascots"><svg viewBox="0 0 520 390" aria-hidden="true">
<g stroke="#242424" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
<path d="M34 322c-10-49 20-90 67-91 4-51 43-78 85-61 24-49 82-51 110-10 35-28 87-9 91 34 48-9 91 27 89 73 33 9 43 44 27 72H48c-12-5-17-10-14-17Z" fill="#D8D9B7"/>
<path d="M61 283c-13-34 8-71 42-74 31-3 52 24 46 52-4 18-17 30-34 33" fill="#FFF8EC"/>
<path d="M91 259q7-8 14 0m17 0q7-8 14 0m-28 20q11 12 22 0" fill="none"/>
<path d="M159 249c-17-39 3-82 43-88 35-5 62 20 59 54-2 24-20 42-44 45" fill="#FFF8EC"/>
<path d="M192 224q7-8 14 0m25 0q7-8 14 0m-32 21q12 11 25 0" fill="none"/>
<path d="M304 245c-14-39 8-79 47-82 36-3 61 25 55 59-4 22-20 36-42 39" fill="#FFF8EC"/>
<path d="M335 218q7-8 14 0m24 0q7-8 14 0m-32 22q12 10 24 0" fill="none"/>
<path d="M407 280c-7-31 12-59 42-61 29-2 49 20 45 47-3 19-17 31-34 34" fill="#FFF8EC"/>
<path d="M431 257q6-7 12 0m19 0q6-7 12 0m-28 19q10 9 20 0" fill="none"/>
<path d="M214 159c-5-39 17-68 48-68 32 0 53 30 44 61-6 20-22 31-44 31" fill="#FFF8EC"/>
<path d="M239 139q7-8 14 0m26 0q7-8 14 0m-34 22q12 10 24 0" fill="none"/>
<path d="M188 301h142l-8 17H196Z" fill="#D7C49A"/>
<path d="M208 270h48v30h-48zM216 253h48v17h-48zM224 237h48v16h-48z" fill="#E9C66C"/>
<path d="M341 279 374 268 390 299 357 310Z" fill="#F7F0DF"/>
<path d="m356 283 6 5 7-8m-7 8 1 9" fill="none"/>
<path d="M278 300 301 286 325 300 302 315Z" fill="#E7B94D"/>
<path d="m302 286 0 29m-24-15 24 15 23-15" fill="none"/>
<path d="M123 196q-5-27 18-37l13-17 16 18 18 2" fill="#777D68"/>
<path d="M369 168q-1-22 19-34l16 4 10 22" fill="#D8C7A0"/>
</g>
<g fill="#E7B94D" stroke="#242424" strokeWidth="5" strokeLinejoin="round"><path d="m255 72 9-31 12 29 27-17-9 32Z"/><path d="m452 160 8-25 10 22 22-8-13 25Z"/></g>
<g fill="none" stroke="#777D68" strokeWidth="6" strokeLinecap="round"><path d="m75 126-12-19m31 9-2-24m-42 51-23-4m405 16 12-19m14 38 21-7"/></g>
</svg></div><div className="hero-question">誰最有可能？</div><span className="hero-caption">一群朋友 · 一場遊戲 · 很多笑聲</span></div></section>
 <section className="games-section games-v1" id="games"><div className="section-heading"><div><p className="eyebrow">今晚的好玩提案</p><h2>今晚玩哪一款<span>？</span></h2></div><p className="section-aside">每一款遊戲，都是聚會的新話題。<br/>Find a game. Make a memory.</p></div><div className="game-grid game-grid-v1">{games.map(game=><a href={`/games/${game.slug}`} className={`game-card game-card-v1 tone-${game.tone} ${game.featured?"featured-game":""}`} key={game.number}><div className="card-top"><span className="game-number">遊戲 {game.number}</span><span className="status">{game.status}</span></div><div className="game-art"><GameIcon kind={game.kind}/></div><div className="card-copy"><p className="game-english">{game.en}</p><h3>{game.title}</h3><p className="game-description">{game.description}</p></div><span className="card-arrow">↗</span></a>)}</div></section>
 <section className="club-note" id="how-to-play"><div className="club-note-mark"><BrandMark/></div><div><p className="eyebrow">為每一次相聚而存在</p><h2>少一點滑手機，<br/><em>多一點一起玩。</em></h2><p>不用複雜準備。找幾個朋友、選一款遊戲，讓聚會自然熱鬧起來。</p></div><a href="#games">挑選你的遊戲 ↗</a></section>
 <footer className="footer footer-v1" id="about"><div className="footer-brand"><BrandMark/><span>PARTY GAME CLUB</span></div><span>相聚 · 開玩 · 再來一次</span><span>DESIGNED & CURATED BY 晨</span></footer>
 </main>}
