# 🌐 LinkScope — 超連結 IP 國別、跳轉穿透與資安情報檢測器

> **點擊前先看清每個連結的真實終點。** 即時顯示連結目標伺服器 IP、**216+ 離線全彩內嵌 SVG 向量國旗**（Windows/macOS/Linux 跨平台清晰呈現且 100% 免疫嚴格 CSP）、34+ 雲端/CDN 機房指紋、**Shodan 開放埠口與已知 CVE 漏洞徽章**、不破壞 OAuth/登入的安全跳轉穿透，以及一鍵複製 **Markdown 資安審查卡**——全程運行於 100% 隔離的純淨零廣告 Shadow DOM 介面。

---

### 🛡️ 純淨旗艦版隱私承諾（零 `@antifeature`）
- **零廣告、零聯盟劫持**：絕不在任何網頁注入廣告框架，也絕不偷偷改寫商品連結或塞入推薦碼。
- **零萬用權限 `@connect *`**：僅明確授權必要的公開基礎設施 API（`dns.google`、`cloudflare-dns.com`、`doh.pub`、`ipwho.is`、`free.freeipapi.com`、`internetdb.shodan.io`、全球五大 RIR RDAP 註冊庫與 `translate.googleapis.com`）。
- **匿名無 Cookie 與零捲動探測**：所有跨網請求均啟用 `anonymous: true`，絕不外洩登入 Cookie。短網址（如 `bit.ly`、`t.co`、`reurl.cc`）**絕不在捲動頁面時背景發送 GET 請求**，僅於你主動懸停或點擊時按需解析；`youtu.be` 與 `redd.it` 更採純本地靜態還原（0 次網路請求）。
- **100% XSS 防護與 Shadow DOM 隔離**：所有來自外部 DNS、GeoIP、RDAP、Shodan 的回傳欄位皆經過嚴格 HTML 跳脫與安全協議驗證，不污染原網頁樣式。

---

### ✨ 核心功能亮點

#### 1. 📡 內嵌 Shodan InternetDB 開放埠口與 CVE 漏洞徽章 *(v2.1.0 全新推出)*
懸停任何外部連結即可即時透視目標主機的公開暴露面（免申請任何 API Key）：
- 直接於情報卡渲染 **開放埠口列表**（自動醒目標示 `22`、`3389`、`3306`、`6379`、`27017` 等高敏感管理/資料庫埠口）。
- 即時顯示 **已知 CVE 漏洞數量徽章**（`✅ 0 已知 CVE` 或 `🚨 N CVEs ↗`），點擊直達人類可讀的 `shodan.io/host/<ip>` 主機詳情頁。
- 結果自動整合進 L1/L2 快取，同 IP 與重複網域毫秒級回顯。

#### 2. 📝 一鍵複製「Markdown 資安審查卡」 *(v2.1.0 全新推出)*
在 **GitHub Issue、Pull Request、Discord、Slack 或資安事件工單**中需要回報可疑連結？點擊懸停卡上的 **複製 Markdown 審查卡**，立即產出結構化情報：
- 目標純淨網址與 HTTPS / HTTP 明文傳輸狀態
- 伺服器 IP、國旗、國家/城市與雲端機房 / ASN 營運商
- Shodan 開放埠口與已知 CVE 清單
- 多層跳轉鏈路與淨化之追蹤碼數量
- 一鍵稽核連結（`who.is`、`bgp.he.net`、`shodan.io`、`virustotal.com`）

#### 3. 🔀 OAuth / 登入友善的多層跳轉穿透與追蹤碼淨化
- 自動穿透 Google、YouTube、Facebook、Bing、Yahoo、Steam、Reddit、知乎、巴哈姆特等常見跳轉連結。
- **絕不破壞登入與分享流程**：嚴格排除所有 OAuth、SSO、SAML、Login、Sign-In、Callback、社群分享（`sharer`、`intent/tweet`）與 Google 翻譯頁面，確保第三方登入與功能按鈕 100% 正常運作。
- 自動剝除 `utm_*`、`fbclid`、`gclid`、`msclkid`、`ttclid`、`spm` 等追蹤參數，並將 `?si=` 精準限定於 `youtube.com` / `youtu.be`（避免誤刪其他網站功能參數）。
- 內建 **Punycode 同形異義字釣魚網域**（`xn--*`）紅色警示與 **未加密 HTTP** 風險標示。

