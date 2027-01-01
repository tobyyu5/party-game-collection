"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PartyGameRoomProvider, usePartyGameRoom } from "@/components/party-game-room";

type Role = "killer" | "detective" | "witness" | "suspect";
type Stage = "setup" | "reveal" | "briefing" | "clues" | "witness" | "question" | "discussion" | "vote" | "runoff" | "result";
type Profile = { job: string; relation: string; alibi: string; secret: string };
type CaseData = { title: string; place: string; intro: string; victim: string; truth: string; motive: string; timeline: string; clues: string[]; witness: string; hint: string; profiles: Profile[] };

const CASES: CaseData[] = [
 {title:"飯店的最後一筆紀錄",place:"海景飯店・行政樓層",intro:"年度募款晚宴結束後，董事長被發現倒在私人辦公室。警方確認，當晚仍留在行政樓層的人都可能接觸到辦公室。每個人都說自己只是短暫經過。",victim:"林董事長",truth:"兇手趁晚宴散場後進入辦公室，取走一份帳目資料，並試圖製造自己早已離開飯店的紀錄。",motive:"死者準備公開一筆遭挪用的活動款項，兇手擔心自己的責任曝光。",timeline:"21:10 晚宴結束；21:18 走廊感應燈亮起；21:26 辦公室門禁留下紀錄；21:40 清潔人員發現異常。",clues:["辦公室門禁紀錄顯示，最後一次開門發生在 21:26。","行政樓層電梯在 21:20 至 21:32 間曾停靠，卻沒有對應的訪客登記。","一份尚未簽核的帳目影本留在抽屜，頁角有新鮮折痕。"],witness:"你在 21:24 看見有人從行政樓層走廊快步離開，手上拿著深色文件夾；你沒有看清楚對方的臉。",hint:"比對每個人的行蹤說法與 21:20 至 21:32 間的樓層活動紀錄。",profiles:[
 {job:"財務主管",relation:"負責晚宴帳務，曾與董事長討論預算。",alibi:"你說自己 21:15 後一直在宴會廳整理收據。",secret:"你發現活動款項有一筆對不上的支出，而且其中一筆正是由你簽核。董事長已經準備追查。"},
 {job:"活動企劃",relation:"負責整場募款晚宴的執行。",alibi:"你說自己 21:20 到一樓確認接駁車。",secret:"你曾把一份與活動款項有關的文件交給財務主管。"},
 {job:"私人助理",relation:"管理董事長行程及辦公室出入。",alibi:"你說自己 21:10 後在接待區回覆訊息。",secret:"你知道董事長當晚原本要與某人單獨談話。"},
 {job:"飯店經理",relation:"熟悉行政樓層門禁及飯店動線。",alibi:"你說自己在大廳處理客訴。",secret:"當晚有一張臨時門卡沒有依程序歸還。"},
 {job:"董事會顧問",relation:"長期協助董事長處理公司決策。",alibi:"你說自己 21:18 已搭電梯離開。",secret:"董事長曾暗示要重新檢視你經手的合約。"},
 {job:"公關代表",relation:"負責媒體與貴賓聯繫。",alibi:"你說自己在宴會廳門口送客。",secret:"你曾收到一則要求延後公布晚宴成果的訊息。"},
 {job:"贊助商代表",relation:"本次募款活動的重要贊助方。",alibi:"你說自己 21:25 在一樓等車。",secret:"你與董事長對一筆贊助款用途有不同認知。"},
 {job:"攝影師",relation:"負責拍攝晚宴紀錄。",alibi:"你說自己 21:30 前都在整理器材。",secret:"你的相機裡有一張拍到行政走廊的照片，但畫面不完整。"},
 {job:"清潔主管",relation:"負責宴會後的樓層清潔安排。",alibi:"你說自己在員工休息區等待交班。",secret:"你曾看見有人請同事代刷一次門禁。"},
 {job:"司機",relation:"負責董事長及貴賓接送。",alibi:"你說自己 21:20 已把車開到飯店側門。",secret:"有人臨時取消原定接送，卻沒有告訴你原因。"}
 ]},
 {title:"閉館前的畫廊",place:"白石當代藝廊",intro:"私人預展閉館後，藝廊負責人被發現倒在倉儲區。當晚有數名工作人員與收藏家留到最後，展品清冊也少了一頁。",victim:"藝廊負責人",truth:"兇手利用閉館交接的空檔進入倉儲區，取走能證明展品來源有問題的文件。",motive:"死者準備公開一件展品的來源爭議，將使兇手承受重大財務與名譽損失。",timeline:"19:40 預展結束；19:52 展廳警報切換；20:05 倉儲區刷卡；20:20 保全巡查發現異常。",clues:["倉儲區刷卡紀錄顯示 20:05 有人使用有效門卡進入。","展品清冊缺少一頁，但裝訂孔沒有撕裂痕跡。","閉館時監視畫面有七分鐘沒有影像，維修紀錄卻沒有相應工單。"],witness:"你在 20:08 聽見倉儲區附近有人說：「那份文件不能留下來。」但你無法確認說話者。",hint:"確認誰有權限接觸倉儲區，以及監視畫面中斷是否為例行操作。",profiles:[
 {job:"策展人",relation:"負責本次展覽內容與展品說明。",alibi:"你說自己在展廳檢查作品標籤。",secret:"你曾批准一件來源資料不完整的作品入庫，死者準備公開這項疏失。"},
 {job:"典藏管理員",relation:"負責展品清冊與倉儲管理。",alibi:"你說自己在辦公室整理文件。",secret:"你發現清冊有一筆資料被修改過。"},
 {job:"保全人員",relation:"負責閉館巡查及門禁。",alibi:"你說自己在入口執行閉館程序。",secret:"當晚有一張臨時通行證被延長使用時間。"},
 {job:"藝術家",relation:"本次展覽的參展藝術家之一。",alibi:"你說自己在休息室等車。",secret:"你與負責人曾因作品署名問題發生爭執。"},
 {job:"收藏家",relation:"曾購買藝廊多件作品。",alibi:"你說自己 20:00 前已經離開。",secret:"你收到過一封提醒你重新確認作品來源的郵件。"},
 {job:"行政專員",relation:"負責藝廊行政與文件流轉。",alibi:"你說自己在前台整理簽到表。",secret:"你知道當天有一份文件被要求不要歸檔。"},
 {job:"燈光技術",relation:"負責展場設備與閉館燈光。",alibi:"你說自己在控制室關閉設備。",secret:"監視畫面中斷時，你確實接觸過控制系統。"},
 {job:"媒體編輯",relation:"受邀採訪本次預展。",alibi:"你說自己在大門外等車。",secret:"你手上有一段尚未發布的訪談錄音。"},
 {job:"運輸承包商",relation:"負責作品運送與包裝。",alibi:"你說自己在貨梯旁清點箱件。",secret:"有一個作品箱的封條編號與清單不同。"},
 {job:"實習生",relation:"協助展覽現場與接待。",alibi:"你說自己在員工休息區。",secret:"你曾看見有人把一份紙張放進外套口袋。"}
 ]},
 {title:"消失的病歷檔案",place:"安禾私人診所",intro:"診所打烊後，行政主管在檔案室被發現昏迷，存放重要資料的抽屜也被打開。警方研判，事件與一份即將交付的內部稽核資料有關。",victim:"診所行政主管",truth:"兇手趁交班時進入檔案室，取走稽核資料並試圖掩蓋先前未經授權的資料調閱。",motive:"死者發現有人違反資料管理流程，準備提出正式報告。",timeline:"18:00 停止掛號；18:12 員工交班；18:19 檔案室門禁啟動；18:35 清潔人員發現異常。",clues:["檔案室門禁在 18:19 被有效員工卡開啟。","抽屜沒有破壞痕跡，顯示開啟者知道鎖具方式。","稽核清單上有一筆資料調閱紀錄被手寫註記。"],witness:"你在 18:22 看見有人從檔案室方向走向員工休息區，對方把識別證反面朝外。",hint:"比對員工卡權限、交班時間，以及誰知道稽核資料的存在。",profiles:[
 {job:"護理師",relation:"負責診間協助與病患照護。",alibi:"你說自己在整理診間耗材。",secret:"你曾未經授權調閱一筆資料，死者發現後準備提出正式報告。"},
 {job:"櫃檯主管",relation:"管理掛號櫃檯與每日結帳。",alibi:"你說自己在櫃檯核對收據。",secret:"你知道行政主管當天準備提交一份稽核報告。"},
 {job:"醫師",relation:"診所主要醫療人員。",alibi:"你說自己在診間補寫紀錄。",secret:"你曾要求行政主管延後一項內部流程檢查。"},
 {job:"資訊管理員",relation:"負責診所系統與帳號權限。",alibi:"你說自己在機房檢查備份。",secret:"你知道某個帳號曾在非值班時間登入。"},
 {job:"清潔人員",relation:"負責診所公共區域清潔。",alibi:"你說自己在走廊整理清潔車。",secret:"你看見有人在交班後返回行政區。"},
 {job:"藥師",relation:"負責藥品管理與庫存。",alibi:"你說自己在藥品室盤點。",secret:"你曾與主管爭論過一筆庫存紀錄。"},
 {job:"會計",relation:"負責診所費用與帳務。",alibi:"你說自己在辦公室對帳。",secret:"你收到一封要求暫緩付款的內部郵件。"},
 {job:"診所合夥人",relation:"參與診所營運管理。",alibi:"你說自己已經離開診所。",secret:"你知道稽核報告可能影響合夥人的權責。"},
 {job:"實習助理",relation:"協助行政與病患引導。",alibi:"你說自己在員工休息區。",secret:"有人請你代拿過一份未封口的文件。"},
 {job:"設備廠商",relation:"當天到場檢查診所設備。",alibi:"你說自己在等簽收單。",secret:"你的臨時訪客證比預定時間晚歸還。"}
 ]}
];

