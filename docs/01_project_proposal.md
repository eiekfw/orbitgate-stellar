# Stage 1: Project Proposal — OrbitGate

> **Hackathon**: Stellar Hacks: Full Orbit (Stellar Development Foundation × DoraHacks)  
> **Official Page**: https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail  
> **Submission Deadline**: 2026/12/29 20:00 UTC (2026/12/30 04:00 UTC+8)  
> **Target Language (Product / Repo / Video)**: English (international judges); internal docs in Traditional Chinese + English technical specs.

---

## 1. 官方規則與評審標準核對（已查證）

經完整閱讀 `HACKATHON_BRIEF.md` 並交叉查證 DoraHacks 官方頁面與 2026 Stellar Full Orbit 公告，核心規則與評分標準如下：

| 項目 | 官方規範與關鍵重點 |
|---|---|
| **主辦與獎池** | Stellar Development Foundation × DoraHacks；總獎池 **\$10,000 USD（XLM 發放）**，取 **前 10 名**（第 1 名 \$3,000 → 第 6–10 名各 \$400） |
| **賽題主題** | **Wide Open（開放主題）**，聚焦慶祝 Stellar 2026 年度生態里程碑：**x402 AI Agent 微支付、Soroban Smart Accounts / 智能合約（Protocol 28–30）、穩定幣／RWA、跨境支付、ZK／隱私與開發者工具** |
| **強制鏈上紅線** | 必須真正部署並運行於 **Stellar Testnet 或 Mainnet**，提交與 `README.md` **必須提供可公開查驗的 Contract ID 與真實 Transaction Hashes**（可於 Stellar Expert Testnet 查核）；評審無法獨立驗證者一律視為未完成 |
| **必備提交物** | 1. 公開開源 GitHub Repo＋清晰英文 `README.md`（含 `.env.example`、一鍵啟動指令、Testnet Contract ID & Tx Hashes）<br>2. 可公開存取的線上 Live Demo 網站（評審免裝外掛也能立刻驗證真實鏈上交易）<br>3. DoraHacks BUIDL 頁面（英文）<br>4. 90–120 秒 1080p 實機展示影片（英文配音＋英文字幕）＋獨立 1920×1080 封面圖 |

### 官方評分權重（總分 100 分）
1. **Working Product（30 分 — 最高權重，亦為同分決勝指標）**：能否依 README 順利啟動並完整運作？鏈上合約與交易是否真實可查驗？
2. **Innovation（25 分）**：是否緊扣 Stellar 2026 獨特技術優勢，而非把 EVM 舊題目換皮搬過來？
3. **Market Fit（25 分）**：是否有明確目標受眾、剛性痛點與真實商業使用動機？
4. **Code Quality（20 分）**：架構清晰、具完整自動化測試（Rust 合約測試＋前端／API 測試）、無安全漏洞、可供他人信任與二次開發。

---

## 2. 候選題目發想與比較篩選（6 題實戰評比）

考量距離截止僅剩約 60 小時，我們發想 6 個非普通聊天機器人、非平庸 CRUD 的 Stellar 原生題目，以五大維度嚴格篩選：

