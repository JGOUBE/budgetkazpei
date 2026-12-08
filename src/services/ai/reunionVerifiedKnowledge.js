// Local facts, not live lookups. Each entry has a public official source and
// an explicit review horizon. No inferred eligibility, opening hours or prices.
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/œ/g,"oe").replace(/[^a-z0-9]+/g," ").trim()
const checked="2026-12-08"
const DAY=86400000
export const REUNION_VERIFIED_KNOWLEDGE=[
 {id:"fuel-regulation",domain:"transport",reviewDays:60,
  match:q=>/\b(?:carburants?|essence|gazole|diesel|mazout|sans plomb|bouteille de gaz)\b/.test(q)&&/\b(?:prix|tarifs?|pri|pompe|station|stations|cher|economis\w*|lekonomi|fixe\w*|reglement\w*)\b/.test(q)&&/\b(?:reunion|renyon|prefet|prix du jour|prix ce mois|stations?|pompe)\b/.test(q),
  source:"https://www.reunion.gouv.fr/Actions-de-l-Etat/Economie-commerce-exterieur-et-fiscalite-locale/Prix-des-hydrocarbures-a-La-Reunion",label:"Préfecture – prix des hydrocarbures",
  fr:"À La Réunion, les prix maximums des carburants et du gaz sont réglementés et révisés chaque mois par arrêté préfectoral. Ce n'est donc pas le même fonctionnement qu'en métropole. Avant de faire un détour pour chercher une station moins chère, vérifiez les prix réellement affichés et le coût du trajet. La préfecture publie les tarifs applicables chaque mois : consultez le dernier arrêté plutôt qu'un ancien tarif.",
  kr:"La Rényon, bann pri maximum carburant ek gaz lé réglementés ek révisés chaque mwa par arrêté préfectoral. Lé pa minm fonctionnement qu'en métropole. Avan fé in détour pou rod station moins chère, vérifie bann pri affichés ek coût trajet. Préfecture i publie bann tarifs chaque mwa : gad dernier arrêté plutôt in ancien tarif."},
 {id:"bus-network-pass",domain:"transport",reviewDays:60,
  match:q=>/\b(?:reuni pass|reunipass|car jaune|kar ouest|karouest|alterneo|citalis|estival|carsud|car sud)\b/.test(q)&&/\b(?:abonnement|abonnements|abo|pass|reuni pass|reunipass)\b/.test(q)&&!/\b(?:horaire|horaires|ligne|lignes|arret|arrets|depart|arrivee|itineraire|trajet de|a quelle heure|quel bus|ki bus)\b/.test(q),
  source:"https://www.carjaune.re/fr/assistant-tarifaire/7/Fare/abo-mensuel-reunipass-tout-public/45",label:"Car Jaune – Réuni’Pass mensuel",
  fr:"Si vous utilisez plusieurs réseaux de bus à La Réunion, comparez un abonnement Car Jaune seul avec le Réuni’Pass. Ce dernier permet de voyager sur Car Jaune et les réseaux locaux Citalis (hors navette aéroport), Kar’Ouest, Alternéo, Estival et CarSud. Un seul abonnement peut donc éviter de payer plusieurs abonnements séparés. Il existe aussi des formules selon le profil du voyageur. Vérifiez la formule et le tarif actuellement proposés avant de souscrire.",
  kr:"Si ou servi plusieurs réseaux bus La Rényon, compare abonnement Car Jaune tout seul ek Réuni’Pass. Réuni’Pass i permet voyage su Car Jaune ek réseaux locaux Citalis (hors navette aéroport), Kar’Ouest, Alternéo, Estival ek CarSud. In seul abonnement pé évite paye plusieurs abonnements séparés. Nana osi bann formules selon profil voyageur. Gad formule ek tarif en vigueur avan abonne aou."},
 {id:"bqp",domain:"courses",reviewDays:120,
  match:q=>/\b(?:bqp|bouclier qualite prix|bouclier qualite pri)\b/.test(q),
  source:"https://www.reunion.gouv.fr/Actions-de-l-Etat/Economie-commerce-exterieur-et-fiscalite-locale/Bouclier-qualite-prix-BQP",label:"Préfecture – Bouclier qualité prix",
  fr:"Le Bouclier qualité prix (BQP) est un dispositif spécifique aux territoires ultramarins : à La Réunion, un accord annuel encadre le prix global d'une liste de produits auprès des enseignes participantes. Cela ne veut pas dire que chaque article est le moins cher du magasin. Comparez les prix au kilo ou au litre et achetez seulement ce dont vous avez besoin. La liste et les modalités de l'accord en vigueur sont publiées par la préfecture.",
  kr:"Bouclier qualité prix (BQP) sé in dispositif pou bann territoires ultramarins : La Rényon, in accord annuel i encadre pri global in liste produits dann magasins participants. Sa ve pa dire chaque produit lé moins cher du magasin. Compare pri kilo ou litre ek aste zis sak ou nana besoin. Préfecture i publie liste ek modalités accord en vigueur."},
 {id:"edf-options",domain:"energie",reviewDays:120,
  match:q=>/\b(?:edf|electricite|kouran)\b/.test(q)&&/\b(?:heures creuses|heures pleines|puissance souscrite|option tarifaire|changer de puissance|changer la puissance|kva)\b/.test(q)&&!/\b(?:combien|montant|prix du kwh|tarif du kwh|quelle heure|quelles heures|horaires? exacts?)\b/.test(q),
  source:"https://reunion.edf.fr/particulier/gerer-mon-contrat/faq/mon-contrat",label:"EDF Réunion – mon contrat",
  fr:"EDF Réunion précise que vous ne choisissez pas vous-même les plages d'heures creuses : elles sont fixées selon le lieu de résidence. En revanche, vous pouvez demander une modification de la puissance souscrite ou de l'option tarifaire par téléphone ou en agence. EDF propose gratuitement de vous conseiller sur le choix adapté. Comparez l'abonnement et vos consommations en heures pleines et creuses, pas seulement le prix d'un kWh.",
  kr:"EDF La Rényon i précise ou choisi pa ou-même bann plages heures creuses : zot lé fixées selon koté ou i reste. Par contre ou pé demande modification puissance souscrite ou option tarifaire par téléphone ou en agence. EDF i propose conseille aou gratuitement pou choisi sak i convient. Compare abonnement ek out consommation heures pleines ek creuses, pa zis pri in kWh."},
 {id:"edf-consumption",domain:"energie",reviewDays:120,
  match:q=>/\b(?:edf|electricite|kouran)\b/.test(q)&&/\b(?:suivi conso|suivre (?:ma|sa|la) consommation|voir (?:ma|sa|la) consommation|application edf|appli edf|edf dom|suivre mes kwh)\b/.test(q),
  source:"https://reunion.edf.fr/particulier/decouvrir-nos-tarifs-prestations/l-application-edf-dom-corse",label:"EDF Réunion – application EDF DOM & Corse",
  fr:"À La Réunion, utilisez l'application EDF DOM & Corse, et non une application destinée uniquement aux contrats de métropole. Avec un compteur numérique et le service Suivi conso disponible sur votre compte, vous pouvez suivre votre consommation. L'application permet aussi d'estimer les principaux postes de dépense selon les équipements renseignés. Comparez les kWh sur des périodes similaires : c'est plus parlant que les euros seuls lorsque le tarif change.",
  kr:"La Rényon, servi application EDF DOM & Corse, pa in appli prévue zis pou contrats métropole. Ek compteur numérique ek service Suivi conso disponible su out compte, ou pé suivre out consommation. Appli i permet osi estime bann gros postes dépenses selon appareils renseignés. Compare kWh su périodes similaires : lé pli parlant que euros tout seuls kan tarif i sanz."},
 {id:"edf-energy-offers",domain:"energie",reviewDays:60,
  match:q=>/\b(?:agir plus|prime economies d energie|prime edf|aide chauffe eau solaire|aide pour (?:un |le )?chauffe eau solaire|aide pour (?:une |la )?climatisation)\b/.test(q)&&!/\b(?:montant|combien|eligib\w*|revenus?|plafond)\b/.test(q),
  source:"https://reunion.edf.fr/particulier/realiser-des-economies-d-energie/decouvrir-les-offres-edf-0",label:"EDF Réunion – offres Agir Plus",
  fr:"Avant de signer un devis, regardez le programme Agir Plus d'EDF Réunion. Des primes existent notamment pour le chauffe-eau solaire, l'isolation, les protections solaires, les brasseurs d'air et, sous conditions, le remplacement d'une climatisation. Le programme prévoit des installateurs partenaires. Vérifiez l'offre correspondant à votre projet et ses conditions avant de vous engager. Si vous êtes locataire, voyez d'abord avec le propriétaire pour les travaux concernés.",
  kr:"Avan signe in devis, gad programme Agir Plus EDF La Rényon. Nana bann primes pou chauffe-eau solaire, isolation, protections solaires, brasseurs d'air ek sous conditions pou remplace climatisation. Programme nana installateurs partenaires. Vérifie offre ek conditions avan engage aou. Si ou lé locataire, vois dabor ek propriétaire pou travaux concernés."},
 {id:"online-orders",domain:"consommation",reviewDays:90,
  match:q=>/\b(?:octroi de mer|douane|dedouanement|frais de douane|colis|commande internet|achats? en ligne)\b/.test(q)&&/\b(?:reunion|renyon|metropole|hexagone|dom|974)\b/.test(q)&&/\b(?:taxes?|tva|frais|octroi|prix|payer|commande|acheter)\b/.test(q),
  source:"https://www.douane.gouv.fr/demarche/vous-achetez-sur-internet",label:"Douane – achats sur internet",
  fr:"Une commande en ligne livrée à La Réunion ne revient pas toujours au prix affiché en métropole. Selon la provenance, la valeur et la nature du produit, la TVA locale, l'octroi de mer et l'octroi de mer régional peuvent s'ajouter, ainsi que d'éventuels droits de douane pour les envois hors Union européenne. Le transporteur peut aussi facturer ses propres frais de dédouanement. Comparez le total livré à La Réunion et demandez si les taxes sont déjà comprises avant de payer. N'appliquez pas un taux unique à tous les produits.",
  kr:"In commande internet livrée La Rényon i revient pa toujours au pri affiché en métropole. Selon provenance, valeur ek nature produit, TVA locale, octroi de mer ek octroi de mer régional pé azoute, ek éventuels droits douane pou envois hors Union européenne. Transporteur pé facture osi ses frais dédouanement. Compare total livré La Rényon ek demande si taxes lé déjà comprises avan paye. Applique pa in taux unique pou tout produits."},
 {id:"cost-of-living",domain:"budget",reviewDays:365,
  match:q=>/\b(?:reunion|renyon)\b/.test(q)&&/\b(?:metropole|hexagone|france metropolitaine)\b/.test(q)&&/\b(?:vie chere|cout de la vie|plus cher|prix|alimentation|alimentaire)\b/.test(q)&&!/\b(?:mon budget|mes depenses|mes tickets|mon salaire|mes revenus|aujourd hui|2026|2027)\b/.test(q),
  source:"https://www.insee.fr/fr/statistiques/7647041",label:"Insee – comparaison des prix en 2022",
  fr:"L'étude de l'Insee portant sur 2022 estimait les prix à La Réunion environ 9 % plus élevés qu'en métropole, et les prix alimentaires environ 37 % plus élevés. Ce sont des moyennes statistiques de 2022, pas les prix actuels ni le surcoût exact de votre foyer. Les écarts varient selon les produits et les habitudes. Pour votre budget, comparez vos tickets, les produits de saison et le coût total des déplacements plutôt que d'appliquer automatiquement un pourcentage à toutes vos dépenses.",
  kr:"Étude Insee su 2022 té estime bann pri La Rényon environ 9 % pli hauts qu'en métropole, ek pri alimentaires environ 37 % pli hauts. Sé moyennes statistiques 2022, pa bann pri zordi ni surcoût exact out foyer. Différences i varie selon produits ek habitudes. Pou out bidzé, compare out tikés, produits de saison ek coût total trajets plutôt applique automatiquement in pourcentage su tout dépans."},
 {id:"cyclone-preparation",domain:"risques",reviewDays:120,
  match:q=>/\b(?:cyclone|cyclonique|cyclones)\b/.test(q)&&/\b(?:preparer|preparation|anticiper|kit|reserve|provisions|budget|economis\w*|lekonomi)\b/.test(q)&&!/\b(?:alerte|actuellement|aujourd hui|demain|arrive|danger|bloque|inondation|urgence|evacuer|en cours)\b/.test(q),
  source:"https://www.reunion.gouv.fr/Actions-de-l-Etat/Crise/La-saison-cyclonique-a-La-Reunion",label:"Préfecture – saison cyclonique",
  fr:"La saison cyclonique à La Réunion s'étend de novembre à avril. Préparez progressivement un kit d'urgence avant les alertes, avec eau potable, nourriture conservable, médicaments habituels, lampe, piles et papiers importants. Utilisez et renouvelez régulièrement vos réserves pour éviter les pertes. Ne faites pas de stocks excessifs au dernier moment. En cas d'alerte, suivez les consignes officielles de la préfecture.",
  kr:"Saison cyclonique La Rényon i dure novembre à avril. Prépare petit à petit in kit urgence avan alertes, ek delo potable, manzé i conserve, médicaments habituels, lampe, piles ek papiers importants. Servi ek renouvelle régulièrement out réserves pou évite gaspillage. Fé pa stock excessif dernier moment. Si nana in alerte, suiv consignes officielles préfecture."}
].map(x=>({...x,checkedAt:checked}))

