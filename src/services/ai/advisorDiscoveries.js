// Stable identifiers; editorial knowledge, not inferred personal facts.
export const DISCOVERY_CATEGORIES = Object.freeze([
["groceries","Courses et inflation","Courses ek inflasyon",60],
["waste","Anti-gaspillage et conservation","Anti-gaspi ek conservation",50],
["coupons","Coupons, promotions et fidélité","Coupons ek fidélité",40],
["cooking","Cuisine économique","Kwizine économique",40],
["budget","Budget et gestion de l’argent","Bidzé ek larzan",40],
["energy","Électricité et énergie","Kouran ek énergie",35],
["transport","Automobile et déplacements","Loto ek déplacements",35],
["consumer","Consommation et pièges commerciaux","Consommation ek bann pièges",35],
["reunion","Vie quotidienne à La Réunion","La vi La Rényon",30],
["saving","Banque et épargne","Bank ek épargne",25],
["housing","Logement et entretien","Kaz ek entretien",25],
["insurance","Assurances","Assirans",20],
["subscriptions","Téléphonie et abonnements","Téléfon ek abonnements",20],
["family","Famille et loisirs","Famiy ek loisirs",20],
["water","Eau et économies domestiques","Delo ek lékonomi",15],
["reuse","Réparation et seconde main","Réparasyon ek seconde main",10]
].map(([id,fr,kr,target])=>({id,fr,kr,target})))
const entries = [
["groceries","drained","conserves poids égoutté","Le poids réellement consommé","Une conserve à 2 € pour 240 g égouttés revient à 8,33 €/kg. À 2,40 € pour 320 g, elle revient à 7,50 €/kg. Comparez le poids égoutté si vous ne mangez pas le liquide.","Lo poids ou manz vraiment","2 € pou 240 g égoutté i fé 8,33 €/kg. 2,40 € pou 320 g i fé 7,50 €/kg. Compare poids égoutté si ou manz pa lo liquide."],
["groceries","shrink","prix hausse inflation format réduflation","Un paquet plus léger, un prix plus lourd","500 g à 3 € deviennent 450 g au même prix : le prix au kilo augmente de 11,1 %, même si le prix affiché ne change pas.","In paket pli léger","500 g a 3 € i devien 450 g minm pri : pri au kilo i monte 11,1 %, minm si pri affiché i bouz pa."],
["waste","usable","gaspillage format déchets","Le prix de ce que vous mangez","Un kilo acheté 4 € dont un quart est jeté revient à 5,33 € par kilo réellement utilisé.","Pri sak ou manz","In kilo a 4 € dont in quart lé zété i revien 5,33 € pou in kilo utilisé."],
["waste","weekly","gaspillage restes frigo","Cinq euros qui disparaissent","Jeter 5 € de nourriture chaque semaine représente 260 € sur 52 semaines. Réservez une zone à manger en premier dans le réfrigérateur.","Sink euros i disparèt","Zét 5 € manzé par semenn i fé 260 € su 52 semenn. Gard in plas dann frigo pou manz an premier."],
["waste","dates","dlc ddm dluo dates courtes","Deux dates, deux significations","Une DLC dépassée signifie qu’il ne faut pas consommer le produit. Une DDM dépassée concerne surtout la qualité, sous réserve d’un emballage intact et d’une conservation correcte. Après ouverture, suivez les consignes spécifiques.","Dé dat, dé significations","DLC dépassé : pa manz produit-la. DDM dépassé : surtout qualité, si emballaz intact ek conservation korek. Apré ouverture, suiv consignes."],
["coupons","threshold","coupon remise seuil bon réduction","Un coupon qui fait dépenser davantage","Avec un panier prévu de 40 €, ajouter 10 € inutiles pour obtenir 5 € de remise vous coûte finalement 5 € de plus.","In coupon i fé dépansé plis","Panier prévu 40 €, azout 10 € inutile pou gagne 5 € remise : ou dépans 5 € plis."],
["coupons","second","promotion lot deuxième remise","Une remise à diviser par deux","Le deuxième article à -50 % représente 25 % de réduction moyenne sur deux articles de même prix, pas 50 %.","Remise a divizé par dé","Dezième produit à -50 % i fé 25 % remise su dé produits minm pri, pa 50 %."],
["transport","detour","essence carburant trajet magasin courses","Une promotion qui coûte un détour","Avec 7 L/100 km et 1,70 €/L, un détour de 12 km coûte environ 1,43 € de carburant seul. Comparez ce coût à la remise espérée.","In promo i coût in détour","Avec 7 L/100 km ek 1,70 €/L, détour 12 km i coût environ 1,43 € rienk carburant. Compare ek remise."],
["budget","daily","budget dépense quotidienne","Deux euros par jour","Une dépense quotidienne de 2 € représente 730 € sur 365 jours. Annualiser aide à choisir ce que vous souhaitez vraiment conserver.","Dé euros par zour","Dépans 2 € par zour i fé 730 € su 365 zour. Regarde sak ou vé gardé."],
["cooking","portion","repas cuisine portion","Comparer le repas, pas le paquet","Un plat à 6 € servant trois personnes coûte 2 € par portion. Comparez le coût par portion réellement consommée, ingrédients et restes compris.","Compare lo repas","In plat 6 € pou trwa moun i fé 2 € par portion. Compare pri portion manzé, ingrédients ek restes."],
["energy","standby","électricité veille watt","Une veille permanente","Un appareil consommant 10 W en permanence utilise 87,6 kWh sur 365 jours. Multipliez par votre tarif réel du kWh pour connaître son coût annuel.","In veille tout lo tan","In appareil 10 W tout lo tan i servi 87,6 kWh su 365 zour. Multipliye par out pri kWh."],
["consumer","unit","prix format lot","Le grand format n’est pas toujours gagnant","750 g à 4,80 € reviennent à 6,40 €/kg, contre 6 €/kg pour 500 g à 3 €. Le format familial peut coûter davantage au kilo.","Gro format lé pa touzour gagnant","750 g a 4,80 € i fé 6,40 €/kg ; 500 g a 3 € i fé 6 €/kg."],
["reunion","cold","réunion chaleur froid courses","Le trajet retour compte aussi","Par forte chaleur, prenez les produits réfrigérés et surgelés en dernier, transportez-les dans un sac isotherme adapté et rentrez rapidement. Une remise ne compense pas une rupture de la chaîne du froid.","Trajet retour i kont osi","Kan i fé so, pran produits frais ek congelés an dernier, gard dann sak isotherme adapté ek rant vit."],
["saving","round","épargne objectif réserve","Un objectif au centime près","Pour atteindre 1 000 € en douze mois, 83,34 € par mois suffisent hors intérêts. Arrondir vers le haut évite un petit manque à la fin.","Objectif au centime","Pou gagne 1 000 € dann douz mwa, 83,34 € par mwa i suffit san intérêt."],
["housing","ventilation","logement humidité entretien","Une fuite qui se voit tard","Une trace d’humidité qui réapparaît après nettoyage mérite une recherche de cause avant de repeindre. Éviter les réparations répétées peut limiter les dépenses.","In trace humidité i revient","Si trace humidité i revient apré nettoyage, rod cause avan repeindre. Évite reparasyon répété."],
["insurance","deductible","assurance franchise contrat","La franchise change le calcul","Deux contrats à 200 € et 240 € par an ne se comparent pas seulement par la prime. Vérifiez aussi les franchises, plafonds et exclusions pour les risques qui vous concernent.","Franchise i sanz calcul","Dé contrats 200 € ek 240 € par an : compare osi franchises, plafonds ek exclusions."],
["subscriptions","annual","abonnement téléphone forfait","Le prix mensuel cache le total","Trois abonnements à 4,99 € par mois représentent 179,64 € par an. Vérifiez ceux que vous utilisez encore avant de renouveler.","Pri par mwa i cache total","Trwa abonnements 4,99 € par mwa i fé 179,64 € par an. Vérifie sak ou servi ankor."],
["family","outing","famille loisirs sortie","Le coût complet d’une sortie","Une activité gratuite peut nécessiter un trajet et des repas. Préparer une collation et regrouper les déplacements aide à maîtriser le coût total.","Pri total in sortie","In activité gratis i pé demande trajet ek repas. Prépar goûter ek regroup déplacements."],
["water","flow","eau fuite robinet","Un litre à la minute","Une fuite de 1 L par minute représente 1 440 L par jour si elle est continue. Faites vérifier les fuites plutôt que de réduire vos besoins essentiels.","In litre par minute","In fuite 1 L par minute i fé 1 440 L par zour si li coule tout lo tan."],
["reuse","repair","réparation occasion seconde main","Comparer avant de remplacer","Comparez le devis de réparation, la durée de vie attendue et le prix d’un remplacement équivalent. Un achat d’occasion n’est intéressant que si son état et son usage vous conviennent.","Compare avan remplacé","Compare devis réparasyon, durée de vie ek pri remplacement équivalent. Vérifie état produit occasion."]
]
export const ADVISOR_DISCOVERIES=Object.freeze(entries.map(([category,id,keywords,title,body,titleKr,bodyKr])=>({id,category,keywords,title,body,titleKr,bodyKr})))
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim()
export function selectDiscovery({question="",seen=[],day="",preferred=[]}={}){
 const q=new Set(norm(question).split(" ").filter(w=>w.length>=3))
 const candidates=ADVISOR_DISCOVERIES.filter(t=>!seen.includes(t.id)).map(t=>({t,score:norm(t.keywords).split(" ").filter(w=>q.has(w)).length*3+(preferred.includes(t.category)?1:0)}))
 if(question){const ranked=candidates.filter(x=>x.score>=3).sort((a,b)=>b.score-a.score);return ranked[0]?.t||null}
 if(!candidates.length)return null
 let hash=0;for(const c of String(day))hash=(hash*31+c.charCodeAt(0))>>>0
 return candidates[hash%candidates.length].t
}
