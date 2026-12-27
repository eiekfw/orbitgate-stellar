# Stage 2: Design & Development Report — OrbitGate

> **Product**: OrbitGate — On-Chain x402 Payment Firewall & Soroban Policy Vault  
> **Network**: Stellar Testnet (`Test SDF Network ; September 2015`, Protocol 30)  
> **Deployed Soroban Contract ID**: `CBLUX7PWUQPSZZ6U3ZIDWD2JVOREZENMUGHMM6FJS54FHQKPKTVVBGRX`

---

## 1. 視覺設計理念、色票與字體系統

為避免千篇一律的 AI 紫色漸層＋圓角 SaaS 卡片套版，OrbitGate 結合 `frontend-design`、`ui-ux-pro-max` 與 **Modern Web Guidance** 準則，打造專屬的 **「深空軌道任務控制台 × 機構級清算防火牆（Orbital Flight-Control & Clearinghouse）」** 視覺語言：

### 專屬色票（零紫漸層，高對比 WCAG AA+）
| Token | Hex | 用途與語意 |
|---|---|---|
| `--bg-ground` | `#0B1220` | 深海軌道藍底色（搭配 40px 座標格線 `orbital-grid-bg`） |
| `--bg-panel` | `#111B2E` | 儀表板主要面板 |
| `--bg-elevated` / `--bg-inset` | `#16233A` / `#0D1627` | 內凹終端區塊、輸入框與次級控制項 |
| `--border-hairline` / `--border-strong` | `#1E2F4D` / `#2D4670` | 精密結構分隔線（小圓角 `6–8px`） |
| `--accent-amber` | `#F59E0B` | 主要行動按鈕、焦點外框（搭配深字 `#0B1220`，對比 >9.5:1） |
| `--signal-emerald` | `#10B981` | 真實 Stellar Testnet 結算成功與 200 OK 解鎖狀態 |
| `--signal-crimson` | `#F43F5E` | Soroban VM 防火牆攔截錯誤碼與 Emergency Freeze 熔斷狀態 |
| `--signal-wire` | `#38BDF8` | HTTP 402 協定交握與網路飛行狀態 |

### 字體系統與排版原則
- **Display / Headings**：`Space Grotesk`（幾何精密度，強調金融數據與儀表標題）
- **Body / Controls**：`IBM Plex Sans`（高可讀性機構金融介面字體）
- **On-Chain Identifiers / Wire Data**：`IBM Plex Mono`（僅用於 Stellar 公鑰 `G...`、合約 ID `C...`、交易 Hash、Invoice ID 與 Soroban 錯誤碼，並全站套用 `tabular-nums` 對齊數字）
- **現代網頁無障礙實踐（Modern Web Guidance）**：
  - 語意化響應式表格（`.receipt-table-wrapper`：`role="region"`、`tabindex="0"`、固定表頭 `position: sticky`，於 `@container (width < 640px)` 自動轉為行動端卡片堆疊，避免 375px 水平捲動）。
  - 表單控制項完整搭配 `<label htmlFor>`、`fieldset`/`legend`、`blur` 驗證、`aria-invalid` 與高對比 `:focus-visible` 鍵盤導覽框，並完整支援 `prefers-reduced-motion`。

---

## 2. 系統與頁面架構

### 核心區塊
1. **Top Command Bar (`TopCommandBar.tsx`)**：客製化軌道閘門 SVG 識別標誌、即時 Stellar Testnet Ledger 序號與協定版本（`P30`）、可點擊直連 Stellar Expert 的合約 ID、以及當前 Vault Session 管理。
2. **Zero-Friction Onboarding (`OrbitGateConsole.tsx`)**：首屏直接聚焦痛點並提供 **「Launch Testnet Vault (1-Click Friendbot)」** 與 **「Connect Freighter Wallet (Owner)」** 雙模式，評審免裝錢包外掛 10 秒即可建立真實鏈上金庫。
3. **Signature Centerpiece — Live x402 ↔ Soroban Firewall Wire (`ProtocolPipeline.tsx`)**：四階段即時協定管線（`AI Agent` → `HTTP 402 API` → `Soroban Policy Vault` → `Stellar Testnet`），動態呈現 HTTP 402 發票交握、真實鏈上結算後解鎖的 JSON 資料、或被 Soroban VM 當場攔截的精準錯誤碼與原始 RPC 診斷。
4. **Autonomous Agent x402 Arena & Red-Team Firewall Probes**：
   - 一鍵 **「Run Autonomous Mission (4 Steps)」** 依序呼叫 3 個真實收費端點＋ 1 個惡意提示注入端點。
   - 3 個真實 HTTP 402 付費 API：`FX Corridor Oracle (0.50 XLM)`、`Sanctions & KYB Attestation (1.00 XLM)`、`Tokenized RWA Yield Radar (0.75 XLM)`。
   - 4 個真實紅隊攻擊實測按鈕：
     1. Prompt-Injection Drain (`500 XLM`) → 觸發 `#7 ExceedsPerCallCap`
     2. Unlisted Recipient Spoof (`0.50 XLM`) → 觸發 `#9 RecipientNotAllowlisted`
     3. Duplicate Invoice Replay → 觸發 `#10 InvoiceAlreadyPaid`
     4. Compromised Agent Principal Heist (`withdraw_vault`) → 觸發 `#2 UnauthorizedOwner`
