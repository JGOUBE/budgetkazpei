"""Resolve only hand-selected Commons files and read authoritative license metadata."""
import json, pathlib, re, html, subprocess, urllib.parse, urllib.request, unicodedata
ROOT = pathlib.Path(__file__).resolve().parents[1]
FILE = ROOT / "src/services/leisurePhotos.mjs"
CANDIDATES = json.loads("[[\"Visite de la coopérative Provanille\",\"Bras-Panon\",\"Vanilla plantation in shader dsc01168.jpg\",\"Plantation de vanille sous ombrière à la coopérative de Bras-Panon\",false],[\"Découverte de la plantation de vanille Roulof\",\"Saint-André\",\"Vanilla plantation dsc01187.jpg\",\"Vanillier photographié à la Maison de la Vanille, Saint-André\",true],[\"Visite de la plantation Vanilla Bourbon\",\"Sainte-Rose\",\"Vanilla plantation in wood dsc00190.jpg\",\"Liane de vanille cultivée à La Réunion\",true],[\"Visite de la Maison du Curcuma\",\"Saint-Joseph\",\"Curcuma péï.jpg\",\"Safran péï produit à La Réunion\",true],[\"Atelier découverte à la Maison du Coco\",\"Saint-Leu\",\"Noix de coco sur le cocotier (3476055384).jpg\",\"Noix de coco sur un cocotier, photo thématique\",true],[\"Découverte de la Maison de l’Abeille\",\"Petite-Île\",\"Persea americana flowers 3.JPG\",\"Abeille butinant un avocatier à La Réunion\",true],[\"Visite du Domaine du Café Grillé\",\"Saint-Pierre\",\"Plantation Cafe.jpg\",\"Plantation de café à La Réunion, photo thématique\",true],[\"Découverte de la Maison de la Broderie\",\"Cilaos\",\"Broderie de Cilaos.JPG\",\"Broderie traditionnelle de Cilaos\",true],[\"Marché artisanal couvert de Saint-Leu\",\"Saint-Leu\",\"LE MARCHE-04041.jpg\",\"Marché forain de Saint-Paul, illustration des marchés réunionnais\",true],[\"Marché forain du front de mer de Saint-Leu\",\"Saint-Leu\",\"Stpierre033.jpg\",\"Marché forain de Saint-Pierre, illustration des marchés réunionnais\",true],[\"Magik Noël\",\"Bras-Panon\",\"Chapelle Saint-Joseph-Ouvrier de Grand-Bassin christmas tree.jpg\",\"Sapin de Noël à Grand Bassin, illustration des fêtes réunionnaises\",true],[\"Marché de Noël de L’Étang-Salé\",\"L'Étang-Salé\",\"Stpierre033.jpg\",\"Marché forain de Saint-Pierre, illustration des marchés réunionnais\",true],[\"Marché de Noël de la Plaine des Cafres\",\"Le Tampon\",\"Chapelle Saint-Joseph-Ouvrier de Grand-Bassin christmas tree.jpg\",\"Sapin de Noël à Grand Bassin, Le Tampon, illustration festive\",true],[\"Marché de Noël du Tampon\",\"Le Tampon\",\"Chapelle Saint-Joseph-Ouvrier de Grand-Bassin christmas tree.jpg\",\"Sapin de Noël à Grand Bassin, Le Tampon, illustration festive\",true],[\"Marché de Noël de Saint-Leu\",\"Saint-Leu\",\"Combava en vente sur le marché forain de Saint Paul (La Réunion).jpg\",\"Produits locaux sur le marché de Saint-Paul, illustration thématique\",true],[\"Village de Noël de La Rivière\",\"Saint-Louis\",\"Chapelle Saint-Joseph-Ouvrier de Grand-Bassin christmas tree.jpg\",\"Sapin de Noël à Grand Bassin, illustration festive\",true],[\"Marché de Noël de l’Éperon\",\"Saint-Paul\",\"LE MARCHE-04041.jpg\",\"Marché forain de Saint-Paul, illustration thématique\",true],[\"Marché de Noël du Domaine des Palmiers\",\"Saint-Paul\",\"Combava en vente sur le marché forain de Saint Paul (La Réunion).jpg\",\"Produits locaux sur le marché de Saint-Paul, illustration thématique\",true],[\"Village de Noël de Sainte-Marie\",\"Sainte-Marie\",\"Chapelle Saint-Joseph-Ouvrier de Grand-Bassin christmas tree.jpg\",\"Sapin de Noël à Grand Bassin, illustration festive\",true],[\"M’Nout Terroir – village de Noël\",\"Salazie\",\"Combava en vente sur le marché forain de Saint Paul (La Réunion).jpg\",\"Produits du terroir réunionnais au marché de Saint-Paul\",true],[\"Marché du terroir et de Noël\",\"Saint-Benoît\",\"Stpierre033.jpg\",\"Marché forain de Saint-Pierre, illustration thématique\",true],[\"Marché nocturne de Saint-Gilles – 12 décembre 2026\",\"Saint-Paul\",\"LE MARCHE-04041.jpg\",\"Marché forain de Saint-Paul, illustration thématique\",true],[\"Fét Kaf – concert du Bisik\",\"Saint-Benoît\",\"Maloya03.jpg\",\"Danse traditionnelle de La Réunion, illustration de la Fèt Kaf\",true],[\"Fèt Kaf dans les quartiers de Saint-Paul\",\"Saint-Paul\",\"LE MALOYA-06304.jpg\",\"Danse maloya à La Réunion, illustration culturelle\",true],[\"20 Désanm – Nout liberté, nout léritaz\",\"Saint-Pierre\",\"Simangavol2.JPG\",\"Spectacle de maloya sur le marché forain de Saint-Pierre, illustration culturelle\",true]]")
def clean(value):
    return " ".join(html.unescape(re.sub(r"<[^>]*>", "", value or "")).split())
