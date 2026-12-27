# Stage 4: Video QA Report & Final Submission Checklist — OrbitGate

> **Hackathon**: Stellar Hacks: Full Orbit (2026)  
> **Primary Video File**: `submission/demo.mp4`  
> **Standalone Cover**: `submission/cover.png`  
> **Subtitles / Script**: `submission/subtitles.srt` · `submission/voiceover_script.md`

---

## 1. Recommended GitHub Repository Name & Demo Video Titles

### Suggested GitHub Repository Name
- **`orbitgate-stellar`** *(short, memorable, kebab-case, immediately signals OrbitGate + Stellar ecosystem)*
  - Alternatives: `orbitgate-x402-vault` / `orbitgate-soroban`

### Suggested Demo Video Titles (YouTube / DoraHacks)
1. **OrbitGate: On-Chain x402 Payment Firewall for Autonomous AI Agents on Stellar Soroban**
2. **Stop AI Wallet Drains on Stellar — OrbitGate Soroban Spending-Policy Vault & HTTP 402 Firewall**
3. **OrbitGate Demo | Live Stellar Testnet Protocol 30 x402 Agent Micropayments with Soroban Guardrails**

---

## 2. FFprobe Technical Specification Verification (`submission/demo.mp4`)

Verified directly via `ffprobe -v error -show_format -show_streams -of json submission/demo.mp4`:

| Parameter | Required Spec | Verified Value | Status |
|---|---|---|---|
| **Container** | MP4 (`+faststart`) | `mov,mp4,m4a,3gp,3g2,mj2` (`isom`) | ✅ PASS |
| **Duration** | `90–120 seconds` | **`103.90 seconds`** (`01:43.90`) | ✅ PASS |
| **Resolution** | `1920×1080` | **`1920×1080`** | ✅ PASS |
| **Aspect Ratio** | `16:9` | **`DAR 16:9` (`SAR 1:1`)** | ✅ PASS |
| **Frame Rate** | `30 FPS` | **`30/1` (`30 fps`, constant)** | ✅ PASS |
| **Video Codec** | H.264 (`yuv420p`) | **`h264 (High, L4.1)` · `yuv420p`** (`~1547 kb/s`) | ✅ PASS |
| **Audio Codec** | AAC `48 kHz` | **`aac (LC)` · `48000 Hz` · `stereo`** (`175 kb/s`, `-16 LUFS` loudnorm) | ✅ PASS |
| **File Size** | Clean web upload | **`21.45 MB`** | ✅ PASS |

---

## 3. Visual Frame-by-Frame Inspection & Quality Corrections

Recorded 100% live from real Edge Chromium (`1920×1080`) interacting with `http://localhost:3000` and live **Stellar Testnet Protocol 30** Soroban transactions (Vault #6 created & settled live during recording, plus live Read-Only Audit of Vault #4):

- **QA Iteration 1 Finding & Fix**: Initial subtitle burn used FFmpeg's default SRT `PlayResY=288` scaling, causing oversized 4-line subtitles. Converted `submission/subtitles.srt` to native **`PlayResX: 1920 / PlayResY: 1080` ASS** (`Segoe UI Bold 31px`, translucent `#0B1220` bottom pill box, `MarginV=28`) and re-rendered `submission/demo.mp4`.
- **QA Iteration 2 Frame Inspection (5 Full-Res Extracted Frames)**:
  - **0:06 (Scene 1 — Hook)**: Clean OrbitGate hero, live Stellar Testnet `#6,466,013 (P30)` ledger & `CBLUX...VBGRX` contract pill, crisp 2-line bottom subtitle with zero clipping or black bars. ✅
  - **0:42 (Scene 3 — Treasury Audit)**: Live Orbital Firewall Topology glowing emerald (`SOROBAN GATE · SETTLED`, `+1.00 XLM -> 200 OK`), KYB radial `6/100 CLEAR` intelligence card, live Soroban RPC events (`x402_paid`, `vault_created`), `49.50 XLM` updated escrow balance. ✅
  - **1:00 (Scene 4 — Defense & Pen-Test)**: 3-Frame HTTP 402 Wire Inspector + Soroban VM Security Scorecard (`3/6 Proven Live`) + Pen-Test blocking `#7`, `#9`, `#10`, `#2`. ✅
  - **1:16 (Scene 5 — Policy & Kill-Switch)**: Crimson deflected `X` Orbital Topology (`SOROBAN GATE · BLOCKED`, `0.00 XLM leaked`), `Strict 0.80 XLM` preset active with red `KYB 1.00 BLOCK #7` Safe-Zone Ruler preview, `Freezing...` Emergency Circuit Breaker, `4/6 Proven Live`. ✅
  - **1:32 (Scene 6 — Public On-Chain Auditor)**: `Vault #4 (Read-Only Audit)` displaying `46.75 XLM` balance, all 4 real clickable Stellar Expert Tx links (`4caa3de...aa7f9d`, `433e543...9183f8`, `dbfdfc5...5a7113`, `a007ee8...ba4474`), `Export CSV` / `Export JSON`, and Developer cURL Kit. ✅

### Standalone Cover Inspection (`submission/cover.png`)
- **Resolution & Aspect**: `1920×1080` (`16:9` PNG), independently designed (not a raw video frame).
- **Visual Check**: Matches OrbitGate's deep orbital navy (`#0B1220`), signal amber (`#F59E0B`), settlement emerald (`#10B981`), and firewall crimson (`#F43F5E`) brand system; crisp `OrbitGate` logo, Soroban Policy VM diagram, live Testnet Contract ID footer, zero text overlap or clipping. ✅

---

## 4. Final Submission Package Checklist

- [x] `submission/demo.mp4` — 103.90s, 1920×1080, 16:9, 30 FPS, H.264 + AAC 48 kHz, synced English voiceover + burned-in subtitles
- [x] `submission/cover.png` — Standalone 1920×1080 16:9 brand cover artwork
- [x] `submission/subtitles.srt` — Exact word-for-word synced English SRT captions (19 cues)
- [x] `submission/voiceover_script.md` — Complete scene-by-scene English voiceover script
- [x] `submission/video_qa_report.md` — FFprobe telemetry, visual frame QA, and repo/title recommendations
- [x] Workspace root, `docs/`, `submission/`, and `.gitignore` verified clean and Git-ready (all temporary recording/encoding intermediates kept strictly outside the repository)
