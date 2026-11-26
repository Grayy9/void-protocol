# v1.2.4 — Combat awareness and HUD efficiency

User request: continue iterating and optimizing the existing game. Keep the existing static Canvas engine, centered reticle, two roles and private Site destination.

## Scope and acceptance

- Target card: the actual living enemy under the centered aiming ray, with name, HP and distance; respect cover, height and range. Show blade reach using the real slash predicate. Hide immediately after losing or killing the target.
- Damage compass: a short directional arc around the reticle plus attack name. Track the incoming projectile's actual approach, or the attacker for dash/area damage. Rotate relative to current view. Dodge creates no false hit cue; shield absorption uses a distinct color. Freeze with pause and clear between runs/waves.
- HUD: refresh changing life/shield/cooldown numbers at the existing 20 Hz info cadence, preserve immediate event-driven updates. No animation of the aiming ray or center position.
- Existing focus/visibility pause behavior: regression tests for freezing and explicit resume, including details opened before focus is lost.

## Phases

1. Inspect source and baseline checks — complete (36 tests pass).
2. Add failing behavior tests — complete (missing awareness and details-focus regression reproduced before fixes).
3. Implement and verify both roles — complete (47 tests, syntax checks, browser flows and narrow-screen fixture checks).
4. Document, package, preserve private access, deploy — complete. Private deployment succeeded at the established URL, deployment appgdep_6b079f98f62881918d0611e5df0b3f05, source 4457e8775f1a8ba7dd8eff6eb9ba527ee9906909.