def norm(value):
    return unicodedata.normalize("NFC", value.replace("_", " ")).strip()
catalog = json.loads(subprocess.check_output(["node","--input-type=module","-e","import {LEISURE_PHOTOS} from './src/services/leisurePhotos.mjs'; console.log(JSON.stringify(LEISURE_PHOTOS))"],cwd=ROOT,text=True))
pending = [r for r in CANDIDATES if r[0] not in catalog]
if not pending:
    raise SystemExit(0)
params = {"action":"query","format":"json","formatversion":"2","prop":"imageinfo","iiprop":"url|extmetadata","titles":"|".join(dict.fromkeys("File:"+r[2] for r in pending)),"redirects":"1"}
req = urllib.request.Request("https://commons.wikimedia.org/w/api.php?"+urllib.parse.urlencode(params),headers={"User-Agent":"BudgetKazPei/1.0 (bonjour@budgetkazpei.re; licensed photo metadata)"})
with urllib.request.urlopen(req,timeout=30) as resp:
    data=json.load(resp)
pages={norm(p["title"]):p for p in data.get("query",{}).get("pages",[]) if "missing" not in p}
for title,commune,filename,alt,illustration in pending:
    p=pages.get(norm("File:"+filename),{})
    infos=p.get("imageinfo",[])
    if not infos:
        print("SKIP metadata", title)
        continue
    info=infos[0]
    meta=info.get("extmetadata",{})
    def val(k): return clean(meta.get(k,{}).get("value",""))
    license=val("LicenseShortName")
    license_url=val("LicenseUrl")
    author=val("Attribution") or val("Artist")
    src=info.get("url","")
    source=info.get("descriptionurl","")
    lic = urllib.parse.urlsplit(license_url)
    valid_license = re.fullmatch(r"/licenses/by(?:-sa)?/[1-4]\.\d(?:/[a-z]{2})?/?", lic.path or "")
    valid_label = re.fullmatch(r"CC BY(?:-SA)? [1-4]\.\d(?: [A-Z]{2})?", license)
    if not valid_label or not valid_license or lic.hostname != "creativecommons.org" or lic.scheme not in ("http","https") or not author or urllib.parse.urlsplit(src).hostname != "upload.wikimedia.org" or urllib.parse.urlsplit(source).hostname != "commons.wikimedia.org":
        print("SKIP license", title, repr(license), repr(license_url), "author present:", bool(author), "src host:", urllib.parse.urlsplit(src).hostname, "source host:", urllib.parse.urlsplit(source).hostname)
        continue
    license_url = "https://creativecommons.org" + lic.path.rstrip("/") + "/"
    source = "https://commons.wikimedia.org/wiki/File:" + urllib.parse.quote(p["title"].split(":",1)[1].replace(" ","_"),safe="")
    catalog[title]={"commune":commune,"src":src,"source":source,"author":author,"license":license,"licenseUrl":license_url.replace("http://","https://",1),"alt":alt,"illustration":illustration}
    print("VERIFIED",title,license)
source=FILE.read_text(encoding="utf-8")
start=source.index("export const LEISURE_PHOTOS = Object.freeze(")
end=source.index("\n\nexport function getLeisurePhoto",start)
FILE.write_text(source[:start]+"export const LEISURE_PHOTOS = Object.freeze("+json.dumps(catalog,ensure_ascii=False,indent=2)+")"+source[end:],encoding="utf-8")
