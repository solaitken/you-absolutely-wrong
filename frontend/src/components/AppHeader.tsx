import './AppHeader.css'

interface AppHeaderProps {
  onClear: () => void
}

export function AppHeader({ onClear }: AppHeaderProps) {
  return (
    <header className="app-header">
      <div className="app-header__brand">
        <img
          alt=""
          aria-hidden="true"
          className="app-header__logo"
          height={64}
          src="/logo-64.png"
          width={64}
        />
        <div className="app-header__copy">
          <h1 className="app-header__title">You Are Absolutely Wrong</h1>
          <p className="app-header__subline">Round 1: Disagree!</p>
        </div>
      </div>

      <button
        aria-label="Clear conversation"
        className="app-header__clear"
        onClick={onClear}
        title="Erase the evidence"
        type="button"
      >
        <span aria-hidden="true">×</span>
      </button>
    </header>
  )
}
