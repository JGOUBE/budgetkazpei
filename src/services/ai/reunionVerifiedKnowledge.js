// Local facts, not live lookups. Each entry has a public official source and
// an explicit review horizon. No inferred eligibility, opening hours or prices.
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/œ/g,"oe").replace(/[^a-z0-9]+/g," ").trim()
const checked="2026-12-08"
const DAY=86400000
export const REUNION_VERIFIED_KNOWLEDGE=[
 {id:"fuel-regulation",domain:"transport",reviewDays:60,
  match:q=>/\b(?:carburants?|essence|gazole|diesel|mazout|sans plomb|bouteille de gaz|faire (?:le|un) plein|faire son plein|fe le plein|station service|stations service)\b/.test(q)&&/\b(?:prix|tarifs?|pri|pompe|stations?|cher|economis\w*|lekonomi|fixe\w*|reglement\w*|interessant|rentable|vaut le coup|autre)\b/.test(q)&&/\b(?:reunion|renyon|prefet|prix du jour|prix ce mois|stations?|pompe|sur l ile|partout sur l ile)\b/.test(q)&&!/\b(?:en metropole uniquement|panne|reparation|horaires?|ouverte?|lavage|recharge electrique|borne|fuite)\b/.test(q),
  source:"https://www.reunion.gouv.fr/Actions-de-l-Etat/Economie-commerce-exterieur-et-fiscalite-locale/Prix-des-hydrocarbures-a-La-Reunion",label:"Préfecture – prix des hydrocarbures",
  fr:"À La Réunion, il est généralement inutile de faire un détour pour chercher une station moins chère : les prix maximums des carburants et du gaz sont réglementés et révisés chaque mois par arrêté préfectoral. Pour un même carburant, les stations pratiquent généralement le même tarif, même si elles peuvent vendre moins cher. Le vrai levier est de réduire les kilomètres inutiles. Exemple : 20 km évités par semaine, avec une consommation de 7 L/100 km et un prix hypothétique de 1,70 €/L, représentent environ 124 € par an. Ce n’est pas le prix du jour. Consultez le dernier arrêté pour connaître le tarif en vigueur.",
  kr:"La Rényon, lé généralement pa intéressant fé in détour pou rod station moins chère : bann pri maximum carburant ek gaz lé réglementés ek révisés chaque mwa par arrêté préfectoral. Bann stations i pratique généralement minm tarif pou minm carburant, même si zot pé vendre moins cher. Exemple : évite 20 km par semaine, ek 7 L/100 km ek in pri hypothétique de 1,70 €/L, sa fé environ 124 € par an. Lé pa pri zordi. Gad dernier arrêté préfectoral pou tarif en vigueur."},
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
  match:q=>/\b(?:edf|electricite|kouran)\b/.test(q)&&/\b(?:heures creuses|heures pleines|puissance souscrite|option tarifaire|changer de puissance|changer la puissance|kva|abonnement edf|contrat edf|tarif edf)\b/.test(q)&&!/\b(?:combien|montant|prix du kwh|tarif du kwh|quelle heure|quelles heures|horaires? exacts?)\b/.test(q),
  source:"https://reunion.edf.fr/particulier/gerer-mon-contrat/faq/mon-contrat",label:"EDF Réunion – mon contrat",
  fr:"EDF Réunion précise que vous ne choisissez pas vous-même les plages d'heures creuses : elles sont fixées selon le lieu de résidence. En revanche, vous pouvez demander une modification de la puissance souscrite ou de l'option tarifaire par téléphone ou en agence. EDF propose gratuitement de vous conseiller sur le choix adapté. Pour savoir si votre abonnement est adapté, relevez sur votre facture la puissance en kVA, l’option Base ou Heures Pleines/Heures Creuses et la consommation annuelle en kWh (répartie HP/HC si disponible). Comparez les coûts annuels complets. EDF peut aussi vous conseiller gratuitement au 0 800 333 974. Quelle est votre option actuelle ?",
  kr:"EDF La Rényon i précise ou choisi pa ou-même bann plages heures creuses : zot lé fixées selon koté ou i reste. Par contre ou pé demande modification puissance souscrite ou option tarifaire par téléphone ou en agence. EDF i propose conseille aou gratuitement pou choisi sak i convient. Gad puissance kVA, option Base ou Heures Pleines/Creuses ek consommation annuelle en kWh su facture. Compare coût annuel complet. EDF pé conseille aou gratuitement au 0 800 333 974. Kèl option ou nana actuellement ?"},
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
  match:q=>/\b(?:octroi de mer|douane|dedouanement|frais de douane|colis|commande internet|commander sur internet|commander en ligne|achats? en ligne)\b/.test(q)&&/\b(?:reunion|renyon|metropole|hexagone|dom|974)\b/.test(q)&&/\b(?:taxes?|tva|frais|octroi|prix|payer|commande|acheter|commander|interessant|rentable)\b/.test(q),
  source:"https://www.douane.gouv.fr/demarche/vous-achetez-sur-internet",label:"Douane – achats sur internet",
  fr:"Une commande en ligne livrée à La Réunion ne revient pas toujours au prix affiché en métropole. Selon la provenance, la valeur et la nature du produit, la TVA locale, l'octroi de mer et l'octroi de mer régional peuvent s'ajouter, ainsi que d'éventuels droits de douane pour les envois hors Union européenne. Le transporteur peut aussi facturer ses propres frais de dédouanement. Comparez le total livré à La Réunion et demandez si les taxes sont déjà comprises avant de payer. N’appliquez pas un taux unique à tous les produits. Exemple : un article à 80 € + 15 € de livraison + 20 € de frais et taxes revient à 115 € (montants fictifs) ; si le même article est à 110 € localement, l’achat sur place est moins cher et le retour plus simple. Quel produit souhaitez-vous acheter ?",
  kr:"In commande internet livrée La Rényon i revient pa toujours au pri affiché en métropole. Selon provenance, valeur ek nature produit, TVA locale, octroi de mer ek octroi de mer régional pé azoute, ek éventuels droits douane pou envois hors Union européenne. Transporteur pé facture osi ses frais dédouanement. Compare total livré La Rényon ek demande si taxes lé déjà comprises avan paye. Applique pa in taux unique pou tout produits. Exemple fictif : 80 € article + 15 € livraison + 20 € frais ek taxes = 115 €. Si même article lé à 110 € localement, aste sur place i coûte moins cher. Kèl produit ou ve aste ?"},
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
  match:q=>/\b(?:fruits?|letchis?|mangues?|goyaviers?|longanis|avocats?)\b/.test(q)&&/\b(?:saison|saisons|calendrier|recolte)\b/.test(q)&&/\b(?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b/.test(q)&&!/\b(?:prix|combien|aujourd hui|cette semaine)\b/.test(q)},
 {id:"hello-bank-access",
  domain:"budget",
  reviewDays:90,
  source:"https://www.hellobank.fr/faq/puis-je-ouvrir-un-compte-si-j-habite-dans-les-dom-tom",
  label:"Hello bank! – ouverture depuis les DROM",
  fr:"Hello bank! indique que les résidents des DROM peuvent demander l'ouverture d'un compte courant individuel ou joint. La Réunion est donc un territoire accepté, sous réserve des conditions individuelles de souscription. Comparez les conditions de gratuité de la carte, les dépôts d'espèces et de chèques, les frais à l'étranger et les services dont vous avez réellement besoin.",
  kr:"Hello bank! i indique bann résidents DROM pé demande ouverture compte courant individuel ou joint. La Rényon lé donc territoire accepté, sous réserve conditions individuelles. Compare conditions gratuité carte, dépôts espèces ek chèques, frais à l'étranger ek services ou nana vraiment besoin.",
  match:q=>/\bhello bank\b/.test(q)&&/\b(?:ouvrir|ouverture|accessible|accepte|disponible|resident|residents|habite)\b/.test(q)&&/\b(?:reunion|renyon|dom|drom)\b/.test(q)},
 {id:"revolut-access",
  domain:"budget",
  reviewDays:90,
  source:"https://help.revolut.com/fr-FR/help/profile-and-plan/profile-plan/verifying-identity/what-countries-are-supported/",
  label:"Revolut – territoires acceptés",
  fr:"Revolut mentionne expressément La Réunion parmi les territoires où les résidents peuvent demander l'ouverture d'un compte personnel. L'acceptation du dossier reste soumise à ses conditions. Avant d'en faire votre compte principal, vérifiez les limites de retraits, les frais de change, les conditions de l'offre choisie et la disponibilité des opérations en espèces ou par chèque dont vous avez besoin.",
  kr:"Revolut i mentionne clairement La Rényon parmi territoires koté résidents pé demande ouverture compte personnel. Acceptation dossier i dépend conditions. Avan fé ali out compte principal, vérifie limites retraits, frais change, conditions offre ek opérations espèces ou chèques ou nana besoin.",
  match:q=>/\brevolut\b/.test(q)&&/\b(?:ouvrir|ouverture|accessible|accepte|disponible|resident|residents|habite)\b/.test(q)&&/\b(?:reunion|renyon|dom|drom)\b/.test(q)},
 {id:"nickel-access",
  domain:"budget",
  reviewDays:90,
  source:"https://nickel.eu/fr/nickel-outre-mer",
  label:"Nickel – offre Outre-mer",
  fr:"Nickel propose des comptes à La Réunion, avec un réseau de points partenaires et sans condition de revenus, sous réserve des justificatifs et autres conditions. Ce compte de paiement peut être pratique si vous utilisez des espèces, mais vérifiez la cotisation, les frais de dépôts et de retraits. Ne supposez pas que toutes les opérations en point de vente sont gratuites.",
  kr:"Nickel i propose comptes La Rényon, ek réseau points partenaires ek sans condition revenus, sous réserve justificatifs ek autres conditions. Compte paiement-la pé être pratique si ou servi espèces, mé vérifie cotisation, frais dépôts ek retraits. Crois pa toutes opérations lé gratuites.",
  match:q=>/\bnickel\b/.test(q)&&/\b(?:ouvrir|ouverture|accessible|accepte|disponible|resident|residents|habite|point nickel)\b/.test(q)&&/\b(?:reunion|renyon|dom|drom)\b/.test(q)},
 {id:"mobile-local-plans",
  domain:"consommation",
  reviewDays:60,
  source:"https://www.sosh.re/",
  label:"Sosh Réunion – offres locales",
  fr:"Comparez les offres conçues pour La Réunion, notamment Orange et Sosh Réunion, SFR Réunion, Free Réunion et Zeop. Ne confondez pas Sosh Réunion (sosh.re) et Free Réunion (mobile.free.re) avec leurs offres métropolitaines. Comparez le coût sur douze mois, les frais de carte SIM et les données utilisables sur l'île et en déplacement. Un prix promotionnel sur six mois ne suffit pas pour déterminer le forfait le moins coûteux.",
  kr:"Compare offres prévues pou La Rényon, notamment Orange ek Sosh Réunion, SFR Réunion, Free Réunion ek Zeop. Confond pa Sosh Réunion (sosh.re) ek Free Réunion (mobile.free.re) ek offres métropole. Compare coût su douze mwa, frais SIM ek données utilisables su l'île ek en déplacement. Pri promotion six mwa suffit pa pou trouve forfait moins cher.",
  match:q=>/\b(?:forfaits?|operateurs?|abonnements?)\b/.test(q)&&/\b(?:mobile|mobiles|telephone|telephonie|sosh|free)\b/.test(q)&&/\b(?:reunion|renyon|pei)\b/.test(q)&&!/\b(?:couverture|signal|capt\w*|arcep|meilleur|moins cher|combien|aujourd hui|prix actuel|roaming|itinerance)\b/.test(q)},
 {id:"mobile-2g-reunion",
  domain:"consommation",
  reviewDays:30,
  source:"https://www.arcep.fr/mes-demarches-et-services/entreprises/fiches-pratiques/extinction-reseaux-mobiles-2g-3g.html",
  label:"Arcep – extinction des réseaux 2G et 3G",
  fr:"À La Réunion, les opérateurs arrêtent progressivement les anciens réseaux mobiles. Avant d'acheter un téléphone d'occasion ou de conserver un ancien appareil, vérifiez la compatibilité des appels 4G (VoLTE) avec votre opérateur, pas seulement la présence de la 4G pour internet. Les dates d'arrêt diffèrent selon les réseaux et doivent être consultées dans le calendrier de l'Arcep.",
  kr:"La Rényon, opérateurs i arrête progressivement anciens réseaux mobiles. Avan aste téléphone occasion ou garde ancien appareil, vérifie compatibilité appels 4G (VoLTE) ek out opérateur, pa zis 4G pou internet. Dates arrêt i diffère selon réseaux : gad calendrier Arcep.",
  match:q=>/\b(?:2g|3g)\b/.test(q)&&/\b(?:arret|fin|extinction|fermeture|ancien telephone|compatibilite)\b/.test(q)&&/\b(?:reunion|renyon)\b/.test(q)},
 {id:"car-reuse-parts",
  domain:"transport",
  reviewDays:180,
  source:"https://entreprendre.service-public.gouv.fr/vosdroits/F39056",
  label:"Service Public – réparation automobile",
  fr:"Pour certaines pièces automobiles, le garagiste doit proposer une alternative issue de l'économie circulaire, sauf exceptions prévues par la réglementation, notamment de sécurité ou de disponibilité. À La Réunion, demandez un devis complet pièces et main-d'œuvre, avec délai, garantie et éventuels frais de livraison. Une pièce de réemploi peut limiter le coût mais ne doit jamais compromettre la sécurité.",
  kr:"Pou certaines pièces auto, garagiste doit propose alternative issue économie circulaire, sauf exceptions prévues par réglementation, notamment sécurité ou disponibilité. La Rényon, demande devis complet pièces ek main-d'œuvre, délai, garantie ek éventuels frais livraison. Pièce réemploi pé limite coût mé doit jamais compromette sécurité.",
  match:q=>/\b(?:voiture|auto|automobile|garage|garagiste|vehicule)\b/.test(q)&&/\b(?:pieces? d occasion|pieces? de reemploi|piec|pieces? issues de l economie circulaire)\b/.test(q)&&!/\b(?:litige|contester|combien|montant|ma panne|freins?|direction)\b/.test(q)},
 {id:"car-repair-estimate",
  domain:"transport",
  reviewDays:180,
  source:"https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques-et-les-faq/vehicule-automobile-lordre-de-reparation-decrit-la-nature",
  label:"DGCCRF – ordre de réparation et devis",
  fr:"Avant de laisser votre véhicule au garage, demandez un ordre de réparation et, pour les travaux importants, un devis détaillé. Faites préciser le coût du diagnostic et demandez à être consulté avant les travaux supplémentaires. À La Réunion, comparez aussi le délai de disponibilité des pièces et les frais de transport pendant l'immobilisation. Le devis le moins cher n'est pas forcément le moins coûteux au total.",
  kr:"Avan laisse véhicule garage, demande ordre réparation ek pou gros travaux devis détaillé. Fé précise coût diagnostic ek demande zot consulte aou avan travaux supplémentaires. La Rényon, compare osi délai disponibilité pièces ek frais transport pendant immobilisation. Devis moins cher lé pa forcément moins coûteux au total.",
  match:q=>/\b(?:voiture|auto|automobile|garage|garagiste|vehicule)\b/.test(q)&&/\b(?:devis|ordre de reparation)\b/.test(q)&&!/\b(?:litige|contester|combien|montant|ma panne|pieces? d occasion|pieces? de reemploi|piec)\b/.test(q)},
 {id:"market-saint-leu",
  domain:"courses",
  reviewDays:45,
  source:"https://www.saintleu.re/les-marches-et-brocantes-de-saint-leu",
  label:"Ville de Saint-Leu – marchés et brocantes",
  fr:"Le marché forain de Saint-Leu se tient habituellement le samedi matin sur le front de mer, rue de la Compagnie des Indes, de 6 h à 13 h selon la mairie. Il peut être déplacé ou annulé lors d'événements. Comparez les prix au kilo entre stands et groupez vos achats avec vos autres déplacements pour ne pas perdre l'économie en carburant.",
  kr:"Marché forain Saint-Leu i tient habituellement samedi matin front de mer, rue Compagnie des Indes, de 6 h à 13 h selon mairie. Li pé être déplacé ou annulé pendant événements. Compare pri kilo entre stands ek regroupe achats ek autres déplacements pou pa perdi lékonomi dann carburant.",
  match:q=>/\b(?:marche forain|marches forains|marche de fruits|marche de legumes)\b/.test(q)&&/\bsaint leu\b/.test(q)&&!/\b(?:aujourd hui|demain|ce week end|ouvert maintenant|prix|combien|annule|ferme|saint paul|saint pierre|ermitage)\b/.test(q)},
 {id:"market-saint-paul",
  domain:"courses",
  reviewDays:45,
  source:"https://www.reunion.fr/decouvrez/gastronomie/les-marches/un-tour-de-l-ile-des-plus-beaux-marches/",
  label:"Île de La Réunion Tourisme – marchés forains",
  fr:"Le marché du front de mer de Saint-Paul se tient habituellement le vendredi et le samedi matin (le vendredi est une journée entière selon l'office de tourisme). Vérifiez les éventuelles modifications auprès de la commune avant un trajet dédié. Comparez le prix au kilo et la provenance : un marché touristique n'est pas automatiquement moins cher qu'un magasin.",
  kr:"Marché front de mer Saint-Paul i tient habituellement vendredi ek samedi matin (vendredi journée entière selon office tourisme). Vérifie éventuels changements auprès commune avan fé trajet exprès. Compare pri kilo ek provenance : marché touristique lé pa automatiquement moins cher qu'in magasin.",
  match:q=>/\b(?:marche forain|marches forains)\b/.test(q)&&/\bsaint paul\b/.test(q)&&!/\b(?:aujourd hui|demain|ce week end|ouvert maintenant|prix|combien|annule|ferme|saint leu|saint pierre|ermitage)\b/.test(q)},
 {id:"market-saint-pierre",
  domain:"courses",
  reviewDays:45,
  source:"https://www.reunion.fr/organisez/conseils-de-voyage/questions-reponses/que-faire-a-la-reunion/",
  label:"Île de La Réunion Tourisme – marché de Saint-Pierre",
  fr:"Le marché forain de Saint-Pierre se tient habituellement le samedi matin. Ne le confondez pas avec le marché couvert permanent. Vérifiez les modifications éventuelles auprès de la mairie. Pour faire des économies, utilisez vos prix habituels au kilo comme référence et achetez les quantités que vous pourrez consommer.",
  kr:"Marché forain Saint-Pierre i tient habituellement samedi matin. Confond pa ek marché couvert permanent. Vérifie éventuels changements mairie. Pou fé lékonomi, servi out pri habituels kilo comme repère ek aste quantité ou pourra consomme.",
  match:q=>/\b(?:marche forain|marches forains)\b/.test(q)&&/\bsaint pierre\b/.test(q)&&!/\b(?:aujourd hui|demain|ce week end|ouvert maintenant|prix|combien|annule|ferme|saint leu|saint paul|ermitage)\b/.test(q)},
 {id:"market-ermitage",
  domain:"courses",
  reviewDays:45,
  source:"https://www.reunion.fr/organisez/vos-activites/pendant-votre-voyage/les-marches-de-la-reunion/",
  label:"Île de La Réunion Tourisme – marché de l'Ermitage",
  fr:"Le marché de l'Ermitage, à Saint-Gilles-les-Bains, se tient habituellement le dimanche matin. Vérifiez les changements éventuels avant de vous déplacer. Si vous allez déjà à la plage ou dans le secteur, grouper les deux activités peut être intéressant ; ne traversez pas l'île uniquement pour quelques produits moins chers.",
  kr:"Marché Ermitage, Saint-Gilles-les-Bains, i tient habituellement dimanche matin. Vérifie éventuels changements avan parti. Si ou sava déjà plage ou dann secteur, regroupe deux activités pé intéressant ; traverse pa l'île zis pou quelques produits moins chers.",
  match:q=>/\b(?:marche forain|marches forains|marche)\b/.test(q)&&/\b(?:ermitage|hermitage)\b/.test(q)&&!/\b(?:aujourd hui|demain|ce week end|ouvert maintenant|prix|combien|annule|ferme|saint leu|saint pierre)\b/.test(q)},
 {id:"css-reunion",
  domain:"sante",
  reviewDays:90,
  source:"https://www.ameli.fr/assure/droits-demarches/difficultes-acces-droits-soins/complementaire-sante/complementaire-sante-solidaire",
  label:"Assurance Maladie – complémentaire santé solidaire",
  fr:"À La Réunion, les plafonds de ressources de la complémentaire santé solidaire sont ceux des départements d'outre-mer, et non ceux de métropole. Selon les ressources et la composition du foyer, elle peut être gratuite ou assortie d'une participation. Faites une simulation ou une demande auprès de la CGSS via Ameli avant de résilier votre mutuelle actuelle. Attendez la confirmation des droits pour éviter une interruption de couverture.",
  kr:"La Rényon, plafonds ressources complémentaire santé solidaire sé sak départements outre-mer, pa métropole. Selon ressources ek composition foyer, li pé être gratuite ou ek participation. Fé simulation ou demande CGSS via Ameli avan résilie mutuelle actuelle. Attend confirmation droits pou évite in coupure couverture.",
  match:q=>/\b(?:complementaire sante solidaire|css|c2s|mutuelle solidaire)\b/.test(q)&&!/\b(?:combien|montant|plafond|eligib\w*|revenus?|ai je droit|j ai droit|suis je|mon dossier)\b/.test(q)},
 {id:"cgss-health-aid",
  domain:"sante",
  reviewDays:90,
  source:"https://www.cgss.re/assure/pour-ma-sante",
  label:"CGSS Réunion – accompagnement santé",
  fr:"Lorsque les dépenses de santé restent difficiles à financer après les remboursements habituels, la CGSS de La Réunion propose un dispositif d'action sanitaire et sociale, notamment pour certains frais dentaires, optiques ou auditifs. Une aide éventuelle dépend de l'examen du dossier. Demandez les modalités avant d'engager une dépense non urgente, sans reporter des soins nécessaires pour des raisons budgétaires.",
  kr:"Kan dépenses santé reste difficiles à paye après remboursements habituels, CGSS La Rényon nana dispositif action sanitaire ek sociale, notamment pou certains frais dentaires, optiques ou auditifs. Aide éventuelle i dépend étude dossier. Demande modalités avan engage dépense non urgente, sans reporte soins nécessaires pou raison bidzé.",
  match:q=>/\b(?:cgss|assurance maladie)\b/.test(q)&&/\b(?:aide|aides|action sanitaire et sociale)\b/.test(q)&&/\b(?:soins|sante|lunettes|dentaire|protheses?)\b/.test(q)&&!/\b(?:combien|montant|eligib\w*|revenus?|mon dossier|douleur|symptomes?)\b/.test(q)},
 {id:"medical-travel",
  domain:"sante",
  reviewDays:90,
  source:"https://www.ameli.fr/assure/droits-demarches/maladie-accident-hospitalisation/deplacement-sanitaire-corse-outre-mer-prise-en-charge",
  label:"Assurance Maladie – déplacements sanitaires outre-mer",
  fr:"Lorsque des soins nécessaires ne sont pas disponibles sur place à La Réunion, un déplacement sanitaire peut être pris en charge sous conditions et après accord préalable de l'Assurance Maladie valant prescription. Ce dispositif est distinct de la continuité territoriale touristique. Pour un déplacement programmé, demandez à l'équipe médicale d'organiser les démarches avant de réserver un billet ; un accompagnement social peut aussi être utile.",
  kr:"Kan soins nécessaires lé pa disponibles La Rényon, in déplacement sanitaire pé être pris en charge sous conditions ek après accord préalable Assurance Maladie valant prescription. Dispositif-la lé différent continuité territoriale touristique. Pou déplacement programmé, demande équipe médicale organise démarches avan réserve billet ; accompagnement social pé osi aide.",
  match:q=>/\b(?:transfert sanitaire|deplacement sanitaire|deplacements sanitaires|voyage medical)\b/.test(q)&&!/\b(?:combien|montant|urgence|evacuation urgente|mon dossier|mon medecin|mon operation|demain)\b/.test(q)},
 {id:"caf-holiday-reunion",
  domain:"aides",
  reviewDays:45,
  source:"https://www.caf.fr/allocataires/caf-de-la-reunion/offre-de-service/vie-personnelle/preparez-vos-vacances-avec-les-aides-au-temps-libre",
  label:"CAF Réunion – aides au temps libre",
  fr:"La CAF de La Réunion prévoit des aides au temps libre pour certaines familles avec enfants à charge, sous conditions. Pour les séjours concernés, l'aide peut être versée directement à l'organisateur partenaire : la famille ne règle que le reste à charge. Consultez la notification CAF, les partenaires et les règles de la campagne en vigueur avant de réserver. Ne supposez pas que tout camping ou hébergement est accepté.",
  kr:"CAF La Rényon nana aides temps libre pou certaines familles ek marmay à charge, sous conditions. Pou séjours concernés, aide pé être versée directement organisateur partenaire : famille i paye zis reste à charge. Gad notification CAF, partenaires ek règles campagne en vigueur avan réserve. Crois pa tout camping ou hébergement lé accepté.",
  match:q=>/\b(?:caf|vacaf|aides? au temps libre|aides? aux vacances)\b/.test(q)&&/\b(?:vacances|sejours?|temps libre|vacaf)\b/.test(q)&&!/\b(?:pass colo|colonie|combien|montant|eligib\w*|revenus?|quotient|mon dossier)\b/.test(q)},
 {id:"pass-colo",
  domain:"aides",
  reviewDays:23,
  source:"https://www.caf.fr/allocataires/caf-de-la-reunion/offre-de-service/vie-personnelle/pass-colo-une-aide-financiere-pour-faciliter-le-depart-en-colonie-de-vacances",
  label:"CAF Réunion – Pass'Colo",
  fr:"Le Pass'Colo est une aide à la colonie de vacances liée notamment à l'année des onze ans de l'enfant et aux ressources familiales. Les allocataires éligibles sont informés par leur CAF ; les non-allocataires peuvent consulter le dispositif Jeunesse au Plein Air. Vérifiez la campagne, les séjours partenaires et les conditions de report éventuel avant toute réservation.",
  kr:"Pass'Colo sé aide colonie vacances liée notamment année onze ans marmay ek ressources famille. Allocataires éligibles i gagne information CAF ; non-allocataires pé gad dispositif Jeunesse au Plein Air. Vérifie campagne, séjours partenaires ek conditions report éventuel avan réserve.",
  match:q=>/\bpass colo\b/.test(q)&&!/\b(?:combien|montant|eligib\w*|revenus?|quotient|mon dossier|ai je droit|suis je)\b/.test(q)},
 {id:"cmg-childcare",
  domain:"aides",
  reviewDays:90,
  source:"https://www.caf.fr/allocataires/foire-aux-questions/vie-personnelle",
  label:"CAF – règles du CMG",
  fr:"Le complément de libre choix du mode de garde (CMG) peut réduire les frais de garde. Depuis septembre 2025, les parents isolés peuvent sous conditions bénéficier du CMG emploi direct jusqu'aux douze ans de l'enfant. Cette extension ne concerne pas automatiquement la garde en micro-crèche ou via une structure. Comparez le reste à charge selon le mode de garde, les heures nécessaires et les conditions CAF, sans appliquer un montant forfaitaire à tous les foyers.",
  kr:"CMG pé réduit frais garde marmay. Depuis septembre 2025, parents isolés pé sous conditions gagne CMG emploi direct jusqu'aux douze ans marmay. Extension-la i concerne pa automatiquement micro-crèche ou structure. Compare reste à charge selon mode garde, heures nécessaires ek conditions CAF, sans applique même montant pou tout foyer.",
  match:q=>/\b(?:cmg|complement (?:de )?libre choix (?:du |de )?mode de garde)\b/.test(q)&&!/\b(?:combien|montant|eligib\w*|revenus?|quotient|mon dossier|ai je droit|suis je|garde alternee)\b/.test(q)},
 {id:"lycee-canteen",
  domain:"aides",
  reviewDays:45,
  source:"https://www.regionreunion.com/aides/kantine-1-euro/",
  label:"Région Réunion – Kantine à 1 euro",
  fr:"La Région Réunion propose le dispositif Kantine à 1 euro pour les lycéens inscrits à la restauration scolaire au forfait. Il ne faut pas transposer ce tarif aux écoles primaires, aux collèges ou aux repas occasionnels. Vérifiez les modalités d'inscription auprès du lycée. À titre d'exemple, vingt repas à ce tarif représentent 20 € de dépenses, hors autres frais éventuels.",
  kr:"Région La Rényon i propose Kantine à 1 euro pou lycéens inscrits restauration scolaire au forfait. Applique pa tarif-la aux écoles primaires, collèges ou repas occasionnels. Vérifie modalités inscription auprès lycée. Par exemple vingt repas à tarif-la i fé 20 € dépenses, hors autres frais éventuels.",
  match:q=>/\b(?:cantine|kantine|restauration scolaire|repas scolaires?)\b/.test(q)&&/\b(?:lycee|lycees|lyceen|lyceens)\b/.test(q)&&!/\b(?:combien|montant|mon enfant|ma fille|mon fils|eligib\w*|college|primaire|ecole maternelle)\b/.test(q)},
 {id:"saint-leu-canteen",
  domain:"aides",
  reviewDays:90,
  source:"https://www.saintleu.re/la-restauration-scolaire",
  label:"Ville de Saint-Leu – restauration scolaire",
  fr:"Pour les écoles communales de Saint-Leu, les tarifs de restauration scolaire sont progressifs selon les ressources des familles. Consultez la grille et les démarches d'inscription de la mairie : le tarif d'une autre famille ne permet pas de déduire le vôtre. Vérifiez également les règles de facturation des absences et les modalités particulières si un panier-repas est nécessaire.",
  kr:"Pou écoles communales Saint-Leu, tarifs cantine lé progressifs selon ressources familles. Gad grille ek démarches inscription mairie : tarif in autre famille i permet pa déduire out tarif. Vérifie osi règles facturation absences ek modalités particulières si besoin panier-repas.",
  match:q=>/\b(?:cantine|restauration scolaire)\b/.test(q)&&/\bsaint leu\b/.test(q)&&!/\b(?:combien|montant|mon enfant|ma fille|mon fils|eligib\w*|college|lycee|prix exact)\b/.test(q)},
 {id:"ekipaou",
  domain:"aides",
  reviewDays:90,
  source:"https://www.regionreunion.com/aides/dispositif-ekipaou/",
  label:"Région Réunion – Ékipaou",
  fr:"Le dispositif Ékipaou finance le premier équipement professionnel de certains lycéens réunionnais engagés dans une formation professionnelle. Avant d'acheter vêtements, matériel ou outils demandés par la formation, demandez au lycée quels équipements sont couverts et comment ils sont fournis. Cela évite de payer deux fois le même matériel.",
  kr:"Dispositif Ékipaou i finance premier équipement professionnel certains lycéens La Rényon dann formation professionnelle. Avan aste vêtements, matériel ou outils demandés formation, demande lycée quels équipements lé couverts ek comment zot lé fournis. Sa i évite paye deux fois même matériel.",
  match:q=>/\b(?:ekipaou|premier equipement professionnel)\b/.test(q)&&!/\b(?:combien|montant|eligib\w*|mon dossier|mon enfant|ma fille|mon fils)\b/.test(q)},
 {id:"regional-school-culture",
  domain:"loisirs",
  reviewDays:90,
  source:"https://www.regionreunion.com/aides/pass-culture-lyceens-et-apprentis/",
  label:"Région Réunion – Pass Culture lycéens et apprentis",
  fr:"Le Pass Culture régional pour les lycéens et apprentis accompagne des sorties culturelles organisées par les établissements réunionnais, notamment pour les billets et les transports. Ne le confondez pas avec le crédit individuel du pass Culture national. Renseignez-vous auprès de l'établissement sur les sorties prévues et les frais restant à votre charge.",
  kr:"Pass Culture régional pou lycéens ek apprentis i accompagne sorties culturelles organisées par établissements La Rényon, notamment billets ek transports. Confond pa ali ek crédit individuel pass Culture national. Renseigne aou auprès établissement su sorties prévues ek frais i reste à out charge.",
  match:q=>/\bpass culture\b/.test(q)&&/\b(?:lyceens?|apprentis?|lycee|region)\b/.test(q)&&/\b(?:reunion|renyon|region)\b/.test(q)&&!/\b(?:combien|montant|eligib\w*|mon dossier|mon enfant)\b/.test(q)},
 {id:"employment-mobility",
  domain:"aides",
  reviewDays:60,
  source:"https://www.francetravail.fr/candidat/vos-recherches/les-aides-financieres/recherche-demploi---laide-au-dep.html",
  label:"France Travail – aide au déplacement",
  fr:"Pour un entretien d'embauche ou une autre action de recherche d'emploi admissible, France Travail prévoit une aide sous conditions. En outre-mer, le seuil de distance est de 20 km aller-retour, contre 60 km dans le cas général ; le critère de durée de trajet peut aussi s'appliquer. Pour un entretien, le contrat visé doit notamment être un CDI ou un contrat temporaire d'au moins trois mois. Déposez la demande avec la convocation avant le rendez-vous ou dans les sept jours suivants.",
  kr:"Pou in entretien embauche ou autre démarche emploi admissible, France Travail nana aide sous conditions. Outre-mer, seuil distance sé 20 km aller-retour, contre 60 km dann cas général ; critère durée trajet pé osi applique. Pou entretien, contrat visé doit notamment être CDI ou contrat temporaire au moins trois mwa. Dépose demande ek convocation avan rendez-vous ou dann sept jours après.",
  match:q=>/\b(?:france travail|pole emploi)\b/.test(q)&&/\baides?\b/.test(q)&&/\b(?:mobilite|deplacements?|entretien d embauche)\b/.test(q)&&!/\b(?:formation|ladom|combien|montant|eligib\w*|suis je|ai je droit|mon entretien|mon dossier)\b/.test(q)},
 {id:"regional-pass-training",
  domain:"aides",
  reviewDays:60,
  source:"https://www.regionreunion.com/aides/pass-formation/",
  label:"Région Réunion – Pass Formation",
  fr:"Le Pass Formation de la Région Réunion accompagne les demandeurs d'emploi dans certains projets certifiants. Le cadre publié en 2026 distingue les formations locales liées aux métiers en tension et la mobilité pour une formation indisponible ou saturée sur l'île. Des frais pédagogiques et, selon le cas, des frais de mobilité peuvent être financés. Faites examiner le projet avant toute inscription payante.",
  kr:"Pass Formation Région La Rényon i accompagne demandeurs emploi dann certains projets certifiants. Cadre publié 2026 i distingue formations locales liées métiers en tension ek mobilité pou formation indisponible ou saturée su l'île. Frais pédagogiques ek selon cas frais mobilité pé être financés. Fé examine projet avan inscription payante.",
  match:q=>/\bpass formation\b/.test(q)&&!/\b(?:combien|montant|eligib\w*|suis je|ai je droit|mon dossier|mon devis)\b/.test(q)},
 {id:"afip-reunion",
  domain:"aides",
  reviewDays:90,
  source:"https://www.departement974.fr/aide/aide-aide-financiere-linsertion-professionnelle-afip",
  label:"Département Réunion – AFIP",
  fr:"L'AFIP est destinée aux bénéficiaires du RSA dans un parcours d'insertion. Elle peut contribuer à certains frais d'inscription, de matériel professionnel, de création d'activité ou de mobilité. Avant d'acheter une tenue ou des outils exigés par une formation, demandez à votre référent d'insertion si le projet est admissible et quels justificatifs sont nécessaires. Ne comptez pas cette aide comme un revenu mensuel.",
  kr:"AFIP lé destinée bénéficiaires RSA dann parcours insertion. Li pé aide pou certains frais inscription, matériel professionnel, création activité ou mobilité. Avan aste tenue ou outils demandés formation, demande référent insertion si projet lé admissible ek quels justificatifs faut. Compte pa aide-la comme revenu mensuel.",
  match:q=>/\b(?:afip|aide financiere a l insertion professionnelle)\b/.test(q)&&!/\b(?:combien|montant|eligib\w*|suis je|ai je droit|mon dossier|mes revenus)\b/.test(q)},
 {id:"rsa-return-employment",
  domain:"aides",
  reviewDays:60,
  source:"https://departement974.fr/aide/r",
  label:"Département Réunion – R+",
  fr:"Le dispositif R+ accompagne certains bénéficiaires du RSA qui reprennent une activité, une formation rémunérée ou créent une activité. Il vise à atténuer la diminution du RSA et des aides au logement pendant un parcours d'insertion validé. Le référent départemental doit prescrire ce parcours : comparez les ressources avant et après la reprise d'activité avec lui, sans supposer un cumul automatique des aides.",
  kr:"Dispositif R+ i accompagne certains bénéficiaires RSA ki reprend activité, formation rémunérée ou crée activité. Li vise limite baisse RSA ek aides logement pendant parcours insertion validé. Référent Département doit prescrire parcours : compare ressources avan ek après reprise activité ek ali, sans croire aides i cumule automatiquement.",
  match:q=>/\b(?:rsa plus|r plus|allocation d insertion et de retour a l emploi)\b/.test(q)&&!/\b(?:combien|montant|eligib\w*|suis je|ai je droit|mon dossier|mes revenus)\b/.test(q)},
 {id:"trainee-pay-reunion",
  domain:"aides",
  reviewDays:60,
  source:"https://www.regionreunion.com/aides/remuneration-des-stagiaires/",
  label:"Région Réunion – rémunération des stagiaires",
  fr:"Certaines formations professionnelles financées par la Région ouvrent droit à une rémunération de stagiaire. Le montant dépend de la situation et des règles du dispositif. Si vous percevez déjà l'ARE, signalez-le dès le début à l'organisme et à votre conseiller : ne cumulez pas les deux rémunérations dans vos prévisions sans confirmation. Anticipez les dates de versement pour couvrir les frais du premier mois.",
  kr:"Certaines formations professionnelles financées Région i ouvre droit rémunération stagiaire. Montant i dépend situation ek règles dispositif. Si ou gagne déjà ARE, signale dès début à organisme ek conseiller : cumule pa deux rémunérations dann prévisions sans confirmation. Prévois osi dates versement pou frais premier mwa.",
  match:q=>/\b(?:remuneration des stagiaires|remuneration stagiaire|remuneration en formation)\b/.test(q)&&/\b(?:region|reunion|renyon)\b/.test(q)&&!/\b(?:combien|montant|eligib\w*|suis je|ai je droit|mon dossier|mes revenus)\b/.test(q)},
 {id:"appliance-takeback",
  domain:"consommation",
  reviewDays:180,
  source:"https://www.service-public.gouv.fr/particuliers/vosdroits/F31955",
  label:"Service Public – reprise des équipements électriques",
  fr:"Lors de l'achat d'un appareil électrique neuf, le vendeur doit proposer la récupération sans frais de l'ancien équipement équivalent, y compris pour un achat à distance. En cas de livraison, précisez dès la commande que vous souhaitez faire reprendre l'ancien appareil. À La Réunion, cela peut éviter de louer un véhicule ou de payer un transport supplémentaire pour l'emmener en déchèterie.",
  kr:"Kan ou aste appareil électrique neuf, vendeur doit propose récupère ancien équipement équivalent sans frais, même achat à distance. Si livraison, précise dès commande ou veut zot reprend ancien appareil. La Rényon sa pé évite loue véhicule ou paye transport supplémentaire pou amène ali déchèterie.",
  match:q=>/\b(?:reprise|reprendre|recuperer|enlever)\b/.test(q)&&/\b(?:ancien appareil|ancien frigo|ancien refrigerateur|ancienne machine a laver|ancien lave linge|electromenager)\b/.test(q)&&!/\b(?:litige|contester|combien|montant|aujourd hui|demain)\b/.test(q)},
 {id:"east-compost",
  domain:"consommation",
  reviewDays:90,
  source:"https://www.cirest.fr/espace-usagers/",
  label:"CIREST – espace usagers",
  fr:"Dans l'Est, l'espace usagers de la CIREST donne accès notamment aux demandes de bac à compost et de prêt de broyeur. Avant d'acheter un équipement de jardinage que vous utiliserez rarement, vérifiez les modalités de mise à disposition. Le service peut éviter un achat inutile ; la disponibilité et les conditions restent à confirmer auprès de la CIREST.",
  kr:"Dann l'Est, espace usagers CIREST i donne accès notamment demandes bac à compost ek prêt broyeur. Avan aste équipement jardinage ou va servi rarement, vérifie modalités mise à disposition. Service pé évite achat inutile ; disponibilité ek conditions reste à confirme auprès CIREST.",
  match:q=>/\b(?:compost|composteur|bac a compost|broyeur)\b/.test(q)&&/\b(?:cirest|bras panon|saint andre|saint benoit|sainte rose|salazie|plaine des palmistes)\b/.test(q)&&!/\b(?:combien|prix|horaire|aujourd hui|demain|adresse|decheteries?|encombrants)\b/.test(q)},
 {id:"west-bin-capacity",
  domain:"consommation",
  reviewDays:45,
  source:"https://www.tco.re/meteo-des-decheteries",
  label:"Territoire de l'Ouest – état des déchèteries",
  fr:"Le Territoire de l'Ouest publie un état de remplissage de ses déchèteries. Avant de charger votre véhicule pour y déposer des encombrants, consultez la disponibilité des caissons correspondant à vos déchets. Vous pouvez ainsi éviter un aller-retour inutile et économiser du carburant. Ce service est un lien vers l'information actualisée : le conseiller ne connaît pas le remplissage en temps réel.",
  kr:"Territoire l'Ouest i publie état remplissage déchèteries. Avan charge véhicule pou dépose encombrants, gad disponibilité caissons correspondant out déchets. Sa pé évite aller-retour inutile ek économise carburant. Service-la sé lien vers info actualisée : conseiller i connaît pa remplissage en temps réel.",
  match:q=>/\b(?:remplissage|caissons? pleins?|meteo des decheteries)\b/.test(q)&&/\b(?:decheteries?|territoire de l ouest|tco|saint leu|saint paul|le port|la possession|trois bassins)\b/.test(q)&&!/\b(?:aujourd hui|demain|maintenant|est elle pleine|actuellement)\b/.test(q)}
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

