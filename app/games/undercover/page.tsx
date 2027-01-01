"use client";

import GameHowTo from "@/components/game-how-to";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type Player = { id: string; name: string; is_host: boolean; is_ready: boolean; lobby_ready: boolean };
function definitiveUndercoverRoomEnd(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /Undercover room not found or expired\.|Player access denied\./i.test(message);
}

type UndercoverRoom = {
  room_code: string; status: "lobby" | "playing" | "finished"; phase: "setup" | "reveal" | "expression" | "expression_complete" | string;
  round_number: number; players: Player[]; is_host: boolean; player_id: string; max_players: number;
  mode: "classic" | "action"; civilians: number; undercover: number; blank: number; ready_count: number;
  my_ready: boolean; my_role: "civilian" | "undercover" | "blank" | null; my_word: string | null;
  current_player_id: string | null; current_player_name: string | null; turn_index: number; turn_total: number;
  game_result?: { winner: "civilian" | "undercover"; reason: string; civilians_remaining: number; undercover_remaining: number } | null;
  vote_data?: { phase: string; vote_stage: number; my_vote: string | null; vote_count: number; active_count: number;
    players: { id: string; name: string; eligible: boolean }[]; tied_candidate_ids: string[];
    eliminated_ids: string[]; result: { status?: string; player_id?: string; reason?: string } | null };
};

let supabase: SupabaseClient | null = null;
function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("多人連線設定尚未完成，請稍後再試。");
  supabase ??= createClient(url, key);
  return supabase;
}

function recommended(count: number, includeBlank = false): [number, number, number] {
  const undercover = count <= 6 ? 1 : count <= 9 ? 2 : 3;
  const blank = includeBlank && count >= 7 ? 1 : 0;
  return [count - undercover - blank, undercover, blank];
}
const roleLabels = { civilian: "平民", undercover: "臥底", blank: "白板" };

