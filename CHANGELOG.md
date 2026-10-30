# Changelog

## 2.1.0 — 2026-10-30

Updated from the calculation engine in `RTS_Cooling_Load_RiE_v11.zip` (software metadata dated 2026-10-22).

- Rebuild the cyclic radiant heat-balance operator using the current hourly radiation coefficients, including matching coefficients in the forcing term.
- Add and export `rts2ComputeSurfaces(spec, mode)` for explicit surface assemblies and optional solar distributions. Retain the existing `rts2Compute()` interface.
- Update the 24-hour daily temperature-range profile from the supplied engine.
- Update regression reference values, package version, API documentation and citation metadata.
- Preserve the existing MIT license, comments, bilingual glazing descriptions and engine-only repository structure.

Numerical outputs may differ from v2.0.0. The long narrow reference zone gives hour-zero nonsolar/solar RTF values of 14.413% / 16.252%; both energy balances are within 1e-6 of unity. These checks establish regression parity with the supplied software, not independent validation of physical accuracy.
