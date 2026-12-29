"use client";

import { useMemo, useState } from "react";

type Player = { id: number; name: string };
const prompts = [
  "誰最有可能在旅行時迷路？",
  "誰最有可能突然辭職去環遊世界？",
  "誰最有可能笑到停不下來？",
  "誰最有可能半夜突然約大家出門？",
  "誰最有可能成為朋友圈裡最早結婚的人？",
  "誰最有可能把簡單的事情搞得很複雜？",
];

export default function MostLikelyGame() {
  const [stage, setStage] = useState<"setup" | "lobby" | "vote" | "result">("setup");
  const [host, setHost] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [players, setPlayers] = useState<Player[]>([]);
  const [newPlayer, setNewPlayer] = useState("");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [votes, setVotes] = useState<Record<number, number>>({});
  const [myVote, setMyVote] = useState<number | null>(null);
  const [notice, setNotice] = useState("目前是介面體驗版；多人連線功能完成後，朋友才能從不同裝置加入同一房間。");

  const counts = useMemo(() => players.map(p => ({ ...p, count: Object.values(votes).filter(v => v === p.id).length })), [players, votes]);
  const totalVotes = Object.keys(votes).length;
  const maxVotes = Math.max(0, ...counts.map(p => p.count));
  const winners = counts.filter(p => p.count === maxVotes && maxVotes > 0);

  function createRoom() {
    if (!host.trim()) return setNotice("請先輸入你的暱稱。");
    const code = Math.random().toString(36).slice(2, 6).toUpperCase();
    setRoomCode(code);
    setPlayers([{ id: 1, name: host.trim() }]);
    setStage("lobby");
    setNotice("房間已在此裝置建立。跨裝置同步尚未接通。");
  }

  function addPlayer() {
    const name = newPlayer.trim();
    if (!name) return;
    if (players.some(p => p.name.toLowerCase() === name.toLowerCase())) return setNotice("這個暱稱已經有人使用。");
    setPlayers([...players, { id: Math.max(0, ...players.map(p => p.id)) + 1, name }]);
    setNewPlayer("");
    setNotice("已加入示範玩家。");
  }

  function startVoting() {
    if (players.length < 2) return setNotice("至少需要 2 位玩家才能開始。");
    setVotes({});
    setMyVote(null);
    setStage("vote");
  }

  function castVote(id: number) {
    if (myVote !== null) return;
    setVotes({ [1]: id });
    setMyVote(id);
  }

  function nextQuestion() {
    setQuestionIndex((questionIndex + 1) % prompts.length);
    setVotes({});
    setMyVote(null);
    setStage("vote");
  }

  return (
    <main className="game-page">
      <header className="game-nav"><a href="/">← 一起玩</a><span>GAME 01 / PARTY VOTE</span></header>
      <section className="game-wrap">
        <p className="game-eyebrow">WHO IS MOST LIKELY TO…</p>
        <h1>誰最有可能？<span>✳</span></h1>
        <p className="game-intro">丟出一個問題，選出你心中最符合的那個人。</p>
        <div className="game-panel">
          {stage === "setup" && <>
            <div className="step-label">01 — 建立遊戲</div>
            <h2>先取個暱稱吧。</h2>
            <p>建立房間後，把房間代碼分享給朋友。</p>
            <label htmlFor="host-name">你的暱稱</label>
            <input id="host-name" value={host} onChange={e => setHost(e.target.value)} placeholder="例如：阿明" maxLength={12}/>
            <button className="game-primary" onClick={createRoom}>建立房間 <span>↗</span></button>
            <div className="or-line"><span>或</span></div>
            <label htmlFor="join-code">輸入朋友的房間代碼</label>
            <div className="join-row"><input id="join-code" value={joinCode} onChange={e => setJoinCode(e.target.value.toUpperCase())} placeholder="四位數代碼" maxLength={4}/><button className="game-secondary" onClick={() => setNotice("加入房間功能將在多人連線後啟用。")}>加入</button></div>
          </>}
          {stage === "lobby" && <>
            <div className="step-label">02 — 等待玩家加入</div>
            <h2>房間準備好了。</h2>
            <div className="room-code"><small>ROOM CODE</small><strong>{roomCode}</strong><span>分享給朋友加入</span></div>
            <div className="player-heading"><strong>玩家名單</strong><span>{players.length} 人</span></div>
            <div className="player-list">{players.map(p => <div className="player-chip" key={p.id}><span>{p.name}</span>{p.id === 1 && <small>房主</small>}</div>)}</div>
            <div className="join-row"><input value={newPlayer} onChange={e => setNewPlayer(e.target.value)} placeholder="加入示範玩家暱稱" maxLength={12}/><button className="game-secondary" onClick={addPlayer}>加入</button></div>
            <button className="game-primary" onClick={startVoting}>開始遊戲 <span>↗</span></button>
          </>}
          {stage === "vote" && <>
            <div className="step-label">03 — 匿名投票 · 第 {questionIndex + 1} 題</div>
            <h2 className="question">{prompts[questionIndex]}</h2>
            <p>選出你心中的人。也可以投給自己。</p>
            <div className="vote-list">{players.map(p => <button key={p.id} className={myVote === p.id ? "vote-option selected" : "vote-option"} disabled={myVote !== null} onClick={() => castVote(p.id)}><span>{p.name}</span><span>{myVote === p.id ? "已投票 ✓" : "投給他　↗"}</span></button>)}</div>
            {myVote !== null && <div className="vote-confirm">你的選擇已送出。投票期間不會顯示其他人的選擇。</div>}
            <button className="game-primary" disabled={myVote === null} onClick={() => setStage("result")}>公布結果 <span>↗</span></button>
          </>}
          {stage === "result" && <>
            <div className="step-label">04 — 本題結果</div>
            <h2 className="question">{prompts[questionIndex]}</h2>
            <div className="result-list">{counts.map(p => <div className="result-row" key={p.id}><div><strong>{p.name}</strong><span>{p.count} 票 · {totalVotes ? Math.round(p.count / totalVotes * 100) : 0}%</span></div><div className="result-track"><i style={{width: totalVotes ? (p.count / totalVotes * 100) + "%" : "0%"}}/></div></div>)}</div>
            {winners.length > 0 && <div className="winner-note">本題主角：{winners.map(p => p.name).join("、")}{winners.length > 1 ? "（並列）" : ""}</div>}
            <button className="game-primary" onClick={nextQuestion}>下一題 <span>↗</span></button>
          </>}
          <div className="game-notice">{notice}</div>
        </div>
        <p className="rules-note">每人每題一票・允許自投・投票期間隱藏選擇・最高票並列</p>
      </section>
    </main>
  );
}
