# BioNova · 生物統計星圖工作站（Statistical Observatory）

深色星空質感與生物螢光微互動設計的純前端生物統計網頁工作站。無須安裝任何環境，於瀏覽器開啟 `index.html` 或透過 GitHub Pages 即可直接使用，**所有運算 100% 於本機瀏覽器內完成，原始資料永不上傳**。

## 核心特色

| 模組 | 功能亮點 |
|---|---|
| **01 資料匯入與清理** | 支援拖放／上傳 CSV、TSV、Excel（`.xlsx` / `.xls` / `.ods` 多工作表）與剪貼簿貼上；自動辨識數值／類別欄位、標示缺失值／重複列／IQR 極端值；支援儲存格點擊即時編輯、自訂缺失代碼、反向計分、計算量表分數、多檔合併（Left / Inner / Full / Append）與長格式轉寬格式（Long → Wide）。內建「生統臨床試驗（60 人）」與「教學法研究（60 人）」兩組範例資料。 |
| **02 統計方法顧問** | 8 大研究目標互動式引導推薦（附理由、自動假設檢查與無母數替代方案），並支援連接個人 AI API（Gemini、ChatGPT、Grok 或 OpenRouter 自訂端點；僅傳送變數摘要，不送原始資料）。 |
| **03 統計分析與繪圖** | 完整 12 大統計分析家族：**描述統計（Table 1）、獨立樣本 t 檢定（Welch／Student／Mann-Whitney U）、成對樣本 t 檢定（Wilcoxon）、單因子 ANOVA（Traditional／Welch／Kruskal-Wallis＋Holm 事後比較）、共變數分析（Type III ANCOVA）、重複測量 ANOVA（GG 校正）與隨機截距線性混合模型（REML）、卡方／Fisher 精確檢定（含 OR 與調整後殘差）、相關分析（Pearson／Spearman）、多元線性迴歸（VIF／Breusch-Pagan／Cook's D）、二元邏輯斯迴歸（OR 與森林圖）、量表信度（Cronbach's α／McDonald's ω）、驗證性因素分析（CFA／CFI／TLI／RMSEA／SRMR／AVE／HTMT）**。 |
| **Seaborn 與出版級繪圖微調** | 內建 **19 種繪圖主題**（BioNova 星際預設、BioNova 深空簡報、Python seaborn darkgrid / whitegrid、matplotlib、R ggplot2 / classic / base R、SPSS、Stata、SAS、Excel、APA 黑白、Nature NPG、Lancet、Okabe-Ito、Viridis 等）＋完整自訂色盤編輯器；支援字型快速切換、字級縮放、X/Y 座標軸範圍與刻度間距微調、透明或風格底色、2×–4× 高解析 PNG（最高 600 dpi）與向量 SVG 下載，並同步產出 **R、Python（含 `seaborn`）、SPSS、Stata、SAS** 重現語法。 |
| **04 樣本數與檢定力** | 兩組平均、前後配對、相關係數、兩組比例樣本數規劃，納入流失率調整、繪製檢定力曲線並提供 R／Python 驗證腳本。 |
| **05 方法與軟體指南** | 專家軟體痛點對照檢查、生物統計方法速查表與互動式軟體推薦器。 |
| **06 分析紀錄與重現** | 自動記錄每步資料清洗與分析步驟、計算資料指紋（DJB2），一鍵複製完整 R／Python 腳本。 |
| **07 專案與團隊報告** | 支援建立多組研究專案、從分析頁一鍵加入圖表與 APA 表格、新增文字段落、匯出／匯入 `.bionova.json` 團隊協作檔，以及匯出獨立 HTML 學術報告與多工作表 Excel。 |
| **星空質感介面** | 深黑曜石 × 生物螢光青 × 星雲紫配色、互動式視差星塵與游標星圖連線畫布（可隨時開關）、卡片光斑追蹤、圖表進場動畫、以及圓形擴散深淺主題切換。 |

## 檔案架構

- `index.html` — 工作站主頁面與 7 大功能檢視
- `styles.css` — 深色星空質感設計系統與微互動樣式
- `starfield.js` — 互動式星空粒子、游標星圖連線與光斑追蹤模組
- `stat-engine.js` — 瀏覽器端統計數學核心、12 大檢定執行器與範例資料
- `charts.js` — 出版級 SVG 繪圖引擎、19 種風格預設與 PNG/SVG 匯出
- `app.js` — 資料管線、方法顧問、AI 串流、檢定力、專案報告控制器

## 部署至 GitHub Pages

1. 將此專案推送到 GitHub Repository。
2. 至 Repository **Settings → Pages → Build and deployment**，選擇 `Deploy from a branch`，Branch 選 `main`、資料夾選 `/ (root)` 後儲存。
3. 數十秒後即可透過 `https://<username>.github.io/<repo>/` 線上開啟使用。
