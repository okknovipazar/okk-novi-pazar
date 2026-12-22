"""Pravi umanjene slike za vesti u folderu slike/.

Pokreće ga build_news.py pri svakoj objavi. Originali u media/ se ne menjaju.
Ako Pillow nije dostupan, sajt sam koristi originalne slike.
"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IZLAZ = ROOT / "slike"


def pillow():
    try:
        import PIL  # noqa: F401
    except ImportError:
        subprocess.run([sys.executable, "-m", "pip", "install", "--quiet",
                        "--user", "--break-system-packages", "pillow"], check=True)
        import importlib
        import site
        importlib.invalidate_caches()
        if site.getusersitepackages() not in sys.path:
            sys.path.append(site.getusersitepackages())
    from PIL import Image, ImageFilter, ImageOps
    return Image, ImageFilter, ImageOps


def bez_crnih_traka(img):
    """Skida crne trake sa ivica snimaka ekrana (samo za JPG)."""
    okvir = img.convert("L").point(lambda v: 255 if v > 28 else 0).getbbox()
    if not okvir:
        return img
    s = (okvir[2] - okvir[0]) * (okvir[3] - okvir[1])
    return img.crop(okvir) if s > img.width * img.height * 0.3 else img


def main():
    Image, ImageFilter, ImageOps = pillow()
    IZLAZ.mkdir(exist_ok=True)
    vesti = json.loads((ROOT / "data/news.json").read_text(encoding="utf-8"))
    for vest in vesti:
        putanja = str(vest.get("image") or "").lstrip("/")
        izvor = ROOT / putanja
        if not putanja.startswith("media/") or not izvor.is_file():
            continue
        try:
            img = ImageOps.exif_transpose(Image.open(izvor)).convert("RGB")
            if izvor.suffix.lower() in (".jpg", ".jpeg"):
                img = bez_crnih_traka(img)
            img.thumbnail((1000, 1000))
            img.save(IZLAZ / (izvor.stem + ".webp"), quality=80)
            img.resize((36, 36)).filter(ImageFilter.GaussianBlur(4)).save(
                IZLAZ / (izvor.stem + "-mutna.webp"), quality=60)
        except OSError as greska:
            print(f"Preskočena slika {putanja}: {greska}")
    print("Umanjene slike su pripremljene.")


if __name__ == "__main__":
    main()
