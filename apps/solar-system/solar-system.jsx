/* global React, ReactDOM, PLANETS, SUN */
const { useState, useEffect, useRef, useMemo, useCallback } = React;

// ============================================================================
// SCALE CONSTANTS
// ============================================================================
// We map AU to SVG units. Pluto at 39.48 AU sits at radius 950 (at default zoom).
const AU_TO_PX = 24; // base scale: 1 AU = 24 px
const SVG_VIEW = 2400; // viewbox is -1200..1200
const SVG_HALF = SVG_VIEW / 2;

// Planet sizes — true-scale relative, but with a floor so tiny planets stay clickable.
// Jupiter is the reference at radius 14 (in viewbox units).
const SIZE_REF = 14;
const JUPITER_DIAM = 142_984;
const planetRadius = (km) => Math.max(1.6, (km / JUPITER_DIAM) * SIZE_REF);

// ============================================================================
// PRESETS — quick framings the user can jump to
// ============================================================================
const PRESETS = [
  { id: 'all', label: 'Full system', auExtent: 42 },
  { id: 'inner', label: 'Inner planets', auExtent: 1.8 },
  { id: 'outer', label: 'Outer planets', auExtent: 42 },
];

// ============================================================================
// FORMATTERS
// ============================================================================
const fmtKm = (km) => {
  if (km >= 1e9) return (km / 1e9).toFixed(2) + ' billion km';
  if (km >= 1e6) return (km / 1e6).toFixed(2) + ' million km';
  return km.toLocaleString() + ' km';
};
const fmtAU = (au) => au.toFixed(3) + ' AU';
const fmtPeriod = (yr, d) => {
  if (yr < 1) return d.toFixed(1) + ' Earth days';
  if (yr < 10) return yr.toFixed(2) + ' Earth years (' + Math.round(d).toLocaleString() + ' days)';
  return yr.toFixed(1) + ' Earth years';
};
const fmtLightTime = (km) => {
  const seconds = (km * 1000) / 299_792_458;
  if (seconds < 60) return seconds.toFixed(1) + ' s';
  if (seconds < 3600) return (seconds / 60).toFixed(1) + ' min';
  return (seconds / 3600).toFixed(2) + ' h';
};

// ============================================================================
// ORBIT POSITION
// ============================================================================
// ──────────────────────────────────────────────────────────────────────────
// Time + epoch model
// ──────────────────────────────────────────────────────────────────────────
// `time` is years since J2000.0 (2000-01-01 12:00:00 TT). At time=0, planets
// sit at their actual J2000 positions, computed from real mean anomalies
// derived from the J2000 mean longitudes and longitudes of perihelion.
//
// Mean anomaly M = L - ϖ  (mean longitude minus longitude of perihelion).
// We rotate all orbits by their argument of perihelion (PERIHELION_DEG) so
// that the planet's position from the focus is correctly oriented.
//
// Source: NASA JPL approximate planetary positions (J2000 epoch).
const J2000_MEAN_ANOMALY_DEG = {
  mercury: 174.796,
  venus:   50.115,
  earth:  357.529,
  mars:    19.412,
  jupiter: 19.650,
  saturn: 317.020,
  uranus: 142.238,
  neptune:259.880,
  pluto:   14.882,
};

const J2000_EPOCH_MS = Date.UTC(2000, 0, 1, 12, 0, 0); // 2000-01-01 12:00 UTC ≈ J2000
const yearsSinceJ2000 = (date = new Date()) =>
  (date.getTime() - J2000_EPOCH_MS) / (365.25 * 24 * 3600 * 1000);

// Convert simulation time (years since J2000) to a calendar-year string.
const fmtCalendarYear = (yearsFromJ2000) => {
  const y = 2000 + yearsFromJ2000;
  if (y >= 0) return `${Math.floor(y)} CE`;
  return `${Math.floor(-y) + 1} BCE`;
};

// Project a 3D point (x, y, z) to 2D using camera tilt (degrees from top-down).
// At tilt=0, looking straight down: (x, y, z) -> (x, y).
// At tilt=90, edge-on: (x, y, z) -> (x, -z).
const project3D = (x, y, z, tiltDeg) => {
  const a = (tiltDeg * Math.PI) / 180;
  const cosA = Math.cos(a), sinA = Math.sin(a);
  return {
    x,
    y: y * cosA - z * sinA,
    depth: y * sinA + z * cosA, // larger = further from camera (back)
  };
};

const planetPosition3D = (planet, time, tiltDeg) => {
  // Mean anomaly at time t: M0 + (2π / P) · t, where M0 is J2000 mean anomaly.
  const M0 = ((J2000_MEAN_ANOMALY_DEG[planet.id] || 0) * Math.PI) / 180;
  const angle = M0 + (time / planet.periodYears) * Math.PI * 2;
  const a = planet.au * AU_TO_PX;                        // semi-major axis
  const e = planet.eccentricity || 0;
  const b = a * Math.sqrt(1 - e * e);                    // semi-minor axis
  const c = a * e;                                       // focus offset
  // Argument of perihelion — deterministic per planet so orbits aren't co-aligned.
  // (Approximate: we don't model true longitude of perihelion, just rotate orbits realistically apart.)
  const omega = ((PERIHELION_DEG[planet.id] || 0) * Math.PI) / 180;
  const cosW = Math.cos(omega), sinW = Math.sin(omega);
  // Position in orbit-plane coords with sun at origin: (a*cos - c, b*sin), then rotate by omega.
  const ox = a * Math.cos(angle) - c;
  const oy = b * Math.sin(angle);
  const x0 = ox * cosW - oy * sinW;
  const y0_flat = ox * sinW + oy * cosW;
  // Inclination tilt around X-axis:
  const inc = ((planet.inclination || 0) * Math.PI) / 180;
  const y3d = y0_flat * Math.cos(inc);
  const z3d = y0_flat * Math.sin(inc);
  const proj = project3D(x0, y3d, z3d, tiltDeg);
  return { x: proj.x, y: proj.y, depth: proj.depth, x3d: x0, y3d, z3d };
};

