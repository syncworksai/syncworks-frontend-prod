// src/components/ProtectedRoute.jsx

import React, {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  Navigate,
  useLocation,
} from "react-router-dom";

import { useAuth } from "../auth/AuthContext";
import GlobalModeBar from "./navigation/GlobalModeBar";
import WorkspaceAppearanceDialog from "./customer/WorkspaceAppearanceDialog";
import EmployeeBusinessRouteGate from "./EmployeeBusinessRouteGate";
import LoadingScreen from "./SyncStartupScreen";

function ReconnectingScreen({ message, onRetry, retrying }) {
  return (
    <main className="sw-recovery-screen">
      <section className="sw-recovery-card">
        <img className="sw-recovery-logo" src="/brands/syncworks-metallic-s-desktop.webp" alt="" />
        <h1>Reconnecting to SyncWorks</h1>
        <p role="status" aria-live="polite">{message || "SyncWorks could not reach the server. Your login has been preserved."}</p>
        <p className="sw-recovery-note">This can happen when your phone resumes from the background, your connection changes, or the server is waking up.</p>
        <button type="button" onClick={onRetry} disabled={retrying} className="sw-recovery-button">{retrying ? "Reconnecting..." : "Try Again"}</button>
        <p className="sw-recovery-note">You will not be signed out unless the server confirms that your saved login is no longer valid.</p>
      </section>
    </main>
  );
}

export default function ProtectedRoute({ children, founderOnly = false }) {
  const location = useLocation();
  const { user, booting, authStatus, authError, hasStoredToken, isAuthenticationUnavailable, retryAuthentication } = useAuth();
  const [retrying, setRetrying] = useState(false);
  const [slowStartup, setSlowStartup] = useState(false);

  useEffect(() => {
    if (user || (!booting && authStatus !== "booting")) {
      setSlowStartup(false);
      return undefined;
    }
    const timeoutId = window.setTimeout(() => setSlowStartup(true), 8000);
    return () => window.clearTimeout(timeoutId);
  }, [user, booting, authStatus]);

  const handleRetry = useCallback(async () => {
    if (retrying) return;
    setRetrying(true);
    try { await retryAuthentication(); } catch { /* AuthContext stores recovery state. */ } finally { setRetrying(false); }
  }, [retryAuthentication, retrying]);

  if (user) {
    if (founderOnly && String(user.email || "").trim().toLowerCase() !== "jacoblord7@outlook.com") return <Navigate to="/customer" replace />;
    return <><GlobalModeBar /><WorkspaceAppearanceDialog key={String(user.id)} /><EmployeeBusinessRouteGate user={user}>{children}</EmployeeBusinessRouteGate></>;
  }

  if (booting || authStatus === "booting") return <LoadingScreen message="Loading SyncWorks..." showRecovery={slowStartup} onRetry={handleRetry} retrying={retrying} />;

  if (hasStoredToken && isAuthenticationUnavailable) {
    return <ReconnectingScreen message={authError} onRetry={handleRetry} retrying={retrying} />;
  }

  if (hasStoredToken && authStatus !== "anonymous") return <LoadingScreen message="Restoring your session..." showRecovery={slowStartup} onRetry={handleRetry} retrying={retrying} />;

  return <Navigate to="/login" replace state={{ from: location.pathname + location.search + location.hash }} />;
}
