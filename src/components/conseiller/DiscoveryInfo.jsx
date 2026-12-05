import { useId, useRef } from "react"
import { createPortal } from "react-dom"
import { Info } from "lucide-react"
import "./discoveryInfo.css"

export default function DiscoveryInfo({isKreol=false}) {
 const dialogRef=useRef(null)
 const id=useId()
 const title=isKreol?"Pou kosa rubrique-la ?":"Pourquoi cette rubrique ?"
 const show=()=>{const dialog=dialogRef.current;if(dialog&&!dialog.open)dialog.showModal()}
 const close=()=>dialogRef.current?.close()
 return <>
  <button type="button" className="bkp-discovery-info-button" aria-label={title} aria-haspopup="dialog" aria-controls={id} onClick={show}><Info size={17} strokeWidth={1.8} aria-hidden="true"/></button>
  {createPortal(<dialog ref={dialogRef} id={id} className="bkp-discovery-info-dialog" aria-labelledby={id+"-title"}>
   <h2 id={id+"-title"}>{title}</h2>
   <p>{isKreol?"Certaines informations ou réflexions pé paraît évidentes pou ou, mé pas forcément pou lezot dimoun, ek l'inverse osi lé vrai.":"Certaines informations ou réflexions peuvent vous sembler évidentes, alors qu’elles ne le sont pas forcément pour d’autres personnes, et inversement."}</p>
   <p>{isKreol?"Ek sé pa parce que nou connaît in astuce ou in bon réflexe que nou i applique ali systématiquement chaque zour.":"De plus, ce n’est pas parce que nous connaissons une astuce ou un bon réflexe que nous l’appliquons systématiquement au quotidien."}</p>
   <p>{isKreol?"Rubrique-la lé là pou découvre, apprendre, remette en question nout labitid ek rappelle anou bann ti réflexes i pé fé la différence.":"Cette rubrique est là pour découvrir, apprendre, se remettre en question et se rappeler les petites habitudes qui peuvent faire la différence."}</p>
   <button type="button" className="bkp-discovery-info-close" onClick={close}>{isKreol?"Mi la konprann":"J’ai compris"}</button>
  </dialog>,document.body)}
 </>
}