// Argument of perihelion (degrees) — real values, so each ellipse is oriented correctly relative to others.
const PERIHELION_DEG = {
  mercury: 77.5,
  venus: 131.5,
  earth: 102.9,
  mars: 336.0,
  jupiter: 14.7,
  saturn: 92.4,
  uranus: 170.0,
  neptune: 44.9,
  pluto: 224.0,
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================
function SolarSystem({ variant = 'nasa' }) {
  // ---------------- state ----------------
  const [time, setTime] = useState(0); // years
  const [speed, setSpeed] = useState(0); // years per real second; 0 = paused
  const [selected, setSelected] = useState(null); // planet id or 'sun'
  const [view, setView] = useState({ cx: 0, cy: 0, extent: 42 }); // AU
  const [hovered, setHovered] = useState(null);
  const [tilt3d, setTilt3d] = useState(0); // degrees, 0 = top-down, max ~65
  const [showLabels, setShowLabels] = useState(true);
  const [showRuler, setShowRuler] = useState(false);
  const [showBelts, setShowBelts] = useState(true);
  const [showStarfield, setShowStarfield] = useState(true);
  const [rulerEnd, setRulerEnd] = useState(null); // {x,y} in AU coords
  const [rulerStart, setRulerStart] = useState({ x: 0, y: 0 }); // sun by default
  const [draggingRuler, setDraggingRuler] = useState(null); // 'start' | 'end' | null

  const svgRef = useRef(null);
  const animRef = useRef(null);

  // ---------------- animation ----------------
  useEffect(() => {
    if (speed === 0) return;
    let last = performance.now();
    const tick = (now) => {
      const dt = (now - last) / 1000;
      last = now;
      setTime((t) => t + dt * speed);
      animRef.current = requestAnimationFrame(tick);
    };
    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, [speed]);

  // ---------------- view animation (smooth zoom on select) ----------------
  const targetView = useRef(view);
  const animatingView = useRef(false);
  useEffect(() => {
    targetView.current = view;
  }, [view]);

  const animateTo = useCallback((next) => {
    const start = { ...view };
    const end = { ...next };
    const duration = 900;
    const t0 = performance.now();
    if (animatingView.current) cancelAnimationFrame(animatingView.current);
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const step = (now) => {
      const t = Math.min(1, (now - t0) / duration);
      const e = ease(t);
      setView({
        cx: start.cx + (end.cx - start.cx) * e,
        cy: start.cy + (end.cy - start.cy) * e,
        extent: start.extent + (end.extent - start.extent) * e,
      });
      if (t < 1) animatingView.current = requestAnimationFrame(step);
      else animatingView.current = false;
    };
    animatingView.current = requestAnimationFrame(step);
  }, [view]);

  // ---------------- selection ----------------
  const selectPlanet = useCallback((id) => {
    setSelected(id);
    if (id === 'sun' || id === null) {
      animateTo({ cx: 0, cy: 0, extent: 42 });
      return;
    }
    const planet = PLANETS.find((p) => p.id === id);
    if (!planet) return;
    const pos = planetPosition3D(planet, time, tilt3d);
    const auX = pos.x / AU_TO_PX;
    const auY = pos.y / AU_TO_PX;
    // zoom extent: enough to comfortably see the planet's orbit-arc context
    const extent = Math.max(planet.au * 0.6, 0.5);
    animateTo({ cx: auX, cy: auY, extent });
  }, [time, animateTo]);

  const goPreset = (preset) => {
    setSelected(null);
    animateTo({ cx: 0, cy: 0, extent: preset.auExtent });
  };

  // ---------------- viewBox math ----------------
  const viewBox = useMemo(() => {
    const half = view.extent * AU_TO_PX;
    return `${view.cx * AU_TO_PX - half} ${view.cy * AU_TO_PX - half} ${half * 2} ${half * 2}`;
  }, [view]);

  // zoom factor relative to default — used to keep planet labels readable
  const zoomFactor = 42 / view.extent;
  // Measure actual SVG screen size so labels can target real screen pixels.
  const [svgPxHeight, setSvgPxHeight] = useState(900);
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const measure = () => {
      const rect = svg.getBoundingClientRect();
      // viewBox is square: extent*2 by extent*2. Use the smaller dim of the rendered svg
      // since preserveAspectRatio="xMidYMid meet" fits the smaller dim.
      setSvgPxHeight(Math.min(rect.width, rect.height) || 900);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(svg);
    return () => ro.disconnect();
  }, []);
  // pxScale: SVG units per screen pixel at current zoom.
  const pxScale = (view.extent * 2 * AU_TO_PX) / svgPxHeight;

  // ---------------- pan / zoom (mouse wheel + drag) ----------------
  // Use refs to access fresh state inside listeners without re-binding effect.
  const viewRef = useRef(view);
  useEffect(() => { viewRef.current = view; }, [view]);
  const selectPlanetRef = useRef(selectPlanet);
  useEffect(() => { selectPlanetRef.current = selectPlanet; }, [selectPlanet]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    let isPotentialPan = false;
    let didPan = false;
    let panStart = null;
    let pendingPlanetClick = null;

    const DRAG_THRESHOLD_PX = 4;

    const onWheel = (e) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.18 : 1 / 1.18;
      setView((v) => ({
        ...v,
        extent: Math.max(0.05, Math.min(80, v.extent * factor)),
      }));
    };
    const onMouseDown = (e) => {
      if (e.button !== 0) return;
      if (e.target.closest('[data-ruler-handle]')) return;
      // Cancel any in-progress view animation so the user takes control immediately
      if (animatingView.current) {
        cancelAnimationFrame(animatingView.current);
        animatingView.current = false;
      }
      const v = viewRef.current;
      const hitTarget = e.target.closest('[data-hit]');
      pendingPlanetClick = hitTarget ? hitTarget.getAttribute('data-planet-id') : null;
      isPotentialPan = true;
      didPan = false;
      panStart = { x: e.clientX, y: e.clientY, cx: v.cx, cy: v.cy };
    };
    const onMouseMove = (e) => {
      if (!isPotentialPan || !panStart) return;
      const dx = e.clientX - panStart.x;
      const dy = e.clientY - panStart.y;
      if (!didPan && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      didPan = true;
      const rect = svg.getBoundingClientRect();
      const v = viewRef.current;
      const auPerPx = (v.extent * 2) / Math.min(rect.width, rect.height);
      setView({
        ...v,
        cx: panStart.cx - dx * auPerPx,
        cy: panStart.cy - dy * auPerPx,
      });
    };
    const onMouseUp = (e) => {
      if (isPotentialPan && !didPan && pendingPlanetClick) {
        selectPlanetRef.current(pendingPlanetClick);
      }
      isPotentialPan = false;
      didPan = false;
      panStart = null;
      pendingPlanetClick = null;
    };

    svg.addEventListener('wheel', onWheel, { passive: false });
    svg.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      svg.removeEventListener('wheel', onWheel);
      svg.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []); // mount once — refs keep state fresh

  // ---------------- ruler interaction ----------------
  const svgPointToAU = useCallback((clientX, clientY) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const fx = (clientX - rect.left) / rect.width;
    const fy = (clientY - rect.top) / rect.height;
    const half = view.extent;
    return {
      x: view.cx - half + fx * half * 2,
      y: view.cy - half + fy * half * 2,
    };
  }, [view]);

  useEffect(() => {
    if (!draggingRuler) return;
    const onMove = (e) => {
      const pos = svgPointToAU(e.clientX, e.clientY);
      if (draggingRuler === 'start') setRulerStart(pos);
      else setRulerEnd(pos);
    };
    const onUp = () => setDraggingRuler(null);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [draggingRuler, svgPointToAU]);

  const handleSvgClick = (e) => {
    if (!showRuler) return;
    if (e.target.closest('[data-hit]')) return;
    if (e.target.closest('[data-ruler-handle]')) return;
    const pos = svgPointToAU(e.clientX, e.clientY);
    if (!rulerEnd) {
      setRulerEnd(pos);
    }
  };

  // expose for tweaks
  useEffect(() => {
    window.__solarApi = {
      setShowLabels, setShowRuler, setShowBelts, setShowStarfield,
      setTilt3d, setSpeed, selectPlanet, goPreset, PRESETS,
    };
  });

  // ---------------- keyboard shortcuts ----------------
  useEffect(() => {
    const SPEED_STEPS = [0, 0.1, 0.5, 2, 10];
    const onKey = (e) => {
      // Ignore when user is typing in a control
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      // Space: play/pause
      if (e.code === 'Space') {
        e.preventDefault();
        setSpeed((s) => (s === 0 ? 0.5 : 0));
        return;
      }
      // ← / → : speed down/up through SPEED_STEPS
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
        setSpeed((s) => {
          const idx = SPEED_STEPS.indexOf(s);
          const cur = idx === -1 ? 2 : idx;
          const next = e.code === 'ArrowLeft' ? Math.max(0, cur - 1) : Math.min(SPEED_STEPS.length - 1, cur + 1);
          return SPEED_STEPS[next];
        });
        return;
      }
      // 1–9 : jump to planet
      if (/^Digit[1-9]$/.test(e.code)) {
        const n = parseInt(e.code.slice(5), 10);
        const p = PLANETS[n - 1];
        if (p) {
          e.preventDefault();
          selectPlanet(p.id);
        }
        return;
      }
      // 0 : sun
      if (e.code === 'Digit0') {
        e.preventDefault();
        selectPlanet('sun');
        return;
      }
      // T : today
      if (e.code === 'KeyT') {
        e.preventDefault();
        setTime(yearsSinceJ2000());
        return;
      }
      // R : J2000 reset
      if (e.code === 'KeyR') {
        e.preventDefault();
        setTime(0);
        return;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectPlanet]);

  // ---------------- planet list with current positions ----------------
  const planets = useMemo(() => PLANETS.map((p) => ({
    ...p,
    pos: planetPosition3D(p, time, tilt3d),
  })), [time, tilt3d]);

  const selectedPlanet = selected && selected !== 'sun'
    ? planets.find((p) => p.id === selected) : null;

  // theme-aware classnames
  const isBlueprint = variant === 'blueprint';

  return (
    <div className={`ss-root ${isBlueprint ? 'ss-blueprint' : 'ss-nasa'}`}>
      {/* Starfield background */}
      {showStarfield && !isBlueprint && <Starfield />}
      {isBlueprint && <BlueprintGrid />}

      {/* Top-left brand / header */}
      <div className="ss-header">
        <div className="ss-brand">
          <div className="ss-brand-mark">◉</div>
          <div>
            <div className="ss-brand-title">SOL · INTERACTIVE ATLAS</div>
            <div className="ss-brand-sub">
              {isBlueprint ? 'Heliocentric chart · plate I' : 'True-scale orbital model · 1 AU = 149,597,890 km'}
            </div>
          </div>
        </div>
      </div>

      {/* Top-right view toggles + presets */}
      <div className="ss-toolbar">
        <div className="ss-pill-group">
          {PRESETS.map((p, i) => {
            // Active = closest preset to current extent AND we're centered AND no planet selected
            const distances = PRESETS.map((pp) => Math.abs(view.extent - pp.auExtent));
            const closestIdx = distances.indexOf(Math.min(...distances));
            const isActive = !selected && Math.abs(view.cx) < 0.5 && Math.abs(view.cy) < 0.5 && closestIdx === i;
            return (
              <button
                key={p.id}
                className={`ss-pill ${isActive ? 'is-active' : ''}`}
                onClick={() => goPreset(p)}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <button
          className={`ss-pill ${tilt3d > 0 ? 'is-active' : ''}`}
          onClick={() => {
            const steps = [0, 25, 45, 60];
            const idx = steps.indexOf(tilt3d);
            setTilt3d(steps[(idx + 1) % steps.length] ?? 0);
          }}
          title="Cycle camera tilt: top-down → oblique → high-angle"
        >
          {tilt3d === 0 ? 'TOP-DOWN' : `TILT ${tilt3d}°`}
        </button>
      </div>

      {/* Bottom-left: time + speed control */}
      <div className="ss-time-panel">
        <div className="ss-time-readout">
          <div className="ss-time-label">DATE</div>
          <div className="ss-time-value">{fmtCalendarYear(time)} <span>· T+{time >= 0 ? '+' : ''}{time.toFixed(2)} yr</span></div>
        </div>
        <div className="ss-speed-row">
          <button className="ss-icon-btn" onClick={() => setSpeed(speed === 0 ? 0.5 : 0)}>
            {speed === 0 ? '▶' : '❚❚'}
          </button>
          <div className="ss-speed-buttons">
            {[0, 0.1, 0.5, 2, 10].map((s) => (
              <button
                key={s}
                className={`ss-speed-btn ${speed === s ? 'is-active' : ''}`}
                onClick={() => setSpeed(s)}
              >
                {s === 0 ? '0' : s + '×'}
              </button>
            ))}
          </div>
          <button
            className="ss-icon-btn ss-icon-btn-sm"
            onClick={() => { setTime(yearsSinceJ2000()); }}
            title="Snap to today's real-world planetary positions"
          >TODAY</button>
          <button className="ss-icon-btn ss-icon-btn-sm" onClick={() => { setTime(0); }}>J2000</button>
        </div>
      </div>

      {/* SVG VIEWPORT */}
      <div className="ss-viewport">
        <div className="ss-stage">
          <svg
            ref={svgRef}
            className="ss-svg"
            viewBox={viewBox}
            preserveAspectRatio="xMidYMid meet"
            onClick={handleSvgClick}
          >
            <defs>
              <radialGradient id="sun-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffd86b" stopOpacity="0.35" />
                <stop offset="40%" stopColor="#ff8a1a" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#ff8a1a" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="sun-core" cx="40%" cy="40%">
                <stop offset="0%" stopColor="#fffce8" />
                <stop offset="50%" stopColor="#ffd86b" />
                <stop offset="100%" stopColor="#ff8a1a" />
              </radialGradient>
              {PLANETS.map((p) => (
                <radialGradient key={p.id} id={`pg-${p.id}`} cx="35%" cy="35%">
                  <stop offset="0%" stopColor={p.color} />
                  <stop offset="100%" stopColor={p.color2} />
                </radialGradient>
              ))}
              <pattern id="belt-dots" width="6" height="6" patternUnits="userSpaceOnUse">
                <circle cx="3" cy="3" r="0.4" fill={isBlueprint ? '#7fd6ff' : '#9aa3b0'} opacity="0.5" />
              </pattern>
            </defs>

            {/* Asteroid belt 2.2 - 3.2 AU */}
            {showBelts && (
              <g className="ss-belt" opacity={isBlueprint ? 0.4 : 0.55}>
                <AsteroidBelt inner={2.2} outer={3.2} count={420} seed={1} blueprint={isBlueprint} tiltDeg={tilt3d} />
              </g>
            )}

            {/* Kuiper belt 30 - 50 AU */}
            {showBelts && (
              <g className="ss-belt" opacity={isBlueprint ? 0.35 : 0.5}>
                <AsteroidBelt inner={30} outer={50} count={900} seed={2} blueprint={isBlueprint} tiltDeg={tilt3d} />
              </g>
            )}

            {/* Orbit lines — real ellipses (eccentricity + perihelion + inclination) projected by camera tilt */}
            {PLANETS.map((p) => {
              const aMaj = p.au * AU_TO_PX;
              const e = p.eccentricity || 0;
              const bMin = aMaj * Math.sqrt(1 - e * e);
              const cFoc = aMaj * e;
              const omega = ((PERIHELION_DEG[p.id] || 0) * Math.PI) / 180;
              const cosW = Math.cos(omega), sinW = Math.sin(omega);
              const isSelected = selected === p.id;
              const isHovered = hovered === p.id;
              const N = 128;
              const inc = ((p.inclination || 0) * Math.PI) / 180;
              const cosI = Math.cos(inc), sinI = Math.sin(inc);
              const aTilt = (tilt3d * Math.PI) / 180;
              const cosA = Math.cos(aTilt), sinA = Math.sin(aTilt);
              const pts = [];
              for (let i = 0; i <= N; i++) {
                const t = (i / N) * Math.PI * 2;
                const ox = aMaj * Math.cos(t) - cFoc;
                const oy = bMin * Math.sin(t);
                const x0 = ox * cosW - oy * sinW;
                const y0 = ox * sinW + oy * cosW;
                const y3 = y0 * cosI, z3 = y0 * sinI;
                pts.push(`${x0.toFixed(2)},${(y3 * cosA - z3 * sinA).toFixed(2)}`);
              }
              return (
                <polyline
                  key={'orbit-' + p.id}
                  points={pts.join(' ')}
                  fill="none"
                  stroke={isSelected ? '#7fd6ff' : '#3a4658'}
                  strokeWidth={(isSelected || isHovered ? 1.6 : 1) * pxScale}
                  strokeDasharray={p.id === 'pluto' ? `${6 * pxScale} ${4 * pxScale}` : '0'}
                  opacity={isSelected ? 1 : 0.65}
                />
              );
            })}

            {/* AU tick marks along +X axis */}
            {!isBlueprint && (
              <g className="ss-ticks">
                {[1, 5, 10, 20, 30, 40].map((au) => (
                  <g key={au} transform={`translate(${au * AU_TO_PX}, 0)`}>
                    <line x1={0} y1={-5 * pxScale} x2={0} y2={5 * pxScale}
                          stroke="#5a6778" strokeWidth={1 * pxScale} />
                    <text x={0} y={16 * pxScale}
                          textAnchor="middle"
                          fill="#7a8698"
                          fontSize={10 * pxScale}
                          fontFamily="ui-monospace, monospace"
                          style={{ paintOrder: 'stroke', stroke: '#05070d', strokeWidth: 2.5 * pxScale, strokeLinejoin: 'round' }}>
                      {au} AU
                    </text>
                  </g>
                ))}
              </g>
            )}

            {/* SUN — sized to roughly match planet visual scale; tight glow that doesn't dominate inner planets.
                 Mercury at 0.39 AU = 9.4 SVG units; we keep the sun core well inside that. */}
            <g
              data-hit
              data-planet-id="sun"
              style={{ cursor: 'pointer' }}
            >
              {/* Faint outer corona — only visible from far away */}
              <circle cx={0} cy={0} r={14} fill="url(#sun-glow)" />
              {/* Sun disk with a defined edge */}
              <circle cx={0} cy={0} r={5} fill="url(#sun-core)" />
              <circle cx={0} cy={0} r={5} fill="none" stroke="#ffb84a" strokeWidth={0.6} opacity={0.7} />
              {/* SUN label — leader line + text up-and-right of sun, like planets */}
              <g style={{ pointerEvents: 'none' }}>
                <line
                  x1={5 + 1 * pxScale}
                  y1={-5 - 1 * pxScale}
                  x2={5 + 12 * pxScale}
                  y2={-5 - 12 * pxScale}
                  stroke="#9aa6b8"
                  strokeWidth={1 * pxScale}
                />
                <text
                  x={5 + 14 * pxScale}
                  y={-5 - 14 * pxScale}
                  fill="#ffd86b"
                  fontSize={13 * pxScale}
                  fontFamily="ui-monospace, monospace"
                  fontWeight={600}
                  letterSpacing={1.5 * pxScale}
                  style={{ paintOrder: 'stroke', stroke: '#05070d', strokeWidth: 3 * pxScale, strokeLinejoin: 'round' }}
                >
                  SUN
                </text>
                <text
                  x={5 + 14 * pxScale}
                  y={-5 - 14 * pxScale + 15 * pxScale}
                  fill="#9aa6b8"
                  fontSize={10 * pxScale}
                  fontFamily="ui-monospace, monospace"
                  style={{ paintOrder: 'stroke', stroke: '#05070d', strokeWidth: 2.5 * pxScale, strokeLinejoin: 'round' }}
                >
                  0.00 AU
                </text>
              </g>
            </g>

            {/* ORBIT TRAILS — last quarter-orbit of each planet, fading.
                Render BEFORE planets and AFTER orbit lines. */}
            {(speed !== 0 || selected) && PLANETS.map((p) => {
              const isSelected = selected === p.id;
              // Trail length: shorter for fast inner planets so it doesn't loop on itself.
              const fracOfOrbit = isSelected ? 0.5 : 0.25;
              const trailDuration = p.periodYears * fracOfOrbit;
              const N = 28;
              const segments = [];
              let prev = planetPosition3D(p, time, tilt3d);
              for (let i = 1; i <= N; i++) {
                const tBack = time - (i / N) * trailDuration;
                const cur = planetPosition3D(p, tBack, tilt3d);
                segments.push({ x1: prev.x, y1: prev.y, x2: cur.x, y2: cur.y, t: i / N });
                prev = cur;
              }
              return (
                <g key={'trail-' + p.id} style={{ pointerEvents: 'none' }}>
                  {segments.map((s, i) => (
                    <line
                      key={i}
                      x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2}
                      stroke={isSelected ? '#7fd6ff' : p.color}
                      strokeWidth={(isSelected ? 2.2 : 1.4) * pxScale}
                      opacity={(1 - s.t) * (isSelected ? 0.9 : 0.55)}
                      strokeLinecap="round"
                    />
                  ))}
                </g>
              );
            })}

            {/* PLANETS — depth sorted so back-of-sun renders behind front */}
            {[...planets].sort((a, b) => b.pos.depth - a.pos.depth).map((p) => {
              const r = planetRadius(p.diameterKm) / Math.max(0.5, Math.pow(zoomFactor, 0.15));
              const isSelected = selected === p.id;
              const isHovered = hovered === p.id;
              // Hide inner-planet labels when fully zoomed out — they overlap the Sun.
              // A planet is "label-visible" if its on-screen distance from sun is at least ~50px.
              const planetScreenRadius = (p.au * AU_TO_PX) / pxScale;
              const showLabel = showLabels && (planetScreenRadius > 50 || isSelected || isHovered);
              // Screen-space sizes (px) -> SVG units via pxScale
              const labelPx = 13;
              const subPx = 10;
              const padPx = 6;
              const labelOffsetPx = 14;
              return (
                <g key={p.id} transform={`translate(${p.pos.x}, ${p.pos.y})`}>
                  {/* hit target — bigger than the planet for easy clicking */}
                  <circle
                    data-hit
                    data-planet-id={p.id}
                    cx={0} cy={0}
                    r={Math.max(r * 4, 14 * pxScale)}
                    fill="transparent"
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHovered(p.id)}
                    onMouseLeave={() => setHovered(null)}
                  />
                  {/* selection halo */}
                  {(isSelected || isHovered) && (
                    <circle
                      cx={0} cy={0}
                      r={r * 2.4 + 6 * pxScale}
                      fill="none"
                      stroke="#7fd6ff"
                      strokeWidth={1.4 * pxScale}
                      opacity={0.75}
                    />
                  )}
                  {/* Saturn ring — flattened by camera tilt */}
                  {p.hasRings && (() => {
                    const tiltRad = (tilt3d * Math.PI) / 180;
                    const ringRy = r * 2.1 * Math.cos(tiltRad);
                    return (
                      <ellipse
                        cx={0} cy={0}
                        rx={r * 2.1} ry={Math.max(ringRy, r * 0.05)}
                        fill="none"
                        stroke="#d4b87a"
                        strokeWidth={r * 0.35}
                        opacity={0.6}
                      />
                    );
                  })()}
                  {/* Planet sphere — sun-lit shading.
                      Light from the sun: in 3D, lit side faces origin. We fake this by
                      placing the gradient bright spot on the side of the disk closest to the sun.
                      Direction from planet to sun in screen space = -(p.pos.x, p.pos.y), normalized. */}
                  {(() => {
                    const dx = -p.pos.x, dy = -p.pos.y;
                    const len = Math.hypot(dx, dy) || 1;
                    // bright-spot offset: 35% toward the lit edge
                    const cx = (dx / len) * 35; // 35% of bbox
                    const cy = (dy / len) * 35;
                    const gradId = `sphere-${p.id}-${Math.round(cx)}-${Math.round(cy)}`;
                    return (
                      <g>
                        <defs>
                          <radialGradient id={gradId} cx={`${50 + cx}%`} cy={`${50 + cy}%`} r="65%">
                            <stop offset="0%" stopColor={p.color} stopOpacity="1" />
                            <stop offset="55%" stopColor={p.color2} stopOpacity="1" />
                            <stop offset="100%" stopColor="#000" stopOpacity="0.85" />
                          </radialGradient>
                        </defs>
                        <circle cx={0} cy={0} r={r} fill={`url(#${gradId})`} />
                        {/* faint rim */}
                        <circle cx={0} cy={0} r={r} fill="none" stroke="#000" strokeWidth={r * 0.05} opacity={0.3} />
                      </g>
                    );
                  })()}
                  {/* Label with leader line — fixed screen pixels */}
                  {showLabel && (
                    <g style={{ pointerEvents: 'none' }}>
                      <line
                        x1={r + 1 * pxScale}
                        y1={-r - 1 * pxScale}
                        x2={r + (labelOffsetPx - 2) * pxScale}
                        y2={-r - (labelOffsetPx - 2) * pxScale}
                        stroke={isBlueprint ? '#a8e6ff' : '#9aa6b8'}
                        strokeWidth={1 * pxScale}
                      />
                      <text
                        x={r + labelOffsetPx * pxScale}
                        y={-r - labelOffsetPx * pxScale}
                        fill={isBlueprint ? '#fff' : (isSelected ? '#7fd6ff' : '#e8eef7')}
                        fontSize={labelPx * pxScale}
                        fontFamily="ui-monospace, monospace"
                        fontWeight={600}
                        letterSpacing={0.5 * pxScale}
                        style={{ paintOrder: 'stroke', stroke: isBlueprint ? '#0a2942' : '#05070d', strokeWidth: 3 * pxScale, strokeLinejoin: 'round' }}
                      >
                        {p.name.toUpperCase()}
                      </text>
                      <text
                        x={r + labelOffsetPx * pxScale}
                        y={-r - labelOffsetPx * pxScale + (labelPx + 2) * pxScale}
                        fill={isBlueprint ? '#7fd6ff' : '#9aa6b8'}
                        fontSize={subPx * pxScale}
                        fontFamily="ui-monospace, monospace"
                        style={{ paintOrder: 'stroke', stroke: isBlueprint ? '#0a2942' : '#05070d', strokeWidth: 2.5 * pxScale, strokeLinejoin: 'round' }}
                      >
                        {p.au.toFixed(2)} AU
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* RULER */}
            {showRuler && rulerEnd && (
              <Ruler
                start={rulerStart}
                end={rulerEnd}
                pxScale={pxScale}
                onDragStart={(which) => setDraggingRuler(which)}
                blueprint={isBlueprint}
              />
            )}
          </svg>
        </div>

        {/* Center crosshair removed — SUN label now lives in SVG and tracks pan */}
      </div>

      {/* Planet legend strip — bottom */}
      <div className="ss-legend">
        {[{ id: 'sun', name: 'Sol' }, ...PLANETS].map((p) => (
          <button
            key={p.id}
            className={`ss-legend-item ${selected === p.id ? 'is-active' : ''}`}
            onMouseEnter={() => setHovered(p.id)}
            onMouseLeave={() => setHovered(null)}
            onClick={() => selectPlanet(p.id)}
          >
            <div
              className="ss-legend-dot"
              style={{
                background: p.id === 'sun'
                  ? 'radial-gradient(#fff7d6, #ff8a1a)'
                  : `radial-gradient(at 30% 30%, ${p.color}, ${p.color2})`,
              }}
            />
            <div className="ss-legend-name">{p.name}</div>
            {p.id !== 'sun' && (
              <div className="ss-legend-au">{p.au.toFixed(2)} AU</div>
            )}
          </button>
        ))}
      </div>

      {/* DETAIL PANEL */}
      {selectedPlanet && (
        <DetailPanel
          planet={selectedPlanet}
          onClose={() => selectPlanet(null)}
          blueprint={isBlueprint}
        />
      )}
      {selected === 'sun' && (
        <SunDetailPanel onClose={() => selectPlanet(null)} blueprint={isBlueprint} />
      )}

      {/* Ruler hint */}
      {showRuler && !rulerEnd && (
        <div className="ss-ruler-hint">CLICK ANYWHERE TO PLACE MEASUREMENT POINT</div>
      )}
    </div>
  );
}

// ============================================================================
// DETAIL PANEL
// ============================================================================
function DetailPanel({ planet, onClose, blueprint }) {
  const lightTime = fmtLightTime(planet.km);
  return (
    <div className="ss-detail">
      <div className="ss-detail-header">
        <div className="ss-detail-tag">{planet.type.toUpperCase()}</div>
        <button className="ss-detail-close" onClick={onClose}>✕</button>
      </div>

      <div className="ss-detail-body">
        <div className="ss-detail-name">{planet.name}</div>
        <div className="ss-detail-id">PLANET · {planet.id.toUpperCase()}</div>

        {/* Planet visual */}
        <div className="ss-detail-visual">
          <svg viewBox="-50 -50 100 100">
            <defs>
              <radialGradient id={`detail-${planet.id}`} cx="35%" cy="35%">
                <stop offset="0%" stopColor={planet.color} />
                <stop offset="100%" stopColor={planet.color2} />
              </radialGradient>
            </defs>
            {planet.hasRings && (
              <ellipse cx={0} cy={0} rx={42} ry={10}
                       fill="none" stroke="#d4b87a" strokeWidth={5} opacity={0.6} />
            )}
            <circle cx={0} cy={0} r={28} fill={`url(#detail-${planet.id})`} />
          </svg>
        </div>

        {/* Stats grid */}
        <div className="ss-stats">
          <div className="ss-stat">
            <div className="ss-stat-label">Distance from Sun</div>
            <div className="ss-stat-value">{fmtAU(planet.au)}</div>
            <div className="ss-stat-sub">{fmtKm(planet.km)}</div>
          </div>
          <div className="ss-stat">
            <div className="ss-stat-label">Orbital period</div>
            <div className="ss-stat-value">{planet.periodYears < 1 ? planet.periodDays.toFixed(1) + ' d' : planet.periodYears.toFixed(2) + ' yr'}</div>
            <div className="ss-stat-sub">{fmtPeriod(planet.periodYears, planet.periodDays)}</div>
          </div>
          <div className="ss-stat">
            <div className="ss-stat-label">Light-travel from Sun</div>
            <div className="ss-stat-value">{lightTime}</div>
            <div className="ss-stat-sub">at speed of light</div>
          </div>
          <div className="ss-stat">
            <div className="ss-stat-label">Diameter</div>
            <div className="ss-stat-value">{planet.diameterKm.toLocaleString()} km</div>
            <div className="ss-stat-sub">{(planet.diameterKm / 12756).toFixed(2)}× Earth</div>
          </div>
          <div className="ss-stat">
            <div className="ss-stat-label">Moons</div>
            <div className="ss-stat-value">{planet.moons}</div>
            <div className="ss-stat-sub">known natural satellites</div>
          </div>
        </div>

        {/* Distance bar */}
        <div className="ss-distance-bar">
          <div className="ss-distance-bar-label">RELATIVE DISTANCE FROM SUN</div>
          <div className="ss-distance-bar-track">
            <div className="ss-distance-bar-tick" style={{ left: '0%' }}>
              <span>SUN</span>
            </div>
            <div className="ss-distance-bar-tick" style={{ left: '100%' }}>
              <span>PLUTO</span>
            </div>
            <div
              className="ss-distance-bar-marker"
              style={{ left: `${(planet.au / 39.482) * 100}%` }}
            >
              <span>{planet.name}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SunDetailPanel({ onClose }) {
  return (
    <div className="ss-detail">
      <div className="ss-detail-header">
        <div className="ss-detail-tag">G2V MAIN-SEQUENCE STAR</div>
        <button className="ss-detail-close" onClick={onClose}>✕</button>
      </div>
      <div className="ss-detail-body">
        <div className="ss-detail-name">Sol</div>
        <div className="ss-detail-id">PRIMARY · G-TYPE</div>
        <div className="ss-detail-visual">
          <svg viewBox="-50 -50 100 100">
            <defs>
              <radialGradient id="detail-sun">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="50%" stopColor="#ffd86b" />
                <stop offset="100%" stopColor="#ff8a1a" />
              </radialGradient>
            </defs>
            <circle cx={0} cy={0} r={45} fill="url(#detail-sun)" opacity={0.3} />
            <circle cx={0} cy={0} r={28} fill="url(#detail-sun)" />
          </svg>
        </div>
        <div className="ss-stats">
          <div className="ss-stat">
            <div className="ss-stat-label">Diameter</div>
            <div className="ss-stat-value">1,392,700 km</div>
            <div className="ss-stat-sub">109× Earth</div>
          </div>
          <div className="ss-stat">
            <div className="ss-stat-label">Mass</div>
            <div className="ss-stat-value">1.989×10³⁰ kg</div>
            <div className="ss-stat-sub">99.86% of system mass</div>
          </div>
          <div className="ss-stat">
            <div className="ss-stat-label">Surface temp</div>
            <div className="ss-stat-value">5,778 K</div>
            <div className="ss-stat-sub">photosphere</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// ASTEROID BELT — deterministic random scatter
// ============================================================================
function AsteroidBelt({ inner, outer, count, seed, blueprint, tiltDeg = 0 }) {
  const dots = useMemo(() => {
    let s = seed * 1000;
    const rand = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
    const out = [];
    for (let i = 0; i < count; i++) {
      const r = (inner + rand() * (outer - inner)) * AU_TO_PX;
      const a = rand() * Math.PI * 2;
      out.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, sz: 0.3 + rand() * 0.6 });
    }
    return out;
  }, [inner, outer, count, seed]);

  const cosA = Math.cos((tiltDeg * Math.PI) / 180);

  return (
    <g>
      {dots.map((d, i) => (
        <circle
          key={i}
          cx={d.x}
          cy={d.y * cosA}
          r={d.sz}
          fill={blueprint ? '#7fd6ff' : '#a8a8a8'}
          opacity={0.6}
        />
      ))}
    </g>
  );
}

// ============================================================================
// RULER
// ============================================================================
function Ruler({ start, end, pxScale, onDragStart, blueprint }) {
  const sx = start.x * AU_TO_PX, sy = start.y * AU_TO_PX;
  const ex = end.x * AU_TO_PX, ey = end.y * AU_TO_PX;
  const dx = end.x - start.x, dy = end.y - start.y;
  const dAU = Math.sqrt(dx * dx + dy * dy);
  const dKm = dAU * 149_597_890;
  const midX = (sx + ex) / 2, midY = (sy + ey) / 2;
  const color = blueprint ? '#ffd86b' : '#7fd6ff';

  return (
    <g className="ss-ruler">
      <line x1={sx} y1={sy} x2={ex} y2={ey}
            stroke={color} strokeWidth={2 * pxScale} strokeDasharray={`${6 * pxScale} ${4 * pxScale}`} />
      <circle data-ruler-handle cx={sx} cy={sy} r={7 * pxScale}
              fill={color} stroke="#000" strokeWidth={1.4 * pxScale}
              style={{ cursor: 'grab' }}
              onMouseDown={(e) => { e.stopPropagation(); onDragStart('start'); }} />
      <circle data-ruler-handle cx={ex} cy={ey} r={7 * pxScale}
              fill={color} stroke="#000" strokeWidth={1.4 * pxScale}
              style={{ cursor: 'grab' }}
              onMouseDown={(e) => { e.stopPropagation(); onDragStart('end'); }} />
      <g transform={`translate(${midX}, ${midY})`}>
        <rect x={-58 * pxScale} y={-16 * pxScale} width={116 * pxScale} height={32 * pxScale}
              fill="#000" opacity={0.88} stroke={color} strokeWidth={1 * pxScale} rx={2 * pxScale} />
        <text x={0} y={-2 * pxScale} textAnchor="middle"
              fill={color} fontSize={11 * pxScale}
              fontFamily="ui-monospace, monospace" fontWeight={600}>
          {dAU.toFixed(3)} AU
        </text>
        <text x={0} y={11 * pxScale} textAnchor="middle"
              fill="#fff" fontSize={9 * pxScale}
              fontFamily="ui-monospace, monospace">
          {dKm >= 1e9 ? (dKm / 1e9).toFixed(2) + ' Bn km' : (dKm / 1e6).toFixed(1) + ' M km'}
        </text>
      </g>
    </g>
  );
}

// ============================================================================
// STARFIELD
// ============================================================================
function Starfield() {
  const stars = useMemo(() => {
    let s = 1;
    const rand = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    const out = [];
    for (let i = 0; i < 220; i++) {
      out.push({
        x: rand() * 100,
        y: rand() * 100,
        sz: 0.5 + rand() * 1.5,
        op: 0.3 + rand() * 0.7,
      });
    }
    return out;
  }, []);
  return (
    <div className="ss-starfield">
      {stars.map((s, i) => (
        <div key={i} className="ss-star"
             style={{
               left: s.x + '%', top: s.y + '%',
               width: s.sz + 'px', height: s.sz + 'px',
               opacity: s.op,
             }} />
      ))}
    </div>
  );
}

function BlueprintGrid() {
  return <div className="ss-blueprint-grid" />;
}

// expose
window.SolarSystem = SolarSystem;
