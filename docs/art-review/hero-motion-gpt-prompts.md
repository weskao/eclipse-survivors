# 六位英雄全狀態連續動作圖：GPT 生圖 Prompt

把本檔整份交給 ChatGPT（GPT 圖像生成），之後**一次要一張** sprite sheet，例如：

```
knight / run / SE / sheet 1 of 2
```

GPT 依 §0 的規則，把 §1–§6 的段落組成英文 prompt 後出圖。產出的圖都是**候選素材**（`QA_PENDING`），要先經過 §8 的專案端處理和 QA，才能進遊戲。

---

## 0. 給 GPT 的指令（每次對話開頭貼一次）

```
You generate game sprite sheets for an ORIGINAL dark-fantasy top-down survivors game.
I will request ONE sheet at a time as:  <hero> / <action> / <direction> / sheet <k> of <n>

Build the image prompt by concatenating, in this order:
  1. §1 Sheet spec — template A, B or C, as §4 lists for that action and sheet
  2. §2 Camera + the line for <direction>, and the hand-placement row for <direction>
  3. §3 Identity block for <hero>
  4. §4 Frame list for <action>, only the frames that belong to sheet <k>, plus the
     hero-specific motion for basic/special
  5. §6 Negative rules
For VFX requests (<hero> / vfx / <id>) use §5 instead of §2–§4.

Always treat the attached canonical portrait as the identity reference: same face, hair,
body build, costume, colors, weapon design and weapon hand.
When I attach an earlier sheet of the same hero, match its scale, ground line,
lighting and costume exactly; for "sheet 2 of 2" continue the frame numbering so the
motion flows directly on from the last frame of sheet 1.
Output exactly one image. No commentary, no text inside the image.
```

---

## 1. Sheet 規格

每格都是 **512 × 512 px**，大於或等於遊戲內最大顯示尺寸（約 136 × 147 CSS px）的 3 倍。GPT 只輸出得了 1024² 和 1536 × 1024 兩種尺寸，所以不同影格數要用不同模板：

| 模板 | 畫布 | 格數 | 用途 |
| --- | --- | --- | --- |
| A | 1536 × 1024 | 3 欄 × 2 列 = 6 格 | 6 格的動作或動作片段 |
| B | 1024 × 1024 | 2 欄 × 2 列 = 4 格 | 4 格的動作或動作片段 |
| C | 1024 × 1024 | 1 格 | 大範圍 AoE 特效，一張圖放一格（見 §5） |

```
SHEET SPEC (template A): One image 1536x1024 px, fully transparent background (real alpha).
An invisible grid of exactly 3 columns x 2 rows; every cell is 512x512 px.
Frames read left-to-right, top-to-bottom: row 1 = frames {a}-{a+2}, row 2 = frames {a+3}-{a+5}.
Each cell holds ONE complete frame of the same single character.
Ground line: the planted sole touches y=480 px inside every cell; the pelvis is centered at
x=256 px of the cell. The character never drifts: only the animated body parts move.
Identical scale in every frame: standing crown-to-sole height = {H} px (from §3).
Everything, including the weapon, hair, cape and halo, stays inside its own cell with at
least 16 px of empty margin; nothing touches or crosses a cell boundary.
No grid lines, borders, labels, frame numbers or text.
```

模板 B 只改兩處：`One image 1024x1024 px`、`exactly 2 columns x 2 rows`（row 1 = 影格 {a}–{a+1}，row 2 = 影格 {a+2}–{a+3}）。

如果 GPT 輸出不了透明背景，改用純色背景再去背：`#00FF00`，Ranger 因為全身綠色，改用 `#FF00FF`。背景必須是無漸層、無陰影的純色。

---

## 2. 鏡頭與 8 個方向

方向編號照遊戲順序：`0=E, 1=SE, 2=S, 3=SW, 4=W, 5=NW, 6=N, 7=NE`。

```
CAMERA: fixed high three-quarter view looking down about 30 degrees, same camera height,
distance and lens for every direction. The character turns; the camera never moves.
Orthographic feel, no wide-angle distortion. Soft key light from the upper left in every
direction (lighting does NOT rotate with the character).
```

