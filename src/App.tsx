import { useEffect, useState } from 'react'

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

export default function App() {
  const [rows, setRows] = useState<CaseRow[]>([])
  const [current, setCurrent] = useState<CaseRow | null>(null)

  useEffect(() => {
    fetch('/results.json')
      .then((response) => response.json())
      .then((data: CaseRow[]) => {
        setRows(data)
        setCurrent(data[0] ?? null)
      })
      .catch(() => setRows([]))
  }, [])

  return (
    <>
      <header className="top">
        <strong>Answer Eval Desk</strong>
        <span>Phrase checks against the source article</span>
      </header>
      <main>
        <p className="lead">
          The grounded reply was written by a hosted model from the article. It passes only when the required facts appear as written, the article is cited, a next step is included, and none of the forbidden promises appear. The loose reply is a control. A correct paraphrase can still fail.
        </p>
        <label>
          Case
          <select
            value={current?.id ?? ''}
            onChange={(event) => setCurrent(rows.find((row) => row.id === event.target.value) ?? null)}
          >
            {rows.map((row) => (
              <option key={row.id} value={row.id}>
                {row.id} · {row.question}
              </option>
            ))}
          </select>
        </label>
        {current && (
          <>
            <section>
              <h2>Article {current.article_id}</h2>
              <p>{current.article}</p>
              <p><b>Question:</b> {current.question}</p>
            </section>
            {(['grounded', 'loose'] as const).map((name) => {
              const score = current.scores[name]
              return (
                <section key={name}>
                  <h2>
                    {name}
                    {name === 'grounded' && current.model ? ` · ${current.model}` : ''} · {score.passed}/{score.total}
                    {current.winner === name ? ' · higher score' : ''}
                  </h2>
                  <pre>{current.replies[name]}</pre>
                  <ul>
                    {Object.entries(score.checks).map(([check, ok]) => (
                      <li key={check} className={ok ? 'ok' : 'bad'}>
                        {ok ? 'Pass' : 'Fail'} · {check}
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </>
        )}
      </main>
    </>
  )
}
