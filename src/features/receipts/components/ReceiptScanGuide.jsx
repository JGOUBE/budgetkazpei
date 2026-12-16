import { useId, useRef } from "react"
import ticketPhoto from "../assets/scan-guide-ticket.webp"
import "./ReceiptScanGuide.css"

const COPY = {
  fr: {
    title: "Comment bien scanner mon ticket ?",
    close: "Fermer le guide",
    done: "J’ai compris",
    intro: "Posez le ticket à plat, sous une bonne lumière. Gardez votre téléphone bien au-dessus du ticket.",
    wrinkled: "Un ticket légèrement froissé reste exploitable. Le scanner peut reconnaître tout ou partie des articles selon ce qui reste lisible. Essayez de l’aplatir au mieux.",
    good: "À faire",
    bad: "À éviter",
    orientation: "Ticket à la verticale",
    orientationGood: "Droit et bien à plat",
    orientationBad: "De travers ou à l’horizontale",
    framing: "Ticket bien cadré",
    framingGood: "Le haut, le bas et les côtés visibles",
    framingBad: "Bords ou lignes coupés",
    clarity: "Photo lisible",
    clarityGood: "Texte net et bien éclairé",
    clarityBad: "Flou, ombre ou reflet",
    formatTitle: "Choisissez le bon format",
    small: "Petit ticket : 1 photo",
    smallHint: "Cadrez le ticket entier, avec le texte le plus lisible possible.",
    medium: "Ticket moyen : 2 photos",
    large: "Grand ticket : 3 photos",
    overlap: "Prenez les photos de haut en bas. Faites apparaître quelques lignes communes sur deux photos successives.",
    gap: "Ne laissez aucun article entre deux photos.",
    top: "Haut",
    middle: "Milieu",
    bottom: "Bas",
    shared: "Lignes communes",
    missing: "Lignes manquantes",
    sample: "Photos de démonstration — ticket fictif.",
  },
  kr: {
    title: "Koman bien scanner mon tiké ?",
    close: "Ferm lo gid",
    done: "Moin la konpran",
    intro: "Poz out tiké a pla, dann in landroi bien éclairé. Gard out téléfone bien an-dési tiké-la.",
    wrinkled: "In tiké in pé froasé i pé servi kanmèm. Lo scanner i pé rekonèt tout ou in parti bann lartik dapré sa i pé lir. Éséy aplati ali otan k’ou pé.",
    good: "Fé komsa",
    bad: "Pa fé komsa",
    orientation: "Tiké dann bon sans",
    orientationGood: "Drwat é bien a pla",
    orientationBad: "An travèr ou dann sans longèr",
    framing: "Tiké bien dann foto",
    framingGood: "Lo o, lo ba é bann koté i voi",
    framingBad: "Bann koté ou bann linn i mank",
    clarity: "Foto fasil a lir",
    clarityGood: "Bann lékritir lé net, bon limièr",
    clarityBad: "Flou, lonbraz ou reflé",
    formatTitle: "Swazi lo bon forma",
    small: "Ti tiké : 1 foto",
    smallHint: "Met tout tiké-la dann in sèl foto, ek bann lékritir pli net posib.",
    medium: "Tiké mwayin : 2 foto",
    large: "Gran tiké : 3 foto",
    overlap: "Pran bann foto depi lo o ziska lo ba. Fé kèk linn parèt dann dé foto i suiv.",
    gap: "Pa lés okenn lartik ant dé foto.",
    top: "O",
    middle: "Milyé",
    bottom: "Ba",
    shared: "Bann linn an komin",
    missing: "Bann linn i mank",
    sample: "Bann foto pou montré — tiké lé pa vré.",
  },
}

function Verdict({ good, text }) {
  return (
    <span className={`bkp-scan-guide-verdict ${good ? "is-good" : "is-bad"}`}>
      <span className="bkp-scan-guide-mark" aria-hidden="true">{good ? "✓" : "×"}</span>
      {text}
    </span>
  )
}

function PhotoExample({ copy, good, caption, variant = "correct" }) {
  return (
    <figure className="bkp-scan-guide-example">
      <div className={`bkp-scan-guide-photo bkp-scan-guide-photo--${variant} ${good ? "" : "is-bad"}`}>
        <img src={ticketPhoto} alt="" loading="lazy" decoding="async" />
        <span className={`bkp-scan-guide-photo-mark ${good ? "is-good" : "is-bad"}`} aria-hidden="true">{good ? "✓" : "×"}</span>
      </div>
      <figcaption>
        <Verdict good={good} text={good ? copy.good : copy.bad} />
        <span>{caption}</span>
      </figcaption>
    </figure>
  )
}

