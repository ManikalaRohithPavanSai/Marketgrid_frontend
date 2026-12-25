import { Component } from 'react';
import { ShieldAlert, RotateCcw } from 'lucide-react';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    // Intentionally suppress raw stack traces / secrets from user-facing UI
  }

  handleReload = () => {
    this.setState({ hasError: false });
    window.location.assign('/');
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="auth-shell">
          <div className="glass-panel glass-card-pad" style={{ maxWidth: 460, textAlign: 'center', display: 'grid', gap: '1rem', justifyItems: 'center' }}>
            <div className="stat-icon" style={{ width: 52, height: 52 }}>
              <ShieldAlert size={26} color="#ff8aa1" />
            </div>
            <h2>Something went wrong</h2>
            <p className="small text-secondary">
              An unexpected error occurred while rendering this view. No sensitive data was exposed.
            </p>
            <button type="button" className="btn btn--primary" onClick={this.handleReload}>
              <RotateCcw size={16} />
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
