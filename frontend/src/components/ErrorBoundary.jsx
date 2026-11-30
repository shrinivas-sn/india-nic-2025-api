import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="container page-shell">
          <div className="panel">
            <h1>Portal view failed to render</h1>
            <p className="muted">An unexpected rendering error occurred. Reload the page or return to Explorer to continue.</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
