import React from "react";
import "./SyncStartupScreen.css";

/** Indeterminate loading. Authentication owns timing and retry behavior. */
export default function SyncStartupScreen({ message = "Loading SyncWorks...", showRecovery = false, onRetry, retrying }) {
  return (
    <div className="sw-startup">
      <main className="sw-startup__center">
        <div className="sw-startup__emblem" aria-hidden="true">
          <img src="/brands/syncworks-metallic-s-desktop.webp" alt="" className="sw-startup__logo" />
        </div>
        <div className="sw-startup__brand">SYNC<span>WORKS</span></div>
        <p className="sw-startup__tagline">YOUR WORLD. CONNECTED.</p>
        <div className="sw-startup__progress" role="progressbar" aria-label="Loading SyncWorks"><span /></div>
        <p className="sw-startup__status" role="status" aria-live="polite">
          {showRecovery ? "Connection is taking longer than expected" : message}
        </p>
        {showRecovery && (
          <div className="sw-startup__recovery">
            <p>Your saved sign-in is safe.</p>
            <button type="button" onClick={onRetry} disabled={retrying}>
              {retrying ? "Checking connection…" : "Try connecting again"}
            </button>
          </div>
        )}
      </main>
      <div className="sw-startup__footer">POWERED BY SYNCWORKS</div>
    </div>
  );
}
