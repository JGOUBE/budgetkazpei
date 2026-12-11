"""Resolve only hand-selected Commons files and read authoritative license metadata."""
import json, pathlib, re, html, subprocess, urllib.parse, urllib.request, unicodedata
ROOT = pathlib.Path(__file__).resolve().parents[1]
FILE = ROOT / "src/services/leisurePhotos.mjs"
CANDIDATES = json.loads("[[\"Visites guidées de la Villa Rivière\",\"Saint-Paul\",\"Villa Rivière.JPG\",\"Villa Rivière, Saint-Paul\"],[\"Visite du Jardin d’Eden\",\"Saint-Paul\",\"Cananga odorata 4.jpg\",\"Ylang-ylang photographié au Jardin d’Éden\"],[\"Atelier d’écriture au Jardin d’Eden\",\"Saint-Paul\",\"Cananga odorata 4.jpg\",\"Ylang-ylang au Jardin d’Éden, lieu de l’atelier\"],[\"Visite guidée et dégustation au Jardin d’Eden\",\"Saint-Paul\",\"Cananga odorata 4.jpg\",\"Ylang-ylang au Jardin d’Éden, lieu de la visite\"],[\"Matinée culturelle en famille\",\"Saint-Denis\",\"Cité des arts 1503682.jpg\",\"Cité des Arts, lieu de l’événement\"],[\"Visite du MADOI – Domaine de Maison Rouge\",\"Saint-Louis\",\"Domaine-de-Maison-Rouge.JPG\",\"Domaine de Maison Rouge\"],[\"20 Désanm au MADOI\",\"Saint-Louis\",\"Domaine-de-Maison-Rouge.JPG\",\"Domaine de Maison Rouge, lieu de l’événement\"],[\"Jeux et promenade au parc du Colosse\",\"Saint-André\",\"Amenagements paysagers et bassin au Parc du Colosse - Saint-André La Réunion.jpg\",\"Bassin et jardins du parc du Colosse\"],[\"Balade du Tour des Roches\",\"Saint-Paul\",\"Moulin-à-eau-Tour-des-Roches-1.JPG\",\"Moulin à eau du Tour des Roches\"],[\"Promenade à la Marine de Sainte-Rose\",\"Sainte-Rose\",\"Port de Sainte-Rose Réunion 03.jpg\",\"Port de Sainte-Rose\"],[\"Pique-nique près du Bassin Bleu de Sainte-Anne\",\"Saint-Benoît\",\"Bassin Bleu @ Sainte-Anne 01.jpg\",\"Bassin Bleu à Sainte-Anne\"],[\"Promenade au parc du Bocage\",\"Sainte-Suzanne\",\"Plan d eau du parc du Bocage bordé de bambous - Sainte-Suzanne Réunion.jpg\",\"Plan d’eau du parc du Bocage\"],[\"Promenade du port à Terre Sainte\",\"Saint-Pierre\",\"Vue sur le phare de Saint-Pierre depuis la côte de Terre Sainte Réunion.jpg\",\"Vue du port depuis Terre Sainte\"],[\"Sortie en mer au départ de Saint-Pierre\",\"Saint-Pierre\",\"La Réunion Ville de Saint-Pierre - Port.jpg\",\"Port de départ de la sortie\"],[\"Randonnée vers la Cascade Bras Rouge\",\"Cilaos\",\"Cascade Bras Rouge (31408170592).jpg\",\"Cascade Bras Rouge à Cilaos\"],[\"Activités de découverte à la Réserve de l’Étang Saint-Paul\",\"Saint-Paul\",\"Étang Saint-Paul.jpg\",\"Étang de Saint-Paul\"],[\"Nout’ Léritaz #8 – Stella Matutina\",\"Saint-Leu\",\"Museum Stella Matutina auf Réunion 17.jpg\",\"Musée Stella Matutina, lieu de l’événement\"],[\"Conférence Kélonia – Les tortues marines\",\"Saint-Leu\",\"Lepidochelys-olivacea-Kélonia-1.JPG\",\"Tortue olivâtre photographiée à Kélonia\"],[\"Le Bout’show – théâtre petite enfance\",\"Le Tampon\",\"Cité du Volcan.jpg\",\"Cité du Volcan, lieu de l’événement\"],[\"Journée Dinosaures – Cité du Volcan\",\"Le Tampon\",\"Cité du Volcan.jpg\",\"Cité du Volcan, lieu de l’événement\"],[\"Visite libre de la Chapelle Pointue pendant les travaux de Villèle\",\"Saint-Paul\",\"Chapelle-Pointue.JPG\",\"Chapelle Pointue de Saint-Paul\"]]")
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
for title,commune,filename,alt in pending:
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
    catalog[title]={"commune":commune,"src":src,"source":source,"author":author,"license":license,"licenseUrl":license_url.replace("http://","https://",1),"alt":alt}
    print("VERIFIED",title,license)
source=FILE.read_text(encoding="utf-8")
start=source.index("export const LEISURE_PHOTOS = Object.freeze(")
end=source.index("\n\nexport function getLeisurePhoto",start)
FILE.write_text(source[:start]+"export const LEISURE_PHOTOS = Object.freeze("+json.dumps(catalog,ensure_ascii=False,indent=2)+")"+source[end:],encoding="utf-8")
