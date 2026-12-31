import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  label: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || "Unexpected render error" };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[ErrorBoundary:${this.props.label}]`, error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="card" role="alert" style={{ borderColor: "var(--bad, #f87171)" }}>
          <h3>{this.props.label} encountered a rendering error</h3>
          <pre style={{ whiteSpace: "pre-wrap" }}>{this.state.message}</pre>
          <button
            className="btn sec"
            onClick={() => this.setState({ hasError: false, message: "" })}
          >
            Reset Panel
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
