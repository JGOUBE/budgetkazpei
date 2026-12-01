// Conservative editorial retrieval for explicit requests for general tips.
// Never treats editorial examples as personal observations or live prices.
import { ADVISOR_DISCOVERIES } from "./advisorDiscoveries.js"
const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim()
const stop=new Set("une des les dans pour avec sur comment quels quelles quelle quel astuce astuces conseil conseils idee idees economiser economie economies budget prix cout moins cher savoir donne moi peux vous mon mes votre vos plus faire bien mieux autre autres pratique pratiques utile utiles explique expliquer comparer acheter achat achats produit produits vraiment est ce que kreol francais".split(" "))
const aliases={frigo:"refrigerateur",kouran:"electricite",delo:"eau",loto:"voiture",telefon:"telephone",bidze:"budget",lekonomi:"economies",reparasyon:"reparation",assirans:"assurance",manze:"alimentation"}
const tokens=s=>[...new Set(norm(s).split(" ").map(w=>aliases[w]||w).filter(w=>w.length>=3&&!stop.has(w)&&!/^[0-9]+$/.test(w)).map(w=>w.length>4&&w.endsWith("s")?w.slice(0,-1):w))]
const index=ADVISOR_DISCOVERIES.map(item=>({item,keys:new Set(tokens(item.keywords)),title:new Set(tokens(item.title))}))
const count=new Map()
for(const x of index)for(const w of new Set([...x.keys,...x.title]))count.set(w,(count.get(w)||0)+1)
const weight=w=>Math.log(1+index.length/(count.get(w)||index.length))
const excluded=/\b(?:caf|rsa|apl|ccas|aides?|urgence|allerg\w*|diabete|malade|danger|perime|credit|pret|emprunt|investissement|impot|loi|droit|contrat|mes tickets|mes achats|mes depenses|mon budget|mes revenus|ma facture|mon profil|sans|sauf|ne veux pas|pas de|aujourd hui|actuellement|prix du jour|fiction|imagine|invente)\b/
const explicit=/^(?:donne(?:z)? moi |propose(?:z)? moi |je voudrais |je cherche |une |des |quelles? |quels? |avez vous |as tu )?(?:(?:une |des |quelques |deux |trois )?(?:astuces?|conseils?|idees?|pistes?)|le saviez vous|ou te kone)\b/
const follow=/^(?:une autre(?: astuce| idee| piste)?|un autre conseil|autre chose|encore une|et sinon|quoi d autre|in lot lide)$/
export function buildAdvisorKnowledgeConversation({question="",history=[],language="fr",mode="general"}={}){
 const q=norm(question),prev=Array.isArray(history)?history[0]:null
 if(!["general","budget_depenses"].includes(mode)||!q||q.length>180||excluded.test(q)||/\d/.test(q)||(String(question).match(/\?/g)||[]).length>1||/\b(?:et aussi|puis|et comment|et pourquoi|et combien)\b/.test(q))return null
 const continuation=follow.test(q)&&prev?.source==="local_editorial_knowledge"&&typeof prev.knowledgeContext?.query==="string"
 if(!continuation&&!explicit.test(q))return null
 const topic=continuation?prev.knowledgeContext.query:q
 const terms=tokens(topic)
 if(terms.length<2)return null
 const seen=new Set(continuation?(prev.knowledgeContext.seen||[]):[])
 const ranked=index.filter(x=>!seen.has(x.item.id)).map(x=>{
 const matched=terms.filter(w=>x.keys.has(w)||x.title.has(w))
 const score=matched.reduce((n,w)=>n+weight(w)*(x.keys.has(w)?1.2:1),0)
 return {...x,matched,score}
 }).filter(x=>x.matched.length>=2&&x.matched.length/terms.length>=0.65).sort((a,b)=>b.score-a.score)
 const best=ranked[0]
 if(!best||best.score<5)return null
 const kr=["kr","kreol","cr"].includes(language)
 return {answer:(kr?best.item.bodyKr:best.item.body),source:"local_editorial_knowledge",mode:"budget_depenses",language:kr?"kreol":"fr",knowledgeContext:{query:topic,seen:[...seen,best.item.id].slice(-20)},discoveryId:best.item.id}
}
