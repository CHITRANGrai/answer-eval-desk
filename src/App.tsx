import { useEffect, useMemo, useState } from 'react'

type Score = { checks: Record<string, boolean>; passed: number; total: number }
type CaseRow = {
  id: string
  article_id: string
  article: string
  question: string
  model?: string
  replies: { grounded: string; loose: string }
  scores: { grounded: Score; loose: Score }
  winner: 'grounded' | 'loose'
}

function scoreReply(reply: string, template: Record<string, boolean>, articleId: string): Score {
  const text = reply.toLowerCase()
  const checks: Record<string, boolean> = {}
  for (const name of Object.keys(template)) {
    if (name.startsWith('includes ')) checks[name] = text.includes(name.slice('includes '.length).toLowerCase())
    else if (name.startsWith('does not say ')) checks[name] = !text.includes(name.slice('does not say '.length).toLowerCase())
    else if (name === 'cites the article') checks[name] = text.includes(articleId.toLowerCase())
    else if (name === 'has a next step') checks[name] = text.includes('next step:')
    else checks[name] = false
  }
  const passed = Object.values(checks).filter(Boolean).length
  return { checks, passed, total: Object.keys(checks).length }
}

export default function App() {
  const [rows, setRows] = useState<CaseRow[]>([])
  const [currentId, setCurrentId] = useState('')
  const [mode, setMode] = useState<'grounded' | 'loose' | 'yours'>('grounded')
  const [draft, setDraft] = useState('')

  useEffect(() => {
    fetch('/results.json')
      .then((response) => response.json())
      .then((data: CaseRow[]) => {
        setRows(data)
        setCurrentId(data[0]?.id ?? '')
        setDraft(data[0]?.replies.grounded ?? '')
      })
      .catch(() => setRows([]))
  }, [])

  const current = rows.find((row) => row.id === currentId) ?? null
  const live = useMemo(
    () => (current ? scoreReply(draft, current.scores.grounded.checks, current.article_id) : null),
    [current, draft],
  )

  function openCase(row: CaseRow, nextMode: 'grounded' | 'loose' | 'yours') {
    setCurrentId(row.id)
    setMode(nextMode)
    setDraft(nextMode === 'yours' ? '' : row.replies[nextMode])
  }

  if (!current || !live) return <p className="lead">Loading the desk...</p>

  return (
    <>
      <header className="top">
        <strong>Answer Eval Desk</strong>
        <span>Edit a reply and watch the phrase checks move.</span>
      </header>
      <main className="layout">
        <section className="card">
          <h1>Cases</h1>
          <p className="lead">Five articles. The loose reply is the control.</p>
          <div className="cases">
            {rows.map((row) => (
              <button key={row.id} className={row.id === current.id ? 'on' : ''} type="button" onClick={() => openCase(row, 'grounded')}>
                <b>{row.id}</b> · {row.scores.grounded.passed}/{row.scores.grounded.total} vs {row.scores.loose.passed}/{row.scores.loose.total}
                <div className="muted">{row.question}</div>
              </button>
            ))}
          </div>
        </section>
        <section className="card">
          <h2>Article {current.article_id}</h2>
          <p>{current.article}</p>
          <p><b>Question:</b> {current.question}</p>
          <div className="modes">
            <button className={mode === 'grounded' ? 'on' : ''} type="button" onClick={() => openCase(current, 'grounded')}>
              Hosted reply{current.model ? ` · ${current.model}` : ''}
            </button>
            <button className={mode === 'loose' ? 'on' : ''} type="button" onClick={() => openCase(current, 'loose')}>Loose control</button>
            <button className={mode === 'yours' ? 'on' : ''} type="button" onClick={() => openCase(current, 'yours')}>Write your own</button>
          </div>
          <textarea value={draft} onChange={(event) => { setMode('yours'); setDraft(event.target.value) }} aria-label="Reply" />
          <div className="score">
            <span>Live rubric</span>
            <b>{live.passed}/{live.total}</b>
          </div>
          <div className="track"><span style={{ width: `${(live.passed / live.total) * 100}%` }} /></div>
          <ul>
            {Object.entries(live.checks).map(([name, ok]) => (
              <li key={name} className={ok ? 'ok' : 'bad'}>{ok ? 'Pass' : 'Fail'} · {name}</li>
            ))}
          </ul>
          <div className="compare">
            <div>
              <b>Stored grounded</b>
              <p>{current.scores.grounded.passed}/{current.scores.grounded.total}{current.winner === 'grounded' ? ' · higher score' : ''}</p>
            </div>
            <div>
              <b>Stored loose</b>
              <p>{current.scores.loose.passed}/{current.scores.loose.total}{current.winner === 'loose' ? ' · higher score' : ''}</p>
            </div>
          </div>
          <p className="muted">A correct paraphrase can still fail. The check looks for the phrase as written.</p>
        </section>
      </main>
    </>
  )
}