| # | 候選題目 | 核心概念 | 創意與 Stellar 2026 契合度 | 痛點與市場剛需 | 60h 實作與真鏈驗證風險 | 90 秒展示視覺爆點 | 結論 |
|---|---|---|---|---|---|---|---|
| **1** | **OrbitGate**<br>x402 AI Agent 支付防火牆 × Soroban 政策金庫 | 以真實 **Soroban 合約金庫** 強制約束 AI Agent 的 **HTTP `402 Payment Required` (x402)** 鏈上微支付（單筆上限、總預算、白名單、防重放收據、緊急凍結），並提供實時「正常採購 vs. 惡意提示注入盜刷」實戰演練 | **極高（9.8/10）**：直擊 Stellar 2026 兩大王牌——**x402 AI 代理支付**＋**Soroban 權限分離 Smart Vault** | **極高（9.5/10）**：企業與開發者不敢給 AI Agent 真錢包的頭號阻礙即「失控盜刷與提示注入」 | **低風險（可控）**：Rust Soroban 合約精簡堅實＋官方 Testnet Native XLM SAC＋Next.js 真實 HTTP 402 端點＋一鍵 Friendbot 沙盒 | **極強（10/10）**：評審親眼看 Agent 遇 402 → 正常請求 5 秒鏈上結算解鎖資料；惡意 API 試圖吸乾 500 XLM 被 Soroban VM 當場駁回！ | **🏆 最終拍板選定** |
| **2** | **PathPulse**<br>SDEX 多跳路徑匯款與滑點優化器 | 利用 Stellar SDEX `strictSend`/`strictReceive` 即時比價傳統匯款並執行 Testnet 路徑支付 | 中（6.5/10）：經典 Stellar 題目，歷屆黑客松重複度過高 | 高（8.5/10） | 低 | 中（偏傳統 DeFi Swap 介面） | 淘汰（創新區隔度不足） |
| **3** | **ClaimStream**<br>Claimable Balances 里程碑託管薪資 | 以 Claimable Balances 與時間條件託管自由工作者薪資與爭議仲裁 | 中（6.8/10）：Web3 託管題目擁擠 | 高（8.0/10） | 低 | 中（表單流程偏靜態） | 淘汰（缺乏 2026 突破感） |
| **4** | **MuxLedger**<br>CAP-84 多工合約地址企業金庫路由 | 利用 Protocol 30 `W...` Muxed Contract Address 幫金融科技公司單合約分流萬名客戶入帳 | 高（8.8/10）：緊扣 Protocol 30 | 高（8.2/10）：偏 B2B 後台 | **中高風險**：CAP-84 新地址格式在 JS SDK 與瀏覽器 Explorer 的相容性有踩坑風險 | 中偏低（後台對帳視覺張力較弱） | 淘汰（時限內相容性風險高） |
| **5** | **ProofSlip**<br>Protocol 25 X-Ray ZK RWA 合規收據 | 以 BN254/Poseidon 在 Soroban 驗證隱藏金額的 RWA 合規憑證 | 極高（9.2/10） | 中高（7.8/10） | **高風險**：Windows 下客製 Circom/Noir 電路＋Groth16 驗證器易卡工具鏈 | 中（密碼學較抽象） | 淘汰（60h 風險過高） |
| **6** | **OrbitReplay**<br>Soroban Auth-Tree 與交易足跡法醫除錯器 | 解析 Testnet/Mainnet Soroban 交易的授權樹、資源成本與狀態差異模擬 | 高（8.0/10） | 中（7.2/10）：僅面向重度合約開發者 | 中 | 中偏低（偏向 DevTools） | 淘汰（受眾較窄、情緒張力較低） |

---

## 3. 最終拍板決策：OrbitGate

### 3.1 產品名稱與核心定位
- **產品名稱**：**OrbitGate**
- **副標題**：*On-Chain x402 Payment Firewall & Soroban Spending-Policy Vault for Autonomous AI Agents*
- **一句話價值主張**：**Let autonomous AI agents pay per API call over Stellar x402 — without ever trusting them with your keys or uncapped funds.** Every HTTP `402 Payment Required` invoice is cryptographically verified, rate-limited, allowlisted, and settled (or blocked) directly inside a Soroban smart contract on Stellar.

### 3.2 核心痛點與目標受眾
1. **核心痛點**：
   - 2026 年 Stellar 導入 **x402（HTTP 402 Payment Required）** 讓 AI Agent 能以 ~5 秒終局性與 \$0.00001 手續費按次付費呼叫付費 API、數據預言機與算力，免去信用卡與 API Key 訂閱。
   - **但目前存在致命信任缺口**：把私鑰交給 AI Agent 等於給它一張「無上限空白支票」。一旦 Agent 遭遇 **Prompt Injection（提示注入）**、**惡意／被劫持的 402 端點報價過高**、**重試迴圈（Retry Loop）** 或 **重放攻擊（Invoice Replay）**，整顆錢包數秒內就會被掏空。
   - 僅在前端或後端寫 `if (amount > limit)` 毫無保障——只要 Agent 運行環境被攻破，私鑰依然能直接轉帳。
