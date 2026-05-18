# English Word Practice Helper

> 給 15 歲以下小孩使用的英語單字練習網站 — 從國中 2000 字出發，搭配 KK 音標、例句、SRS 與每日新字練習。

## Live Demo

**https://englishwordpracticehelper.web.app**

支援 Google 登入 / 訪客登入，所有學習進度跨裝置同步。

---

## 專案速覽

- **目標**：給 15 歲以下小孩使用的英語單字練習平台
- **技術棧**：Angular 20 + Firebase（Auth / Firestore / Hosting）+ Gemini API
- **資料源**：國中 2000 字 PDF（最終入庫 1945 字）
- **完成時程**：一個工作天內完成 4 個 Phase（資料管線、4 種練習模式、SRS、儀表板、錯題庫）

### 功能矩陣

| 練習來源 \ 模式 | 🔤 看英選中 | 🈯 看中選英 | 🎧 聽音辨字 | ⌨️ 拼字 |
|---|:-:|:-:|:-:|:-:|
| 字母 A-Z | ✓ | ✓ | ✓ | ✓ |
| ✨ 今日新字（10 字） | ✓ | ✓ | ✓ | ✓ |
| 🔥 今日複習（SRS） | ✓ | ✓ | ✓ | ✓ |
| 📕 錯題庫 | ✓ | ✓ | ✓ | ✓ |

附加功能：Streak 連續天數徽章、7 日學習日曆、儀表板統計、熟練度自動判定（≥3 次 & ≥80% 正確）。

---

## 架構

```
EnglishWordPracticeHelper/
├── data/                    # 解析後的單字 JSON（PDF → words-raw.json → words-enriched.json）
├── scripts/
│   ├── extract-pdf.js       # PDF 解析（含 source typo patch）
│   ├── enrich-words.js      # Gemini 批次補齊（KK / 例句 / 同反義字）
│   └── import-firestore.js  # 批次匯入 Firestore
├── frontend/                # Angular 20 standalone app
├── firebase.json
└── firestore.rules
```

---

## 用 Claude Code 開發本專案的心得分享

> 分享對象：技術開發團隊　|　角度：AI 開發工具的實戰應用

### 一、AI 工具實際扮演的角色

#### 1. 不是「Copilot 補全」，而是「Agent 執行者」

過去 Copilot 補全是「我寫一半，AI 補完」；
這次 Claude Code 是「我描述目標，AI 規劃、寫、跑、修、再部署」。

最初指令只有一句：
> 「我要建立一個給小孩(15歲以下)使用的網頁，每天可以做英文單字練習……」

AI 接著主動：
- 問了 4 個技術選型問題（前端 / 後端 / 資料來源 / AI Provider）
- 自己 `npm init`、設定 Angular standalone components、寫 `firebase.json`
- 把 PDF 解析、Gemini 批次補齊、Firestore 匯入 pipeline 全部串完

**心得**：寫 prompt 的能力 ≈ 過去寫 PRD 的能力。需求講得清，AI 跑得就直。

#### 2. 階段化作戰（Phased Development）很有效

| Phase | 內容 | AI 適合度 |
|---|---|---|
| 0 | 資料管線（PDF → JSON → Gemini → Firestore） | ⭐⭐⭐⭐⭐ |
| 1 | Auth + 字母瀏覽 | ⭐⭐⭐⭐ |
| 2 | 3 種練習模式 + 計分 | ⭐⭐⭐⭐ |
| 3 | SRS + Streak + Dashboard + 拼字 | ⭐⭐⭐ |
| 4 | 每日新字 + 錯題庫 + 多模式組合 | ⭐⭐⭐⭐ |

每個 Phase 完成後 commit、跑、看一眼瀏覽器，再進下一階段。**最大教訓**：不要讓 AI 連續產出 3 個 Phase 都不驗證 — Bundle Size 警告就是堆積後爆炸的。

---

### 二、踩過的坑

#### 坑 1：AI 寫的程式依賴的 API 可能已棄用
```
gemini-2.0-flash → 404 Not Found
```
AI 不會知道「上個月才被淘汰」。**對策**：把模型版本抽成環境變數 `GEMINI_MODEL`，方便快速切換。

#### 坑 2：來源資料品質會反咬你
PDF 解析時遇到一堆「人類看不出問題」的小錯：`prop.` vs `prop`、`o'clock` 用 curly quote、`foggy` 整行少寫詞性。
**對策**：在 `patchSourceQuirks()` 加白名單修正，並對「掉了多少筆」做斷言（target 2000 ± 60）。沒有這個檢查永遠不會發現少了 50 個字。

#### 坑 3：批次 API 偶爾會少回幾筆
Gemini 一批要 15 筆，有時只回 5 筆。**對策**：寫 `.enrich-progress.json` 做 batch-keyed 斷點續傳，缺的批次手動刪掉重跑。**不要相信 LLM 一定會回滿**。

