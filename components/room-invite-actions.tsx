"use client";

import { useEffect, useState } from "react";

export default function RoomInviteActions({ roomCode, onNotice }: { roomCode: string; onNotice?: (message: string) => void }) {
  const [shareBusy, setShareBusy] = useState(false);
  const [visibleInviteUrl, setVisibleInviteUrl] = useState("");

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("room", roomCode);
    setVisibleInviteUrl(url.toString());
  }, [roomCode]);

  function inviteUrl() {
    const url = new URL(window.location.href);
    url.searchParams.set("room", roomCode);
    return url.toString();
  }

  async function copy(value: string, message: string) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const field = document.createElement("textarea");
        field.value = value;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        const copied = document.execCommand("copy");
        field.remove();
        if (!copied) throw new Error("複製失敗，請手動複製邀請資訊。");
      }
      onNotice?.(message);
    } catch (error) {
      onNotice?.(error instanceof Error ? error.message : "複製失敗，請稍後再試。");
    }
  }

  async function share() {
    if (shareBusy) return;
    setShareBusy(true);
    const url = inviteUrl();
    try {
      if (navigator.share) {
        await navigator.share({ title: "加入 PARTY GAME CLUB 房間", text: `使用房間代碼 ${roomCode} 加入遊戲。`, url });
        onNotice?.("邀請連結已開啟分享。");
      } else {
        await copy(url, "此裝置不支援原生分享，已複製邀請連結。");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      await copy(url, "分享未能開啟，已改為複製邀請連結。");
    } finally {
      setShareBusy(false);
    }
  }

  return (
    <section className="room-invite-card" aria-label="房間邀請資訊">
      <div className="room-invite-code">
        <div><small>ROOM CODE · 房間代碼</small><strong>{roomCode}</strong></div>
        <button type="button" className="game-secondary room-copy-button" onClick={() => void copy(roomCode, "房間代碼已複製。")}>複製代碼</button>
      </div>
      <div className="room-invite-link">
        <span>邀請朋友加入</span>
        <code className="room-invite-url">{visibleInviteUrl || "正在產生邀請連結…"}</code>
        <div className="room-invite-actions">
          <button type="button" className="game-secondary" onClick={() => void copy(inviteUrl(), "邀請連結已複製。")}>複製連結</button>
          <button type="button" className="game-primary" disabled={shareBusy} onClick={() => void share()}>{shareBusy ? "準備分享…" : "分享給朋友"}</button>
        </div>
      </div>
    </section>
  );
}
