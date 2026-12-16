# RTS Cooling Load — verification and validation (v2.1.0)

This document lists every check made on the v2.1.0 engine, the inputs needed to repeat
it, and the result. **Verification** asks whether the code solves the equations it is
meant to solve; **validation** asks whether the results agree with an independent
reference. Every figure below was produced by running the v2.1.0 engine on
22 October 2026; the scripts named in each section reproduce it.

The ASHRAE generator output and the Handbook tables are **not** reproduced in this
repository. Inputs, this engine's results and summary differences are given; selected
published Handbook values are quoted in §5 for comparison. Full reference series must be taken from the original sources.

| # | Check | Type | Result | Reproduce with |
|---|---|---|---|---|
| 1 | CTS steady-state identity ΣY = 1/ΣR, 20 preset assemblies | verification | relative error 3.3 × 10⁻⁹ – 4.9 × 10⁻⁶ (tolerance 10⁻³) | `node test/regression.js` |
| 2 | CTS vs reference generator, metal-deck roof | validation | MAE 0.0014 pp, max 0.017 pp; U −1.0 × 10⁻⁵ relative | `node examples/reference_roof_cts.js` |
| 3 | RTF energy balance and convergence, 864-case sweep | verification | 864/864 converged (≤ 49 iterations); balance 1 within 10⁻⁶ in every case | `node test/rtf_sweep.js` |
| 4 | RTF vs reference generator, 4 cases | validation | MAE 0.087 pp, max 0.875 pp | `node examples/reference_zone_rtf.js` |
| 5 | Convolution vs Handbook office 215B (lighting, wall, window) | verification of the convolution | 103.10 / 70.96 / 765.49 W vs 103 / 71 / 766 W at 15:00 | `convolve24()` with the Handbook's tabulated inputs (§5; not distributed) |

---

## 1. Conduction time factors — steady-state identity (verification)

The periodic cross response factors of any assembly sum to its steady-state
transmittance, ΣY_n = U = 1/ΣR. The identity checks steady-state consistency: errors in the total resistance, the
boundary treatment or a truncated response window show up in it before the factors are
normalised. It does not test the shape or phase of the response, which a coarse mesh can
distort while preserving U; that is checked by the hour-by-hour comparison in §2 and by
the mesh study in `CTS_Solver_Method_and_Validation.md`. It is evaluated on every call (`uRelError`) and a result is flagged
`converged` only below 10⁻³.

Over the 20 preset assemblies in `COMPONENT_PRESETS` the relative error ranges from
3.3 × 10⁻⁹ to 4.9 × 10⁻⁶ (largest: 300 mm concrete roof with ceiling); every series sums
to 100 % to within 10⁻⁶ pp.

## 2. Conduction time factors — reference generator (validation)

**Reference.** CTS generator distributed with the ASHRAE Load Calculation Applications
Manual, 2nd ed. SI (Spitler 2014), supplemental file C-1_CTFSgen.xls: the output stored in
the file for its metal-deck roof (UNITS = IP).

**Inputs** (outside → inside; properties as listed in the generator):

| Layer | Description | Thickness (mm) | k (W/m·K) | ρ (kg/m³) | c (J/kg·K) | R (m²·K/W) |
|---|---|---|---|---|---|---|
| A0 | outside surface resistance | – | – | – | – | 0.059 |
| F08 | metal surface | 0.8 | 45.284 | 7832.773 | 502 | – |
| B17 | 8 mm insulation | 8 | 0.043 | 90.998 | 841 | – |
| E4 | ceiling air space | – | – | – | – | 0.176083 |
| G01 | 16 mm gypsum board | 15.9 | 0.16 | 800.897 | 1088 | – |
| F03 | inside surface resistance (horizontal) | – | – | – | – | 0.162 |

Solver settings: 6 control volumes per layer, 60 s step, 9600-step response window,
boundary factor β = 1.

**Result.** U = 1.465153 W/(m²·K) (identity error 1.0 × 10⁻⁷). Against the generator's
24 conduction time factors: mean absolute difference 0.0014 pp, maximum 0.017 pp (hour 0),
mean over the first three factors 0.011 pp. Overall U differs from the generator's by
−1.0 × 10⁻⁵ (relative). The 24 values computed here are printed by
`examples/reference_roof_cts.js` and tabulated, with summary differences, in the
supplementary data (hourly differences are not given, so that the generator series cannot
be reconstructed).

Scope: one construction. It checks the numerical core against an independent
implementation of the same method; it does not establish agreement across all
constructions.

## 3. Radiant time factors — energy balance and convergence (verification)

Convergence of the outer coupling iteration shows only that the iteration stopped
changing; it does not show that the answer is right. The independent check is energy
conservation: in an adiabatic zone every joule of the 1000 W·h pulse must leave as
convection to the room air within the 24-hour cycle, so the ratio
`balance = Σ_h Q(h) / 1000 W·h` must equal 1. This ratio is computed from the
un-normalised loads before the factors are scaled to 100 %, so it is not forced by the
normalisation.

