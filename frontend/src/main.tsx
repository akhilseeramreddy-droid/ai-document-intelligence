import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import ReactMarkdown from 'react-markdown'
import { api, json, streamAsk, type Doc, type Source } from './api'
import './index.css'

type Msg = { role: string; content: string; sources?: Source[]; warn?: string }
const chatId = localStorage.getItem('chat') ?? crypto.randomUUID()
localStorage.setItem('chat', chatId)
const button = 'rounded bg-teal-800 px-4 py-2 text-white disabled:opacity-40'

function App() {
  const [docs, setDocs] = useState<Doc[]>([])
  const [picked, setPicked] = useState<string[]>([])
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = () => api<Doc[]>('/api/documents').then(setDocs)
  async function run(task: () => Promise<unknown>) {
    setBusy(true); setError('')
    try { await task() } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  useEffect(() => { run(async () => { await load(); setMsgs(await api<Msg[]>(`/api/chats/${chatId}`)) }) }, [])

  const upload = (files: FileList) => run(async () => {
    try {
      for (const file of files) {
        const form = new FormData(); form.append('file', file)
        await api('/api/documents', { method: 'POST', body: form })
      }
    } finally { await load() }
  })

  const patchLast = (f: (m: Msg) => Msg) => setMsgs(all => [...all.slice(0, -1), f(all[all.length - 1])])
  const ask = () => run(async () => {
    setMsgs(m => [...m, { role: 'user', content: question }, { role: 'assistant', content: '' }])
    setQuestion('')
    await streamAsk({ chat_id: chatId, question, doc_ids: picked }, (event, data) => {
      if (event === 'token') patchLast(m => ({ ...m, content: m.content + data }))
      if (event === 'error') setError(data)
      if (event === 'done') patchLast(m => ({ ...m, sources: data.sources,
        warn: data.unsupported || data.invalid.length ? 'Some citations are missing or invalid. Check the documents.' : '' }))
    })
  })

  const analyze = (mode: 'summary' | 'compare') => run(async () => {
    const { result } = await api<{ result: string }>('/api/analyze', json({ mode, doc_ids: picked }))
    setMsgs(m => [...m, { role: 'assistant', content: result }])
  })

  return (
    <div className="mx-auto grid min-h-screen max-w-6xl gap-6 p-4 md:grid-cols-[18rem_1fr]">
      <aside className="space-y-3">
        <h1 className="text-xl font-semibold">Document Intelligence</h1>
        <label className="block rounded border-2 border-dashed border-teal-700 p-4">
          Add PDF files
          <input type="file" accept="application/pdf" multiple disabled={busy} className="mt-2 w-full text-sm"
            onChange={e => e.target.files && upload(e.target.files)} />
        </label>
        {docs.length === 0 && <p>Upload a PDF to start.</p>}
        {docs.map(d => (
          <div key={d.id} className="flex items-start gap-2">
            <label className="flex flex-1 gap-2 break-all">
              <input type="checkbox" checked={picked.includes(d.id)}
                onChange={() => setPicked(p => p.includes(d.id) ? p.filter(x => x !== d.id) : [...p, d.id])} />
              {d.name} ({d.pages} p.)
            </label>
            <button className="text-sm underline" disabled={busy} onClick={() => run(async () => {
              await api(`/api/documents/${d.id}`, { method: 'DELETE' })
              setPicked(p => p.filter(x => x !== d.id)); await load()
            })}>Delete</button>
          </div>
        ))}
        <div className="flex gap-2">
          <button className={button} disabled={busy || picked.length < 1 || picked.length > 4} onClick={() => analyze('summary')}>Summarize</button>
          <button className={button} disabled={busy || picked.length < 2 || picked.length > 4} onClick={() => analyze('compare')}>Compare</button>
        </div>
      </aside>

      <main className="flex flex-col gap-3">
        <div className="flex-1 space-y-4 pb-4">
          {msgs.map((m, i) => (
            <div key={i} className={m.role === 'user' ? 'ml-8 rounded bg-teal-100 p-3 text-black' : ''}>
              {m.role === 'assistant' ? (
              <div className="space-y-3 [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-6 [&_ol]:pl-6 [&_li]:my-1 [&_p]:leading-relaxed [&_a]:underline">
                <ReactMarkdown>{m.content || 'Thinking…'}</ReactMarkdown>
              </div>
              ) : (
                <p className="whitespace-pre-wrap">{m.content}</p>
              )}
              {m.warn && <p className="text-sm text-amber-700">{m.warn}</p>}
              {m.sources?.map(s => (
                <details key={s.n} className="text-sm"><summary>[{s.n}] {s.name}, page {s.page}</summary>
                  <p className="border-l-4 border-teal-700 pl-3">{s.text}</p></details>
              ))}
            </div>
          ))}
        </div>
        {error && <p role="alert" className="text-red-600">{error}</p>}
        <form className="sticky bottom-0 flex gap-2 bg-[Canvas] py-3" onSubmit={e => { e.preventDefault(); ask() }}>
          <input className="min-w-0 flex-1 rounded border px-3" aria-label="Question" value={question} maxLength={1000}
            placeholder={picked.length ? 'Ask about the selected documents' : 'Select a document first'}
            onChange={e => setQuestion(e.target.value)} />
          <button className={button} disabled={busy || !picked.length || question.trim().length < 2}>Ask</button>
        </form>
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