| 方向 | Direction line（貼進 prompt） |
| --- | --- |
| E | Facing EAST: the character faces screen-right, right-side three-quarter profile; we mostly see the character's RIGHT side. |
| SE | Facing SOUTH-EAST: turned toward the lower-right of the screen; we see the front and the right side, face in three-quarter. |
| S | Facing SOUTH: facing the viewer, toward the bottom of the screen; front view, face fully visible. |
| SW | Facing SOUTH-WEST: turned toward the lower-left; we see the front and the LEFT side, face in three-quarter. |
| W | Facing WEST: the character faces screen-left, left-side three-quarter profile; we mostly see the character's LEFT side. |
| NW | Facing NORTH-WEST: turned away toward the upper-left; we see the back and the left side, face hidden except a sliver of cheek. |
| N | Facing NORTH: back to the viewer, moving into the screen; back view, face not visible. |
| NE | Facing NORTH-EAST: turned away toward the upper-right; we see the back and the RIGHT side, face hidden except a sliver of cheek. |

### 雙手在畫面中的位置

禁止左右鏡像。W/SW/NW 不能翻轉 E/SE/NE 的圖來用，否則武器會換到另一隻手。下表也要一起貼進 prompt：

| 方向 | 解剖學上的右手（RIGHT hand） | 解剖學上的左手（LEFT hand） |
| --- | --- | --- |
| E | near side, in front of the body, toward the viewer | far side, partly hidden behind the torso |
| SE | image-left, near side | image-right, far side |
| S | image-left | image-right |
| SW | image-left, far side (partly behind the torso) | image-right, near side |
| W | far side, mostly hidden behind the body | near side, toward the viewer |
| NW | image-right, far side | image-left, near side |
| N | image-right (seen from behind) | image-left (seen from behind) |
| NE | image-right, near side | image-left, far side |

Prompt 句型：`Weapon hands for this direction: RIGHT hand = <右手欄>; LEFT hand = <左手欄>.`

---

## 3. 英雄身分

每次出圖都要附上該英雄的 canonical 參考圖（repo 相對路徑）。`{H}` 是站姿的頭頂到腳底高度，等於遊戲內身高 × 3。

### knight：曙鋼騎士 Dawnsteel Knight

參考圖：`src/assets/knight.webp`，H = 382 px

```
HERO: "Dawnsteel Knight", a young man with short tousled ash-blond hair and a determined face,
no helmet. Full dark-steel plate armor with engraved silver filigree, layered pauldrons and
tassets; deep navy-blue cape and long navy tabard panels. WEAPON: a long straight one-handed
longsword with curled quillons, ALWAYS in his RIGHT hand. Left hand is an empty gauntlet
(no shield). Rigid sword: identical length and shape in every frame.
```

### ranger：夜痕遊俠 Nightmark Ranger

參考圖：`src/assets/ranger.webp`，H = 403 px

```
HERO: "Nightmark Ranger", a young elf woman with pointed ears, long wavy honey-blonde hair and
green eyes. Deep forest-green hooded cloak with gold-thread leaf embroidery, fitted brown
tooled-leather armor and bracers, green skirt panels, tall laced brown boots, a quiver of
arrows strapped on her back. WEAPON: a dark carved recurve longbow with thorny vine ornament,
ALWAYS held in her LEFT hand; the RIGHT hand draws the string. The bow keeps its exact
original curvature and length (rigid, never bends except the string). NO arrow on the
string in any frame: the game adds the nocked arrow itself.
```

### wizard：虛空術士 Void Arcanist

參考圖：`src/assets/wizard.webp`，H = 423 px

```
HERO: "Void Arcanist", a young woman with long wavy silver-lavender hair under a deep purple
hood; layered purple robes and mantle with gold embroidered trim, fitted bodice, slit skirt,
armored boots. WEAPON: a tall dark staff with a clawed ornate head cradling a glowing violet
orb, ALWAYS in her RIGHT hand. LEFT hand is empty and open for gestures: NO orb, flame or
energy in that hand (the game adds held charges itself). Rigid staff: same length every frame.
```

### shadowblade：影刃行者 Shadowblade

參考圖：`src/assets/es2/production/heroes/shadowblade-portrait@3x.webp`，H ≈ 380 px（直立）。他平時是低伏的備戰姿勢，這時高約 320 px。

