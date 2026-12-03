# Project proposal · Behind the Rain

**HSS 404 · Building Broadway, Track 2**

## Project question

How can a theatre create a convincing rainstorm on cue while recovering the water, protecting the stage and giving the crew control when something fails?

## Concept

Build an interactive exhibit inspired by the theatrical rain in *Singin’ in the Rain*. The audience first sees a stylized 1920s Hollywood street with façades, street lamps, a performer and an overhead rain rig. An engineering cutaway then exposes the system beneath the deck. A technical drawing connects the visible stage effect to the hidden water loop and the stage manager’s cue sequence.

The project brings together scenic design, lighting, choreography, water reuse and backstage operations. Lighting helps make drops visible, while the deck and drainage system let the effect be repeated with a predictable operating procedure.

## Design

- **Rain delivery.** A conceptual pump sends recovered water through filtration, treatment and temperature conditioning to an overhead manifold and distributed nozzles. The stage manager coordinates **Rain GO** with lighting and choreography.
- **Water recovery.** The slip-resistant deck directs water to edge drains. A waterproof tray collects runoff and returns it to the reservoir. Recirculation reduces makeup-water demand.
- **Failure response.** A blocked drain cuts return flow, so water accumulates on the deck and the reservoir level drops. At 35 L on the deck, the model isolates rain supply and latches the interlock.
- **Backstage reset.** The crew clears the blockage and lets residual water drain. An explicit inspection and reset authorizes the next cue.

| Design assumption | Conceptual value |
| --- | ---: |
| Performance deck | 12 × 8 m |
| Vertical rain fall | 4.6 m |
| Reservoir capacity and starting charge | 2,000 L and 1,600 L |
| Maximum rain supply | 400 L/min |
| Supply at 65% intensity | 260 L/min |
| Maximum available drainage | 480 L/min |
| High stage-water and low reservoir interlocks | 35 L and 100 L |

## Deliverables

- A browser exhibit with Audience, Engineering, Blueprint, and Safety views, component inspection, live telemetry and a cue log.
- An original [technical drawing](../assets/blueprint.svg) showing the plan, sectional view and recirculation schematic.
- A seven-scene class demonstration that can be completed in five minutes, with the presenter in control of all cues.
- A standalone HTML export for offline use and a static GitHub Pages deployment.

## How the prototype will be evaluated

1. At 65% intensity and full drainage capacity, verify that supply and return stabilize at 260 L/min while the reservoir remains at 1,600 L.
2. Block the drain during a cue and verify that the return drops to zero, the deck volume rises and the reservoir level falls. Confirm that the 35 L interlock stops the supply.
3. Clear the drain and demonstrate recovery. Confirm the alarm remains latched until inspection is acknowledged and the next rain cue becomes available.
4. Verify model inspection, viewport fit, fullscreen navigation, and operation in the offline build.

## Design limits

The dimensions, flow rates, capacities and thresholds are educational assumptions. The simulation tracks water volumes and safety states. The rain and flow graphics illustrate the process. A real production would require venue-specific structural, electrical, water hygiene, rigging and performer-safety design and review.

## References

- HSS 404 · Building Broadway, Final Project Instructions and rubric, Track 2.
- Theatrical rain system engineering. [Ingenia · Making it rain on stage](https://ingenia.org.uk/articles/making-it-rain-on-stage/)
- Stage and production terminology. [Theatrecrafts](https://www.theatrecrafts.com/)
