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
  kr:"Saison cyclonique La Rényon i dure novembre à avril. Prépare petit à petit in kit urgence avan alertes, ek delo potable, manzé i conserve, médicaments habituels, lampe, piles ek papiers importants. Servi ek renouvelle régulièrement out réserves pou évite gaspillage. Fé pa stock excessif dernier moment. Si nana in alerte, suiv consignes officielles préfecture."},
 {id:"bank-fees-reunion",
  domain:"budget",
  reviewDays:90,
  source:"https://www.iedom.fr/spip.php?id_rubrique=1672&id_serie=19&id_theme=205&page=rubrique",
  label:"IEDOM – observatoire des tarifs bancaires",
  fr:"L'IEDOM publie des comparaisons de tarifs bancaires pour La Réunion. Pour comparer deux banques, additionnez les frais de tenue de compte, de carte, de retraits hors réseau et les éventuels frais d'incident sur une année. Une économie de 5 € par mois représente 60 € par an. Vérifiez séparément que la banque accepte les résidents du 974 et que les services nécessaires sont disponibles sur l'île.",
  kr:"IEDOM i publie bann comparaisons tarifs bancaires pou La Rényon. Pou compare deux banques, azoute frais compte, carte, retraits hors réseau ek éventuels frais incident su in an. In lékonomi 5 € par mwa i fé 60 € par an. Vérifie à part si banque i accepte bann résidents 974 ek si services ou nana besoin lé disponibles su l'île.",
  match:q=>/\b(?:banques?|bancaires?|compte bancaire|kart bancaire)\b/.test(q)&&/\b(?:frais|tarifs?|comparer|compare|economis\w*|lekonomi)\b/.test(q)&&/\b(?:reunion|renyon|iedom)\b/.test(q)&&!/\b(?:combien|montant|meilleure|moins chere|aujourd hui)\b/.test(q)},
 {id:"mobile-coverage-reunion",
  domain:"consommation",
  reviewDays:90,
  source:"https://www.arcep.fr/actualites/actualites-et-communiques/detail/n/qualite-de-service-mobile-ocean-indien-031226.html",
  label:"Arcep – qualité des réseaux mobiles dans l'océan Indien",
  fr:"Avant de changer de forfait, comparez les réseaux effectivement disponibles à La Réunion : Orange, SRR (SFR), Telco OI et Zeop Mobile. Les résultats de l'Arcep dépendent des usages et des zones. Vérifiez la couverture près de votre domicile et de votre travail, puis les conditions du forfait pour les résidents réunionnais. Un forfait moins cher qui vous oblige à payer une seconde ligne peut finalement coûter davantage.",
  kr:"Avan sanz forfait, compare bann réseaux disponibles La Rényon : Orange, SRR (SFR), Telco OI ek Zeop Mobile. Résultats Arcep i dépend usages ek secteurs. Vérifie couverture près out kaz ek travail, puis conditions forfait pou résidents La Rényon. In forfait moins cher ki oblige aou paye in deuxième ligne pé finalement coûte pli cher.",
  match:q=>/\b(?:mobile|telephonie|telephone|forfait|operateurs?|reseau)\b/.test(q)&&/\b(?:couverture|capt\w*|qualite du reseau|arcep|signal)\b/.test(q)&&/\b(?:reunion|renyon|arcep)\b/.test(q)&&!/\b(?:meilleur|meilleure|aujourd hui|chez moi|mon adresse)\b/.test(q)},
 {id:"cyclone-insurance",
  domain:"assurances",
  reviewDays:120,
  source:"https://www.economie.gouv.fr/particuliers/gerer-mon-argent/emprunter-et-sassurer/catastrophe-naturelle-comment-fonctionnent-les-indemnisations",
  label:"Ministère de l’Économie – assurance catastrophes naturelles",
  fr:"Une assurance limitée aux risques locatifs ou à la responsabilité civile automobile ne garantit pas vos propres biens contre les catastrophes naturelles. Avant de choisir un contrat à La Réunion, comparez les biens réellement assurés, les exclusions, les franchises et les garanties contre le vent et les inondations. Une prime moins chère ne constitue pas forcément une économie si elle vous laisse supporter un dommage important.",
  kr:"In assurance limitée aux risques locatifs ou responsabilité civile auto i garantit pa out propres biens contre catastrophes naturelles. Avan choisi contrat La Rényon, compare biens vraiment assurés, exclusions, franchises ek garanties contre vent ek inondations. In prime moins chère lé pa forcément in lékonomi si ou doit paye ou-même in gros dommage.",
  match:q=>/\b(?:assurances?|assureur|garantie)\b/.test(q)&&/\b(?:cyclones?|catastrophes? naturelles?|inondations?)\b/.test(q)&&!/\b(?:sinistre|indemnis\w*|declaration|combien|franchise exacte|mon contrat)\b/.test(q)},
 {id:"regional-travel-aid",
  domain:"transport",
  reviewDays:23,
  source:"https://www.regionreunion.com/aides/continuite-territoriale-2026/",
  label:"Région Réunion – continuité territoriale 2026",
  fr:"Pour un voyage aller-retour Réunion–métropole, le dispositif de continuité territoriale 2026 associe la Région Réunion et LADOM. Le guichet et l'aide dépendent notamment du quotient familial fiscal. Avant d'acheter un billet, consultez le dispositif correspondant, vérifiez l'éligibilité de chaque voyageur et les conditions du bon. Ne confondez pas cette aide avec le quotient familial CAF ni avec une aide automatiquement acquise.",
  kr:"Pou in voyage aller-retour La Rényon–métropole, dispositif continuité territoriale 2026 i associe Région Réunion ek LADOM. Guichet ek aide i dépend notamment quotient familial fiscal. Avan aste billet, gad dispositif correspondant, vérifie éligibilité chaque voyageur ek conditions du bon. Confond pa aide-la ek quotient familial CAF ni in aide automatique.",
  match:q=>/\b(?:continuite territoriale|ladom)\b/.test(q)&&!/\b(?:combien|montant|eligib\w*|plafond|mes revenus|mon revenu|mon quotient|deuil|obseques|etudiant|formation|aller simple|remboursement|2027)\b/.test(q)},
 {id:"ccas-saint-leu",
  domain:"aides",
  reviewDays:90,
  source:"https://www.saintleu.re/les-dispositifs-daides-a-la-mairie-de-saint-leu",
  label:"Ville de Saint-Leu – dispositifs d'aides",
  fr:"Le CCAS de Saint-Leu propose, après étude de la situation, des aides facultatives notamment pour l'alimentation, l'accès ou le maintien dans le logement, de petites améliorations de l'habitat et certains besoins liés aux soins. Demandez un entretien et présentez vos ressources, charges et difficultés. Il ne s'agit pas de droits automatiquement accordés.",
  kr:"CCAS Saint-Leu i propose, après étude situation, bann aides facultatives pou manzé, accès ou maintien dann logement, ti améliorations habitat ek certains besoins soins. Demande in entretien ek présente out ressources, charges ek difficultés. Sé pa bann droits accordés automatiquement.",
  match:q=>/\b(?:ccas|aides? municipales?|aides? sociales? facultatives?)\b/.test(q)&&/\bsaint leu\b/.test(q)&&!/\b(?:urgence|plus rien|combien|montant|eligib\w*|revenus?|horaire|telephone|adresse)\b/.test(q)},
 {id:"ccas-directory",
  domain:"aides",
  reviewDays:120,
  source:"https://lannuaire.service-public.gouv.fr/navigation/la-reunion/ccas",
  label:"Service Public – annuaire des CCAS de La Réunion",
  fr:"Les aides municipales ne sont pas uniformes sur toute l'île. L'annuaire Service Public permet de retrouver les coordonnées des CCAS répertoriés à La Réunion. Si votre commune n'y figure pas, passez par la mairie. Demandez quelles aides facultatives et quels accompagnements existent pour votre situation avant de les intégrer à votre budget.",
  kr:"Bann aides municipales lé pa pareilles partout su l'île. Annuaire Service Public i permet trouve coordonnées bann CCAS répertoriés La Rényon. Si out commune lé pa dedans, passe par mairie. Demande quelles aides facultatives ek accompagnements nana pou out situation avan compte dessus dann out bidzé.",
  match:q=>/\b(?:ccas|centre communal d action sociale)\b/.test(q)&&/\b(?:reunion|renyon|commune|annuaire)\b/.test(q)&&!/\b(?:saint leu|urgence|plus rien|combien|montant|eligib\w*|revenus?|horaire|telephone|adresse exacte)\b/.test(q)},
 {id:"produce-season",
  domain:"courses",
  reviewDays:180,
  source:"https://www.reunion.fr/decouvrez/gastronomie/les-marches/un-tour-de-l-ile-des-plus-beaux-marches/",
  label:"Île de La Réunion Tourisme – marchés et produits saisonniers",
  fr:"À La Réunion, les saisons de production ne suivent pas le calendrier métropolitain. Les mangues et letchis sont notamment des fruits de la période de fin d'année, tandis que des produits comme la banane et la papaye peuvent être disponibles toute l'année. La météo et les récoltes modifient l'offre. Comparez les prix au kilo et adaptez vos achats aux produits réellement abondants, sans supposer que le local est toujours moins cher.",
  kr:"La Rényon, bann saisons production i suiv pa calendrier métropole. Mangues ek letchis sé notamment fruits fin d'année, tandis que banane ek papaye pé être disponibles toute l'année. Météo ek récoltes i sanz offre. Compare pri kilo ek adapte out achats aux produits vraiment abondants, sans croire local lé toujours moins cher.",
  match:q=>/\b(?:fruits?|legumes?|letchis?|mangues?|goyaviers?)\b/.test(q)&&/\b(?:saison|saisons|calendrier)\b/.test(q)&&/\b(?:reunion|renyon|pei)\b/.test(q)&&!/\b(?:aujourd hui|cette semaine|ce mois|prix actuel|combien|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b/.test(q)},
 {id:"produce-price-monitoring",
  domain:"courses",
  reviewDays:23,
  source:"https://daaf.reunion.agriculture.gouv.fr/les-mercuriales-2026-r1210.html",
  label:"DAAF Réunion – mercuriales 2026",
  fr:"La DAAF de La Réunion publie des relevés distincts pour le marché de gros, les marchés forains et les grandes surfaces. Pour votre liste de courses, utilisez les relevés au détail et comparez la même origine, le même produit et le prix au kilo. Ne prenez pas le prix de gros pour un prix accessible au consommateur. Les relevés datés constituent un repère, pas le tarif garanti d'un magasin.",
  kr:"DAAF La Rényon i publie bann relevés différents pou marché de gros, marchés forains ek grandes surfaces. Pou out liste courses, servi relevés au détail ek compare même origine, même produit ek pri kilo. Prend pa pri de gros pou in pri accessible consommateur. Relevés datés sé in repère, pa tarif garanti magasin.",
  match:q=>/\b(?:mercuriales?|daaf|prix des fruits|prix des legumes|prix fruits|prix legumes)\b/.test(q)&&/\b(?:reunion|renyon|daaf|marches? forains?)\b/.test(q)&&!/\b(?:aujourd hui|cette semaine|combien|prix actuel|prix du jour)\b/.test(q)},
 {id:"repair-reuse-reunion",
  domain:"consommation",
  reviewDays:90,
  source:"https://www.lareunioncirculaire.re/fr/content/cartographie-des-partenaires",
  label:"La Réunion circulaire – cartographie des partenaires",
  fr:"La Réunion circulaire rassemble des annuaires locaux de réemploi et de réparation, notamment ceux de l'ADEME et de la Chambre de métiers et de l'artisanat. Pour un appareil en panne, comparez un devis de réparation après éventuel bonus, les frais de déplacement et le coût complet d'un remplacement livré. Vérifiez que le réparateur dispose du label adapté et que votre appareil est éligible avant de compter sur le bonus.",
  kr:"La Réunion circulaire i rassemble bann annuaires locaux réemploi ek réparation, notamment ADEME ek Chambre de métiers et de l'artisanat. Pou in appareil en panne, compare devis réparation après éventuel bonus, frais déplacement ek coût complet remplacement livré. Vérifie si réparateur nana bon label ek si out appareil lé éligible avan compte su bonus.",
  match:q=>/\b(?:recycleries?|ressourceries?|reparateurs?|bonus reparation|qualirepar|reemploi|seconde main)\b/.test(q)&&/\b(?:reunion|renyon|pei)\b/.test(q)&&!/\b(?:combien|montant|eligib\w*|horaire|adresse|telephone|aujourd hui)\b/.test(q)},
 {id:"outdoor-leisure",
  domain:"loisirs",
  reviewDays:90,
  source:"https://www.onf.fr/vivre-la-foret/%2B/b90%3A%3Arandonnee-la-reunion-connaitre-les-sentiers-fermes.html?lang=fr",
  label:"ONF Réunion – accès aux sentiers et routes forestières",
  fr:"Pour des loisirs à petit budget, envisagez les promenades littorales autorisées, les aires de pique-nique publiques et les randonnées adaptées à votre famille. Prévoyez le coût réel du trajet et du repas. Une sortie annoncée gratuite peut revenir plus cher qu'une activité proche si vous traversez l'île. Avant une randonnée, vérifiez impérativement la météo et la carte des accès de l'ONF ; les fermetures évoluent.",
  kr:"Pou loisirs petit bidzé, pense bann promenades littorales autorisées, aires pique-nique publiques ek randonnées adaptées out famille. Prévois coût réel trajet ek repas. In sortie gratuite pé coûte pli cher qu'in activité près si ou traverse l'île. Avan randonnée, vérifie impérativement météo ek carte accès ONF ; fermetures i évolue.",
  match:q=>/\b(?:loisirs?|sorties?|activites?|randonnees?|pique nique)\b/.test(q)&&/\b(?:gratuits?|gratuites?|sans payer|pas cher|petit budget)\b/.test(q)&&/\b(?:reunion|renyon)\b/.test(q)&&!/\b(?:aujourd hui|demain|ce week end|ouvert|ferme|horaire|adresse|quel sentier|quel itineraire)\b/.test(q)},
 {id:"climate-energy-reunion",
  domain:"energie",
  reviewDays:365,
  source:"https://meteofrance.re/fr/climat/pluviometrie-et-temperatures-la-reunion",
  label:"Météo-France Réunion – pluviométrie et températures",
  fr:"Le climat réunionnais varie fortement avec l'altitude et l'exposition aux alizés. Les Hauts sont généralement plus frais, particulièrement en hiver austral, et les façades exposées au vent sont généralement plus arrosées. Les économies pertinentes diffèrent donc selon le logement : protection solaire et ventilation dans les secteurs chauds, gestion de l'humidité et isolation adaptée dans les secteurs frais. Ne supposez pas que tous les foyers ont besoin de climatisation ou de chauffage.",
  kr:"Climat La Rényon i varie beaucoup selon altitude ek exposition alizés. Dann Hauts lé généralement pli frais, surtout hiver austral, ek bann façades au vent généralement pli arrosées. Bann lékonomies i dépend logement : protection soleil ek ventilation dann secteurs chauds, gestion humidité ek isolation adaptée dann secteurs frais. Crois pa tous foyers nana besoin climatisation ou chauffage.",
  match:q=>/\b(?:hauts|bas|altitude|cote est|cote ouest)\b/.test(q)&&/\b(?:climat|chauffage|climatisation|humidite|ventilation|consommation|facture)\b/.test(q)&&/\b(?:reunion|renyon)\b/.test(q)&&!/\b(?:aujourd hui|demain|combien|ma facture|mon logement|temperature actuelle)\b/.test(q)},
 {id:"fsl-reunion",
  domain:"aides",
  reviewDays:90,
  source:"https://www.departement974.fr/aide/aide-habitat-fsl-fonds-de-solidarite-pour-logement",
  label:"Département – Fonds de solidarité pour le logement",
  fr:"À La Réunion, le Fonds de solidarité pour le logement (FSL) peut, sous conditions, aider à accéder à un logement, à s'y maintenir ou à faire face à des difficultés liées à l'eau, à l'énergie et à certains services de télécommunication. Prenez contact avec un travailleur social pour constituer le dossier. N'inscrivez pas cette aide dans votre budget tant qu'elle n'a pas été accordée.",
  kr:"La Rényon, Fonds de solidarité pou logement (FSL) pé aide sous conditions pou trouve logement, reste dedans ou fé face difficultés delo, kouran ek certains services télécommunication. Contacte in travailleur social pou monte dossier. Compte pa aide-la dann out bidzé tant li lé pa accordée.",
  match:q=>/\b(?:fsl|fonds de solidarite (?:pour le |du )?logement)\b/.test(q)&&!/\b(?:combien|montant|plafond|eligib\w*|revenus?|ma dette|coupure|couper|expulsion|demain)\b/.test(q)},
 {id:"habitat-improvement",
  domain:"aides",
  reviewDays:90,
  source:"https://www.departement974.fr/aide/aide-habitat-logement-amelioration-de-lhabitat",
  label:"Département – amélioration de l'habitat",
  fr:"Le Département de La Réunion propose une aide à l'amélioration de l'habitat sous conditions. L'état du logement, le statut d'occupation et les ressources du ménage comptent. Le dispositif prévoit des opérateurs agréés : renseignez-vous avant de signer un devis ou d'engager les travaux. Cette aide ne se confond pas avec les primes EDF.",
  kr:"Département La Rényon i propose aide amélioration habitat sous conditions. État logement, statut occupation ek ressources ménage i compte. Nana opérateurs agréés : renseigne aou avan signe devis ou commence travaux. Aide-la lé pa pareil que primes EDF.",
  match:q=>/\b(?:aide|aides|subvention)\b/.test(q)&&/\b(?:amelioration (?:de l |du )?habitat|renovation habitat)\b/.test(q)&&!/\b(?:combien|montant|eligib\w*|plafond|revenus?|mon devis|locataire)\b/.test(q)},
 {id:"adil-reunion",
  domain:"logement",
  reviewDays:180,
  source:"https://www.departement974.fr/aide/aide-habitat-logement-soutien-financier-lagence-departementale-dinformation-sur-logement-adil",
  label:"Département – ADIL",
  fr:"L'ADIL de La Réunion informe gratuitement sur les questions juridiques, financières et fiscales du logement : location, accession, construction ou amélioration de l'habitat. Avant d'accepter des charges nouvelles ou de vous engager dans un projet, vous pouvez faire examiner les règles applicables. Préparez le bail ou le devis et les justificatifs utiles.",
  kr:"ADIL La Rényon i informe gratuitement su questions juridiques, financières ek fiscales logement : location, achat, construction ou amélioration habitat. Avan accepte nouvelles charges ou engage aou dann projet, ou pé demande quelles règles i applique. Prépare bail ou devis ek justificatifs utiles.",
  match:q=>/\b(?:adil|agence departementale d information sur le logement)\b/.test(q)&&!/\b(?:litige|expulsion|menace|urgence|horaire|telephone|adresse)\b/.test(q)},
 {id:"water-bill",
  domain:"logement",
  reviewDays:120,
  source:"https://donnees.eaureunion.fr/",
  label:"Office de l'eau Réunion – données publiques",
  fr:"Le prix de l'eau et de l'assainissement varie selon le service local à La Réunion. Pour comparer des factures, distinguez les abonnements, les mètres cubes consommés et l'assainissement collectif lorsqu'il s'applique. Comparez des périodes de même durée : une hausse en euros n'est pas forcément une hausse de consommation. Le portail de l'Office de l'eau présente les données des services locaux.",
  kr:"Pri delo ek assainissement i varie selon service local La Rényon. Pou compare factures, sépare abonnements, mètres cubes consommés ek assainissement collectif kan li s'applique. Compare périodes même durée : in hausse en euros ve pa dire ou consomme pli. Portail Office de l'eau i présente données services locaux.",
  match:q=>/\b(?:eau|delo)\b/.test(q)&&/\b(?:factures?|tarifs?|prix|assainissement)\b/.test(q)&&/\b(?:reunion|renyon)\b/.test(q)&&!/\b(?:combien|montant|ma facture|impayes?|fuite|coupure|potable|aujourd hui|prix actuel|commune)\b/.test(q)},
 {id:"fixed-internet",
  domain:"consommation",
  reviewDays:90,
  source:"https://maconnexioninternet.arcep.fr/",
  label:"Arcep – Ma connexion internet",
  fr:"La disponibilité de la fibre se vérifie à l'adresse du logement, pas simplement au nom de la commune. L'outil Ma connexion internet de l'Arcep présente les technologies et débits théoriques, y compris à La Réunion. Comparez ensuite les offres réellement disponibles, avec le prix après promotion, les frais de mise en service et de résiliation. Une remise temporaire n'est pas une économie permanente.",
  kr:"Disponibilité fibre i vérifie à l'adresse logement, pa zis nom commune. Outil Ma connexion internet Arcep i montre technologies ek débits théoriques, y compris La Rényon. Compare ensuite offres vraiment disponibles, pri après promotion, frais mise en service ek résiliation. In remise temporaire lé pa in lékonomi permanente.",
  match:q=>/\b(?:fibre|internet fixe|box internet|adsl)\b/.test(q)&&/\b(?:comparer|compare|couverture|disponibilite|eligibilite|operateurs?|arcep)\b/.test(q)&&/\b(?:reunion|renyon|arcep)\b/.test(q)&&!/\b(?:chez moi|mon adresse|ma maison|meilleur|moins cher|combien|aujourd hui)\b/.test(q)},
 {id:"bank-account-right",
  domain:"budget",
  reviewDays:120,
  source:"https://www.iedom.fr/La-Reunion",
  label:"IEDOM – agence de La Réunion",
  fr:"Si une banque refuse de vous ouvrir un compte et que vous remplissez les conditions du droit au compte, l'IEDOM est l'interlocuteur à La Réunion pour la procédure de désignation d'un établissement. Demandez une attestation de refus et consultez les justificatifs nécessaires. Les services bancaires de base du compte désigné sont gratuits, mais des frais d'incident peuvent subsister.",
  kr:"Si in banque i refuse ouvre compte ek ou remplit conditions droit au compte, IEDOM sé interlocuteur La Rényon pou procédure désignation établissement. Demande attestation refus ek gad justificatifs nécessaires. Services bancaires de base compte désigné lé gratuits, mé frais incident pé reste.",
  match:q=>/\b(?:droit au compte|refus d ouverture (?:de |d un )?compte bancaire|banque refuse ouverture)\b/.test(q)&&!/\b(?:combien|mon dossier|litige|urgence)\b/.test(q)},
 {id:"student-aids-reunion",
  domain:"aides",
  reviewDays:60,
  source:"https://www.regionreunion.com/aides/aides_etudiants/",
  label:"Région Réunion – aides étudiantes 2026/2027",
  fr:"La Région Réunion présente plusieurs aides étudiantes pour les études sur l'île ou en mobilité, dont un dispositif de première installation. Consultez les conditions et le calendrier de dépôt pour l'année universitaire concernée. Distinguez les aides ponctuelles des ressources mensuelles et vérifiez les règles de cumul avec les autres dispositifs.",
  kr:"Région La Rényon i présente plusieurs aides étudiants pou études su l'île ou en mobilité, dont dispositif première installation. Gad conditions ek calendrier dépôt pou année universitaire concernée. Sépare aides ponctuelles ek ressources mensuelles, vérifie règles cumul ek autres dispositifs.",
  match:q=>/\b(?:aide|aides|bourses?)\b/.test(q)&&/\b(?:etudiant|etudiants|etudiante|etudiantes|etudes superieures)\b/.test(q)&&/\b(?:reunion|renyon|region)\b/.test(q)&&!/\b(?:reuni pass|reunipass|bus|transport|combien|montant|eligib\w*|revenus?|mon dossier)\b/.test(q)},
 {id:"pass-loisirs",
  domain:"aides",
  reviewDays:90,
  source:"https://www.departement974.fr/aide/aide-pass-loisirs",
  label:"Département – Pass Loisirs",
  fr:"Le Pass Loisirs du Département de La Réunion est destiné à favoriser l'accès aux activités sportives, culturelles et de loisirs des personnes en situation de handicap. Ce n'est pas une réduction générale pour tous les résidents. Vérifiez les conditions d'attribution et les modalités d'utilisation avant de déduire une aide du coût d'une activité.",
  kr:"Pass Loisirs Département La Rényon i facilite accès activités sportives, culturelles ek loisirs pou personnes en situation handicap. Sé pa in réduction générale pou tout résidents. Vérifie conditions attribution ek modalités utilisation avan déduire aide su pri activité.",
  match:q=>/\bpass loisirs\b/.test(q)&&!/\b(?:combien|montant|eligib\w*|mon dossier|revenus?)\b/.test(q)},
 {id:"fruit-calendar",
  domain:"courses",
  reviewDays:180,
  source:"https://www.reunion.fr/decouvrez/gastronomie/produits-locaux/",
  label:"Comité Réunionnais du Tourisme – saisons des fruits",
  fr:"Voici des repères locaux de maturité : mangues d'octobre à février, letchis de novembre à février, longanis en février-mars, goyaviers d'avril à juin et avocats de février à septembre. Ananas, bananes et papayes peuvent être disponibles toute l'année. Ces périodes varient selon les récoltes et les secteurs. Comparez le prix au kilo et évitez d'acheter de grandes quantités si le fruit est déjà très mûr.",
  kr:"Bann repères maturité La Rényon : mangues octobre à février, letchis novembre à février, longanis février-mars, goyaviers avril à juin, avocats février à septembre. Ananas, bananes ek papayes pé être disponibles toute l'année. Périodes i varie selon récoltes ek secteurs. Compare pri kilo ek évite aste gros quantité si fruit lé déjà bien mûr.",
  match:q=>/\b(?:fruits?|letchis?|mangues?|goyaviers?|longanis|avocats?)\b/.test(q)&&/\b(?:saison|saisons|calendrier|recolte)\b/.test(q)&&/\b(?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b/.test(q)&&!/\b(?:prix|combien|aujourd hui|cette semaine)\b/.test(q)}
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
// The organizing authority is not necessarily the company issuing the bill.
function waterAreaAnswer(q,language,now){
 if(!/\b(?:eau potable|distribution d eau|service d eau|gestion de l eau|gere l eau|autorite de l eau)\b/.test(q)||!/\b(?:qui|quel|quelle|ki|kosa)\b/.test(q)||/\b(?:prix|tarifs?|factures?|combien|coute|fuite|coupure|qualite|potabilite|boire|contamine|aujourd hui|demain|telephone|adresse)\b/.test(q))return null
 const locations=REUNION_TRANSPORT_AREAS.flatMap(area=>area.communes.filter(name=>new RegExp("\\b"+communeKey(name)+"\\b").test(q)).map(name=>({area,name})))
 if(locations.length!==1)return null
 const {area,name}=locations[0],kr=["kr","kreol","cr"].includes(language)
 const source="https://donnees.eaureunion.fr/"
 const age=(now.getTime()-Date.parse(checked+"T00:00:00Z"))/DAY
 const fresh=Number.isFinite(age)&&age>=-1&&age<=120
 const answer=fresh?(kr?"Pou "+name+", collectivité organisatrice service delo sé "+area.authority+". Lé pa forcément société i envoie out facture. Gad nom distributeur su facture ou portail Office de l'eau.":"Pour "+name+", l'autorité organisatrice du service d'eau est "+area.authority+". Cela ne désigne pas nécessairement l'entreprise qui vous facture. Retrouvez le distributeur sur votre facture ou le portail de l'Office de l'eau."):(kr?"Mi préfère montre aou source officielle pou vérifie service actuel.":"Pour vérifier le service d'eau actuellement compétent, voici la source officielle.")
 return {answer:answer+"\n\n[Office de l'eau Réunion]("+source+")",source:"local_reunion_verified",mode:"budget_depenses",language:kr?"kreol":"fr",localKnowledgeId:"water-area",sourceCheckedAt:checked,sourceFresh:fresh}
}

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
 const water=waterAreaAnswer(q,language,now)
 if(water)return water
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