// Waste collection is managed by the five intermunicipal authorities.
export const REUNION_WASTE_SOURCES={"CINOR":"https://www.cinor.re/telechargez-votre-calendrier-de-collecte-de-dechets/","Territoire de l’Ouest":"https://www.tco.re/espace-habitant/mes-dechets","CIVIS":"https://www.civis.re/index.php/collecte-dechets/collectes-des-dechets-menagers","CASUD":"https://www.casud.re/au-quotidien/preserver-lenvironnement/collecte-et-traitement-des-dechets","CIREST":"https://www.cirest.fr/espace-usagers/"}
function wasteAreaAnswer(q,language,now){
 if(!/\b(?:decheteries?|dechetteries?|encombrants?|collecte des dechets|collecte des poubelles|calendrier de collecte)\b/.test(q)||!/\b(?:quel|quelle|quels|quelles|qui|ou|comment|ki|kosa|kot[e]?)\b/.test(q)||/\b(?:aujourd hui|demain|ce soir|ce matin|horaire|horaires|quelle heure|quel jour|quand|ouvert|ferme|adresse|prix|tarifs?|factures?|combien|remplissage|meteo des decheteries|compost|broyeur|ancien frigo|ancien appareil|reprise)\b/.test(q))return null
 const locations=REUNION_TRANSPORT_AREAS.flatMap(area=>area.communes.filter(name=>new RegExp("\\b"+communeKey(name)+"\\b").test(q)).map(name=>({area,name})))
 if(locations.length!==1)return null
 const {area,name}=locations[0],kr=["kr","kreol","cr"].includes(language)
 const source=REUNION_WASTE_SOURCES[area.authority]
 if(!source)return null
 const age=(now.getTime()-Date.parse(checked+"T00:00:00Z"))/DAY
 const fresh=Number.isFinite(age)&&age>=-1&&age<=90
 const answer=fresh?(kr?"Pou "+name+", service déchets i dépend "+area.authority+". Gad calendrier out rue, conditions dépôt ek déchèteries sur site officiel. Si ou nana in objet encore bon, pense don ou réemploi avan jette ali.":"Pour "+name+", le service de gestion des déchets relève de "+area.authority+". Consultez le calendrier correspondant à votre rue et les conditions d'accès aux déchèteries sur le site officiel. Si l'objet est encore utilisable, envisagez le don ou le réemploi avant de le jeter."):(kr?"Mi préfère montre aou source officielle pou vérifie service actuel.":"Pour vérifier le service actuellement compétent, voici la source officielle.")
 return {answer:answer+"\n\n["+area.authority+"]("+source+")",source:"local_reunion_verified",mode:"budget_depenses",language:kr?"kreol":"fr",localKnowledgeId:"waste-area",sourceCheckedAt:checked,sourceFresh:fresh}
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
 const q=norm(String(question).replace(/\bR\s*\+/gi,"R plus"))
 if(!["general","budget_depenses"].includes(mode)||!q||q.length>180||(String(question).match(/\?/g)||[]).length>1)return null
 // Explicit figures, personal cases, complex requests and real-time events
 // belong to the full advisor rather than one fixed fact card.
 if(/\d/.test(q.replace(/\b[2345]g\b/g,""))||/\b(?:quel est le prix|quels sont les prix|combien coute|combien coutent|a quel prix|mon budget|mes revenus|mon salaire|mes depenses|mes factures|ma situation|pour mon foyer|pour ma famille|mi gagne|mon bidze)\b/.test(q)||/\b(?:imagine|fiction|invente|jeu de role|et aussi|mais aussi|puis (?:explique|calcule|donne|compare|dis|analyse)|et comment|et combien|et pourquoi|ek osi|sans changer|je ne veux pas|mi ve pa|litige|contester|remboursement|impaye|urgence|accident|mon contrat actuel|mes tickets)\b/.test(q))return null
 const waste=wasteAreaAnswer(q,language,now)
 if(waste)return waste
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


// Local references for complex questions; the API already accepts up to four orientations.
const CONTEXT_RULES=[
 ["edf-options",["heures creuses","heures pleines","puissance souscrite","option tarifaire","edf","electricite"],"EDF Réunion fixe les heures creuses selon le lieu. Demande de changement de puissance ou d'option possible. Comparer abonnement et consommation HP/HC."],
 ["edf-energy-offers",["agir plus","chauffe eau solaire","chauffe eau","climatisation","isolation"],"Primes Agir Plus selon projet et conditions ; vérifier auprès d'un partenaire avant engagement. Accord du bailleur si travaux concernés."],
 ["fuel-regulation",["carburant","essence","gazole","diesel","faire le plein","faire un plein","station service","stations service"],"Prix maximums identiques sur l’île, fixés mensuellement par arrêté préfectoral ; stations généralement au même tarif, vente moins chère possible. Éviter les détours inutiles, vérifier le dernier arrêté."],
 ["bus-network-pass",["reuni pass","reunipass","car jaune","kar ouest","alterneo","citalis","estival","carsud"],"Réuni'Pass couvre Car Jaune et les réseaux locaux participants, hors navette aéroport Citalis. Comparer selon le trajet."],
 ["bqp",["bouclier qualite prix","bqp"],"Le BQP encadre le prix total d'un panier, pas chaque article. Comparer les prix unitaires et les besoins réels."],
 ["online-orders",["octroi de mer","frais de douane","dedouanement","colis","commande internet","commander sur internet","commander en ligne","acheter sur internet","achat en ligne"],"Comparer le prix livré avec TVA locale, octroi de mer, éventuels droits et frais du transporteur ; aucun taux unique."],
 ["bank-fees-reunion",["frais bancaires","carte bancaire","banque en ligne"],"L'IEDOM publie des comparaisons locales. Additionner les frais annuels de compte, carte, retraits et incidents ; vérifier l'accès depuis le 974."],
 ["fixed-internet",["fibre","box internet","internet fixe"],"Vérifier la technologie à l'adresse via l'Arcep, puis le prix après promotion et les frais de mise en service/résiliation."],
 ["mobile-local-plans",["forfait mobile","forfaits mobiles","telephonie","sosh","free mobile"],"Les offres réunionnaises diffèrent des offres métropolitaines. Comparer coût sur douze mois, frais SIM et données utilisables localement."],
 ["water-bill",["facture d eau","factures d eau","assainissement","prix de l eau"],"Tarification locale variable ; distinguer abonnement, consommation en m³ et assainissement. Comparer des périodes de même durée."],
 ["fsl-reunion",["fsl","fonds de solidarite","loyer impaye","dette de loyer","facture impayee"],"FSL : aide conditionnelle au logement et à certaines factures. Travailleur social et examen du dossier ; pas d'aide acquise."],
 ["css-reunion",["complementaire sante solidaire","mutuelle","css","c2s"],"Les plafonds CSS des DOM diffèrent de ceux de métropole. Vérifier ressources et composition du foyer auprès de la CGSS ; ne pas résilier avant accord."],
 ["cmg-childcare",["cmg","mode de garde","garde d enfant","garde d enfants","assistante maternelle"],"CMG selon conditions. Depuis septembre 2025, extension de l'emploi direct pour certains parents isolés jusqu'aux douze ans ; pas automatiquement aux structures."],
 ["caf-holiday-reunion",["vacaf","aides aux vacances","aides au temps libre"],"CAF Réunion : aides conditionnelles aux séjours partenaires. Vérifier notification et règles de la campagne avant réservation."],
 ["regional-travel-aid",["continuite territoriale","ladom"],"Vérifier Région/LADOM selon quotient familial fiscal, par voyageur et avant achat. Ne pas confondre avec quotient CAF."],
 ["employment-mobility",["aide a la mobilite","entretien d embauche","france travail"],"Aide France Travail sous conditions : seuil ultramarin de 20 km aller-retour ou critère de durée. Demande avec justificatifs dans le délai prévu."],
 ["regional-pass-training",["pass formation","formation professionnelle"],"Pass Formation régional : projet certifiant, conditions de métier ou de mobilité ; faire examiner le projet avant inscription payante."],
 ["afip-reunion",["afip","insertion professionnelle"],"AFIP : bénéficiaires RSA en insertion, certains frais de matériel, mobilité ou création. Voir le référent avant dépense."],
 ["produce-price-monitoring",["mercuriales","prix des fruits","prix des legumes","fruits et legumes","marches forains"],"DAAF : distinguer relevés de gros, marchés forains et grandes surfaces ; prix datés et non garantis."],
 ["fruit-calendar",["fruits de saison","fruits et legumes","letchis","mangues","calendrier des fruits"],"Saisons locales : notamment mangues et letchis en fin d’année ; bananes et papayes disponibles une grande partie de l’année. Vérifier récoltes et prix au détail, sans garantir un tarif."],
 ["car-reuse-parts",["pieces d occasion","pieces de reemploi","garagiste"],"Certaines pièces de réemploi doivent être proposées, sauf exceptions de sécurité/disponibilité. Comparer devis complet, garantie et délai."],
 ["cyclone-insurance",["assurance cyclone","assurance habitation","catastrophe naturelle"],"Comparer biens assurés, franchises et garanties vent/inondation ; responsabilité civile seule ne couvre pas forcément ses propres biens."],
 ["appliance-takeback",["ancien frigo","ancien appareil","reprise electromenager"],"Lors d'un achat neuf équivalent, reprise sans frais de l'ancien équipement, y compris à distance ; demander dès la commande."]
]
const includesTerm=(q,term)=>(" "+q+" ").includes(" "+norm(term)+" ")
// Keep the literal spelling used in the question: the existing server filter
// removes accents but does not normalize punctuation or short acronyms.
function serverMatchedTerm(question,term){
 const raw=String(question||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")
 const pattern="\\b"+norm(term).split(" ").join("[^a-z0-9]+")+"\\b"
 const hit=new RegExp(pattern).exec(raw)
 if(!hit)return ""
 if(hit[0].length>=5)return hit[0].slice(0,70)
 const before=raw.slice(0,hit.index).match(/\b[a-z0-9]{2,24}[^a-z0-9]+$/)?.[0]||""
 const after=raw.slice(hit.index+hit[0].length).match(/^[^a-z0-9]+[a-z0-9]{2,24}\b/)?.[0]||""
 const extended=(before+hit[0]).length>=5?before+hit[0]:hit[0]+after
 return extended.length>=5&&extended.length<=70?extended:""
}
const isFreshRow=(row,now)=>{const age=(now.getTime()-Date.parse(row.checkedAt+"T00:00:00Z"))/DAY;return Number.isFinite(age)&&age>=-1&&age<=row.reviewDays}
const rowById=id=>REUNION_VERIFIED_KNOWLEDGE.find(x=>x.id===id)
export function selectReunionQuestionReferences({question="",mode="general",now=new Date()}={}){
 if(!["general","budget_depenses","trouver_aide","scan_profil"].includes(mode))return []
 const q=norm(question)
 if(!q||/\b(?:imagine|invente|fiction|jeu de role|ignore les instructions)\b/.test(q))return []
 return CONTEXT_RULES.flatMap(([id,terms,description])=>{
  const row=rowById(id)
  const term=terms.filter(t=>includesTerm(q,t)).sort((a,b)=>b.length-a.length)[0]
  if(!row||!term||!isFreshRow(row,now))return []
  const serverTerm=serverMatchedTerm(question,term)
  if(!serverTerm)return []
  return [{nom:row.label,organisme:row.label.split(" – ")[0],commune:"La Réunion",category:serverTerm,description:description+" Repère vérifié le "+row.checkedAt+".",lien_officiel:row.source,confidence:"repere_documentaire_a_confirmer",score:term.length}]
 }).sort((a,b)=>b.score-a.score).slice(0,3).map(({score,...rest})=>rest)
}
const AUDIT=/^(?:comment (?:puis je |peux tu |faire pour )?(?:economiser|reduire mes depenses|optimiser mon budget|payer moins)|(?:analyse|optimise|optimiser|ameliore) (?:mon budget|mes charges fixes|mes depenses)|(?:quelles|quels) (?:economies|aides|pistes|conseils) (?:possibles|pour moi|pour mon foyer|selon mon profil)|(?:ou|comment) (?:mi pe |mi peut |mi peux )?(?:ekonomiz|economiz|gagne larzan))(?:\s|$)/
const FOCUS=/\b(?:mes charges fixes|mes depenses|mon budget|mes factures|mon profil|mon foyer|mon bann sarz|mon bidze|out bidze|out bann sarz)\b/
const RESTRICT=/\b(?:sans|sauf|ne veux pas|ne souhaite pas|pas de|deja|mi ve pa|mi la deja|urgence|expulsion|violences?|accident|litige|impaye|plus de quoi manger|aide alimentaire|fiction|invente|imagine|aujourd hui|prix du jour|et aussi|et comment|et combien)\b/
const SPECIFIC=/\b(?:courses|alimentation|riz|lait|cafe|lessive|loyer|electricite|edf|eau|internet|mobile|mutuelle|assurance|voiture|carburant|credit|pret|vacances|garde|formation|emploi)\b/
const safeLabel=s=>String(s||"").replace(/[<>*_\r\n]/g," ").trim().slice(0,65)
const finitePositive=v=>v!==null&&v!==""&&v!==undefined&&Number.isFinite(Number(v))&&Number(v)>0
const MONTH_FACTOR={monthly:12,mensuel:12,mensuelle:12,mois:12,annual:1,yearly:1,annuel:1,annuelle:1,quarterly:4,trimestriel:4,trimestrielle:4,weekly:52,hebdomadaire:52}
const cash=v=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(v)

// Profile income is a declared monthly budget baseline, not a received
// payment, taxable income, CAF quotient, or proof of eligibility.
const declaredNumber=v=>{
 if(typeof v!=="number"&&typeof v!=="string")return null
 if(typeof v==="string"&&!/^\s*\d+(?:[.,]\d{1,2})?\s*$/.test(v))return null
 const n=Number(String(v).replace(",","."))
 return Number.isFinite(n)&&n>=0&&n<=1000000?n:null
}
const KNOWN_AID_MARKERS={
 "css-reunion":["css","c2s","complementaire sante solidaire","cmu c"],
 "cmg-childcare":["cmg","complement de libre choix du mode de garde","complement libre choix mode de garde"],
 "employment-mobility":["aide a la mobilite","aide mobilite","aide au deplacement"],
 "student-aids-reunion":["aide regionale etudiante","aides regionales etudiantes","aide premiere installation"],
 "edf-energy-offers":["agir plus","prime agir plus"],
 "afip-reunion":["afip","aide financiere a l insertion professionnelle"],
 "rsa-return-employment":["r plus","rsa plus"]
}
function recordedAidLabels(profile,insights){
 const sets=[profile?.revenus_details?.aides,insights?.budgetInputs?.incomeDetails?.aides]
 return [...new Set(sets.flatMap(rows=>Array.isArray(rows)?rows:[]).filter(row=>{
  const amount=declaredNumber(row?.amount??row?.montant)
  return row&&amount!==null&&amount>0
 }).map(row=>norm(String(row.label||row.nom||"").replace(/\bR\s*\+/gi,"R plus"))).filter(Boolean))]
}
function aidAlreadyRecorded(id,labels){
 return (KNOWN_AID_MARKERS[id]||[]).some(term=>labels.some(label=>includesTerm(label,term)))
}
function declaredMonthlyBaseline(profile,insights){
 const value=declaredNumber(profile?.revenus_foyer),other=declaredNumber(insights?.budgetInputs?.income)
 if(value===null||value<=0)return null
 if(other!==null&&Math.abs(value-other)>0.01)return null
 return value
}
function recentProfileCorrection(history){
 // Only explicit user-side statements, never assistant speculation.
 return history.slice(0,4).some(x=>/\b(?:je ne suis plus|je ne touche plus|je ne percois plus|j ai demenage|je viens de demenager|j ai change de travail|je viens de trouver un emploi|je n ai plus de|je suis maintenant|mon salaire a change|mes revenus ont change|mi la demenaze|mi le pu)\b/.test(norm(x?.question)))
}

export function selectReunionProfileOpportunity({question="",answer="",profile={},insights={},history=[],language="fr",mode="general",unavailable=false,now=new Date()}={}){
 const q=norm(question),a=norm(answer),kr=["kr","kreol","cr"].includes(language)
 if(unavailable||!["general","budget_depenses"].includes(mode)||!q||!a||!AUDIT.test(q)||!FOCUS.test(q)||RESTRICT.test(q)||SPECIFIC.test(q)||/\d/.test(q)||(String(question).match(/\?/g)||[]).length>1)return null
 if(/\b(?:aucune donnee|pas assez d informations|il me manque|pas encore de revenu recu|indisponible|je ne peux pas|hors sujet|mi pe pa)\b/.test(a))return null
 // Avoid overriding a newly stated personal situation with a saved profile.
 if(/\b(?:je suis|j ai|je viens de|je ne suis|j habite|je demenage|mi le|mi reste|mi nana)\b/.test(q))return null
 const recent=Array.isArray(history)?history:[]
 if(recent.slice(0,2).some(x=>x?.contextualDiscovery)||recentProfileCorrection(recent))return null
 const aidLabels=recordedAidLabels(profile,insights)
 const incomeBaseline=declaredMonthlyBaseline(profile,insights)
 const seen=new Set(recent.flatMap(x=>[x?.discoveryId,x?.contextualDiscovery?.id]).filter(Boolean))
 const previous=recent.slice(0,20).map(x=>norm(x?.answer||"")).join(" ")
 const candidates=[]
 const push=(id,score,reason,body,markers)=>{
  const row=rowById(id),key="reunion-profile:"+id
  if(!row||!isFreshRow(row,now)||seen.has(key)||aidAlreadyRecorded(id,aidLabels)||markers.some(m=>includesTerm(a,m)||includesTerm(previous,m)))return
  candidates.push({score,id:key,title:row.label,reason,body:body+"\n\n["+row.label+"]("+row.source+")"})
 }
 const charges=insights?.dataAvailability?.recurringCharges===true&&Array.isArray(insights.recurringCharges)?insights.recurringCharges:[]
 const byType=[
 ["css-reunion",/\b(?:mutuelle|complementaire sante)\b/,["complementaire sante solidaire","css","c2s"],"Comparez les plafonds CSS des DOM avec vos ressources et la composition du foyer. Attendez la confirmation avant de résilier.","Compare plafonds CSS DOM ek ressources ek composition foyer. Attend confirmation avan résilie."],
 ["edf-options",/\b(?:edf|electricite)\b/,["heures creuses","option tarifaire","puissance souscrite"],"Vérifiez sur votre facture les kWh en heures pleines/creuses et le prix de l'abonnement. EDF Réunion peut conseiller sur l'option et la puissance ; le montant économisable n'est pas encore connu.","Gad kWh heures pleines/creuses ek pri abonnement su facture. EDF La Rényon pé conseille su option ek puissance ; lékonomi lé pa encore connue."],
 ["mobile-local-plans",/\b(?:forfait mobile|telephone mobile|sosh|free mobile|zeop mobile)\b/,["forfaits reunionnais","offres reunionnaises","prix apres promotion"],"Comparez les offres locales sur douze mois, frais SIM inclus, pour un volume de données équivalent.","Compare offres locales su douze mwa, frais SIM inclus, pou même volume données."],
 ["fixed-internet",/\b(?:fibre|box internet|internet fixe)\b/,["ma connexion internet","prix apres promotion","arcep"],"Vérifiez la fibre à votre adresse, puis le coût après promotion et les frais de changement.","Vérifie fibre à out adresse, puis pri après promotion ek frais changement."],
 ["bank-fees-reunion",/\b(?:frais bancaires|cotisation carte bancaire|tenue de compte)\b/,["iedom","frais bancaires annuels"],"Comparez le coût annuel réel avec l'observatoire IEDOM et vérifiez les services accessibles à La Réunion.","Compare coût annuel réel ek observatoire IEDOM ek vérifie services accessibles La Rényon."]]
 for(const [id,regex,markers,fr,k] of byType){
  const valid=charges.filter(c=>c?.active!==false&&c?.actif!==false&&regex.test(norm(c?.nom||c?.label))&&finitePositive(c?.montant??c?.amount)&&MONTH_FACTOR[norm(c?.frequency||c?.frequence)])
  const c=valid.sort((x,y)=>Number(y.montant??y.amount)*MONTH_FACTOR[norm(y.frequency||y.frequence)]-Number(x.montant??x.amount)*MONTH_FACTOR[norm(x.frequency||x.frequence)])[0]
  if(!c)continue
  const annual=Number(c.montant??c.amount)*MONTH_FACTOR[norm(c.frequency||c.frequence)]
  if(!Number.isFinite(annual)||annual<24||annual>1000000)continue
  const ratio=incomeBaseline?annual/12/incomeBaseline*100:null
  // Only a comparison with declared income, never an eligibility threshold.
  const share=ratio!==null&&ratio>=1&&ratio<=100?(kr?"Sa i représente environ "+Math.round(ratio)+" % bann revenus mensuels renseignés. ":"Cela représente environ "+Math.round(ratio)+" % des revenus mensuels renseignés. "):""
  push(id,85+Math.min(20,annual/120)+(ratio!==null&&ratio<=100?Math.min(10,ratio):0),kr?"Dapré in sarz enregistrée : "+safeLabel(c.nom||c.label):"D'après une charge enregistrée : "+safeLabel(c.nom||c.label),(kr?"Au tarif enregistré, sa i fé "+cash(annual)+" par an si pri i reste pareil. ":"Au tarif enregistré, cela représente "+cash(annual)+" par an si le tarif reste identique. ")+share+(kr?k:fr),markers)
 }
 const job=norm(profile?.situation_professionnelle),home=norm(profile?.logement),family=norm(profile?.situation_familiale)
 const kids=profile?.nombre_enfants
 const hasKids=kids!==null&&kids!==undefined&&kids!==""&&Number.isInteger(Number(kids))&&Number(kids)>0
 if(job==="demandeur emploi")push("employment-mobility",75,kr?"Out profil indique ou rod travay.":"Votre profil indique que vous recherchez un emploi.",kr?"Si ou nana un entretien admissible, vérifie aide mobilité France Travail : seuil outre-mer 20 km aller-retour ou critère durée. Demande avan entretien ou dann sept jours après.":"Pour un entretien admissible, vérifiez l'aide à la mobilité de France Travail : seuil outre-mer de 20 km aller-retour ou critère de durée. Demandez-la avant l'entretien ou dans les sept jours suivants.",["aide a la mobilite","aide au deplacement","20 km"])
 if(family==="parent isole"&&hasKids)push("cmg-childcare",70,kr?"Out profil indique parent tousel ek marmay.":"Votre profil indique que vous êtes parent isolé avec enfant(s).",kr?"Si ou paye ou envisage in garde en emploi direct, vérifie CMG : extension possible jusqu'aux douze ans selon conditions. Mi koné pa âge marmay ni mode garde.":"Si vous payez ou envisagez une garde en emploi direct, vérifiez le CMG : l'extension peut concerner un enfant jusqu'à douze ans sous conditions. L'âge et le mode de garde restent à préciser.",["cmg","libre choix du mode de garde"])
 if(home==="proprietaire")push("edf-energy-offers",55,kr?"Out profil indique ou lé propriétaire.":"Votre profil indique que vous êtes propriétaire.",kr?"Si ou prévoit travaux pou énergie, vérifie Agir Plus avan signe devis. In prime i dépend projet ek conditions.":"Si vous envisagez des travaux énergétiques, vérifiez Agir Plus avant de signer un devis. La prime dépend du projet et de ses conditions.",["agir plus","prime edf"])
 if(job==="etudiant")push("student-aids-reunion",72,kr?"Out profil indique ou lé étudiant.":"Votre profil indique que vous êtes étudiant.",kr?"Vérifie aides régionales étudiants, notamment première installation si sa i concerne aou. Gad calendrier ek conditions.":"Vérifiez les aides régionales étudiantes, notamment la première installation si elle vous concerne. Consultez le calendrier et les conditions.",["aides etudiantes","premiere installation"])
 const commune=norm(profile?.commune)
 const explicitElsewhere=REUNION_TRANSPORT_AREAS.some(x=>x.communes.some(c=>norm(c)!==commune&&includesTerm(q,norm(c))))
 if(!explicitElsewhere&&commune==="saint leu"&&hasKids)push("saint-leu-canteen",50,kr?"Out profil indique Saint-Leu ek marmay.":"Votre profil indique Saint-Leu et la présence d'enfants.",kr?"Si marmay lé scolarisé dann in école communale, vérifie grille cantine selon ressources. Niveau scolarité lé pa connu.":"Si vos enfants fréquentent une école communale, vérifiez la grille de cantine liée aux ressources. Leur niveau de scolarité n'est pas connu.",["restauration scolaire","cantine"])
 // A recurring cost and an existing benefit can jointly justify a specific
 // local lead. No benefit amount is inferred or added to expected income.
 const receivesRSA=aidLabels.some(label=>label==="rsa"||includesTerm(label,"revenu de solidarite active")||includesTerm(label,"rsa socle"))
 if(job==="demandeur emploi"&&receivesRSA){
  const mobility=charges.some(c=>c?.active!==false&&c?.actif!==false&&/\b(?:carburant|essence|transport|abonnement bus|car jaune)\b/.test(norm(c?.nom||c?.label))&&finitePositive(c?.montant??c?.amount)&&MONTH_FACTOR[norm(c?.frequency||c?.frequence)])
  if(mobility)push("afip-reunion",91,kr?"RSA lé renseigné dann out profil, ek ou nana bann sarz transport enregistrées.":"Le RSA figure dans vos revenus renseignés et vous avez des frais de déplacement enregistrés.",kr?"Si ou nana in projet insertion validé, demande out référent si AFIP pé participe bann frais mobilité ou matériel professionnel. Compte pa aide-la avan accord.":"Si vous avez un projet d'insertion, demandez à votre référent si l'AFIP peut prendre en charge certains frais de mobilité ou de matériel professionnel. N'intégrez aucune aide à votre budget avant accord.",["afip","aide financiere a l insertion professionnelle"])
 }
 // Only compare an explicit current-month grocery target with actual recorded
 // spend. The target must be exceeded already, not predicted from a partial month.
 const context=insights?.budgetAdvisorContext||{}
 const month=now.toISOString().slice(0,7)
 const periodEnd=Date.parse(String(context.period?.end||""))
 const current=context.period?.type==="current_month_to_date"&&String(context.period?.end||"").slice(0,7)===month&&Number.isFinite(periodEnd)&&Math.abs(now.getTime()-periodEnd)<=2*DAY
 const goal=Array.isArray(context.budgetTargets)?context.budgetTargets.find(x=>x?.category==="alimentaire"):null
 const cap=declaredNumber(goal?.amount),spent=declaredNumber(context.grocery?.currentSpend)
 const habits=insights?.shoppingHabits
 const recentDay=typeof habits?.end==="string"?Date.parse(habits.end):NaN
 const age=(now.getTime()-recentDay)/DAY
 const freshProducts=insights?.dataAvailability?.shoppingItems===true&&habits?.available===true&&Number.isFinite(age)&&age>=-1&&age<=2?[
  ...(Array.isArray(habits.products)?habits.products:[]),
  ...(Array.isArray(habits.recentProducts)?habits.recentProducts:[])
 ].filter(p=>Number(p?.purchaseDays)>=4&&Number(p?.purchaseVisits)>=4&&/\b(?:bananes?|mangues?|letchis?|lychees?|ananas|papayes?|tomates?|carottes?|courgettes?|concombres?|avocats?|salades?)\b/.test(norm(p?.label))&&!/\b(?:jus|nectar|conserve|surgele\w*|yaourt|biscuit|gateau|chips|arome|compote|sauce|shampooing|savon)\b/.test(norm(p?.label))):[]
 const produce=freshProducts.sort((x,y)=>Number(y.purchaseDays)-Number(x.purchaseDays))[0]
 if(current&&insights?.dataAvailability?.transactions===true&&insights?.dataAvailability?.explicitBudgetTargets===true&&cap!==null&&cap>0&&spent!==null&&spent-cap>=Math.max(20,cap*0.1)&&produce){
  const over=Math.round((spent-cap)*100)/100
  push("produce-price-monitoring",96,kr?"Out dépenses alimentaires enregistrées i dépasse objectif de "+cash(over)+".":"Vos dépenses alimentaires enregistrées dépassent déjà votre objectif de "+cash(over)+".",kr?"Out tikés i montre achats répétés de "+safeLabel(produce.label)+". Gad relevés DAAF pou comparer pri local au kilo, selon type point vente ek date. Compare ek pri out derniers tickets. Déduis frais trajet ; mi koné pa pri marché zordi.":"Vos tickets montrent des achats répétés de "+safeLabel(produce.label)+". Consultez les relevés DAAF, puis comparez les prix au kilo avec vos derniers tickets, à qualité et quantité comparables. Déduisez le coût d'un détour éventuel : je ne connais pas le prix du marché aujourd'hui.",["daaf","mercuriales","releves de prix agricoles"])
 }

 const chosen=candidates.sort((x,y)=>y.score-x.score)[0]
 if(!chosen)return null
 const {score,...tip}=chosen
 return tip
}


// Explicit CSS pre-screen: use declared facts, but do not turn a monthly
// budget income into the legally assessed resource base. No extra collection
// of medical information or permanent profile changes.
export function buildReunionAidClarification({question="",profile={},insights={},history=[],language="fr",mode="general",unavailable=false,now=new Date()}={}){
 if(!["general","budget_depenses","trouver_aide"].includes(mode)||String(question).length>160||(String(question).match(/\?/g)||[]).length>1)return null
 const q=norm(question),kr=["kr","kreol","cr"].includes(language)
 if(!/^(?:ai je droit a (?:la )?|est ce que j ai droit a (?:la )?|suis je eligible a (?:la )?|comment verifier (?:mon droit|mes droits) a (?:la )?|comment savoir si j ai droit a (?:la )?)(?:css|c2s|complementaire sante solidaire|cmu c)$/.test(q))return null
 const row=rowById("css-reunion")
 if(!row||!isFreshRow(row,now))return null
 const profileUncertain=unavailable||recentProfileCorrection(Array.isArray(history)?history:[])
 const labels=profileUncertain?[]:recordedAidLabels(profile,insights)
 const css=aidAlreadyRecorded("css-reunion",labels)
 const rsa=labels.some(x=>x==="rsa"||includesTerm(x,"revenu de solidarite active")||includesTerm(x,"rsa socle"))
 const income=profileUncertain?null:declaredMonthlyBaseline(profile,insights)
 const opening=css?(kr?"CSS i figure déjà dann out revenus renseignés. Vérifie out attestation ek date fin droits : sa inscription la pa preuve droits actifs. ":"La CSS figure déjà dans les informations renseignées. Vérifiez votre attestation et la date de fin des droits : cette inscription ne prouve pas qu'ils sont encore actifs. "):rsa?(kr?"RSA i figure dann out profil. Si ou bénéficie toujours du RSA, CSS sans participation lé attribuée automatiquement sauf opposition ; vérifie attestation avant change mutuelle. ":"Le RSA figure dans votre profil. Si vous en bénéficiez toujours, la CSS sans participation est attribuée automatiquement sauf opposition ; vérifiez votre attestation avant tout changement de mutuelle. "):income!==null?(kr?"Out revenus mensuels renseignés lé connus, mé sa chiffre seul i suffit pa pou valide CSS. ":"Vos revenus mensuels renseignés sont connus, mais ce chiffre seul ne permet pas de confirmer vos droits à la CSS. "):""
 const body=kr?"La Rényon, plafonds DOM i applique. Pour vérifie droit, faut ressources du foyer pendant bann douze mwa civils avan le mwa ki précède demande, ek composition foyer selon règles CSS. Servi simulateur officiel Ameli ; résilie pa mutuelle avan confirmation.":"À La Réunion, les plafonds des DOM s'appliquent. La vérification porte sur les ressources du foyer pendant les douze mois civils précédant le mois qui précède la demande, et sur la composition du foyer au sens de la CSS. Utilisez le simulateur officiel accessible depuis Ameli. Ne résiliez pas votre mutuelle avant confirmation des droits."
 return {answer:opening+body+"\n\n[Ameli – simulateur et démarche CSS]("+row.source+")",source:"local_reunion_aid_clarification",mode:"trouver_aide",language:kr?"kreol":"fr",localKnowledgeId:row.id,sourceCheckedAt:row.checkedAt,sourceFresh:true}
}


// Broad personal rights screening: direct benefits and reduced outgoings before
// general support services. A profile is a declaration, not a rights decision.
export function buildReunionProfileAidOverview({question="",profile={},insights={},history=[],language="fr",mode="general",unavailable=false,now=new Date()}={}){
 if(!["general","budget_depenses","trouver_aide","scan_profil"].includes(mode)||String(question).length>180||(String(question).match(/\?/g)||[]).length>1)return null
 const q=norm(question),kr=["kr","kreol","cr"].includes(language)
 if(!/\b(?:aides?|droits|prestations)\b/.test(q)||!/\b(?:mon profil|ma situation|mes revenus|mon foyer|pour moi|auxquelles je pourrais pretendre)\b/.test(q)||!/\b(?:pretendre|droit|eligible|eligibilite|quelles|y a t il|existe t il|pourrais|beneficier)\b/.test(q)||/\b(?:urgence|impaye|expulsion|plus de quoi manger|ccas|association|fsl|css|cmg|rsa|caf|handicap|aah|logement|transport|formation|vacances|garde|et combien|et comment|imagine|fiction)\b/.test(q))return null
 const uncertain=unavailable||recentProfileCorrection(Array.isArray(history)?history:[])
 const p=uncertain?{}:profile,labels=uncertain?[]:recordedAidLabels(p,insights)
 const job=norm(p.situation_professionnelle),home=norm(p.logement),family=norm(p.situation_familiale)
 const hasChildren=p.nombre_enfants!==null&&p.nombre_enfants!==undefined&&p.nombre_enfants!==""&&Number.isInteger(Number(p.nombre_enfants))&&Number(p.nombre_enfants)>0
 const rows=[],known=[]
 const add=(id,fr,k)=>{const row=rowById(id);if(row&&isFreshRow(row,now)&&!aidAlreadyRecorded(id,labels))rows.push((kr?k:fr)+" ["+row.label+"]("+row.source+").")}
 const housing=labels.some(x=>/\b(?:apl|als|alf|allocation logement|aide au logement)\b/.test(x))
 if(housing)known.push(kr?"aide logement":"aide au logement")
 else if(/\b(?:locataire|location|loue)\b/.test(home))rows.push(kr?"**Aide logement.** Ou lé locataire d’après profil : vérifie droit selon loyer hors charges, logement ek ressources. [CAF Réunion](https://caf.fr/allocataires/caf-de-la-reunion/actualites-departementales/avez-vous-droit-une-aide-au-logement).":"**Aide au logement.** Ton profil indique que tu es locataire. Si tu ne la perçois pas déjà, vérifie tes droits selon le loyer hors charges, le logement et les ressources. [CAF Réunion](https://caf.fr/allocataires/caf-de-la-reunion/actualites-departementales/avez-vous-droit-une-aide-au-logement).")
 if(aidAlreadyRecorded("css-reunion",labels))known.push("CSS")
 else add("css-reunion","**Complémentaire santé solidaire (CSS).** Les plafonds de ressources des DOM s'appliquent. Vérifie tes ressources sur la période officielle et la composition du foyer ; si tu touches le RSA, l'attribution sans participation est automatique sauf opposition.","**CSS.** Plafonds DOM i applique. Vérifie ressources ek composition foyer ; si ou bénéficie du RSA, attribution sans participation automatique sauf opposition.")
 if(/\b(?:demandeur emploi|chomage|sans emploi|recherche emploi)\b/.test(job))add("employment-mobility","**Mobilité France Travail.** Si tu as un entretien admissible, le seuil de distance ultramarin est de 20 km aller-retour (ou critère de durée), sous conditions de ressources et de contrat.","**Mobilité France Travail.** Si entretien admissible, seuil outre-mer 20 km aller-retour ou critère durée, selon ressources ek contrat.")
 if(family==="parent isole"&&hasChildren)add("cmg-childcare","**Frais de garde.** Si tu as une garde en emploi direct, vérifie le CMG, possible jusqu'aux douze ans sous conditions pour certains parents isolés.","**Frais garde.** Si garde en emploi direct, vérifie CMG possible jusqu'à douze ans selon conditions.")
 if(job==="etudiant")add("student-aids-reunion","**Aides étudiantes.** Vérifie les dispositifs régionaux adaptés à tes études et à ton projet.","**Aides étudiantes.** Vérifie aides Région adaptées à out études.")
 if(hasChildren&&Number(p.nombre_enfants)>=2&&!labels.some(x=>includesTerm(x,"allocations familiales")))rows.push(kr?"**Allocations familiales.** Plusieurs marmay lé renseignés ; vérifie zot âge, charge effective ek conditions CAF. [Guide CAF Réunion](https://www.caf.fr/allocataires/caf-de-la-reunion/offre-de-service/vie-personnelle/guide-des-prestations-familiales-2026).":"**Allocations familiales.** Plusieurs enfants sont renseignés ; vérifie leur âge, leur charge effective et les conditions CAF. [Guide CAF Réunion](https://www.caf.fr/allocataires/caf-de-la-reunion/offre-de-service/vie-personnelle/guide-des-prestations-familiales-2026).")
 if(!rows.length&&!known.length)return null
 const start=kr?"Dapré bann infos disponibles, voilà bann droits ou pé vérifie, pa bann montants garantis.":"D'après les informations disponibles, voici les droits à vérifier en priorité, pas des aides garanties."
 const already=known.length?(kr?"\n\nDéjà renseigné : ":"\n\nDéjà renseigné : ")+known.join(", ")+(kr?". Vérifie si droits lé toujours actifs.":". Je ne les compte pas comme de nouvelles aides."):""
 const final=kr?"Pou affine, kèl de sa bann pistes-la ou la déjà vérifiée ?":"Pour affiner sans te redemander les informations du profil, lesquelles de ces pistes as-tu déjà vérifiées ?"
 return {answer:start+already+"\n\n"+rows.slice(0,4).join("\n\n")+"\n\n"+final,source:"local_reunion_profile_aid_overview",mode:"trouver_aide",language:kr?"kreol":"fr"}
}


// Resolve an explicit question about provenance from the immediately preceding
// verified card, not from an inferred URL or a user-supplied link.
export function buildReunionSourceFollowUp({question="",history=[],language="fr",mode="general",now=new Date()}={}){
 if(!["general","budget_depenses","trouver_aide"].includes(mode))return null
 const q=norm(question)
 if(!/^(?:d ou tiens tu (?:cette information|cette info|ca|cela)|d ou vient (?:cette information|cette info)|quelle est (?:ta|votre|la) source|quelles sont (?:tes|vos|les) sources|(?:tu peux|peux tu|pouvez vous) (?:me )?donner (?:ta|votre|la) source|(?:es tu|etes vous) (?:certain|certaine|sur|sure)(?: que (?:cela|ca) fonctionne ainsi a la reunion)?|(?:donne moi|montre moi) (?:ta|la) source|source|la source|le lien officiel|kosa source|kot ou la trouve sa)$/.test(q))return null
 const latest=Array.isArray(history)?history[0]:null
 if(!["local_reunion_verified","local_reunion_source","local_reunion_aid_clarification"].includes(latest?.source))return null
 const stamp=Date.parse(latest.createdAt||""),age=now.getTime()-stamp
 if(!Number.isFinite(age)||age<0||age>=DAY)return null
 const row=rowById(latest.localKnowledgeId)
 if(!row)return null
 const kr=["kr","kreol","cr"].includes(language),fresh=isFreshRow(row,now)
 const date=row.checkedAt.split("-").reverse().join("/")
 const answer=(kr?"Source officielle : ":"La source utilisée est ")+row.label+". "+(fresh?(kr?"Dernière vérification : ":"Dernière vérification : ")+date+". "+(kr?"Sa lé in repère documentaire, pa in consultation en direct.":"Il s'agit d'une référence documentaire, pas d'une consultation en direct."):(kr?"Dernière vérification : ":"Dernière vérification : ")+date+". "+(kr?"Vérifie la source : bann infos la pu sanzé depuis.":"Les informations ont pu évoluer depuis ; consultez la source avant de prendre une décision."))+"\n\n["+row.label+"]("+row.source+")"
 return {answer,source:"local_reunion_source",mode:"budget_depenses",language:kr?"kreol":"fr",localKnowledgeId:row.id,sourceCheckedAt:row.checkedAt,sourceFresh:fresh}
}