```
HERO: "Shadowblade", a lean man with dark brown hair and stubble under a deep black hood with
purple lining. Black leather armor with crossed straps, spiked dark pauldrons, violet gem
clasps, belt pouches, buckled boots; long tattered black cloak with a violet underside.
WEAPONS: two curved daggers with violet-glowing edges, one in EACH hand (right and left),
same size and shape in every frame. The dagger glow is allowed; no other effects.
```

### spirit-summoner：靈契召喚師 Spirit Summoner

參考圖：`src/assets/es2/production/heroes/spirit-summoner-portrait@3x.webp`，H = 399 px

```
HERO: "Spirit Summoner", a graceful woman with very long flowing silver-white hair, an ornate
silver headdress with blue gems and crescent ornaments, a small forehead jewel. Layered gown
of translucent white silk and deep navy-blue satin with silver floral embroidery, gold chain
belts, blue tassels, wide flowing sleeves, high leg slit, strappy silver heeled boots.
WEAPON: a tall silver staff with a crescent filigree head cradling a glowing blue orb, blue
tassels, ALWAYS in her RIGHT hand. LEFT hand is empty for gestures. Do NOT draw the spirit
fox, wisps or any companion: those are separate game objects.
```

### crimson-paladin：緋紅聖騎 Crimson Paladin

參考圖：`src/assets/es2/production/heroes/crimson-paladin-portrait@3x.webp`，H = 381 px

```
HERO: "Crimson Paladin", a woman with long wavy copper-red hair tied with a red ribbon and a
golden sunburst halo floating behind her head (keep it attached behind the head in every
frame, including back views). Polished silver plate armor with gold trim, crimson cape with
gold embroidery, crimson tabard with gold cross emblems, cream fringed under-panels.
WEAPONS: a longsword with gold cross-guard, red gem and a faint golden blade glow, ALWAYS in
her RIGHT hand; a silver-gold kite shield with a radiant sunburst-cross emblem, ALWAYS on her
LEFT arm. Both rigid: same size and shape in every frame.
```

---

## 4. 動作與影格

影格數對應遊戲 `src/game/render/animation.ts` 的 `FRAMES`：idle 8、run 10、attack/cast 12、dash 6、hurt 4、death 8、victory 8。

| 動作 `<action>` | 影格 | 分張（模板：影格） | 播放 | 方向 | 優先 |
| --- | --- | --- | --- | --- | --- |
| idle | 8 | B: 1–4、B: 5–8 | loop | 8 | P0 |
| run | 10 | A: 1–6、B: 7–10 | loop | 8 | P0 |
| basic | 12 | A: 1–6、A: 7–12 | one-shot | 8 | P0 |
| special（Q） | 12 | A: 1–6、A: 7–12 | one-shot | 8 | P0 |
| hurt | 4 | B: 1–4 | one-shot | 8 | P0 |
| dash | 6 | A: 1–6 | one-shot | 8 | P1 |
| death | 8 | B: 1–4、B: 5–8 | one-shot（停在最後一格） | 8 | P1 |
| victory | 8 | B: 1–4、B: 5–8 | one-shot（停在最後一格） | S（其餘方向選做） | P2 |

一般動作規則，每張都要貼：

```
MOTION RULES: natural human body mechanics. Real anatomy changes between frames (weight
shift, knee and elbow bend, hip and shoulder rotation, foot roll), clear anticipation ->
action -> follow-through, secondary motion on hair, cape and cloth that lags 1-2 frames behind
the body. Consecutive frames are small, even steps of one continuous motion; never a jump
cut, never a repeated identical frame. Weapon stays gripped by its canonical hand.
```

### idle：8 格 loop

```
IDLE (combat-ready breathing loop, feet never move):
1 neutral ready stance, weight centered, weapon in ready carry
2 inhale begins, chest rises slightly
3 peak inhale, shoulders up a few px, weapon tip lifts slightly
4 exhale begins, cape and hair settle
5 weight drifts slightly onto the back foot
6 lowest point of the breath
7 rising back toward neutral
8 almost frame 1 again, so frame 8 -> frame 1 loops seamlessly
Total body bob no more than about 6 px.
```

