# Game 03 — 命運轉盤｜FATE WHEEL

## Confirmed modes

### Mode A — 系統獎勵／懲罰轉盤
- 系統內建 10 個結果。
- 內容混合獎勵、懲罰與趣味挑戰。
- 玩家進入後可直接旋轉，不需要主持人先編輯選項。

### Mode B — 主持人自訂轉盤
- 主持人選擇選項總數，範圍為 5 至 20 格。
- 每格可自行輸入文字。
- 提供系統建議選項，可點選加入，再自行編輯。
- 未填滿選項前不可開始旋轉；選項不可為空白。
- 主持人可重新編輯並開始下一輪。

## Initial suggested items
- 唱一段副歌
- 模仿一種動物
- 指定一人接受稱讚
- 全員一起拍手三次
- 分享一個糗事
- 做十秒鐘舞蹈
- 選一人猜拳
- 下一輪優先旋轉
- 喝一口飲料（可自行替換為無酒精飲品）
- 安全跳過一次

## Shared interaction
1. 選擇模式。
2. 系統模式直接載入 10 個預設結果；自訂模式先選 5–20 格並填入選項。
3. 旋轉時顯示動畫，結束後公布唯一結果。
4. 顯示本輪結果，主持人可開始下一輪或回到設定。

## Technical and safety notes
- 隨機結果由伺服器端產生，避免客戶端自行指定結果。
- 自訂內容須限制長度、清理顯示內容並防止空白項目。
- 多人房間同步、主持人權限、重連與結果持久化需在下一階段接上既有房間架構。
- 不預設要求玩家飲酒；任何懲罰都應可替換或跳過。

## Implementation status
- [x] Two modes and option-count range confirmed by user.
- [x] Initial system wheel content defined.
- [ ] Interactive wheel UI.
- [ ] Realtime multiplayer room synchronization.
- [ ] Server-side random draw and host permissions.
- [ ] Cross-device and acceptance testing.
- [ ] Production deployment.
