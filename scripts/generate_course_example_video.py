"""Generate the bundled, original 20-second H.264 teaching example.

Requires Pillow, NumPy and OpenCV with H.264 encoding support. No external media.
The data and chart match src/data/courseStudyExamples.ts.
"""
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / 'public/course-examples'
OUTPUT.mkdir(parents=True, exist_ok=True)
W, H, FPS, DURATION = 960, 540, 12, 20
FONT = '/System/Library/Fonts/Supplemental/Arial Unicode.ttf'
fonts = {size: ImageFont.truetype(FONT, size) for size in [12, 14, 16, 18, 20, 24, 28, 32]}
BLUE, DARK, MUTED = '#2563eb', '#1e293b', '#64748b'
RAW = [('Notebook', '120'), ('Pen', '80'), ('Notebook', ''), ('Pen', '100'), ('Bag', '200'), ('Notebook', '160')]
CLEAN = [row for row in RAW if row[1]]
STEPS = ['读取数据', '清洗缺失值', '分组汇总', '结果可视化']


def text(draw, xy, value, size=18, color=DARK):
    draw.text(xy, value, font=fonts[size], fill=color)


def rounded(draw, box, fill, outline=None, radius=12):
    draw.rounded_rectangle(box, radius, fill=fill, outline=outline)


def table(draw, x, y, rows, width=360, highlight_missing=True):
    rounded(draw, (x, y, x + width, y + 44 + len(rows) * 37), '#ffffff', '#dbe3ee')
    draw.rounded_rectangle((x + 1, y + 1, x + width - 1, y + 43), radius=10, fill='#eff6ff')
    text(draw, (x + 20, y + 10), 'product', 16, BLUE)
    text(draw, (x + width - 110, y + 10), 'sales', 16, BLUE)
    for i, (product, sales) in enumerate(rows):
        row_y = y + 44 + i * 37
        if not sales and highlight_missing:
            draw.rectangle((x + 1, row_y, x + width - 1, row_y + 36), fill='#fff1f2')
        draw.line((x + 1, row_y, x + width - 1, row_y), fill='#eef2f7')
        text(draw, (x + 20, row_y + 8), product, 16)
        text(draw, (x + width - 110, row_y + 8), sales or 'NaN', 16, '#e11d48' if not sales else DARK)