### run：10 格 loop，跑兩步

```
RUN (two-step loop, torso leans slightly into the facing direction, cape/hair trail behind):
1 RIGHT foot heel-strike in front, left foot behind
2 down: weight sinks onto the bent right leg (lowest body point)
3 passing: left knee swings forward past the right leg
4 up: push-off from the right toes (highest body point)
5 float: both feet briefly off the ground, left leg reaching forward
6 LEFT foot heel-strike in front, right foot behind
7 down onto the bent left leg
8 passing: right knee swings forward
9 up: push-off from the left toes
10 float, right leg reaching forward -> loops into frame 1
The free arm swings opposite to the legs; the weapon arm keeps the weapon in its carry
position with a smaller swing. The pelvis stays horizontally centered in the cell.
```

### basic：普攻 12 格

```
BASIC ATTACK stages: 1-3 windup (anticipation), 4 hold (peak tension),
5-7 release (5 accelerating, 6 contact/release peak, 7 follow-through),
8-12 recovery, ending in the ready stance that matches idle frame 1.
The attack is aimed in the facing direction.
```

各英雄的主體動作：

- **knight**：右手長劍，劍柄先帶出斜斬。1–3 劍往後拉到右肩上方，軀幹反向扭轉，左臂往前保持平衡。4 蓄力。5 劍柄先往前。6 劍刃朝面向方向斜掃，手臂完全伸直。7 收招到對側低位。8–12 收回成斜持。
- **ranger**：左手持弓，右手拉弦。1 舉弓，左臂朝面向方向伸直。2 右手搭弦。3 拉弦到臉頰。4 滿弓停住（弦上沒有箭）。5 放弦，弦彈回，右手往後甩過耳。6 弓臂穩住，弓身微微後座。7 延續動作。8–12 放下弓，回到斜持。
- **wizard**：施法，用右手法杖。1 舉杖，左手往後收。2–3 聚氣，左掌張開對著杖頭，袍擺翻動。4 停住。5 法杖朝面向方向前刺，左掌同時往前推。6 伸到最遠。7 回彈。8–12 收回成前傾持杖。
- **shadowblade**：雙匕連斬。1–2 低伏，雙匕蓄勢。3 重心往前。4 停住。5 右手匕首橫斬。6 左手反手跟一記交叉斬，兩刀成 X。7 身體扭轉收招。8–12 回到低伏備戰。
- **spirit-summoner**：右手持杖引導靈火。1 杖微抬。2 左手掌心朝上像捧著火（不要畫出火焰）。3 掌心張開。4 停住。5 左手朝面向方向一甩，指引靈體出擊。6 杖頭前傾。7 延續動作。8–12 收回。袖子和裙擺要比手臂晚 1–2 格才跟上。
- **crimson-paladin**：盾擋後揮劍。1–2 左手盾舉到前方，右手劍往後拉。3 踏前一步。4 躲在盾後蓄力。5 劍繞過盾緣揮出。6 斜斬命中最遠點。7 延續動作。8–12 回到持盾在前的守勢。

### special：Q 技能 12 格

- **knight：曙鋼裂地 Dawn Breaker**。1–2 下蹲，雙手握住劍柄。3–4 雙手把劍高舉過頭，身體踮起腳尖往上提。5 到達最高點。6 往下劈。7 劍尖砸進身前地面，膝蓋深屈。8 定住，披風往外揚。9–12 拔劍起身，回到備戰。
- **ranger：星痕穿矢 Starfall Volley**。三連射。1–2 腳步張開，拉弓。3 第一箭放弦。4–5 重新拉弓，瞄準方向往一側偏一點。6 第二箭放弦。7–8 重新拉弓，瞄準方向往另一側偏一點。9 第三箭放弦。10–12 收弓。整段不畫箭。
- **wizard：虛空坍縮 Void Collapse**。1–3 法杖高舉過頭，左手往內收攏能量，頭髮和袍擺被往身體吸。4 停在最高點。5–6 杖尾往地面一砸。7 頭髮和袍擺往外放射狀炸開。8 定住。9–12 收回。
- **shadowblade：影襲 Shadow Assault**。三連擊。1 深蹲。2 爆發往前突進。3 右手第一斬。4 轉身。5 左手反向第二斬。6 旋身。7 雙匕交叉往下的第三斬。8 低姿落地。9–10 起身成弓背潛行姿勢，兜帽壓低，斗篷裹身。11–12 回到備戰。身體一律畫成不透明，潛行時的半透明由遊戲處理。
- **spirit-summoner：靈潮集結 Spirit Rally**。1–3 雙臂張開，把杖高高舉起，像在進行儀式。4 停在最高點，裙擺旋開。5 杖斜斜放下，左手畫出一道大弧。6–7 杖指向面向方向下令。8 定住。9–12 收回。不畫靈體。
- **crimson-paladin：血誓屏障 Blood Oath Barrier**。1–2 劍豎在臉前行誓約禮。3 劍面貼在胸口立誓（不要畫血）。4 停住。5–6 雙腳張開站穩，盾往前下方頂出，劍往後收。7 定在穩固的頂盾姿勢，披風揚起。8 定住。9–12 起身回到守勢。