// Each crop is a fraction of the same original photo, in top-to-bottom order.
// The good pairs overlap; the deliberately bad pair leaves missing rows.
const TWO = [[0, 0.58], [0.42, 1]]
const THREE = [[0, 0.42], [0.29, 0.71], [0.58, 1]]
const WITH_GAP = [[0, 0.4], [0.6, 1]]

function SegmentedExample({ copy, sections, good }) {
  const labels = sections.length === 2 ? [copy.top, copy.bottom] : [copy.top, copy.middle, copy.bottom]
  return (
    <figure className={`bkp-scan-guide-segments ${good ? "is-good" : "is-bad"}`}>
      <Verdict good={good} text={good ? copy.shared : copy.missing} />
      <div className="bkp-scan-guide-segment-row" style={{ gridTemplateColumns: `repeat(${sections.length}, minmax(0, 1fr))` }}>
        {sections.map(([start, end], index) => {
          const span = end - start
          const previousOverlap = index > 0 ? Math.max(0, sections[index - 1][1] - start) : 0
          const nextOverlap = index < sections.length - 1 ? Math.max(0, end - sections[index + 1][0]) : 0
          return (
            <div className="bkp-scan-guide-segment" key={index}>
              <div className="bkp-scan-guide-crop" style={{ aspectRatio: 2 / (3 * span) }}>
                <img
                  src={ticketPhoto}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  style={{ height: `${100 / span}%`, top: `${-100 * start / span}%` }}
                />
                {previousOverlap > 0 && <span className="bkp-scan-guide-overlap at-top" style={{ height: `${100 * previousOverlap / span}%` }} aria-hidden="true" />}
                {nextOverlap > 0 && <span className="bkp-scan-guide-overlap at-bottom" style={{ height: `${100 * nextOverlap / span}%` }} aria-hidden="true" />}
              </div>
              <span>{index + 1}. {labels[index]}</span>
            </div>
          )
        })}
      </div>
    </figure>
  )
}

export default function ReceiptScanGuide({ isKreol = false }) {
  const copy = isKreol ? COPY.kr : COPY.fr
  const titleId = useId()
  const dialogRef = useRef(null)
  const closeGuide = () => dialogRef.current?.close()

  return (
    <div className="bkp-scan-guide">
      <button className="bkp-scan-guide-trigger" type="button" aria-haspopup="dialog" onClick={() => dialogRef.current?.showModal()}>
        <span className="bkp-scan-guide-question" aria-hidden="true">?</span>
        <span>{copy.title}</span>
      </button>
      <dialog className="bkp-scan-guide-dialog" ref={dialogRef} aria-labelledby={titleId} onClick={event => {
        if (event.target === event.currentTarget) closeGuide()
      }}>
        <div className="bkp-scan-guide-panel">
          <header className="bkp-scan-guide-header">
            <h2 id={titleId}>{copy.title}</h2>
            <button type="button" className="bkp-scan-guide-close" aria-label={copy.close} onClick={closeGuide}>×</button>
          </header>
          <div className="bkp-scan-guide-content">
            <p>{copy.intro}</p>
            <p>{copy.wrinkled}</p>
            {[
              [copy.orientation, copy.orientationGood, copy.orientationBad, "sideways"],
              [copy.framing, copy.framingGood, copy.framingBad, "cropped"],
              [copy.clarity, copy.clarityGood, copy.clarityBad, "blurred"],
            ].map(([title, good, bad, variant]) => (
              <section key={variant} className="bkp-scan-guide-section">
                <h3>{title}</h3>
                <div className="bkp-scan-guide-pair">
                  <PhotoExample copy={copy} good caption={good} />
                  <PhotoExample copy={copy} good={false} caption={bad} variant={variant} />
                </div>
              </section>
            ))}
            <section className="bkp-scan-guide-section">
              <h3>{copy.formatTitle}</h3>
              <h4>{copy.small}</h4>
              <p>{copy.smallHint}</p>
              <h4>{copy.medium}</h4>
              <p>{copy.overlap}</p>
              <SegmentedExample copy={copy} sections={TWO} good />
              <h4>{copy.large}</h4>
              <SegmentedExample copy={copy} sections={THREE} good />
              <p>{copy.gap}</p>
              <SegmentedExample copy={copy} sections={WITH_GAP} good={false} />
            </section>
            <p className="bkp-scan-guide-sample">{copy.sample}</p>
          </div>
          <footer className="bkp-scan-guide-footer">
            <button type="button" onClick={closeGuide}>{copy.done}</button>
          </footer>
        </div>
      </dialog>
    </div>
  )
}