def frame(second):
    scene = min(3, int(second // 5))
    p = (second % 5) / 5
    image = Image.new('RGB', (W, H), '#f1f5f9')
    d = ImageDraw.Draw(image)
    d.rectangle((0, 0, W, 61), fill='#ffffff')
    rounded(d, (28, 16, 56, 44), BLUE, radius=8)
    text(d, (35, 18), 'Py', 16, '#ffffff')
    text(d, (70, 16), 'Python 销售数据分析', 24)
    rounded(d, (817, 19, 930, 43), '#eff6ff', radius=6)
    text(d, (832, 22), '教学示例', 14, BLUE)
    text(d, (30, 83), f'0{scene + 1}', 32, BLUE)
    text(d, (92, 86), STEPS[scene], 28)
    descriptions = [
        '检查字段与数据类型，先看原始数据，再开始分析。',
        '移除 sales 缺失的记录，保留可以用于数值分析的数据。',
        '按商品分组，对有效的 sales 求和。',
        '比较商品销售额，用图表验证统计结果。',
    ]
    text(d, (92, 124), descriptions[scene], 16, MUTED)

    if scene == 0:
        table(d, 38, 169, RAW)
        rounded(d, (438, 169, 920, 296), '#0f172a')
        text(d, (458, 186), "import pandas as pd", 18, '#93c5fd')
        text(d, (458, 221), "df = pd.read_csv('sales.csv')", 18, '#e2e8f0')
        text(d, (458, 256), 'print(df.info())', 18, '#a7f3d0')
        rounded(d, (438, 314, 920, 435), '#ffffff', '#dbe3ee')
        text(d, (460, 331), '数据检查', 20)
        text(d, (460, 369), '6 行原始数据  /  2 个字段', 18, MUTED)
        text(d, (460, 402), 'sales 中存在 1 个缺失值', 18, '#e11d48')
    elif scene == 1:
        table(d, 38, 169, CLEAN, width=360)
        rounded(d, (438, 169, 920, 292), '#0f172a')
        text(d, (458, 188), "clean = df.dropna(subset=['sales'])", 18, '#e2e8f0')
        text(d, (458, 226), "clean['sales'] = pd.to_numeric(", 18, '#93c5fd')
        text(d, (478, 260), "clean['sales'])", 18, '#93c5fd')
        rounded(d, (438, 312, 668, 427), '#ffffff', '#dbe3ee')
        rounded(d, (686, 312, 920, 427), '#ffffff', '#dbe3ee')
        text(d, (458, 329), '有效记录', 16, MUTED)
        text(d, (458, 361), '5 行', 32, '#059669')
        text(d, (706, 329), '移除缺失值', 16, MUTED)
        text(d, (706, 361), '1 行', 32, '#e11d48')
    elif scene == 2:
        rounded(d, (38, 169, 920, 249), '#0f172a')
        text(d, (58, 189), "totals = clean.groupby('product')['sales'].sum()", 24, '#93c5fd')
        for i, (label, value) in enumerate([('Notebook', 280), ('Pen', 180), ('Bag', 200)]):
            x = 38 + i * 298
            rounded(d, (x, 272, x + 284, 398), '#ffffff', '#dbe3ee')
            text(d, (x + 22, 289), label, 18, MUTED)
            text(d, (x + 22, 329), str(value), 32, BLUE)
        text(d, (46, 420), '核对：280 + 180 + 200 = 660', 20, '#059669')
    else:
        rounded(d, (38, 169, 590, 446), '#ffffff', '#dbe3ee')
        text(d, (62, 187), '各商品销售额', 18)
        chart_x, chart_y, chart_w, chart_h = 94, 235, 440, 160
        for tick in [0, 100, 200, 300]:
            y = chart_y + chart_h - tick / 300 * chart_h
            d.line((chart_x, y, chart_x + chart_w, y), fill='#e2e8f0')
            text(d, (53, y - 9), str(tick), 12, MUTED)
        for i, (name, value, color) in enumerate([('Notebook', 280, '#2563eb'), ('Pen', 180, '#60a5fa'), ('Bag', 200, '#818cf8')]):
            x = chart_x + 36 + i * 145
            growth = min(1, p * 4 + 0.05)
            bar_h = value / 300 * chart_h * growth
            d.rounded_rectangle((x, chart_y + chart_h - bar_h, x + 70, chart_y + chart_h), radius=4, fill=color)
            if growth >= 1:
                text(d, (x + 20, chart_y + chart_h - bar_h - 25), str(value), 16, color)
            text(d, (x - 5, chart_y + chart_h + 13), name, 14, MUTED)
        rounded(d, (614, 169, 920, 446), '#eff6ff', '#bfdbfe')
        text(d, (638, 192), '结果验证', 20, BLUE)
        text(d, (638, 239), '总销售额：660', 24)
        text(d, (638, 280), '单笔均值：132', 24)
        text(d, (638, 328), 'Notebook 销售额最高', 16, MUTED)
        text(d, (638, 360), '图表与分组结果一致', 16, MUTED)
        text(d, (638, 410), '下一步：完成实训报告', 14, BLUE)

    d.rectangle((0, 474, W, H), fill='#ffffff')
    for i, label in enumerate(STEPS):
        x = 32 + i * 232
        color = BLUE if i == scene else '#94a3b8' if i > scene else '#059669'
        rounded(d, (x, 490, x + 23, 513), color, radius=11)
        text(d, (x + 7, 492), str(i + 1), 12, '#ffffff')
        text(d, (x + 33, 491), label, 16, color)
    d.rectangle((0, H - 5, W, H), fill='#e2e8f0')
    d.rectangle((0, H - 5, int(W * second / DURATION), H), fill=BLUE)
    return cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)


video_path = OUTPUT / 'data-analysis.mp4'
writer = cv2.VideoWriter(str(video_path), cv2.VideoWriter_fourcc(*'avc1'), FPS, (W, H))
if not writer.isOpened():
    raise RuntimeError('OpenCV has no H.264 encoder available')
for frame_index in range(FPS * DURATION):
    writer.write(frame(frame_index / FPS))
writer.release()
preview = frame(17.5)
cv2.imwrite('/private/tmp/course-video-preview.png', preview)
capture = cv2.VideoCapture(str(video_path))
assert capture.isOpened(), 'Generated video cannot be decoded'
frames, rate = capture.get(cv2.CAP_PROP_FRAME_COUNT), capture.get(cv2.CAP_PROP_FPS)
assert frames == FPS * DURATION and abs(rate - FPS) < 0.01
for second in [0, 5, 10, 19]:
    capture.set(cv2.CAP_PROP_POS_MSEC, second * 1000)
    valid, decoded = capture.read()
    assert valid and decoded.shape[:2] == (H, W), f'Cannot decode at {second}s'
capture.release()
print(f'{video_path.relative_to(ROOT)}: {video_path.stat().st_size:,} bytes; H.264, {W}x{H}, {frames/rate:.1f}s, {rate:g}fps')