### hurt：受傷 4 格（從面向方向被擊中）

```
HURT: 1 impact: head and torso snap backward, shoulders hunch, pained expression
2 maximum recoil: one foot slides back, weapon arm flung outward but still gripping
3 regaining balance  4 back to guard (close to idle frame 1). No blood.
```

### dash：衝刺 6 格

```
DASH (one-shot burst in the facing direction): 1 compressed push-off crouch
2 explosive forward lean, front leg extending  3 long low glide stride, body leaning ~25
degrees, cape streaming straight back  4 second glide stride  5 braking: front foot plants,
heel digs in  6 recovering upright into run-ready.
```

### death：倒下 8 格（體面的跪倒，不畫血）

```
DEATH: 1 struck, stagger backward  2 knees buckle  3 drop onto one knee, weapon still held
4 both knees down, torso slumping  5 weapon tip / staff / bow touches the ground for support
6 slumping forward over it  7 head bows, cape settles  8 final collapsed kneeling pose (hold).
Stay within the cell. No blood or gore.
```

### victory：勝利 8 格

```
VICTORY: 1 ready stance  2 straightening up  3 raising the weapon  4 triumphant apex pose
5 hold, slight breath  6 cape/hair billow  7 weapon lowers a little  8 confident final pose (hold).
```

---

## 5. 攻擊特效（VFX，獨立的圖）

特效絕對不能畫進角色圖裡，角色圖也不能出現特效。

```
VFX SHEET SPEC: transparent background (real alpha), template A/B/C from §1, one frame per
cell, NO character, NO weapon, NO ground, NO text. Effect centered in each cell with 16 px
margin. Glows painted as soft alpha falloff (works over dark and light ground), no black
backgrounds. Painted premium dark-fantasy VFX matching the hero palette; not cartoon, not
pixel art. Directional effects (projectiles, slashes, streaks) point/travel toward the RIGHT
(east); the game rotates them. Ground effects are a top-down circular footprint (the game's
hit areas are circles); vertical parts such as light pillars or debris may rise upward.
```

AoE 圖的實際尺寸會依 gameplay 半徑縮放。以 1024 px 一格來算：Knight Q 直徑 380 game px，約 2.7×；Wizard Q 直徑 500，約 2×。這兩張達不到 native 3×，manifest 要記 `native3x: false`。