#### 坑 4：Bundle Size 警告 → 變成 Error
Angular 預設 500KB warning / 1MB error。加了 Firestore + AngularFire + 4 個 lazy-loaded feature 後直接爆。一邊調 `angular.json` budgets，一邊把不必要的 `dynamic import` 改回 static（避免製造額外 chunk）。

#### 坑 5：API Key 不要進 bash history
直接 `export GEMINI_API_KEY=...` 會留在 history。AI 主動提醒「事後到 aistudio.google.com/apikey 重發」。
**Takeaway**：把 secret 放在 `.env.local` 並加 `.gitignore`，**永遠不要直接貼在 chat 裡**。

---

### 三、AI 表現最好 vs. 需要人類判斷的場景

#### ✅ AI 表現超預期
- **重複樣板程式**：4 個練習模式有 80% 共用邏輯，AI 一次寫完不會累
- **資料轉換管線**：PDF → JSON → API → Firestore，純機械任務
- **遵循 framework 慣例**：Angular 20 signals、`@if/@for`、`standalone components` 全部用對
- **CSS 漸層配色**：給「給小孩用、活潑」這種抽象指令，產出的視覺風格意外不錯

#### ⚠️ 需要人類介入
- **演算法選擇**：SRS 要用 SM-2 還是自製 urgency-based？需要人定方向
- **UX 流程**：「同一組單字在 4 種模式可循環練習」這種產品決策，AI 不會主動提
- **品質驗收**：build 過了 ≠ 功能對，最終還是要打開瀏覽器點點看
- **資料正確性**：Gemini 偶爾會把 `bank (n.)` 的同義詞給成「river bank」相關，需要抽檢

---

### 四、推薦工作流

```
1. 寫一句目標 → AI 問選型 → 你決定
2. 列 TODO（讓 AI 自己列也行，但你要審）
3. AI 一個 task 一個 task 跑，每跑完一個 → commit
4. 看 Build / 看瀏覽器 → 發現問題立刻講
5. 不要連續累積 3+ 個未驗證的 Phase
6. Secret / Production deploy 永遠人類最後確認
```

#### 提示工程小技巧
- **用中文描述需求，但跟 AI 講要產出 English code/comments** — 兩邊都自在
- **拒絕 AI 的「自作主張」要直接**：「不要加錯誤處理 fallback，這條路徑不會壞」
- **每個 feature 完成後問一句**：「有沒有跟其他 feature 衝突的可能？」AI 會主動掃整份 codebase

---

### 五、量化效益（個人實測）

| 任務 | 純手寫估時 | AI 輔助實時 | 加速比 |
|---|---|---|---|
| PDF 解析腳本 | 3–4 hr | 30 min | ~7x |
| Gemini 批次補齊（含斷點續傳） | 2 hr | 20 min | ~6x |
| Angular 練習頁四種模式 | 1 天 | 2 hr | ~4x |
| Firebase 規則 + 部署 | 1 hr | 10 min | ~6x |
| Dashboard + 徽章 + 7 日日曆 | 半天 | 40 min | ~6x |

**整體**：原估 1 週的個人專案，AI 輔助一天內 demo 可用。

---

### 六、結論

> 「我們從『寫程式的人』變成『教 AI 寫程式 + 驗收 AI 寫的程式的人』。」

對開發團隊三個建議：

1. **把 AI 當資深 Junior**：能寫，會做，但需要 review、定方向、把關品質
2. **投資 prompt 與 TODO 拆解能力**：這比學新 framework 更高 ROI
3. **建立 AI-friendly codebase**：清晰命名、模組化邊界、明確的 type — AI 跑起來會更準

---

## 本機開發

### 前置
- Node.js 20+
- Firebase 專案（Auth / Firestore / Hosting 啟用）
- Gemini API Key
- `service-account.json`（用於資料匯入）

### 安裝
```bash
npm install
cd frontend && npm install
```

### 設定 Firebase config
```bash
cp frontend/src/environments/environment.example.ts frontend/src/environments/environment.ts
cp frontend/src/environments/environment.example.ts frontend/src/environments/environment.prod.ts
# 然後填入你的 Firebase Web SDK config（Console → Project settings → Your apps）
# 並把 environment.prod.ts 的 production 改成 true
```

### 設定 Gemini API Key（資料管線用）
```bash
cp .env.example .env.local
# 填入 GEMINI_API_KEY
```

### 跑資料管線（一次性）
```bash
node scripts/extract-pdf.js          # PDF → data/words-raw.json
GEMINI_API_KEY=xxx node scripts/enrich-words.js   # 補 KK/例句/同反義字
node scripts/import-firestore.js     # 匯入 Firestore
```

### 啟動前端
```bash
cd frontend && npm start             # http://localhost:4200
```

### 部署
```bash
cd frontend && npm run build
firebase deploy --only hosting
```

---

## License

Personal learning project. Source PDF (國中2000字) copyright belongs to original publisher.