#### 4. 🌍 216+ 離線全彩 SVG 向量國旗與 34+ 雲端/CDN 機房識別 *(v2.1.1 全面升級)*
- 內建 **216+ 精細向量國旗（完整覆蓋 251 個 ISO 3166-1 alpha-2 國家與地區）**，以純內嵌 `<svg>` DOM 渲染，零外部 `flagcdn` 請求、零 `<img>` 標籤、零行內 `style=` 屬性、零 `<clipPath>`/`url(#...)`——徹底根治 Windows 系統國旗 Emoji 退化為黑白雙字母（如 `SG`、`US`）的問題，並在 GitHub、X、Proton、網銀等超嚴格 CSP 網站與激進網頁 CSS 重置下依然保持完美比例。
- 雙層微對比細邊框設計，讓白邊國旗（日本、新加坡、南韓、波蘭、以色列）與深色國旗（德國、英國、澳洲、美國）在**極夜黑曜**與**純淨晨霧**主題下皆清晰立體。
- 精準識別 **34+ 全球雲端、CDN 與 VPS 機房**（Cloudflare、AWS、Google Cloud、Azure、Fastly、Akamai、Vercel、Netlify、GitHub、DigitalOcean、Vultr、Hetzner、OVHcloud、Linode、Render、Fly.io、Railway、Supabase、中華電信 HiNet 等）。
- 可自由組合行內徽章欄位（國旗 · 國名 · 城市 · IP · 雲端 · 延遲 ms），採用等寬數字 (`tabular-nums`) 與行內未加密 HTTP 風險提醒，且絕不竄改網頁標題 `overflow` / `webkitLineClamp`。

#### 5. 📊 互動式「HTML 情報戰情室」與 CSV 報表匯出
- 一鍵將整頁所有外部連結打包為獨立可離線開啟的深色科技風 **HTML 戰情室儀表板**（內含 KPI 統計、即時關鍵字篩選、Shodan 埠口/CVE 欄位與 HTTP 風險標記），或匯出 UTF-8 **CSV 試算表**。

#### 6. 🛠️ 一鍵 OSINT、即時 RDAP 與在地化實用工具
- **即時全球 RIR RDAP 抽屜**（完整涵蓋 ARIN、APNIC、RIPE、LACNIC、AFRINIC 五大區域網路註冊機構）。
- 快捷直達 **網域 Whois (`who.is`)**、**IP / BGP 路由 (`bgp.he.net`)**、**Shodan 主機**、**VirusTotal**、**Wayback 歷史快照**、**ICANN 官方查詢**、**SSL Labs**、**URLScan**，並針對遊戲網站提供 **SteamDB / IsThereAnyDeal 史低查詢**、針對電商網站為繁中用戶提供 **BigGo / CamelCamelCamel 歷史比價**。

#### 7. 🎨 四分頁 Shadow DOM 設定工作台與 196+ 語種支援
- 內建 5 大主題（自動、極夜黑曜、純淨晨霧、賽博霓虹、極簡石墨）、自訂強調色與**暫存即時預覽**（未點擊儲存直接關閉面板時，自動無痕還原所有視覺樣式）。
- 完整支援 **196+ 語言**（含阿拉伯語/希伯來語等 RTL 排版），採用分批翻譯防超長機制，並支援自訂 ISO / BCP-47 語系標籤。

---

### 📸 介面預覽截圖
下方截圖依序展示：
1. **常駐連結徽章與懸停情報卡**（國旗、IP、雲端/ASN、多層跳轉鏈路、Shodan 埠口與 CVE、一鍵 OSINT 工具）
2. **四分頁 Shadow DOM 設定工作台**（顯示觸發、外觀主題、跳轉資安、196+ 語言與報表匯出）
3. **獨立互動式 HTML 情報戰情室報表**（KPI 總覽、即時過濾搜尋與完整稽核清單）

---

### ⌨️ 快捷鍵與操作方式
- **`Alt + S`**：開啟 / 關閉設定工作台抽屜
- **點擊網址旁任意徽章**：將情報卡釘選固定於畫面
- **`Esc`**：關閉已釘選的情報卡或設定抽屜（並自動復原未儲存的外觀預覽）

---