2. **目標受眾**：
   - **AI Agent 開發者與框架團隊**：需要「有額度護欄、可一鍵凍結、可稽核」的 Agent 鏈上付款層。
   - **API / Oracle / 資料供應商**：想以 5 行程式碼把任何 HTTP API 升級為免帳號、抗重放的 Stellar x402 付費端點。
   - **企業財務與 Web3 營運團隊（DAO / Fintech）**：需要把「資金擁有者（Owner）」與「執行代理（Agent）」的權限在 Soroban 合約層徹底分離，並取得每一筆可上鏈查驗的支出收據。

### 3.3 最大特色與競品差異
| 比較維度 | 一般 Agent 錢包 / 前端防呆 | 傳統 EVM 代理託管 | **OrbitGate（本作品）** |
|---|---|---|---|
| **強制執法層級** | 僅在 JS/Python 應用層檢查，私鑰外洩即歸零 | Gas 費高、確認慢，不適合微支付 | **Soroban 智能合約 VM 強制執法**：Agent 私鑰永遠無法繞過單筆上限、預算窗口、白名單、緊急凍結或取走本金 |
| **真實 x402 協定閉環** | 僅模擬假扣款動畫 | 缺乏原生低費率微支付生態 | **完整真實 HTTP 402 閉環**：API 真實回傳 `402 Payment Required`＋發票憑證 → 合約鏈上結算並寫入防重放 `invoice_id` 收據 → API 向 **Soroban RPC 驗證鏈上收據**後才解鎖真實回應 |
| **防重放與抗攻擊演示** | 無 | 無 | 內建 **Adversarial Firewall Arena（紅隊攻擊演練）**：一鍵模擬「惡意 402 端點勒索 500 XLM」「未授權收款人」「重放舊發票」「緊急凍結中」，即時顯示 Soroban 合約錯誤碼與鏈上安全保障 |
| **評審零門檻實測** | 需裝外掛、自行領水、手動填地址 | 需跨鏈橋與測試幣水龍頭 | **一鍵 Friendbot 沙盒模式（雙密鑰自動生成：Owner Key + Agent Key）＋ Freighter 錢包支援**：評審點一下即可在 5 秒內擁有真實 Funded Testnet 雙帳號，直接執行真實 Soroban 交易並跳轉 Stellar Expert 查驗 |

---

## 4. 評審得分對齊策略（精準鎖定 100 分）

- **Working Product（30/30）**：
  - 真正部署於 **Stellar Testnet** 的 Rust Soroban 合約 `OrbitGateVault`（提供真實 Contract ID）。
  - 所有合規 API 呼叫均真實觸發 **Native XLM SAC (`CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`)** 資金轉移，回傳真實 Stellar Testnet **Transaction Hash** 與 **Stellar Expert** 直連按鈕。
  - 提供「一鍵啟動 Testnet 沙盒（自動 Friendbot 領水＋部署專屬 Policy Vault）」與「Freighter 錢包連接」雙模式，保證任何評審 10 秒內跑通全流程。
- **Innovation（25/25）**：
  - 將 Stellar 2026 最具代表性的 **x402 代理微支付** 與 **Soroban 權限分離政策金庫（Owner vs. Delegated Agent）** 深度結合。
  - 首創「**HTTP 402 ↔ Soroban 鏈上防重放收據 ↔ API 伺服器 RPC 驗票解鎖**」完整端對端閉環，並加入視覺化 **Prompt-Injection / Rogue Endpoint 攻防實測台**。
- **Market Fit（25/25）**：
  - 解決 AI Agent 經濟落地最大的信任瓶頸（Bounded Autonomy）。
  - 附帶 **Developer Integration Kit**（可直接複製的 x402 Middleware 與 Agent Client TypeScript 範例＋即時 API 測試器），讓評審與開發者一眼看見商業落地路徑。
