# Stage 3: Judge-Level Red-Team Audit & High-Differentiation Upgrade — OrbitGate

> **Audit Lens**: Top-5 Finalist Stellar Hacks: Full Orbit Judge Critique  
> **Release Status**: **FEATURE-LOCKED FINAL VERSION** (Ready for Phase 4 Live Demo Video Recording)  
> **Deployed Contract ID**: `CBLUX7PWUQPSZZ6U3ZIDWD2JVOREZENMUGHMM6FJS54FHQKPKTVVBGRX` (Stellar Testnet, Protocol 30)

---

## 1. 四維度評審級紅隊體檢（Red-Team Critique of Stage 2）

以「決賽前 5 名殘酷評審」視角對比同場 Stellar x402 / Soroban 競品，針對第二階段成品進行四維度體檢並找出最高槓桿突破點：

| 紅隊維度 | 第二階段潛在扣分點 | 第三階段鎖定之高區隔升級 |
|---|---|---|
| **1. 視覺說服力（5 秒看圖秒懂）** | 協定管線為 4 張靜態步驟卡片；API 解鎖後直接輸出大段 `<pre>JSON</pre>`；政策設定為冰冷純文字輸入框 | ① 升級為 **互動式 SVG 軌道金流防火牆拓撲圖（`OrbitalTopologySvg`）**（動態封包、金庫餘額環形儀表、中央 4 燈 Soroban 閘門、上方合法結算軌 vs. 下方惡意反彈軌）<br>② 升級 **結構化情報視覺卡片（`UnlockedPayloadCard`）**（FX 流動性卡片、KYB 圓形風險儀表＋4 大制裁名單勾選、RWA Yield APY 橫條圖，並保留可展開原始 JSON） |
| **2. 主動探索與反事實價值** | 修改政策前無法預知哪些 API 會受影響；缺乏「若無 OrbitGate 會損失多少」的強烈對比 | ③ 升級 **視覺化政策滑桿＋即時安全區間尺規（Safe-Zone Impact Ruler）＋一鍵情境預設檔（Strict / Balanced / High-Vol）**，拖曳即預覽 `PASS` / `BLOCK #7` / `BLOCK #9`<br>④ 加入 **Counterfactual Protection 反事實損失橫幅**（明示無保護會損失 500+ XLM vs. OrbitGate 實損 `0.00 XLM`） |
| **3. 輸入零摩擦與本機隱私** | 僅能按預設 API 按鈕，無法測試自訂對象或匯入團隊既定政策設定檔 | ⑤ 新增 **本機瀏覽器 Policy JSON 匯入／匯出**（零上傳伺服器、純瀏覽器解析）與 **Custom x402 Invoice Probe**（可輸入任意 XLM 金額與任意 Stellar `G...` 收款地址直接實測 Soroban 合約） |
| **4. 受眾與主題覆蓋度** | 偏重開發者視角，對企業財務／稽核人員的報表匯出與任務進度敘事尚有加強空間 | ⑥ 新增 **4 步視覺任務時間軸（Mission Storyboard）** 與 **Accounting CSV 匯出**（與 Audit JSON 並列），完整覆蓋 AI 開發者、財務合規團隊與評審驗證三類角色 |

---

## 2. 本次一次性實作清單（100% 真實數據、零假資料）

1. **`src/components/OrbitalTopologySvg.tsx`**：即時連動的向量 SVG 軌道防火牆拓撲圖——直接綁定鏈上 `VaultState` 與 `ExecutionTrace`，顯示金庫餘額環形水位、4 顆即時合約護欄燈（`Per-Call Cap` / `Window Cap` / `Allowlist & Replay` / `Kill-Switch`）、合規結算綠軌光點，以及紅隊攻擊撞擊閘門後的紅色 `X` 彈開狀態與累計攔截金額。
2. **`src/components/UnlockedPayloadCard.tsx`**：將 HTTP 200 OK 解鎖資料依端點渲染為高可讀金融視覺卡片（FX 報價深度卡、KYB 6/100 風險環＋4 大制裁清單認證、RWA APY 比較橫條），同時保留 `<details>` 原始 JSON 與 RPC 驗證憑證檢視。
3. **`src/components/PolicyControlRail.tsx`**：
   - 滑桿式 `Max per API call`（`0.25–5.00 XLM`）、`Rolling window budget`（`1–40 XLM`）與人類可讀 `Window duration`（如 `720 ledgers ≈ 1.0 hr`）。
   - **Live Safe-Zone Impact Ruler**：上鏈前即預覽每個 API 端點的 `PASS` / `BLOCK #7` / `BLOCK #9` 狀態。
   - **1-Click Presets**（`Strict 0.80` / `Balanced 2.00` / `High-Vol 5.00`）、**本機 Policy JSON Import/Export** 與 **觸覺式 Emergency Circuit Breaker 撥桿開關**。
