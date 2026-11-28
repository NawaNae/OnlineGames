# 桌遊方舟 Tabletop P2P Hub

免註冊、純靜態、支援 **WebRTC P2P 點對點連線** 的網頁桌遊大廳，直接部署於 **GitHub Pages (`github.io`)** 即可與朋友開啟連結開玩。

## 特色亮點
- **免註冊共用身分**：自動產生並於本機持久化訪客 ID、暱稱與頭像，跨導覽頁、所有遊戲與 P2P 房間即時同步。
- **統一設計語言與雙主題系統**：
  - 風格切換：**真實擬物風 (`tactile`)** / **簡潔現代風 (`minimal`)**
  - 明暗模式：**跟隨系統 (`auto`)** / **亮色 (`light`)** / **暗色 (`dark`)**
- **單頁動態按需載入**：採用 Hash Router (`#/`, `#/game/<id>`) 與原生 ES Module `import()` 延遲載入，進入哪款遊戲才載入該遊戲模組，100% 相容 GitHub Pages 子路徑。
- **四種對戰與 P2P 連線模式**：
  1. **同機雙人 (`LocalTransport`)**：開頁即玩，免設定。
  2. **快速房號 (`PeerRoomTransport`)**：產生 6 碼房號與一鍵分享邀請連結 (`#/game/<id>?room=XXXXXX`)，自動完成 WebRTC 配對。
  3. **免伺服器 WebRTC (`WebRTCManualTransport`)**：純原生 `RTCPeerConnection` + 公開 STUN，複製 Offer/Answer 代碼即可跨網直連，不依賴任何第三方信令伺服器。
  4. **同機分頁 (`BroadcastTransport`)**：同瀏覽器開兩個分頁輸入同代號即可秒連測試多人同步。
- **內建五款完整規則棋類**：
  - **中國象棋 (Xiangqi)**：9×10 標準規則、蹩馬腿、塞象眼、炮打隔山、王不見王、將死／困斃判定。
  - **台灣暗棋 (Banqi)**：4×8 亂數種子同步、首翻定色、兵吃帥、隔子炮擊。
  - **陸軍棋 (Junqi)**：5×12 鐵路公路行營大本營、自訂交換佈陣、P2P 戰爭迷霧、工兵鐵路轉彎與排雷、炸彈同歸於盡、司令陣亡亮軍旗。
  - **西洋棋 (Chess)**：8×8 王車易位、吃過路兵、兵升變選擇、將軍／將殺／逼和判定。
  - **圍棋 (Go)**：9/13/19 路切換、提子、禁著點自殺檢查、打劫禁手、雙虛手自動數子算目（含 6.5 貼目）。

## 軟體工程與 MVC 架構
詳見 [`AGENTS.md`](./AGENTS.md)。

```text
src/
├── core/        # EventBus, UserProfileModel, ThemeModel, Router, BaseGameModel, GameSessionController, prng
│   └── network/ # Protocol, Transport, Local / Broadcast / WebRTCManual / PeerRoom
├── portal/      # PortalModel, PortalView, PortalController（搜尋與分類）
├── ui/          # RoomView, Toast（共用房間外殼、玩家卡、P2P 面板、聊天室）
└── games/       # registry.js（註冊與動態載入）+ xiangqi / banqi / junqi / chess / go
```

## 本機開發與 TDD 測試

需要 Node.js 20+（零外部 npm 依賴）：

```bash
# 執行全部 TDD 單元測試（核心 + 5 款遊戲規則）
npm test

# 啟動本機靜態伺服器（http://127.0.0.1:4173）
npm run dev
```

## 擴充新遊戲（3 步驟）
1. 新增 `src/games/<id>/<Name>Model.js`（繼承 `BaseGameModel`）、`<Name>View.js` 與 `index.js`。
2. 於 `tests/games/<id>.test.js` 補上規則單元測試並執行 `npm test`。
3. 於 `src/games/registry.js` 新增一筆遊戲註冊資訊與 `load: () => import('./<id>/index.js')`。

## 部署到 GitHub Pages
將本目錄推送至 GitHub Repository，於 **Settings → Pages → Source** 選擇 `Deploy from a branch`（`main` 分支 `/ (root)`）即可上線，無需任何建置流程。
