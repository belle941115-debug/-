# BioNova · 生物統計星圖工作站（Biostatistics Observatory）

深藍紫星空、行星軌道與清楚的工作流程導覽設計的純前端生物統計網頁工作站。無須安裝任何環境，於瀏覽器開啟 `index.html` 或透過 GitHub Pages 即可直接使用，**所有統計運算 100% 於本機瀏覽器內完成，原始資料永不上傳**。

## 核心特色

| 模組 | 功能亮點 |
|---|---|
| **01 資料匯入與智慧糾錯** | 支援拖放／上傳 CSV、TSV、Excel（`.xlsx` / `.xls` / `.ods` 多工作表）與剪貼簿貼上；自動辨識數值／類別欄位、標記缺失值／重複列／IQR 極端值；**智慧自行糾錯引擎**自動偵測異常缺失碼（如 `-99`）、重複列、ID 誤判與負相關反向題，支援一鍵自動修復；提供儲存格逐格編輯、反向計分、計算新變數、多檔合併（Left / Inner / Full / Append）與長格式轉寬格式（Long → Wide）。內建「生統臨床試驗（60 人）」與「教學研究（60 人）」兩組範例資料。 |
| **02 統計方法顧問與分級小視窗** | 8 大研究目標引導推薦＋支援連接個人 AI API（Gemini、ChatGPT、Grok 或 OpenRouter 自訂端點，僅送變數摘要不送原始資料）；右下角隨時可開啟**「分級方法建議小視窗」**，依研究情境分為 **最佳方法（Optimal）／推薦方法（Recommended）／一般方法（Standard）** 三層一鍵套用。 |
| **03 17 大統計分析與自動糾錯** | **描述統計（Table 1）、單樣本 t 檢定（基準值 μ₀）、獨立樣本 t 檢定（Welch／Student／Mann-Whitney U）、成對樣本 t 檢定（Wilcoxon）、單因子 ANOVA（Traditional／Welch／Kruskal-Wallis＋Holm 事後比較）、雙因子 ANOVA（Type III 含交互作用）、共變數分析（Type III ANCOVA）、重複測量 ANOVA（GG 校正）與隨機截距線性混合模型（REML）、Kaplan-Meier 存活分析與 Log-Rank 檢定、ROC 曲線與 AUC（Youden 最佳切點）、卡方／Fisher 精確檢定、McNemar 配對類別檢定、相關分析（Pearson／Spearman）、多元線性迴歸（VIF／Breusch-Pagan／Cook's D）、二元邏輯斯迴歸（OR 與森林圖）、量表信度（Cronbach's α／McDonald's ω）、驗證性因素分析（CFA／AVE／HTMT）**。分析誤選檢定、偵測到反向題或嚴重共線時提供**一鍵自動糾錯重跑**。 |
| **Seaborn 與出版級繪圖微調** | 內建 **19 種繪圖風格**（BioNova 科技星空、Python `seaborn` darkgrid / whitegrid、matplotlib、R ggplot2 / classic / base R、SPSS、Stata、SAS、Excel、APA 黑白、Nature NPG、Lancet、Okabe-Ito、Viridis 等）＋自訂色盤編輯器；支援字型、字級、X/Y 座標軸範圍與刻度間距微調，輸出 **PNG（最高 4× / 600 dpi）、SVG、JPG、WebP**，並同步產出 **R、Python（含 `seaborn`）、SPSS、Stata、SAS** 重現語法。 |
| **全方位多格式匯出** | 報告與結果支援 **Word（`.doc` 含三線表）、LaTeX（`.tex` `booktabs`）、Markdown（`.md`）、Excel 多工作表（`.xlsx`）、JSON、獨立 HTML 與 PDF 列印排版**；清洗後資料支援 **CSV、TSV、Excel、JSON**。 |
| **04 樣本數與檢定力** | 兩組平均、前後配對、相關係數、兩組比例樣本數規劃，納入流失率調整與檢定力曲線。 |
| **05 方法與軟體指南** | 專家統計軟體評比對照表、生統方法速查表與互動式軟體挑選器。 |
| **06 分析紀錄與重現** | 自動記錄每步資料清洗與分析歷程、計算資料指紋，一鍵複製完整 R／Python 腳本。 |
| **07 專案與團隊報告** | 建立多組研究專案、一鍵彙整分析卡片、匯出／匯入 `.bionova.json` 團隊協作檔與獨立 HTML 報告。 |

## 星空工作台版面

- 左側依工作流程安排資料管理、方法顧問、分析繪圖、樣本數與研究報告；學習指南與分析歷程另列在下方。
- 分析頁提供資料樣本、變數與結果數量摘要；完整 17 種方法收在可依名稱或類別搜尋的選單中。
- 分析結果先呈現重點、圖表與 APA 解讀；完整表格、資料診斷與重現語法可展開查看。列印時自動展開，完成後還原。
- 700px 以下使用抽屜導覽與單欄內容，保留深淺主題、教學模式、AI 與原有匯出功能。
- 所有路徑維持相對路徑，可直接部署在既有 GitHub Pages 子目錄，無需建置或後端服務。

## 星空微互動與字體

- 移動滑鼠可看見分層星空的緩慢視差與附近星點連線，主視覺行星也會輕微跟隨。
- 點擊主視覺或空白背景會出現短暫星光；表單、按鈕、圖表及結果卡不觸發特效。
- 星空可隨時關閉；背景分頁停止繪製，啟用「減少動態效果」時保留靜態星空。
- 品牌與摘要數字使用 Oxanium，英文標題使用 Space Grotesk，中文與內容維持清晰的 Noto Sans TC 搭配；資料與程式碼保留等寬字體。

## 檔案架構

- `index.html` — 左側工作流程導覽、星空分析工作台、可搜尋的 17 種統計方法選單與 7 大檢視
- `styles.css` — 深藍紫星空與淺紫雙主題、手機抽屜導覽、響應式單欄配置與列印樣式
- `starfield.js` — 背景與主視覺雙層星空、游標視差與近距離星圖連線、背景點擊星光、偶發流星；支援暫停、分頁隱藏停止及靜態減少動態效果模式
- `stat-engine.js` — 瀏覽器端統計數學核心、17 大檢定執行器與範例資料
- `charts.js` — 出版級 SVG 繪圖引擎（含 KM 存活曲線、ROC 曲線）、19 種風格與 PNG/SVG/JPG/WebP 匯出
- `app.js` — 資料管線、智慧自行糾錯、分級方法建議小視窗、AI 串流與多格式匯出控制器

## 開啟 GitHub Pages 線上版

1. 進入儲存庫的 **Settings → Pages**。
2. 在 **Build and deployment → Source** 選擇 `Deploy from a branch`，Branch 選 **`main`**、資料夾選 **`/ (root)`** 後點擊 **Save**。
3. 等待約 30–60 秒即可透過 `https://belle941115-debug.github.io/-/` 線上使用。
