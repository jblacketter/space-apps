/* global React, ReactDOM, SolarSystem, useTweaks, TweaksPanel,
   TweakSection, TweakToggle, TweakRadio, TweakSlider, TweakButton */
const { useEffect, useState } = React;

function App() {
  const [tweaks, setTweak] = useTweaks(/*EDITMODE-BEGIN*/{
    "showLabels": true,
    "showRuler": false,
    "showBelts": true,
    "showStarfield": true,
    "tilt3d": 0,
    "speed": 0
  }/*EDITMODE-END*/);
  const [tweaksCollapsed, setTweaksCollapsed] = useState(false);

  // Forward tweaks to the SolarSystem component via window.__solarApi
  useEffect(() => {
    const api = window.__solarApi;
    if (!api) return;
    api.setShowLabels(tweaks.showLabels);
    api.setShowRuler(tweaks.showRuler);
    api.setShowBelts(tweaks.showBelts);
    api.setShowStarfield(tweaks.showStarfield);
    api.setTilt3d(Number(tweaks.tilt3d) || 0);
    api.setSpeed(tweaks.speed);
  }, [tweaks]);

  const variant = window.__variant || 'nasa';

  return (
    <>
      <SolarSystem variant={variant} />
      <div className={tweaksCollapsed ? 'ss-tweaks-collapsed' : ''}>
        <TweaksPanel title="Tweaks">
        <TweakSection title="Display">
          <TweakToggle label="Planet labels"
            value={tweaks.showLabels}
            onChange={(v) => setTweak('showLabels', v)} />
          <TweakToggle label="Asteroid + Kuiper belts"
            value={tweaks.showBelts}
            onChange={(v) => setTweak('showBelts', v)} />
          <TweakToggle label="Starfield"
            value={tweaks.showStarfield}
            onChange={(v) => setTweak('showStarfield', v)} />
          <TweakSlider label="Camera tilt"
            value={Number(tweaks.tilt3d) || 0}
            min={0} max={70} step={5} unit="°"
            onChange={(v) => setTweak('tilt3d', v)} />
        </TweakSection>
        <TweakSection title="Tools">
          <TweakToggle label="Distance ruler"
            value={tweaks.showRuler}
            onChange={(v) => setTweak('showRuler', v)} />
        </TweakSection>
        <TweakSection title="Animation speed (years/sec)">
          <TweakRadio
            value={String(tweaks.speed)}
            options={[
              { value: '0', label: 'Pause' },
              { value: '0.1', label: '0.1×' },
              { value: '0.5', label: '0.5×' },
              { value: '2', label: '2×' },
              { value: '10', label: '10×' },
            ]}
            onChange={(v) => setTweak('speed', parseFloat(v))}
          />
        </TweakSection>
      </TweaksPanel>
      </div>
      {tweaksCollapsed && (
        <button
          className="ss-tweaks-collapse-btn"
          onClick={() => setTweaksCollapsed(false)}
          title="Show tweaks panel"
        >⚙ TWEAKS</button>
      )}
      {!tweaksCollapsed && (
        <button
          className="ss-tweaks-collapse-btn"
          style={{ right: 410, bottom: 24 }}
          onClick={() => setTweaksCollapsed(true)}
          title="Hide tweaks panel"
        >▾ HIDE</button>
      )}
    </>
  );
}

ReactDOM.createRoot(document.getElementById('app')).render(<App />);
