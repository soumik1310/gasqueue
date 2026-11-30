import { useEffect, useMemo } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Polyline,
  Popup,
  Tooltip,
  useMap,
} from "react-leaflet";
import Risk from "./Risk";
import { dueText } from "../due";
import { formatDate } from "../utils";

const DEFAULT_CENTER = [26.9124, 75.7873]; // Jaipur

const COLORS = {
  Overdue: "#dc2626",
  Urgent: "#ea580c",
  "Due Soon": "#d97706",
  Safe: "#16a34a",
  "No data": "#94a3b8",
};

// The map reads "center" only once, so this moves it when the depot changes
function Recenter({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], map.getZoom());
  }, [lat, lng, map]);
  return null;
}

// Zooms the map so the whole route is visible
function FitBounds({ points }) {
  const map = useMap();
  useEffect(() => {
    if (points && points.length > 1) map.fitBounds(points, { padding: [40, 40] });
  }, [points, map]);
  return null;
}

// Zooms in on one household (used by "View on map")
function FlyTo({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], 16);
  }, [lat, lng, map]);
  return null;
}

// The card that opens when a marker is clicked.
// "s" is a plain object: { name, area, status, daysLeft, runoutDate, people, cylinderType, sequence? }
function InfoPopup({ s, done, busy, onMarkDelivered }) {
  return (
    <Popup>
      <div className="map-pop">
        <div className="map-pop-name">
          {s.sequence ? `${s.sequence}. ` : ""}
          {s.name}
        </div>
        <div className="map-pop-area">{s.area || "No area"}</div>
        <div className="map-pop-row">
          <Risk status={s.status} pill />
        </div>
        <div className="map-pop-row">
          {dueText(s.daysLeft)}
          {s.runoutDate ? ` · ${formatDate(s.runoutDate)}` : ""}
        </div>
        <div className="map-pop-row">
          {s.people} people · {s.cylinderType === "commercial_19kg" ? "Commercial 19 kg" : "Domestic 14.2 kg"}
        </div>

        {onMarkDelivered &&
          (done ? (
            <div className="map-pop-done">✓ Delivered today</div>
          ) : (
            <button
              className="btn btn-dark map-pop-btn"
              disabled={busy}
              onClick={() => onMarkDelivered(s)}
            >
              Mark delivered
            </button>
          ))}
      </div>
    </Popup>
  );
}

export default function MapView({
  depot,
  households = [],
  route = null,
  focusId = null,
  doneIds = [], // route stops already delivered today
  onMarkDelivered = null, // (stop) => void, only passed on the Routes page
  busy = false,
}) {
  const center = depot ? [depot.lat, depot.lng] : DEFAULT_CENTER;

  // the household to zoom to, if focusId matches one
  const focused = focusId ? households.find((h) => h._id === focusId) : null;

  // depot -> stops in order -> depot, as a list of [lat, lng]
  const path = useMemo(() => {
    if (!route || route.stops.length === 0) return null;
    const d = [route.depot.lat, route.depot.lng];
    return [d, ...route.stops.map((s) => [s.lat, s.lng]), d];
  }, [route]);

  return (
    <div className="map-wrap map-dark">
      <MapContainer center={center} zoom={12} scrollWheelZoom>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | Routing: OSRM'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Recenter lat={center[0]} lng={center[1]} />
        <FitBounds points={path} />
        {/* must come after Recenter so its zoom wins */}
        {focused && <FlyTo lat={focused.location.lat} lng={focused.location.lng} />}

        {path ? (
          <>
            <Polyline
              positions={path}
              pathOptions={{ color: "#60a5fa", weight: 3, dashArray: "6 6" }}
            />
            {route.stops.map((s) => (
              <CircleMarker
                key={s.id}
                center={[s.lat, s.lng]}
                radius={13}
                pathOptions={{ color: "#fff", weight: 2, fillColor: COLORS[s.status], fillOpacity: 1 }}
              >
                <Tooltip permanent direction="center" className="seq-tip">
                  {s.sequence}
                </Tooltip>
                <InfoPopup
                  s={s}
                  done={doneIds.includes(s.id)}
                  busy={busy}
                  onMarkDelivered={onMarkDelivered}
                />
              </CircleMarker>
            ))}
          </>
        ) : (
          households.map((h) => {
            const isFocus = h._id === focusId;
            return (
              <CircleMarker
                // key changes for the focused marker so its tooltip re-mounts as permanent
                key={isFocus ? `${h._id}-focus` : h._id}
                center={[h.location.lat, h.location.lng]}
                radius={isFocus ? 12 : 8}
                pathOptions={{
                  color: isFocus ? "#111827" : "#fff",
                  weight: isFocus ? 3 : 1.5,
                  fillColor: COLORS[h.prediction.status],
                  fillOpacity: 1,
                }}
              >
                <Tooltip permanent={isFocus}>
                  {h.name} · {h.prediction.status}
                </Tooltip>
                <InfoPopup
                  s={{
                    name: h.name,
                    area: h.area,
                    status: h.prediction.status,
                    daysLeft: h.prediction.daysLeft,
                    runoutDate: h.prediction.runoutDate,
                    people: h.people,
                    cylinderType: h.cylinderType,
                  }}
                />
              </CircleMarker>
            );
          })
        )}

        {depot && (
          <CircleMarker
            center={[depot.lat, depot.lng]}
            radius={10}
            pathOptions={{ color: "#fff", weight: 2, fillColor: "#7c3aed", fillOpacity: 1 }}
          >
            <Tooltip>Depot</Tooltip>
          </CircleMarker>
        )}
      </MapContainer>
    </div>
  );
}