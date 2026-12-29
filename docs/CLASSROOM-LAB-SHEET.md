# QuantVision 3D — 15-Minute Classroom Lab Sheet

**For:** AP Physics, intro CS, linear algebra, quantum clubs, and economics / deep-tech classes
**Needs:** a laptop, tablet or phone with a modern browser. **No login, no installation.**
**Site:** https://quantvision-3d.vercel.app/

> **Scope note for teachers:** QuantVision models **one qubit** on the Bloch sphere. Multi-qubit
> systems and entanglement are outside its scope.

## 60-second onboarding

1. Open https://quantvision-3d.vercel.app/ and click **Launch playground** (or go straight to
   https://quantvision-3d.vercel.app/#/play).
2. Click **Walkthrough** in the top bar and step through the 7 highlighted stops. Each stop
   spotlights one part of the simulator and explains it.
3. Optional: open **Field Guide** on the right for live readouts, clickable state/gate chips and the
   Gate Sandbox used in Lab 2.

Key idea: the arrow on the sphere is the qubit's state. The polar angle **θ** (from the north pole)
sets the measurement odds, and the longitude angle **φ** is the relative phase.

---

## Lab 1 — Superposition & Measurement Odds (AP Physics / Intro CS) · ~5 min

**Open:** https://quantvision-3d.vercel.app/#/play?theta=90&phi=0

1. The link loads the equator state |+⟩ (θ = 90°, φ = 0°). Read P(|0⟩) and P(|1⟩) in the readout.
2. **Predict:** use P(|0⟩) = cos²(θ/2). For θ = 90°, what should P(|0⟩) be?
3. Click **Measure** 10 times. After each collapse, reload the link (or set θ back to 90°) before
   measuring again, because a measured qubit stays at the pole it collapsed to. Record how many
   times you got 0 and how many times you got 1.
4. Move the θ slider to 60° and 120°. Predict P(|0⟩) for each, then check the readout.
   (θ = 60° → 75%; θ = 120° → 25%.)

**Discuss:** Why doesn't 10 trials always give exactly 5 and 5? What happens to the spread as the
number of trials grows?

## Lab 2 — Relative Phase & Interference (Linear Algebra / Quantum Clubs) · ~5 min

**Open:** https://quantvision-3d.vercel.app/#/play?theta=90&phi=45

1. The link loads an equator state with φ = 45°. Confirm P(|0⟩) = 50%. Change φ with its slider:
   the arrow moves around the equator, but P(|0⟩) stays 50%.
2. Reset the qubit to |0⟩ (north pole).
3. Open **Field Guide → The math → Gate Sandbox**. Select a gate to preview its 2×2 matrix, then
   click **Apply … to Sphere**. Apply **H**, then **T**, then **H**, noting θ, φ and P(|0⟩) after
   each gate.

| Step | Where the arrow is | φ | P(0) |
|---|---|---|---|
| Start | North pole, \|0⟩ | – | 100% |
| After H | Equator, +x | 0° | 50% |
| After T | Equator | 45° | 50% |
| After H | Between the equator and the north pole | – | ≈ 85% |

**Discuss:** T only changed φ, and P(|0⟩) stayed 50%. Why did the final H then give about 85%
instead of 100% (which is what H·H = I would give without the T)? Answer: the second H turns the
relative phase into a difference in measurement odds. This is interference.

## Lab 3 — The Economics of Decoherence (Economics / Deep-Tech / Future Economists) · ~5 min

**Open:** https://quantvision-3d.vercel.app/#/play?theta=90&phi=0&t=60

1. The link loads the equator state after t = 60 µs of T1/T2 noise (defaults T1 = 100 µs,
   T2 = 80 µs).
2. In the hardware decoherence panel, drag **t** from 0 to 120 µs. Watch the arrow shrink from the
   surface into the sphere, the purity Tr ρ² fall below 1, and the translucent uncertainty halo
   appear around the arrow tip.
3. Try a longer T1 or T2 and repeat. Does the state stay pure for longer?

**Discuss:** Real quantum computers lose information over time, so computations must finish within
the coherence time, and errors must be corrected. Quantum error correction uses many physical
qubits to protect one logical qubit. Connect the three ideas:
- Shorter coherence times → more errors per computation → more error-correction overhead.
- More overhead → more qubits, control electronics, cooling and engineering → higher hardware
  capital expenditure (capex).
- Longer coherence times can therefore lower the cost of reaching a useful, fault-tolerant machine.

Note: the slider times are illustrative model values, not measurements of a specific processor.

---

## 5-Question Pre/Post Comprehension Check

Give this before Lab 1 and again after Lab 3. Compare the scores.

1. A qubit is at the north pole of the Bloch sphere. What is P(|0⟩)?
2. For a pure state, where on the Bloch sphere are the equal 50/50 superposition states?
3. True or false: changing only the relative phase φ of an equator state changes P(|0⟩).
4. After noise, the state arrow ends up inside the sphere. What does that mean about the purity
   Tr ρ²?
5. Why can short coherence times raise the cost of building a useful quantum computer?

### Answer key (teachers)

1. 100%. The north pole is |0⟩.
2. On the equator (θ = 90°), because P(|0⟩) = cos²(θ/2) = 1/2 there.
3. False. φ moves the arrow around the equator but leaves the Z-basis odds at 50/50. It matters
   when later gates turn that phase into interference (Lab 2).
4. The state is mixed: purity Tr ρ² < 1. Pure states lie on the surface, where Tr ρ² = 1.
5. More errors build up, so more error correction is needed. That takes more physical qubits and
   hardware, which raises capital costs. (Accept any answer linking coherence time → error rate →
   error-correction overhead → cost.)