| hero | id | 內容 | 模板／影格 | 播放 |
| --- | --- | --- | --- | --- |
| knight | k-slash | Dawnsteel slash arc：銀白新月刀光，淡金色邊緣 | A：6 | one-shot |
| knight | k-hit | 鋼鐵火花迸散 | B：4 | one-shot |
| knight | k-q | Dawn Breaker：地面龜裂往外放射，金白色晨光環擴散，碎石與塵土 | C：8 張 | one-shot |
| ranger | r-arrow | 深色木箭桿、鋼箭頭、橄欖綠箭羽，淡淡的銀綠月光尾跡 | B：4 | loop |
| ranger | r-release | 弓弦處的小型綠銀色閃光 | B：4 | one-shot |
| ranger | r-hit | 中箭火花，帶苔葉微光 | B：4 | one-shot |
| ranger | r-star-arrow | 星痕箭：箭身裹著銀藍星光，尾跡有星芒閃點 | B：4 | loop |
| ranger | r-lock | 地面星形瞄準印記，出現後脈動 | A：6 | one-shot |
| ranger | r-star-hit | 星爆 | A：6 | one-shot |
| wizard | w-bolt | 紫黑虛空彈，淡紫外緣，有電弧和拖尾 | B：4 | loop |
| wizard | w-cast | 杖頭法球的施放閃光 | B：4 | one-shot |
| wizard | w-hit | 紫色內爆，啵一聲炸開 | B：4 | one-shot |
| wizard | w-q | Void Collapse：1–4 能量和碎屑螺旋吸入成黑核，5–8 紫色衝擊環炸開，最後散成微光 | C：8 張 | one-shot |
| shadowblade | s-slash | 兩道交叉的紫色匕首刀光 | A：6 | one-shot |
| shadowblade | s-hit | 紫色碎晶火花 | B：4 | one-shot |
| shadowblade | s-streak | Q 突進殘影：紫黑煙霧拖成一條線 | A：6 | one-shot |
| shadowblade | s-mark | 目標身上的三道紫色斬痕 | A：6 | one-shot |
| shadowblade | s-smoke | 潛行煙霧，帶紫色餘燼 | A：6 | one-shot |
| spirit-summoner | m-wisp | 靈火：帶小臉的藍色火焰靈體，有尾巴（同肖像中的 wisp） | A：6 | loop |
| spirit-summoner | m-hit | 藍色鬼火爆開 | B：4 | one-shot |
| spirit-summoner | m-guardian | 守護靈：漂浮待機，不分方向 | A：6 | loop |
| spirit-summoner | m-reaper | 奪魂靈：漂浮待機，不分方向 | A：6 | loop |
| spirit-summoner | m-heal | 藍白治癒光點往上飄 | A：6 | one-shot |
| spirit-summoner | m-q | Spirit Rally：靈火螺旋聚攏成環，再往外爆開 | A+A：12 | one-shot |
| crimson-paladin | p-slash | 金白劍光，緋紅色邊緣 | A：6 | one-shot |
| crimson-paladin | p-counter | 盾擊反擊的日芒閃光 | B：4 | one-shot |
| crimson-paladin | p-barrier | 半透明的緋金護罩，上面有日芒十字紋，要能罩住 381 px 高的角色 | A：6 | loop |
| crimson-paladin | p-burst | 護罩碎裂後引爆緋紅報復：裂紋、碎片，緋金爆炸環 | A+A：12 | one-shot |

---

## 6. Negative rules（每張都貼）

```
DO NOT: add text, labels, numbers, grid lines, borders, watermark or signature; add any
background, floor, cast shadow or vignette; add VFX on character sheets (no slash trails,
projectiles, sparks, magic circles, speed lines, smoke, spirits, motion blur, nocked arrow,
orb in the free hand); change weapon size, shape, curvature or the hand holding it; bend a
rigid weapon; mirror the character; change scale, ground line or camera between frames or
sheets; crop any limb, weapon, hair, cape or halo at a cell edge; draw extra characters,
duplicated limbs or extra fingers; change the face, hair color, costume or palette from the
reference; use pixel art, anime/chibi, cartoon or flat vector style (use realistic premium
painted dark-fantasy illustration matching the reference); show blood or gore.
Only the weapon's own built-in glow is allowed (Paladin blade, Shadowblade dagger edges,
Wizard and Summoner staff orbs).
```

---

## 7. 檔名與數量

檔名格式：`<hero>__<action>__<DIR>__s<k>of<n>.png`，例如 `knight__run__SE__s1of2.png`。VFX 用 `<hero>__vfx__<id>__s<k>of<n>.png`。

每位英雄每個方向要 12 張角色圖：idle 2、run 2、basic 2、special 2、hurt 1、dash 1、death 2。8 個方向共 96 張，加上 victory S 方向 2 張，每位英雄 98 張，六位共 588 張；另外還有約 28 組 VFX。

建議出圖順序：

1. 每位英雄先出 `idle / S` 這一組。確認身分、比例和地面線都對之後，後面每張都附上這張當比例參考。
2. P0：idle → run → basic → special → hurt。方向依序 E、SE、S、SW、W、NW、N、NE。
3. 各英雄的 VFX。
4. P1 的 dash、death，最後是 P2 的 victory。