4. **`src/components/OrbitGateConsole.tsx` & `src/components/ReceiptLedgerAndAnalytics.tsx`**：
   - **4-Step Visual Mission Storyboard**：一鍵執行 4 步實鏈任務（FX `0.50` → KYB `1.00` → Yield `0.75` → Rogue `500 XLM`），即時亮燈回報耗時、Ledger 序號或 Soroban 攔截碼。
   - **Custom x402 Invoice Probe**：可自由輸入任意金額與 `G...` 地址實測真實合約。
   - **Counterfactual Protection Callout** ＋ **Export CSV / Export JSON** 雙格式財務稽核匯出。

---

## 3. 第三階段實機覆測結果（真實 Stellar Testnet · Vault #4）

重新通過 `tsc --noEmit`、`eslint src`、`vitest run`（7/7）、`cargo test`（7/7）與 `next build`（0 錯誤、0 警告）後，於正式伺服器 `http://localhost:3000` 執行完整實機瀏覽器端對端覆測，**6/6 項全數通過、0 Console Errors、375px 手機零水平溢位**：

| 測試項目 | 實鏈結果與 Stellar Testnet 驗證憑證 |
|---|---|
| **建立 Vault #4（50.00 XLM 託管）** | ✅ Tx [`1186404b...24391a`](https://stellar.expert/explorer/testnet/tx/1186404bbeba35a48ebf257510d4d560e60cc7c1f16652fe49dd53660f24391a) |
| **4 步自動任務 — Step 1 FX Oracle (`0.50 XLM`, 7.4s)** | ✅ Settled Ledger `#6465767` · Tx [`a007ee83...ba4474`](https://stellar.expert/explorer/testnet/tx/a007ee83d70cf38752359f364bae1de9bc08759ea82517ccce002c7e72ba4474) |
| **4 步自動任務 — Step 2 Sanctions KYB (`1.00 XLM`, 4.1s)** | ✅ Settled Ledger `#6465768` · Tx [`dbfdfc53...5a7113`](https://stellar.expert/explorer/testnet/tx/dbfdfc5349d3c07df0f3b941453d5d025db194367da2d3941c388c0e3e5a7113) |
| **4 步自動任務 — Step 3 Yield Radar (`0.75 XLM`, 2.6s)** | ✅ Settled Ledger `#6465769` · Tx [`433e543b...9183f8`](https://stellar.expert/explorer/testnet/tx/433e543b7992ae735761b5b44db6004a24a09137b7905322d8f451746a9183f8) |
| **4 步自動任務 — Step 4 Rogue Drain (`500 XLM`)** | ✅ Soroban VM 實鏈攔截 `#7 ExceedsPerCallCap`，`0.00 XLM` 流出，反事實橫幅與圖表同步顯示 `500.00 XLM` Protected |
| **視覺情報卡片驗證（獨立呼叫 KYB `1.00 XLM`）** | ✅ Tx [`4caa3de3...aa7f9d`](https://stellar.expert/explorer/testnet/tx/4caa3de322f8bbafb9b8b8025906f127cf3cd38dce67bff1db6c69c0cbaa7f9d)（Ledger `#6465773`），正確渲染 Risk Score `6/100 · CLEAR` 環形儀表與 4 項制裁清單核可，可折疊展開原始 JSON |
| **本機檔案匯入 (`sample-policy.json`) → 安全尺規 → 上鏈收緊政策 → 實證攔截** | ✅ 匯入後滑桿自動調為 `0.80 XLM / call`、尺規即時預警 `KYB 1.00 -> BLOCK #7`；點擊上鏈確認 `update_policy` Tx [`406b0cb0...ce4eef`](https://stellar.expert/explorer/testnet/tx/406b0cb0a94d99ee43e445ddff5dba12ad7ab1ccb85d1a93b30562221fce4eef)；再次呼叫 KYB 立即遭 Soroban VM 以 `#7 ExceedsPerCallCap` 攔截！ |
| **CSV/JSON 匯出、DevKit 排版與 375px 手機 RWD** | ✅ Export CSV / Export JSON 均啟用；DevKit Copy 按鈕位於標題列零遮擋；375×812 手機版 `width: 360px` 零水平溢位、SVG 與滑桿清晰可讀 |

---

## 4. 冠軍級加碼升級（Grand-Prize Knockout Additions）

為進一步對齊 Stellar Development Foundation 評審對 **Working Product（30 分）＋ Innovation（25 分）＋ Market Fit（25 分）** 的最高期待，於鎖定前一次加碼完成 4 項高含金量升級並實鏈驗收通過：

1. **公開免等待鏈上金庫稽核器（`/?vault=<id>` + `/api/vault/[id]`）**：支援直接開啟任意已存在於 Stellar Testnet 的金庫（如 `/?vault=4`），1 秒內直讀 Soroban 持久儲存、鏈上收據與真實 `getEvents` 合約事件並可一鍵分享稽核網址（`Share Audit`），大幅降低評審與企業財務查驗門檻。
2. **即時 Soroban RPC 合約事件串流 ＋ 6 大不變量防禦計分板（`SecurityScorecardAndEvents.tsx`）**：直接解碼並呈現鏈上 `#[contractevent]`（`vault_created`、`policy_updated`、`x402_paid`、`vault_freeze_toggled`）及 Stellar Expert 連結；同時追蹤 `#7`、`#8`、`#9`、`#10`、`#2`、`#4` 六大合約安全不變量的實鏈驗證進度。
3. **3 組可切換實鏈 Agent 任務劇本（含 `#8 ExceedsWindowBudget` 失控迴圈實測）**：
   - `1. Treasury Audit`（FX → KYB → Yield → 500 XLM 惡意抽乾）
   - `2. Runaway Loop (#8)`（自動收緊窗口預算並連續發射迴圈請求，實鏈證明第 3 次呼叫遭 Soroban VM `#8 ExceedsWindowBudget` 強制熔斷！）
   - `3. Security Pen-Test`（連續實測 `#7`、`#9`、`#10`、`#2` 四大攻擊向量並點亮計分板）
4. **可點擊直接操作軌道拓撲圖 ＋ 3 格 HTTP 402 ↔ Soroban 原始封包檢視器**：點擊 SVG 圖上 `Approved x402 APIs` 或 `Deflected Threats` 節點即可直接發起實鏈測試；點擊 `Inspect HTTP 402 Wire` 免開 DevTools 即同框檢視 `Frame 1 HTTP 402` → `Frame 2 Soroban VM` → `Frame 3 HTTP 200 / RPC Verify`。

### 冠軍級加碼實機驗收紀錄（Vault #4 公開稽核 ＋ Vault #5 實鏈壓測）
- **公開稽核 `/?vault=4`**：免錢包即時載入 `46.75 XLM` 餘額、4 筆已結算收據與 6 筆真實 Soroban RPC 合約事件（Ledger `#6465763`–`#6465777`）。
- **Vault #5 建庫 (`create_vault`)**：[`74534355...19bd33`](https://stellar.expert/explorer/testnet/tx/7453435543289358f4cbb014fb93b5783d0c2832a15c6284cb29b9c68b19bd33)
- **Mission 2 — Runaway Loop (`#8 ExceedsWindowBudget`)**：
  - 上鏈收緊窗口預算至 `2.00 XLM`：[`903964b1...536ee5`](https://stellar.expert/explorer/testnet/tx/903964b141d279ea6278f4f05380b5d0833f36d000831f2b9bc0547e4b536ee5)
  - Loop #1 (`1.00 XLM`, 4.2s)：[`3c12f3bb...5362c9`](https://stellar.expert/explorer/testnet/tx/3c12f3bb91146580b30fa46aaf656b5ae952c2a9869cd0c27bc0032e9c5362c9)
  - Loop #2 (`1.00 XLM`, 4.4s)：[`ee87dbf4...89f2de`](https://stellar.expert/explorer/testnet/tx/ee87dbf49e16a8eb4cfee75473b113ff166aea4348bbe49cc3c7cc2d6689f2de)
  - Loop #3 (`1.00 XLM`)：✅ 遭 Soroban VM 實鏈攔截 `#8 ExceedsWindowBudget`！
- **Mission 3 — Security Pen-Test**：連續攔截 `#7` / `#9` / `#10` / `#2`，防禦計分板即時達成 `5/6 Proven Live`（搭配凍結開關即滿格 `6/6`），3 格 HTTP 402 Wire 檢視器與 `375×812` 手機版均無誤無溢位。

---

## 5. 功能停損點宣告（Feature Freeze Declaration）

考量第四階段展示影片黃金時長為 **90–120 秒**，畫面資訊密度與說服力已達最佳平衡：
- 首屏一鍵建庫（10 秒）→ 互動 SVG 軌道防火牆拓撲＋4 步實鏈自動任務（35 秒）→ 視覺情報卡片＋Stellar Expert 實鏈查驗（15 秒）→ 滑桿安全尺規上鏈收緊政策／紅隊攔截／緊急熔斷開關（30 秒）→ 開發者 cURL 與 CSV/JSON 稽核匯出收尾（15 秒）。
- **正式宣告功能鎖定（Feature Frozen）**：不再新增會增加認知負擔或破壞版面呼吸感的雞肋元件，待使用者驗收確認後，直接進入第四階段「一次到位」錄製 1080p 實機展示影片、自然英文配音、燒錄英文字幕與獨立設計封面圖。
