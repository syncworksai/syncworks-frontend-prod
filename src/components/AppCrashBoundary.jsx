import React from "react";
import "./SyncStartupScreen.css";

export default class AppCrashBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null, resetting: false };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("SyncWorks app shell error", error, info);
  }

  async resetShell() {
    this.setState({ resetting: true });
    try {
      if ("serviceWorker" in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((registration) => registration.unregister()));
      }
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
    } catch {
      // Recovery must continue even if browser cache APIs are unavailable.
    }
    window.location.replace(`/login?recover=${Date.now()}`);
  }

  render() {
    if (!this.state.error) return this.props.children;

    const message = String(this.state.error?.message || this.state.error || "Unknown app error");
    return (
      <main className="sw-recovery-screen">
        <section className="sw-recovery-card">
          <img className="sw-recovery-logo" src="/brands/syncworks-metallic-s-desktop.webp" alt="" />
          <p className="sw-recovery-note">SyncWorks recovery</p>
          <h1>The app shell hit an error.</h1>
          <p>Your account is still intact. Reset the web-app shell and reopen the secure login.</p>
          <div className="sw-recovery-error">{message}</div>
          <button type="button" onClick={() => this.resetShell()} disabled={this.state.resetting} className="sw-recovery-button">
            {this.state.resetting ? "Resetting…" : "Reset app shell"}
          </button>
        </section>
      </main>
    );
  }
}