Shadowblade 的 run 和 dash 已列入白名單，W 方向可以直接用 E 鏡像，不必另外出圖。其他英雄的所有動作，以及 Shadowblade 的其他動作，8 個方向都要各自繪製。

---

## 8. 交付後的專案端處理（不必貼給 GPT）

- 進專案前要照 `.claude/rules/character-art-3x.md`、`character-directions-atlas.md`、`hero-weapon-rendering.md`、`webp-assets.md`、`asset-workflow.md` 處理。具體流程：
  1. 先在 `TODO.md` 登記 brief。
  2. 在獨立的 staging 目錄跑 `towebp`。它會刪掉來源 PNG，所以不要在 repo 裡直接跑。
  3. 驗證每格 512 px 的 native 密度、alpha、地面線和身高（`python scripts/test_es4_hero_direction_fit.py`）。
  4. 寫 manifest（SHA-256、frame rect、anchor），狀態標 `QA_PENDING`。
  5. 在 Battle 實機截圖檢查之後，才能接上 runtime。
- 開發用的 skeletal rig（`docs/art-review/es4-hero-rig/`）已經涵蓋六位英雄 48/48 的 idle、run、basic、Q。這批整格 sprite 是另一條管線。要取代現有的任何 clip，都要先在實際遊戲尺寸下比對；不要因為影格數比較多就直接換上。

---

## 9. 組好的範例：`knight / run / SE / sheet 1 of 2`

（附上 `src/assets/knight.webp`，如果已有通過的 `knight__idle__S` 也一起附上）

```
SHEET SPEC (template A): One image 1536x1024 px, fully transparent background (real alpha).
An invisible grid of exactly 3 columns x 2 rows; every cell is 512x512 px.
Frames read left-to-right, top-to-bottom: row 1 = frames 1-3, row 2 = frames 4-6.
Each cell holds ONE complete frame of the same single character.
Ground line: the planted sole touches y=480 px inside every cell; the pelvis is centered at
x=256 px of the cell. The character never drifts: only the animated body parts move.
Identical scale in every frame: standing crown-to-sole height = 382 px.
Everything stays inside its own cell with at least 16 px of empty margin.
No grid lines, borders, labels, frame numbers or text.

CAMERA: fixed high three-quarter view looking down about 30 degrees, same camera for every
direction. Soft key light from the upper left.
Facing SOUTH-EAST: turned toward the lower-right of the screen; we see the front and the
right side, face in three-quarter.
Weapon hands for this direction: RIGHT hand = image-left, near side; LEFT hand = image-right,
far side.

HERO: "Dawnsteel Knight", a young man with short tousled ash-blond hair and a determined face,
no helmet. Full dark-steel plate armor with engraved silver filigree, layered pauldrons and
tassets; deep navy-blue cape and long navy tabard panels. WEAPON: a long straight one-handed
longsword with curled quillons, ALWAYS in his RIGHT hand. Left hand is an empty gauntlet
(no shield). Rigid sword: identical length and shape in every frame.

MOTION RULES: natural human body mechanics, real weight shift and joint bend, secondary
motion on cape and hair lagging 1-2 frames, small even steps, weapon stays in the right hand.
RUN frames 1-6 of a 10-frame two-step loop, torso leaning slightly toward the lower-right:
1 RIGHT foot heel-strike in front, left foot behind
2 down: weight sinks onto the bent right leg
3 passing: left knee swings forward past the right leg
4 up: push-off from the right toes
5 float: both feet briefly off the ground, left leg reaching forward
6 LEFT foot heel-strike in front, right foot behind
Left arm swings opposite to the legs; the sword stays in a diagonal carry, tip above the
ground, with a smaller swing.

DO NOT: add text, grid lines, background, floor or cast shadow; add VFX, speed lines or motion
blur; change sword size or hand; mirror the character; change scale or ground line between
frames; crop at cell edges; use pixel art, anime or cartoon style.
```

sheet 2 of 2 改成模板 B，影格 7–10，同時附上 sheet 1，並寫明：`continue from frame 6; frame 10 must loop seamlessly into frame 1`。
