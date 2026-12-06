// Conservative editorial retrieval for explicit requests for general tips.
// Never treats editorial examples as personal observations or live prices.
import { ADVISOR_DISCOVERIES } from "./advisorDiscoveries.js"
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim()
const stop=new Set("une des les dans pour avec sur comment quels quelles quelle quel astuce astuces conseil conseils idee idees economiser economie economies budget prix cout moins cher savoir donne donnez moi peux pouvez vous mon mes votre vos plus faire bien mieux autre autres pratique pratiques utile utiles explique expliquer comparer acheter achat achats produit produits vraiment est ce que kreol francais voudrais cherche propose proposez avoir aurais auriez serait possible pourrait reduire diminuer limiter depenser payer eviter gaspiller consommation consommer utiliser trouver gagner aider aide astuces truc trucs moyen moyens facon maniere existe existe t il".split(" "))
const aliases={frigo:"refrigerateur",kouran:"electricite",courant:"electricite",delo:"eau",loto:"voiture",auto:"voiture",automobile:"voiture",telefon:"telephone",portable:"telephone",smartphone:"telephone",bidze:"budget",lekonomi:"economies",reparasyon:"reparation",assirans:"assurance",manze:"alimentation",clim:"climatisation",congel:"congelateur",ampoules:"ampoule",dosettes:"capsule",dosette:"capsule",essence:"carburant",gazole:"carburant",diesel:"carburant",gigaoctets:"gigaoctet",go:"gigaoctet",box:"internet"}
const canonical=s=>norm(s).replace(/\b(?:machine a laver la vaisselle|lave vaisselle)\b/g," lavevaisselle ").replace(/\b(?:machine a laver(?: le linge)?|machine a linge|lave linge)\b/g," lavelinge ").replace(/\b(?:seche linge|machine a secher)\b/g," sechelinge ").replace(/\b(?:papier toilette|papier hygienique)\b/g," papiertoilette ").replace(/\b(?:chasse d eau|toilettes?|wc)\b/g," toilettes ").replace(/\b(?:seconde main|d occasion)\b/g," occasion ").replace(/\b(?:heures? creuses?)\b/g," heurescreuses ").replace(/\b(?:heures? pleines?)\b/g," heurespleines ")
const tokens=s=>[...new Set(canonical(s).split(" ").map(w=>aliases[w]||w).filter(w=>w.length>=3&&!stop.has(w)&&!/^[0-9]+$/.test(w)).map(w=>w.length>4&&w.endsWith("s")?w.slice(0,-1):w))]
const index=ADVISOR_DISCOVERIES.map(item=>({item,keys:new Set(tokens(item.keywords)),title:new Set(tokens(item.title)),body:new Set(tokens(item.body))}))
const count=new Map()
for(const x of index)for(const w of new Set([...x.keys,...x.title]))count.set(w,(count.get(w)||0)+1)
const weight=w=>Math.log(1+index.length/(count.get(w)||index.length))
const excluded=/\b(?:caf|rsa|apl|ccas|aides?|urgence|allerg\w*|diabete|malade|danger|perime|credit|pret|emprunt|investissement|impot|loi|droit|contrat|mes tickets|mes achats|mes depenses|mon budget|mes revenus|ma facture|mon profil|sans|sauf|ne veux pas|pas de|aujourd hui|actuellement|prix du jour|fiction|imagine|invente)\b/
const explicit=/^(?:donne(?:z)? moi |propose(?:z)? moi |je voudrais |je cherche |une |des |quelles? |quels? |avez vous |as tu )?(?:(?:une |des |quelques |deux |trois )?(?:astuces?|conseils?|idees?|pistes?)|le saviez vous|ou te kone)\b/
// A short acceptance, rejection or request for another idea can continue only the immediately preceding editorial answer.
const follow=/^(?:une autre(?: astuce| idee| piste)?|un autre conseil|autre chose|encore une|encore un|et sinon|quoi d autre|in lot lide|in lot solisyon|kosa d ot|(?:tu|vous) en (?:as|avez) (?:une autre|un autre|d autres)|(?:tu|vous) (?:peux|pouvez) m en donner une autre|une de plus|je connais deja(?: ca)?|je le sais deja|c est deja fait|deja fait|j ai deja essaye(?: ca)?|ca ne me convient pas|ce conseil ne me convient pas|ca ne marche pas pour moi|pas cette solution|je prefere autre chose|propose moi autre chose|mi ve pa sa|mi la deja fe sa)(?: et sinon| autre chose)?$/
export function buildAdvisorKnowledgeConversation({question="",history=[],language="fr",mode="general"}={}){
 const q=norm(question),prev=Array.isArray(history)?history[0]:null
 if(!["general","budget_depenses"].includes(mode)||!q||q.length>180||excluded.test(q)||/\d/.test(q)||(String(question).match(/\?/g)||[]).length>1||/\b(?:et aussi|puis|et comment|et pourquoi|et combien)\b/.test(q))return null
 const continuation=follow.test(q)&&prev?.source==="local_editorial_knowledge"&&typeof prev.knowledgeContext?.query==="string"
 const indirect=/^(?:comment (?:faire pour |puis je |peux tu |peut on |je peux )?(?:reduire|diminuer|limiter|economiser|depenser moins|payer moins|eviter de gaspiller)|(?:y a t il|existe t il) (?:un moyen|une facon|une maniere) (?:de|pour)|(?:tu as|vous avez) (?:un truc|une idee|un conseil|une astuce))\b/.test(q)
 if(!continuation&&!explicit.test(q)&&!indirect)return null
 const topic=continuation?prev.knowledgeContext.query:q
 const terms=tokens(topic)
 // Explicit multi-tip requests must not receive only one editorial card.
 if(/\b(?:quelques|plusieurs|deux|trois|quatre|cinq) (?:astuces|conseils|idees|pistes)\b/.test(q))return null
 const anchors=terms.filter(w=>(count.get(w)||0)>0&&(count.get(w)||0)<index.length*0.18)
 if(!anchors.length)return null
 const seen=new Set(continuation&&Array.isArray(prev.knowledgeContext.seen)?prev.knowledgeContext.seen:[])
 const prior=continuation?index.filter(x=>seen.has(x.item.id)):[]
 const overlap=(a,b)=>{const union=new Set([...a,...b]);return union.size?[...a].filter(w=>b.has(w)).length/union.size:0}
 const ranked=index.filter(x=>!seen.has(x.item.id)&&!prior.some(p=>overlap(p.keys,x.keys)>=0.8&&overlap(p.title,x.title)>=0.35)).map(x=>{
 const matched=terms.filter(w=>x.keys.has(w)||x.title.has(w))
 const anchored=anchors.filter(w=>matched.includes(w))
 const score=matched.reduce((n,w)=>n+weight(w)*(x.keys.has(w)?1.2:1),0)
 return {...x,matched,anchored,score}
 }).filter(x=>x.anchored.length>=1&&(terms.length===1?x.keys.has(terms[0])&&x.title.has(terms[0]):x.matched.length>=2&&x.matched.length/terms.length>=0.65)).sort((a,b)=>b.score-a.score)
 const best=ranked[0]
 const kr=["kr","kreol","cr"].includes(language)
 if(!best||best.score<(terms.length===1?4:5)){
   if(!continuation)return null
   // Do not jump to an unrelated subject or recycle an already rejected discovery.
   return {answer:kr?"Mi nana poin lot astuce assez pertinente su sa sujet-la. Si ou vé, di a moin kosa ou vé surtout économise ou kosa ou la déjà essayé.":"Je n'ai pas d'autre astuce suffisamment pertinente sur ce sujet. Si tu veux, précise ce que tu cherches à économiser ou ce que tu as déjà essayé.",source:"local_editorial_knowledge",mode:"budget_depenses",language:kr?"kreol":"fr",knowledgeContext:{query:topic,seen:[...seen].slice(-20),exhausted:true}}
 }
 return {answer:(kr?best.item.bodyKr:best.item.body),source:"local_editorial_knowledge",mode:"budget_depenses",language:kr?"kreol":"fr",knowledgeContext:{query:topic,seen:[...seen,best.item.id].slice(-20)},discoveryId:best.item.id}
}
