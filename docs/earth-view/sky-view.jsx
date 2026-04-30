/* global React, BODIES, STARS, Astronomy */
// Sky-dome canvas. Stereographic-ish (linear in altitude) fisheye:
// horizon = circle, zenith = center. North is up, East is left
// (the standard "look up at the sky" convention).
//
// Renders Sun, Moon, naked-eye planets + Pluto from the observer's lat/lon
// at the given date. Below-horizon bodies optionally rendered as ghosts
// outside the horizon ring so you can see where things are about to rise.

const { useEffect, useRef, useState, useMemo } = React;

// Convert (alt°, az°) on the sky dome to canvas (x, y) inside a circle of radius R.
// alt = 90 → center; alt = 0 → on the horizon ring; alt < 0 → outside the ring.
// az measured clockwise from North (0°=N, 90°=E, 180°=S, 270°=W).
function skyToXY(altDeg, azDeg, cx, cy, R) {
  // Linear-in-altitude projection — easier to read than true stereographic for
  // a casual overview, and matches what most planetarium quick-look views do.
  const r = R * (90 - altDeg) / 90;
  const az = azDeg * Math.PI / 180;
  // Looking up: North up, East to the LEFT (because looking up flips E/W).
  return {
    x: cx - r * Math.sin(az),
    y: cy - r * Math.cos(az),
  };
}

// Compute (alt, az) for one body at a given date from the observer.
function bodyAltAz(bodyName, date, observer) {
  const equ = Astronomy.Equator(Astronomy.Body[bodyName], date, observer, true, true);
  const hor = Astronomy.Horizon(date, observer, equ.ra, equ.dec, 'normal');
  return { alt: hor.altitude, az: hor.azimuth };
}

// Sample the ecliptic line as (alt, az) points by walking ecliptic longitude
// 0..360 with β=0 and converting → equatorial → horizontal.
function eclipticPoints(date, observer) {
  const eps = 23.4393 * Math.PI / 180; // mean obliquity, good enough for a guide line
  const pts = [];
  for (let lon = 0; lon < 360; lon += 5) {
    const lam = lon * Math.PI / 180;
    const dec = Math.asin(Math.sin(eps) * Math.sin(lam));
    const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
    const raHours = ((ra * 12 / Math.PI) + 24) % 24;
    const decDeg = dec * 180 / Math.PI;
    const hor = Astronomy.Horizon(date, observer, raHours, decDeg, 'normal');
    pts.push({ alt: hor.altitude, az: hor.azimuth });
  }
  return pts;
}

