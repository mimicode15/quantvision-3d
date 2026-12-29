# QuantVision 3D

[![Backend tests](https://github.com/mimicode15/quantvision-3d/actions/workflows/test-backend.yml/badge.svg)](https://github.com/mimicode15/quantvision-3d/actions/workflows/test-backend.yml)
[![Frontend checks](https://github.com/mimicode15/quantvision-3d/actions/workflows/test-frontend.yml/badge.svg)](https://github.com/mimicode15/quantvision-3d/actions/workflows/test-frontend.yml)

QuantVision is a browser-based, single-qubit Bloch sphere simulator. It shows how quantum gates,
measurement and T1/T2 hardware noise move one qubit, and it can be driven with the mouse, sliders,
or hand gestures tracked locally in the browser.

- **Live site:** https://quantvision-3d.vercel.app/
- **Backend API:** https://quantvision-api.onrender.com (interactive docs at https://quantvision-api.onrender.com/docs)
- **Source:** https://github.com/mimicode15/quantvision-3d

![QuantVision 3D Demo](docs/demo.gif)

## Features

- **3D Bloch sphere** rendered with Three.js: a frosted-glass shell with muted teal Fresnel rim
  lighting and engraved latitude/longitude lines, a precision state-vector needle, an equatorial
  projection line, and a fading trail that traces the vector's recent path.
- **Ghost gate previews:** hovering a gate (X, Y, Z, H, S, T) draws a dashed arc showing where the
  vector will rotate before you click.
- **Noise and measurement visuals:** an uncertainty halo appears around the shortened vector when the
  state becomes mixed, and **Measure** plays a ripple along the Z axis as the state collapses to
  |0⟩ or |1⟩.
- **Local hand tracking** with MediaPipe: pinch and move vertically to change θ, pinch and tilt the
  wrist to change φ, hold an open palm to measure. Camera frames are processed in the browser and are
  never uploaded.
- **7-step Spotlight Walkthrough** on the simulator page that highlights and explains each control
  region in turn.
- **Live two-way Field Guide:** a side panel whose live readouts follow the sphere, with clickable
  state, gate and camera chips, a 4-step guided tour, an equation and 2×2 density-matrix explorer, a
  gate matrix sandbox, a T1/T2 decoherence sandbox, and a ⌘K command palette.
- **Animated glossary:** technical terms carry a dotted underline and open a small card with a
  plain-English definition and a tiny animated diagram.
- **Curated archive** at #/resources: a directory of learning resources.
- **Shareable deep links**, for example #/play?theta=90&phi=45&t=60.
- **Backend warm-up:** opening the site sends one silent GET /health ping per browser session so the
  free-tier Render backend starts waking up before it is needed.

## Scientific scope

QuantVision models **one qubit** on the Bloch sphere:

- A pure state is |ψ⟩ = cos(θ/2)|0⟩ + e^(iφ) sin(θ/2)|1⟩ and lies on the surface of the sphere.
- Measurement probabilities in the computational (Z) basis are P(|0⟩) = cos²(θ/2) and
  P(|1⟩) = sin²(θ/2). The relative phase φ does not change these odds, but it does change how later
  gates interfere.
- Noise is modelled with amplitude damping (T1) and phase damping (T2), with T2 ≤ 2·T1. The resulting
  mixed state is described by a density matrix ρ and lies inside the sphere, with purity
  Tr ρ² < 1.

**Multi-qubit systems and entanglement are outside the scope of the Bloch sphere** and are not
simulated. The T1/T2 sliders use illustrative time scales in microseconds; they are not calibrated
to a specific processor.

## For teachers and clubs

A printable 15-minute classroom lab sheet with deep links and a pre/post comprehension check is in
[docs/CLASSROOM-LAB-SHEET.md](docs/CLASSROOM-LAB-SHEET.md). No login or installation is required for
students.

## Local setup

Requirements: Node.js 22+, Python 3.12.

~~~bash
# Frontend
cd frontend
npm install
npm run setup-vision   # downloads the MediaPipe wasm runtime and hand model (not committed)
npm run dev            # http://localhost:5173

# Backend (second terminal)
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn main:app --reload   # http://127.0.0.1:8000/docs
~~~

The frontend talks to http://localhost:8000 in development. To point it elsewhere, set
VITE_API_URL (see frontend/.env.example). The simulator itself computes states in the browser, so it
keeps working when the backend is asleep or offline.

## Verification suite

~~~bash
# Frontend: formatting, types, lint, unit tests, production build
cd frontend
npm run format && npm run typecheck && npm run lint && npm test -- --run && npm run build

# Backend: physics engine, API and Qiskit parity
cd ../backend
source .venv/bin/activate
pytest -v
pytest tests/test_qiskit_sync.py -v   # compares gates, Bloch vectors, probabilities, density matrices and T1/T2 channels with Qiskit / Qiskit Aer
ruff check .
~~~

The frontend and backend also share reference fixtures in shared/fixtures/, which the frontend math
tests load directly.

To check that every external link on the resources page still responds:

~~~bash
cd frontend
grep -oE 'https://[^"]+' src/content/resources.ts | sort -u | while read -r url; do
  code=$(curl -s -o /dev/null -w "%{http_code}" -L --max-time 10 "$url")
  printf "%s  %s\n" "$code" "$url"
done
~~~

## API (backend)

| Endpoint | Purpose |
|---|---|
| GET /health | Liveness check; also used by the frontend warm-up ping |
| POST /state | Amplitudes, probabilities, Bloch vector, density matrix and purity for (θ, φ) |
| POST /gates/apply | Apply a sequence of gates; returns the final state and a Bloch-vector trace |
| POST /noise/parameters | T1/T2 decay parameters (γ, λ, surviving population and coherence) |
| POST /noise/evolve | The mixed state after a time t of T1/T2 noise |

## License

Released under the [MIT License](LICENSE).

## Try It: Shareable Deep Links

Every simulator state is a URL. `theta` is the polar angle (0–180°), `phi` is the relative phase (0–360°), and `t` is the elapsed decoherence time in μs.

| State | What you'll see | Link |
|---|---|---|
| \|0⟩ (north pole) | Always measures 0 | [Open](https://quantvision-3d.vercel.app/#/play?theta=0&phi=0) |
| \|1⟩ (south pole) | Always measures 1 | [Open](https://quantvision-3d.vercel.app/#/play?theta=180&phi=0) |
| \|+⟩ (equator) | 50/50 superposition | [Open](https://quantvision-3d.vercel.app/#/play?theta=90&phi=0) |
| \|+i⟩ (equator, φ = 90°) | Same 50/50 odds, different phase | [Open](https://quantvision-3d.vercel.app/#/play?theta=90&phi=90) |
| Tilted state | P(0) = cos²(θ/2) ≈ 25% | [Open](https://quantvision-3d.vercel.app/#/play?theta=120&phi=45) |
| Decohering \|+⟩ | Vector shrinks inside, Tr ρ² < 1 | [Open](https://quantvision-3d.vercel.app/#/play?theta=90&phi=0&t=60) |

Classroom labs built on these links are in [docs/CLASSROOM-LAB-SHEET.md](docs/CLASSROOM-LAB-SHEET.md).
