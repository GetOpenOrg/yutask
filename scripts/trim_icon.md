# trim_icon.py — 图标裁剪工具

将 AI 生成的图标图片（通常带有外围背景和水印）裁剪为干净的正方形，并添加圆角透明遮罩，输出可直接用于 Tauri 打包的 PNG 文件。

## 依赖

只需要安装 [uv](https://docs.astral.sh/uv/)，脚本会自动安装 `pillow`，无需手动配置环境。

## 基本用法

```bash
uv run scripts/trim_icon.py <输入图片> [输出路径]
```

**示例：**

```bash
# 输出到指定路径
uv run scripts/trim_icon.py ~/Downloads/YuTask图标设计与生成.png ~/Downloads/YuTask-icon-1024.png

# 不指定输出路径，自动生成 <原文件名>-1024.png
uv run scripts/trim_icon.py ~/Downloads/YuTask图标设计与生成.png
```

## 参数说明

| 参数 | 默认值 | 说明 |
|------|--------|------|
| `--threshold N` | `180` | 背景检测阈值（蓝色通道），低于此值的像素视为背景 |
| `--shrink N` | `8` | 在检测到的边界基础上额外向内收缩的像素数 |
| `--radius N` | `20` | 圆角半径占图标宽度的百分比 |
| `--size N` | `1024` | 输出正方形尺寸（像素） |

---

## 如何调整参数

### `--threshold`：控制背景识别的严格程度

脚本从图像中心向外扫描，当某一列/行中出现足够多"暗色像素"时，判定为到达背景边界。`threshold` 控制什么算"暗色"。

- **值越高**：对背景的判定越严格，会把更多过渡色算作背景，裁剪范围更小
- **值越低**：允许更暗的像素进入图标区域，裁剪范围更大

```bash
# 背景较亮（如白底图标）时降低阈值
uv run scripts/trim_icon.py icon.png out.png --threshold 120

# 图标边缘有明显过渡色时提高阈值
uv run scripts/trim_icon.py icon.png out.png --threshold 200
```

**适用场景：**
- 图标背景颜色与外围底色接近 → 提高 threshold
- 裁切后四边仍有背景色残留 → 提高 threshold 或增大 shrink

---

### `--shrink`：手动收缩边界

在自动检测边界的基础上，再额外向内收缩指定像素数。用于去除边缘抗锯齿、渐变过渡、阴影等难以被 threshold 精确识别的区域。

- **值越大**：裁剪越紧，去除越多边缘
- **值为 0**：完全依赖 threshold 检测

```bash
# 边缘仍有少量背景色 → 增大 shrink
uv run scripts/trim_icon.py icon.png out.png --shrink 20

# 图标圆角被裁掉了 → 减小 shrink
uv run scripts/trim_icon.py icon.png out.png --shrink 3
```

**典型组合：**

| 问题现象 | 建议调整 |
|----------|---------|
| 四边有背景色残留 | 增大 `--shrink` 或提高 `--threshold` |
| 图标内容被裁到 | 减小 `--shrink` |
| 圆角内侧有一圈暗色 | 同时提高 `--threshold` 和 `--shrink` |

---

### `--radius`：圆角半径

控制输出图片四角透明遮罩的圆角大小，单位是图标宽度的百分比。

| 值 | 效果 |
|----|------|
| `10` | 小圆角，接近直角 |
| `17` | 较小圆角 |
| `20` | 默认，适合多数 AI 生成图标 |
| `22` | macOS 当前系统图标圆角比例 |
| `30` | 接近圆形 |

```bash
# 贴合 macOS 系统图标风格
uv run scripts/trim_icon.py icon.png out.png --radius 22

# 直角风格（适合 Windows 图标）
uv run scripts/trim_icon.py icon.png out.png --radius 5
```

> **注意：** 圆角遮罩仅影响透明通道。如果图标本身设计的圆角比这个遮罩大，不会有任何影响；只有当遮罩圆角比图标本身圆角小时，才会在角落产生蓝色背景透出的效果。

---

### `--size`：输出尺寸

输出正方形图片的像素尺寸，默认 `1024`。

```bash
# Tauri 图标生成需要 1024x1024
uv run scripts/trim_icon.py icon.png out.png --size 1024

# 生成小尺寸预览
uv run scripts/trim_icon.py icon.png out.png --size 256
```

---

## 完整示例

```bash
# 标准用法（推荐用于 Tauri 打包）
uv run scripts/trim_icon.py ~/Downloads/YuTask图标设计与生成.png ~/Downloads/YuTask-icon-1024.png

# 裁剪更紧 + macOS 圆角
uv run scripts/trim_icon.py ~/Downloads/YuTask图标设计与生成.png ~/Downloads/YuTask-icon-1024.png \
  --shrink 15 --radius 22

# 白底图标（threshold 要调低）
uv run scripts/trim_icon.py ~/Downloads/light-icon.png ~/Downloads/out.png \
  --threshold 100 --shrink 5 --radius 20
```

## 在 Tauri 项目中使用

裁剪完成后，用输出的 1024×1024 PNG 生成全套图标：

```bash
pnpm tauri icon ~/Downloads/YuTask-icon-1024.png
```

Tauri 会自动生成 `src-tauri/icons/` 下所有平台所需的尺寸。
