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
type Kind = 'plain' | 'good' | 'bad' | 'missing'
type FamilyId = 'fact' | 'cite' | 'step' | 'avoid'

const FAMILIES: { id: FamilyId; label: string; test: (name: string) => boolean }[] = [
  { id: 'fact', label: 'Required facts', test: (name) => name.startsWith('includes ') },
  { id: 'cite', label: 'Cites article', test: (name) => name === 'cites the article' },
  { id: 'step', label: 'Next step', test: (name) => name === 'has a next step' },
  { id: 'avoid', label: 'Avoids extra claims', test: (name) => name.startsWith('does not say ') },
]

function familyOf(name: string): FamilyId | 'other' {
  return FAMILIES.find((family) => family.test(name))?.id ?? 'other'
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

function paint(text: string, hits: { phrase: string; kind: Exclude<Kind, 'plain'> }[]) {
  const ranked = [...hits].sort((a, b) => b.phrase.length - a.phrase.length)
  const lower = text.toLowerCase()
  const taken: { start: number; end: number; kind: Exclude<Kind, 'plain'> }[] = []
  for (const hit of ranked) {
    const needle = hit.phrase.toLowerCase()
    if (!needle) continue
    let from = 0
    while (from < lower.length) {
      const start = lower.indexOf(needle, from)
      if (start < 0) break
      const end = start + needle.length
      if (!taken.some((span) => start < span.end && end > span.start)) taken.push({ start, end, kind: hit.kind })
      from = end
    }
  }
  taken.sort((a, b) => a.start - b.start)
  const parts: { text: string; kind: Kind }[] = []
  let cursor = 0
  for (const span of taken) {
    if (span.start > cursor) parts.push({ text: text.slice(cursor, span.start), kind: 'plain' })
    parts.push({ text: text.slice(span.start, span.end), kind: span.kind })
    cursor = span.end
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), kind: 'plain' })
  return parts.length ? parts : [{ text, kind: 'plain' as const }]
}

function Marks({ parts }: { parts: { text: string; kind: Kind }[] }) {
  return (
    <p className="marked">
      {parts.map((part, index) => part.kind === 'plain'
        ? <span key={index}>{part.text}</span>
        : <mark key={index} className={part.kind}>{part.text}</mark>)}
    </p>
  )
}

function Ring({ passed, total }: { passed: number; total: number }) {
  const radius = 28
  const circumference = 2 * Math.PI * radius
  const length = total ? (passed / total) * circumference : 0
  return (
    <svg viewBox="0 0 80 80" className="ring" role="img" aria-label={`${passed} of ${total} checks pass`}>
      <circle cx="40" cy="40" r={radius} fill="none" stroke="#e6ebf4" strokeWidth="8" />
      <circle
        className="value"
        cx="40"
        cy="40"
        r={radius}
        fill="none"
        stroke="#2c4c7c"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={`${length} ${circumference - length}`}
        transform="rotate(-90 40 40)"
      />
      <text x="40" y="45" textAnchor="middle">{passed}/{total}</text>
    </svg>
  )
}

