import { statusClass } from "../utils";

// The status word. Plain coloured text by default, or a small tinted pill with pill.
// dot adds a small dot before the plain text.
export default function Risk({ status, dot = false, pill = false }) {
  if (pill) return <span className={`risk-pill ${statusClass(status)}`}>{status}</span>;

  return (
    <span className={`risk ${statusClass(status)}`}>
      {dot && <span className="risk-dot" />}
      {status}
    </span>
  );
}