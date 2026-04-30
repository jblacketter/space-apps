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
//
// `tiltDeg` (0–60): tips the dome forward toward the south horizon. 0 = straight
// down (top-down map of your sky), >0 = perspective view as if you were tilting
// your head south. We squash the dome vertically by cos(tilt) and shift it up
// by sin(tilt) so the southern horizon drops toward the bottom of the frame.
function skyToXY(altDeg, azDeg, cx, cy, R, tiltDeg = 0) {
  const r = R * (90 - altDeg) / 90;
  const az = azDeg * Math.PI / 180;
  // Looking up: North up, East to the LEFT.
  const x0 = -r * Math.sin(az);
  const y0 = -r * Math.cos(az);
  if (!tiltDeg) return { x: cx + x0, y: cy + y0 };
  const t = tiltDeg * Math.PI / 180;
  // Squash vertically by cos(t). NO additional shift here — the caller (dome
  // center cy) handles where the dome sits in the frame. This keeps the
  // dome's vertical center exactly at cy so the southern horizon lands at
  // cy + R·cos(t), well above the canvas bottom when cy is shifted up.
  const y1 = y0 * Math.cos(t);
  return { x: cx + x0, y: cy + y1 };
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
  tilt = 0,           // 0 = top-down, up to ~35 for a forward-leaning view
  showYouAreHere = true,
}) {
  const canvasRef = useRef(null);
  const [hover, setHover] = useState(null);
  const [size, setSize] = useState({ w: 800, h: 800 });
  // Pulse phase advances on every animation frame for the "you are here" glow.
  const [pulse, setPulse] = useState(0);
  useEffect(() => {
    let raf;
    const t0 = performance.now();
    const tick = () => {
      setPulse((performance.now() - t0) / 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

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
    const tiltRad = tilt * Math.PI / 180;
    const R = Math.min(size.w, size.h) / 2 - 40;
    // Lift the dome upward as tilt grows so the southern horizon lands in
    // the lower third of the canvas, leaving real room for ground below.
    // Tuned so tilt=22° → horizon ~70% down, tilt=40° → horizon ~62% down.
    const cy = size.h / 2 - Math.sin(tiltRad) * size.h * 0.32;

    // Background gradient — deeper near zenith, lighter at horizon.
    ctx.fillStyle = '#02030a';
    ctx.fillRect(0, 0, size.w, size.h);

    // ---- HORIZON & GROUND ----------------------------------------------
    // Even at tilt=0 we want a faint sense that you're standing somewhere on
    // Earth, so the ground draws subtly always; tilt amplifies it.
    {
      // Where the southern horizon meets the canvas (this is what reads as
      // "the horizon you'd see if you faced south and looked forward").
      const sHorizon = skyToXY(0, 180, cx, cy, R, tilt);
      const horizonY = sHorizon.y;
      // Earth-curvature: bow the horizon line very slightly downward at the
      // edges. The amount is tiny — too much and it looks like a fisheye lens.
      // Stronger curvature so the horizon clearly reads as Earth's curve.
      const curveDepth = 14 + tilt * 0.9;

      // Build a curved horizon path across the full width.
      const horizonPath = new Path2D();
      horizonPath.moveTo(0, horizonY + curveDepth);
      horizonPath.quadraticCurveTo(cx, horizonY - curveDepth * 0.25, size.w, horizonY + curveDepth);

      // Ground gradient — fades from horizon down to a deeper, slightly warmer
      // band at the very bottom so it reads as terrain rather than empty void.
      if (horizonY < size.h) {
        const gradTop = horizonY - 4;
        const grad = ctx.createLinearGradient(0, gradTop, 0, size.h);
        const aBase = 0.55 + Math.min(0.4, tilt / 60 * 0.4);
        grad.addColorStop(0,    'rgba(10, 14, 22, 0)');
        grad.addColorStop(0.18, `rgba(8, 12, 20, ${aBase * 0.55})`);
        grad.addColorStop(0.6,  `rgba(6, 9, 16, ${aBase})`);
        grad.addColorStop(1,    `rgba(4, 6, 12, ${Math.min(0.92, aBase + 0.25)})`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, gradTop);
        ctx.quadraticCurveTo(cx, gradTop - curveDepth * 0.25, size.w, gradTop);
        ctx.lineTo(size.w, size.h);
        ctx.lineTo(0, size.h);
        ctx.closePath();
        ctx.fill();

        // Distant terrain silhouette — low-amplitude noise ridge sitting just
        // above the horizon, so there's something to anchor "where the ground
        // ends and the sky begins."
        const terrain = new Path2D();
        const seed = 1.7;
        const ridgeHeight = 14 + tilt * 0.55;
        terrain.moveTo(0, horizonY);
        const steps = 64;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const x = t * size.w;
          // Layered sine for a natural-looking horizon line.
          const n =
            Math.sin(t * 9.1 + seed) * 0.5 +
            Math.sin(t * 21.7 + seed * 1.7) * 0.28 +
            Math.sin(t * 43.3 + seed * 2.4) * 0.16;
          // Bow the baseline along the curve too.
          const baseline = horizonY + curveDepth * (1 - 4 * (t - 0.5) * (t - 0.5)) * 0.25;
          terrain.lineTo(x, baseline + (n - 0.4) * ridgeHeight * 0.6 - ridgeHeight * 0.15);
        }
        terrain.lineTo(size.w, size.h);
        terrain.lineTo(0, size.h);
        terrain.closePath();
        ctx.fillStyle = 'rgba(14, 20, 32, 0.92)';
        ctx.fill(terrain);

        // Crisp horizon line on top — visible but not a hard edge.
        ctx.strokeStyle = `rgba(190, 210, 230, ${0.42 + tilt / 60 * 0.25})`;
        ctx.lineWidth = 1.25;
        ctx.stroke(horizonPath);
        // Soft atmospheric glow just above the horizon — warm twilight band.
        const glowH = 90 + tilt * 0.8;
        const glow = ctx.createLinearGradient(0, horizonY - glowH, 0, horizonY);
        glow.addColorStop(0,    'rgba(120, 150, 200, 0)');
        glow.addColorStop(0.7,  'rgba(140, 160, 200, 0.05)');
        glow.addColorStop(1,    'rgba(180, 180, 200, 0.16)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, horizonY - glowH, size.w, glowH);
      }
    }

    // Dome backdrop — squashed to an ellipse when tilted.
    const ellRy = R * Math.cos(tiltRad);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, R, ellRy, 0, 0, Math.PI * 2);
    ctx.clip();
    const bg = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R);
    bg.addColorStop(0, '#04060c');
    bg.addColorStop(1, '#0a1422');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size.w, size.h);
    ctx.restore();

    // Starfield (catalog-based — only stars above the horizon).
    if (showStarfield) {
      for (const s of starPositions) {
        if (s.alt < 0) continue;
        const { x, y } = skyToXY(s.alt, s.az, cx, cy, R, tilt);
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
        const { x, y } = skyToXY(p.alt, p.az, cx, cy, R, tilt);
        if (!drawing) { ctx.moveTo(x, y); drawing = true; }
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Altitude rings (30°, 60°) and cardinal grid — drawn as ellipses when tilted.
    ctx.strokeStyle = 'rgba(122, 134, 152, 0.2)';
    ctx.lineWidth = 1;
    for (const alt of [30, 60]) {
      const rr = R * (90 - alt) / 90;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rr, rr * Math.cos(tiltRad), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Meridian lines every 45°.
    for (let a = 0; a < 360; a += 45) {
      const end = skyToXY(0, a, cx, cy, R, tilt);
      const center = skyToXY(90, 0, cx, cy, R, tilt);
      ctx.beginPath();
      ctx.moveTo(center.x, center.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
    }

    // Horizon ring (ellipse when tilted).
    ctx.strokeStyle = 'rgba(180, 200, 220, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, R, R * Math.cos(tiltRad), 0, 0, Math.PI * 2);
    ctx.stroke();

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
      // Place each cardinal label just outside the (possibly squashed) horizon
      // ellipse along its own azimuth direction.
      const p = skyToXY(0, c.az, cx, cy, R, tilt);
      const dx = p.x - cx;
      const dy = p.y - cy;
      const len = Math.hypot(dx, dy) || 1;
      const x = p.x + (dx / len) * 24;
      const y = p.y + (dy / len) * 24;
      ctx.fillStyle = c.l === 'N' ? '#ffd86b' : '#9aa6b8';
      ctx.fillText(c.l, x, y);
    }

    // "You are here" — soft pulse at zenith (directly above the observer).
    if (showYouAreHere && location) {
      const here = skyToXY(90, 0, cx, cy, R, tilt);
      const phase = (Math.sin(pulse * 1.6) + 1) / 2; // 0..1
      const baseR = 8;
      const ringR = baseR + 6 + phase * 14;
      const ringA = 0.55 - phase * 0.45;
      // Outer pulsing ring.
      ctx.strokeStyle = `rgba(255, 216, 107, ${ringA})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(here.x, here.y, ringR, 0, Math.PI * 2);
      ctx.stroke();
      // Inner soft glow.
      const g = ctx.createRadialGradient(here.x, here.y, 0, here.x, here.y, baseR * 2.2);
      g.addColorStop(0, 'rgba(255, 216, 107, 0.55)');
      g.addColorStop(1, 'rgba(255, 216, 107, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(here.x, here.y, baseR * 2.2, 0, Math.PI * 2); ctx.fill();
      // Solid dot.
      ctx.fillStyle = '#ffd86b';
      ctx.beginPath(); ctx.arc(here.x, here.y, 2.5, 0, Math.PI * 2); ctx.fill();
      // Tiny tick label.
      if (showLabels) {
        ctx.fillStyle = 'rgba(255, 216, 107, 0.85)';
        ctx.font = '600 17px ui-monospace, SF Mono, Menlo, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('YOU ARE HERE', here.x + ringR + 4, here.y);
      }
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
      const { x, y } = skyToXY(b.alt, b.az, cx, cy, R, tilt);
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
  }, [size, bodies, ecliptic, starPositions, hover, showLabels, showStarfield, showBelowHorizon, tilt, pulse, showYouAreHere, location]);

  // Hover detection: cheap O(n) over the body list, screen-space distance.
  const onMove = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const cx = size.w / 2;
    const R = Math.min(size.w, size.h) / 2 - 40;
    const cy = size.h / 2 - Math.sin(tilt * Math.PI / 180) * size.h * 0.32;
    let best = null, bestD = 18;
    for (const b of bodies) {
      if (b.alt < 0 && !showBelowHorizon) continue;
      const { x, y } = skyToXY(b.alt, b.az, cx, cy, R, tilt);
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