5. **Owner Sovereign Control Rail (`PolicyControlRail.tsx`)**：即時託管 XLM 餘額、滾動窗口預算進度條、Owner/Agent 雙金鑰分離地址與 Stellar Expert 連結、Owner 專用加值/提領、**Emergency Circuit Breaker（鏈上即時凍結／解凍）**、以及即時上鏈的 **Spending Policy 編輯表單**。
6. **Analytics, Verifiable Receipt Table & Developer Kit (`ReceiptLedgerAndAnalytics.tsx`, `DeveloperKitPanel.tsx`)**：Recharts「已核准支出 vs. 已擋下惡意金額」視覺化圖表、可匯出 JSON 的鏈上收據稽核表，以及動態帶入當前合約 ID 與 Vault ID 的 cURL / TypeScript 開發者整合碼。

---

## 3. 真實 Stellar Testnet 鏈上部署與交易驗證紀錄

### 3.1 Soroban 智能合約部署（Rust / `soroban-sdk v30.1.0` / `wasm32v1-none`）
- **合約原始碼**：`contracts/orbit-vault/src/lib.rs`（14,732 bytes 最佳化 WASM，0 編譯警告，10 個公開匯出函式）
- **Rust 單元測試**：`cargo test` **7/7 全部通過**（涵蓋合規支付、單筆上限、白名單、發票重放、滾動窗口重置、緊急凍結、Agent 越權提領／改政策攔截）
- **Deployed Contract ID**：`CBLUX7PWUQPSZZ6U3ZIDWD2JVOREZENMUGHMM6FJS54FHQKPKTVVBGRX`
- **WASM Upload Tx**：`47be4e4c2110737c3d670d687742a26b02300d5d5bb84eb44a35a9c66d99df51`
- **Contract Deploy Tx**：`e43ac260e3e6596a0743c6d1fd85ec270f61500d652e76d3b06fa2dd264922e6`
- **4 個 Friendbot 已注資真實 Testnet x402 收款端點地址**：
  - FX Oracle: `GDFII7FVESPDKYJJ5C644U5RMQXWAP5Y35AG7CCVRNQ75V2ZCETN43ZD`
  - Sanctions KYB: `GDKSHOHNADSXE3H4MQJ3QIQCPAYFRSTYGMG3VNQVWXXCPJIUXT6BEHX5`
  - Yield Radar: `GBF45KAFEETHLKMTCHKTS2YJLMTX2RN47QUQGIZPLEPSNWQ5VWKEO4VE`
  - Rogue Drain: `GDE63B4AH7XUH4WKAU6QZEDUYANFEXVQ2VOTD6IFQSS7IBRLGWTGJMVR`

### 3.2 實機瀏覽器端對端測試產出之真實 Testnet 交易紀錄
在 `http://localhost:3000` 透過真實瀏覽器操作所產生並於 Stellar Testnet 確認的實鏈紀錄：
- **建立金庫 (`create_vault`, Vault #3, 50.00 XLM 託管)**：`4d5c857fa7172240552d9e150bad942c9905c9837008227fe98d0c44978f3591`
- **真實 HTTP 402 → Soroban `pay_x402` 結算 (`fx_oracle`, 0.50 XLM, Ledger #6465596, 4.5s 終局)**：`ba88e3f47513888a1da5cb88239ace4dd9173fbbcabb810b57e8f6cceacc5ab0`（金庫餘額精確由 `50.00` 降為 `49.50 XLM`，API 向 Soroban RPC 驗證收據後解鎖 200 OK FX 報價資料）
- **緊急凍結 (`set_frozen(true)`)**：`4e7ace0e784470b7b1931798899deb297c6ad0195e99b68b67979dc4a09b7aaf`（凍結後呼叫 FX Oracle 立即被 Soroban VM 攔截回傳 `#4 VaultFrozen`）
- **解除凍結 (`set_frozen(false)`)**：`92873f00ec9a8cf60da04032e9976abf4b08963cc32df4e29af7231af4b6513b`

---

## 4. 實機測試、問題排查與修正紀錄

| 測試項目 | 結果 | 發現與修復細節 |
|---|---|---|
| `cargo test`（Rust 合約測試） | ✅ 7/7 通過 | 升級至 `soroban-sdk 30.1.0` 並改用 `#[contractevent]`，達成 0 warnings |
| `npm run typecheck` / `npm run lint` / `npm test` / `npm run build` | ✅ 全綠通過 | TypeScript 嚴格模式 0 錯誤、ESLint 0 警告、Vitest 7/7 通過、Next.js 正式建置無警告 |
| 實機瀏覽器測試 — Protocol 30 XDR 解碼問題 | ✅ 已發現並修復 | 初次實機測試時 `@stellar/stellar-sdk@13.1.4` 無法解析 Stellar Testnet Protocol 30 的 `TransactionMetaV4`（`Bad union switch: 4`）；升級至 `@stellar/stellar-sdk@17.5.0` 後完全解決，並同步減少 100 KB bundle 體積 |
| 實機瀏覽器測試 — React Hydration #418 | ✅ 已發現並修復 | `DeveloperKitPanel` 初始渲染讀取 `window.location.origin` 造成 SSR/Client 差異；改為 `useState` + `useEffect` 後主控台 0 console errors |
| 實機瀏覽器測試 — 4 項紅隊攻擊＋凍結熔斷 | ✅ 全部實證攔截 | `#7 ExceedsPerCallCap`、`#9 RecipientNotAllowlisted`、`#10 InvoiceAlreadyPaid`、`#2 UnauthorizedOwner`、`#4 VaultFrozen` 全部由 Soroban VM 精準攔截，總計擋下 `526.50 XLM` 惡意支出、金庫 `49.50 XLM` 零損失 |
| 多解析度 RWD（`1440×900` 桌面＋`375×812` 手機） | ✅ 通過並再微調 | 手機版零水平溢位、稽核表成功轉為卡片堆疊；另將 `DeveloperKitPanel` 的 `Copy` 按鈕移至程式碼標題列、時間格式鎖定英文 24 小時制並加入 `color-scheme: dark` 修正捲軸配色 |
