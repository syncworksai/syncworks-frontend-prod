// src/pages/CustomerNewRequest.jsx
import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import UniversalTicketCreator from "../components/requests/new-request/UniversalTicketCreator";
import { readWorkspaceAppearance } from "../components/customer/CustomerWorkspace";
import { MARKETPLACE_MODES } from "../components/requests/new-request/requestMarketplaceCatalog";

export default function CustomerNewRequest({ embedded = false } = {}) {
  const navigate = useNavigate();
  const [appearance, setAppearance] = useState(readWorkspaceAppearance);
  useEffect(() => {
    const sync = () => setAppearance(readWorkspaceAppearance());
    window.addEventListener("sw:workspace-appearance",sync);
    window.addEventListener("storage",sync);
    if (!embedded) {
      document.documentElement.classList.add("sw-new-request-viewport-locked");
      document.body.classList.add("sw-new-request-viewport-locked");
    }
    return () => {
      window.removeEventListener("sw:workspace-appearance",sync);
      window.removeEventListener("storage",sync);
      if (!embedded) {
        document.documentElement.classList.remove("sw-new-request-viewport-locked");
        document.body.classList.remove("sw-new-request-viewport-locked");
      }
    };
  }, [embedded]);
  const location = useLocation();
  const requestPrefill = location.state?.requestPrefill || {};
  const hint=location.state?.rideProviderHint;
  const rideProviderHint=new URLSearchParams(location.search).get("intent")==="ride"&&Number.isSafeInteger(hint)&&hint>0?hint:null;
  const jarvisDetails = typeof location.state?.jarvisDescription === "string" ? location.state.jarvisDescription.slice(0, 3000) : "";

  function handleCreated({ id }) {
    window.setTimeout(() => {
      if (id) {
        navigate(`/tickets/${id}?return=${encodeURIComponent("/customer/tickets")}`);
      } else {
        navigate("/customer/tickets");
      }
    }, 700);
  }

  return (
    <div className={`sw-new-request-page${embedded ? " sw-concierge-embedded-request" : ""}`} data-theme={appearance.theme} data-motion={appearance.motion ? "on" : "off"}>
      <UniversalTicketCreator
        mode={MARKETPLACE_MODES.CUSTOMER_MARKETPLACE}
        initialDetails={jarvisDetails || requestPrefill.details || ""}
        initialSearchQuery={requestPrefill.serviceQuery || ""}
        rideProviderHint={rideProviderHint}
        initialPriority={requestPrefill.priority || ""}
        initialZip={requestPrefill.zip || ""}
        title="New Request"
        onOpenAvailability={({ selectedService, serviceZip, fullServiceAddress } = {}) => navigate("/customer/marketplace", {state: {requestPrefill: {categoryId: selectedService?.categoryId || "",serviceQuery: selectedService?.label || "",zip: serviceZip || "",address: fullServiceAddress || ""}}})}
        onListBusiness={() => navigate("/onboarding/business")}
        subtitle="Search the local marketplace. SyncWorks turns every request into a trackable ticket behind the scenes."
        onCreated={handleCreated}
        onCancel={() => navigate("/customer")}
      />
    </div>
  );
}
