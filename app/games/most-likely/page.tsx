"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type Player = { id: string; name: string; is_host: boolean };
type RoomState = {
  room_code: string;
  status: "lobby" | "playing" | "finished";
  phase: "setup" | "vote" | "result";
  round_number: number;
  state: { question_index?: number; vote_count?: number; votes?: Record<string, string> };
  players: Player[];
  is_host: boolean;
  player_id: string;
  max_players: number;
};

const prompts = [
  "誰最有可能在旅行時迷路？",
  "誰最有可能突然辭職去環遊世界？",
  "誰最有可能笑到停不下來？",
  "誰最有可能半夜突然約大家出門？",
  "誰最有可能成為朋友圈裡最早結婚的人？",
  "誰最有可能把簡單的事情搞得很複雜？",
];

let client: SupabaseClient | null = null;
function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("多人連線設定尚未完成，請稍後再試。");
  client ??= createClient(url, key);
  return client;
}

export default function MostLikelyGame() {
  const [stage, setStage] = useState<"setup" | "room">("setup");
  const [host, setHost] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [playerId, setPlayerId] = useState("");
  const [room, setRoom] = useState<RoomState | null>(null);
  const [notice, setNotice] = useState("建立房間後，分享代碼給朋友，就能從不同裝置加入。");
  const [busy, setBusy] = useState(false);

  const questionIndex = room?.state.question_index ?? 0;
  const votes = room?.state.votes ?? {};
  const myVote = playerId ? votes[playerId] ?? null : null;
  const counts = useMemo(() => (room?.players ?? []).map(p => ({
    ...p,
    count: Object.values(votes).filter(v => v === p.id).length,
  })), [room?.players, votes]);
  const totalVotes = Object.keys(votes).length;
  const maxVotes = Math.max(0, ...counts.map(p => p.count));
  const winners = counts.filter(p => p.count === maxVotes && maxVotes > 0);

  const refresh = useCallback(async (code: string, id: string) => {
    const { data, error } = await getSupabase().rpc("get_party_room_state", {
      p_room_code: code,
      p_player_id: id,
    });
    if (error) throw error;
    setRoom(data as RoomState);
  }, []);

  useEffect(() => {
    if (!roomCode || !playerId) return;
    let active = true;
    const poll = async () => {
      try {
        const { data, error } = await getSupabase().rpc("get_party_room_state", {
          p_room_code: roomCode,
          p_player_id: playerId,
        });
        if (!error && active) setRoom(data as RoomState);
        if (error && active) setNotice(error.message);
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "同步失敗。");
      }
    };
    void poll();
    const timer = window.setInterval(poll, 1800);
    return () => { active = false; window.clearInterval(timer); };
  }, [roomCode, playerId]);

  async function enterRoom(mode: "create" | "join") {
    const name = host.trim();
    if (!name) return setNotice("請先輸入你的暱稱。");
    if (mode === "join" && joinCode.trim().length !== 6) return setNotice("請輸入六位數房間代碼。");
    setBusy(true);
    try {
      const { data, error } = await getSupabase().rpc(
        mode === "create" ? "create_party_room" : "join_party_room",
        mode === "create"
          ? { p_game_slug: "most-likely", p_display_name: name, p_max_players: maxPlayers }
          : { p_room_code: joinCode.trim().toUpperCase(), p_display_name: name },
      );
      if (error) throw error;
      const result = data as { room_code: string; player_id: string };
      setRoomCode(result.room_code);
      setPlayerId(result.player_id);
      setStage("room");
      setNotice(mode === "create" ? "房間已建立，等待朋友加入。" : "成功加入房間！");
      await refresh(result.room_code, result.player_id);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "操作失敗，請再試一次。");
    } finally {
      setBusy(false);
    }
  }

  async function runAction(fn: string, args: Record<string, unknown>, success: string) {
    if (!roomCode || !playerId) return;
    setBusy(true);
    try {
      const { error } = await getSupabase().rpc(fn, { p_room_code: roomCode, p_player_id: playerId, ...args });
      if (error) throw error;
      await refresh(roomCode, playerId);
      setNotice(success);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "操作失敗，請再試一次。");
    } finally {
      setBusy(false);
    }
  }

  async function castVote(targetId: string) {
    if (!roomCode || !playerId) return;
    setBusy(true);
    try {
      const { error } = await getSupabase().rpc("submit_party_vote", {
        p_room_code: roomCode, p_player_id: playerId, p_target_player_id: targetId,
      });
      if (error) throw error;
      await refresh(roomCode, playerId);
      setNotice("你的選擇已送出，投票期間不會顯示其他人的選擇。");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "投票失敗，請再試一次。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="game-page">
      <header className="game-nav"><a href="/">← 一起玩</a><span>GAME 01 / PARTY VOTE</span></header>
      <section className="game-wrap">
        <p className="game-eyebrow">WHO IS MOST LIKELY TO…</p>
        <h1>誰最有可能？<span>✳</span></h1>
        <p className="game-intro">丟出一個問題，選出你心中最符合的那個人。</p>\n        <section className="how-to-panel"><h2>遊戲怎麼玩？</h2><p>每回合會出現一個「誰最有可能……？」的題目，所有玩家各自選出一位最符合的人。投票期間彼此看不到選擇，房主公布結果後，就能一起看誰拿到最多票。</p><div className="how-to-grid"><div><strong>👥 遊玩人數</strong><span>2–12 人；建議 4–8 人</span></div><div><strong>🗳️ 遊戲方式</strong><span>每人每題投 1 票，可投給自己</span></div><div><strong>🏁 回合結算</strong><span>最高票者成為本題主角；同票並列</span></div><div><strong>🎮 遊戲流程</strong><span>加入房間 → 看題目 → 匿名投票 → 公布結果 → 下一題</span></div></div></section>
        <div className="game-panel">
          {stage === "setup" && <>
            <div className="step-label">01 — 建立或加入遊戲</div>
            <h2>先取個暱稱吧。</h2>
            <p>建立房間後，把六位數代碼分享給朋友。</p>
            <label htmlFor="host-name">你的暱稱</label>
            <input id="host-name" value={host} onChange={e => setHost(e.target.value)} placeholder="例如：阿明" maxLength={20}/>
            <label htmlFor="max-players">房間人數上限</label><select id="max-players" value={maxPlayers} onChange={e => setMaxPlayers(Number(e.target.value))}>{Array.from({length:11},(_,i)=>i+2).map(n=><option key={n} value={n}>{n} 人</option>)}</select><small className="field-hint">你可以依照今晚的人數設定，最多 12 人。</small><button className="game-primary" disabled={busy} onClick={() => enterRoom("create")}>建立房間 <span>↗</span></button>
            <div className="or-line"><span>或</span></div>
            <label htmlFor="join-code">輸入朋友的房間代碼</label>
            <div className="join-row"><input id="join-code" value={joinCode} onChange={e => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))} placeholder="六位數代碼" maxLength={6}/><button className="game-secondary" disabled={busy} onClick={() => enterRoom("join")}>加入</button></div>
          </>}
          {stage === "room" && room && <>
            <div className="step-label">02 — {room.phase === "setup" ? "等待玩家加入" : room.phase === "vote" ? "匿名投票" : "本題結果"} · ROUND {room.round_number}</div>
            <h2>{room.phase === "setup" ? "房間準備好了。" : room.phase === "vote" ? "選出你心中的人。" : "投票結果揭曉。"}</h2>
            <div className="room-code"><small>ROOM CODE</small><strong>{room.room_code}</strong><span>分享給朋友加入</span></div>
            <div className="player-heading"><strong>玩家名單</strong><span>{room.players.length} / {room.max_players} 人</span></div>
            <div className="player-list">{room.players.map(p => <div className="player-chip" key={p.id}><span>{p.name}</span>{p.is_host && <small>房主</small>}</div>)}</div>
            {room.phase === "setup" && room.is_host && <button className="game-primary" disabled={busy || room.players.length < 2} onClick={() => runAction("start_party_game", {}, "遊戲開始！")}>開始遊戲 <span>↗</span></button>}
            {room.phase === "setup" && !room.is_host && <p>等待房主開始遊戲…</p>}
            {room.phase === "vote" && <>
              <h2 className="question">{prompts[questionIndex]}</h2>
              <p>選出你心中的人。也可以投給自己。</p>
              <div className="vote-list">{room.players.map(p => <button key={p.id} className={myVote === p.id ? "vote-option selected" : "vote-option"} disabled={!!myVote || busy} onClick={() => castVote(p.id)}><span>{p.name}</span><span>{myVote === p.id ? "已投票 ✓" : "投給他　↗"}</span></button>)}</div>
              <p>{room.state.vote_count ?? 0} / {room.players.length} 人已投票</p>
              {room.is_host && <button className="game-primary" disabled={busy || !myVote} onClick={() => runAction("reveal_party_results", {}, "結果已公布。")}>公布結果 <span>↗</span></button>}
              {!room.is_host && myVote && <div className="vote-confirm">你的選擇已送出，等待房主公布結果。</div>}
            </>}
            {room.phase === "result" && <>
              <h2 className="question">{prompts[questionIndex]}</h2>
              <div className="result-list">{counts.map(p => <div className="result-row" key={p.id}><div><strong>{p.name}</strong><span>{p.count} 票 · {totalVotes ? Math.round(p.count / totalVotes * 100) : 0}%</span></div><div className="result-track"><i style={{width: totalVotes ? (p.count / totalVotes * 100) + "%" : "0%"}}/></div></div>)}</div>
              {winners.length > 0 && <div className="winner-note">本題主角：{winners.map(p => p.name).join("、")}{winners.length > 1 ? "（並列）" : ""}</div>}
              {room.is_host && <button className="game-primary" disabled={busy} onClick={() => runAction("next_party_question", {p_total_questions: prompts.length}, "下一題開始！")}>下一題 <span>↗</span></button>}
              {!room.is_host && <p>等待房主進入下一題…</p>}
            </>}
          </>}
          <div className="game-notice">{notice}</div>
        </div>
        <p className="rules-note">每人每題一票・允許自投・投票期間隱藏選擇・最高票並列</p>
      </section>
    </main>
  );
}
