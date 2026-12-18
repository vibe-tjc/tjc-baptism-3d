# 真耶穌教會・聖經洗禮方式 3D 互動導覽

以 **Blender 5.0 (`bpy`)** 程序化建立 3D 場景與 240 格完整洗禮骨架動畫，匯出 glTF 2.0（`baptism_scene.glb`），再結合 **Three.js** 與客製化 GLSL 活水著色器呈現真耶穌教會合乎聖經原則的洗禮方式，並於每個核心要點附上中文和合本聖經經節佐證。

## 核心呈現要點與經節

1. **天然活水（江、河、海）** — 太 3:13、約 3:23、亞 13:1
2. **奉主耶穌聖名** — 徒 2:38、徒 4:12、徒 19:5、太 28:19
3. **面向下・低下頭** — 約 19:30、羅 6:5、路 18:13
4. **全身入水（全身浸禮・同埋葬）** — 羅 6:4、西 2:12、徒 8:38-39
5. **從水裡上來（同復活・重生新造）** — 太 3:16、徒 22:16、加 3:27
6. **聖靈、水與血的見證・合格施洗者** — 約壹 5:6-8、約 20:21-23

## 開發與建置

```bash
# 重新由 Blender 5.0 (bpy) 產生 .blend 與 public/models/baptism_scene.glb
npm run blender:build

# 本機開發預覽
npm run dev

# 建置正式版靜態檔案（輸出至 dist/）
npm run build

# 部署至 Cloudflare Workers (Static Assets)
npx wrangler login   # 若尚未登入 Cloudflare
npm run deploy
```
