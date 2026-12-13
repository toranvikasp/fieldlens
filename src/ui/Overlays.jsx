// ------------------------------------------------------------
// OVERLAYS: the 2D panels shown on top of the 3D scene
//   ScanHud     live scan progress (updates every frame without re-rendering React)
//   AiCard      the disease detection result
//   Report      the whole-farm scan summary
//   Passport    the Digital Farm Passport card
// All numbers are sample data for the demo.
// ------------------------------------------------------------
import { useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { story, range, FARM, plotHealth, plotName, TARGET, dronePos } from '../story.js'

export function ScanHud({ on }) {
  const pct = useRef(), bar = useRef(), alt = useRef(), area = useRef()
  useEffect(() => {
    let raf
    const tick = () => {
      const k = range(story.p, 0.29, 0.55)
      if (pct.current) {
        pct.current.textContent = Math.round(k * 100) + '%'
        bar.current.style.width = k * 100 + '%'
        alt.current.textContent = dronePos(story.p).y.toFixed(1) + ' m'
        area.current.textContent = (k * 1.92).toFixed(2) + ' / 1.92 ac'
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <div className={`hud ${on ? 'on' : ''}`} aria-hidden={!on}>
      <div className="hud-top"><span className="dot" /> Multispectral scan <b ref={pct}>0%</b></div>
      <div className="hud-bar"><div ref={bar} /></div>
      <div className="hud-grid">
        <div><span>Altitude</span><b ref={alt}>0 m</b></div>
        <div><span>Speed</span><b>6.2 m/s</b></div>
        <div><span>Area</span><b ref={area}>0 ac</b></div>
        <div><span>Bands</span><b>RGB · NIR</b></div>
      </div>
      <div className="legend">
        <span><i style={{ background: '#1fc73d' }} />Healthy</span>
        <span><i style={{ background: '#fac71f' }} />Stressed</span>
        <span><i style={{ background: '#db2414' }} />Critical</span>
      </div>
    </div>
  )
}

export function AiCard({ on }) {
  return (
    <div className={`panel ai ${on ? 'on' : ''}`} aria-hidden={!on}>
      <p className="tag red">AI detection · Plot {plotName(TARGET.c, TARGET.r)}</p>
      <h3>Bacterial leaf blight</h3>
      <div className="conf"><span>Confidence</span><b>94%</b></div>
      <div className="meter"><div style={{ width: '94%' }} /></div>
      <dl>
        <div><dt>Stage</dt><dd>Early</dd></div>
        <div><dt>Affected</dt><dd>≈ 8% of plot</dd></div>
        <div><dt>Spread risk</dt><dd>High (humid)</dd></div>
      </dl>
      <p className="small">Next step: agronomist review within 48 h, then treat only the affected zone.</p>
      <p className="sample">Sample result</p>
    </div>
  )
}

function MiniMap() {
  // tiny map of the 24 plots coloured by health
  const color = (h) => (h < 0.3 ? '#db2414' : h < 0.7 ? '#fac71f' : '#1fc73d')
  const cells = []
  for (let r = 0; r < FARM.rows; r++) for (let c = 0; c < FARM.cols; c++) cells.push({ c, r, h: plotHealth(c, r) })
  return (
    <svg viewBox="0 0 120 80" className="minimap" role="img" aria-label="Farm health map">
      <rect x="1" y="1" width="118" height="78" rx="3" fill="none" stroke="#ffc84a" strokeWidth="1.6" />
      {cells.map(({ c, r, h }) => (
        <rect key={`${c}${r}`} x={4 + c * 19} y={4 + r * 18.5} width="17" height="16.5" rx="1.5" fill={color(h)} opacity=".85" />
      ))}
    </svg>
  )
}

export function Report({ on }) {
  return (
    <div className={`panel report ${on ? 'on' : ''}`} aria-hidden={!on}>
      <p className="tag">Scan complete · Today</p>
      <h3>Farm health score <b className="big">82</b><span className="muted">/100</span></h3>
      <div className="bars">
        {[['Healthy', 18, '#1fc73d'], ['Stressed', 5, '#fac71f'], ['Critical', 1, '#db2414']].map(([l, n, c]) => (
          <div key={l} className="bar-row">
            <span>{l}</span>
            <div className="track"><div style={{ width: `${(n / 24) * 100}%`, background: c }} /></div>
            <b>{n} plots</b>
          </div>
        ))}
      </div>
      <dl>
        <div><dt>Area</dt><dd>1.92 acres</dd></div>
        <div><dt>Flight</dt><dd>6 min 40 s</dd></div>
        <div><dt>Images</dt><dd>1,284</dd></div>
      </dl>
      <p className="sample">Sample data</p>
    </div>
  )
}

export function Passport({ on }) {
  const [toast, setToast] = useState('')
  const share = (who) => { setToast(`Demo: secure link created for the ${who}`); setTimeout(() => setToast(''), 2200) }
  return (
    <div className={`passport ${on ? 'on' : ''}`} aria-hidden={!on}>
      <div className="pp-head">
        <div>
          <p className="tag gold">Digital Farm Passport</p>
          <h3>FL-TN-2026-04817</h3>
        </div>
        <div className="stamp">Verified</div>
      </div>
      <div className="pp-body">
        <MiniMap />
        <dl>
          <div><dt>Location</dt><dd>Thanjavur, Tamil Nadu</dd></div>
          <div><dt>Area</dt><dd>1.92 acres · 24 plots</dd></div>
          <div><dt>Crop</dt><dd>Paddy (Samba season)</dd></div>
          <div><dt>Health score</dt><dd>82 / 100</dd></div>
          <div><dt>Soil moisture</dt><dd>34%</dd></div>
          <div><dt>Boundary</dt><dd>GIS verified</dd></div>
        </dl>
      </div>
      <div className="pp-foot">
        <QRCodeSVG value="FIELDLENS|FL-TN-2026-04817|DEMO" size={74} bgColor="#ffffff" fgColor="#0b1a12" />
        <div className="pp-actions">
          <button className="btn btn-acc" onClick={() => share('bank')} tabIndex={on ? 0 : -1}>Share with bank</button>
          <button className="btn btn-ghost" onClick={() => share('insurer')} tabIndex={on ? 0 : -1}>Share with insurer</button>
        </div>
      </div>
      {toast && <p className="toast">{toast}</p>}
      <p className="sample">Sample farm · demo data</p>
    </div>
  )
}
