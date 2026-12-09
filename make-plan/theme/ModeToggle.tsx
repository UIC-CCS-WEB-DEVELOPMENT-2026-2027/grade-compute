import { useEffect, useState } from 'react'

type Mode = 'standard' | 'junior'

// Switches every page between Standard and Junior (see theme.css).
export default function ModeToggle() {
  const [mode, setMode] = useState<Mode>('standard')

  useEffect(() => {
    document.documentElement.dataset.mode = mode
  }, [mode])

  return (
    <div className="mode-toggle" role="group" aria-label="Display mode">
      <button aria-pressed={mode === 'standard'} onClick={() => setMode('standard')}>
        Standard
      </button>
      <button aria-pressed={mode === 'junior'} onClick={() => setMode('junior')}>
        Junior
      </button>
    </div>
  )
}
