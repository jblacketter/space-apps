/* global React, ReactDOM, SkyView, LocationPanel, loadSavedLocation,
   useTweaks, TweaksPanel, TweakSection, TweakToggle, TweakRadio, TweakButton */
const { useEffect, useRef, useState } = React;

// Speed presets in simulated seconds per real second.
// 0 = paused; 1 = real-time; up to ~1 week per second for a "watch the sky spin" view.
const SPEEDS = [
  { value: '0',       label: 'Pause' },
  { value: '1',       label: 'Real-time' },
  { value: '60',      label: '1 min/s' },
  { value: '3600',    label: '1 hr/s' },
  { value: '86400',   label: '1 day/s' },
];

function fmtDate(d) {
  return d.toLocaleString(undefined, {
    weekday: 'short', year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

function App() {
  const [location, setLocation] = useState(loadSavedLocation());
  const [date, setDate] = useState(new Date());
  const [tweaks, setTweak] = useTweaks(/*EDITMODE-BEGIN*/{
    "showLabels": true,
    "showEcliptic": true,
    "showBelowHorizon": true,
    "showStarfield": true,
    "showYouAreHere": true,
    "tilt": 22,
    "speed": 0
  }/*EDITMODE-END*/);
  // Tiny first-run onboarding card. Persisted so a returning visitor doesn't
  // see it again — the goal is one helpful sentence, not a permanent legend.
  const [showHint, setShowHint] = useState(() => {
    try { return !localStorage.getItem('ev-hint-dismissed'); }
    catch (e) { return true; }
  });
  const dismissHint = () => {
    setShowHint(false);
    try { localStorage.setItem('ev-hint-dismissed', '1'); } catch (e) {}
  };
  const [tweaksCollapsed, setTweaksCollapsed] = useState(false);
  const speedRef = useRef(tweaks.speed);
  speedRef.current = tweaks.speed;

  // Remember the last non-zero speed so the Play button can resume at it.
  const lastPlaySpeedRef = useRef(tweaks.speed || 3600);
  if (tweaks.speed !== 0) lastPlaySpeedRef.current = tweaks.speed;
  const isPlaying = tweaks.speed !== 0;
  const togglePlay = () =>
    setTweak('speed', isPlaying ? 0 : (lastPlaySpeedRef.current || 3600));

  // Simulation clock. We advance from a wall-clock anchor so that switching
  // speeds doesn't snap the date — wall-clock delta × speed is just added.
  useEffect(() => {
    let last = performance.now();
    let raf;
    const tick = (now) => {
      const dt = (now - last) / 1000;
      last = now;
      const s = Number(speedRef.current) || 0;
      if (s !== 0) {
        setDate((d) => new Date(d.getTime() + dt * s * 1000));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const resetNow = () => setDate(new Date());
  const stepBy = (seconds) => setDate((d) => new Date(d.getTime() + seconds * 1000));

  return (
    <div className="ev-root">
      <header className="ev-header">
        <div className="ev-brand">
          <span className="ev-brand-mark">◈</span>
          <div>
            <div className="ev-brand-title">EARTH VIEW</div>
            <div className="ev-brand-sub">solar system from where you stand</div>
          </div>
        </div>
        <LocationPanel location={location} onChange={setLocation} />
      </header>

      <SkyView
        location={location}
        date={date}
        showLabels={tweaks.showLabels}
        showEcliptic={tweaks.showEcliptic}
        showBelowHorizon={tweaks.showBelowHorizon}
        showStarfield={tweaks.showStarfield}
        showYouAreHere={tweaks.showYouAreHere}
        tilt={tweaks.tilt}
      />

      {showHint && location && (
        <div className="ev-hint" role="note">
          <div className="ev-hint-dot" aria-hidden="true"></div>
          <div className="ev-hint-body">
            <strong>You’re standing here, looking up.</strong>
            <span> The horizon ring is what you’d see if you spun in place — anything inside it is in your sky right now.</span>
          </div>
          <button className="ev-hint-close" onClick={dismissHint} aria-label="Dismiss">×</button>
        </div>
      )}

      <div className="ev-clock">
        <button className="ev-clock-btn" onClick={() => stepBy(-3600)} title="−1 hour">‹‹</button>
        <button className="ev-clock-btn" onClick={() => stepBy(-60)} title="−1 minute">‹</button>
        <button
          className={`ev-clock-btn play${isPlaying ? ' is-playing' : ''}`}
          onClick={togglePlay}
          title={isPlaying ? 'Pause' : 'Play'}
        >{isPlaying ? '❚❚ PAUSE' : '▶ PLAY'}</button>
        <div className="ev-clock-time">
          <div className="ev-clock-date">{fmtDate(date)}</div>
          {location && (
            <div className="ev-clock-loc">
              {location.lat.toFixed(3)}°, {location.lon.toFixed(3)}°
            </div>
          )}
        </div>
        <button className="ev-clock-btn" onClick={() => stepBy(60)} title="+1 minute">›</button>
        <button className="ev-clock-btn" onClick={() => stepBy(3600)} title="+1 hour">››</button>
        <button className="ev-clock-btn primary" onClick={resetNow} title="Jump to now">NOW</button>
      </div>

      <div className={tweaksCollapsed ? 'ss-tweaks-collapsed' : ''}>
        <TweaksPanel title="Earth View">
          <TweakSection label="Display">
            <TweakToggle label="Labels"
              value={tweaks.showLabels}
              onChange={(v) => setTweak('showLabels', v)} />
            <TweakToggle label="Ecliptic line"
              value={tweaks.showEcliptic}
              onChange={(v) => setTweak('showEcliptic', v)} />
            <TweakToggle label="Below-horizon (ghost)"
              value={tweaks.showBelowHorizon}
              onChange={(v) => setTweak('showBelowHorizon', v)} />
            <TweakToggle label="Starfield"
              value={tweaks.showStarfield}
              onChange={(v) => setTweak('showStarfield', v)} />
            <TweakToggle label="You-are-here pulse"
              value={tweaks.showYouAreHere}
              onChange={(v) => setTweak('showYouAreHere', v)} />
          </TweakSection>
          <TweakSection label="Camera tilt">
            <TweakRadio
              value={String(tweaks.tilt)}
              options={[
                { value: '0',  label: 'Flat' },
                { value: '22', label: 'Tilt' },
                { value: '40', label: 'Lean' },
              ]}
              onChange={(v) => setTweak('tilt', Number(v))}
            />
          </TweakSection>
          <TweakSection label="Speed">
            <TweakRadio
              value={String(tweaks.speed)}
              options={SPEEDS}
              onChange={(v) => setTweak('speed', Number(v))}
            />
          </TweakSection>
          <TweakSection label="Time">
            <TweakButton label="Reset to now" onClick={resetNow} secondary />
          </TweakSection>
        </TweaksPanel>
      </div>
      {tweaksCollapsed && (
        <button
          className="ev-tweaks-collapse-btn"
          onClick={() => {
            setTweaksCollapsed(false);
            // Tell the panel to open itself (works whether or not we're in a host).
            window.postMessage({ type: '__activate_edit_mode' }, '*');
          }}
          title="Show tweaks panel"
        >⚙ TWEAKS</button>
      )}
      {!tweaksCollapsed && (
        <button
          className="ev-tweaks-collapse-btn"
          style={{ right: 312, bottom: 24 }}
          onClick={() => {
            setTweaksCollapsed(true);
            window.postMessage({ type: '__deactivate_edit_mode' }, '*');
          }}
          title="Hide tweaks panel"
        >▾ HIDE</button>
      )}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('app')).render(<App />);
