import { useEffect, useState, type ComponentType } from 'react'
import App from '../App'

// The page picker at the bottom right: the original app, or any v2 page.
// It finds every file in src/v2/pages by itself, so nothing else needs editing.
type PageModule = { default: ComponentType; pageName?: string }
const modules = import.meta.glob<PageModule>('./pages/*.tsx', { eager: true })
const pages = Object.entries(modules).map(([path, module]) => {
  const file = path.replace('./pages/', '').replace('.tsx', '')
  return { file, name: module.pageName ?? file, Page: module.default }
})

const readHash = () => decodeURIComponent(window.location.hash.slice(1))

export default function Preview() {
  const [file, setFile] = useState(readHash)

  useEffect(() => {
    const update = () => setFile(readHash())
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  const page = pages.find((item) => item.file === file)

  return (
    <>
      {page ? <page.Page /> : file ? <NotMade file={file} /> : <App />}
      <select
        aria-label="Page to preview"
        value={page ? file : ''}
        onChange={(event) => (window.location.hash = event.target.value)}
        style={{ position: 'fixed', right: 16, bottom: 84, zIndex: 60, minHeight: 48, maxWidth: 260, border: '1px solid var(--line)', borderRadius: 12, background: 'var(--white)', padding: '0 12px', fontSize: 14 }}
      >
        <option value="">{file && !page ? 'Choose a page' : 'Original pages'}</option>
        {pages.map((item) => (
          <option key={item.file} value={item.file}>{item.name}</option>
        ))}
      </select>
    </>
  )
}

function NotMade({ file }: { file: string }) {
  return (
    <div style={{ display: 'grid', minHeight: '100vh', placeItems: 'center', textAlign: 'center' }}>
      <div>
        <h2 style={{ fontSize: 24 }}>{file} isn't made yet</h2>
        <button className="primary-button" style={{ marginTop: 16 }} onClick={() => window.history.back()}>Go back</button>
      </div>
    </div>
  )
}
