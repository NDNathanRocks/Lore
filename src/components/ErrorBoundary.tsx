import { Component, type ReactNode } from 'react'

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="app no-nav stack" style={{ paddingTop: 48 }}>
        <h1>Something broke on this screen.</h1>
        <p className="lede">Your stories are safe: they're stored on this device. Reloading usually fixes it.</p>
        <p className="tiny muted">{this.state.error.message}</p>
        <div className="row">
          <button className="btn primary" onClick={() => location.reload()}>
            Reload
          </button>
          <a className="btn ghost" href="/">
            Go home
          </a>
        </div>
      </div>
    )
  }
}