export default function UndercoverGame() {
  const [stage, setStage] = useState<"setup" | "room">("setup");
  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [setupTotal, setSetupTotal] = useState(8);
  const [mode, setMode] = useState<"classic" | "action">("classic");
  const [playerId, setPlayerId] = useState("");
  const [room, setRoom] = useState<UndercoverRoom | null>(null);
  const [roleCounts, setRoleCounts] = useState<[number, number, number]>([5, 2, 1]);
  const [notice, setNotice] = useState("建立房間後，分享六位數代碼，讓朋友從自己的裝置加入。");
  const [busy, setBusy] = useState(false);

  const totalRoles = roleCounts.reduce((sum, value) => sum + value, 0);
  const playerCount = room?.players.length ?? 0;
  const currentPlayerTurn = room?.current_player_id === playerId;
  const expressionProgress = useMemo(() => room ? Math.min(room.turn_index, room.turn_total) : 0, [room?.turn_index, room?.turn_total]);

  const refresh = useCallback(async (code: string, id: string) => {
    const { data, error } = await getSupabase().rpc("get_undercover_room_state", { p_room_code: code, p_player_id: id });
    if (error) throw error;
    const state = data as UndercoverRoom;
    if (state.phase === "finished") {
      const { data: result, error: resultError } = await getSupabase().rpc("undercover_game_result", { p_room_code: code, p_player_id: id });
      if (resultError) throw resultError;
      state.game_result = result;
    }
    if (["vote", "tie_vote", "round_complete"].includes(state.phase)) {
      const { data: voteData, error: voteError } = await getSupabase().rpc("undercover_vote_state", { p_room_code: code, p_player_id: id });
      if (voteError) throw voteError;
      state.vote_data = voteData;
    }
    setRoom(state);
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem("undercover-player-session");
    if (!saved) return;
    try {
      const session = JSON.parse(saved) as { roomCode: string; playerId: string; name: string };
      if (!session.roomCode || !session.playerId) return;
      setRoomCode(session.roomCode); setPlayerId(session.playerId); setName(session.name ?? ""); setStage("room");
      void refresh(session.roomCode, session.playerId).catch(error => {
        if (definitiveUndercoverRoomEnd(error)) {
          window.localStorage.removeItem("undercover-player-session");
          setRoom(null); setRoomCode(""); setPlayerId(""); setStage("setup");
          setNotice("上次的房間已結束或你的連線資格已失效，請重新加入。");
        } else {
          setNotice("連線暫時中斷，已保留房間資料；重新連線後會自動恢復。");
        }
      });
    } catch {
      window.localStorage.removeItem("undercover-player-session");
    }
  }, [refresh]);

  useEffect(() => {
    if (!roomCode || !playerId) return;
    let active = true;
    const poll = async () => {
      try {
        const { data, error } = await getSupabase().rpc("get_undercover_room_state", { p_room_code: roomCode, p_player_id: playerId });
        if (error) throw error;
        const state = data as UndercoverRoom;
        if (state.phase === "finished") {
          const { data: result, error: resultError } = await getSupabase().rpc("undercover_game_result", { p_room_code: roomCode, p_player_id: playerId });
          if (resultError) throw resultError;
          state.game_result = result;
        }
        if (["vote", "tie_vote", "round_complete"].includes(state.phase)) {
          const { data: voteData, error: voteError } = await getSupabase().rpc("undercover_vote_state", { p_room_code: roomCode, p_player_id: playerId });
          if (voteError) throw voteError;
          state.vote_data = voteData;
        }
        if (active) setRoom(state);
      } catch (error) {
        if (!active) return;
        if (definitiveUndercoverRoomEnd(error)) {
          window.localStorage.removeItem("undercover-player-session");
          setRoom(null); setRoomCode(""); setPlayerId(""); setStage("setup");
          setNotice("房主已結束房間，已返回遊戲入口。");
          return;
        }
        setNotice(error instanceof Error ? error.message : "同步失敗，請重新整理。");
      }
    };
    let heartbeatInFlight = false;
    const heartbeat = async () => {
      if (heartbeatInFlight) return;
      heartbeatInFlight = true;
      try {
        const { data, error } = await getSupabase().rpc("touch_party_game_player", {
          p_room_code: roomCode, p_game_slug: "undercover", p_player_id: playerId,
        });
        if (error) throw error;
        if (data === false) {
          try {
            const { error: verifyError } = await getSupabase().rpc("get_undercover_room_state", {
              p_room_code: roomCode, p_player_id: playerId,
            });
            if (verifyError) throw verifyError;
          } catch (verifyError) {
            if (active && definitiveUndercoverRoomEnd(verifyError)) {
              window.localStorage.removeItem("undercover-player-session");
              setRoom(null); setRoomCode(""); setPlayerId(""); setStage("setup");
              setNotice("房間已結束或你的連線資格已失效，請重新加入。");
            } else if (active) {
              setNotice("連線暫時中斷，保留房間資料並等待重新確認。");
            }
          }
        }
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "連線更新失敗，正在重試。");
      } finally { heartbeatInFlight = false; }
    };
    const timer = window.setInterval(() => void poll(), 1800);
    const heartbeatTimer = window.setInterval(() => void heartbeat(), 15000);
    return () => { active = false; window.clearInterval(timer); window.clearInterval(heartbeatTimer); };
  }, [roomCode, playerId]);

  useEffect(() => {
    if (!room || room.phase !== "setup") return;
    if (room.civilians + room.undercover + room.blank > 0) {
      setRoleCounts([room.civilians, room.undercover, room.blank]); setMode(room.mode);
    } else {
      setRoleCounts(recommended(setupTotal));
    }
  }, [room?.players.length, room?.phase, room?.civilians, room?.undercover, room?.blank, room?.mode, setupTotal]);

  async function enterRoom(kind: "create" | "join") {
    const displayName = name.trim();
    if (!displayName) return setNotice("請先輸入你的暱稱。");
    if (kind === "join" && joinCode.trim().length !== 6) return setNotice("請輸入六位數房間代碼。");
    setBusy(true);
    try {
      const { data, error } = await getSupabase().rpc(
        kind === "create" ? "create_party_room" : "join_party_room",
        kind === "create"
          ? { p_game_slug: "undercover", p_display_name: displayName, p_max_players: 12 }
          : { p_room_code: joinCode.trim().toUpperCase(), p_display_name: displayName },
      );
      if (error) throw error;
      const result = data as { room_code: string; player_id: string };
      setRoomCode(result.room_code); setPlayerId(result.player_id); setStage("room");
      window.localStorage.setItem("undercover-player-session", JSON.stringify({ roomCode: result.room_code, playerId: result.player_id, name: displayName }));
      await refresh(result.room_code, result.player_id);
      setNotice(kind === "create" ? "房間已建立，等朋友加入後設定角色。" : "成功加入房間，等待主持人設定角色。");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "操作失敗，請再試一次。");
    } finally { setBusy(false); }
  }

  async function hostStart() {
    if (!room || !roomCode || !playerId) return;
    if (playerCount !== setupTotal) return setNotice(`目前加入 ${playerCount} 人，請等到預計總人數 ${setupTotal} 人到齊再開始。`);
    if (totalRoles !== setupTotal) return setNotice(`角色總數目前是 ${totalRoles} 人，預計總人數是 ${setupTotal} 人，請調整一致。`);
    if (roleCounts[0] < 1) return setNotice("至少需要一位平民。");
    setBusy(true);
    try {
      const { error: configError } = await getSupabase().rpc("configure_undercover_room", {
        p_room_code: roomCode, p_player_id: playerId, p_mode: mode,
        p_civilians: roleCounts[0], p_undercover: roleCounts[1], p_blank: roleCounts[2],
      });
      if (configError) throw configError;
      const { error: startError } = await getSupabase().rpc("start_undercover_game", { p_room_code: roomCode, p_player_id: playerId });
      if (startError) throw startError;
      await refresh(roomCode, playerId);
      setNotice("身分已分配。請各自查看自己的畫面，記住身分後再確認。");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "開始遊戲失敗。");
    } finally { setBusy(false); }
  }

  async function submitVote(targetId: string) {
    if (!roomCode || !playerId) return;
    setBusy(true);
    try {
      const { error } = await getSupabase().rpc("undercover_submit_vote", {
        p_room_code: roomCode, p_player_id: playerId, p_target_id: targetId,
      });
      if (error) throw error;
      await refresh(roomCode, playerId);
      setNotice("投票已送出，等待其他玩家完成投票。");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "投票失敗，請再試一次。");
    } finally { setBusy(false); }
  }

  async function beginVote() {
    if (!roomCode || !playerId) return;
    setBusy(true);
    try {
      const { error } = await getSupabase().rpc("undercover_begin_vote", { p_room_code: roomCode, p_player_id: playerId });
      if (error) throw error;
      await refresh(roomCode, playerId);
      setNotice("投票階段開始，請每位玩家選出一位懷疑對象。");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "無法開始投票。");
    } finally { setBusy(false); }
  }

  async function startNextRound() {
    if (!roomCode || !playerId) return;
    setBusy(true);
    try {
      const { error } = await getSupabase().rpc("undercover_start_next_round", { p_room_code: roomCode, p_player_id: playerId });
      if (error) throw error;
      await refresh(roomCode, playerId);
      setNotice("下一輪開始，請依序描述或表演。");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "無法開始下一輪。");
    } finally { setBusy(false); }
  }

  async function runPlayerAction(fn: "undercover_confirm_role" | "undercover_complete_turn", success: string) {
    if (!roomCode || !playerId) return;
    setBusy(true);
    try {
      const { error } = await getSupabase().rpc(fn, { p_room_code: roomCode, p_player_id: playerId });
      if (error) throw error;
      await refresh(roomCode, playerId); setNotice(success);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "操作失敗，請再試一次。");
    } finally { setBusy(false); }
  }

  async function toggleLobbyReady() {\n    if (!room || !roomCode || !playerId || busy) return;\n    const me = room.players.find(p => p.id === playerId); if (!me) return;\n    setBusy(true);\n    try { const { data, error } = await getSupabase().rpc("set_party_game_player_ready", { p_room_code: roomCode, p_game_slug: "undercover", p_player_id: playerId, p_is_ready: !me.lobby_ready }); if (error) throw error; if (data !== true) throw new Error("準備狀態更新失敗，請重新整理。"); await refresh(roomCode, playerId); }\n    catch (error) { setNotice(error instanceof Error ? error.message : "準備狀態更新失敗。"); } finally { setBusy(false); }\n  }\n\n  async function kickPlayer(targetPlayerId: string, targetName: string) {
    if (!room?.is_host || !roomCode || !playerId || busy) return;
    if (!window.confirm(`確定要將「${targetName}」移出房間嗎？`)) return;
    setBusy(true);
    try {
      const { data, error } = await getSupabase().rpc("kick_party_game_player", {
        p_room_code: roomCode, p_game_slug: "undercover",
        p_host_player_id: playerId, p_target_player_id: targetPlayerId,
      });
      if (error) throw error;
      if (data !== true) throw new Error("移除玩家失敗，請重新整理房間名單。");
      await refresh(roomCode, playerId);
      setNotice("已將玩家移出房間。");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "移除玩家失敗，請重試。");
    } finally { setBusy(false); }
  }

  async function leaveRoom() {
    if (!roomCode || !playerId) return;
    setBusy(true);
    try {
      const { data, error } = await getSupabase().rpc("leave_party_game_room", {
        p_room_code: roomCode, p_game_slug: "undercover", p_player_id: playerId,
      });
      if (error) throw error;
      if (data !== true) throw new Error("房間已結束或離房操作未獲伺服器確認。");
      window.localStorage.removeItem("undercover-player-session");
      setRoom(null); setRoomCode(""); setPlayerId(""); setStage("setup");
      setNotice("已離開房間。");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "離開房間失敗，請重試。");
    } finally { setBusy(false); }
  }

  return (
    <main className="game-page undercover-page">
      <header className="game-nav"><a href="/">← PARTY GAME CLUB</a><span>GAME 02 / UNDERCOVER</span></header>
      <section className="game-wrap">
        <p className="game-eyebrow">FIND THE UNDERCOVER</p>
        <h1>臥底就在我們之中</h1>
        <p className="game-intro">同一場遊戲，兩種玩法。找出藏在人群裡的臥底。</p>
        <GameHowTo description="每位玩家會拿到自己的身分與詞語。平民要辨認臥底，臥底則要隱藏身分並推測平民的詞語；若有白板角色，還要設法混入局勢。" items={[{label:"👥 遊玩人數",value:"4–12 人，依房間設定角色配置"},{label:"🎭 經典臥底",value:"輪流描述自己的詞語，不可直接說出答案"},{label:"🤫 動作臥底",value:"不能說話，以肢體動作表演自己的詞語"},{label:"🗳️ 遊戲流程",value:"查看身分 → 依序描述／表演 → 投票 → 淘汰與結算"}]} note="音樂臥底由外部 Music Impostor 服務提供，並非本網站內建模式。" />

        {stage === "setup" && <section className="how-to-panel">
          <h2>選擇你的玩法</h2>
          <div className="undercover-mode-grid">
            <button className={mode === "classic" ? "undercover-mode selected" : "undercover-mode"} onClick={() => setMode("classic")}>
              <strong>經典臥底</strong><span>輪流用語言描述自己的詞語，不可以直接說出答案。</span>
            </button>
            <button className={mode === "action" ? "undercover-mode selected" : "undercover-mode"} onClick={() => setMode("action")}>
              <strong>動作臥底</strong><span>不能說話，用肢體動作表演自己的詞語。</span>
            </button>
          </div>
          <div className="undercover-third-party"><span>音樂臥底</span> 由外部服務提供：<a href="https://musicimpostor.com/" target="_blank" rel="noreferrer">Music Impostor ↗</a> <small>第三方網站，非 PARTY GAME CLUB 製作或營運。</small></div>
        </section>}

        <div className="game-panel">
          {stage === "setup" && <>
            <div className="step-label">01 — 建立或加入遊戲</div>
            <h2>先取個暱稱吧。</h2><p>建立房間後，把六位數代碼分享給朋友。</p>
            <label htmlFor="undercover-name">你的暱稱</label>
            <input id="undercover-name" value={name} onChange={e => setName(e.target.value)} placeholder="例如：阿明" maxLength={20}/>
            <button className="game-primary" disabled={busy} onClick={() => enterRoom("create")}>建立房間 <span>↗</span></button>
            <div className="or-line"><span>或</span></div>
            <label htmlFor="undercover-code">輸入朋友的房間代碼</label>
            <div className="join-row"><input id="undercover-code" value={joinCode} onChange={e => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))} placeholder="六位數代碼" maxLength={6}/><button className="game-secondary" disabled={busy} onClick={() => enterRoom("join")}>加入</button></div>
          </>}

          {stage === "room" && room && <>
            <div className="step-label">02 — {room.phase === "setup" ? "等待玩家加入" : room.phase === "reveal" ? "確認個人身分" : room.phase === "expression" ? "描述／表演階段" : room.phase === "vote" ? "投票階段" : room.phase === "tie_vote" ? "平票加賽" : room.phase === "round_complete" ? "本輪結算" : room.phase === "finished" ? "遊戲結束" : "本輪表演完成"} · ROUND {room.round_number}</div>
            <h2>{room.phase === "setup" ? "房間準備好了。" : room.phase === "reveal" ? "只看自己的身分。" : room.phase === "expression" ? "輪到玩家出場。" : room.phase === "vote" ? "請投下你的一票。" : room.phase === "tie_vote" ? "最高票平手，再投一次。" : room.phase === "round_complete" ? "本輪投票已結束。" : room.phase === "finished" ? "勝負已揭曉。" : "所有人都完成了。"}</h2>
            <div className="room-code"><small>ROOM CODE</small><strong>{room.room_code}</strong><span>分享給朋友加入</span></div>
            {room.phase === "setup" && <section className="how-to-panel">
              <h2>選擇本局玩法</h2>
              <div className="undercover-mode-grid">
                <button className={mode === "classic" ? "undercover-mode selected" : "undercover-mode"} onClick={() => setMode("classic")}><strong>經典臥底</strong><span>輪流用語言描述自己的詞語，不可以直接說出答案。</span></button>
                <button className={mode === "action" ? "undercover-mode selected" : "undercover-mode"} onClick={() => setMode("action")}><strong>動作臥底</strong><span>不能說話，用肢體動作表演自己的詞語。</span></button>
              </div>
            </section>}
            <div className="player-heading"><strong>玩家名單</strong><span>{playerCount} / {room.max_players} 人</span></div>
            <div className="player-list">{room.players.map(p => <div className="player-chip" key={p.id}><span>{p.name}</span>{p.is_host && <small>房主</small>}{room.phase === "reveal" && p.is_ready && <small>已確認身分</small>}{room.phase === "setup" && <small>{p.lobby_ready ? "已準備" : "尚未準備"}</small>}{room.is_host && !p.is_host && <button type="button" className="game-text-button" disabled={busy} onClick={() => void kickPlayer(p.id, p.name)}>移除</button>}</div>)}</div>

            {room.phase === "setup" && <>
              {room.is_host ? <>
                <div className="undercover-config">
                  <div className="player-heading"><strong>角色配置</strong><span>目前已加入 {playerCount} 位玩家</span></div>
                  <label className="undercover-total-select">本局預計總人數
                    <select value={setupTotal} onChange={e => { const n = Number(e.target.value); setSetupTotal(n); setRoleCounts(recommended(n)); }}>
                      {Array.from({length:9},(_,i)=>i+4).map(n=><option key={n} value={n}>{n} 人</option>)}
                    </select>
                  </label>
                  <p className="undercover-recommend">依常見遊戲配置，選擇一種推薦方式：</p>
                  <div className="undercover-recommend-grid">
                    <button type="button" onClick={()=>setRoleCounts(recommended(setupTotal,false))}><strong>配置 A｜平民＋臥底</strong><span>平民 {recommended(setupTotal,false)[0]} 人・臥底 {recommended(setupTotal,false)[1]} 人</span></button>
                    <button type="button" disabled={setupTotal < 7} onClick={()=>setRoleCounts(recommended(setupTotal,true))}><strong>配置 B｜加入白板</strong><span>{setupTotal < 7 ? "建議 7 人以上使用白板" : "平民 " + recommended(setupTotal,true)[0] + " 人・臥底 " + recommended(setupTotal,true)[1] + " 人・白板 1 人"}</span></button>
                  </div>
                  <div className="undercover-config-row">
                    <label>平民<select value={roleCounts[0]} onChange={e => setRoleCounts([Number(e.target.value),roleCounts[1],roleCounts[2]])}>{Array.from({length:setupTotal},(_,i)=>i+1).map(n=><option key={n} value={n}>{n} 人</option>)}</select></label>
                    <label>臥底<select value={roleCounts[1]} onChange={e => setRoleCounts([roleCounts[0],Number(e.target.value),roleCounts[2]])}>{Array.from({length:setupTotal},(_,i)=>i).map(n=><option key={n} value={n}>{n} 人</option>)}</select></label>
                    <label>白板<select value={roleCounts[2]} onChange={e => setRoleCounts([roleCounts[0],roleCounts[1],Number(e.target.value)])}>{Array.from({length:setupTotal},(_,i)=>i).map(n=><option key={n} value={n}>{n} 人</option>)}</select></label>
                  </div>
                  <div className={totalRoles === playerCount ? "undercover-total valid" : "undercover-total"}>目前配置：{totalRoles} / {setupTotal} 人 {totalRoles === setupTotal ? "✓" : "— 請調整角色數量"}</div>
                  <p className="undercover-recommend">目前已加入 {playerCount} / {setupTotal} 人。{playerCount < setupTotal ? "請等待其他玩家加入後再開始。" : playerCount > setupTotal ? "目前玩家已超過預計人數，請調整總人數。" : "人數已到齊，可以開始遊戲。"} 角色數量仍可手動調整。</p>
                  <div className="undercover-selected-mode">本局玩法：{mode === "classic" ? "經典臥底（語言描述）" : "動作臥底（無聲表演）"}</div>
                </div>
                <button className="game-primary" disabled={busy} onClick={hostStart}>鎖定名單並開始 <span>↗</span></button>
              </> : <p>等待主持人設定角色數量並開始遊戲……</p>}
            </>}

            {room.phase === "reveal" && <>
              <div className="undercover-secret-card">
                <small>YOUR SECRET ROLE</small><strong>{room.my_role ? roleLabels[room.my_role] : "身分讀取中"}</strong>
                <span>{room.my_role === "blank" ? "你沒有拿到詞語。觀察其他人的描述或動作，想辦法融入其中。" : `你的詞語：${room.my_word ?? "讀取中"}`}</span>
                <p>不要把手機畫面給其他玩家看，也不要透露自己的角色或詞語。</p>
              </div>
              <p>{room.ready_count} / {playerCount} 位玩家已確認身分。</p>
              <button className="game-primary" disabled={busy || room.my_ready || !room.my_role} onClick={() => runPlayerAction("undercover_confirm_role", "已確認身分，等待其他玩家。")}>{room.my_ready ? "已確認，等待其他玩家" : "我已記住身分"}</button>
            </>}

            {room.phase === "expression" && <>
              <div className="undercover-turn-card">
                <small>PLAYER TURN · {expressionProgress + 1} / {room.turn_total}</small><strong>{room.current_player_name ?? "等待同步"}</strong>
                {currentPlayerTurn ? <>
                  <p>{room.mode === "classic" ? "請用一句話描述你的詞語，不可以直接說出、拼出或拆解答案。" : "請用肢體動作表演你的詞語，不可以說話、發聲、寫字或比出字母數字。"}</p>
                  <button className="game-primary" disabled={busy} onClick={() => runPlayerAction("undercover_complete_turn", "這位玩家已完成，換下一位。")}>{room.mode === "classic" ? "我描述完了" : "我表演完了"} <span>↗</span></button>
                </> : <p>請看現場玩家依序描述／表演。輪到你時，畫面會出現操作按鈕。</p>}
              </div>
              <p className="undercover-progress">{expressionProgress} / {room.turn_total} 位玩家已完成。</p>
            </>}

            {(room.phase === "vote" || room.phase === "tie_vote") && room.vote_data && <>
              <div className="undercover-turn-card">
                <small>{room.phase === "tie_vote" ? "TIE BREAK VOTE" : "VOTING"} · {room.vote_data.vote_count} / {room.vote_data.active_count}</small>
                <strong>{room.phase === "tie_vote" ? "平票加賽" : "選出你認為的臥底"}</strong>
                <p>{room.phase === "tie_vote" ? "上一輪最高票平手，請只在平票候選人中選一位。" : "每位尚未淘汰的玩家投一票。不能投給自己，送出後可以在投票結束前修改。"}</p>
                <div className="undercover-vote-list">
                  {room.vote_data.players.filter(p => p.eligible && p.id !== playerId).map(p => (
                    <button key={p.id} className={room.vote_data?.my_vote === p.id ? "undercover-vote-option selected" : "undercover-vote-option"} disabled={busy} onClick={() => submitVote(p.id)}>
                      <span>{p.name}</span><small>{room.vote_data?.my_vote === p.id ? "已投給此玩家" : "投票"}</small>
                    </button>
                  ))}
                </div>
                {room.vote_data.my_vote && <p className="undercover-progress">你的票已送出；投票尚未結束前可以更改。</p>}
              </div>
            </>}

            {room.phase === "finished" && room.game_result && <>
              <div className="undercover-finish-card">
                <strong>{room.game_result.winner === "civilian" ? "平民陣營獲勝！" : "臥底陣營獲勝！"}</strong>
                <p>{room.game_result.reason}</p>
                <small>剩餘平民 {room.game_result.civilians_remaining} 人・剩餘臥底 {room.game_result.undercover_remaining} 人</small>
              </div>
            </>}

            {room.phase === "round_complete" && room.vote_data && <>
              <div className="undercover-finish-card">
                <strong>{room.vote_data.result?.status === "eliminated" ? "本輪淘汰結果" : "本輪無人淘汰"}</strong>
                <p>{room.vote_data.result?.status === "eliminated"
                  ? `已淘汰：${room.players.find(p => p.id === room.vote_data?.result?.player_id)?.name ?? "玩家"}`
                  : "第二次投票仍然平手，本輪不淘汰任何人。"}</p>
                <small>勝負判定會在每次投票結束後自動檢查。若尚未分出勝負，主持人可以開始下一輪。</small>
              </div>
              {room.is_host && <button className="game-primary" disabled={busy || (room.vote_data.players?.length ?? 0) < 2} onClick={startNextRound}>開始下一輪 <span>↗</span></button>}
              {!room.is_host && <p>等待主持人開始下一輪……</p>}
            </>}

            {room.phase === "expression_complete" && <>
              <div className="undercover-finish-card">
                <strong>描述／表演階段結束。</strong><p>所有玩家都已完成本輪。主持人可以開啟投票，讓尚未淘汰的玩家選出懷疑對象。</p>
                <small>平票會進入加賽；再次平手則本輪不淘汰。每次投票結束後都會自動檢查陣營勝負。</small>
              </div>
              {room.is_host && <button className="game-primary" disabled={busy} onClick={beginVote}>開啟投票 <span>↗</span></button>}
              {!room.is_host && <p>等待主持人開啟投票……</p>}
            </>}
            <div className="undercover-room-actions"><button className="game-text-button" onClick={() => void leaveRoom()} disabled={busy}>離開房間</button></div>
          </>}
          <div className="game-notice">{notice}</div>
        </div>
        <p className="rules-note">平民、臥底與白板由主持人配置；每位玩家只會讀取自己的身分與詞語。</p>
      </section>
    </main>
  );
}
