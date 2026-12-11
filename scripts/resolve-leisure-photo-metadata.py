"""Resolve only hand-selected Commons files and read authoritative license metadata."""
import json, pathlib, re, html, subprocess, urllib.parse, urllib.request, unicodedata
ROOT = pathlib.Path(__file__).resolve().parents[1]
FILE = ROOT / "src/services/leisurePhotos.mjs"
CANDIDATES = json.loads("[[\"Matinée culturelle en famille\",\"Saint-Denis\",\"Espace-Jeumon.JPG\",\"Ancien espace Jeumon, site de la Cité des Arts à Saint-Denis\"],[\"Sortie familiale à Croc Parc\",\"L'Étang-Salé\",\"Croc Parc, Étang Salé, Île de la Réunion.jpg\",\"Entrée de Croc Parc à L’Étang-Salé\"],[\"Découverte du Domaine des Tourelles\",\"La Plaine-des-Palmistes\",\"Domaine des Tourelles.jpg\",\"Domaine des Tourelles à la Plaine-des-Palmistes\"],[\"Découverte de l’Aquarium de La Réunion\",\"Saint-Paul\",\"Aquarium im Aquarium Réunion.jpg\",\"Bassin de l’aquarium de La Réunion\"],[\"Visite du Jardin des Parfums et des Épices\",\"Saint-Philippe\",\"Piper nigrum dsc00197.jpg\",\"Poivrier photographié au Jardin des Parfums et des Épices\"],[\"Randonnée d’Aurère à Îlet à Bourse\",\"La Possession\",\"Mafate Malheur-Piton des Calumets.jpg\",\"Vue du cirque de Mafate depuis Aurère\"],[\"Promenade sur les berges de la Rivière du Mât\",\"Bras-Panon\",\"Rivière du Mât, La réunion.jpg\",\"La rivière du Mât\"],[\"Balade en forêt de Notre-Dame-de-la-Paix\",\"Le Tampon\",\"Panneau-Forêt-Notre-Dame-de-la-Paix.JPG\",\"Panneau de la forêt Notre-Dame de la Paix\"]]")
def clean(value):
    return " ".join(html.unescape(re.sub(r"<[^>]*>", "", value or "")).split())
def norm(value):
    return unicodedata.normalize("NFC", value.replace("_", " ")).strip()
catalog = json.loads(subprocess.check_output(["node","--input-type=module","-e","import {LEISURE_PHOTOS} from './src/services/leisurePhotos.mjs'; console.log(JSON.stringify(LEISURE_PHOTOS))"],cwd=ROOT,text=True))
catalog.pop('Matinée culturelle en famille', None)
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
