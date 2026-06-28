#!/usr/bin/env python3
"""
trim_icon.py — 裁剪 AI 生成图标，去除外围背景并添加圆角透明遮罩

用法:
  uv run scripts/trim_icon.py <输入图片> [输出路径] [选项]

选项:
  --threshold N   亮度阈值，像素 B 通道低于此值视为背景 (默认 180)
  --shrink N      在检测边界基础上额外向内收缩的像素数 (默认 8)
  --radius N      圆角半径占图标宽度的百分比 (默认 20，macOS 约 22)
  --size N        输出正方形尺寸 (默认 1024)

示例:
  uv run scripts/trim_icon.py ~/Downloads/icon.png ~/Downloads/out.png
  uv run scripts/trim_icon.py ~/Downloads/icon.png ~/Downloads/out.png --shrink 20 --radius 22
  uv run scripts/trim_icon.py ~/Downloads/icon.png ~/Downloads/out.png --radius 15 --shrink 5
"""
# /// script
# dependencies = ["pillow"]
# ///

import sys
import argparse
from PIL import Image, ImageDraw


def find_icon_bounds(img: Image.Image, threshold: int, shrink: int) -> tuple[int, int, int, int]:
    """
    从图像中心向四周扫描，找到图标的实际边界，再向内收缩 shrink 像素。
    从中心扫可以避免把渐变背景误判成图标区域。
    threshold: B 通道低于此值即视为"背景像素"。
    """
    w, h = img.size
    cx, cy = w // 2, h // 2
    pixels = img.load()

    # 每隔 step 采一行/列，超过 miss_limit 个背景像素就认为到了边界
    step = max(1, h // 60)
    miss_limit = 2

    def is_bg(x: int, y: int) -> bool:
        r, g, b = pixels[x, y]
        return b < threshold

    # 向右扫
    right = w - 1
    for x in range(cx, w):
        miss = sum(1 for y in range(cy - h // 6, cy + h // 6, step) if is_bg(x, y))
        if miss > miss_limit:
            right = x - 1
            break

    # 向左扫
    left = 0
    for x in range(cx, -1, -1):
        miss = sum(1 for y in range(cy - h // 6, cy + h // 6, step) if is_bg(x, y))
        if miss > miss_limit:
            left = x + 1
            break

    # 向下扫
    bottom = h - 1
    for y in range(cy, h):
        miss = sum(1 for x in range(cx - w // 6, cx + w // 6, step) if is_bg(x, y))
        if miss > miss_limit:
            bottom = y - 1
            break

    # 向上扫
    top = 0
    for y in range(cy, -1, -1):
        miss = sum(1 for x in range(cx - w // 6, cx + w // 6, step) if is_bg(x, y))
        if miss > miss_limit:
            top = y + 1
            break

    # 以中心为基准取正方形，再向内收缩 shrink
    half = max((right - left) // 2, (bottom - top) // 2) - shrink
    l = max(0, cx - half)
    t = max(0, cy - half)
    r = min(w - 1, cx + half)
    b = min(h - 1, cy + half)

    return l, t, r, b


def apply_rounded_mask(img: Image.Image, radius_pct: float) -> Image.Image:
    """将图标四角（圆角外）设为透明，radius_pct 为半径占宽度的百分比。"""
    rgba = img.convert("RGBA")
    w, h = rgba.size
    radius = int(w * radius_pct / 100)

    mask = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle((0, 0, w - 1, h - 1), radius=radius, fill=255)
    rgba.putalpha(mask)
    return rgba


def main():
    parser = argparse.ArgumentParser(description="裁剪 AI 生成图标")
    parser.add_argument("src", help="输入图片路径")
    parser.add_argument("dst", nargs="?", default=None, help="输出图片路径（默认覆盖同名 -<size>.png）")
    parser.add_argument("--threshold", type=int, default=180,
                        help="B 通道背景阈值，低于此值为背景（默认 180，越高裁得越紧）")
    parser.add_argument("--shrink", type=int, default=8,
                        help="边界额外向内收缩像素数（默认 8，增大可去除更多边缘过渡色）")
    parser.add_argument("--radius", type=float, default=20.0,
                        help="圆角半径百分比（默认 20，macOS 风格约 22）")
    parser.add_argument("--size", type=int, default=1024,
                        help="输出正方形尺寸（默认 1024）")
    args = parser.parse_args()

    dst = args.dst or args.src.rsplit(".", 1)[0] + f"-{args.size}.png"

    img = Image.open(args.src).convert("RGB")
    print(f"原始尺寸: {img.size}")

    bounds = find_icon_bounds(img, threshold=args.threshold, shrink=args.shrink)
    print(f"裁剪范围: {bounds}  (threshold={args.threshold}, shrink={args.shrink})")

    cropped = img.crop(bounds)
    with_alpha = apply_rounded_mask(cropped, args.radius)
    final = with_alpha.resize((args.size, args.size), Image.LANCZOS)
    final.save(dst, "PNG")
    print(f"已保存: {dst}  尺寸={final.size}  圆角={args.radius}%")


if __name__ == "__main__":
    main()
