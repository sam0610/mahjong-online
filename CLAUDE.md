# CLAUDE.md — 港式麻雀(mahjong-online)

開工前先讀 `README.md`,入面有完整交接(檔案結構、伺服器、Secrets、測試、各功能)。呢份檔只記**點樣同 Sam 合作**,同埋 README 未寫到嘅決定。

## 溝通
- 用**繁體中文(廣東話口語)**回覆。
- Sam 鍾意**先睇 mock 先決定**:新介面或者大改動,先出幾個版本(真遊戲截圖最好)畀佢揀,唔好未問就直接做入遊戲。
- 改完之後,用 Playwright 喺本機開 `index.html` 截圖畀佢睇。電腦版用 1280×800,有需要就加手機版 390×844。

## Git / 部署規則(好重要)
- **未聽到 Sam 講「push」(或者「PUSH」)之前,唔好 push 上 `main`。** 可以 commit,但要等佢講先推。「唔好輸出住」即係未好推。
- push 上 `main` 一兩分鐘後 GitHub Pages 就生效;改到 `server/**` 或者 `index.html`,GitHub Actions 會自動部署 Cloudflare Worker。
- 部署一定要保留 `--keep-vars`,否則 Cloudflare 上面嘅 `GAME_PW` / `CHEAT_PW` 會被洗走。
- **每次改 `index.html` 都要加版本號**:`var VERSION='YYYY.MM.DD #N'`,N 每次 +1(Sam 靠頁首個 #N 分辨係咪最新版)。
- 唔好改 repo 可見度。

## 測試方法
- 引擎 / 伺服器:`cd server && npm install && npm test`(改咗引擎區塊要跑)。
- 介面:本機 `python3 -m http.server`,用 Playwright 開。開新局有密碼閘,測試時可以整一個臨時副本,將 `function pwOK(){return false;}` 改做 `return true`,用完記得刪,唔好 commit。
- 冇伺服器時,開房大廳會停喺「連線中」,要喺臨時副本入面假 `U.code` 同座位資料先截到圖。

## 設計取向(Sam 已決定)
- 家人主要用 iPad 同電腦玩,一次通常只開一間房。
- 闊屏(闊 ≥900px、高 ≥560px)同手機係兩套佈局。改其中一套,唔好整壞另一套。
- 手機打橫 = 「一人一行」(Sam 揀定):`drawRows()` 畫、`fitRows()` 計牌大細(唔夠位縮到 17px,再唔夠就收起最早嗰啲,「+N」掣睇返晒)、`dpopShow()` 彈出打牌角色 + 大牌。`body.lrows` 係開關;擲骰、完場、除錯睇牌用返舊版面。
- 唔好用任天堂等版權角色。角色圖由 Sam 用其他 AI 畫好畀你,你負責切圖(去白底、加返白邊、縮細、存 WebP)。
- 電腦玩家只會食大牌(混一色 / 清一色 / 對對糊 / 三元等),三個難度都係。
- 遊戲入面嘅隱藏功能(金手指、氹模式)唔好喺公開介面露出任何標記。

## 聖誕主題(臨時,2026 年 12 月加)
- 開關:`index.html` 嘅 `XMAS_DEFAULT`(全部人預設開 / 閂)+ 每部機「設定 → 聖誕主題」(存 `localStorage` 嘅 `mj_xmas`)。開咗會喺 `<html>` 加 `data-xmas`,所有聖誕樣式都寫喺 `html[data-xmas] …` 之下;閂咗一定要同原本版面一模一樣。
- 角色圖:`img/<角色>-xmas/`,清單喺 `XMAS_IMG`,用 `chImg(角色,檔名)` 攞圖路徑。有聖誕版就用,冇就自動用返原圖。
- 牌枱裝飾:`img/xmas-deco/`,位置喺 `XDECO`(由 Sam 用「聖誕裝飾執位」Artifact 擺好,以 1280×800、`--pw` 29.4 為準,按 `--pw` 比例縮放)。`#xmasL` 墊喺牌底(枱布 + 四角),`#xmasT` 只放圍住中間風圈嘅擺設。Sam 再貼執位 JSON 嚟,就照住更新 `XDECO`。
- 開房 / 等開始畫面亦有聖誕樣式(綠底雪花、松枝、紅色房號牌);手機收埋聖誕樹 / 雪人。
- 未做:聖誕鈴聲(Sam 考慮自己搵現成音效檔)。
- 過節後:Sam 想閂就將 `XMAS_DEFAULT` 改 `false`;想完全移除,就刪 `html[data-xmas]` 樣式、`XMAS_*` / `XDECO` / `xmasLayer` 同 `img/*-xmas`、`img/xmas-deco`。

## 節日主題包(2026.12 起,通用做法)
- 新節日唔使再改遊戲程式:用 `tools/theme.html`(GitHub Pages 上面,網址 `…/tools/theme.html`)。Sam 貼 Gemini 出嘅圖,撳 Submit,頁面經 GitHub API(Sam 自己嘅 fine-grained token,存喺佢部機 `localStorage`)一次 commit 上 `main`。
- 主題包位置:`img/themes/<id>/table.webp`(闊屏牌枱底圖,16:10,1600×1000)+ `img/themes/<id>/<角色>/<key>.webp`;`img/themes/index.json` 列出所有主題(`id`、`name`、`v`、`table`、`chars`)。遊戲啟動時讀 `index.json`(`loadThemes`),冇圖就用返原圖。
- **枱布拼接(`layout`,可選)**:`index.json` 主題有 `layout` 就由 `thmCompose()` 用 canvas 拼枱布:底紋平鋪(`tile`)+ 四角裝飾貼角(`tl/tr/bl/br`)+ 中間擺設跟風圈(`mid/midc/midr`),全部等比縮放,任何窗口都唔變形。座標係原圖像素,`w/h` 要同圖一致,唔一致或者冇 `layout` 就成張拉闊(`100% 100%`)。而家冇主題用緊;工具頁換枱布圖會刪走 `layout`,改用自動拼接。
- **自動拼接(`auto:1`,新主題預設)**:Sam 唔想自己執位,由 Gemini 出成張佈置好嘅圖。`theme-auto.js`(遊戲同 `tools/theme.html` 共用一份)`ThmAuto.build(圖)` 認出底紋、裝飾同花邊,`ThmAuto.draw(…)` 按窗口重拼,裝飾等比縮放;認唔到乾淨底紋就回 `null`,用返成張拉闊。唔好用 `ctx.filter`(舊 iPad Safari 冇)。遊戲用到先載入,用 `VERSION` 做快取鍵,所以改 `theme-auto.js` 都要加版本號。優先次序:`layout` > `auto` > 拉闊。工具頁第 3 步有四種窗口預覽同開關。`xmaspack` 喺 2026.12.24 由 Sam 換咗新枱布,已改用 `auto`。
- **虛線框**:Gemini 會照抄版面範本圖嘅虛線,所以工具頁已經冇咗範本圖下載,提示詞亦寫明唔准畫框。`theme-auto.js` 嘅 `unline()` 會喺拼接前搵出幼長直線(兩邊都係枱布底色先算)補返底色。
- **一鍵生成設定**(工具頁第 1 步,Sam 要求):打節日名 → Gemini 填好元素、顏色、四角佈置、牌背圖案、中間風格、配色、每個角色 20 個動作,之後 Sam 自己 tune(直接改字、🎲 單項重諗、🔒 鎖)。草稿存 `localStorage` 嘅 `mjt_plan_<代號>`(新主題 `@new`,Submit 後搬去新代號),唔會寫入 repo。
- **動作唔重複**(Sam 投訴過):動作按「主題 × 角色」分開存;`makeRec()` 由程式派姿勢 / 鏡頭 / 道具(同角色唔重複、同一格唔同角色唔重複),Gemini 只負責寫;`sim()` 查重,似就自動重諗一次。角色性格喺 `PERS`,每部機可以改(`mjt_pers_<角色>`)。角色圖提示詞要寫明「唔好照抄附圖嘅姿勢」。
- **一定要有麻雀元素**(Sam 投訴過少咗):`TILE` 列明 11 個打牌動作 + 3 個聊天貼紙嘅麻雀牌/骰仔元素,`makeRec()` 逐角色派唔同款,漏咗會重諗一次;動作文字冇提到牌,`actOf()` 喺出圖提示詞自動補返。節日道具只做襯托。
- 遊戲設定 → 「節日主題」逐個切換:無 → 聖誕(舊版,照舊) → 主題包。主題包同聖誕二揀一。手機版冇牌枱,所以只有闊屏牌枱底圖。
- 工具頁負責去白底、加白邊、縮細、轉 WebP、拼貼圖切割同 Gemini 提示詞。改咗角色 key(`SL`)要同遊戲 `chImg` 用嘅 key 一致。

## 自訂角色(2026.12 起)
- 工具頁 `tools/theme.html` 下拉揀「👤 自訂角色(基本款)」:新增 / 刪除角色(代號 `^[a-z0-9_-]{2,20}$` + 名),最少要有 頭像 + 開場,其餘動作冇圖就用開場圖。Submit 寫去 `img/characters/<id>/<key>.webp` + `img/characters/index.json`(`[{id,name,keys,v}]`)。
- 遊戲啟動 `loadChars()` 讀 `index.json`,推入 `CH_CHARS` / `CHAT_CH` / `CHARS` / `CH_WAIT`;`chImg` 對自訂角色用 `key → opening → avatar`。節日主題包入面亦可以放自訂角色嘅節日版。
- 伺服器 / 引擎只驗角色 id 格式(`chOkId`),唔再用固定白名單,所以加角色唔使重新部署 Worker(但今次改引擎要部署一次)。
- **節日牌背**(Sam 揀定:白色圖案、透明 80%):`pal.motif`(名)+ `pal.mpath`(100×100 單一 SVG path)+ `pal.mo`(透明度 %)。圖案定義只喺工具頁 `MOTS`,Submit 時連 path 寫入 `index.json`,所以加新圖案唔使改遊戲;遊戲由 `palMotif()` 畫,底色用 `pal.back`。冇 `mpath` 就用返 `pattern` 花紋。`xmaspack` 未轉(Sam 話聖誕唔郁)。
- **牌背圖**(Gemini 出,優先過上面嘅圖案):`img/themes/<id>/back.webp`(直向 19:26,304×416),`index.json` 主題有 `back:1` + `backc`(圖嘅底色,做牌邊同側面)。提示詞要求**亮面水晶牌**質感(Sam 揀定,唔好改返平面)。工具頁 3c 上載,`backFile()` 自動裁白邊、圓角、陰影。左右家啲牌打橫,圖案用 `::before` 跟牌轉 ±90°(同花牌一致;Sam 話唔轉好怪),唔好改返企直。
- 配色(`pal`)已寫入主題 `index.json`,由遊戲 `palVars()` 套用。

## 工具頁草稿:儲存但未發佈(2026.12 起)
- 圖同設定改完約 0.7 秒自動存入瀏覽器 IndexedDB(`mjt_drafts`);**只喺嗰部機**,唔會上 repo,遊戲睇唔到。Submit 成功先刪草稿,失敗會保留。
- 每個主題一份(`dKey()`):已上線用代號、自訂角色用 `@chars`、新主題用 `@new`;新主題有名就自動變 `@d:xxx`,可以幾份並存,喺下拉選單揀。文字 / 動作照舊喺 `localStorage` 嘅 `mjt_plan_<key>`。
- 轉主題前 `dFlush()`,讀緊草稿時 `D.ready=false` 唔准寫,免得空白狀態蓋咗草稿。加新狀態(`S.xxx`)要發佈嘅話,記得加入 `dSnap()` 同 `dLoad()`。

## 工具頁版面(2026.12.30 起,Sam 揀 A 版「分步」)
- 頁頂得:主題下拉、「已自動儲存」、⚙。四步 `#p1`–`#p4`(設定 / 牌枱同牌背 / 角色 / 發佈),`goStep(n)` 一次只顯示一步;自訂角色只有後兩步。⚙(`#mSet`)放 Token、Key、模型清單、去底強度、按檔名放圖、捨棄草稿、刪除主題。
- **保持簡潔**(Sam 嫌舊版太花):唔好加長說明、唔好成段顯示提示詞(只有「複製提示詞」,`promptOf(key)` 撳嗰陣先砌)、少用 emoji;有問題先出提示。
- **角色頁以拼貼為主**:`SHEETS` 三張(6+6+8)。「放入拼貼圖」自動切割、按次序入格;`gridMerge()` 用行列位置將分開咗嘅文字併返埋;數目唔夾先彈 `#mColl` 人手配對。撳一格出細窗 `#pop`(改動作 / 重諗 / 鎖 / 換單張 / 單張提示詞)。
- 冇「儲存草稿」掣:新主題一有名就自動變 `@d:xxx`(`dSave()`)。重開頁面會返去上次嗰個主題(`mjt_last`)。

## 出圖方法
- **只用 Gemini 複製貼上 / 拖圖**。Cloudflare Workers AI 直接出圖(工具頁 ☁ 掣 + Worker `/art`)2026.12.25 加過,2026.12.30 由 Sam 要求移除;要翻查就睇 commit `b119d6a`。唔好未問就加返。
