import json
import re
import html
import unicodedata
from pathlib import Path

import slike

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://okknovipazar.rs/"
OUTPUT = ROOT / "vesti"

# Slika uz tekst o suđenju Zekas 75 – Novi Pazar (3. 12. 2026).
PORTRAIT_AFTER = "Novi Pazar nije jedini – javne kritike suđenja Varagića postoje godinama"
PORTRAIT = (
    '<figure><img src="../../media/file-00000000f2988210981c36f571368028.png" '
    'alt="Digitalno obrađen portret u sudijskoj uniformi" loading="lazy">'
    '<figcaption>Digitalno obrađena fotografija (AI)</figcaption></figure>'
)

NAV = """<nav aria-label="Glavni meni"><a href="../../" class="x" aria-label="Početna"><img src="../../assets/logo.png" alt="" width="42" height="42"></a><div class="sn"><a href="../../">Početna</a><a class=x href="../../#vesti">Vesti</a><a href="../../snimci.html">Video</a><a href="../../tabela.html">Tabela</a><a class=x href="../../rezultati.html">Rezultati</a><a href="../../#tim">Tim</a><a class=x href="../../mladje-selekcije.html">Mlađe selekcije</a></div><a class="lv" href="../../uzivo.html">Uživo</a></nav>"""

FOOT = """<footer class="w" id="kontakt"><img src="../../assets/logo.png" alt="Grb OKK Novi Pazar" width="110" height="110"><div><p class="slogan" data-s="hero_title">Nikad nećeš biti sam!</p><p data-s="partner_text">Podržite košarku u Novom Pazaru. Za saradnju, sponzorstva i partnerstva kontaktirajte klub.</p><a class="bt" data-mail href="mailto:okknovipazar2018@gmail.com?subject=Saradnja%20sa%20OKK%20Novi%20Pazar">Postani partner kluba</a></div><div><h3>Kontakt</h3><a data-mail data-t href="mailto:okknovipazar2018@gmail.com">okknovipazar2018@gmail.com</a><a data-tel href="tel:+38163662082">063 / 662 082</a></div><div><h3>Prati klub</h3><a data-u="instagram" href="https://www.instagram.com/okknovipazar_official/">Instagram</a><a data-u="facebook" href="https://www.facebook.com/novipazar.okk">Facebook</a><a href="https://akademija.okknovipazar.rs/">Aplikacija Mlađe selekcije</a><a href="https://kss.rs/" target="_blank" rel="noopener">Košarkaški savez Srbije</a><a href="https://playerbase.dscore.live/public/players" target="_blank" rel="noopener">Registar igrača KSS</a></div><div class="kraj"><span>© <span id="god">2026</span> OKK Novi Pazar. Podaci o takmičenju: RKSCS</span><a href="https://app.pagescms.org">Uređivanje sajta</a></div></footer>"""

def slug(text):
    text = text.lower().replace("đ", "dj")
    text = unicodedata.normalize("NFKD", text)
    text = "".join(
        c for c in text if not unicodedata.combining(c)
    )
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")[:100]

def clean(text):
    return html.escape(str(text or ""), quote=True)

def image_url(path):
    path = str(path or "").strip()
    if path.startswith("https://"):
        return path
    if path.startswith("/"):
        path = path[1:]
    return BASE + (path or "assets/logo.png")

def local_image(path):
    """Umanjena slika ako postoji, inače original."""
    path = str(path or "").strip()
    if path.startswith("https://"):
        return path
    path = path.lstrip("/")
    small = "slike/" + Path(path).stem + ".webp"
    return "../../" + (small if (ROOT / small).is_file() else path)

def long_date(date):
    months = ("januar februar mart april maj jun jul avgust septembar "
              "oktobar novembar decembar").split()
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date):
        return date
    y, m, d = date.split("-")
    return f"{int(d)}. {months[int(m) - 1]} {y}."

def text_html(body):
    """Pasusi, uz # za međunaslov i ** za podebljan tekst."""
    out = []
    for line in body.splitlines():
        line = line.strip()
        if not line or line == "---":
            continue
        heading = re.match(r"#{1,6}\s+(.*)", line)
        text = clean(heading.group(1) if heading else line)
        text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text).replace("**", "")
        out.append(f"<h2>{text}</h2>" if heading else f"<p>{text}</p>")
        if line.lstrip("#* ").startswith(PORTRAIT_AFTER):
            out.append(PORTRAIT)
    return "\n".join(out)

def main():
    try:
        slike.main()
    except Exception as error:  # objava ide i bez umanjenih slika
        print("Umanjene slike nisu napravljene:", error)

    news = json.loads(
        (ROOT / "data/news.json").read_text(encoding="utf-8")
    )
    OUTPUT.mkdir(exist_ok=True)

    for item in news:
        if item.get("published") is False:
            continue

        title = str(item.get("title") or "Vest")
        date = str(item.get("date") or "")
        folder = slug(date + "-" + title)
        if not folder:
            continue

        url = BASE + "vesti/" + folder + "/"
        photo = image_url(item.get("image"))
        summary = clean(item.get("summary") or "")
        body = str(item.get("body") or "")
        paragraphs = text_html(body)
        meta = ", ".join(x for x in (item.get("category"), long_date(date)) if x)
        picture = (
            f'<img class="slika" src="{clean(local_image(item["image"]))}" alt="{clean(title)}">'
            if item.get("image") else ""
        )

        page = f"""<!doctype html>
<html lang="sr-Latn" data-koren="../../">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#071331">
<title>{clean(title)} | OKK Novi Pazar</title>
<meta name="description" content="{summary}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="OKK Novi Pazar">
<meta property="og:title" content="{clean(title)}">
<meta property="og:description" content="{summary}">
<meta property="og:image" content="{clean(photo)}">
<meta property="og:url" content="{url}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@75..125,400..900&display=swap" rel="stylesheet">
<link rel="icon" href="../../assets/logo.png"><link rel="stylesheet" href="../../assets/novi.css?v=2">
</head>
<body>
{NAV}
<main class="clanak">
<small>{clean(meta)}</small>
<h1>{clean(title)}</h1>
{picture}
{paragraphs}
<div class="row"><a class="bt b" href="../../#vesti">Sve vesti</a><button class="bt p" id="podeli" type="button">Podeli vest</button></div>
</main>
{FOOT}
<script src="../../assets/novi.js?v=3" defer></script>
</body>
</html>"""

        target = OUTPUT / folder
        target.mkdir(parents=True, exist_ok=True)
        (target / "index.html").write_text(
            page, encoding="utf-8"
        )

    print("Stranice vesti su pripremljene.")

if __name__ == "__main__":
    main()
