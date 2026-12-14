import { Back } from '../components/ui'
import { PRINCIPLES, type Principle } from '../lib/research'

const AREAS: { id: Principle['area']; title: string; blurb: string }[] = [
  { id: 'telling', title: 'Telling your story', blurb: 'What makes a story land with an interviewer or a new friend.' },
  { id: 'connecting', title: 'Connecting with people', blurb: 'Why the conversation matters as much as the content.' },
  { id: 'remembering', title: 'Remembering under pressure', blurb: 'How practice actually sticks.' },
  { id: 'growing', title: 'Growing as a person', blurb: 'Why reflecting on your life makes it better.' },
]

export default function Research() {
  return (
    <div className="stack">
      <header className="row">
        <Back />
        <h1 style={{ fontSize: '1.6rem' }}>Why Lore works this way</h1>
      </header>
      <p className="lede">
        Every coaching rule and daily prompt in Lore comes from research on self-presentation, memory and wellbeing. Here's
        what each one says, and where it shows up in the app.
      </p>
      {AREAS.map((a) => (
        <section key={a.id} className="stack-sm">
          <div className="section-title" style={{ marginBottom: 4 }}>
            <h2>{a.title}</h2>
          </div>
          <p className="small muted">{a.blurb}</p>
          {PRINCIPLES.filter((p) => p.area === a.id).map((p) => (
            <article key={p.id} className="card stack-sm">
              <h3>{p.title}</h3>
              <p>{p.gist}</p>
              <p className="small">
                <strong>In Lore:</strong> {p.inLore}
              </p>
              <p className="tiny muted">{p.source}</p>
            </article>
          ))}
        </section>
      ))}
      <p className="tiny muted">
        Lore is a self-reflection and practice tool, not therapy. If you're struggling, please reach out to someone you
        trust or a local support line.
      </p>
    </div>
  )
}
