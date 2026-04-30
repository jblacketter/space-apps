/* global React */
// Location panel — address geocoding via Nominatim (OSM) + browser geolocation.
// Persists last location in localStorage so the app opens where you left off.

const LS_KEY = 'earth-view.location';

function loadSavedLocation() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (typeof v.lat === 'number' && typeof v.lon === 'number') return v;
  } catch {}
  return null;
}

function saveLocation(loc) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(loc)); } catch {}
}

// Nominatim usage policy: send a descriptive User-Agent or Referer; we can't
// set User-Agent from the browser, but Referer is set automatically. Keep
// requests at human pace (one per submit).
async function geocode(query) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
  if (!res.ok) throw new Error(`Geocoder returned ${res.status}`);
  const data = await res.json();
  if (!data.length) throw new Error('No match for that address');
  const r = data[0];
  return {
    lat: parseFloat(r.lat),
    lon: parseFloat(r.lon),
    label: r.display_name,
  };
}

function LocationPanel({ location, onChange }) {
  const [input, setInput] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState(null);
  const [open, setOpen] = React.useState(!location);

  const submit = async (e) => {
    e?.preventDefault();
    if (!input.trim() || busy) return;
    setBusy(true); setErr(null);
    try {
      const loc = await geocode(input.trim());
      saveLocation(loc);
      onChange(loc);
      setOpen(false);
    } catch (ex) {
      setErr(ex.message || 'Lookup failed');
    } finally {
      setBusy(false);
    }
  };

  const useGeolocation = () => {
    if (!navigator.geolocation) { setErr('Geolocation not available'); return; }
    setBusy(true); setErr(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          label: 'My location',
        };
        saveLocation(loc);
        onChange(loc);
        setBusy(false);
        setOpen(false);
      },
      (e) => { setErr(e.message || 'Could not get location'); setBusy(false); },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  return (
    <div className="ev-loc">
      <button
        className="ev-loc-chip"
        onClick={() => setOpen((v) => !v)}
        title="Change location"
      >
        <span className="ev-loc-pin">⌖</span>
        <span className="ev-loc-label">
          {location ? location.label : 'Set your location'}
        </span>
      </button>

      {open && (
        <form className="ev-loc-pop" onSubmit={submit}>
          <input
            className="ev-loc-input"
            type="text"
            placeholder="Address, city, or landmark"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            autoFocus
          />
          <div className="ev-loc-row">
            <button type="submit" className="ev-loc-btn" disabled={busy || !input.trim()}>
              {busy ? '…' : 'Look up'}
            </button>
            <button type="button" className="ev-loc-btn ghost" onClick={useGeolocation} disabled={busy}>
              Use my location
            </button>
          </div>
          {err && <div className="ev-loc-err">{err}</div>}
          <div className="ev-loc-hint">
            Geocoding by OpenStreetMap. Coordinates stay in your browser.
          </div>
        </form>
      )}
    </div>
  );
}

window.LocationPanel = LocationPanel;
window.loadSavedLocation = loadSavedLocation;