function Columns({
  label,
  categories,
  series,
  max,
  caption,
  activeCategory,
  activeSeries,
  onPick,
}: {
  label: string
  categories: { id: string; label: string }[]
  series: { id: string; label: string; color: string; values: number[]; detail: string[] }[]
  max: number
  caption: string
  activeCategory?: string
  activeSeries?: string
  onPick: (categoryId: string, seriesId: string) => void
}) {
  const [hover, setHover] = useState<string | null>(null)
  const [pinned, setPinned] = useState<string | null>(null)
  const width = 520
  const height = 220
  const pad = { l: 32, r: 8, t: 12, b: 28 }
  const innerW = width - pad.l - pad.r
  const innerH = height - pad.t - pad.b
  const groupW = innerW / Math.max(categories.length, 1)
  const gap = 5
  const barW = Math.min(22, (groupW * 0.7 - gap * (series.length - 1)) / series.length)
  const groupInner = series.length * barW + (series.length - 1) * gap
  const yOf = (value: number) => pad.t + innerH - (value / max) * innerH
  const ticks = [0, max / 2, max]

  return (
    <div>
      <h3>{label}</h3>
      <svg viewBox={`0 0 ${width} ${height}`} className="plot" role="img" aria-label={label}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line className="grid" x1={pad.l} x2={width - pad.r} y1={yOf(tick)} y2={yOf(tick)} />
            <text x={pad.l - 6} y={yOf(tick) + 3} textAnchor="end">
              {max === 1 ? `${Math.round(tick * 100)}` : Number.isInteger(tick) ? tick : tick.toFixed(1)}
            </text>
          </g>
        ))}
        {categories.map((category, categoryIndex) => {
          const groupX = pad.l + categoryIndex * groupW + (groupW - groupInner) / 2
          return (
            <g key={category.id}>
              {series.map((serie, seriesIndex) => {
                const value = serie.values[categoryIndex] ?? 0
                const x = groupX + seriesIndex * (barW + gap)
                const detail = `${category.label} · ${serie.label} · ${serie.detail[categoryIndex]}`
                const selected = activeCategory === category.id && activeSeries === serie.id
                return (
                  <g key={serie.id}>
                    <rect
                      className="hit"
                      x={x - 1}
                      y={pad.t}
                      width={barW + 2}
                      height={innerH}
                      fill="transparent"
                      tabIndex={0}
                      role="button"
                      aria-label={detail}
                      aria-pressed={selected}
                      onMouseEnter={() => setHover(detail)}
                      onMouseLeave={() => setHover(null)}
                      onFocus={() => setHover(detail)}
                      onBlur={() => setHover(null)}
                      onClick={() => onPick(category.id, serie.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          onPick(category.id, serie.id)
                        }
                      }}
                    />
                    <rect
                      x={x}
                      y={value === 0 ? yOf(0) - 2 : yOf(value)}
                      width={barW}
                      height={value === 0 ? 2 : (value / max) * innerH}
                      rx={3}
                      fill={serie.color}
                      opacity={pinned && pinned !== serie.id ? 0.28 : 1}
                      stroke={selected ? '#1c1916' : 'transparent'}
                      strokeWidth={selected ? 2 : 0}
                      pointerEvents="none"
                    />
                  </g>
                )
              })}
              <text x={pad.l + categoryIndex * groupW + groupW / 2} y={height - 8} textAnchor="middle">{category.label}</text>
            </g>
          )
        })}
      </svg>
      <p className="plot-caption">{hover ?? caption}</p>
      <div className="legend">
        {series.map((serie) => (
          <button key={serie.id} type="button" className={pinned === serie.id ? 'on' : ''} aria-pressed={pinned === serie.id} onClick={() => setPinned(pinned === serie.id ? null : serie.id)}>
            <i style={{ background: serie.color }} />{serie.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function actionFor(name: string) {
  if (name.startsWith('includes ')) return 'Insert phrase'
  if (name.startsWith('does not say ')) return 'Remove phrase'
  if (name === 'cites the article') return 'Insert article id'
  if (name === 'has a next step') return 'Insert next step'
  return null
}

export default function App() {
  const [rows, setRows] = useState<CaseRow[]>([])
  const [currentId, setCurrentId] = useState('')
  const [mode, setMode] = useState<'grounded' | 'loose' | 'yours'>('grounded')
  const [draft, setDraft] = useState('')
  const [family, setFamily] = useState<FamilyId | null>(null)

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
  const families = useMemo(() => FAMILIES.map((item) => {
    const tally = (kind: 'grounded' | 'loose') => {
      let passed = 0
      let total = 0
      for (const row of rows) {
        for (const [name, ok] of Object.entries(row.scores[kind].checks)) {
          if (!item.test(name)) continue
          total += 1
          if (ok) passed += 1
        }
      }
      return { passed, total }
    }
    return { ...item, grounded: tally('grounded'), loose: tally('loose') }
  }), [rows])

  function openCase(row: CaseRow, nextMode: 'grounded' | 'loose' | 'yours') {
    setCurrentId(row.id)
    setMode(nextMode)
    setDraft(nextMode === 'yours' ? '' : row.replies[nextMode])
  }

  function move(direction: number) {
    if (!current) return
    const index = rows.findIndex((row) => row.id === current.id)
    const next = rows[(index + direction + rows.length) % rows.length]
    openCase(next, mode === 'yours' ? 'grounded' : mode)
  }

  function nudge(name: string) {
    if (!current) return
    const articleId = current.article_id
    setMode('yours')
    if (name.startsWith('includes ')) {
      const phrase = name.slice('includes '.length)
      setDraft((text) => (text.trim() ? `${text.trim()} ${phrase}` : phrase))
      return
    }
    if (name.startsWith('does not say ')) {
      const phrase = name.slice('does not say '.length)
      const pattern = new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig')
      setDraft((text) => text.replace(pattern, '').replace(/[ ]{2,}/g, ' ').trim())
      return
    }
    if (name === 'cites the article') {
      setDraft((text) => (text.trim() ? `${text.trim()} ${articleId}` : articleId))
      return
    }
    if (name === 'has a next step') {
      setDraft((text) => (text.includes('Next step:') ? text : `${text.trim()}\nNext step:`.trim()))
    }
  }

  if (!current || !live) return <p className="lead">Loading the desk...</p>

  const uniform = rows.every((row) => (
    row.scores.grounded.passed === rows[0].scores.grounded.passed
    && row.scores.grounded.total === rows[0].scores.grounded.total
    && row.scores.loose.passed === rows[0].scores.loose.passed
    && row.scores.loose.total === rows[0].scores.loose.total
  ))
  const groundedPassed = rows.reduce((sum, row) => sum + row.scores.grounded.passed, 0)
  const loosePassed = rows.reduce((sum, row) => sum + row.scores.loose.passed, 0)
  const checkTotal = rows.reduce((sum, row) => sum + row.scores.grounded.total, 0)
  const scoreMax = Math.max(...rows.flatMap((row) => [row.scores.grounded.total, row.scores.loose.total]), 1)
  const visibleChecks = Object.entries(live.checks).filter(([name]) => !family || familyOf(name) === family)
  const articleMarks = paint(
    current.article,
    Object.entries(live.checks)
      .filter(([name]) => name.startsWith('includes '))
      .map(([name, ok]) => ({ phrase: name.slice('includes '.length), kind: (ok ? 'good' : 'missing') as 'good' | 'missing' })),
  )
  const replyHits: { phrase: string; kind: 'good' | 'bad' }[] = []
  for (const [name, ok] of Object.entries(live.checks)) {
    if (name.startsWith('includes ') && ok) replyHits.push({ phrase: name.slice('includes '.length), kind: 'good' })
    if (name.startsWith('does not say ') && !ok) replyHits.push({ phrase: name.slice('does not say '.length), kind: 'bad' })
  }
  if (live.checks['cites the article']) replyHits.push({ phrase: current.article_id, kind: 'good' })
  if (live.checks['has a next step']) replyHits.push({ phrase: 'Next step:', kind: 'good' })
  const replyMarks = paint(draft, replyHits)

  return (
    <>
      <header className="top">
        <strong>Answer Eval Desk</strong>
        <span>Click a bar to open that reply. Edit the text and the ring moves with the phrase checks.</span>
      </header>
      <main className="layout">
        <section className="card span">
          <h2>Recorded scores</h2>
          <p className="lead">
            Grounded replies pass {groundedPassed} of {checkTotal} checks. Loose controls pass {loosePassed} of {checkTotal}.
            {uniform
              ? ` Every grounded reply is ${rows[0].scores.grounded.passed}/${rows[0].scores.grounded.total}. Every loose control is ${rows[0].scores.loose.passed}/${rows[0].scores.loose.total}.`
              : ''}
          </p>
          <div className="chart-grid">
            <Columns
              label="Score by case"
              categories={rows.map((row) => ({ id: row.id, label: row.id }))}
              series={[
                {
                  id: 'grounded',
                  label: 'Grounded',
                  color: '#2c4c7c',
                  values: rows.map((row) => row.scores.grounded.passed),
                  detail: rows.map((row) => `${row.scores.grounded.passed}/${row.scores.grounded.total}`),
                },
                {
                  id: 'loose',
                  label: 'Loose control',
                  color: '#c4843a',
                  values: rows.map((row) => row.scores.loose.passed),
                  detail: rows.map((row) => `${row.scores.loose.passed}/${row.scores.loose.total}`),
                },
              ]}
              max={scoreMax}
              caption="Click a bar to load that reply."
              activeCategory={current.id}
              activeSeries={mode === 'yours' ? undefined : mode}
              onPick={(categoryId, seriesId) => {
                const row = rows.find((item) => item.id === categoryId)
                if (row && (seriesId === 'grounded' || seriesId === 'loose')) openCase(row, seriesId)
              }}
            />
            <Columns
              label="What the checks catch"
              categories={families.map((item) => ({ id: item.id, label: item.label }))}
              series={[
                {
                  id: 'grounded',
                  label: 'Grounded',
                  color: '#2c4c7c',
                  values: families.map((item) => (item.grounded.total ? item.grounded.passed / item.grounded.total : 0)),
                  detail: families.map((item) => `${item.grounded.passed} of ${item.grounded.total}`),
                },
                {
                  id: 'loose',
                  label: 'Loose control',
                  color: '#c4843a',
                  values: families.map((item) => (item.loose.total ? item.loose.passed / item.loose.total : 0)),
                  detail: families.map((item) => `${item.loose.passed} of ${item.loose.total}`),
                },
              ]}
              max={1}
              caption="Loose replies keep the citation and the next step, and miss the facts and the forbidden-claim checks. The axis is the percent passed."
              activeCategory={family ?? undefined}
              activeSeries={mode === 'yours' ? undefined : mode}
              onPick={(categoryId, seriesId) => {
                const nextFamily = FAMILIES.find((item) => item.id === categoryId)
                if (!nextFamily || (seriesId !== 'grounded' && seriesId !== 'loose')) return
                setFamily(nextFamily.id)
                setMode(seriesId)
                setDraft(current.replies[seriesId])
              }}
            />
          </div>
        </section>

        <section className="card">
          <h1>Cases</h1>
          <p className="lead">Five articles. The loose reply is the control.</p>
          <div className="cases">
            {rows.map((row) => (
              <button key={row.id} className={row.id === current.id ? 'on' : ''} type="button" onClick={() => openCase(row, 'grounded')}>
                <b>{row.id}</b> · {row.scores.grounded.passed}/{row.scores.grounded.total} vs {row.scores.loose.passed}/{row.scores.loose.total}
                <div className="muted">{row.question}</div>
                <div className="mini" aria-hidden="true">
                  <div className="track"><span style={{ width: `${(row.scores.grounded.passed / row.scores.grounded.total) * 100}%` }} /></div>
                  <div className="track loose"><span style={{ width: `${(row.scores.loose.passed / row.scores.loose.total) * 100}%` }} /></div>
                </div>
              </button>
            ))}
          </div>
        </section>
        <section className="card">
          <div className="card-head">
            <h2>Article {current.article_id}</h2>
            <div className="pager">
              <button type="button" onClick={() => move(-1)}>Previous</button>
              <button type="button" onClick={() => move(1)}>Next</button>
            </div>
          </div>
          <Marks parts={articleMarks} />
          <p className="muted">Green in the article is a required phrase the reply already has. Amber is still missing. The check looks for the phrase as written.</p>
          <p><b>Question:</b> {current.question}</p>
          <div className="modes">
            <button className={mode === 'grounded' ? 'on' : ''} type="button" onClick={() => openCase(current, 'grounded')}>
              Hosted reply{current.model ? ` · ${current.model}` : ''}
            </button>
            <button className={mode === 'loose' ? 'on' : ''} type="button" onClick={() => openCase(current, 'loose')}>Loose control</button>
            <button className={mode === 'yours' ? 'on' : ''} type="button" onClick={() => openCase(current, 'yours')}>Write your own</button>
          </div>
          <textarea value={draft} onChange={(event) => { setMode('yours'); setDraft(event.target.value) }} aria-label="Reply" />
          {draft.trim() && (
            <>
              <h2>Phrases the rubric can see</h2>
              <Marks parts={replyMarks} />
            </>
          )}
          <div className="score-row">
            <Ring passed={live.passed} total={live.total} />
            <div>
              <div className="score">
                <span>Live rubric</span>
                <b>{live.passed}/{live.total}</b>
              </div>
              <div className="track"><span style={{ width: `${live.total ? (live.passed / live.total) * 100 : 0}%` }} /></div>
              <p className="muted">A correct paraphrase can still fail. The ring counts exact phrases, the article id, a next step, and the absence of forbidden claims.</p>
            </div>
          </div>
          {family && (
            <div className="filter-row">
              <span className="muted">Showing {FAMILIES.find((item) => item.id === family)?.label.toLowerCase()}. The ring still counts every check.</span>
              <button type="button" onClick={() => setFamily(null)}>Show every check</button>
            </div>
          )}
          <ul>
            {visibleChecks.map(([name, ok]) => {
              const action = actionFor(name)
              return (
                <li key={name} className={ok ? 'ok' : 'bad'}>
                  <span>{ok ? 'Pass' : 'Fail'} · {name}</span>
                  {!ok && action && <button type="button" onClick={() => nudge(name)}>{action}</button>}
                </li>
              )
            })}
          </ul>
          <div className="compare">
            <button type="button" className={mode === 'grounded' ? 'on' : ''} onClick={() => openCase(current, 'grounded')}>
              <b>Stored grounded</b>
              <p>{current.scores.grounded.passed}/{current.scores.grounded.total}{current.winner === 'grounded' ? ' · higher score' : ''}</p>
            </button>
            <button type="button" className={mode === 'loose' ? 'on' : ''} onClick={() => openCase(current, 'loose')}>
              <b>Stored loose</b>
              <p>{current.scores.loose.passed}/{current.scores.loose.total}{current.winner === 'loose' ? ' · higher score' : ''}</p>
            </button>
          </div>
        </section>
      </main>
    </>
  )
}
