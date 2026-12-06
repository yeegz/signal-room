import { Component, type ReactNode } from 'react';

/**
 * Keeps one broken piece from blanking the whole game. A pop-up that throws closes itself and says so;
 * a 3D stage that throws (or whose GPU context is lost) falls back to the given still.
 */
export class Guard extends Component<{ children: ReactNode; fallback: (reset: () => void) => ReactNode; name: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err: unknown) { console.error(`[${this.props.name}]`, err); }
  reset = () => this.setState({ failed: false });
  render() { return this.state.failed ? this.props.fallback(this.reset) : this.props.children; }
}