**Sweep.** 4 zone geometries (6 × 6 × 3, 22 × 2 × 2.6, 3 × 3 × 2.4, 20 × 20 × 4 m) ×
3 construction classes × carpet / no carpet × furnishing fraction 0 / 0.5 / 1 × glazing
fraction 0.1 / 0.5 / 0.9 × partition fraction 0 / 0.75 × nonsolar / solar = 864 cases.

**Result.** 864 / 864 converged; maximum 49 outer iterations (cap 200, tolerance
10⁻⁷ W); energy balance equal to 1 within 10⁻⁶ in every case.

**Correction made in v2.1.0.** v2.0.0 used the temperature-corrected radiation
coefficient h_r(h) to weight the mean radiant temperature but the uncorrected h_r,base in
each surface's heat balance. The long-wave network then does not conserve energy; the
sweep showed balances up to 1.0139, all in the solar series of the 3 × 3 × 2.4 m zone,
large enough for the web application's 0.5 % gate to refuse the result. The same
formulation is found in the reference generator's code (surface balance with h_r,base,
MRT with the corrected h_r). From v2.1.0 the corrected h_r is used in both places and the
balance is 1 in every case. The effect on the factors is small — 0.003–0.009 pp in r0 for
the regression zone, at most 0.06 pp for the reference zone of §4, and at most 0.15 pp over
the whole sweep. Conservation does not test the dynamic response: replacing the generator's
far-face convention (kernel Y − Z·ΣY/ΣZ) by a zero-flux far face also conserves energy but
changes the nonsolar r0 by +0.2 pp for the Songkhla corridor, −1.2 to −1.7 pp for
6 × 6 × 3 m medium and heavy zones with 50 % furnishings and −6.7 pp for the light zone
with carpet. With a temperature-dependent h_r the factors depend slightly on the
pulse magnitude (3 × 3 m solar case: r0 changes by 0.21 pp between a 100 W and a 1000 W
pulse; 6 × 6 m nonsolar: 0.006 pp); the 1000 W pulse of the method is used throughout.

## 4. Radiant time factors — reference generator (validation)

**Reference.** RTF generator distributed with the ASHRAE Load Calculation Applications
Manual, 2nd ed. SI (Spitler 2014), supplemental file C-2_RTFgen.xls: the output stored on
its two hidden zone sheets, "LW No Carpet" and "LW Carpeted", nonsolar and solar.

**Inputs.** The generator's light-construction zone, 9.144 × 4.572 × 2.743 m (30 × 15 ×
9 ft), all surfaces given explicitly and passed to `rts2ComputeSurfaces()`:

| Surface | Tilt (°) | Area (m²) | Layers, far face → room (no carpet) | Carpeted variant |
|---|---|---|---|---|
| South wall | 90 | 12.5415 | A3, B3, B1, E1 | same |
| South window | 90 | 12.5415 | W1 | same |
| East wall | 90 | 12.5415 | E1, B1, E1 | same |
| North wall | 90 | 25.083 | E1, B1, E1 | same |
| West wall | 90 | 12.5415 | E1, B1, E1 | same |
| Ceiling | 0 | 41.805 | C14, E4, E5 | F20, C14, E4, E5 |
| Floor | 180 | 41.805 | E5, E4, C14 | E5, E4, C14, F20 |
| Furniture | 180 | 20.9025 | B7 | same |

| Layer | Description | Thickness (mm) | k (W/m·K) | ρ (kg/m³) | c (J/kg·K) | R (m²·K/W) |
|---|---|---|---|---|---|---|
| A3 | steel siding | 2 | 44.998 | 7688.996 | 419 | – |
| B1 | air space | – | – | – | – | 0.176 |
| B3 | 50 mm insulation | 50.8 | 0.043 | 32.004 | 841 | – |
| B7 | 25 mm wood | 25.4 | 0.121 | 593 | 2512 | – |
| C14 | 100 mm lightweight concrete | 100 | 0.173 | 641.006 | 841 | – |
| E1 | 20 mm plaster or gypsum | 19.05 | 0.727 | 1601.6 | 841 | – |
| E4 | ceiling air space | – | – | – | – | 0.176083 |
| E5 | acoustic tile | 19.05 | 0.061 | 481.003 | 841 | – |
| F20 | carpet | – | – | – | – | 0.480925 |
| W1 | 6 mm single glazing | 6 | 0.9 | 0 | 0 | – |

Conventions taken from the generator's code: the inside and outside air-film layers are
removed from every stack (far face follows the room-face temperature, kernel PRFYMINUSZ); inside convection by tilt —
1.25 (tilt < 45°), 4.67946 (45–135°) and 4.37 W/(m²·K) (180°); emissivity 0.9; room air
24 °C; 1000 W pulse; nonsolar pulse in proportion to ε·A; solar pulse one half to each
surface of tilt 180° (floor and furniture). Engine settings: 24 control volumes per layer,
60 s step, 9600-step window, β = 1.

