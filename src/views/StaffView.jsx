import { useEffect, useRef, useState } from "react";
import { api } from "../apiClient.js";
import { BRANCHES, PURPOSE_LABELS } from "../lib/constants.js";
import { dateTime } from "../lib/format.js";
import { Icon } from "../components/Icons.jsx";
import { Button, Field, SnapshotLines, Topbar } from "../components/ui.jsx";
import { StaffAnalyticsPanel } from "../components/StaffAnalyticsPanel.jsx";

const purposeLabel = (purpose) => PURPOSE_LABELS[purpose] ?? purpose ?? "Branch visit";

export function StaffView({ onHome, onSwitch }) {
  const [screen, setScreen] = useState("staffScan");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [pass, setPass] = useState(null);
  const [branch, setBranch] = useState(BRANCHES[0]);
  const [purpose, setPurpose] = useState("loan_inquiry");
  const [verified, setVerified] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraMessage, setCameraMessage] = useState("");
  const videoRef = useRef(null);

  useEffect(() => {
    if (!cameraOn) return undefined;
    let active = true;
    let stream;
    const scan = async () => {
      if (!("BarcodeDetector" in window)) {
        setCameraMessage("Camera scanning is not supported in this browser. Type the 6-character code below instead.");
        setCameraOn(false);
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (!active) return stream.getTracks().forEach((track) => track.stop());
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        setCameraMessage("Hold the QR inside the frame.");
        while (active) {
          const codes = await detector.detect(videoRef.current);
          if (codes[0]?.rawValue) {
            setCode(codes[0].rawValue.trim().toUpperCase());
            setCameraMessage("QR captured. Choose Continue to review the details.");
            setCameraOn(false);
            break;
          }
          await new Promise((resolve) => window.requestAnimationFrame(resolve));
        }
      } catch {
        setCameraMessage("Camera access was unavailable. Type the 6-character code below instead.");
        setCameraOn(false);
      }
    };
    scan();
    return () => {
      active = false;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [cameraOn]);

  function goTo(next) {
    setError("");
    setScreen(next);
    window.scrollTo?.({ top: 0, behavior: "instant" });
  }

  async function lookUp(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const found = await api.getQrPass(code.trim());
      if (found.status === "confirmed") throw new Error("This pass was already confirmed.");
      if (found.status === "expired") throw new Error("This pass expired. Ask the customer for a new one.");
      setPass(found);
      setBranch(found.branch_name);
      setPurpose(found.purpose && PURPOSE_LABELS[found.purpose] ? found.purpose : "loan_inquiry");
      setVerified(false);
      goTo("staffForm");
    } catch (caught) {
      setError(caught.message || "Could not look up that pass.");
    } finally {
      setBusy(false);
    }
  }

  async function confirm(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      setReceipt(await api.confirmQrPass(pass.token, { branch_name: branch, purpose }));
      goTo("staffReceipt");
    } catch (caught) {
      // 409 already confirmed / 410 expired come back with a readable message.
      setError(caught.message || "Could not confirm this pass.");
      if (caught.status === 409 || caught.status === 410) goTo("staffScan");
    } finally {
      setBusy(false);
    }
  }

  async function resetDemo() {
    if (!window.confirm("Reset demo sales, store setup, QR passes, and submissions back to the starting data?")) return;
    setBusy(true);
    setError("");
    try {
      await api.resetDemo();
      setCode("");
      setPass(null);
      setCameraMessage("Demo data reset.");
    } catch (caught) {
      setError(caught.message || "Could not reset demo data.");
    } finally {
      setBusy(false);
    }
  }

  const branches = BRANCHES.includes(pass?.branch_name) || !pass ? BRANCHES : [pass.branch_name, ...BRANCHES];
  const pageTitle = {
    staffScan: "Receive a customer QR",
    staffForm: "Review before confirming",
    staffReceipt: "Visit confirmed",
  }[screen];

  return (
    <div className="alalay-app app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Topbar role="staff" onHome={onHome} />

      <main
        id="main-content"
        className={`main-content main-content--staff ${screen === "staffForm" ? "main-content--staff-wide" : ""}`}
      >
        <div className="page-heading">
          {screen === "staffForm" && (
            <button type="button" className="back-button" onClick={() => goTo("staffScan")} aria-label="Back">
              <Icon name="back" />
            </button>
          )}
          <div>
            <h1>{pageTitle}</h1>
            <p>{BRANCHES[0]}</p>
          </div>
        </div>

        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            <button type="button" aria-label="Dismiss error" onClick={() => setError("")}>
              <Icon name="close" size={17} />
            </button>
          </div>
        )}

        {screen === "staffScan" && (
          <section className="staff-workflow">
            <div className="staff-instruction">
              <div>
                <strong>Scan the customer&apos;s pass</strong>
                <p>Ask them to open their current five-minute QR. You can scan it here or type its 6-character code.</p>
              </div>
            </div>
            <div className="camera-frame">
              {cameraOn ? (
                <video ref={videoRef} playsInline muted aria-label="Live QR camera preview" />
              ) : (
                <div className="camera-placeholder">
                  <Icon name="camera" size={31} />
                  <span>Camera preview</span>
                  <small>Camera access is only used to read the QR.</small>
                </div>
              )}
              {!cameraOn && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setCameraMessage("");
                    setCameraOn(true);
                  }}
                >
                  <Icon name="camera" />
                  Open camera
                </Button>
              )}
            </div>
            {cameraMessage && (
              <p className="helper-note" role="status">
                {cameraMessage}
              </p>
            )}
            <div className="or-divider">
              <span>OR ENTER CODE</span>
            </div>
            <form className="form-stack form-stack--tight" onSubmit={lookUp}>
              <Field
                label="One-time code"
                placeholder="6-character code"
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                maxLength={6}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                style={{ fontFamily: "var(--font-mono)", letterSpacing: "0.2em" }}
                required
              />
              <Button type="submit" className="button--wide" disabled={busy || code.trim().length < 6}>
                {busy ? "Checking pass…" : "Continue to review"}
                <Icon name="arrow" />
              </Button>
            </form>
            <div className="staff-privacy">
              <span className="privacy-lock">
                <Icon name="check" size={13} />
              </span>
              <p>Only owner-approved fields appear. Individual sales are never shown.</p>
            </div>
            <Button variant="text" className="reset-button" onClick={onSwitch} disabled={busy}>
              <Icon name="store" size={17} />
              Switch to Store Owner view
            </Button>
            <Button variant="text" className="reset-button" onClick={resetDemo} disabled={busy}>
              <Icon name="reset" size={17} />
              Reset demo data
            </Button>
          </section>
        )}

        {screen === "staffForm" && pass && (
          <form className="form-stack staff-review" onSubmit={confirm}>
            <div className="staff-review__main">
            <div className="form-intro">
              <span className="form-icon">
                <Icon name="receipt" />
              </span>
              <p>Check these owner-approved details with the person present.</p>
            </div>
            <div className="purpose-banner">
              <span>PASS {pass.token}</span>
              <strong>{pass.period_label}</strong>
              <small>Expires {dateTime(pass.expires_at)}</small>
            </div>

            <StaffAnalyticsPanel pass={pass} />
            </div>
            <div className="staff-review__side">
            <fieldset className="choice-field">
              <legend>Branch</legend>
              <div className="purpose-pills">
                {branches.map((name) => (
                  <button
                    type="button"
                    key={name}
                    className={branch === name ? "is-selected" : ""}
                    onClick={() => setBranch(name)}
                    aria-pressed={branch === name}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="choice-field">
              <legend>Purpose</legend>
              <div className="purpose-pills">
                {Object.entries(PURPOSE_LABELS).map(([value, label]) => (
                  <button
                    type="button"
                    key={value}
                    className={purpose === value ? "is-selected" : ""}
                    onClick={() => setPurpose(value)}
                    aria-pressed={purpose === value}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>

            <label className="attestation">
              <input type="checkbox" checked={verified} onChange={(event) => setVerified(event.target.checked)} />
              <span>
                <strong>I verified the customer&apos;s identity in person.</strong>
                <small>This is a demo attestation only; the app does not verify identity.</small>
              </span>
            </label>
            <Button type="submit" className="button--wide" disabled={busy || !verified}>
              {busy ? "Confirming…" : "Confirm Visit & Send Receipt"}
              <Icon name="check" />
            </Button>
            <Button type="button" variant="text" className="button--wide" onClick={() => goTo("staffScan")}>
              Cancel and scan again
            </Button>
            </div>
          </form>
        )}

        {screen === "staffReceipt" && receipt && (
          <section className="receipt-page">
            <div className="receipt-success">
              <span>
                <Icon name="check" size={26} />
              </span>
              <div>
                <strong>Visit confirmed</strong>
                <p>
                  The {purposeLabel(receipt.purpose).toLowerCase()} visit is recorded and the store owner&apos;s
                  screen updates automatically.
                </p>
              </div>
            </div>
            <div className="confirmation-slip">
              <div className="copy-preview__head">
                <span>BRANCH COPY</span>
                <span>{receipt.branch_name}</span>
              </div>
              <h2>Submission receipt</h2>
              <SnapshotLines snapshot={receipt.summary_snapshot} />
              <div className="preview-line">
                <span>Purpose</span>
                <strong>{purposeLabel(receipt.purpose)}</strong>
              </div>
              <div className="preview-line">
                <span>Received</span>
                <strong>{dateTime(receipt.confirmed_at)}</strong>
              </div>
              <div className="copy-preview__seam" aria-hidden="true">
                {Array.from({ length: 38 }, (_, index) => (
                  <span key={index} />
                ))}
              </div>
              <div className="copy-preview__foot">
                <span>PASS {receipt.token}</span>
                <span>DEMO RECORD</span>
              </div>
            </div>
            <Button
              className="button--wide"
              onClick={() => {
                setCode("");
                setPass(null);
                setReceipt(null);
                goTo("staffScan");
              }}
            >
              Receive another customer
              <Icon name="arrow" />
            </Button>
          </section>
        )}
      </main>

      <footer className="app-footer">
        <span>ALALAY · DEMO EXPERIENCE</span>
      </footer>
    </div>
  );
}
