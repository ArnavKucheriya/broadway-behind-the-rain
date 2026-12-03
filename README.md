# Behind the Rain

**The hidden engineering of Broadway stage magic** · HSS 404 · Building Broadway, Track 2

An interactive 3D exhibit inspired by *Singin’ in the Rain*. Start with an audience-facing street set, reveal the water system below the deck, and follow a theatrical rain cue through circulation, a safety trip, and backstage recovery.

[Open the live exhibit](https://arnavkucheriya.github.io/behind-the-rain/) · [Open the standalone HTML](https://arnavkucheriya.github.io/behind-the-rain/standalone.html) · [Read the project proposal](docs/proposal.md)

![Audience view during a live rain cue, with stage controls and four telemetry readings on screen](docs/images/audience.png)

## Explore the exhibit

| View | What it shows |
| --- | --- |
| **Audience** | The 1920s Hollywood-inspired street, performer, overhead rain manifold, and theatrical lighting. |
| **Engineering** | The hidden recovery equipment and an exploded assembly showing how the deck, collection tray and service bay fit together. |
| **Blueprint** | A stage plan, cross-section and process diagram. Each drawing can be enlarged, and the full sheet is available as an SVG. |
| **Safety & reset** | How a blocked drain changes live telemetry, trips an interlock and requires a crew inspection before the next cue. |
| **About** | Course context, engineering assumptions and references. |

![Exploded engineering view showing the rain rig, scenery, performance deck, collection tray and recovery equipment](docs/images/engineering.png)

### Follow the water

Water moves from the reservoir through the pump, filtration and treatment, and temperature conditioning to the overhead manifold. It falls onto the performance deck and returns through the edge drains and waterproof collection tray. Recirculation reduces the makeup water needed to repeat a cue.

![Blueprint view tracing the closed loop from the recovery reservoir to the rain manifold and back](docs/images/blueprint.png)

[Open the original vector blueprint](assets/blueprint.svg)

### Test a blocked drain

1. Press **Rain GO** at 65% rain intensity and 100% drainage capacity. Supply and return settle at 260 L/min.
2. Turn on **Blocked drain**. Return falls to zero, water accumulates on the deck and the reservoir level drops. At 35 L on the deck, the high-water interlock cuts supply and latches the alarm.
3. Turn off **Blocked drain**. Watch the remaining water return to the reservoir, then choose **Inspect & reset** when available. The system returns to **READY**.

**Rain STOP** ends a normal cue and leads to inspection. **Emergency stop** isolates the supply and latches the alarm.

![Safety view after a real simulated blockage, with the interlock tripped at 35 L and rain supply at zero](docs/images/safety.png)

## Class demonstration

Open **Class demo** or **Fullscreen demo** for a manually paced walkthrough. All rain and fault cues are operated from Stage controls.

| Time | Scene | Focus |
| --- | --- | --- |
| 0:00–0:30 | The theatrical illusion | Introduce the street set and its inspiration. |
| 0:30–1:15 | Creating rainfall | Call Rain GO and show the effect of intensity and lighting. |
| 1:15–2:15 | Behind the curtain | Reveal the collection tray, reservoir and service equipment. |
| 2:15–3:00 | The closed-loop water system | Trace supply and return on the blueprint. |
| 3:00–4:00 | What happens when something fails? | Block a drain and watch the automatic interlock. |
| 4:00–4:40 | Backstage recovery | Clear the blockage, drain the stage and confirm inspection. |
| 4:40–5:00 | Engineering serves the art | Return to the street set and summarize the design limits. |

Use **Back** and **Next** to change scenes. **Pause model** freezes the simulation while the scene remains interactive. **Restart** restores the ready model for another run. **Page Up**, **Page Down** and **P** are shortcuts when focus is outside the canvas and form inputs.

Drag the model to orbit, Shift-drag or right-drag to pan, and scroll to zoom. With the canvas focused, use the arrow keys and `+` or `−`. Click a component to open **Component Inspector**, or use **Locate in engineering view** to focus the selected part. **Fit** restores the camera.

## Run locally

Node.js 18 or later builds and tests the project. There are no npm dependencies.

```sh
npm run check
npm test
npm run build
python -m http.server 8000 --directory dist
```

Open [localhost:8000](http://localhost:8000). For offline use, open `dist/standalone.html` directly or save the linked standalone HTML to your computer. On Windows, use `py` for Python or `npm.cmd` if PowerShell blocks the npm script shim.

## Model and engineering limits

| Parameter | Conceptual value |
| --- | ---: |
| Stage footprint | 12 × 8 m |
| Rain fall | 4.6 m |
| Reservoir capacity / initial charge | 2,000 L / 1,600 L |
| Maximum rain supply / supply at 65% | 400 L/min / 260 L/min |
| Maximum available drainage | 480 L/min |
| High stage-water / low reservoir trip | 35 L / 100 L |

The simulation conserves water across the reservoir, stage and emergency containment. An integration step of at most 0.1 simulation seconds caps return by water availability and drainage capacity. The model starts at 1× speed and also supports 0.5×, 2× and 5×. Rain particles and flow traces illustrate the water balance. A real installation requires venue-specific structural, electrical, water hygiene, rigging and performer-safety design.

WebGL is the primary renderer. The Canvas 2D fallback uses the same 3D geometry and camera, with some possible differences in surface order. The app works without external runtime assets or services.

## Source and deployment

| Path | Role |
| --- | --- |
| [`index.html`](index.html), [`src/style.css`](src/style.css) | Viewport-constrained dashboard and responsive panels |
| [`src/app.js`](src/app.js), [`src/presentation.js`](src/presentation.js) | Controls, telemetry, cue history and class scenes |
| [`src/simulation.js`](src/simulation.js) | Water balance and interlock state |
| [`src/renderer.js`](src/renderer.js), [`src/components.js`](src/components.js) | Geometry, camera, component picking and descriptions |
| [`assets/blueprint.svg`](assets/blueprint.svg), [`docs/proposal.md`](docs/proposal.md) | Technical drawing and project proposal |
| [`tests/`](tests/), [`scripts/build.js`](scripts/build.js) | Regression tests, static output and standalone export |

The [GitHub Actions deployment workflow](https://github.com/ArnavKucheriya/behind-the-rain/actions/workflows/deploy.yml) runs the syntax check, tests and build, then publishes `dist/` to GitHub Pages. It runs on pushes to `main` and can also be started manually in Actions. In a fresh fork, enable **Settings → Pages → Source → GitHub Actions** to use the same workflow. [GitHub Pages publishing source guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## References

- HSS 404 · Building Broadway, Final Project Instructions and rubric, Track 2.
- Theatrical water effect engineering. [Ingenia · Making it rain on stage](https://ingenia.org.uk/articles/making-it-rain-on-stage/)
- Theatre terminology and production context. [Theatrecrafts](https://www.theatrecrafts.com/)
