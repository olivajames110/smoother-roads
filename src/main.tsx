import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "./styles.css";
import { App } from "./App";
import { Admin } from "./components/Admin";
import { BetaRequests } from "./components/BetaRequests";
import { BetaSignup } from "./components/BetaSignup";
import { Reports } from "./components/Reports";
import { isBetaPath, isBetaRequestsPath, isReportsPath } from "./lib/slug";

// The vote page (components/NextVote.tsx, ?vote) is switched off for now
const page = new URLSearchParams(location.search);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {isBetaPath() ? (
      <BetaSignup />
    ) : isBetaRequestsPath() ? (
      <BetaRequests />
    ) : page.has("reports") || isReportsPath() ? (
      <Reports />
    ) : page.has("admin") ? (
      <Admin />
    ) : (
      <App />
    )}
  </StrictMode>,
);