function SkyView({
  location,           // { lat, lon, label }
  date,               // JS Date
  showLabels,
  showEcliptic,
  showBelowHorizon,
  showStarfield,
}) {
  const canvasRef = useRef(null);
  const [hover, setHover] = useState(null);
  const [size, setSize] = useState({ w: 800, h: 800 });

  // Resize observer keeps the canvas filling its parent at devicePixelRatio.
  useEffect(() => {
    const el = canvasRef.current?.parentElement;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setSize({ w: Math.max(200, r.width), h: Math.max(200, r.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Compute body positions for this date. Pure derivation — cheap enough at
  // ~10 bodies per frame that we don't bother memoizing on date.
  const observer = location
    ? new Astronomy.Observer(location.lat, location.lon, 0)
    : null;
  const bodies = observer
    ? BODIES.map((b) => ({ ...b, ...bodyAltAz(b.body, date, observer) }))
    : [];
  const ecliptic = observer && showEcliptic ? eclipticPoints(date, observer) : [];

  // Real bright-star catalog projected into the local horizontal frame.
  // ~120 Horizon transforms per frame — fine on desktop, still fluid on mobile.
  const starPositions = observer && showStarfield
    ? STARS.map((s) => {
        const hor = Astronomy.Horizon(date, observer, s.ra, s.dec, 'normal');
        return { ...s, alt: hor.altitude, az: hor.azimuth };
      })
    : [];

  // Draw.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size.w * dpr;
    canvas.height = size.h * dpr;
    canvas.style.width = size.w + 'px';
    canvas.style.height = size.h + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = size.w / 2;
    const cy = size.h / 2;
    const R = Math.min(size.w, size.h) / 2 - 40;

    // Background gradient — deeper near zenith, lighter at horizon.
    const bg = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R);
    bg.addColorStop(0, '#04060c');
    bg.addColorStop(1, '#0a1422');
    ctx.fillStyle = '#02030a';
    ctx.fillRect(0, 0, size.w, size.h);
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = bg; ctx.fill();

    // Starfield (catalog-based — only stars above the horizon).
    if (showStarfield) {
      for (const s of starPositions) {
        if (s.alt < 0) continue;
        const { x, y } = skyToXY(s.alt, s.az, cx, cy, R);
        // Brighter stars (lower mag) → larger and more opaque.
        const sz = Math.max(0.55, 3.4 - s.mag * 0.62);
        const alpha = Math.max(0.45, Math.min(1, 1.05 - s.mag * 0.13));
        // Soft glow for the brightest few.
        if (s.mag < 1.5) {
          const g = ctx.createRadialGradient(x, y, 0, x, y, sz * 3.2);
          g.addColorStop(0, 'rgba(255,255,255,0.55)');
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(x, y, sz * 3.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(x, y, sz, 0, Math.PI * 2); ctx.fill();
        // Label only the well-known bright ones to avoid clutter.
        if (showLabels && s.name && s.mag < 2.0) {
          ctx.globalAlpha = 0.7;
          ctx.fillStyle = '#9fb3cc';
          ctx.font = '500 13px Inter, system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(s.name, x + sz + 5, y);
        }
      }
      ctx.globalAlpha = 1;
    }

    // Ecliptic line (only the above-horizon arcs).
    if (ecliptic.length) {
      ctx.strokeStyle = 'rgba(255, 200, 120, 0.35)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      let drawing = false;
      ctx.beginPath();
      for (const p of ecliptic) {
        if (p.alt < 0) { drawing = false; continue; }
        const { x, y } = skyToXY(p.alt, p.az, cx, cy, R);
        if (!drawing) { ctx.moveTo(x, y); drawing = true; }
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Altitude rings (30°, 60°) and cardinal grid.
    ctx.strokeStyle = 'rgba(122, 134, 152, 0.2)';
    ctx.lineWidth = 1;
    for (const alt of [30, 60]) {
      ctx.beginPath();
      ctx.arc(cx, cy, R * (90 - alt) / 90, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Meridian lines every 45°.
    for (let a = 0; a < 360; a += 45) {
      const az = a * Math.PI / 180;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - R * Math.sin(az), cy - R * Math.cos(az));
      ctx.stroke();
    }

    // Horizon ring.
    ctx.strokeStyle = 'rgba(180, 200, 220, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();

    // Cardinal labels.
    ctx.font = '700 20px ui-monospace, SF Mono, Menlo, monospace';
    ctx.fillStyle = '#9aa6b8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const card = [
      { l: 'N', az: 0 }, { l: 'E', az: 90 },
      { l: 'S', az: 180 }, { l: 'W', az: 270 },
    ];
    for (const c of card) {
      const az = c.az * Math.PI / 180;
      const x = cx - (R + 24) * Math.sin(az);
      const y = cy - (R + 24) * Math.cos(az);
      ctx.fillStyle = c.l === 'N' ? '#ffd86b' : '#9aa6b8';
      ctx.fillText(c.l, x, y);
    }

    // Below-horizon ghost ring background.
    if (showBelowHorizon) {
      // No fill — bodies will draw themselves dimmed outside the ring.
    }

    // Bodies. Sort so that smaller bodies draw on top of larger glowing ones.
    const sorted = [...bodies].sort((a, b) => b.size - a.size);
    for (const b of sorted) {
      const above = b.alt >= 0;
      if (!above && !showBelowHorizon) continue;
      const { x, y } = skyToXY(b.alt, b.az, cx, cy, R);
      const alpha = above ? 1 : 0.28;
      // Glow for bright bodies.
      if (above && (b.id === 'sun' || b.id === 'moon' || b.size >= 8)) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, b.size * 3.2);
        g.addColorStop(0, b.glow);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, b.size * 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      // Disk.
      ctx.globalAlpha = alpha;
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(x, y, b.size, 0, Math.PI * 2); ctx.fill();
      // Outline (helps small dim planets read against starfield).
      ctx.strokeStyle = above ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 0.5;
      ctx.stroke();

      if (showLabels) {
        ctx.fillStyle = above ? '#e8eef7' : 'rgba(232,238,247,0.45)';
        ctx.font = '600 16px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.name, x + b.size + 8, y);
      }
      ctx.globalAlpha = 1;
    }

    // Hover tooltip.
    if (hover) {
      const lines = [
        hover.name,
        `alt ${hover.alt.toFixed(1)}°  az ${hover.az.toFixed(1)}°`,
        hover.alt >= 0 ? 'above horizon' : 'below horizon',
      ];
      const padX = 10, padY = 8, lh = 18;
      ctx.font = '14px Inter, system-ui, sans-serif';
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + padX * 2;
      const h = lh * lines.length + padY * 2;
      let tx = hover.x + 14, ty = hover.y + 14;
      if (tx + w > size.w - 8) tx = hover.x - 14 - w;
      if (ty + h > size.h - 8) ty = hover.y - 14 - h;
      ctx.fillStyle = 'rgba(10, 18, 32, 0.92)';
      ctx.strokeStyle = 'rgba(122, 134, 152, 0.4)';
      ctx.beginPath(); ctx.rect(tx, ty, w, h); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e8eef7';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      lines.forEach((l, i) => ctx.fillText(l, tx + padX, ty + padY + i * lh));
    }
  }, [size, bodies, ecliptic, starPositions, hover, showLabels, showStarfield, showBelowHorizon]);

  // Hover detection: cheap O(n) over the body list, screen-space distance.
  const onMove = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const cx = size.w / 2, cy = size.h / 2;
    const R = Math.min(size.w, size.h) / 2 - 40;
    let best = null, bestD = 18;
    for (const b of bodies) {
      if (b.alt < 0 && !showBelowHorizon) continue;
      const { x, y } = skyToXY(b.alt, b.az, cx, cy, R);
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) { bestD = d; best = { ...b, x, y }; }
    }
    setHover(best);
  };

  return (
    <div className="ev-sky-wrap">
      {!location && (
        <div className="ev-no-location">
          Enter an address or use your location to start.
        </div>
      )}
      <canvas
        ref={canvasRef}
        className="ev-sky-canvas"
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
      />
    </div>
  );
}

window.SkyView = SkyView;
