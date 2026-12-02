# ES5 Batch 05 · Monster Evolution I

Stage 03 的五種進化魔物，各有六格透明戰鬥姿勢。PNG 為可編輯圖集，DEV 遊戲載入同尺寸的 WebP。從左到右依序對應原戰鬥圖集的六格。解碼尺寸為實際繪製尺寸的三倍；原始生成解析度仍待核對（QA_PENDING）。

| 角色 | 原戰鬥角色 | 每格 px |
|---|---|---:|
| Phantom Hunter | Shadow Assassin | 438 |
| Abyss Priest | Necromancer | 504 |
| Night Sniper | Dark Archer | 462 |
| Corruption Apostle | Plague Carrier | 528 |
| Spellguard | Shield Guardian | 594 |

素材與接線來自已入 Git 的 `60c007dd`，無須另行下載或匯入 ZIP。[素材清單](manifest.json)記錄檔案 SHA-256、實測格線、畫面錨點與透明輪廓檢查。原始 PNG 與接觸表保留在該批次分支，不複製到 Stage 03；WebP 只在 DEV 專用入口載入，不得進入正式建置。

在專用分支執行 `make dev-unlocked`，於 Vite 顯示的網址加上 `/?es5Variants=1`，進入支援 D2 的戰鬥模式。這個開發入口會讓符合條件的五種基礎怪以進化型出場。一般遊戲維持 Stage 03 原有出怪設定及美術。這不是發行驗收。
