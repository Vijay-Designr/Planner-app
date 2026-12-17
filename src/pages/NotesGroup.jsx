import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bookmark, Edit3, Feather, Link2, Plus, RotateCw, Star, Trash2, X,
} from '../components/FeatherIcon.jsx'
import { Page, SegmentedTabs, TransitionPanel } from '../components/UI.jsx'
import { uid, usePlannerStore } from '../context/StoreContext.jsx'
import { extractWikilinks, findNoteBacklinks } from '../utils/analytics.js'
import { generateAssistantResponse } from '../utils/assistantEngine.js'
import { toDateKey } from '../utils/dates.js'

const NOTE_TEMPLATES = {
  'Daily Reflection': '## Highlights\n- \n\n## Challenges\n- \n\n## Tomorrow Focus\n- [ ] ',
  'Weekly Review': '## Wins This Week\n- \n\n## Carry Over\n- [ ] \n\n## Gratitude\n- ',
  'Project Brief': '## Objective\n\n## Key Milestones\n- [ ] \n\n## Linked Notes\n[[Weekly Focus Principles]]',
}

/* -------------------------------------------------------------------------- */
/* 13. NOTEBOOK — Folders, Tags, [[Wikilinks]], Backlinks & Real Canvas Draw  */
/* -------------------------------------------------------------------------- */
export function Notebook() {
  const { store, update, notify } = usePlannerStore()
  const todayKey = toDateKey()

  const notes = store.notes || []
  const [selectedId, setSelectedId] = useState(notes[0]?.id || null)
  const [searchQuery, setSearchQuery] = useState('')
  const [folderFilter, setFolderFilter] = useState('All')

  const [title, setTitle] = useState(notes[0]?.title || '')
  const [body, setBody] = useState(notes[0]?.body || '')
  const [folder, setFolder] = useState(notes[0]?.folder || 'Journal')
  const [tagsInput, setTagsInput] = useState((notes[0]?.tags || []).join(', '))
  const [mode, setMode] = useState(notes[0]?.mode || 'Text')
  const [dayNote, setDayNote] = useState(Boolean(notes[0]?.dayNoteDate))
  const [pinned, setPinned] = useState(Boolean(notes[0]?.pinned))
  const [favorite, setFavorite] = useState(Boolean(notes[0]?.favorite))
  const [drawingData, setDrawingData] = useState(notes[0]?.drawingData || '')

  const canvasRef = useRef(null)
  const drawingRef = useRef(false)
  const [penColor, setPenColor] = useState('#121417')

  const selectedNote = useMemo(() => notes.find(n => n.id === selectedId) || null, [notes, selectedId])

  const openNote = (note) => {
    setSelectedId(note.id)
    setTitle(note.title)
    setBody(note.body || '')
    setFolder(note.folder || 'Journal')
    setTagsInput((note.tags || []).join(', '))
    setMode(note.mode || 'Text')
    setDayNote(Boolean(note.dayNoteDate))
    setPinned(Boolean(note.pinned))
    setFavorite(Boolean(note.favorite))
    setDrawingData(note.drawingData || '')
  }

  const startNew = () => {
    setSelectedId(null)
    setTitle('')
    setBody('')
    setFolder('Journal')
    setTagsInput('')
    setMode('Text')
    setDayNote(false)
    setPinned(false)
    setFavorite(false)
    setDrawingData('')
  }

  const saveNote = () => {
    if (!title.trim()) return
    const tags = tagsInput.split(',').map(t => t.trim().replace(/^#/, '')).filter(Boolean)
    if (selectedNote) {
      update('notes', notes.map(n => (
        n.id === selectedNote.id
          ? {
              ...n,
              title: title.trim(),
              body,
              folder,
              tags,
              mode,
              pinned,
              favorite,
              drawingData,
              dayNoteDate: dayNote ? (n.dayNoteDate || todayKey) : null,
              updatedAt: new Date().toISOString(),
            }
          : n
      )))
      notify('Note updated')
    } else {
      const created = {
        id: uid('note'),
        title: title.trim(),
        body,
        folder,
        tags,
        mode,
        pinned,
        favorite,
        drawingData,
        dayNoteDate: dayNote ? todayKey : null,
        updatedAt: new Date().toISOString(),
      }
      update('notes', [created, ...notes])
      setSelectedId(created.id)
      notify('Note created')
    }
  }

  // Render persisted drawing data onto canvas when switching to Drawing mode
  useEffect(() => {
    if (mode !== 'Drawing' || !canvasRef.current) return
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    if (drawingData) {
      const img = new Image()
      img.onload = () => ctx.drawImage(img, 0, 0)
      img.src = drawingData
    }
  }, [mode, selectedId, drawingData])

  const startStroke = (e) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height
    const ctx = canvas.getContext('2d')
    ctx.strokeStyle = penColor
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x, y)
    drawingRef.current = true
  }

  const moveStroke = (e) => {
    if (!drawingRef.current || !canvasRef.current) return
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height
    const ctx = canvas.getContext('2d')
    ctx.lineTo(x, y)
    ctx.stroke()
  }

  const endStroke = () => {
    if (!drawingRef.current || !canvasRef.current) return
    drawingRef.current = false
    setDrawingData(canvasRef.current.toDataURL('image/png'))
  }

  const clearCanvas = () => {
    if (!canvasRef.current) return
    const ctx = canvasRef.current.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height)
    setDrawingData('')
  }

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return [...notes]
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)))
      .filter(n => {
        if (folderFilter === 'Favorites') return n.favorite
        if (folderFilter === 'Day Notes') return Boolean(n.dayNoteDate)
        if (folderFilter !== 'All' && (n.folder || 'Journal') !== folderFilter) return false
        if (!q) return true
        return (
          (n.title || '').toLowerCase().includes(q) ||
          (n.body || '').toLowerCase().includes(q) ||
          (n.tags || []).some(t => t.toLowerCase().includes(q))
        )
      })
  }, [notes, folderFilter, searchQuery])

  const outboundLinks = useMemo(() => extractWikilinks(body), [body])
  const backlinks = useMemo(() => (selectedNote ? findNoteBacklinks(selectedNote, notes) : []), [selectedNote, notes])

  const jumpToWikilink = (targetTitle) => {
    const match = notes.find(n => n.title.toLowerCase() === targetTitle.toLowerCase())
    if (match) {
      openNote(match)
    } else {
      setSelectedId(null)
      setTitle(targetTitle)
      setBody(`Linked from [[${title || 'Previous Note'}]]\n\n`)
      notify(`Started new linked note "${targetTitle}"`)
    }
  }

  return (
    <Page
      title="Notebook"
      subtitle="Folders, tags, [[wikilinks]], backlinks, templates, and freehand sketch canvas."
      actions={
        <div className="row-wrap">
          <button type="button" className="btn soft" onClick={startNew}>New page</button>
          <button type="button" className="btn primary" onClick={saveNote} disabled={!title.trim()}>
            <Plus size={15} aria-hidden="true" /> {selectedNote ? 'Save changes' : 'Save page'}
          </button>
        </div>
      }
    >
      <div className="notebook-layout">
        <aside className="card stack-sm">
          <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search notes & tags…" aria-label="Search notebook" />
          <div className="row-wrap">
            {['All', 'Journal', 'Projects', 'Ideas', 'Favorites', 'Day Notes'].map(f => (
              <button key={f} type="button" className={`soft-chip ${folderFilter === f ? 'active' : ''}`} onClick={() => setFolderFilter(f)}>
                {f}
              </button>
            ))}
          </div>
          <div className="stack-sm">
            {filteredNotes.length ? (
              filteredNotes.map(n => (
                <button
                  key={n.id}
                  type="button"
                  className={`note-link ${selectedId === n.id ? 'active' : ''}`}
                  onClick={() => openNote(n)}
                >
                  <div className="row-between">
                    <b>{n.title}</b>
                    <span className="row-wrap">
                      {n.pinned && <Bookmark size={12} aria-hidden="true" />}
                      {n.favorite && <Star size={12} aria-hidden="true" />}
                    </span>
                  </div>
                  <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                    {n.folder || 'Journal'}{(n.tags || []).length ? ` · #${n.tags.join(' #')}` : ''}
                  </span>
                </button>
              ))
            ) : (
              <p className="muted">No matching notes.</p>
            )}
          </div>
        </aside>

        <section className="card editor">
          <div className="editor-toolbar">
            <SegmentedTabs
              ariaLabel="Note editor mode"
              value={mode}
              onChange={setMode}
              options={['Text', 'Drawing']}
            />
            {mode === 'Text' && (
              <>
                <button type="button" className="btn sm soft" onClick={() => setBody(v => `${v}\n- [ ] `)}>Checklist</button>
                <button type="button" className="btn sm soft" onClick={() => setBody(v => `${v}[[Page Title]]`)}>[[Link]]</button>
                <select
                  aria-label="Insert note template"
                  style={{ width: 'auto', minHeight: 32, padding: '4px 10px' }}
                  value=""
                  onChange={e => {
                    const tpl = NOTE_TEMPLATES[e.target.value]
                    if (tpl) setBody(v => (v ? `${v}\n\n${tpl}` : tpl))
                  }}
                >
                  <option value="">Insert template…</option>
                  {Object.keys(NOTE_TEMPLATES).map(k => <option key={k} value={k}>{k}</option>)}
                </select>
              </>
            )}
            <button
              type="button"
              className={`icon-btn ${pinned ? 'active' : ''}`}
              aria-label="Pin note"
              aria-pressed={pinned}
              onClick={() => setPinned(v => !v)}
            >
              <Bookmark size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`icon-btn ${favorite ? 'active' : ''}`}
              aria-label="Favorite note"
              aria-pressed={favorite}
              onClick={() => setFavorite(v => !v)}
            >
              <Star size={15} aria-hidden="true" />
            </button>
            {selectedNote && (
              <button
                type="button"
                className="icon-btn danger"
                aria-label="Delete note"
                onClick={() => {
                  update('notes', notes.filter(n => n.id !== selectedNote.id))
                  startNew()
                  notify('Note deleted')
                }}
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            )}
          </div>

          <input className="editor-title" value={title} onChange={e => setTitle(e.target.value)} placeholder="Page title" aria-label="Note title" />

          <div className="form-row">
            <label>Folder
              <select value={folder} onChange={e => setFolder(e.target.value)}>
                <option>Journal</option><option>Projects</option><option>Ideas</option>
              </select>
            </label>
            <label>Tags (comma separated)
              <input value={tagsInput} onChange={e => setTagsInput(e.target.value)} placeholder="focus, roadmap" />
            </label>
          </div>

          <TransitionPanel transitionKey={`${selectedId || 'new'}-${mode}`}>
            {mode === 'Text' ? (
              <textarea value={body} onChange={e => setBody(e.target.value)} placeholder="Start writing… use [[Note Title]] to link pages." aria-label="Note content" style={{ minHeight: 240 }} />
            ) : (
              <div className="stack-sm">
                <div className="row-between">
                  <div className="row-wrap">
                    <Edit3 size={15} aria-hidden="true" />
                    {['#121417', '#2f5bff', '#16794c', '#c62828'].map(c => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Pen color ${c}`}
                        onClick={() => setPenColor(c)}
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: '50%',
                          background: c,
                          border: penColor === c ? '2px solid var(--color-accent)' : '1px solid var(--color-border)',
                        }}
                      />
                    ))}
                  </div>
                  <button type="button" className="btn sm soft" onClick={clearCanvas}>Clear sketch</button>
                </div>
                <div className="drawing-canvas-wrap">
                  <canvas
                    ref={canvasRef}
                    width={760}
                    height={280}
                    className="drawing-canvas-el"
                    onPointerDown={startStroke}
                    onPointerMove={moveStroke}
                    onPointerUp={endStroke}
                    onPointerLeave={endStroke}
                  />
                </div>
              </div>
            )}
          </TransitionPanel>

          <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <label className="check-row">
              <input type="checkbox" checked={dayNote} onChange={e => setDayNote(e.target.checked)} />
              <span>Attach as Day note</span>
            </label>
            <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>
              {selectedNote?.updatedAt ? `Last saved ${new Date(selectedNote.updatedAt).toLocaleTimeString()}` : 'Unsaved draft'}
            </span>
          </div>

          {(outboundLinks.length > 0 || backlinks.length > 0) && (
            <div className="card raised stack-sm">
              {outboundLinks.length > 0 && (
                <div className="row-wrap">
                  <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}><Link2 size={12} aria-hidden="true" /> Links:</span>
                  {outboundLinks.map(l => (
                    <button key={l} type="button" className="soft-chip" onClick={() => jumpToWikilink(l)}>
                      [[{l}]]
                    </button>
                  ))}
                </div>
              )}
              {backlinks.length > 0 && (
                <div className="row-wrap">
                  <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>Backlinks:</span>
                  {backlinks.map(b => (
                    <button key={b.id} type="button" className="soft-chip" onClick={() => openNote(b)}>
                      {b.title}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </Page>
  )
}

/* -------------------------------------------------------------------------- */
/* 14. VISION BOARD — Multi-Board Freeform Spatial Canvas + Goal Linking      */
/* -------------------------------------------------------------------------- */
export function Vision() {
  const { store, update, notify } = usePlannerStore()

  const boards = store.visionBoards || [{ id: 'board-1', name: '2026 Focus & Rhythm', theme: 'Soft grid' }]
  const activeBoardId = store.activeBoardId || boards[0].id
  const activeBoard = boards.find(b => b.id === activeBoardId) || boards[0]
  const items = (store.boardItems || []).filter(it => (it.boardId || 'board-1') === activeBoard.id)

  const [selectedId, setSelectedId] = useState(null)
  const [newBoardName, setNewBoardName] = useState('')
  const boardRef = useRef(null)
  const dragRef = useRef(null)

  const selectedItem = items.find(i => i.id === selectedId) || null

  const patchItem = (id, patch) => {
    update('boardItems', (store.boardItems || []).map(x => (x.id === id ? { ...x, ...patch } : x)))
  }

  const addItem = (kind = 'Note') => {
    const newItem = {
      id: uid('vis'),
      boardId: activeBoard.id,
      kind,
      text: kind === 'Sticker' ? '✦ Focus & Calm' : kind === 'Text' ? 'Your guiding phrase' : 'New vision card',
      x: 12 + (items.length * 7) % 58,
      y: 12 + (items.length * 9) % 55,
      width: 210,
      rotation: 0,
      color: kind === 'Sticker' ? 'Cobalt' : 'Surface',
      goalId: '',
    }
    update('boardItems', [...(store.boardItems || []), newItem])
    setSelectedId(newItem.id)
  }

  const onPointerDownItem = (e, item) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'BUTTON' || e.target.tagName === 'SELECT') return
    setSelectedId(item.id)
    const rect = boardRef.current?.getBoundingClientRect()
    if (!rect) return
    dragRef.current = {
      id: item.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: item.x,
      origY: item.y,
      boardW: rect.width,
      boardH: rect.height,
    }
  }

  const onPointerMoveBoard = (e) => {
    if (!dragRef.current) return
    const d = dragRef.current
    const dxPct = ((e.clientX - d.startX) / d.boardW) * 100
    const dyPct = ((e.clientY - d.startY) / d.boardH) * 100
    const nextX = Math.max(2, Math.min(78, d.origX + dxPct))
    const nextY = Math.max(2, Math.min(78, d.origY + dyPct))
    patchItem(d.id, { x: Math.round(nextX), y: Math.round(nextY) })
  }

  const onPointerUpBoard = () => {
    dragRef.current = null
  }

  const createBoard = () => {
    if (!newBoardName.trim()) return
    const nb = { id: uid('board'), name: newBoardName.trim(), theme: 'Soft grid' }
    update('visionBoards', [...boards, nb])
    update('activeBoardId', nb.id)
    setNewBoardName('')
    notify(`Created board "${nb.name}"`)
  }

  const exportBoard = () => {
    const blob = new Blob([JSON.stringify({ board: activeBoard, items }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${activeBoard.name.toLowerCase().replace(/\s+/g, '-')}.json`
    a.click()
    URL.revokeObjectURL(url)
    notify('Board exported as JSON')
  }

  return (
    <Page
      title="Vision board"
      subtitle="Freeform multi-board spatial canvas — drag cards, adjust rotation/tone, and link to active goals."
      actions={
        <div className="row-wrap">
          <select
            aria-label="Select vision board"
            style={{ width: 'auto' }}
            value={activeBoard.id}
            onChange={e => update('activeBoardId', e.target.value)}
          >
            {boards.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select
            aria-label="Canvas theme"
            style={{ width: 'auto' }}
            value={activeBoard.theme}
            onChange={e => update('visionBoards', boards.map(b => (b.id === activeBoard.id ? { ...b, theme: e.target.value } : b)))}
          >
            <option>Soft grid</option><option>Paper</option><option>Night</option><option>Blank</option>
          </select>
          <button type="button" className="btn primary" onClick={() => addItem('Note')}>
            <Plus size={15} aria-hidden="true" /> Add card
          </button>
        </div>
      }
    >
      <div className="stack-md">
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div className="row-wrap">
            {['Note', 'Text', 'Sticker', 'Photo'].map(k => (
              <button key={k} type="button" className="btn sm soft" onClick={() => addItem(k)}>+ {k}</button>
            ))}
            <button type="button" className="btn sm soft" onClick={exportBoard}>Export JSON</button>
          </div>
          <div className="inline-form" style={{ marginBottom: 0, maxWidth: 280 }}>
            <input value={newBoardName} onChange={e => setNewBoardName(e.target.value)} placeholder="New board name" aria-label="New board name" />
            <button type="button" className="btn sm soft" onClick={createBoard}>Create</button>
          </div>
        </div>

        <div
          ref={boardRef}
          className={`board ${activeBoard.theme === 'Blank' ? 'blank' : activeBoard.theme === 'Paper' ? 'paper' : activeBoard.theme === 'Night' ? 'night' : ''}`}
          onPointerMove={onPointerMoveBoard}
          onPointerUp={onPointerUpBoard}
          onPointerLeave={onPointerUpBoard}
        >
          {!items.length && (
            <div style={{ padding: 24 }}>
              <p className="muted">Freeform canvas — click + Note, + Text, or + Sticker above, then drag cards anywhere.</p>
            </div>
          )}
          {items.map(item => {
            const linkedGoal = (store.goals || []).find(g => g.id === item.goalId)
            const toneClass = item.color === 'Cobalt' ? 'tone-cobalt' : item.color === 'Dark' ? 'tone-dark' : item.color === 'Raised' ? 'tone-raised' : ''
            return (
              <div
                key={item.id}
                className={`board-item ${toneClass} ${selectedId === item.id ? 'selected' : ''}`}
                style={{
                  left: `${item.x}%`,
                  top: `${item.y}%`,
                  width: item.width || 210,
                  transform: `rotate(${item.rotation || 0}deg)`,
                }}
                onPointerDown={e => onPointerDownItem(e, item)}
              >
                <div className="row-between">
                  <span style={{ fontSize: 11, opacity: 0.75 }}>{item.kind}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${item.kind}`}
                    style={{ border: 0, background: 'transparent', color: 'inherit', padding: 2 }}
                    onClick={() => update('boardItems', (store.boardItems || []).filter(x => x.id !== item.id))}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  aria-label="Card text"
                  value={item.text}
                  onChange={e => patchItem(item.id, { text: e.target.value })}
                />
                {linkedGoal && (
                  <div style={{ fontSize: 11, opacity: 0.85 }}>
                    Goal: {linkedGoal.title}
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {selectedItem && (
          <div className="card row-wrap" style={{ justifyContent: 'space-between' }}>
            <b>Selected card inspector</b>
            <div className="row-wrap">
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                Tone
                <select value={selectedItem.color || 'Surface'} onChange={e => patchItem(selectedItem.id, { color: e.target.value })} style={{ width: 'auto' }}>
                  <option>Surface</option><option>Raised</option><option>Cobalt</option><option>Dark</option>
                </select>
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                Width
                <input type="number" min="150" max="360" value={selectedItem.width || 210} onChange={e => patchItem(selectedItem.id, { width: Number(e.target.value) })} style={{ width: 84 }} />
              </label>
              <button
                type="button"
                className="btn sm soft"
                onClick={() => patchItem(selectedItem.id, { rotation: ((selectedItem.rotation || 0) + 3) > 9 ? -6 : (selectedItem.rotation || 0) + 3 })}
              >
                <RotateCw size={13} aria-hidden="true" /> Tilt ({selectedItem.rotation || 0}°)
              </button>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                Goal
                <select value={selectedItem.goalId || ''} onChange={e => patchItem(selectedItem.id, { goalId: e.target.value })} style={{ width: 'auto' }}>
                  <option value="">None</option>
                  {(store.goals || []).map(g => <option key={g.id} value={g.id}>{g.title}</option>)}
                </select>
              </label>
            </div>
          </div>
        )}
      </div>
    </Page>
  )
}

/* -------------------------------------------------------------------------- */
/* 15. ASSISTANT — Grounded Cross-Module Intelligence & Memory                */
/* -------------------------------------------------------------------------- */
export function Assistant() {
  const { store, update, applyProposal, notify } = usePlannerStore()

  const conversations = store.conversations || []
  const [activeConvId, setActiveConvId] = useState(conversations.at(-1)?.id || null)
  const activeConv = conversations.find(c => c.id === activeConvId) || { id: uid('chat'), title: 'New session', messages: [] }

  const [message, setMessage] = useState('')
  const [proposal, setProposal] = useState(null)
  const [memoryInput, setMemoryInput] = useState('')

  const send = (overrideText) => {
    const text = (overrideText ?? message).trim()
    if (!text) return

    const res = generateAssistantResponse(text, store, { dateKey: toDateKey() })
    const nextConv = {
      ...activeConv,
      title: activeConv.messages.length ? activeConv.title : text.slice(0, 36),
      messages: [
        ...(activeConv.messages || []),
        { role: 'user', text },
        { role: 'assistant', text: res.reply },
      ],
    }

    setActiveConvId(nextConv.id)
    update('conversations', [...conversations.filter(c => c.id !== nextConv.id), nextConv])
    setProposal(res.proposal)
    if (!overrideText) setMessage('')
  }

  const toggleProposalItem = (itemId) => {
    if (!proposal) return
    setProposal({
      ...proposal,
      items: proposal.items.map(i => (i.id === itemId ? { ...i, selected: i.selected === false } : i)),
    })
  }

  const confirmProposal = () => {
    if (!proposal) return
    const count = applyProposal(proposal)
    if (count > 0) setProposal({ ...proposal, status: 'applied' })
  }

  const addMemory = () => {
    if (!memoryInput.trim()) return
    update('memoryEnabled', true)
    update('memory', [...(store.memory || []), { id: uid('mem'), title: memoryInput.trim(), enabled: true }])
    setMemoryInput('')
    notify('Saved to Assistant memory')
  }

  const prompts = [
    'What matters today?',
    'Find free time',
    'Plan groceries from meals',
    'Check my budgets',
    'Weekly review',
    'Add task Prepare slides tomorrow !high 45m',
  ]

  return (
    <Page title="Assistant" subtitle="Cross-module planner intelligence with transparent action proposals and user-controlled memory.">
      <div className="assistant-layout">
        <aside className="card stack-md">
          <button
            type="button"
            className="btn primary wide"
            onClick={() => {
              const fresh = { id: uid('chat'), title: 'New session', messages: [] }
              update('conversations', [...conversations, fresh])
              setActiveConvId(fresh.id)
              setProposal(null)
            }}
          >
            <Plus size={15} aria-hidden="true" /> New conversation
          </button>

          <div className="stack-sm">
            <b style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>Conversations</b>
            {conversations.length ? (
              [...conversations].reverse().map(c => (
                <button
                  key={c.id}
                  type="button"
                  className={`note-link ${c.id === activeConv.id ? 'active' : ''}`}
                  onClick={() => { setActiveConvId(c.id); setProposal(null) }}
                >
                  <b>{c.title || 'Planner chat'}</b>
                  <span className="muted" style={{ fontSize: 'var(--font-size-xs)' }}>{c.messages?.length || 0} messages</span>
                </button>
              ))
            ) : (
              <p className="muted" style={{ margin: 0 }}>No conversations yet.</p>
            )}
          </div>

          <div className="stack-sm" style={{ borderTop: '1px solid var(--color-border)', paddingTop: 12 }}>
            <div className="row-between">
              <b style={{ fontSize: 'var(--font-size-xs)' }}>Memory ({(store.memory || []).length})</b>
              <label className="check-row" style={{ fontSize: 'var(--font-size-xs)' }}>
                <input type="checkbox" checked={Boolean(store.memoryEnabled)} onChange={e => update('memoryEnabled', e.target.checked)} />
                <span>On</span>
              </label>
            </div>
            <div className="inline-form" style={{ marginBottom: 0 }}>
              <input value={memoryInput} onChange={e => setMemoryInput(e.target.value)} placeholder="Add preference…" aria-label="Memory item" />
              <button type="button" className="btn sm soft" onClick={addMemory}>Save</button>
            </div>
          </div>
        </aside>

        <section className="card chat">
          <div className="chat-log">
            {(activeConv.messages || []).length ? (
              activeConv.messages.map((m, i) => (
                <div className={`chat-message ${m.role}`} key={i}>{m.text}</div>
              ))
            ) : (
              <div className="empty-state">
                <Feather size={26} aria-hidden="true" />
                <h3>Connected Planner Assistant</h3>
                <p>Ask about today&apos;s priorities, open calendar windows, meal-to-grocery diffs, budgets, or use natural language commands. Nothing is modified until you confirm.</p>
              </div>
            )}

            {proposal && (
              <div className="proposal-card" role="region" aria-label="Action proposal">
                <b>Review proposed changes</b>
                <p style={{ margin: 0 }}>{proposal.summary}</p>
                {proposal.items.map(item => (
                  <label className="check-row" key={item.id}>
                    <input
                      type="checkbox"
                      checked={item.selected !== false}
                      disabled={proposal.status === 'applied'}
                      onChange={() => toggleProposalItem(item.id)}
                    />
                    <span>
                      <span className="badge" style={{ marginRight: 6 }}>{item.kind}</span>
                      <b>{item.payload?.title || item.payload?.name}</b>
                    </span>
                  </label>
                ))}
                <div className="dialog-actions">
                  <button
                    type="button"
                    className="btn ghost sm"
                    disabled={proposal.status === 'applied'}
                    onClick={() => setProposal(null)}
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    className="btn accent sm"
                    disabled={proposal.status === 'applied'}
                    onClick={confirmProposal}
                  >
                    {proposal.status === 'applied' ? 'Applied' : 'Confirm & apply'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="row-wrap">
            {prompts.map(p => (
              <button key={p} type="button" className="soft-chip" onClick={() => send(p)}>{p}</button>
            ))}
          </div>

          <div className="chat-input">
            <input
              value={message}
              onChange={e => setMessage(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && send()}
              placeholder="Ask about your planner or type a command…"
              aria-label="Message assistant"
            />
            <button type="button" className="btn primary" onClick={() => send()}>Send</button>
          </div>
        </section>
      </div>
    </Page>
  )
}
