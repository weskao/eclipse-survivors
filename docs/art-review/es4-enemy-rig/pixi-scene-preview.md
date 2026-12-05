# Battle 場景光效 PixiJS 預覽

在專案根目錄執行 `make dev-pixi`，進入戰鬥即可看見新版骨骼與場景光效。不需要打開 QA 面板。
`make dev-rig` 保持原本的骨骼預覽；以同一視窗移除 `es4PixiSceneQa=1` 即可用原天氣效果做 A/B 對照。
亦可在 `make phone-rig` 顯示的同一 Wi-Fi 網址開啟 `/?es4HeroRigQa=1&es4PixiSceneQa=1`。

- 四區各有不同色溫、雙層柔光與光塵、斜雨、飛雪或上升餘燼。新版光效不使用全畫面閃白。
- 光效在地圖上、角色和預警下方，不覆蓋攻擊範圍、血條與 HUD。此功能不更動角色骨骼、攻擊判定、地形或關卡進度。
- 使用現有 Battle PixiJS WebGL context，最多重用 50 個 Sprite 與一張 64×64 紋理，無第二個 ticker。天氣有獨立的單次合成，並非整張地圖改由 WebGL 重繪。
- 高於 350 萬實體像素、任一邊高於 4096、WebGL 載入未完成或失效時，保持 Canvas 天氣。減少動態效果以及低環境特效密度仍可停用這層。
- 目前只供 DEV 比較，不改正式版。這是畫面優化，不代表手機 FPS 已提升；Pixi 到 Canvas 的合成有成本，應另行量測。舊的手機骨骼 A/B 不需加上此參數。

重跑瀏覽器驗證（需要 Playwright）：

```sh
PREVIEW_URL=http://localhost:5173/ node scripts/es4-pixi-scene-browser-qa.mjs
PIXI_SCENE_QA_ENGINE=webkit PREVIEW_URL=http://localhost:5173/ node scripts/es4-pixi-scene-browser-qa.mjs
```

## 手機畫面比較（選用，與骨骼驗收分開）

維持同一部手機、同一瀏覽器、場景、英雄、畫質、動態效果設定及戰鬥時段。使用同一個區網預覽網址：

- 原天氣：`/?es4HeroRigQa=1&es4PhonePerfQa=1&es4PixiPerfQa=1`
- Pixi 天氣：`/?es4HeroRigQa=1&es4PhonePerfQa=1&es4PixiPerfQa=1&es4PixiSceneQa=1`

在前景不中斷戰鬥約 20 秒，回大廳後複製完整報告。檢查 `pixiComparison`：
`backingSize` 是主戰鬥 Canvas 的實際像素尺寸；`biome` 是場景編號（從 0 開始）。
場景和尺寸應一致。若該欄位為 null，表示樣本首尾不一致或缺少讀值，不用來比較。
新版要有 `pixiPasses > 0` 才確定送繪；`canvasFallbacks` 記錄等待、故障等造成的原天氣回退，
不是原天氣對照組的幀數。兩者都為零時不能當成 Pixi 已執行。這些是 20 秒樣本內的送繪次數，
不是 GPU 時間或 FPS；回呼間隔有差異時，先核對實際畫布大小與戰鬥負載，不單憑瀏覽器 DPR 判定。
