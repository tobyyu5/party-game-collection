"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { PartyGameRoomProvider, usePartyGameRoom } from "@/components/party-game-room";
type Mode="subjective"|"guess"|"competitive"; type Category="friends"|"relationships"|"absurd"|"values"|"knowledge"; type Format="full"|"top3"|"bottom3"|"ends";
type Q={id:string;category:Category;prompt:string;options:string[];answer?:string[];players?:boolean};
type R={q:Q;mode:Mode;format:Format;target:number;truth:string[];sub:Record<number,string[]>;guesses:Record<number,string[]>;submitted?:number[]};
type Save={names:string[];modes:Mode[];cats:Category[];total:number;stage:string;index:number;rounds:R[];actor:number;scores:number[]};
const modes:Record<Mode,{title:string;en:string;detail:string}>={subjective:{title:"主觀排名",en:"YOUR TAKE",detail:"每個人排出自己的順位，最後看看全場平均答案。"},guess:{title:"猜心排名",en:"READ YOUR FRIEND",detail:"指定一位玩家，其他人猜他心中的排序。"},competitive:{title:"競爭排名",en:"RANKING BATTLE",detail:"挑戰知識標準答案，或與全場共識比準度。"}};
const cats:{id:Category;title:string;en:string}[]=[{id:"friends",title:"朋友日常",en:"FRIENDS & DAILY LIFE"},{id:"relationships",title:"感情人際",en:"LOVE & RELATIONSHIPS"},{id:"absurd",title:"荒謬搞笑",en:"ABSURD & FUN"},{id:"values",title:"價值觀選擇",en:"VALUES & CHOICES"},{id:"knowledge",title:"知識與常識",en:"KNOWLEDGE"}];
const bank:Q[]=[
{id:"f1",category:"friends",prompt:"如果要一起完成一趟 30 天的環島旅行，以下哪種能力最重要？",options:["規劃路線與行程","隨機應變","管理預算","炒熱氣氛","照顧團隊"]},
{id:"f2",category:"friends",prompt:"朋友聚會中，最能讓氣氛變好的事情是？",options:["有人主動開話題","有人分享好笑故事","大家一起玩遊戲","突然出現驚喜","有人準備美食"]},
{id:"f3",category:"friends",prompt:"最值得培養的生活習慣是？",options:["規律運動","閱讀學習","記帳理財","早睡早起","定期旅行"]},
{id:"f4",category:"friends",prompt:"誰最可能在朋友群組裡扮演靈魂人物？",options:[],players:true},
{id:"f5",category:"friends",prompt:"如果這群人一起開店，誰最適合當老闆？",options:[],players:true},
{id:"r1",category:"relationships",prompt:"一段長久關係中，最重要的因素是？",options:["信任與坦誠","價值觀相近","願意溝通","生活節奏合拍","持續保有吸引力"]},
{id:"r2",category:"relationships",prompt:"最容易讓人對另一個人產生好感的特質是？",options:["幽默感","溫柔體貼","自信與主見","認真負責","自然不做作"]},
{id:"r3",category:"relationships",prompt:"約會時最加分的安排是？",options:["精心規劃的行程","意外的小驚喜","一起嘗試新事物","舒服自在地聊天","一起享用美食"]},
{id:"r4",category:"relationships",prompt:"誰最可能先陷入熱戀？",options:[],players:true},
{id:"r5",category:"relationships",prompt:"如果要選一位戀愛軍師，誰最值得信任？",options:[],players:true},
{id:"a1",category:"absurd",prompt:"如果外星人突然來訪，最該先讓他們體驗什麼？",options:["台灣夜市","便利商店","KTV","火鍋吃到飽","朋友間的垃圾話"]},
{id:"a2",category:"absurd",prompt:"世界末日只剩一種娛樂可以保留，你選？",options:["電影與影集","音樂與演唱會","遊戲與運動","旅行與探險","美食與烹飪"]},
{id:"a3",category:"absurd",prompt:"哪種超能力最容易被拿來做無聊的小事？",options:["瞬間移動","隱形","讀心術","時間暫停","複製自己"]},
{id:"a4",category:"absurd",prompt:"誰最可能在荒島上先建立自己的王國？",options:[],players:true},
{id:"a5",category:"absurd",prompt:"誰最可能把一件小事演成史詩級災難？",options:[],players:true},
{id:"v1",category:"values",prompt:"如果人生只能優先保留三件事，哪個最值得？",options:["健康","自由","愛與陪伴","成就與工作","財務安全"]},
{id:"v2",category:"values",prompt:"突然得到一筆意外之財，最值得優先做什麼？",options:["還清債務","投資與儲蓄","幫助家人朋友","完成夢想旅行","學習新技能"]},
{id:"v3",category:"values",prompt:"選擇工作時，最應該優先考量的是？",options:["薪資待遇","成長空間","工作自由度","團隊與主管","工作意義"]},
{id:"v4",category:"values",prompt:"誰最可能為了理想放棄穩定生活？",options:[],players:true},
{id:"v5",category:"values",prompt:"誰最可能在重大選擇時堅持自己的原則？",options:[],players:true},
{id:"k1",category:"knowledge",prompt:"以地球與天體的平均距離由近到遠排序：以下哪個天體最近？",options:["月球","金星","火星","太陽","木星"],answer:["月球","太陽","金星","火星","木星"]},
{id:"k2",category:"knowledge",prompt:"以世界人口由多到少排序：以下國家哪個人口最多？",options:["印度","中國","美國","印尼","巴基斯坦"],answer:["印度","中國","美國","印尼","巴基斯坦"]},
{id:"k3",category:"knowledge",prompt:"以地理高度由高到低排序：以下山峰哪座最高？",options:["聖母峰","K2","干城章嘉峰","洛子峰","馬卡魯峰"],answer:["聖母峰","K2","干城章嘉峰","洛子峰","馬卡魯峰"]},
{id:"k4",category:"knowledge",prompt:"以發明年代由早到晚排序：以下哪項最早出現？",options:["造紙術","印刷術","指南針","火藥","蒸汽機"],answer:["造紙術","印刷術","火藥","指南針","蒸汽機"]},
{id:"k5",category:"knowledge",prompt:"誰最可能知道最多冷知識？",options:[],players:true}
];
const formats:Record<Format,{title:string;hint:string}>={full:{title:"完整排名",hint:"從第 1 名排到最後一名。"},top3:{title:"前三名",hint:"完整排序，計分只看前三名。"},bottom3:{title:"倒數三名",hint:"完整排序，計分只看最後三名。"},ends:{title:"首尾之爭",hint:"完整排序，計分只看第一名與最後一名。"}};
const shuffle=<T,>(a:T[])=>{const x=[...a];for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]];}return x;};
const blank=():Save=>({names:["","","",""],modes:["subjective","guess","competitive"],cats:cats.map(c=>c.id),total:5,stage:"setup",index:0,rounds:[],actor:0,scores:[]});
function consensus(r:R,n:number){const list=r.q.players?Object.values(r.sub).flat().filter((x,i,a)=>a.indexOf(x)===i):r.q.options;return [...list].map(item=>({item,score:Object.values(r.sub).reduce((s,v)=>s+(v.indexOf(item)<0?n:v.indexOf(item)),0)/Math.max(1,Object.keys(r.sub).length)})).sort((a,b)=>a.score-b.score).map(x=>x.item);}
function points(rank:string[],answer:string[],f:Format){const target=f==="top3"?answer.slice(0,3):f==="bottom3"?answer.slice(-3):f==="ends"?[answer[0],answer[answer.length-1]]:answer;return target.reduce((s,x)=>{const d=Math.abs(rank.indexOf(x)-answer.indexOf(x));return s+(d===0?3:d===1?1:0);},0);}
function RankingChaosContent(){
  const room = usePartyGameRoom();
  const appliedRevision = useRef(-1);
  const [g,setG]=useState<Save>(blank),[draft,setDraft]=useState<string[]>([]),[notice,setNotice]=useState("");
  const players=useMemo(()=>g.names.map((name,id)=>({id,name:name.trim()})).filter(p=>p.name),[g.names]);
  const r=g.rounds[g.index],actor=players[g.actor],target=r?players[r.target]:undefined;
  const items=r?(r.q.players?players.filter(p=>p.id!==r.target).map(p=>p.name):r.q.options):[],list=draft.length?draft:items;
  const scores=players.map(p=>({...p,score:g.scores[p.id]||0})).sort((a,b)=>b.score-a.score);
  const isMyTurn=Boolean(room.snapshot?.players[g.actor]?.id===room.playerId);
  function publicState(value:Save){return {...value,rounds:value.rounds.map(round=>{const publicQuestion={...round.q};delete publicQuestion.answer;return {...round,q:publicQuestion,truth:[],sub:{},guesses:{}};})};}
  function hydrateRound(round:R,index:number,privateMap:Record<string,Record<string,unknown>>):R{
    const roomPlayers=room.snapshot?.players??[];
    const answers=roomPlayers.map(player=>(privateMap[player.id]?.answers as Record<string,Record<string,unknown>>|undefined)?.[String(index)]??{});
    const hostId=roomPlayers.find(player=>player.is_host)?.id;
    const answerKeys=(hostId?privateMap[hostId]?.answerKeys:undefined) as Record<string,string[]>|undefined;
    const question=round.mode==="competitive"&&answerKeys?.[String(index)]?{...round.q,answer:answerKeys[String(index)]}:round.q;
    if(round.mode==="guess"){
      const truth=(answers[round.target]?.truth as string[])??[];
      const guesses:Record<number,string[]>={};
      answers.forEach((entry,id)=>{if(id!==round.target&&Array.isArray(entry.guess))guesses[id]=entry.guess as string[];});
      return {...round,q:question,truth,guesses,sub:{}};
    }
    const sub:Record<number,string[]>={};
    answers.forEach((entry,id)=>{if(Array.isArray(entry.rank))sub[id]=entry.rank as string[];});
    return {...round,q:question,truth:[],sub,guesses:{}};
  }
  function hydrateSave(value:Save,privateMap:Record<string,Record<string,unknown>>):Save{
    if(!value.rounds?.length)return value;
    return {...value,rounds:value.rounds.map((round,index)=>hydrateRound(round,index,privateMap))};
  }
  useEffect(()=>{
    const snapshot=room.snapshot;
    if(!snapshot||snapshot.session.revision===appliedRevision.current)return;
    appliedRevision.current=snapshot.session.revision;
    const state=snapshot.session.state as unknown as Save;
    if(!state||!Array.isArray(state.names))return;
    const hydrated=hydrateSave(state,snapshot.private_states??{});
    setG({...hydrated,stage:snapshot.session.phase});setDraft([]);setNotice("");
  },[room.snapshot?.session.revision]);
  function update<K extends keyof Save>(k:K,v:Save[K]){setG(old=>({...old,[k]:v}));}
  function buildRound(base:Save,index:number):Save{
    const m=base.modes[Math.floor(Math.random()*base.modes.length)];
    const pool=shuffle(bank.filter(q=>base.cats.includes(q.category)&&(m!=="competitive"||!q.players)));
    const q=pool[0]||bank[0],targetId=m==="guess"?Math.floor(Math.random()*base.names.length):-1;
    const f=shuffle(["full","top3","bottom3","ends"] as Format[])[0];
    const round:R={q,mode:m,format:f,target:targetId,truth:[],sub:{},guesses:{},submitted:[]};
    const next={...base,rounds:[...base.rounds.slice(0,index),round],index,actor:m==="guess"?targetId:0,stage:m==="guess"?"handoff":"rank"} as Save;
    setDraft(q.players?base.names.map((x,i)=>({x,i})).filter(x=>x.x.trim()&&x.i!==targetId).map(x=>x.x.trim()):[...q.options]);
    return next;
  }
  async function syncSetup(){
    if(!room.isHost||!room.snapshot)return;
    try{
      const next={...g,stage:"setup"};
      await room.saveSession({phase:"setup",state:publicState(next)});
      setNotice("本局玩法、題庫主題及回合數已同步給所有玩家。");
    }catch(error){setNotice(error instanceof Error?error.message:"設定同步失敗。");}
  }
  async function start(){
    if(!room.isHost||!room.snapshot)return;
    const joined=room.snapshot.players.map(player=>player.name);
    if(joined.length<3||joined.length>12){setNotice("請加入 3～12 位玩家。");return;}
    if(!g.modes.length||!g.cats.length){setNotice("至少選擇一種玩法及一個題庫主題。");return;}
    const base={...g,names:joined,scores:joined.map(()=>0),rounds:[],index:0,actor:0,stage:"rank"} as Save;
    const next=buildRound(base,0);
    try{
      const hostId=room.snapshot.players.find(player=>player.is_host)?.id;
      const privateStates=Object.fromEntries(room.snapshot.players.map(player=>[player.id,{answers:{},answerKeys:player.id===hostId&&next.rounds[0]?.q.answer?{"0":next.rounds[0].q.answer}: {}}]));
      await room.initializePrivateStates(privateStates);
      await room.saveSession({phase:next.stage,state:publicState(next),privateState:privateStates[room.playerId]??{answers:{}}});
      setG(next);setNotice("");
    }catch(error){setNotice(error instanceof Error?error.message:"無法開始多人遊戲。");}
  }
  function move(i:number,d:number){const j=i+d;if(j<0||j>=list.length)return;const x=[...list];[x[i],x[j]]=[x[j],x[i]];setDraft(x);}
  async function beginRank(){if(!isMyTurn)return;const next={...g,stage:"rank"};try{await room.saveSession({phase:"rank",state:publicState(next)});setG(next);}catch(error){setNotice(error instanceof Error?error.message:"無法開始排名。");}}
  function calculateResult(base:Save,privateMap:Record<string,Record<string,unknown>>):Save{
    const rounds=[...base.rounds];const x=hydrateRound(rounds[base.index],base.index,privateMap);rounds[base.index]=x;
    const nextScores=[...base.scores],answer=x.mode==="guess"?x.truth:x.mode==="competitive"&&x.q.answer?x.q.answer:consensus(x,players.length);
    if(x.mode==="guess")players.forEach(player=>{if(player.id!==x.target)nextScores[player.id]=(nextScores[player.id]??0)+points(x.guesses[player.id]||[],answer,x.format);});
    else players.forEach(player=>nextScores[player.id]=(nextScores[player.id]??0)+points(x.sub[player.id]||[],answer,x.format));
    return {...base,rounds,scores:nextScores,stage:"result"};
  }
  async function submit(){
    if(!r||!actor||!room.snapshot||!isMyTurn)return;
    const currentPrivate=room.snapshot.private_state;
    const answers={...((currentPrivate.answers as Record<string,Record<string,unknown>>|undefined)??{})};
    const roundAnswers={...(answers[String(g.index)]??{})};
    const rounds=[...g.rounds],x={...r,submitted:[...(r.submitted??[])]};
    let next:Save;
    if(r.mode==="guess"&&g.stage==="rank"){
      roundAnswers.truth=[...list];answers[String(g.index)]=roundAnswers;
      const firstGuesser=players.find(player=>player.id!==r.target);
      if(!firstGuesser)return;
      x.submitted=[r.target];rounds[g.index]=x;next={...g,rounds,stage:"guess",actor:firstGuesser.id};
    }else if(r.mode==="guess"){
      roundAnswers.guess=[...list];answers[String(g.index)]=roundAnswers;
      x.submitted=[...(r.submitted??[]),g.actor];rounds[g.index]=x;
      const nextPlayer=players.find(player=>player.id!==r.target&&!x.submitted?.includes(player.id));
      next=nextPlayer?{...g,rounds,stage:"guess",actor:nextPlayer.id}:{...g,rounds,stage:"result"};
    }else{
      roundAnswers.rank=[...list];answers[String(g.index)]=roundAnswers;
      x.submitted=[...(r.submitted??[]),g.actor];rounds[g.index]=x;
      const nextPlayer=players.find(player=>!x.submitted?.includes(player.id));
      next=nextPlayer?{...g,rounds,stage:"rank",actor:nextPlayer.id}:{...g,rounds,stage:"result"};
    }
    try{
      const snap=await room.saveSession({phase:next.stage,state:publicState(next),privateState:{...currentPrivate,answers}});
      if(next.stage==="result"){
        const completed=calculateResult(next,snap.private_states??{});
        await room.saveSession({phase:"result",expectedRevision:snap.session.revision,state:publicState(completed),privateState:snap.private_state});
        setG(completed);setDraft([]);
      }else{setG(next);setDraft([...items]);}
      setNotice("");
    }catch(error){setNotice(error instanceof Error?error.message:"排名同步失敗，請重新整理後再試。");}
  }
  async function next(){
    if(!room.isHost||!room.snapshot)return;
    if(g.index+1>=g.total){const next={...g,stage:"finish"};try{await room.saveSession({phase:"finish",state:publicState(next)});setG(next);}catch(error){setNotice(error instanceof Error?error.message:"無法結束本場。");}return;}
    const next=buildRound(g,g.index+1);
    const privateState={...room.snapshot.private_state};
    const answerKeys={...((privateState.answerKeys as Record<string,string[]>|undefined)??{})};
    const nextAnswer=next.rounds[next.index]?.q.answer;
    if(nextAnswer)answerKeys[String(next.index)]=nextAnswer;
    privateState.answerKeys=answerKeys;
    try{await room.saveSession({phase:next.stage,state:publicState(next),privateState});setG(next);setNotice("");}
    catch(error){setNotice(error instanceof Error?error.message:"無法開始下一回合。");}
  }
  async function reset(){
    if(!room.isHost||!room.snapshot)return;
    try{await room.initializePrivateStates(Object.fromEntries(room.snapshot.players.map(player=>[player.id,{answers:{}}])));await room.saveSession({phase:"setup",state:{},privateState:{answers:{},answerKeys:{}}});setG(blank());setDraft([]);setNotice("");}
    catch(error){setNotice(error instanceof Error?error.message:"重設失敗。");}
  }
  function toggleMode(m:Mode){update("modes",g.modes.includes(m)?g.modes.filter(x=>x!==m):[...g.modes,m]);}
  function toggleCat(c:Category){update("cats",g.cats.includes(c)?g.cats.filter(x=>x!==c):[...g.cats,c]);}
  const result=r?(r.mode==="guess"?r.truth:r.mode==="competitive"&&r.q.answer?r.q.answer:consensus(r,players.length)):[];
return <main className="game-page ranking-page"><header className="game-nav"><a href="/">← PARTY GAME CLUB</a><span>GAME 08 / RANKING CHAOS</span></header><section className="game-wrap ranking-wrap">
 <p className="game-eyebrow">RANK YOUR WORLD</p><h1>排名大亂鬥</h1><p className="game-intro">排出你的名次，猜透朋友的想法，讓每個排名都成為話題。</p>
 <section className="how-to-panel ranking-guide"><h2>三種玩法，想玩哪種都可以</h2><div className="ranking-guide-grid">{(Object.keys(modes) as Mode[]).map(m=><div key={m}><strong>{modes[m].title}</strong><span>{modes[m].detail}</span></div>)}</div><p className="ranking-note">固定選項與玩家排名都會出現在題庫中；每題的排名形式由系統決定。</p></section>
 {g.stage==="setup"&&<section className="game-panel ranking-panel"><div className="step-label">01 — SET UP YOUR BATTLE</div><h2>今晚有哪些玩家？</h2><p>先讓 3～12 位玩家使用自己的裝置加入上方房間，再由房主設定玩法。</p>
 <div className="ranking-names">{(room.snapshot?.players??[]).map((player,i)=><label key={player.id}><span>PLAYER {String(i+1).padStart(2,"0")}</span><strong>{player.name}{player.is_host?" · 房主":""}</strong></label>)}</div><div className="ranking-actions"><span>{room.snapshot?.players.length??0} 位玩家</span></div>
  <h3>選擇玩法</h3><p className="ranking-hint">可同時勾選多種玩法；混合模式會在每回合隨機抽選。</p><div className="ranking-mode-grid">{(Object.keys(modes) as Mode[]).map(m=><button key={m} className={g.modes.includes(m)?"selected":""} disabled={!room.isHost} onClick={()=>toggleMode(m)}><small>{modes[m].en}</small><strong>{modes[m].title}</strong><span>{modes[m].detail}</span></button>)}</div>
 <h3>選擇題庫主題</h3><div className="ranking-category-grid">{cats.map(c=><button key={c.id} className={g.cats.includes(c.id)?"selected":""} disabled={!room.isHost} onClick={()=>toggleCat(c.id)}><small>{c.en}</small><strong>{c.title}</strong></button>)}</div>
 <label className="ranking-round-label">遊戲回合數<select disabled={!room.isHost} value={g.total} onChange={e=>update("total",Number(e.target.value))}><option value={3}>3 回合</option><option value={5}>5 回合</option><option value={8}>8 回合</option><option value={10}>10 回合</option></select></label><button className="game-secondary" disabled={!room.isHost} onClick={()=>void syncSetup()}>同步本局設定</button><button className="game-primary" disabled={!room.isHost||(room.snapshot?.players.length??0)<3} onClick={()=>void start()}>開始排名大亂鬥 <span>↗</span></button>{notice&&<p className="ranking-notice">{notice}</p>}</section>}
 {r&&(g.stage==="handoff"||g.stage==="rank"||g.stage==="guess")&&<section className="game-panel ranking-panel"><div className="step-label">ROUND {String(g.index+1).padStart(2,"0")} / {g.total} · {modes[r.mode].en}</div>{!isMyTurn&&<div className="ranking-handoff"><h2>等待 {actor?.name??"玩家"} 完成排名</h2><p>其他玩家的個人排序會在本回合結束後一起揭曉。</p></div>}
 {g.stage==="handoff"&&isMyTurn&&<div className="ranking-handoff"><small>YOUR PRIVATE TURN</small><h2>請交給指定玩家</h2><strong>{target?.name}</strong><p>只有目前輪到的玩家可以看到並提交自己的排名。</p><button className="game-primary" onClick={()=>void beginRank()}>我是 {target?.name}，開始排名 <span>↗</span></button></div>}
 {g.stage==="rank"&&isMyTurn&&<><div className="ranking-turn"><small>{r.mode==="guess"?"TARGET PLAYER":"YOUR TURN"}</small><strong>{actor?.name}</strong><span>{r.mode==="guess"?"請依照自己真正的喜好排序，其他人稍後要猜你的答案。":"請獨立完成排名，完成後交給下一位玩家。"}</span></div><h2 className="ranking-question">{r.q.prompt}</h2><p className="ranking-format">{formats[r.format].title} · {formats[r.format].hint}</p><div className="ranking-sort-list">{list.map((item,i)=><article key={item}><span className="ranking-position">第 {i+1} 名</span><strong>{item}</strong><div><button disabled={i===0} onClick={()=>move(i,-1)}>↑</button><button disabled={i===list.length-1} onClick={()=>move(i,1)}>↓</button></div></article>)}</div><button className="game-primary" onClick={submit}>{r.mode==="guess"?"確認我的真實排名":"確認排名，交給下一位"} <span>↗</span></button></>}
 {g.stage==="guess"&&isMyTurn&&<><div className="ranking-turn"><small>GUESS THE RANKING</small><strong>{actor?.name}</strong><span>猜猜 {target?.name} 心中的順序。每個位置都可能得分。</span></div><h2 className="ranking-question">{r.q.prompt}</h2><p className="ranking-format">{formats[r.format].title} · {formats[r.format].hint}</p><div className="ranking-sort-list">{list.map((item,i)=><article key={item}><span className="ranking-position">第 {i+1} 名</span><strong>{item}</strong><div><button disabled={i===0} onClick={()=>move(i,-1)}>↑</button><button disabled={i===list.length-1} onClick={()=>move(i,1)}>↓</button></div></article>)}</div><button className="game-primary" onClick={submit}>送出我的猜測 <span>↗</span></button></>}
 </section>}
 {r&&g.stage==="result"&&<section className="game-panel ranking-panel"><div className="step-label">ROUND {String(g.index+1).padStart(2,"0")} · RESULTS</div><h2>排名揭曉！</h2><p className="ranking-question">{r.q.prompt}</p><div className="ranking-result-list">{result.map((item,i)=><article key={item}><span>#{i+1}</span><strong>{item}</strong></article>)}</div>
 {r.mode==="guess"&&<div className="ranking-answer-box"><strong>{target?.name} 的真實排名</strong><p>其他玩家的猜測已揭曉，分數依照位置接近程度計算。</p>{players.filter(p=>p.id!==r.target).map(p=><div key={p.id}><span>{p.name}</span><b>+{points(r.guesses[p.id]||[],r.truth,r.format)} 分</b></div>)}</div>}
 {r.mode==="competitive"&&<p className="ranking-note">{r.q.answer?"本題採用知識標準答案計分。":"本題依照全場平均排名計算共識分數。"}</p>}
 <div className="ranking-scoreboard"><h3>目前積分</h3>{scores.map((p,i)=><article key={p.id}><span>#{i+1}</span><strong>{p.name}</strong><b>{p.score} 分</b></article>)}</div><button className="game-primary" disabled={!room.isHost} onClick={()=>void next()}>{g.index+1>=g.total?"查看最終排行榜":"下一回合"} <span>↗</span></button></section>}
 {g.stage==="finish"&&<section className="game-panel ranking-panel"><div className="step-label">FINAL RESULTS</div><h2>本場排名大亂鬥冠軍</h2><div className="ranking-champion"><small>CHAMPION</small><strong>{scores[0]?.name}</strong><span>{scores[0]?.score||0} POINTS</span></div><div className="ranking-scoreboard">{scores.map((p,i)=><article key={p.id}><span>#{i+1}</span><strong>{p.name}</strong><b>{p.score} 分</b></article>)}</div><button className="game-primary" disabled={!room.isHost} onClick={()=>void reset()}>再玩一場 <span>↗</span></button><a className="ranking-back" href="/">返回遊戲選單 ↗</a></section>}
 <p className="ranking-footer">RANK YOUR WORLD · READ YOUR FRIENDS · MAKE IT A BATTLE</p>
 </section></main>;
}


export default function RankingChaosGame(){
  return <PartyGameRoomProvider gameSlug="ranking-chaos" maxPlayers={12}><RankingChaosContent /></PartyGameRoomProvider>;
}