- **Code Quality（20/20）**：
  - Rust Soroban 合約具備嚴謹權限檢查（`require_auth()`）、整數溢位防護、完整錯誤列舉（`VaultError`）與全覆蓋 `cargo test` 單元測試（含所有攻擊向量測試）。
  - 前端與 API 採用嚴格 TypeScript、模組化分層（`contracts/orbit-vault` + `src/lib/stellar` + `src/lib/x402` + `src/app/api/x402/*`），具備 Vitest 測試、清楚 `.env.example` 與評審友善英文 `README.md`。

---

## 5. 技術選型與系統架構

### 5.1 技術棧
- **Smart Contract（鏈上執法核心）**：Rust + `soroban-sdk`（編譯為 `wasm32v1-none`，以 `Stellar CLI 30.1.0` 編譯並部署至 **Stellar Testnet**）。
- **Token 結算層**：Stellar Testnet **Native XLM Stellar Asset Contract (SAC)**（`CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`），搭配 **Stellar Friendbot** 實現零成本、零門檻真實資產結算。
- **Full-Stack Web & x402 Resource Server**：Next.js（App Router, TypeScript）+ Tailwind CSS + `@stellar/stellar-sdk`（Soroban RPC `https://soroban-testnet.stellar.org`）+ `@stellar/freighter-api`（選配真實錢包簽章）。
- **測試與部署**：`cargo test`（Soroban 合約單元測試）+ `vitest`（x402 協定與政策邏輯測試）+ ESLint / `next build` + Vercel 線上部署。

### 5.2 系統架構圖

```mermaid
flowchart LR
    subgraph User["Owner / Judge (Human Control)"]
        UI["OrbitGate Command Console (Next.js)"]
        Wallet["Owner Keypair (Sandbox Friendbot or Freighter)"]
    end

    subgraph AgentLayer["Autonomous AI Agent (Delegated Low-Privilege Key)"]
        Runner["Agent Mission Runner"]
        AgentKey["Delegated Agent Keypair (Cannot Withdraw Principal)"]
    end

    subgraph X402APIs["Real HTTP 402 Resource APIs (Next.js Routes)"]
        API1["/api/x402/fx-oracle (0.5 XLM)"]
        API2["/api/x402/sanctions-kyb (1.0 XLM)"]
        API3["/api/x402/yield-radar (0.75 XLM)"]
        Rogue["/api/x402/rogue-drain (500 XLM / Unlisted)"]
    end

    subgraph Stellar["Stellar Testnet (Real On-Chain Execution)"]
        Vault["Soroban Contract: OrbitGateVault (Rust/WASM)"]
        SAC["Native XLM SAC (Token Settlement)"]
        RPC["Soroban RPC & Stellar Expert Explorer"]
    end

    UI -->|"1. Configure Policy / Fund / Freeze"| Wallet
    Wallet -->|"Signed Soroban Tx"| Vault
    Runner -->|"2. GET Resource"| X402APIs
    X402APIs -->|"3. HTTP 402 + Invoice Challenge"| Runner
    Runner -->|"4. pay_x402(vault_id, invoice_id, to, amount)"| AgentKey
    AgentKey -->|"Signed Contract Invoke"| Vault
    Vault -->|"5a. Policy Pass -> Transfer XLM + Store Receipt"| SAC
    Vault -.->|"5b. Policy Fail -> Revert (Cap/Allowlist/Frozen/Replay)"| Runner
    Runner -->|"6. Retry GET + X-PAYMENT-TX header"| X402APIs
    X402APIs -->|"7. Verify Receipt on-chain"| RPC
    RPC -->|"8. Confirmed Receipt -> 200 OK Data"| X402APIs
```

### 5.3 Soroban 智能合約規格（`OrbitGateVault`）
支援**多租戶單一合約架構**（單一部署好的 Testnet Contract ID 即可為每一位評審與使用者獨立建立隔離的 `VaultConfig` 實例，免去前端重新上傳 WASM 的等待與複雜度）：

- **`create_vault(owner, agent, token, max_per_call, max_total_budget, window_ledgers, allowlist, initial_deposit) -> u64`**
  - 由 `owner.require_auth()` 簽署，將 `initial_deposit` XLM（經由 SAC `transfer`）存入合約託管，建立專屬 `vault_id` 與消費政策。
