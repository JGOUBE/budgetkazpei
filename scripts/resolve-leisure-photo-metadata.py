"""Resolve only hand-selected Commons files and read authoritative license metadata."""
import json, pathlib, re, html, subprocess, urllib.parse, urllib.request, unicodedata
ROOT = pathlib.Path(__file__).resolve().parents[1]
FILE = ROOT / "src/services/leisurePhotos.mjs"
CANDIDATES = json.loads("[[\"Boucle pédestre de la Roche Merveilleuse\",\"Cilaos\",\"Roche Merveilleuse Cilaos 03.jpg\",\"Roche Merveilleuse à Cilaos\"],[\"Point de vue et pique-nique à la Roche Merveilleuse\",\"Cilaos\",\"Cilaos @ Roche Merveilleuse 01.jpg\",\"Vue de Cilaos depuis la Roche Merveilleuse\"],[\"Promenade au site de Manapany-les-Bains\",\"Saint-Joseph\",\"Promenade aménagée et bassin nautique de Manapany-les-Bains - Saint-Joseph La Réunion.jpg\",\"Promenade du bassin de Manapany\"],[\"Belvédère de Bois Court sur Grand Bassin\",\"Le Tampon\",\"Belvédère de Bois Court @ Grand Bassin.jpg\",\"Belvédère de Bois Court vu de Grand Bassin\"],[\"Route du Volcan et Plaine des Sables\",\"Le Tampon\",\"La Plaine des sables (La Réunion).jpg\",\"Route traversant la Plaine des Sables\"],[\"Visite du Lazaret de la Grande Chaloupe\",\"La Possession\",\"Dortoir-lazaret-n°1-Grande-Chaloupe.JPG\",\"Dortoir du lazaret de la Grande Chaloupe\"],[\"Découverte de la Maison Carrère\",\"Saint-Denis\",\"Maison-Carrère.JPG\",\"Façade de la Maison Carrère\"],[\"Découverte de Mascarin, Jardin botanique de La Réunion\",\"Saint-Leu\",\"Botanischer Garten Mascarin auf Réunion 11.jpg\",\"Jardin botanique de Mascarin\"],[\"Boucle Cap Noir – Roche Verre Bouteille\",\"La Possession\",\"Cirque de Mafate Ile Reunion.jpg\",\"Mafate depuis le sentier de Cap Noir\"],[\"Baignade et pique-nique au lagon de l’Ermitage\",\"Saint-Paul\",\"Vue du lagon de L'Ermitage au matin.jpg\",\"Lagon de l’Ermitage\"],[\"Panorama de la Fenêtre des Makes\",\"Saint-Louis\",\"Vue sur Cilaos depuis la Fenêtre des Makes.jpg\",\"Vue de Cilaos depuis la Fenêtre des Makes\"],[\"Baignade familiale au Bassin Pirogue\",\"L'Étang-Salé\",\"Plage de sable noir au Bassin Pirogue - L'Étang-Salé La Réunion.jpg\",\"Bassin Pirogue\"],[\"Pique-nique et découverte de la plage de L’Étang-Salé\",\"L'Étang-Salé\",\"Sous-bois de filaos au Bassin Pirogue - L'Étang-Salé La Réunion.jpg\",\"Filaos du Bassin Pirogue\"],[\"Boucle littorale de la Pointe de la Table et du Puits Arabe\",\"Saint-Philippe\",\"Pointe de la Table à Saint Philippe (3234141810).jpg\",\"Pointe de la Table\"],[\"Randonnée historique du Chemin des Anglais\",\"La Possession\",\"Chemin Crémont - Entrée avec végétation et viaduc - La Possession La Réunion.jpg\",\"Départ du Chemin Crémont\"],[\"Visite culturelle du temple Narassingua Péroumal\",\"Saint-Pierre\",\"ReU StPierre Tamilentempel.jpg\",\"Temple Narassingua Péroumal\"],[\"Randonnée de la Canalisation des Orangers à l’Îlet des Orangers\",\"Saint-Paul\",\"Sentier panoramique taillé à flanc de falaise vers Mafate - Canalisation des Orangers Saint-Paul La Réunion.jpg\",\"Sentier de la Canalisation des Orangers\"],[\"Forêt et aires de pique-nique des Makes\",\"Saint-Louis\",\"Allée menant à la Fenêtre des Makes.jpg\",\"Allée forestière de la Fenêtre des Makes\"]]")
def clean(value):
    return " ".join(html.unescape(re.sub(r"<[^>]*>", "", value or "")).split())
def norm(value):
    return unicodedata.normalize("NFC", value.replace("_", " ")).strip()
catalog = json.loads(subprocess.check_output(["node","--input-type=module","-e","import {LEISURE_PHOTOS} from './src/services/leisurePhotos.mjs'; console.log(JSON.stringify(LEISURE_PHOTOS))"],cwd=ROOT,text=True))
pending = [r for r in CANDIDATES if r[0] not in catalog]
if not pending:
    raise SystemExit(0)
params = {"action":"query","format":"json","formatversion":"2","prop":"imageinfo","iiprop":"url|extmetadata","titles":"|".join("File:"+r[2] for r in pending),"redirects":"1"}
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
