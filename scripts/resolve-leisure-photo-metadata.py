"""Resolve only hand-selected Commons files and read authoritative license metadata."""
import json, pathlib, re, html, subprocess, urllib.parse, urllib.request, unicodedata
ROOT = pathlib.Path(__file__).resolve().parents[1]
FILE = ROOT / "src/services/leisurePhotos.mjs"
CANDIDATES = json.loads("[[\"Visite du Jardin d’Eden\",\"Saint-Paul\",\"Pandanus utilis dsc03670.jpg\",\"Végétation photographiée au Jardin d’Éden\"],[\"Atelier d’écriture au Jardin d’Eden\",\"Saint-Paul\",\"Pandanus utilis dsc03670.jpg\",\"Végétation du Jardin d’Éden, lieu de l’atelier\"],[\"Visite guidée et dégustation au Jardin d’Eden\",\"Saint-Paul\",\"Pandanus utilis dsc03670.jpg\",\"Végétation du Jardin d’Éden, lieu de la visite\"],[\"Randonnée du Col des Bœufs à La Nouvelle\",\"Saint-Paul\",\"Mafate sentier.jpg\",\"Sentier entre le Col des Bœufs et La Nouvelle\"],[\"Petit sentier de découverte de Cayenne à Grand Place\",\"La Possession\",\"Réunion Mafate Cayenne.jpeg\",\"Îlet de Cayenne dans Mafate\"],[\"Balade au Bras de la Plaine\",\"Entre-Deux\",\"Reunion BrasDeLaPlaine.JPG\",\"Canyon du Bras de la Plaine\"],[\"Ascension du Dimitile par le sentier Bayonne\",\"Entre-Deux\",\"Dimitile @ Bras de Pontho 01.jpg\",\"Massif du Dimitile\"],[\"Visite des cases et jardins créoles de l’Entre-Deux\",\"Entre-Deux\",\"Entre-Deux.JPG\",\"Case créole de l’Entre-Deux\"],[\"Promenade et sport dans la forêt de L’Étang-Salé\",\"L'Étang-Salé\",\"Foret de l'etang salé.jpg\",\"Lisière de la forêt de L’Étang-Salé\"],[\"Circuit vélo du village du Tévelave\",\"Les Avirons\",\"Tevelave Eglise.JPG\",\"Église du village du Tévelave\"],[\"Découverte des sentiers botaniques du Tévelave\",\"Les Avirons\",\"Weinmannia tinctoria blossom.JPG\",\"Tan rouge en fleur photographié au Tévelave\"],[\"Sentier de découverte de la forêt de Mare Longue\",\"Saint-Philippe\",\"Sentier Botanique Mare Longue (31409351782).jpg\",\"Sentier botanique de Mare Longue\"],[\"Circuit guidé des cases créoles de Hell-Bourg\",\"Salazie\",\"Creole Villa at Hell Bourg (31440609051).jpg\",\"Case créole de Hell-Bourg\"],[\"Jeu de piste familial à Hell-Bourg\",\"Salazie\",\"Rue-Hell-Bourg.JPG\",\"Rue du village de Hell-Bourg\"],[\"Musée des musiques et instruments – Maison Morange\",\"Salazie\",\"Façade maison morange musée des musiques et instruments de l'océan Indien.jpg\",\"Façade du musée Maison Morange\"],[\"Visite guidée de la Saga du Rhum\",\"Saint-Pierre\",\"La-Saga-du-Rhum.JPG\",\"Musée de la Saga du Rhum\"],[\"Circuit découverte de la vallée de Langevin\",\"Saint-Joseph\",\"La Réunion.- La Cascade de Grand Galet.JPG\",\"Cascade de Grand Galet dans la vallée de Langevin\"],[\"Grand défilé de la Liberté – 20 Désanm\",\"Saint-Denis\",\"Vue du Jardin de l'État, jardin botanique historique de Saint-Denis à l'île de la Réunion..jpg\",\"Jardin de l’État, lieu de départ du défilé\"]]")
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
