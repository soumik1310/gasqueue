import "./briefing.css";

const UNAVAILABLE = "The AI briefing is not available right now. Please try again in a little while.";

// The daily briefing. It starts as a button; the briefing is only written when asked for.
export default function BriefingCard({ data, loading, failed, onGet }) {
  if (!data) {
    return (
      <section className="briefing">
        <div className="briefing-body">
          <div className="briefing-title">Daily briefing</div>
          <p className="briefing-sub">
            {failed ? UNAVAILABLE : "A short summary of what needs doing today."}
          </p>
        </div>
        <button className="btn btn-dark" disabled={loading} onClick={onGet}>
          {loading ? "Writing..." : failed ? "Try again" : "Get AI briefing"}
        </button>
      </section>
    );
  }

  return (
    <section className="briefing">
      <div className="briefing-body">
        <div className="briefing-title">
          Daily briefing
          <span className="briefing-tag">{data.source === "ai" ? "AI" : "Auto"}</span>
        </div>
        <p className="briefing-text">{data.text}</p>
        {failed && (
          <p className="briefing-sub">
            Could not refresh the briefing right now. This is the last one.
          </p>
        )}
      </div>
      <div className="briefing-actions">
        <button className="link-btn" disabled={loading} onClick={onGet}>
          {loading ? "Writing..." : "Refresh"}
        </button>
      </div>
    </section>
  );
}