- **`update_policy(owner, vault_id, max_per_call, max_total_budget, allowlist)`**
  - 僅 `owner` 可動態調整單筆上限、預算總額與核准收款白名單。
- **`set_frozen(owner, vault_id, frozen: bool)`**
  - 僅 `owner` 可啟動／解除 **Emergency Kill-Switch**（即時阻斷所有 Agent 支出）。
- **`fund_vault(owner, vault_id, amount)` / `withdraw_vault(owner, vault_id, amount)`**
  - 僅 `owner` 可加值或提領剩餘本金；`agent` 絕對無權呼叫提領。
- **`pay_x402(agent, vault_id, invoice_id: BytesN<32>, recipient: Address, amount: i128, resource_tag: Symbol) -> Receipt`**
  - 由 `agent.require_auth()` 簽署，合約 VM 逐項強制檢查：
    1. `VaultNotFound` / `UnauthorizedAgent`
    2. `VaultFrozen`（若已凍結則直接 Revert）
    3. `InvalidAmount`（須 > 0）
    4. `ExceedsPerCallCap`（`amount > max_per_call` 立即 Revert）
    5. `ExceedsBudget`（當期累積支出＋`amount > max_total_budget` 立即 Revert；若超過 `window_ledgers` 則自動重置窗口期支出）
    6. `RecipientNotAllowlisted`（收款地址不在 `allowlist` 立即 Revert）
    7. `InvoiceAlreadyPaid`（防重放：`invoice_id` 已存在收據即 Revert）
    8. `InsufficientVaultBalance`（金庫餘額不足即 Revert）
  - 全部通過後：呼叫 `token::Client::transfer(&contract_addr, &recipient, &amount)` 完成真實 XLM 結算、寫入不可篡改 `Receipt` 並發出 `x402_paid` 合約事件。
- **唯讀查詢函式**：`get_vault(vault_id)`、`get_receipt(vault_id, invoice_id)`、`get_vault_receipts(vault_id)`、`list_owner_vaults(owner)`。

---

## 6. 功能規劃與開發優先順序

### MVP 必做功能（P0 — 確保 Working Product 拿滿分）
1. **真實 Soroban Rust 合約＋完整單元測試＋Testnet 實鏈部署**：
   - 完成 `OrbitGateVault` 合約、撰寫 10+ 筆涵蓋正常支付／超額攔截／白名單攔截／重放攻擊／凍結攔截／窗口重置／權限越權的 `cargo test`，部署至 Stellar Testnet 並記錄真實 Contract ID 與初始化交易 Hash。
2. **一鍵零門檻 Testnet Sandbox ＋ Freighter 錢包整合**：
   - 評審進入網站點「Initialize Testnet Vault」，後端／前端自動生成 Owner & Agent Testnet 金鑰、透過 **Stellar Friendbot** 領取真實 Testnet XLM、並在 Deployed Soroban Contract 上真實呼叫 `create_vault` 存入資金（同時提供連接 Freighter 錢包切換為自己地址的選項）。
3. **3 個真實可用 HTTP 402 API + 1 個惡意攻擊 402 端點**：
   - 真實實作 HTTP `402 Payment Required` 狀態碼與標準化 x402 Invoice Header（含 `invoiceId`、`recipient`、`amountStroops`、`assetContract`、`expiresAt`）。
   - 端點收到付款後的重試請求時，**真正向 Stellar Testnet Soroban RPC 查驗 `get_receipt` 與交易狀態**，確認鏈上已結算才回傳 HTTP `200 OK` 結構化資料。
4. **互動式 Policy Firewall Console & Live Telemetry**：
   - 評審可即時調整 **單筆上限 / 總預算 / 白名單開關 / 緊急凍結 Kill-Switch**（全部送出真實 Soroban 交易上鏈生效）。
   - 視覺化呈現 **HTTP Request → 402 Challenge → Soroban Policy Check → On-Chain Settlement / Contract Revert → Unlocked Payload** 每一步的真實耗時、XLM 餘額變化與 **Stellar Expert 直連查驗連結**。
