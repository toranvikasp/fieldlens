// ------------------------------------------------------------
// APP: the page.
//  - The 3D scene sits fixed behind everything.
//  - A very tall empty "story" block gives us room to scroll.
//    Scroll position → story.target (0..1) → the scene animates.
//  - Captions and panels appear for each stage of the story.
//  - After the story, normal website sections cover the scene.
// ------------------------------------------------------------
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { story, clamp } from './story.js'
import { ScanHud, AiCard, Report, Passport } from './ui/Overlays.jsx'

const Scene = lazy(() => import('./three/Scene.jsx'))

const STAGES = ['Farm', 'Fly', 'Scan', 'Detect', 'Report', 'Passport']

const CAPTIONS = [
  { k: 'FieldLens · Farm intelligence', h: 'See every farm. Down to a single leaf.', p: 'Drones, AI and satellite data turn an ordinary field into a living, verified digital record.' },
  { k: 'Step 1 · Fly', h: 'The drone takes off.', p: 'An automatic flight plan covers every acre at 20 metres, no pilot skills needed.' },
  { k: 'Step 2 · Scan', h: 'Every plant, measured.', p: 'Multispectral cameras map crop health row by row. Green is thriving, yellow is stressed, red needs action.' },
  { k: 'Step 3 · Detect', h: 'AI spots the problem on the leaf.', p: 'The scan zooms into the red zone and identifies the disease before it spreads to the whole field.' },
  { k: 'Step 4 · Report', h: 'The whole farm, scanned.', p: 'A clear health map with problem zones marked, ready for the farmer and the agronomist.' },
  { k: 'Step 5 · Verify', h: 'Digital Farm Passport is ready.', p: 'Boundary, crop and health in one trusted record that banks and insurers can rely on.' },
]

function Logo() {
  return (
    <span className="logo">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="14" cy="14" r="10" fill="none" stroke="#9cf27a" strokeWidth="3" />
        <path d="M21 21l7 7" stroke="#9cf27a" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M9 17c1-5 4-8 10-8-1 5-4 8-10 8z" fill="#9cf27a" />
      </svg>
      FieldLens
    </span>
  )
}

export default function App() {
  const storyRef = useRef(null)
  const [stage, setStage] = useState(0)
  const [active, setActive] = useState(true)
  const [ready, setReady] = useState(false)
  const small = typeof window !== 'undefined' && window.innerWidth < 760

  if (typeof window !== 'undefined') window.__story = story   // handy for testing in the browser console

  // scroll → story progress
  useEffect(() => {
    const onScroll = () => {
      const el = storyRef.current
      const total = el.offsetHeight - window.innerHeight
      story.target = clamp(window.scrollY / total)
      setActive(window.scrollY < el.offsetHeight + 50)   // stop rendering 3D once it is covered
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll) }
  }, [])

  useEffect(() => { const t = setTimeout(() => setReady(true), 400); return () => clearTimeout(t) }, [])

  const jump = (i) => {
    const marks = [0, 0.16, 0.42, 0.73, 0.83, 0.97]
    const el = storyRef.current
    window.scrollTo({ top: marks[i] * (el.offsetHeight - window.innerHeight), behavior: 'smooth' })
  }

  return (
    <>
      <header className="nav">
        <div className="wrap nav-in">
          <a href="#top" onClick={(e) => { e.preventDefault(); jump(0) }}><Logo /></a>
          <nav className="links">
            <a href="#how">How it works</a>
            <a href="#who">Who it's for</a>
          </nav>
          <a className="btn btn-acc btn-sm" href="#contact">Request a demo</a>
        </div>
      </header>

      {/* the 3D world, fixed behind the page */}
      <div className="scene" aria-hidden="true" style={{ visibility: active ? 'visible' : 'hidden' }}>
        <Suspense fallback={null}>
          <Scene onStage={setStage} quality={small ? 0.62 : 1} effects={!small} active={active} />
        </Suspense>
        <div className={`loader ${ready ? 'gone' : ''}`}><Logo /><p>Preparing the farm…</p></div>
      </div>

      {/* fixed overlays */}
      <div className="overlay" style={{ visibility: active ? 'visible' : 'hidden' }}>
        <div className="shade" />
        {CAPTIONS.map((c, i) => (
          <div key={i} className={`cap ${stage === i ? 'on' : ''} ${i === 5 ? 'cap-left-top' : ''}`} aria-hidden={stage !== i}>
            <p className="k">{c.k}</p>
            {i === 0 ? <h1>{c.h}</h1> : <h2>{c.h}</h2>}
            <p className="p">{c.p}</p>
            {i === 0 && (
              <div className="row">
                <button className="btn btn-acc" onClick={() => jump(1)} tabIndex={stage === 0 ? 0 : -1}>Watch the scan</button>
                <a className="btn btn-ghost" href="#contact" tabIndex={stage === 0 ? 0 : -1}>Request a demo</a>
              </div>
            )}
          </div>
        ))}

        <ScanHud on={stage === 2} />
        <AiCard on={stage === 3} />
        <Report on={stage === 4} />
        <Passport on={stage === 5} />

        <nav className="rail" aria-label="Story steps">
          {STAGES.map((s, i) => (
            <button key={s} className={stage === i ? 'on' : ''} onClick={() => jump(i)}>
              <span>{s}</span><i />
            </button>
          ))}
        </nav>
        <div className={`hint ${stage === 0 ? '' : 'gone'}`}><i />Scroll to fly</div>
      </div>

      {/* tall empty block that we scroll through */}
      <div id="top" ref={storyRef} className="story" />

      {/* ---------- normal sections ---------- */}
      <main className="after">
        <section id="how" className="band">
          <div className="wrap">
            <h2 className="title">From field to finance in one flight.</h2>
            <div className="steps">
              {[
                ['Fly', 'Automatic drone flights map every acre in minutes.'],
                ['Scan', 'Multispectral images measure the health of each plant.'],
                ['Detect', 'AI flags pests and disease early, checked by agronomists.'],
                ['Verify', 'A Digital Farm Passport proves boundary, crop and health.'],
              ].map(([t, d], i) => (
                <div className="step" key={t}><b>{i + 1}</b><h3>{t}</h3><p>{d}</p></div>
              ))}
            </div>
          </div>
        </section>

        <section id="who" className="band band-alt">
          <div className="wrap">
            <h2 className="title">One record, trusted by everyone.</h2>
            <div className="who">
              {[
                ['Farmers & FPOs', 'Early alerts, crop advice and easier access to credit.'],
                ['Banks', 'Verified land and crop data for faster, safer loans.'],
                ['Insurers', 'Field-level evidence for quick and fair claims.'],
                ['Agri companies', 'Reliable supply forecasts and traceable produce.'],
              ].map(([t, d]) => (
                <div key={t}><h3>{t}</h3><p>{d}</p></div>
              ))}
            </div>
          </div>
        </section>

        <section id="contact" className="wrap cta-wrap">
          <div className="cta">
            <div>
              <h2>See your own farm like this.</h2>
              <p>Book a pilot scan and get your Digital Farm Passport.</p>
            </div>
            <button className="btn btn-dark" onClick={() => jump(0)}>Replay the story</button>
          </div>
          <p className="foot">FieldLens is a concept demo. All farms, numbers and results shown are sample data.</p>
        </section>
      </main>
    </>
  )
}