// Commune-level transport authority, not a promise that every street or
// itinerary is served. Interurban Car Jaune is a separate regional network.
export const REUNION_TRANSPORT_AREAS=[
 {network:"Citalis",authority:"CINOR",source:"https://www.citalis.re/fr/qui-sommes-nousnbsp/8",communes:["Saint-Denis","Sainte-Marie","Sainte-Suzanne"]},
 {network:"Kar’Ouest",authority:"Territoire de l’Ouest",source:"https://www.karouest.re/fr/plans/71/telechargez-vos-plans-en-format-pdf/25",communes:["Saint-Paul","Le Port","La Possession","Trois-Bassins","Saint-Leu"]},
 {network:"Alternéo",authority:"CIVIS",source:"https://www.alterneo.re/fr/qui-sommes-nousnbsp/8",communes:["Saint-Pierre","Saint-Louis","Petite-Île","L'Étang-Salé","Cilaos","Les Avirons"]},
 {network:"CarSud",authority:"CASUD",source:"https://www.carsud.re/fr/qui-sommes-nous-/74",communes:["Le Tampon","Saint-Joseph","Saint-Philippe","Entre-Deux"]},
 {network:"Estival",authority:"CIREST",source:"https://www.cirest.fr/nos-tarifs/",communes:["Saint-André","Saint-Benoît","Bras-Panon","Sainte-Rose","Salazie","La Plaine-des-Palmistes"]}
]
const communeKey=s=>norm(s).replace(/^(?:l |la |le |les )/,"")
function transportAreaAnswer(q,language,now){
 if(!/\b(?:quel|quelle|quels|ki|kosa|c est quoi|nom|depend)\b/.test(q)||!/\b(?:reseau|reseaux|bus|transport|transports)\b/.test(q)||/\b(?:horaire|horaires|ligne|lignes|arret|arrets|depart|arrivee|itineraire|trajet|tarif|prix|combien|abonnement|correspondance|demain|aujourd hui)\b/.test(q))return null
 const locations=REUNION_TRANSPORT_AREAS.flatMap(area=>area.communes.filter(name=>new RegExp("\\b"+communeKey(name)+"\\b").test(q)).map(name=>({area,name})))
 if(locations.length!==1)return null
 const {area,name}=locations[0],kr=["kr","kreol","cr"].includes(language)
 const age=(now.getTime()-Date.parse(checked+"T00:00:00Z"))/DAY
 const fresh=Number.isFinite(age)&&age>=-1&&age<=180
 const answer=fresh?(kr?"Pou "+name+", réseau bus local sé "+area.network+" ("+area.authority+"). Pou bann déplacements entre secteurs, Car Jaune pé osi servi selon trajet. Gad horaires ek lignes su site officiel avan parti.":"À "+name+", le réseau local de bus est "+area.network+" ("+area.authority+"). Pour les déplacements entre secteurs, Car Jaune peut aussi être utile selon le trajet. Consultez le réseau officiel pour les lignes et horaires."):(kr?"Mi préfère montre aou la source officielle pou vérifie réseau actuel.":"Pour vérifier le réseau actuellement compétent, voici la source officielle.")
 return {answer:answer+"\n\n["+area.network+"]("+area.source+")",source:"local_reunion_verified",mode:"budget_depenses",language:kr?"kreol":"fr",localKnowledgeId:"transport-area",sourceCheckedAt:checked,sourceFresh:fresh}
}

