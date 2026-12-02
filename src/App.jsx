import { useState } from "react";
import { api } from "./apiClient.js";
import { LandingPage } from "./components/LandingPage.jsx";
import { OwnerView } from "./views/OwnerView.jsx";
import { StaffView } from "./views/StaffView.jsx";

const DEMO_PIN = "1234";

function App() {
  const [view, setView] = useState("landing");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function launch(role) {
    setBusy(true);
    setError("");
    try {
      await api.authDemo(role, DEMO_PIN);
      setView(role);
      window.scrollTo?.({ top: 0, behavior: "instant" });
    } catch (caught) {
      setError(caught.message || "Could not open the demo. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const goHome = () => {
    setView("landing");
    window.scrollTo?.({ top: 0, behavior: "instant" });
  };

  if (view === "owner") return <OwnerView onHome={goHome} onSwitch={() => launch("staff")} />;
  if (view === "staff") return <StaffView onHome={goHome} onSwitch={() => launch("owner")} />;

  return (
    <LandingPage
      activeUser={null}
      busy={busy}
      error={error}
      onLaunchOwner={() => launch("owner")}
      onLaunchStaff={() => launch("staff")}
      onOpenLogin={() => launch("owner")}
      onResume={() => {}}
    />
  );
}

export default App;
