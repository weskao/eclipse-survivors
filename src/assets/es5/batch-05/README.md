# ES5 Batch 05 · Monster Evolution I

Stage 03 的五種進化魔物，各有六格透明戰鬥姿勢。PNG 為可編輯圖集，遊戲載入同尺寸的無損 WebP。從左到右依序對應原戰鬥圖集的六格。各格邊長為戰場繪製尺寸的三倍。

| 角色 | 原戰鬥角色 | 每格 px |
|---|---|---:|
| Phantom Hunter | Shadow Assassin | 438 |
| Abyss Priest | Necromancer | 504 |
| Night Sniper | Dark Archer | 462 |
| Corruption Apostle | Plague Carrier | 528 |
| Spellguard | Shield Guardian | 594 |

在 Stage 03 checkout 解壓 ZIP 內的 import.sh 並執行。腳本會驗證 Git bundle，在專用分支匯入程式與素材。已經匯入可重跑。來源基準為 6303b941。

在專用分支執行 `make dev-unlocked`，於 Vite 顯示的網址加上 `/?es5Variants=1`，進入支援 D2 的戰鬥模式。這個開發入口會讓符合條件的五種基礎怪以進化型出場。一般遊戲維持 Stage 03 原有出怪設定。