5. **Adversarial Attack Simulator（紅隊防禦實測）**：
   - 內建一鍵觸發 **Prompt-Injection 惡意收款（500 XLM 超額）**、**未授權收款地址（Unlisted Recipient）**、**重複請款（Invoice Replay）** 三種真實攻擊情境，直接展示 Soroban 合約模擬／鏈上回傳的精準錯誤碼，證明金庫餘額紋絲不動。

### 加分功能（P1 — 視開發節奏與第三階段紅隊升級整合）
- **Multi-Step Autonomous Agent Mission Playbook**：一鍵執行跨端點自動採購任務（例如 "Cross-Border Treasury Risk Check"：依序付費呼叫 FX Oracle → Sanctions KYB → Yield Radar，再刻意觸發一個被注入的惡意連結測試防禦）。
- **Developer Drop-In x402 Inspector & Code Generator**：依使用者當前建立的 `vault_id` 與政策，即時產出可複製執行的 TypeScript SDK / cURL 驗證片段與匯出 JSON 稽核收據（Audit Receipt Export）。
- **On-Chain Budget Utilization & Blocked-Threat Analytics**：即時圖表呈現已核准支出、已攔截惡意金額（Value Saved）、與剩餘預算曲線。

### 開發執行優先順序
1. **Step 1**：安裝 Rust (`wasm32v1-none`) 與 Stellar CLI → 開發並以 `cargo test` 驗證 `OrbitGateVault` 合約 → 部署至 Stellar Testnet 並鎖定真實 Contract ID。
2. **Step 2**：建立 Next.js 專案與 Stellar SDK / Soroban Client 封裝 → 實作真實 HTTP 402 API 端點與鏈上收據 RPC 驗證器。
3. **Step 3**：運用專屬視覺設計系統（拒絕套版紫漸層，採用深空軌道任務控制中心／精密金融防火牆美學）打造 OrbitGate Console、零門檻 Friendbot 沙盒、Policy 控制面板與 Adversarial 防禦實測台。
4. **Step 4**：端對端實機瀏覽器測試（桌面＋行動版 RWD）、Build/Lint/Test 全綠、部署線上 Live Demo（Vercel），完成真實 Stellar Testnet 交易查驗記錄。

---

## 7. 最終展示最佳操作動線（90–120 秒影片規劃）

1. **0:00–0:15｜Hook & Pain Point**：展示 OrbitGate 首屏與軌道防火牆主視覺——拋出痛點：「AI agents can now pay per API call on Stellar via x402—but one prompt injection can drain an entire wallet in seconds. Meet OrbitGate: an on-chain Soroban spending-policy firewall.」
2. **0:15–0:35｜Zero-Friction Real Testnet Vault Creation**：點擊 **Launch Testnet Sandbox**（或已就緒真實 Testnet Vault），清楚呈現真實 Stellar Testnet Contract ID、Owner/Agent 雙地址分離、100 XLM 託管餘額與政策規則（Max 2 XLM/call、10 XLM budget、Allowlist enabled）。
3. **0:35–1:05｜Live Compliant x402 Flow（真實鏈上結算）**：啟動 Autonomous Agent Mission，畫面即時跑出 HTTP `402 Payment Required` → Agent 簽署呼叫 Soroban `pay_x402` → ~5 秒完成真實 XLM 結算 → API 驗票回傳 200 OK 數據 → 點開 **Stellar Expert Testnet** 驗證真實 Tx Hash 與合約事件。
4. **1:05–1:35｜Live Adversarial Defense（紅隊攔截高潮）**：觸發 **Prompt-Injection Rogue Endpoint（企圖收款 500 XLM / 非白名單地址）** → 系統即時顯示 Soroban VM 拋出 `Error(Contract, #4: ExceedsPerCallCap)` / `RecipientNotAllowlisted`，金庫餘額 0 損失；接著按下 **Emergency Freeze Kill-Switch** 上鏈凍結，示範即時熔斷。
5. **1:35–1:55｜Developer Kit & Closing**：展示一鍵複製的 x402 開發者整合碼、可下載鏈上稽核收據，回到 OrbitGate 品牌結尾與 GitHub / Live Demo / Contract ID 總覽。
