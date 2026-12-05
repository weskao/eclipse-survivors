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
