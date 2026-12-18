# Hevy Labs — 規則重點與專案方向（2026-12-18 查證）

來源：
- 規則 https://www.hevyapp.com/labs/rules/
- 開發者入口 https://developers.hevy.com/labs
- 認證文件 https://developers.hevy.com/authentication

## 規則重點

- 期間：2026-12-16 開賽，截止 2027-01-16 23:59 PST
  = 台北 2027-01-17 15:59。贏家 2027-01-20 公布
- 資格：18 歲以上、全球開放（法律禁止地區除外）、個人或團隊
- **比賽期間不需 Hevy Pro** 就能建 integration（個人 API key 平常要 Pro，
  但送件走 OAuth，不受影響）
- 做法：在 Developer Portal 建 OAuth app，用 Hevy API 做專案；
  app 未審核前可連 10 個帳號測試，評審用自己的帳號測
- 每個專案只能選一個主分類；開發者帳號目前只能建一個 app
- 送件：官方 Typeform 表單，要 live link 或安裝方式、repo、三張截圖、
  測試說明；送件後改版不計入評審
- AI 明文允許：可用 Claude/ChatGPT/Cursor 輔助開發；但不可用使用者
  資料訓練模型、不可賣資料
- 獎金：總池 €11,000，單一專案最多拿三個獎、上限 €5,000
  - Best Data Visualization €1,000 + Runner-Up €500
  - Best Utility €1,000 + Runner-Up €500
  - Best Niche Solution €1,000
  - Funniest Idea €1,000
  - Best Insight €1,000
  - Best AI & Agents Project €1,000
  - Community Choice €1,500（連接帳號數最多，流量型，Ivan 沒流量不拚）
  - Staff Favorite €2,500（所有合格作品自動參選）
- 付款：歐元國際電匯，驗證資格與稅務/銀行資料後 30 天內；
  西班牙預扣稅由主辦方另外負擔，獎金是淨額；可能要稅務居民證明，
  60 天內要交文件。台灣收款路線成立，文件門檻是得獎後才處理
- 作品歸參賽者所有；推廣非強制，不需既有粉絲

## API 重點

- Base https://api.hevyapp.com，OAuth bearer token 1 小時效期，
  refresh token 單次使用會輪換
- Scopes 分 read/modify × workout/routine/exercise/body-measurement，
  加 read-profile；webhook 在使用者存新 workout 時觸發（HMAC 簽名）
- 主要端點：GET /v1/workouts（pageSize 上限 10）、
  /v1/exercise_history/{id}、/v1/routines、/v1/exercise_templates、
  /v1/body_measurements、/v1/user/info；寫入 POST/PUT workouts 與 routines

## 專案方向：Deload Signal（主攻 Best AI & Agents）

理由：該分類評審標準明寫「超越把 Hevy 接上聊天、要實用、秀推理、
讓使用者掌控帳號變更」，正好對應三個設計支柱；同時自動參選
Staff Favorite €2,500，不靠流量。

功能：
1. OAuth 連接（read-workout/routine/exercise 先行，modify-routine
   在使用者開啟寫回時才要）
2. 訊號計算：週噸位趨勢、ACWR 負荷比、e1RM 停滯偵測、肌群荒廢天數
3. Agent 簡報：每條結論附數字證據與下一步建議
4. 課表調整以 diff 呈現，使用者核准才 PUT 寫回
5. Mock demo 模式：沒資料的評審也能看完整流程，截圖也靠它

備選方向（若 Ivan 不喜歡）：Best Insight 版同核心換包裝；
Funniest Idea 需要幽默題材，風險高不建議。

## Baseline 狀態

- ~/workspace/hevy-labs/：analytics 核心、API client、agent 簡報、
  mock 資料、demo、4 個測試全過
- 未註冊、未建 OAuth app、未送件

## 下一步（需 Ivan 核准後才動）

1. Ivan 建 Hevy 帳號並在 Developer Portal 建 OAuth app（他登入操作）
2. 前端頁面 + 部署 live link（Muse 做）
3. 三張截圖 + Typeform 送件文案（Muse 準備，Ivan 送出）
4. 截止前一週完成，留審核緩衝
