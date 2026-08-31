#!/usr/bin/env python3
"""Подготовка игровых артов из архивов репозитория (один раз, при изменении исходников).

Источник: _extract/ (распакованные art.zip / Архив4.zip).
Приёмник: public/art/ (сжатые, подрезанные, нормализованные по имени).
Именование — по реестру дока 19 (звериные id сущностей, топонимы).
"""
import os
import re
import shutil
import unicodedata as ud

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EX = os.path.join(ROOT, "_extract")
OUT = os.path.join(ROOT, "public", "art")

def nfc(s):
    return ud.normalize("NFC", s)

def find(path_glob):
    import glob
    return [p for p in glob.glob(path_glob)]

def save(im: Image.Image, rel: str, quality=80, fmt=None):
    p = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    if im.mode == "RGB":
        im.save(p, quality=quality, optimize=True, subsampling=2)
    else:
        im.save(p, optimize=True)
    print(rel, im.size, f"{os.path.getsize(p)//1024}KB")

def fit(im: Image.Image, max_w, max_h=None):
    w, h = im.size
    r = min(max_w / w, (max_h / h) if max_h else 10)
    if r >= 1:
        return im
    return im.resize((int(w * r), int(h * r)), Image.LANCZOS)

def main():
    for sub in ["entities", "assistant", "medals", "cards", "tiles", "scenes", "worlds", "pano"]:
        os.makedirs(os.path.join(OUT, sub), exist_ok=True)

    # ---------- 1. Сущности (10 портретов) ----------
    ent_src = os.path.join(EX, "Архив/old/oldversions/public/images".replace("Архив", nfc("Архив")))
    for f in sorted(find(os.path.join(nfc(ent_src), "entity-*.jpg"))):
        name = re.sub(r"\.jpg$", "", os.path.basename(f))
        im = Image.open(f).convert("RGB")
        im = fit(im, 620, 620)
        save(im, f"entities/{name}.jpg", quality=76)

    # ---------- 2. Архивариус (гид по интерфейсу) ----------
    g4 = os.path.join(EX, nfc("Архив4"), nfc("графика"))
    arch = os.path.join(g4, nfc("Без названия (6).png"))
    if os.path.exists(arch):
        im = Image.open(arch).convert("RGB")
        im = fit(im, 900)
        save(im, "assistant/archivarius.jpg", quality=80)

    # ---------- 3. Медальоны 13 механик + 6 щитов доменов (лист-референс) ----------
    sheet = Image.open(os.path.join(g4, "generated-image-1788112071304.jpeg")).convert("RGB")
    W, H = sheet.size  # 1408x768
    # автопоиск тёмных «пятен» (медальоны) на светлом пергаменте по строкам
    gray = sheet.convert("L")
    def blobs(y0, y1, minw=90, maxw=240):
        import numpy as np
        arr = np.asarray(gray)
        band = (arr[y0:y1] < 110).sum(axis=0)
        th = (y1 - y0) * 0.18
        cols = band > th
        spans = []
        x = 0
        while x < W:
            if cols[x]:
                x2 = x
                while x2 + 1 < W and cols[x2 + 1]:
                    x2 += 1
                if minw <= x2 - x <= maxw:
                    spans.append((x, x2))
                x = x2 + 1
            else:
                x += 1
        return spans
    try:
        import numpy  # noqa
        has_np = True
    except Exception:
        has_np = False

    medal_names = [
        "signal-call", "indicator-read", "risk-architect", "scam-hunter",
        "news-impact", "sequencer", "multi-tab-case",
        "portfolio-doctor", "pattern-spot", "exam", "estimate", "trading-plan", "backtest",
    ]
    idx = 0
    if has_np:
        import numpy as np
        arr = np.asarray(gray)
        def blobs2(y0: int, y1: int):
            band = (arr[y0:y1] < 115).sum(axis=0)
            th = (y1 - y0) * 0.22
            cols = band > th
            spans = []
            x = 0
            while x < W:
                if cols[x]:
                    x2 = x
                    while x2 + 1 < W and cols[x2 + 1]:
                        x2 += 1
                    if 110 <= x2 - x <= 260:
                        spans.append((x, x2))
                    x = x2 + 1
                else:
                    x += 1
            out = []
            for (x0, x1) in spans:
                sub = (arr[y0:y1, x0:x1 + 1] < 115).sum(axis=1)
                rows = np.where(sub > 4)[0]
                if len(rows) == 0:
                    continue
                yb0, yb1 = int(rows.min()), int(rows.max())
                h = yb1 - yb0
                if h < 110:
                    continue
                out.append(((x0 + x1) // 2, y0 + (yb0 + yb1) // 2, max(x1 - x0, h)))
            return out
        for (y0, y1) in [(40, 310), (330, 600)]:
            found = sorted(blobs2(y0, y1))
            for (cx, cy, d) in found:
                r = d // 2 + 8
                box = (max(0, cx - r), max(0, cy - r), min(W, cx + r), min(H, cy + r))
                crop = sheet.crop(box)
                crop = fit(crop, 236)
                if idx < len(medal_names):
                    save(crop, f"medals/{medal_names[idx]}.png")
                    idx += 1
    print("medals cropped:", idx, "(13 expected)")

    # ---------- 4. Карты навыков (лист 5×2) ----------
    cards_sheet = Image.open(os.path.join(g4, "generated-image-1788112476071.jpeg")).convert("RGB")
    Wc, Hc = cards_sheet.size  # 1408x768
    card_names = [
        "liquidity-sweep", "whale-alert", "token-unlock", "devils-advocate", "honeypot-test",
        "admin-scanner", "macro-pulse", "contract-shield", "fdv-lens", "onchain-flow",
    ]
    cw = int(Wc / 5 * 0.965)
    ch = int(Hc / 2 * 0.965)
    for i, nm in enumerate(card_names):
        col, row = i % 5, i // 5
        x0 = int((Wc / 5) * col + (Wc / 5 - cw) / 2)
        y0 = int((Hc / 2) * row + (Hc / 2 - ch) / 2)
        crop = cards_sheet.crop((x0, y0, x0 + cw, y0 + ch))
        crop = fit(crop, 336)
        save(crop, f"cards/{nm}.jpg", quality=78)

    # ---------- 5. Тайлы 10 плиток (лист 5×2) ----------
    tiles_sheet = Image.open(os.path.join(g4, "generated-image-1788112862597.jpeg")).convert("RGB")
    Wt, Ht = tiles_sheet.size
    tw = int(Wt / 5 * 0.92)
    th = int(Ht / 2 * 0.92)
    for i in range(10):
        col, row = i % 5, i // 5
        x0 = int((Wt / 5) * col + (Wt / 5 - tw) / 2)
        y0 = int((Ht / 2) * row + (Ht / 2 - th) / 2)
        crop = tiles_sheet.crop((x0, y0, x0 + tw, y0 + th))
        crop = fit(crop, 200)
        save(crop, f"tiles/tile-{i+1}.jpg", quality=76)

    # ---------- 6. Сцены города (20 рендеров mostscenes) ----------
    ms = os.path.join(EX, "art", "mostscenes")
    for f in sorted(find(os.path.join(ms, "*.jpg"))):
        name = re.sub(r"-4k\.jpg$", "", os.path.basename(f))
        im = Image.open(f).convert("RGB")
        if name.startswith("1") and re.match(r"1[1-9]|20", name):
            sub, w, q = "worlds", 900, 62
        else:
            sub, w, q = "scenes", 1080, 60
        im = fit(im, w)
        save(im, f"{sub}/{name}.jpg", quality=q)

    # ---------- 7. Панорамы 360 (3 шт.) ----------
    pn = os.path.join(EX, "art", "360panoramas")
    for f in sorted(find(os.path.join(pn, "0*.jpg"))):
        name = re.sub(r"-360\.jpg$", "", os.path.basename(f))
        im = Image.open(f).convert("RGB")
        im = fit(im, 2560)
        save(im, f"pano/{name}.jpg", quality=58)

    # ---------- 8. Контактный лист всех кропов (проверка) ----------
    import glob as _g
    med = sorted(_g.glob(os.path.join(OUT, "medals", "*.png")))
    cad = sorted(_g.glob(os.path.join(OUT, "cards", "*.jpg")))
    tile = sorted(_g.glob(os.path.join(OUT, "tiles", "*.jpg")))
    sheet_out = Image.new("RGB", (15 * 128, 3 * 168), (16, 16, 20))
    d2 = ImageDraw.Draw(sheet_out)
    for i, f in enumerate(med[:15]):
        im = Image.open(f).resize((120, 120))
        sheet_out.paste(im, (i * 128 + 4, 4))
        d2.text((i * 128 + 6, 128), os.path.basename(f)[:10], fill=(200, 200, 160))
    for i, f in enumerate(cad[:10]):
        im = Image.open(f).resize((120, 160))
        sheet_out.paste(im, (i * 128 + 4, 168))
    for i, f in enumerate(tile[:10]):
        im = Image.open(f).resize((120, 160))
        sheet_out.paste(im, (10 * 128 + 4 + (i % 5) * 128, 168 + (i // 5) * 168))
    sheet_out.save("/tmp/crops_contact.png")
    print("done")

if __name__ == "__main__":
    main()
