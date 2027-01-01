"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function definitiveMostLikelyRoomEnd(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /Room not found or expired\.|Player access denied\./i.test(message);
}

type Player = { id: string; name: string; is_host: boolean; is_ready: boolean };
type RoomState = {
  room_code: string;
  status: "lobby" | "playing" | "finished";
  phase: "setup" | "vote" | "result";
  round_number: number;
  state: { question_index?: number; vote_count?: number; votes?: Record<string, string>; question_deck?: "light" | "spicy" };
  players: Player[];
  is_host: boolean;
  player_id: string;
  max_players: number;
};

const questionDecks = {
  light: [
    "誰最有可能出門五分鐘，結果兩小時後才回家？",
    "誰最有可能旅行時迷路，還堅持自己方向沒錯？",
    "誰最有可能為了吃一間店，特地搭車到另一個城市？",
    "誰最有可能手機只剩 1% 還是不找充電器？",
    "誰最有可能把別人的名字叫錯，卻一路錯到底？",
    "誰最有可能聚會說要早走，最後玩到最晚？",
    "誰最有可能在群組已讀後忘記回覆？",
    "誰最有可能買了健身器材，最後拿來掛衣服？",
    "誰最有可能看電影先把結局查出來？",
    "誰最有可能把簡單的事情搞得很複雜？",
    "誰最有可能突然辭職去環遊世界？",
    "誰最有可能在陌生城市交到最多朋友？",
    "誰最有可能為了省小錢，最後花更多錢？",
    "誰最有可能吃到一半才發現自己點錯餐？",
    "誰最有可能在大家面前講冷笑話還自己笑最大聲？",
    "誰最有可能出門忘記帶鑰匙或錢包？",
    "誰最有可能把自己的生活過成實境節目？",
    "誰最有可能突然報名一場完全沒準備的比賽？",
    "誰最有可能成為朋友圈裡最可靠的救援隊？",
    "誰最有可能在聚會中負責炒熱氣氛？",
    "誰最有可能把一趟短旅行規劃得像遠征？",
    "誰最有可能看到可愛動物就走不動？",
    "誰最有可能半夜突然傳訊息說想吃宵夜？",
    "誰最有可能把自己的東西借出去就忘了？",
    "誰最有可能在遊戲快輸時突然變得超認真？",
    "誰最有可能成為大家最常分享迷因的對象？",
    "誰最有可能在下雨天還堅持不帶傘？",
    "誰最有可能一首歌單曲循環一整天？",
    "誰最有可能把一次聚餐變成年度固定活動？",
    "誰最有可能成為朋友圈裡最早結婚的人？",
    "誰最有可能被外星人綁架後，反而跟外星人成為朋友？",
    "誰最有可能在荒島求生時，第一件事是找地方拍照？",
    "誰最有可能因為太相信導航，最後開進一條根本不存在的路？",
    "誰最有可能跟家裡的寵物吵架，還吵輸？",
    "誰最有可能突然宣布自己要競選里長，還真的開始拉票？",
    "誰最有可能在葬禮上因為忍不住笑而被趕出去？",
    "誰最有可能把自己的黑歷史寫成一本自傳？",
    "誰最有可能為了證明自己沒醉，做出最不像清醒的人會做的事？",
    "誰最有可能在百貨公司走失，最後被廣播尋人？",
    "誰最有可能穿著拖鞋去參加正式的頒獎典禮？",
    "誰最有可能把一場普通的吵架演成八點檔連續劇？",
    "誰最有可能被路邊的陌生人說服，加入一個奇怪的團體？",
    "誰最有可能在遇到殭屍時，第一個被咬還不知道發生什麼事？",
    "誰最有可能把自己的生日辦成告別式主題派對？",
    "誰最有可能因為太想省錢，最後花錢請人幫自己省錢？",
    "誰最有可能在電梯裡遇到熟人，卻因為太尷尬假裝不認識？",
    "誰最有可能把自己的照片做成大型看板，掛在家門口？",
    "誰最有可能在陌生人面前講了一堆話，才發現對方根本不是朋友？",
    "誰最有可能去算命，結果算命師反過來問他人生該怎麼辦？",
    "誰最有可能為了贏遊戲，突然開始質疑遊戲規則的合法性？",
    "誰最有可能在餐廳吃飯時，跟隔壁桌的人聊到變成一桌？",
    "誰最有可能把自己的寵物送去參加選舉？",
    "誰最有可能在世界末日來臨時，還在猶豫晚餐要吃什麼？",
    "誰最有可能因為太認真玩遊戲，跟朋友絕交五分鐘？",
    "誰最有可能在大家面前跌倒，卻順勢假裝自己在跳舞？",
    "誰最有可能把一件小事講得像自己拯救了全人類？",
    "誰最有可能突然改名，要求大家從此用新名字稱呼他？",
    "誰最有可能在鬼屋裡比鬼還像鬼？",
    "誰最有可能為了逃避尷尬，假裝自己接到一通重要電話？",
    "誰最有可能在退休後開一間專門賣奇怪東西的店？"
  ],
  spicy: [
    "誰最有可能嘴上說不在意，私下卻偷偷查個不停？",
    "誰最有可能喝了點酒就開始講真心話？",
    "誰最有可能跟前任重新聯絡？",
    "誰最有可能同時讓兩個人誤會自己有意思？",
    "誰最有可能曖昧很久，卻始終不告白？",
    "誰最有可能在派對結束後收到最多私訊？",
    "誰最有可能假裝不吃醋，其實醋勁最大？",
    "誰最有可能把約會對象的社群翻到好幾年前？",
    "誰最有可能在分手後最快展開新戀情？",
    "誰最有可能愛上完全不適合自己的人？",
    "誰最有可能傳錯訊息給正在曖昧的人？",
    "誰最有可能明明心動，卻故意裝冷淡？",
    "誰最有可能在朋友面前說不想談戀愛，卻最常暈船？",
    "誰最有可能偷偷保留前任送的東西？",
    "誰最有可能在喝醉後打給不該打的人？",
    "誰最有可能把普通聊天腦補成愛情故事？",
    "誰最有可能同時和好幾個人保持曖昧？",
    "誰最有可能最先在交友軟體上配對成功？",
    "誰最有可能為了喜歡的人改變原本的計畫？",
    "誰最有可能在感情裡口是心非？",
    "誰最有可能有一段大家都不知道的戀情？",
    "誰最有可能在朋友的感情問題上講得頭頭是道，自己卻一團亂？",
    "誰最有可能把約會對象帶來朋友聚會？",
    "誰最有可能在分手後還持續關注對方動態？",
    "誰最有可能被一句話撩到整晚睡不著？",
    "誰最有可能在派對玩真心話時爆出最大秘密？",
    "誰最有可能做過最衝動的浪漫決定？",
    "誰最有可能把曖昧對象的訊息拿給朋友逐字分析？",
    "誰最有可能有過不能公開說的心動對象？",
    "誰最有可能在感情裡明知故犯，還說下次不會？",
    "誰最有可能明明只是朋友，卻對對方好得像在交往？",
    "誰最有可能因為對方回訊息的速度，決定自己今天的心情？",
    "誰最有可能偷偷記住喜歡的人隨口說過的小事？",
    "誰最有可能在喜歡的人面前突然變得不會說話？",
    "誰最有可能明明想約對方，卻一直等對方先開口？",
    "誰最有可能因為一個眼神，就開始幻想兩人的未來？",
    "誰最有可能把朋友介紹的對象，最後真的交往起來？",
    "誰最有可能在曖昧時期就開始想像婚禮？",
    "誰最有可能明明不喜歡對方，卻很享受被追求的感覺？",
    "誰最有可能為了見喜歡的人，特地打扮得比平常好看？",
    "誰最有可能在聚會結束後，最期待收到某個人的訊息？",
    "誰最有可能把對方的一句晚安反覆看好幾次？",
    "誰最有可能先告白，卻在告白前緊張到想取消？",
    "誰最有可能喜歡上一個原本完全不是自己理想型的人？",
    "誰最有可能在朋友面前說沒感覺，私下卻一直偷看對方？",
    "誰最有可能因為對方的一個小舉動，就心動一整天？",
    "誰最有可能在曖昧對象面前，故意表現得自己很受歡迎？",
    "誰最有可能把喜歡的人介紹給朋友，卻反而被朋友先看上？",
    "誰最有可能在分手後，還記得對方所有喜歡吃的東西？",
    "誰最有可能在戀愛中變得非常黏人，卻不承認？",
    "誰最有可能跟朋友說自己不暈，結果暈得最深？",
    "誰最有可能因為對方一句「到家跟我說」，就覺得自己被愛了？",
    "誰最有可能在第一次約會前，準備好好幾套備用穿搭？",
    "誰最有可能在喜歡的人面前，故意講一些很冷的笑話？",
    "誰最有可能在曖昧還沒開始前，就先吃起醋來？",
    "誰最有可能跟前任見面後，突然發現自己好像還有感覺？",
    "誰最有可能在感情裡主動很多，卻又希望對方更主動？",
    "誰最有可能因為一首歌，突然想起某個曾經喜歡的人？",
    "誰最有可能在朋友的婚禮上，突然很想談戀愛？",
    "誰最有可能明明有機會告白，卻因為怕失去現在的關係而退縮？"
  ]
} as const;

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
  const [selectedDeck, setSelectedDeck] = useState<"light" | "spicy">("light");
  const [playerId, setPlayerId] = useState("");
  const [room, setRoom] = useState<RoomState | null>(null);
  const [notice, setNotice] = useState("建立房間後，分享代碼給朋友，就能從不同裝置加入。");
  const [busy, setBusy] = useState(false);

  const questionIndex = room?.state.question_index ?? 0;
  const prompts = questionDecks[room?.state.question_deck ?? selectedDeck];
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
    const raw = window.localStorage.getItem("most-likely-player-session");
    if (!raw) return;
    try {
      const saved = JSON.parse(raw) as { roomCode?: string; playerId?: string; name?: string };
      if (!saved.roomCode || !saved.playerId) throw new Error("invalid session");
      setHost(saved.name ?? "");
      setRoomCode(saved.roomCode);
      setPlayerId(saved.playerId);
      setStage("room");
      void refresh(saved.roomCode, saved.playerId).catch(error => {
        if (definitiveMostLikelyRoomEnd(error)) {
          window.localStorage.removeItem("most-likely-player-session");
          setRoom(null); setRoomCode(""); setPlayerId(""); setStage("setup");
          setNotice("上次的房間已結束或你的連線資格已失效，請重新加入。");
        } else {
          setNotice("連線暫時中斷，已保留房間資料；重新連線後會自動恢復。");
        }
      });
    } catch {
      window.localStorage.removeItem("most-likely-player-session");
    }
  }, [refresh]);

  useEffect(() => {
    if (!roomCode || !playerId) return;
    let active = true;
    const poll = async () => {
      try {
        const { data, error } = await getSupabase().rpc("get_party_room_state", {
          p_room_code: roomCode,
          p_player_id: playerId,
        });
        if (error && active) {
          if (definitiveMostLikelyRoomEnd(error)) {
            window.localStorage.removeItem("most-likely-player-session");
            setRoom(null); setRoomCode(""); setPlayerId(""); setStage("setup");
            setNotice("房主已結束房間，已返回遊戲入口。");
            return;
          }
          setNotice(error.message);
        }
        if (!error && active) setRoom(data as RoomState);
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "同步失敗。");
      }
    };
    void poll();
    let heartbeatInFlight = false;
    const heartbeat = async () => {
      if (heartbeatInFlight) return;
      heartbeatInFlight = true;
      try {
        const { data, error } = await getSupabase().rpc("touch_party_game_player", {
          p_room_code: roomCode, p_game_slug: "most-likely", p_player_id: playerId,
        });
        if (error) throw error;
        if (data === false) {
          try {
            const { error: verifyError } = await getSupabase().rpc("get_party_room_state", {
              p_room_code: roomCode, p_player_id: playerId,
            });
            if (verifyError) throw verifyError;
          } catch (verifyError) {
            if (active && definitiveMostLikelyRoomEnd(verifyError)) {
              window.localStorage.removeItem("most-likely-player-session");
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
    const timer = window.setInterval(poll, 1800);
    const heartbeatTimer = window.setInterval(() => void heartbeat(), 15000);
    return () => { active = false; window.clearInterval(timer); window.clearInterval(heartbeatTimer); };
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
      if (mode === "create") {
        const { error: deckError } = await getSupabase().rpc("set_most_likely_deck", { p_room_code: result.room_code, p_player_id: result.player_id, p_deck_id: selectedDeck });
        if (deckError) throw deckError;
      }
      setRoomCode(result.room_code);
      setPlayerId(result.player_id);
      window.localStorage.setItem("most-likely-player-session", JSON.stringify({ roomCode: result.room_code, playerId: result.player_id, name }));
      setStage("room");
      setNotice(mode === "create" ? "房間已建立，等待朋友加入。" : "成功加入房間！");
      await refresh(result.room_code, result.player_id);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "操作失敗，請再試一次。");
    } finally {
      setBusy(false);
    }
  }

  async function toggleReady() {\n    if (!room || !roomCode || !playerId || busy) return;\n    const me = room.players.find(p => p.id === playerId); if (!me) return;\n    setBusy(true);\n    try { const { data, error } = await getSupabase().rpc("set_party_game_player_ready", { p_room_code: roomCode, p_game_slug: "most-likely", p_player_id: playerId, p_is_ready: !me.is_ready }); if (error) throw error; if (data !== true) throw new Error("準備狀態更新失敗，請重新整理。"); await refresh(roomCode, playerId); }\n    catch (error) { setNotice(error instanceof Error ? error.message : "準備狀態更新失敗。"); } finally { setBusy(false); }\n  }\n\n  function confirmReadyStart() { const pending = room?.players.filter(p => !p.is_ready).length ?? 0; return pending === 0 || window.confirm(`目前有 ${pending} 位玩家尚未準備，仍要開始嗎？`); }\n\n  async function kickPlayer(targetPlayerId: string, targetName: string) {
    if (!room?.is_host || !roomCode || !playerId || busy) return;
    if (!window.confirm(`確定要將「${targetName}」移出房間嗎？`)) return;
    setBusy(true);
    try {
      const { data, error } = await getSupabase().rpc("kick_party_game_player", {
        p_room_code: roomCode, p_game_slug: "most-likely",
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
        p_room_code: roomCode, p_game_slug: "most-likely", p_player_id: playerId,
      });
      if (error) throw error;
      if (data !== true) throw new Error("房間已結束或離房操作未獲伺服器確認。");
      window.localStorage.removeItem("most-likely-player-session");
      setRoom(null); setRoomCode(""); setPlayerId(""); setStage("setup");
      setNotice("已離開房間。");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "離開房間失敗，請重試。");
    } finally { setBusy(false); }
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
        <h1>誰最有可能？</h1>
        <p className="game-intro">丟出一個問題，選出你心中最符合的那個人。</p>
        <section className="how-to-panel"><h2>遊戲怎麼玩？</h2><p>每回合會出現一個「誰最有可能……？」的題目，所有玩家各自選出一位最符合的人。投票期間彼此看不到選擇，房主公布結果後，就能一起看誰拿到最多票。</p><div className="how-to-grid"><div><strong>👥 遊玩人數</strong><span>2–20 人；建議 4–8 人</span></div><div><strong>🗳️ 遊戲方式</strong><span>每人每題投 1 票，可投給自己</span></div><div><strong>🏁 回合結算</strong><span>最高票者成為本題主角；同票並列</span></div><div><strong>🎮 遊戲流程</strong><span>加入房間 → 看題目 → 匿名投票 → 公布結果 → 下一題</span></div></div></section>
        <div className="game-panel">
          {stage === "setup" && <>
            <div className="step-label">01 — 建立或加入遊戲</div>
            <h2>先取個暱稱吧。</h2>
            <p>建立房間後，把六位數代碼分享給朋友。</p>
            <label htmlFor="host-name">你的暱稱</label>
            <input id="host-name" value={host} onChange={e => setHost(e.target.value)} placeholder="例如：阿明" maxLength={20}/>
            <label htmlFor="max-players">房間人數上限</label><select id="max-players" value={maxPlayers} onChange={e => setMaxPlayers(Number(e.target.value))}>{Array.from({length:19},(_,i)=>i+2).map(n=><option key={n} value={n}>{n} 人</option>)}</select><small className="field-hint">你可以依照今晚的人數設定，最多 20 人。</small><label htmlFor="question-deck">選擇題庫</label><select id="question-deck" value={selectedDeck} onChange={e => setSelectedDeck(e.target.value as "light" | "spicy")}><option value="light">題庫一｜荒謬派對（A+B）</option><option value="spicy">題庫二｜微醺戀愛（B+C）</option></select><small className="field-hint">{selectedDeck === "light" ? "荒謬腦洞、脫序情境與朋友互相吐槽。" : "曖昧、心動、吃醋與戀愛日常，微甜不成人。"}</small><details className="question-preview"><summary>先看看這套題庫（{questionDecks[selectedDeck].length} 題）</summary><ol>{questionDecks[selectedDeck].map((q, i) => <li key={i}>{q}</li>)}</ol></details><button className="game-primary" disabled={busy} onClick={() => enterRoom("create")}>建立房間 <span>↗</span></button>
            <div className="or-line"><span>或</span></div>
            <label htmlFor="join-code">輸入朋友的房間代碼</label>
            <div className="join-row"><input id="join-code" value={joinCode} onChange={e => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))} placeholder="六位數代碼" maxLength={6}/><button className="game-secondary" disabled={busy} onClick={() => enterRoom("join")}>加入</button></div>
          </>}
          {stage === "room" && room && <>
            <div className="step-label">02 — {room.phase === "setup" ? "等待玩家加入" : room.phase === "vote" ? "匿名投票" : "本題結果"} · ROUND {room.round_number}</div>
            <h2>{room.phase === "setup" ? "房間準備好了。" : room.phase === "vote" ? "選出你心中的人。" : "投票結果揭曉。"}</h2>
            <div className="room-code"><small>ROOM CODE</small><strong>{room.room_code}</strong><span>分享給朋友加入</span></div>
            <div className="player-heading"><strong>玩家名單</strong><span>{room.players.length} / {room.max_players} 人</span></div>
            <div className="player-list">{room.players.map(p => <div className="player-chip" key={p.id}><span>{p.name}</span>{p.is_host && <small>房主</small>}<small>{p.is_ready ? "已準備" : "尚未準備"}</small>{room.is_host && !p.is_host && <button type="button" className="game-text-button" disabled={busy} onClick={() => void kickPlayer(p.id, p.name)}>移除</button>}</div>)}</div>
            <button className="game-secondary" disabled={busy} onClick={() => void leaveRoom()}>離開房間</button>\n            {room.phase === "setup" && <button className="game-secondary" disabled={busy} onClick={() => void toggleReady()}>{room.players.find(p => p.id === playerId)?.is_ready ? "取消準備" : "我準備好了"}</button>}
            {room.phase === "setup" && room.is_host && <button className="game-primary" disabled={busy || room.players.length < 2} onClick={() => { if (confirmReadyStart()) void runAction("start_party_game", {}, "遊戲開始！"); }}>開始遊戲 <span>↗</span></button>}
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
