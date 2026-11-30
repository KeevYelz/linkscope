# 🌐 LinkScope — 超連結 IP 國別、跳轉穿透與資安情報檢測器

> **點擊前看清每個連結的真實終點——零重排不跳動、零廣告、純淨安全。**
> 即時透視目標伺服器 IP、**零重排智慧動態變形徽章**（獨立 Shadow DOM 浮層展開 · `0px` 零位移 · `0Hz` 零殘影閃爍）、**216+ 離線全彩內嵌 SVG 向量國旗**（Windows/macOS/Linux 清晰呈現且 100% 免疫嚴格 CSP）、34+ 雲端/CDN 機房指紋、**Shodan 開放埠口與已知 CVE 漏洞徽章**、不破壞 OAuth/登入的安全跳轉穿透，以及一鍵複製 **Markdown 資安審查卡**。

![LinkScope 零重排智慧變形徽章預覽](https://raw.githubusercontent.com/KeevYelz/linkscope/main/docs/previews/01-kinetic-morph-badge.png)

![LinkScope 資安懸停情報卡與 Markdown 審查卡預覽](https://raw.githubusercontent.com/KeevYelz/linkscope/main/docs/previews/02-threat-hover-card.png)

---

### 🛡️ 純淨旗艦版隱私承諾（零 `@antifeature`）
- **零廣告、零聯盟劫持**：絕不在任何網頁注入廣告框架，也絕不偷偷改寫商品連結或塞入推薦碼。
- **零萬用權限 `@connect *`**：僅明確授權必要的公開基礎設施 API（`dns.google`、`cloudflare-dns.com`、`doh.pub`、`ipwho.is`、`free.freeipapi.com`、`internetdb.shodan.io`、全球五大 RIR RDAP 註冊庫與 `translate.googleapis.com`）。
- **匿名無 Cookie 與零捲動探測**：所有跨網請求均啟用 `anonymous: true`，絕不外洩登入 Cookie。短網址（如 `bit.ly`、`t.co`、`reurl.cc`）**絕不在捲動頁面時背景發送 GET 請求**，僅於你主動懸停或點擊時按需解析；`youtu.be` 與 `redd.it` 更採純本地靜態還原（0 次網路請求）。
- **能力協商式雙向 DLC 協同機制**：若同時安裝 LinkScope 原生 MV3 擴充套件（`v2.3.0`），腳本會單向讀取 `data-linkscope-ext-caps` 能力宣告並無痕退讓所有重疊模組（零重複徽章、零打架），同時保留非重疊自訂 DLC 擴充槽位。

---

### ✨ 核心功能亮點

#### 1. ✨ 零重排智慧動態變形徽章 Kinetic Morphing Badge *(v2.2.1 全面重構)*
- 平時保持極簡精巧（例如僅顯示國旗或國名），滑鼠懸停時透過 **獨立 Shadow DOM 浮動覆蓋層** 流暢展開完整情報（`國名 · 城市 · IP · 雲端機房 · 延遲`）。
- **數學級 `0px` 零重排與 `0Hz` 零閃爍**：靜止徽章在原網頁排版中的寬高與座標完全不變，徹底根治狹窄欄位或行尾換行處變形造成垂直跳動、高頻反覆收合殘影的問題。
- 支援獨立設定「通常模式」與「展開模式」欄位、**6 種觸發條件**、**4 種動畫曲線**、**4 大變形美術風格**（極光 / 稜鏡 / 霓虹 / 極簡）與 **4 組一鍵預設**。

#### 2. 📡 內嵌 Shodan InternetDB 開放埠口與 CVE 漏洞徽章
懸停任何外部連結即可即時透視目標主機的公開暴露面（免申請任何 API Key）：
- 直接於情報卡渲染 **開放埠口列表**（自動醒目標示 `22`、`3389`、`3306`、`6379`、`27017` 等高敏感管理/資料庫埠口）。
- 即時顯示 **已知 CVE 漏洞數量徽章**（`✅ 0 已知 CVE` 或 `🚨 N CVEs ↗`），點擊直達 `shodan.io/host/<ip>`。

#### 3. 📝 一鍵複製「Markdown 資安審查卡」
點擊懸停卡上的 **複製 Markdown 審查卡**，立即產出適用於 **GitHub Issue、PR、Discord、Slack 或資安事件工單** 的結構化情報（含目標網址、HTTPS/HTTP 狀態、伺服器 IP、國旗/城市、雲端/ASN、Shodan 埠口與 CVE、跳轉鏈路與一鍵 OSINT 連結）。

#### 4. 🔀 OAuth / 登入友善的多層跳轉穿透與追蹤碼淨化
- 自動穿透 Google、YouTube、Facebook、Bing、Yahoo、Steam、Reddit、知乎、巴哈姆特等常見跳轉連結。
- **絕不破壞登入與分享流程**：嚴格排除所有 OAuth、SSO、SAML、Login、Sign-In、Callback、社群分享（`sharer`、`intent/tweet`）與 Google 翻譯頁面。
- 自動剝除 `utm_*`、`fbclid`、`gclid`、`msclkid`、`ttclid`、`spm` 等追蹤參數，並內建 **Punycode 同形異義釣魚網域**（`xn--*`）紅色警示與 **未加密 HTTP** 提醒。

#### 5. 🌍 216+ 離線全彩 SVG 向量國旗與 34+ 雲端/CDN 機房識別
- 內建 **216+ 精細向量國旗（完整覆蓋 251 個 ISO 地區）**，純內嵌 `<svg>` DOM 渲染、零 `flagcdn` 請求、零 `<img>`，徹底解決 Windows 國旗 Emoji 退化為黑白字母的問題，在 GitHub、X、Proton 等嚴格 CSP 網站下依然完美清晰。
- 精準識別 **34+ 全球雲端、CDN 與 VPS 機房**（Cloudflare、AWS、Google Cloud、Azure、Fastly、Akamai、Vercel、Netlify、GitHub、DigitalOcean、Vultr、Hetzner、OVHcloud、Supabase、中華電信 HiNet 等）。

#### 6. 📊 互動式「HTML 情報戰情室」、CSV 匯出、5 大主題與 196+ 語種
- 一鍵將整頁外連打包為離線深色科技風 **HTML 戰情室儀表板** 或 UTF-8 **CSV 試算表**。
- 5 大主題（自動、極夜黑曜、純淨晨霧、賽博霓虹、極簡石墨）、暫存預覽與 **196+ 語言**（含 RTL 排版）。

---

### 🧩 同步推出：LinkScope 原生瀏覽器擴充套件 (Chrome / Edge / Firefox MV3)

![LinkScope 原生側邊欄戰情室與四分頁指揮台](https://raw.githubusercontent.com/KeevYelz/linkscope/main/docs/previews/03-warroom-sidepanel.png)

![LinkScope 0ms 離線 BGP 與純淨隱私架構](https://raw.githubusercontent.com/KeevYelz/linkscope/main/docs/previews/04-privacy-zero-reflow.png)

想要 **0ms 本機離線 GeoIP/ASN 查詢**（內建 `1.41 MB` 全球 `405,962` 條 BGP 前綴索引、免 API 限流）、**原生側邊欄「即時連結情報戰情室」**（互動式 SVG 拓撲圖與國家分佈圖）、完整四分頁指揮台以及 100% 免疫網頁 CSP 的背景網路引擎？立即前往 GitHub 取得：
👉 **[github.com/KeevYelz/linkscope](https://github.com/KeevYelz/linkscope#native-mv3-extension)**

---

### ⌨️ 快捷鍵與操作方式
- **`Alt + S`**：開啟 / 關閉設定工作台抽屜
- **點擊網址旁任意徽章**：將情報卡釘選固定於畫面（或於「點擊切換」模式下展開/收合變形浮層）
- **`Esc`**：關閉已釘選的情報卡、變形浮層或設定抽屜（並自動復原未儲存的外觀預覽）

---

### 📋 更新日誌 — `v2.3.0`（能力協商式 DLC 協定、翻譯插件防護盾與 GeoIP 一致性強化）
- **新增**：跨世界協同升級為安全的單向 **能力協商式 DLC 協定**（`data-linkscope-ext-caps` + `linkscope:ext-ready` 能力清單），擴充套件覆蓋之模組自動優雅退讓零衝突，並為非重疊自訂 DLC Hook 保留乾淨擴充空間。
- **修復**：全面加入 **第三方翻譯插件防護盾**（`translate="no"`、`notranslate`、`skiptranslate` 與防禦性 CSS），徹底避免沉浸式翻譯等雙語網頁翻譯插件誤翻徽章延遲（如 `123ms 123毫秒`）或情報卡資訊。
- **修復**：於線上 GeoIP 查詢加入回傳 IP 一致性驗證，並修正 `Alt+S` 快捷鍵於輸入框（`<input>` / `<textarea>` / `[contenteditable]`）中不誤觸。

### 📋 更新日誌 — `v2.2.1`（零重排浮層變形與擴充套件自動協同）
- **修復 (P0)**：徹底根治滑鼠懸停行尾/窄欄徽章觸發變形後，因排版換行造成垂直跳動與超高速收合/展開殘影迴圈——全面升級為 **零重排獨立 Shadow DOM 浮動變形層**（原行內徽章幾何維持 `0px` 絕對靜止、展開層鎖定 `min-width >= 靜止寬度` 連 `國別 ⇄ IP` 互換預設也絕不閃爍、Prism 改採 `inset box-shadow` 零位移、視窗邊界自動貼齊、捲動/縮放同步與懸停情報卡無縫通道）。
- **新增 (P0)**：導入 **跨世界自動退讓協同協定**（`data-linkscope-ext="active"` 哨兵與 `linkscope:ext-ready` 即時清理）並獨立分離 DOM 屬性命名空間（`data-ls-us-*` vs `data-ls-ext-*`），同時啟用原生擴充套件與腳本時自動協調，絕不互相干擾。
- **優化**：穩定設定抽屜即時徽章預覽防抖動，並全面更新 1280×800 高清產品展示預覽圖。

### 📋 更新日誌 — `v2.2.0`（智慧動態變形徽章 Kinetic Adaptive Morphing Badge）
- **新增**：雙態智慧動態變形徽章（通常模式 ↔ 展開模式），支援獨立欄位矩陣、6 種觸發條件、4 種動畫曲線、4 種美術風格、4 組一鍵預設、城市邦聯智慧去重與零孤立分隔符。

### 📋 更新日誌 — `v2.1.1` & `v2.1.0`
- **新增**：216+ 離線全彩內嵌 `<svg>` 向量國旗引擎（251 ISO 地區）、Shodan InternetDB 開放埠口與 CVE 徽章、一鍵複製 Markdown 資安審查卡、純淨零 `@antifeature` 架構、OAuth/登入保護跳轉穿透與 100% XSS 防護。