export function buildVerifiedReunionAnswer({question="",language="fr",mode="general",now=new Date()}={}){
 const q=norm(question)
 if(!["general","budget_depenses"].includes(mode)||!q||q.length>180||(String(question).match(/\?/g)||[]).length>1)return null
 // Explicit figures, personal cases, complex requests and real-time events
 // belong to the full advisor rather than one fixed fact card.
 if(/\d/.test(q)||/\b(?:et aussi|mais aussi|puis (?:explique|calcule|donne|compare|dis|analyse)|et comment|et combien|et pourquoi|ek osi|sans changer|je ne veux pas|mi ve pa|litige|contester|remboursement|impaye|urgence|accident|mon contrat actuel|mes tickets)\b/.test(q))return null
 const area=transportAreaAnswer(q,language,now)
 if(area)return area
 const matches=REUNION_VERIFIED_KNOWLEDGE.filter(x=>x.match(q))
 if(matches.length!==1)return null
 const row=matches[0],kr=["kr","kreol","cr"].includes(language)
 const age=(now.getTime()-Date.parse(row.checkedAt+"T00:00:00Z"))/DAY
 const fresh=Number.isFinite(age)&&age>=-1&&age<=row.reviewDays
 const text=fresh?(kr?row.kr:row.fr):(kr?"Mon dernière vérification i date un peu. Pou évite donne aou in info dépassée, mi préfère montre aou la source officielle.":"Ma dernière vérification date un peu. Pour éviter de vous donner une information dépassée, voici la source officielle à consulter.")
 return {answer:text+"\n\n["+row.label+"]("+row.source+")",source:"local_reunion_verified",mode:"budget_depenses",language:kr?"kreol":"fr",localKnowledgeId:row.id,sourceCheckedAt:row.checkedAt,sourceFresh:fresh}
}