const roleLabel:Record<Role,string>={killer:"兇手",detective:"偵探",witness:"目擊者",suspect:"嫌疑人"};
const questionBank=["請完整說明你卡片上的行蹤說法。","請說明你與案件人物之間的關係。","你是否曾接觸案件中的關鍵地點？請根據你掌握的資訊回答。","你是否知道死者當晚正在處理的重要文件？","請說明你目前願意公開的一項案件相關資訊。","你是否曾在關鍵時間前後看見其他人？請描述你確定的部分。"];
const shuffle=<T,>(a:T[])=>{const result=[...a];for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result;};

function WhodunitContent(){
 const room = usePartyGameRoom();
 const appliedRevision = useRef(-1);
 const privateStates = room.snapshot?.private_states ?? {};
 const players = useMemo(() => (room.snapshot?.players ?? []).map((player, id) => {
  const secret = (privateStates[player.id] ?? (player.id === room.playerId ? room.snapshot?.private_state : {})) as Record<string, unknown>;
  return { id, name: player.name, role: (secret.role as Role) ?? "suspect", profile: (secret.profile as Profile) ?? { job: "玩家", relation: "", alibi: "", secret: "" } };
 }), [room.snapshot, room.playerId]);
 const [stage,setStage]=useState<Stage>("setup"),[caseData,setCaseData]=useState<CaseData|null>(null);
 const [reveal,setReveal]=useState(0),[showSecret,setShowSecret]=useState(false),[questionTarget,setQuestionTarget]=useState(""),[question,setQuestion]=useState("");
 const [votes,setVotes]=useState<number[]>([]),[voteIndex,setVoteIndex]=useState(0),[runoffCandidates,setRunoffCandidates]=useState<number[]>([]),[runoffVotes,setRunoffVotes]=useState<number[]>([]),[runoffIndex,setRunoffIndex]=useState(0),[notice,setNotice]=useState("");
 const [witnessStatement,setWitnessStatement]=useState("");
 useEffect(()=>{
  const snapshot=room.snapshot;
  if(!snapshot||snapshot.session.revision===appliedRevision.current)return;
  appliedRevision.current=snapshot.session.revision;
  const state=snapshot.session.state as Record<string,unknown>;
  setStage((snapshot.session.phase as Stage)??"setup");
  if(state.caseData)setCaseData(state.caseData as CaseData);
  setReveal(Number(state.reveal??0));setQuestionTarget(String(state.questionTarget??""));setQuestion(String(state.question??""));
  setVoteIndex(Number(state.voteIndex??0));setRunoffCandidates(Array.isArray(state.runoffCandidates)?state.runoffCandidates as number[]:[]);
  setRunoffIndex(Number(state.runoffIndex??0));setWitnessStatement(String(state.witnessStatement??""));
  if(snapshot.session.phase==="runoff"||snapshot.session.phase==="result"){
   setVotes(snapshot.players.map(player=>Number(snapshot.private_states?.[player.id]?.vote??-1)));
   setRunoffVotes(snapshot.players.map(player=>Number(snapshot.private_states?.[player.id]?.runoffVote??-1)));
   const killerSecret=Object.values(snapshot.private_states??{}).find(value=>value.role==="killer") as Record<string,unknown>|undefined;
   const witnessSecret=Object.values(snapshot.private_states??{}).find(value=>value.role==="witness") as Record<string,unknown>|undefined;
   const detectiveSecret=Object.values(snapshot.private_states??{}).find(value=>value.role==="detective") as Record<string,unknown>|undefined;
   const pub=(state.caseData as CaseData|undefined);
   if(pub&&killerSecret)setCaseData({...pub,truth:String(killerSecret.truth??""),motive:String(killerSecret.motive??""),witness:String(witnessSecret?.witness??""),hint:String(detectiveSecret?.hint??""),profiles:[]});
  }
  setNotice("");
 },[room.snapshot?.session.revision]);

 const killer=players.find(p=>p.role==="killer"),tieCounts=players.map(p=>votes.filter(v=>v===p.id).length),top=Math.max(0,...tieCounts),tied=players.filter(p=>tieCounts[p.id]===top&&top>0).map(p=>p.id);
 const runoffCounts=players.map(p=>runoffVotes.filter(v=>v===p.id).length),runoffTop=Math.max(0,...runoffCounts),runoffTied=players.filter(p=>runoffCounts[p.id]===runoffTop&&runoffTop>0).map(p=>p.id);
 const accused=runoffCandidates.length?(runoffTied.length===1?runoffTied[0]:-1):(tied.length===1?tied[0]:-1);
 async function start(){
  if(!room.isHost||!room.snapshot||!room.confirmStart())return;
  if(players.length<4||players.length>10){setNotice("請加入 4～10 位玩家。");return;}
  const c=CASES[Math.floor(Math.random()*CASES.length)];
  const roles=shuffle<Role>(["killer","detective","witness",...Array.from({length:players.length-3},()=>"suspect" as Role)]);
  const remaining=shuffle(c.profiles.slice(3));let suspectIndex=0;
  const privateMap:Record<string,Record<string,unknown>>={};
  players.forEach((player,id)=>{
   const role=roles[id];
   const profile=role==="killer"?c.profiles[0]:role==="detective"?c.profiles[1]:role==="witness"?c.profiles[2]:remaining[suspectIndex++];
   privateMap[room.snapshot!.players[id].id]={role,profile,...(role==="killer"?{truth:c.truth,motive:c.motive}:{}),...(role==="detective"?{hint:c.hint}:{}),...(role==="witness"?{witness:c.witness}:{})};
  });
  const publicCase={title:c.title,place:c.place,intro:c.intro,victim:c.victim,timeline:c.timeline,clues:c.clues,truth:"",motive:"",witness:"",hint:"",profiles:[]};
  try{
   await room.initializePrivateStates(privateMap);
   await room.saveSession({phase:"reveal",roundNumber:1,state:{caseData:publicCase,reveal:0,questionTarget:"",question:"",voteIndex:0,runoffCandidates:[],runoffIndex:0,witnessStatement:""},privateState:privateMap[room.playerId]??{}});
   setCaseData(publicCase);setReveal(0);setShowSecret(false);setVotes([]);setVoteIndex(0);setRunoffCandidates([]);setRunoffVotes([]);setRunoffIndex(0);setQuestion("");setQuestionTarget("");setWitnessStatement("");setStage("reveal");setNotice("");
  }catch(error){setNotice(error instanceof Error?error.message:"無法建立案件。");}
 }
 async function finishReveal(){
  if(!room.isHost||!room.snapshot)return;setShowSecret(false);
  const nextReveal=reveal+1;const nextStage:Stage=nextReveal>=players.length?"briefing":"reveal";
  try{await room.saveSession({phase:nextStage,state:{...(room.snapshot?.session.state??{}),reveal:nextReveal}});setReveal(nextReveal);setStage(nextStage);}
  catch(error){setNotice(error instanceof Error?error.message:"同步失敗。");}
 }
 async function advance(next:Stage){if(!room.isHost)return;try{await room.saveSession({phase:next,state:{...(room.snapshot?.session.state??{}),voteIndex:next==="vote"?0:voteIndex,runoffIndex:0}});setStage(next);if(next==="vote"){setVotes([]);setVoteIndex(0);}}catch(error){setNotice(error instanceof Error?error.message:"同步失敗。");}}
 async function drawQuestion(){
  if(room.snapshot?.private_state.role!=="detective"){setNotice("只有偵探可以抽出問題。");return;}
  if(!questionTarget){setNotice("請先選擇提問對象。");return;}
  const nextQuestion=questionBank[Math.floor(Math.random()*questionBank.length)];
  try{await room.saveSession({phase:"question",state:{...(room.snapshot?.session.state??{}),questionTarget,question:nextQuestion}});setQuestion(nextQuestion);setNotice("");}
  catch(error){setNotice(error instanceof Error?error.message:"同步失敗。");}
 }
 async function publishWitness(){
  const statement=String(room.snapshot?.private_state.witness??"");
  if(room.snapshot?.private_state.role!=="witness"||!statement){setNotice("只有目擊者可以公開這項線索。");return;}
  try{await room.saveSession({phase:"witness",state:{...(room.snapshot?.session.state??{}),witnessStatement:statement},privateState:room.snapshot.private_state});setWitnessStatement(statement);}
  catch(error){setNotice(error instanceof Error?error.message:"同步失敗。");}
 }
 async function cast(target:number){
  if(!isMyTurn||!room.snapshot)return;
  const nextIndex=voteIndex+1;const nextPhase=nextIndex>=players.length?"runoff":"vote";
  try{
   const snap=await room.saveSession({phase:nextPhase,state:{...(room.snapshot.session.state??{}),voteIndex:nextIndex},privateState:{...room.snapshot.private_state,vote:target}});
   setVoteIndex(nextIndex);setStage(nextPhase);
   if(nextPhase==="runoff"){
    const ballot=players.map(p=>Number(snap.private_states?.[snap.players[p.id]?.id]?.vote??-1));
    const counts=players.map(p=>ballot.filter(v=>v===p.id).length),high=Math.max(0,...counts),candidates=players.filter(p=>counts[p.id]===high&&high>0).map(p=>p.id);
    if(candidates.length>1&&candidates.length<players.length){
     await room.saveSession({phase:"runoff",expectedRevision:snap.session.revision,state:{...(snap.session.state??{}),runoffCandidates:candidates,runoffIndex:0},privateState:snap.private_state});
     setRunoffCandidates(candidates);setRunoffIndex(0);
    }else{
     await room.saveSession({phase:"result",expectedRevision:snap.session.revision,state:{...(snap.session.state??{}),runoffCandidates:[],runoffIndex:0},privateState:snap.private_state});
     setStage("result");setRunoffCandidates([]);
    }
   }
  }catch(error){setNotice(error instanceof Error?error.message:"投票同步失敗。");}
 }
 async function castRunoff(target:number){
  if(!isMyTurn||!room.snapshot)return;
  const eligible=players.filter(p=>!runoffCandidates.includes(p.id));
  const nextIndex=runoffIndex+1;const nextPhase=nextIndex>=eligible.length?"result":"runoff";
  try{await room.saveSession({phase:nextPhase,state:{...(room.snapshot.session.state??{}),runoffIndex:nextIndex},privateState:{...room.snapshot.private_state,runoffVote:target}});setRunoffIndex(nextIndex);setStage(nextPhase);}
  catch(error){setNotice(error instanceof Error?error.message:"決選投票同步失敗。");}
 }
 async function reset(){
  if(!room.isHost||!room.snapshot)return;
  try{await room.initializePrivateStates(Object.fromEntries(room.snapshot.players.map(p=>[p.id,{}])));await room.saveSession({phase:"setup",state:{},privateState:{}});setCaseData(null);setStage("setup");setVotes([]);setRunoffVotes([]);setQuestion("");setNotice("");}
  catch(error){setNotice(error instanceof Error?error.message:"重設失敗。");}
 }
 const current=players[reveal],voter=players[voteIndex],eligibleRunoff=players.filter(p=>!runoffCandidates.includes(p.id)),runoffVoter=eligibleRunoff[runoffIndex];
 const isMyTurn=Boolean(room.snapshot&&((stage==="reveal"&&room.snapshot.players[reveal]?.id===room.playerId)||(stage==="vote"&&room.snapshot.players[voteIndex]?.id===room.playerId)||(stage==="runoff"&&room.snapshot.players[runoffVoter?.id??-1]?.id===room.playerId)||(stage==="question"&&room.snapshot.private_state.role==="detective")));
 const caught=accused===killer?.id;
 return <main className="game-page whodunit-page"><header className="game-nav"><a href="/">← PARTY GAME CLUB</a><span>GAME 07 / WHODUNIT</span></header><section className="game-wrap whodunit-wrap"><p className="game-eyebrow">WHO IS THE KILLER?</p><h1>誰是兇手？</h1><p className="game-intro">每個人都有秘密。找出藏在人群中的兇手。</p>
 <section className="how-to-panel whodunit-guide"><h2>遊戲規則</h2><div className="whodunit-guide-grid"><div><strong>4–10 人</strong><span>每位玩家使用自己的裝置加入房間</span></div><div><strong>一名兇手</strong><span>可以說謊、隱瞞及誤導</span></div><div><strong>秘密資訊</strong><span>其他玩家須如實回答已知事實</span></div><div><strong>全員投票</strong><span>正確指認兇手即可獲勝</span></div></div><p className="whodunit-note">案件與人物均為虛構。玩家可以隱瞞自己的秘密，但只有兇手可以說謊。</p></section>
 <section className="game-panel whodunit-panel"><div className="step-label">GAME 07 · {stage.toUpperCase()}</div>
 {stage==="setup"&&<><h2>今晚有哪些玩家？</h2><p>請讓 4～10 位玩家先加入上方房間，系統會隨機抽選案件及角色。</p><div className="whodunit-name-grid">{players.map((player,i)=><label key={room.snapshot?.players[i]?.id??i}><span>PLAYER {String(i+1).padStart(2,"0")}</span><strong>{player.name}{room.snapshot?.players[i]?.is_host?" · 房主":""}</strong></label>)}</div><div className="whodunit-setup-actions"><span>{players.length} / 10 人</span></div><button className="game-primary" disabled={!room.isHost||players.length<4} onClick={()=>void start()}>隨機生成案件 ↗</button>{notice&&<p className="whodunit-notice">{notice}</p>}</>}
 {stage==="reveal"&&current&&caseData&&isMyTurn&&<><h2>輪到 {current.name}</h2><p>只有這位玩家可以查看自己的角色與秘密資訊；其他玩家的角色內容會保持隱藏。</p><div className="whodunit-handoff"><span>現在查看身分</span><strong>{current.name}</strong><button className="game-primary" onClick={()=>setShowSecret(x=>!x)}>{showSecret?"隱藏資訊":"查看我的秘密資訊"}</button></div>{showSecret&&<div className="whodunit-secret"><span className={`whodunit-role role-${current.role}`}>{roleLabel[current.role]}</span><h3>{current.profile.job}</h3><p>{current.profile.relation}</p><article><small>你的行蹤說法</small><p>{current.profile.alibi}</p></article><article><small>你的秘密資訊</small><p>{current.profile.secret}</p></article>{current.role==="killer"&&<article className="whodunit-killer-truth"><small>只有兇手知道的真相</small><p>{String(room.snapshot?.private_state.truth??"")}</p><p><b>犯案動機：</b>{String(room.snapshot?.private_state.motive??"")}</p></article>}{current.role==="detective"&&<article><small>偵探專屬調查方向</small><p>{String(room.snapshot?.private_state.hint??"")}</p></article>}{current.role==="witness"&&<article><small>你的目擊線索（稍後公開）</small><p>{String(room.snapshot?.private_state.witness??"")}</p></article>}</div>}<button className="game-primary" disabled={!room.isHost||!showSecret} onClick={()=>void finishReveal()}>{room.isHost?(reveal+1===players.length?"所有人已查看，開始調查":"我已記住，交給下一位"):"請告訴房主你已看完"} ↗</button></>}
 {stage==="reveal"&&!isMyTurn&&room.isHost&&<div className="whodunit-handoff"><h2>角色查看進行中</h2><p>目前輪到 {current?.name??"下一位玩家"} 查看自己的角色。等對方看完後，你可以切換下一位。</p><button className="game-primary" onClick={()=>void finishReveal()}>下一位玩家 ↗</button></div>}
 {stage!=="setup"&&stage!=="result"&&!isMyTurn&&!(stage==="reveal"&&room.isHost)&&<div className="whodunit-handoff"><h2>等待其他玩家</h2><p>目前階段：{stage==="reveal"?`等待 ${current?.name??"下一位玩家"} 查看角色`:stage==="vote"?`等待 ${voter?.name??"玩家"} 投票`:stage==="runoff"?`等待 ${runoffVoter?.name??"玩家"} 進行決選`:stage==="question"?"等待偵探提出問題":"等待房主推進案件"}</p></div>}
 {stage==="briefing"&&caseData&&<><h2>{caseData.title}</h2><p className="whodunit-location">{caseData.place}</p><div className="whodunit-story"><p>{caseData.intro}</p><small>案件對象：{caseData.victim}</small></div><h3>第一輪討論</h3><p>輪流說明自己的行蹤與案件關係。玩家可以隱瞞秘密，只有兇手可以說謊。</p><button className="game-primary" disabled={!room.isHost} onClick={()=>void advance("clues")}>公開第一批線索 ↗</button></>}
 {stage==="clues"&&caseData&&<><h2>案件線索</h2><p>請一起閱讀線索，討論哪些說法可能存在矛盾。</p><div className="whodunit-clues">{caseData.clues.slice(0,2).map((x,i)=><article key={x}><span>CLUE 0{i+1}</span><p>{x}</p></article>)}</div><button className="game-primary" disabled={!room.isHost} onClick={()=>void advance("witness")}>進入第二輪調查 ↗</button></>}
 {stage==="witness"&&caseData&&<><h2>目擊者，請公開線索</h2><p>系統提示：請持有目擊者身分的玩家公開自己的目擊資訊。</p><div className="whodunit-witness"><span>WITNESS STATEMENT</span><p>{witnessStatement || (room.snapshot?.private_state.role==="witness" ? String(room.snapshot.private_state.witness??"") : "目擊者尚未公開線索。")}</p></div><p>目擊者必須如實公開這項資訊，其他玩家可以提出問題。</p>{room.snapshot?.private_state.role==="witness"&&!witnessStatement&&<button className="game-primary" onClick={()=>void publishWitness()}>公開我的目擊資訊 ↗</button>}<div className="whodunit-clues"><article><span>CLUE 03</span><p>{caseData.clues[2]}</p></article></div><button className="game-primary" disabled={!room.isHost||!witnessStatement} onClick={()=>void advance("question")}>進入偵探提問 ↗</button></>}
 {stage==="question"&&<><h2>偵探特殊提問</h2><p>偵探每局可以指定一名玩家，抽出一題與案件有關的問題。</p>{!question&&<><label className="whodunit-select-label">選擇提問對象</label><select className="whodunit-select" value={questionTarget} onChange={e=>setQuestionTarget(e.target.value)}><option value="">請選擇玩家</option>{players.filter(p=>p.role!=="detective").map(p=><option key={p.id} value={String(p.id)}>{p.name}</option>)}</select><button className="game-primary" disabled={room.snapshot?.private_state.role!=="detective"} onClick={()=>void drawQuestion()}>抽出問題 ↗</button></>}{question&&<div className="whodunit-question"><span>DETECTIVE QUESTION</span><p>{question}</p><strong>回答者：{players[Number(questionTarget)]?.name}</strong><small>請當眾回答。兇手可以說謊，其他玩家必須如實回答自己的已知資訊。</small></div>}{notice&&<p className="whodunit-notice">{notice}</p>}<button className="game-primary" disabled={!room.isHost||!question} onClick={()=>void advance("discussion")}>完成提問，進入最後討論 ↗</button></>}
 {stage==="discussion"&&<><h2>最後陳述</h2><p>每個人可以提出最後推理、質疑或辯解。討論結束後，全員秘密投票。</p><div className="whodunit-reminder"><b>投票提醒</b><span>每人一票 · 不可投自己 · 投票完成前不公開票數</span></div><button className="game-primary" disabled={!room.isHost} onClick={()=>void advance("vote")}>開始秘密投票 ↗</button></>}
 {stage==="vote"&&voter&&isMyTurn&&<><h2>輪到 {voter.name}</h2><p>只有這位玩家可以選擇自己的懷疑對象。請不要讓其他人看到選擇。</p><div className="whodunit-progress">已完成 {voteIndex} / {players.length} 票</div><div className="whodunit-vote-list">{players.filter(p=>p.id!==voter.id).map(p=><button key={p.id} onClick={()=>cast(p.id)}>{p.name}<span>投給此人 ↗</span></button>)}</div></>}
 {stage==="runoff"&&runoffVoter&&isMyTurn&&<><h2>最高票平手，進入決選</h2><p>輪到 {runoffVoter.name}。原本平手的候選人不參與決選投票。</p><div className="whodunit-reminder"><b>決選候選人</b><span>{runoffCandidates.map(id=>players[id].name).join("、")}</span></div><div className="whodunit-vote-list">{runoffCandidates.map(id=><button key={id} onClick={()=>castRunoff(id)}>{players[id].name}<span>投給此人 ↗</span></button>)}</div><div className="whodunit-progress">已完成 {runoffVotes.filter((vote,index)=>!runoffCandidates.includes(index)&&vote>=0).length} / {players.length-runoffCandidates.length} 票</div></>}
 {stage==="result"&&caseData&&<><div className={`whodunit-result ${caught?"caught":"escaped"}`}><span>{caught?"CASE SOLVED":"CASE UNSOLVED"}</span><h2>{caught?"兇手落網！":"兇手成功逃脫！"}</h2><p>{caught?"調查陣營成功找出真正的兇手。":"調查陣營未能正確指認兇手，兇手獲勝。"}</p></div><div className="whodunit-truth"><small>真正的兇手</small><h3>{killer?.name}</h3><p>{caseData.truth}</p><p><b>犯案動機：</b>{caseData.motive}</p><p><b>關鍵時間：</b>{caseData.timeline}</p></div><h3>案件線索回顧</h3><div className="whodunit-clues">{caseData.clues.map((x,i)=><article key={x}><span>CLUE 0{i+1}</span><p>{x}</p></article>)}</div><h3>第一輪投票紀錄</h3><div className="whodunit-results">{players.map((p,i)=><div key={p.id}><span>{p.name}</span><b>{players[votes[i]]?.name??"—"}</b></div>)}</div>{runoffCandidates.length>0&&<><h3>決選投票紀錄</h3><div className="whodunit-results">{eligibleRunoff.map((p,i)=><div key={p.id}><span>{p.name}</span><b>{players[runoffVotes[p.id]]?.name??"—"}</b></div>)}</div></>}<h3>角色揭曉</h3><div className="whodunit-results">{players.map(p=><div key={p.id}><span>{p.name}</span><b>{roleLabel[p.role]}</b></div>)}</div><button className="game-primary" disabled={!room.isHost} onClick={()=>void reset()}>再玩一局 ↗</button></>}
 </section>{notice&&<p className="whodunit-notice">{notice}</p>}<p className="whodunit-footer">PARTY GAME CLUB · GATHER. PLAY. REPEAT.</p></section></main>;
}


export default function WhodunitGame(){
 return <PartyGameRoomProvider gameSlug="whodunit" maxPlayers={10}><WhodunitContent /></PartyGameRoomProvider>;
}
