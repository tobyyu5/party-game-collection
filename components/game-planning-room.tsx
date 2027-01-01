"use client";

import { PartyGameRoomProvider, usePartyGameRoom } from "@/components/party-game-room";

function PlanningRoomNotice({ title }: { title: string }) {
  const room = usePartyGameRoom();
  if (!room.snapshot) return null;
  return (
    <section className="game-panel">
      <div className="step-label">GAME SETUP · 玩法設定</div>
      <h2>{title} 的玩法仍在確認中</h2>
      <p>房間與邀請流程已可使用。正式遊戲設定、開始條件及玩法細節，會在規則確認後補上；目前不會讓房主誤觸開始一場尚未完成的遊戲。</p>
      <p className="game-notice">目前可先測試：房間代碼複製、邀請連結分享、朋友加入及玩家名單同步。</p>
    </section>
  );
}

export default function GamePlanningRoom({ gameSlug, title, maxPlayers = 20 }: { gameSlug: string; title: string; maxPlayers?: number }) {
  return (
    <PartyGameRoomProvider gameSlug={gameSlug} maxPlayers={maxPlayers}>
      <PlanningRoomNotice title={title} />
    </PartyGameRoomProvider>
  );
}