**Result** (this engine minus generator, percentage points):

| Case | Difference in r0 | Mean abs. difference (24 h) | Max abs. difference |
|---|---|---|---|
| No carpet, nonsolar | +0.805 | 0.090 | 0.805 |
| No carpet, solar | −0.294 | 0.070 | 0.294 |
| Carpet, nonsolar | +0.875 | 0.099 | 0.875 |
| Carpet, solar | −0.519 | 0.089 | 0.519 |
| **All four** | | **0.087** | **0.875** |

Basis: the generator's series as stored, which sum to 100.19–102.13 %, against this
engine's normalised series (100 %); energy balance 1.0000000 in all four cases here.
Repeating the comparison with the v2.0.0 coupling (§3) gives 0.084 / 0.876 pp, so the
correction does not change the agreement materially.

Scope: four cases, one construction class, one zone. It checks the numerical core
against an independent implementation of the same method. Agreement with the published
representative RTS tables is a different question, discussed in
`RTS_Solver_Method_and_Validation.md` §5.7.

## 5. Convolution — ASHRAE Handbook office 215B (verification of the convolution)

**Reference.** ASHRAE Handbook—Fundamentals 2021 (SI), chapter 18, single-room example
(office 215B, Atlanta, July, 15:00; 2021 ASHRAE Handbook—Fundamentals, SI, print edition, Chapter 18, Tables 28, 29B and 31).

**Method.** The Handbook's own conduction and radiant time factors and its intermediate
heat gains are supplied directly to `convolve24()`, so this checks the convolution and
the radiant/convective splitting, not the time-factor generation (§2–4 cover that). The
Handbook values are copyrighted and are not included in this repository; to repeat the
check, take them from the Handbook tables cited in the example and apply
`convolve24()` as in Eq. (1)–(3) of `METHODS.md`.

| Component | Inputs taken from the Handbook | This engine at 15:00 | Handbook |
|---|---|---|---|
| Lighting (Table 28) | 110 W, 07:00–18:00, 57 % radiant, nonsolar RTS of the table | 103.10 W (all hours within 0.5 W) | 103 W |
| Spandrel wall (Table 29B) | hourly heat inputs, CTS Type 1 and nonsolar RTS of the table, 46 % radiant | 70.96 W (all hours within 0.8 W) | 71 W |
| Window (Table 31) | hourly beam, diffuse and conduction gains; solar and nonsolar RTS of the table; 46 % radiant | 765.49 W (within 0.6 W except 18:00 and 20:00, see below) | 766 W |

At 18:00 the engine gives 743.7 W against a printed 745 W whose own rounded component
columns sum to 744 W; at 20:00 the printed total (744 W) disagrees with its component
columns (135 W + 83 W = 218 W), which the engine reproduces (218.3 W). The sol-air
temperatures and window heat gains come from the tables, so this check does not cover the
solar or window models.

## 6. Earlier whole-zone comparison with EnergyPlus (not used as evidence)

An earlier comparison of the zone model with EnergyPlus 23.2.0 is recorded in
`RTS_Solver_Method_and_Validation.md` §5.5. It was made with the predecessor time-marching
solver, has not been repeated for the present solver, and its input files and raw results
are not distributed; it is therefore not cited as validation of v2.1.0.

## 7. What has not been established

This list is the status of v2.1.0, before the journal revision. Section 8 describes the comparisons added since, including a comparison with EnergyPlus for the present solver.

- Agreement with the published representative CTS and RTS tables across all
  constructions and zones (`RTS_Solver_Method_and_Validation.md` §5.7 explains why the
  published RTS values cannot be regenerated from published information).
- A whole-zone comparison with a heat-balance program for the present RTF solver.
- Accuracy of the material property data, which is separate from the correctness of the
  solvers.

## 8. Version 2.1.1 and the comparisons added in the journal revision

Sections 1-7 were produced with v2.1.0. Version 2.1.1 differs only in that `computeCtsFromLayers` throws a `RangeError` for an unknown material name instead of skipping the layer (regression test added); the results of Sections 1-5 are unchanged.

The revised paper adds comparisons that are documented with the reproduction files of the release, not in this document:

- ASHRAE RP-1117 test cells (22 September 2001): peak cooling loads from the engine compared with the measured peaks and the published heat-balance and RTSM peaks of Mao et al. (2019). Used as in design, the engine gives 3889 and 5114 W against measured 2573 and 3413 W. Two published corrections for highly glazed zones are applied outside the engine in the calculation script; they are not functions of the engine.
- Design-day adaptations of BESTEST cases 600 and 900 compared with EnergyPlus 26.2.0. This is not a Standard 140 compliance test.
- Mesh and time-step study of the conduction solver, 400 radiant-time-factor solutions for random 18-surface zones, and the design-peak search benchmark.

The comparison with measurements is limited to published peak loads of two unfurnished test cells on one test day. The engine has not been compared with measured loads of furnished, routinely operated buildings.