### 🧩 全新推出：LinkScope 原生瀏覽器擴充套件 (Chrome / Edge / Firefox MV3)
想要 **0ms 本機離線 GeoIP/ASN 查詢**（內建 1.4 MB 全球 BGP 索引、免 API 限流）、**原生側邊欄「即時連結情報戰情室」**（含互動式 SVG 網域拓撲圖與國家分佈圖）以及 100% 免疫網頁 CSP 的背景網路引擎？立即前往 GitHub 取得：
👉 **[github.com/KeevYelz/linkscope](https://github.com/KeevYelz/linkscope#native-mv3-extension)**

---

### 📋 更新日誌 — `v2.2.0`（智慧動態變形徽章 Kinetic Adaptive Morphing Badge）
- **新增**：**雙態智慧動態變形徽章（通常模式 ↔ 展開模式）**——徹底解決開啟全部欄位導致徽章過長遮蔽版面的痛點！平時保持精簡（如僅顯示國旗或國名），達成觸發條件時透過 GPU 加速 CSS Grid `0fr ↔ 1fr` 過渡動畫流暢展開完整情報（國名 · 城市 · IP · 雲端機房 · 延遲）！
- **新增**：支援獨立設定「通常模式」與「展開模式」欄位、**6 種觸發條件**（懸停徽章、懸停連結、按住 Alt 鍵、點擊切換、永遠展開、停用）、**4 種過渡動畫曲線**（流暢彈性、俐落回彈、劇院柔滑、瞬時切換）、**4 大變形美術風格**（極光玻璃輝光、稜鏡側邊光軌、賽博霓虹光環、極簡細線）與 **4 組一鍵預設**。
- **優化**：智慧城市邦聯去重（避免 `新加坡 · 新加坡` 重複顯示），並確保所有欄位組合皆無多餘或懸空分隔符 `·`。

### 📋 更新日誌 — `v2.1.1`（離線全彩 SVG 向量國旗引擎與微互動視覺升級）
- **新增**：自研**零網路請求、100% 嚴格 CSP 免疫的內嵌 `<svg>` 全彩向量國旗引擎**，內建 **216+ 國旗幾何向量（覆蓋 251 個 ISO 地區）**、未收錄代碼的確定性全彩徽章以及向量地球圖示——徹底解決 Windows 系統將國旗 Emoji 顯示為黑白字母 `SG`/`US`/`TW` 的痛點，且完全不依賴外部 `flagcdn` 或 `<img>`。
- **升級**：全介面全面換裝全彩向量國旗：常駐行內徽章 (`16×11`)、懸停情報卡標題 (`22×15`)、設定工作台即時徽章預覽 (`16×11`)、快速語系切換鈕 (`15×10`)、語系地區預覽 (`16×11`) 與匯出之獨立 HTML 戰情室報表 (`18×12`)；純文字 Markdown 資安審查卡則保留原生 Unicode 國旗 Emoji。
- **優化**：為所有向量國旗加上深淺雙模式微對比細邊框、完整 `!important` SVG 與排版防禦盾（免疫網頁激進 `svg` 的 `width`/`stroke`/`fill`/`filter`/`opacity`/`border`/`transform` 重置）、`tabular-nums` 等寬數字排版、`120ms` 懸停卡順滑入場動畫、緊湊/標準/寬版多語系零溢位響應式 OSINT 按鈕網格、戰情室膠囊單行防斷字、行內未加密 HTTP 標示、亮色主題 Shodan/CVE 對比強化，並修復 `0ms` 延遲顯示與 `UK → GB` Emoji 邊界問題。

### 📋 更新日誌 — `v2.1.0`（純淨旗艦版體驗大改版）
- **新增**：懸停情報卡內嵌即時 **Shodan InternetDB 開放埠口與 CVE 漏洞徽章**（支援快取，免 API Key）。
- **新增**：一鍵 **複製 Markdown 資安審查卡**，方便直接貼入 GitHub Issue、Discord、Slack 或資安報告。
- **架構升級**：全面轉型為零 `@antifeature` 純淨旗艦版——徹底移除舊版廣告 iframe、聯盟連結改寫、遠端推廣熱更新與萬用 `@connect *`。
- **修復**：以 `who.is` 與 `bgp.he.net` 取代失效的 `whois365.com`；以 `doh.pub` JSON DoH 取代失效的 Quad9 `:5053`（自動無痛遷移舊設定）。
- **修復**：全面加固跳轉解析引擎（保護 OAuth / SSO / 登入 / 分享 / 翻譯連結、Yahoo `/RU=` 嚴格限定 Yahoo 網域、`?si=` 嚴格限定 YouTube、移除任意 `data-url` 覆蓋）。
- **修復**：根除懸停卡滑入子元素/徽章誤關 Bug (`isTransitLocked`)、非同步懸停競態覆蓋 (`hoverRequestSeq`)、100% XSS 跳脫防護、CSP 免疫內建 Emoji 國旗、直連 `free.freeipapi.com` 避免 307 跳轉、Google 翻譯自動分批防 414 錯誤、語言清單記憶體快取、設定預覽關閉無痕復原，以及原始 XML / SVG / JSON 文件防呆保護。
