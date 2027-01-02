# 臺南家齊高中 3D 校園漫遊 · 夜間逃脫版

**[開啟校園漫遊](https://tong331.github.io/CCSH_model/)**　·　**[開始逃脫](https://tong331.github.io/CCSH_model/?game=1)**　·　[玩法規劃](knowledge/plan.md)　·　[建模進度](docs/建模進度.md)　·　[部署狀態](https://github.com/Tong331/CCSH_model/actions/workflows/pages.yml)

> 本專案 fork 自 [timcsy/CCSH_model](https://github.com/timcsy/CCSH_model)。校園模型、路線與建模文件來自上游（同步至 2026-12-20），本 fork 在其上加入夜間場景與遊戲玩法，見[與上游的差異](#與上游的差異)。

用手機或電腦瀏覽器就能逛校園。可以從健康路校門穿過穿堂到操場，也可以切換鳥瞰，從上方看忠孝樓、仁愛樓、信義樓和圖書館的相對位置。模型用 Three.js 建立，開啟網頁不需要安裝 Blender。

校園輪廓參考校方地圖和衛星影像，局部空間再依實拍影片修正。**目前只有部分樓層和室內路線開放**。尺寸、通道終點和階數包含估算，請勿用於現場導航或無障礙動線判斷。

## 與上游的差異

| 功能 | 狀態 | 說明 |
| --- | --- | --- |
| 夜間場景 | 已完成 | 天空、霧色和環境光改為夜間配色，含星點與月光暈。 |
| 跳躍 | 已完成 | 步行時按空白鍵起跳，落回目前地面或樓梯高度。鳥瞰和高處觀察點不跳。 |
| 照片傳送門 | 原型 | 按 F 拍下眼前位置，走到別處按 E 把照片立在面前。照片裡是拍攝地點的即時畫面，走進去就回到拍攝點。一次只有一個入口。 |
| 靈異校園逃脫《最後一次點名》 | 主線骨架可玩 | 晚自習醒來想回家，校門卻被鐵鍊鎖住，喪屍教官現身。躲進廁所後遇見 2008 年的學姊，替她找回畢業展的三件展品，她才說出側門鑰匙藏在教官室行事曆白板後面。教官室的門要輸入值星簿上的密碼。拿到鑰匙後三個教官全部出動，而且更快、看得更遠。舞蹈關已完成：跟著教室中央的舞者模特跳完一整首（約 45 秒、32 步），錯一步她就貼到面前、整首重來；鏡子裡會多出教室裡沒有的舞者。印染和宴席兩關目前以「進教室拿展品」代替，之後做成謎題。 |

逃脫模式的學姊、霸凌、畢業展與靈異事件皆為虛構，教官亦為虛構角色，與真實人物和學校事件無關。

在網址後加上 `?game=1`，或在電腦版左下角的按鍵提示點「開始逃脫」，會從開場進入逃脫模式。不加參數則是原本的自由漫遊。

## 第一次逛，從這三條路開始

| 想看什麼 | 從哪裡開始 | 怎麼走 |
| --- | --- | --- |
| 校門和穿堂 | 選「校門」 | 朝藍色電梯前進，穿過一樓穿堂，往操場方向下階。抬頭看上層的紫色連橋。 |
| 12 月 18 日走拍 | 選「12/18 · B1 往永福路出口」 | B1 出口 → 永福路 → 忠孝樓西棟一樓 → 二樓木坡道 → 白磚走廊 → 電梯旁木橋 → 四維樓 → 信義樓北廊 → 教資中心二樓 → 四樓往仁愛樓方向。 |
| 忠孝樓西棟兩座樓梯 | 在「校內與沿街視角」找「永福路端 · 二樓面向櫃牆」 | 面向木櫃，右轉往操場側白磚梯，左轉往健康路側方孔牆梯。選「西棟方格牆梯 · 一樓起步」可連續走到三樓。 |
| 圖書館前廣場 | 選「圖書館 · 黃色入口」 | 沿中央扶手之間走上階梯，轉身回望操場。圖書館內部尚未開放。 |

迷路時選「校門」回到入口。只想確認方位，可以切換「鳥瞰」，再選「回到步行」回到原站位。

## 操作方式

手機點右下角 **•••** 展開地點與視角，輕點場景收起。走路時可一手推搖桿、另一手轉頭。

| 操作 | 手機 | 電腦 |
| --- | --- | --- |
| 行走 | 左下搖桿控制方向和速度，放開停步 | WASD，按住 Shift 快走 |
| 環顧 | 單指拖曳場景 | 方向鍵（左右轉、上下抬頭低頭）或滑鼠拖曳 |
| 步行時看細節 | 雙指縮放 1–4 倍，點「重設縮放」復原 | 靠近想看的位置 |
| 跳躍 | 尚無按鈕 | 空白鍵 |
| 照片傳送門（漫遊模式） | 尚無按鈕 | F 拍攝，E 放置，右鍵收回手上的照片 |
| 互動（逃脫模式） | 點畫面下方的提示 | E 開門、查看、拿取；Tab 開啟線索紀錄；密碼鎖用數字鍵輸入，Esc 離開 |
| 切換鳥瞰 | 點「鳥瞰」 | 按 M 或點「鳥瞰」 |
| 鳥瞰平移與縮放 | 單指拖曳，雙指縮放 1–16 倍，也可同時平移 | 拖曳平移，滾輪縮放 |

鳥瞰可切換正俯視與斜視、隱藏樓名，或用「重設鳥瞰」回到全校範圍。

## 校園模型進度（上游）

以下是上游截至 2026-12-20 的建模紀錄，本 fork 沒有改動校園幾何。

截至 2026-12-19，模型修到[第 277 批](docs/建模進度.md)，仁愛樓二、三樓已平接信義樓與教資中心，北端共用四樓的斜轉角，仁愛樓與信義樓各自的三、四樓共用走廊配置。信義樓二至四樓已對齊主走廊、操場側邊線和仁愛樓轉角，二樓保留坡道與短階。信義樓操場側外牆已依實拍校正圓窗、樓板邊緣和屋頂輪廓。二至四樓從水槽到東側圓窗的外廊維持直線，至仁愛樓才斜轉。四樓可查看[仁愛樓四樓轉角柱與斜向平台](docs/20261219-第266批仁愛樓四樓轉角柱與斜向平台.md)。頁面上的 v0.43 是早期版本標記，批次編號用來追蹤後續影片比對。

[查看第 139 批的 23 段實拍與模型差異](docs/20261218-100416-動線核對.md)。四維樓下行梯和圓窗旁側梯只建出畫面可見的部分，出口未確認，暫不開放。北側木坡道接回圓窗的位置為推估。電梯只做外觀。

- **已可試走**　忠孝樓西棟兩座樓梯、二樓短階與白磚走廊、健康路側樓梯和地下停車區的部分路段。
- **仍在校正**　白磚梯的木扶手在模型裡太早露出，回望門口時桌子與梯口間距偏大。三樓東棟辦公室後方通道的盡端、五樓公告牆後方的繞行方向仍未確認。

| 文件 | 內容 |
| --- | --- |
| [建模進度](docs/建模進度.md) | 分區進度、可走路線與已知落差 |
| [全片結構對照](docs/全片結構對照.md) | 九支影片的時間索引、畫面觀察與逐批修改 |
| [建築尺寸紀錄](docs/建築尺寸紀錄.md) | 尺寸依據、估算值與使用限制 |
| [素材分析紀錄](docs/素材分析紀錄.md) | 地圖、街景、照片與影片如何交叉核對 |
| [待拍攝清單](docs/待拍攝清單.md) | 尚缺的角度、錄影方式與素材整理 |
| [早期版本沿革](docs/版本沿革.md) | v0.2 至 v0.43 的歷史紀錄與來源 |

## 本機開發與發布

準備 Node.js 和 Google Chrome。CI 使用 Node.js 24，本機以 Node.js 22.17 實測建置與測試皆通過。從專案根目錄執行以下指令。

```sh
npm ci
npm run build:pages
npm test
```

用 Chrome 開啟 `dist/index.html` 預覽。修改程式後用 `npm run build` 更新根目錄的 `campus.js`，要同步更新 `dist/` 則執行 `npm run build:pages`。測試涵蓋樓梯高度、碰撞、路線、廣場、跑道與模擬手機手勢，以及本 fork 的傳送門、跳躍、逃脫開場和逃脫流程（[tests/portal.cjs](tests/portal.cjs)、[tests/intro.cjs](tests/intro.cjs)、[tests/escape.cjs](tests/escape.cjs)）。開場測試用 `?game=1&quick` 略過語音並加速字幕。實景相似度仍需逐段對照影片。

- [src/game/escape.js](src/game/escape.js) 定義逃脫的劇情流程、任務旗標、活動範圍與封鎖處的障礙物、側門，以及三個教官的巡查、搜索與追逐。室內房間在 [src/game/rooms.js](src/game/rooms.js)（校園模型沒有室內，房間是另外蓋的灰盒，從走廊上的門進出），學姊在 [src/game/senior.js](src/game/senior.js)，密碼鍵盤和線索紀錄在 [src/game/panels.js](src/game/panels.js)，舞蹈關的舞步時間軸與判定在 [src/game/dance.js](src/game/dance.js)、舞者模型在 [src/game/dancer.js](src/game/dancer.js)，教官的外觀在 [src/game/instructor.js](src/game/instructor.js)。`node scripts/record-playthrough.cjs --gpu` 會錄下機器人從開始畫面玩到逃脫的影片（需要 ffmpeg）。影片裡廣播、教官和學姊的人聲，是錄完後用 Windows 內建的中文語音（[scripts/speak.ps1](scripts/speak.ps1)）離線唸出來再混進音軌的；在其他系統上錄，影片只會有音效。
- [src/game/intro.js](src/game/intro.js) 是醒來的開場，[src/game/broadcast.js](src/game/broadcast.js) 負責字幕與朗讀，[src/game/sound.js](src/game/sound.js) 即時合成所有音效。傳送門、跳躍和遊戲模式的接線在 [src/main.js](src/main.js)。
- [src/main.js](src/main.js) 整合場景和視角，[src/controls/gestures.js](src/controls/gestures.js) 處理觸控與鳥瞰。
- [src/buildings/zhongxiao/west-stair.js](src/buildings/zhongxiao/west-stair.js) 和 [src/buildings/zhongxiao/white-passage.js](src/buildings/zhongxiao/white-passage.js) 定義西棟雙梯、平台與走廊。[data/campus.json](data/campus.json) 記錄校園配置。
- 新素材放在本機 `references/inbox/`。原片、照片和私人比對頁不隨網站發布，公開文件裡的素材編號可用來對照原始工作區。
- 推送至 `main` 後，[GitHub Actions](.github/workflows/pages.yml) 會重新建置、測試，通過後將 `dist/` 發布到 Pages。網站只包含 `index.html`、`campus.js` 和 `three-LICENSE.txt`。

[效能實測與優化紀錄](docs/performance/README.md)

### 模型與效能維護

- [建築](src/buildings/) 分為忠孝樓、仁愛樓、北側、西側及地下停車區。
- [跨棟動線](src/routes/) 保留各座樓梯與連廊的高差和幾何。[行走判定](src/core/navigation.js) 整合移動、地坪與碰撞。
- [場景組裝](src/core/renderer.js) 管理靜態批次與反射。[空間索引](src/core/regions.js)、[可見性](src/core/visibility.js) 和[遠近細節](src/core/detail.js) 負責減少繪製負擔。
- [環境](src/environment/)、[材質](src/materials/) 與[操作](src/controls/) 各自維護。[入口](src/main.js) 負責組裝、導航與畫面更新。修改外觀請從[校舍立面](src/buildings/facades.js)、[忠孝樓正面](src/buildings/zhongxiao/frontage.js)、[操場](src/environment/court.js)或[植栽與周邊](src/environment/landscape.js)開始。

[建模程式拆分、首次載入與漫遊實測](docs/performance/phase2.md)
