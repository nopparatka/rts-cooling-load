# Radiant Time Series Solver — Concept, Theory, Method and Validation

RTS Cooling Load / ezyRTS Web
Document version: 16 August 2026, revised 22 October 2026 (engine v2.1.0)

> **Revision, 22 October 2026.** In v2.1.0 the temperature-corrected radiation
> coefficient is used in each surface's heat balance as well as in the mean radiant
> temperature (Section 5.1). The figures in Sections 5.1 and 5.4 have been re-run with
> v2.1.0; current results, inputs and reproduction scripts for every check are in
> `VALIDATION.md`, which supersedes the figures quoted elsewhere in this document
> where they differ.
Scope: generation of 24 nonsolar and 24 solar radiant time factors for the
thermal zone the user has actually entered, computed at run time.

---

## 1. Purpose and scope

### 1.1 What this solver does

From the zone dimensions, construction class, floor covering, and the
percentages of partition, glazing and furnishings, the solver returns two sets
of 24 radiant time factors — nonsolar and solar — each expressed as percentages
summing to 100%, together with an energy-balance diagnostic and a convergence
flag.

The factors are computed for the zone entered, not selected from a table of
representative zones.

### 1.2 What this solver does not do

It does not compute weather data, solar position, solar heat gain coefficients,
sol-air temperature, infiltration or latent load. It does not generate radiant
time factors for radiant cooling systems, which require a different set of
response factors. It assumes an all-air, convectively conditioned zone.

---

## 2. Concept and theory

### 2.1 Radiant heat gain is not cooling load

Heat gain and cooling load coincide only for the convective fraction. Radiant
heat gain is first absorbed by the room surfaces, partitions, floor, ceiling and
furnishings, stored in their mass, and only later transferred to the room air by
convection. The cooling load is therefore delayed and damped relative to the
radiant heat gain.

The radiant time series method represents this with a 24-term periodic
convolution:

    Q(θ) = r0·q(θ) + r1·q(θ−1) + r2·q(θ−2) + … + r23·q(θ−23)                    (1)

where `q(θ−n)` is the radiant heat gain `n` hours ago, `Q(θ)` is the resulting
cooling load for the current hour, and `rn` are the radiant time factors. They
sum to unity because, in a zone at fixed air temperature with no net conduction
to outside, all radiant energy entering must eventually leave as convection to
the room air.

### 2.2 Steady-periodic assumption and the unit pulse

Design load calculation assumes the design day repeats identically, so the zone
reaches a steady-periodic state. The factors are therefore obtained by applying
a unit radiant pulse lasting one hour, repeated every 24 hours, and recording
the hourly convective load it produces. Normalising that 24-hour load profile
gives `r0 … r23`.

### 2.3 Nonsolar and solar series

Two series are required because the two kinds of radiant gain land on different
surfaces:

| Series | Applies to | Distribution of the pulse |
|---|---|---|
| Nonsolar | people, lights, equipment, wall/roof/floor conduction, diffuse solar, and beam solar behind an internal shade | all interior surfaces |
| Solar | directly transmitted beam solar through unshaded glazing | floor and furnishings only |

### 2.4 The physical model of the zone

Each surface is a one-dimensional heat-storage element that:

- conducts internally through its layers;
- exchanges convection with the room air at a fixed inside film coefficient;
- exchanges longwave radiation with all other surfaces;
- has a far face that follows the same temperature history as its room face.

No net energy may leave the zone: the pulse must be stored and returned to the zone,
not conducted away, or Equation (1) would not sum to unity. The far-face condition is
that of the ASHRAE RTF generator (kernel Y − Z·ΣY/ΣZ, array PRFYMINUSZ); for a
symmetric construction it is equivalent to an adiabatic mid-plane, not to an adiabatic
far face (note added 23 Oct 2026; see §5.1 for the sensitivity).

Longwave exchange uses the mean-radiant-temperature network of Carroll, which
replaces the dense surface-to-surface exchange matrix with a single MRT node.
An area-based geometric factor `F` is obtained by iteration, converted to a
gray-surface factor `F′` that folds in emissivity, and used to form a linearised
radiation coefficient:

    F′ᵢ = εᵢ / (εᵢ/Fᵢ + 1 − εᵢ)                                                 (2)
    h_r,i = 4·σ·T_ref³ / (1/Fᵢ + (1−εᵢ)/εᵢ)                                     (3)
    T_mrt = Σ(Aᵢ·h_r,i·T_s,i) / Σ(Aᵢ·h_r,i)                                     (4)

The inside-surface heat balance for surface `i` is then

    q_cond,i = h_c,i·(T_air − T_s,i) + h_r,i·(T_mrt − T_s,i) + q_pulse,i         (5)

and the cooling load is the convective transfer to the air:

    Q = Σ Aᵢ·h_c,i·(T_s,i − T_air)                                              (6)

Equation (6) is what an all-air system must remove. It uses the inside surface
temperature, not the temperature of the outermost control volume.

---

## 3. Input model

### 3.1 Zone geometry

| Input | Range | Reference quantity |
|---|---|---|
| Construction class | Light / Medium / Heavy | selects layer stacks |
| Floor covering | carpet yes/no | adds a carpet layer to the floor |
| %Furnishings | 0–100 | of floor area |
| %Partition | 0–100 | of total wall area |
| %Glazing | 0–100 | of exterior wall area |
| W, D, H | m | room length, width, ceiling height |

Areas follow directly:

    A_floor = A_ceiling = W · D
    A_wall,total = 2 · (W + D) · H
    A_partition = A_wall,total · %Part/100
    A_exterior  = A_wall,total · (1 − %Part/100)
    A_glazing   = A_exterior · %Glass/100
    A_opaque    = A_exterior − A_glazing
    A_furnishing = 2 · %Furn/100 · A_floor                                      (7)

The factor of 2 on furnishings reflects that both faces of a furniture panel
exchange heat with the zone. The panel is modelled as two half-thickness slabs,
each adiabatic at the physical mid-plane, which is the correct representation of
a symmetric object exposed on both sides.

The four wall planes are kept as four separate surfaces, each carrying the same
partition and glazing fractions, rather than aggregated into one surface per
type. Aggregation distorts the area-based Carroll factors, since those depend on
the area distribution and not only on the totals.

### 3.2 Convection coefficients

Constant coefficients are used, which keeps the zone model linear and therefore
independent of pulse magnitude:

| Surface | W/(m²·K) |
|---|---|
| Vertical | 3.076 |
| Horizontal, heat flow up (floor) | 4.040 |
| Horizontal, heat flow down (ceiling) | 0.948 |

These are Walton's constant-coefficient set, derived from tabulated surface
conductances at ε = 0.90 by subtracting an estimated radiative component and
converting to SI. They are used because they have an open, citable and
independently reproducible provenance.

### 3.3 Pulse distribution

**Nonsolar** — distributed over every surface in proportion to emissivity ×
area, so that the incident flux is uniform.

**Solar** — distributed over floor and furnishings in proportion to their areas.

The area-proportional solar rule is used in preference to a fixed equal split
between floor and furnishings. The two are identical at 50% furnishings, which
is the value used to generate the published representative tables, so the choice
does not affect any comparison against them. Away from that point they diverge —
by up to 6.18 percentage points in `r0` at 10% furnishings — and the fixed rule
fails outright at 0% furnishings, where half the pulse energy has no surface to
land on and is silently lost. The area-proportional rule conserves energy for
every input the user can enter.

---

## 4. Numerical method

### 4.1 Per-surface conduction kernel

Each construction is discretised into control volumes, integrated with backward
Euler, and solved with the Thomas algorithm. A unit triangular boundary pulse is
applied and the resulting hourly flux series is folded onto 24 hours, giving a
periodic response kernel for that construction. The kernel is scaled so that it
sums to zero, so no net steady conduction leaves the zone, only storage and release.
Because ΣY = ΣZ = U, the kernel Y − Z·ΣY/ΣZ is the response of a surface whose far face
follows its room-face temperature (generator convention), not of a zero-flux far face.

Kernels are cached by layer stack. In a typical zone the four wall planes, four
partition planes, four glazing panels and four furniture panels each share a
stack, so sixteen surfaces require four kernel evaluations.

### 4.2 Direct solution of the 24-hour cycle

The inside-surface heat balance is not marched forward in time. For each
surface, Equations (1)–(5) are written for all 24 hours simultaneously as a
cyclic 24 × 24 system whose off-diagonal structure is the conduction kernel and
whose diagonal carries the surface film terms. The system is solved directly by
Gaussian elimination with partial pivoting.

### 4.3 Outer coupling iteration

The mean radiant temperature depends on all surface temperatures, so the
per-surface solves are wrapped in an outer iteration: solve every surface, update
`T_mrt` and the radiation coefficients, repeat until the 24 hourly loads stop
changing. A temperature-dependent correction is applied to the radiation
coefficient within this loop.

### 4.4 Numerical settings

| Setting | Value | Basis |
|---|---|---|
| Control volumes per layer | 24 | see below |
| Conduction time step | 60 s | |
| Response window | 9 600 steps | as for the conduction solver |
| Boundary flux treatment | plain half-cell (β = 1) | established in the CTS document, §6.4 |
| Outer iteration cap | 200 | see §5.3 |
| Outer iteration tolerance | 10⁻⁷ W | |

**Mesh.** Measured on the application's own construction classes, refining from
6 to 96 control volumes per layer changes `r0` by 0.040 pp (Light), 0.079 pp
(Medium) and 0.103 pp (Heavy). At 24 control volumes the remaining difference
from the 96-volume result is 0.002–0.006 pp. Run time is essentially flat across
this range because the cost is dominated by the fixed-length response window,
not by the mesh, so 24 is used.

---

## 5. Verification and validation

**Verification** asks whether the code solves the intended equations;
**validation** asks whether those equations describe reality. The two are
reported separately, and the distinction matters for how the results may be
described.

### 5.1 Verification: conservation and normalisation

| Check | Result |
|---|---|
| Factors sum to 100% | to 10⁻⁹ pp, every case tested |
| Energy balance (load removed / pulse energy) | 1 within 10⁻⁶, all 864 sweep cases (v2.1.0) |
| No materially negative factors | satisfied |

Up to v2.0.0 the balance ranged from 1.0001 to 1.0139. The residual was first attributed
to solving the cycle directly; the actual cause was that the temperature-corrected
radiation coefficient weighted the mean radiant temperature while the uncorrected value
was used in each surface's heat balance, so the long-wave exchange did not sum to zero
over the surfaces. The same formulation appears in the reference generator's code. Using
the corrected coefficient in both places (v2.1.0) brings the balance to 1 within 10⁻⁶; the factors
change by at most 0.15 pp in r0 over the 864-case sweep. Replacing the generator's
far-face convention by a zero-flux far face changes the nonsolar r0 by +0.2 pp for the
Songkhla corridor, −1.2 to −1.7 pp for 6 × 6 × 3 m medium and heavy zones with 50 %
furnishings, and −6.7 pp for the light zone with carpet; energy is conserved either way,
so conservation alone does not decide the dynamic response. The balance is reported with every result and the
web application still gates it at 0.5% as a safeguard.

### 5.2 Verification: boundary discretisation

The boundary treatment used here is the one established in the companion
conduction time series document (§6.4 of that document) by means of the exact
transmittance identity `ΣY = 1/ΣR`. That test is available for conduction
because the steady-state answer is known in closed form; no equivalent closed
form exists for the zone response, so the determination is imported rather than
repeated. The plain half-cell treatment reproduces the exact transmittance to
1 × 10⁻⁵ % ; the alternative 4/3 scaling is in error by a near-constant −24.8%
and does not improve under mesh refinement.

### 5.3 Verification: convergence

An 864-case sweep was run, covering four zone geometries (6×6×3, 22×2×2.6,
3×3×2.4 and 20×20×4 m) × three construction classes × carpet/no carpet ×
three furnishing fractions × three glazing fractions × two partition fractions ×
both series.

| | Result |
|---|---|
| Cases converging | 864 / 864 |
| Maximum outer iterations used | 49 |
| Iteration cap | 200 |

An earlier cap of 40 was found to be exceeded by 72 of these 864 cases (8.3%).
Comparison against fully converged solutions showed the returned factors agreed
to four decimal places in every such case, so no reported number was wrong — but
the solver was returning a figure it had not verified. The cap was raised and a
convergence flag is now returned and enforced by the calling interface.

### 5.4 Validation: comparison with an independent reference implementation

The numerical core was compared against the unrounded radiant time factors
produced by an independent reference implementation of the same method, for a
light-construction zone in both bare and carpeted variants and for both series
(four cases). Only differences are reported; the reference values themselves are
third-party material and are not reproduced.

| Case | Difference in `r0` | Mean abs. difference, 24 h |
|---|---|---|
| Bare floor, nonsolar | +0.805 pp | 0.090 pp |
| Bare floor, solar | −0.294 pp | 0.070 pp |
| Carpeted, nonsolar | +0.875 pp | 0.099 pp |
| Carpeted, solar | −0.519 pp | 0.089 pp |

Mean absolute difference across all four cases: 0.087 pp; maximum single-hour
difference: 0.875 pp, at hour 0 (v2.1.0, zone passed to `rts2ComputeSurfaces()` with the
set-up taken from the generator's code; see `VALIDATION.md` §4 for the full inputs). The
August 2026 figures, 0.086 / 0.936 pp, were obtained with a separate benchmark script and
the v2.0.0 coupling; with the zone set-up now taken from the generator's code, the v2.0.0
coupling gives 0.084 / 0.876 pp.

Scope: four cases, one construction class, one zone geometry. This is a
single-configuration check of the numerical core, not a demonstration of
agreement across the parameter space, and must be described as such.

### 5.5 Validation: cross-check against a whole-building heat balance program

*Historical record (note added 26 Oct 2026): this comparison was made with the predecessor
time-marching solver, has not been repeated for the present solver, and its input files and
raw results are not distributed. It is not used as evidence for v2.1.0.*

A comparison was carried out against EnergyPlus 23.2.0 for an identically
specified zone: the same eighteen surfaces with the same areas, the same layer
properties, all surfaces adiabatic, inside convection coefficients fixed to the
same values, Carroll MRT selected, a 1 000 W fully radiant one-hour pulse, and
steady-periodic conditions obtained through design-day warm-up.

Findings:

- The 24-hour energy split per surface agreed to within 0.02% of the total,
  confirming the radiation network, the area-based pulse distribution and the
  overall energy accounting.
- The entire difference was concentrated in hour 0 and on the thinnest,
  fastest-responding surfaces (12.5 mm furnishing panels and 6 mm glazing).
- EnergyPlus's own internal spread across its algorithm options exceeded the
  difference between the two programs: `r0` was 19.413% with conduction transfer
  functions and Carroll MRT, 18.642% with exact view factors, and 20.084% with
  finite-difference conduction — a range of 1.44 pp, against a 1.09 pp difference
  from the solver under comparison.
- The solver's single-surface conduction kernel was checked against an
  independently derived frequency-domain solution (finite slab, adiabatic back
  face, convective front face, periodic square-pulse flux, 8 000 harmonics) and
  agreed to 0.03 pp, including on the thin surfaces responsible for the
  difference.

**Important scope limitation.** This comparison was performed on the predecessor
time-marching implementation of the same zone model. It has not been repeated
for the present direct-solution implementation. It should be cited as evidence
about the zone model and its assumptions, not as a validation of the current
numerical scheme.

### 5.6 Validation: trend behaviour

Qualitative trends were checked against the direction of the published
representative data, without reproducing any values.

| Trend | Nonsolar | Solar |
|---|---|---|
| `r0` falls as construction becomes heavier (L → M → H) | 6/6 | 6/6 |
| `r0` is higher with carpet than without | 9/9 | 9/9 |
| `r0` rises as %glazing rises | 4/6 | 4/6 |

The two failures are the Light construction class, where `r0` falls slightly as
glazing replaces opaque wall. The cause is identified: in the Light stack the
exposed inner layer is 12 mm gypsum board with an areal heat capacity of
10.5 kJ/(m²·K), while the 6 mm glazing modelled in its place has 12.6 kJ/(m²·K).
Replacing wall with glass therefore adds fast-response areal capacity in this
class, reversing the expected direction. This is a consequence of the specific
layer stacks in use, not of the solver, and it is unresolved.

### 5.7 Reproducibility of published representative tables

This section addresses a question that arises naturally: if a generator for
these tables exists, the tables must be reproducible, so a solver that disagrees
with them must be wrong. That reasoning is tested here rather than assumed. The
section is ordered so that the reference material is checked against itself
first (5.7.0), before any comparison involving this software; the recovered
reference configuration is then documented (5.7.1) and applied step by step
(5.7.2 – 5.7.5).

#### 5.7.0 The distributed generator does not reproduce the distributed table

Before attributing any discrepancy to this software, the reference material was
checked against itself. The generator file contains three distinct things:

1. a data sheet holding the published table as pasted constants;
2. the generator source code;
3. two hidden sheets, each carrying a complete zone definition **together with
   the factors that generator computed for it**.

Items 1 and 3 can therefore be compared inside a single file. Both hidden zones
have a glazed area equal to exactly 50.0% of the wall carrying the window, which
identifies the table column they correspond to. The generator's computed values
are not reproduced here. In all four cases the computed `r0` is lower than the
tabulated value, by 0.6–1.3 pp. The tabulated values are stored as constants; they are not
produced by the generator shipped alongside them.

This changes the character of the reproducibility question. The present solver
reproduces the generator's own output to a mean absolute difference of 0.087 pp
(Section 5.4). What it does not reproduce is the published table — and neither
does the generator. Two claims must therefore be kept separate:

- **The method is reproducible.** An independently written solver, given a
  complete zone definition, agrees with the reference implementation to within
  0.09 pp.
- **The published values are not reproducible from published information.** The
  only complete zone definitions available produce values that differ from the
  table by 0.6–1.3 pp, using the reference implementation itself.

**Limits of this evidence.** It covers four values out of the thirty-six in the
table, all in the light construction class. Alternative explanations that cannot
be excluded from the file alone: the hidden sheets may be worked examples set up
slightly differently from the runs that produced the table; the table may have
been generated by a different version of the code, for which there is
independent circumstantial evidence in the form of two incompatible boundary-flux
formulations found in the same reference material; or a post-processing step may
exist that is not distributed. What can be stated without inference is that the
file as distributed does not regenerate its own table.

#### 5.7.1 The reference zone can be recovered, and it is not what was assumed

The reference generator stores its zone as a list of surface areas. Solving
those areas simultaneously recovers the zone unambiguously:

| Quantity | Recovered value |
|---|---|
| Zone dimensions | 9.144 × 4.572 × 2.743 m (30 × 15 × 9 ft) |
| Partitions | none — all four walls are exterior |
| Furnishings | 50% of floor area, exposed on both faces |
| Glazing | 16.7% of total wall area, all on one wall |
| Emissivity | 0.90, all surfaces |
| Room air temperature | 24 °C, fixed |
| Inside convection coefficients | 4.679 / 4.37 / 1.25 W/(m²·K) for walls / floor / ceiling |
| Zone response | assembled as a 24 × 24 matrix and inverted, i.e. a one-hour time step |

That the dimensions come out as round values in feet is strong evidence the
recovery is correct.

#### 5.7.2 Single-parameter leverage

Using the recovered zone, each input was varied over its full physical range
while the others were held at the values entered for a real corridor room
(Medium construction, no carpet, 0% furnishings, 75% partitions, 12% glazing,
`r0` = 14.77%; recomputed with v2.1.0 on 22 October 2026 — the August 2026 values
differed by up to 1.1 pp but gave the same ranking):

| Input varied | Change in `r0` |
|---|---|
| Construction class M → L | +14.20 pp |
| Furnishings 0% → 100% | +11.84 pp |
| Furnishings 0% → 50% | +6.76 pp |
| Carpet added | +6.37 pp |
| Glazing 12% → 90% | +3.08 pp |
| Glazing 12% → 50% | +1.47 pp |
| Partitions 75% → 0% | +1.39 pp |
| Construction class M → H | −2.82 pp |

Furnishing fraction, floor covering and construction class carry essentially all
the leverage; partition and glazing fractions carry very little. This matters
because the published tables are indexed by glazing fraction, which in this
model is one of the weakest variables.

#### 5.7.3 Cumulative reconstruction, and where it fails

Starting from the recovered zone and adding the documented ingredients one at a
time, for Medium construction without carpet (published nonsolar values 31 / 33 / 35 at
10 / 50 / 90% glazing; 2021 ASHRAE Handbook—Fundamentals (SI), Chapter 18,
Table 19):

| Configuration | 10% | 50% | 90% |
|---|---|---|---|
| A — Walton films, this software's layer stacks | 22.51 | 28.89 | 36.43 |
| B — A + the generator's own film coefficients | 27.78 | 35.16 | 43.57 |
| C — B + the published representative layer stacks | 41.42 | 43.79 | 46.27 |
| D — C + a one-hour time step | 43.78 | 45.82 | 47.94 |
| **Published** | **31** | **33** | **35** |

The published values lie between configurations B and C. Adding the published
construction description does not close the remaining gap; it overshoots it by
more than 10 pp. The ingredients also do not act additively — film coefficients
contribute +5.3 pp, layer stacks +13.6 pp and the one-hour time step +2.4 pp,
which together far exceed the 8.5 pp that separates configuration A from the
published value.

#### 5.7.4 No single configuration satisfies both construction classes

The same four configurations, compared against the published Light column
(41 / 43 / 46; 2021 ASHRAE Handbook—Fundamentals (SI), Chapter 18, Table 19, nonsolar):

| Configuration | Light, no carpet | Medium, no carpet |
|---|---|---|
| A | 34.67 / 36.36 / 38.10 | 22.51 / 28.89 / 36.43 |
| **B** | **41.96 / 43.67 / 45.42** | 27.78 / 35.16 / 43.57 |
| C | 46.80 / 49.19 / 51.67 | 41.42 / 43.79 / 46.27 |

Configuration B reproduces the Light no-carpet column to a mean absolute
difference of 0.74 pp, with the sign of the residual changing from positive to
negative across the glazing range — the signature of scatter rather than of a
systematic offset. The same configuration misses the Medium column by 3.2 pp at
10% glazing, and its sensitivity to glazing is far too strong: the published
Medium values span 4 pp from 10% to 90% glazing, the computed ones span 15.8 pp.

#### 5.7.5 Carpeted columns cannot be reconciled without contradicting the published construction description

Configuration B misses the Light carpeted column (47 / 50 / 53; 2021 ASHRAE Handbook—Fundamentals
(SI), Chapter 18, Table 19, nonsolar) by a mean of
2.79 pp, always high. Four floor build-ups were tested:

| Floor build-up | Light, no carpet | Light, carpeted |
|---|---|---|
| As shipped — carpet at the room face | MAE 0.74 pp | MAE 2.79 pp |
| Carpet beneath the ceramic tile | — | MAE 0.89 pp |
| No ceramic tile, carpet directly on the slab | MAE 1.56 pp | MAE 2.36 pp |
| Published build-up: acoustic tile + air space + lightweight concrete | MAE 2.76 pp | MAE 3.13 pp |

Substituting the carpet properties given in the published material data also
made the agreement worse, from 2.79 pp to 3.57 pp.

Two results here deserve emphasis. First, the only arrangement that reproduces
the carpeted column places the carpet *beneath* a dense surface layer, which
contradicts the reference generator's own stored layer order, in which the
carpet is the room-side layer. That arrangement is a fit, not an explanation,
and is not adopted. Second, and more seriously, **the published construction
description gives worse agreement than this software's own layer stacks**, in
both the carpeted and the uncarpeted case. If the reference configuration had
been correctly identified, the opposite would be expected.

#### 5.7.6 Conclusion on reproducibility

Two statements are supported by the evidence, and they should not be collapsed
into one.

**The method reproduces.** An independently written solver, given a complete
zone definition, agrees with the reference implementation to 0.087 pp mean
absolute difference over four cases (Section 5.4). The one inconsistency found —
the radiation coefficient used in the surface balance differs from the one used in
the mean radiant temperature, so energy is not exactly conserved — is shared by
the reference code and was corrected in this implementation in v2.1.0 (Section 5.1);
its effect on the factors is small.

**The published values do not reproduce from published information.** The
reference zone geometry, partition fraction, furnishing fraction, film
coefficients and time-step convention can all be recovered (Section 5.7.1), and
applying them still does not reproduce the tables. Some combinations undershoot
and others overshoot; the published values sit inside the range spanned by
defensible assumptions rather than at any one of them (Sections 5.7.3, 5.7.4);
the published construction description gives worse agreement than a locally
chosen one (Section 5.7.5); and, most directly, the reference generator's own
computed output differs from the table distributed with it by 0.6–1.3 pp
(Section 5.7.0).

The agreement obtained for the light no-carpet column in configuration B should
not be read as a successful reproduction. A configuration that matches one
column of six, fails the other five, and gets worse when the published
construction description is substituted for a locally chosen one, has not
identified the reference configuration; it has found a point at which two
different sets of assumptions happen to cross.

The one-hour time step of the reference generator does not explain the gap:
with the recovered inputs, moving from a 60 s step to a one-hour step makes the agreement worse,
not better (light, no carpet: mean absolute difference rises from 0.74 pp to
2.23 pp). The time-step convention is a real difference between the two
implementations, and it moves `r0` by 2–3 pp, but it is not the explanation for
the gap.

A practical consequence for users of this software: representative tables and a
zone-specific solver answer different questions, and a difference between them is
not by itself evidence that either is wrong. Where the zone under design departs
materially from the reference zone — and the corridor case of Section 5.7.2, with
no furnishings and 75% partitions, departs from it in the two variables carrying
the most leverage — the tables are being extrapolated well outside the
configuration they were generated for.

### 5.8 What has not been established

- Agreement with published representative tables. Section 5.7 documents this in
  detail and should be presented as a reproducibility finding rather than as a
  validation gap to be closed; Section 5.7.0 shows the reference generator does
  not reproduce them either. Two cautions when citing this work: the partial
  agreement reported in Section 5.7.4 must not be quoted on its own as evidence
  of agreement, and the finding of Section 5.7.0 rests on four of the
  thirty-six tabulated values and carries the alternative explanations listed
  there.
- A whole-zone comparison against an independent heat balance program for the
  present implementation (Section 5.5 covers the predecessor).
- Accuracy for zones whose glazing, partitions or furnishings are concentrated
  on one side, since the model distributes each fraction uniformly over four
  wall planes and has no view-factor information.
- Accuracy of the property data itself, which is a separate question from the
  correctness of the solver.

---

## 6. Reported outputs

| Field | Meaning |
|---|---|
| `rtf` | 24 radiant time factors, % |
| `balance` | energy removed / pulse energy |
| `cycles` | outer iterations used |
| `converged` | tolerance met within the cap |
| `settings` | the numerical settings actually applied |

The settings are returned with every result and written into the exported file,
so a stored result can be re-run under identical conditions. This was introduced
after an audit found the export reporting settings the solver no longer used.

---

## 7. Limitations

1. One-dimensional conduction per surface; no thermal bridging.
2. Constant convection coefficients and radiation linearised about a fixed
   reference temperature, making the zone linear. Natural-convection behaviour
   is therefore not resolved.
3. Carroll MRT is an approximate radiation network. No true view factors are
   available, since the inputs carry fractions rather than positions.
4. Partition, glazing and furnishing fractions are spread uniformly over four
   wall planes; orientation and one-sided glazing are not represented.
5. Air cavities are pure resistances with no heat capacity.
6. Adiabatic zone boundaries. Published experimental work notes that this
   assumption understates conduction losses in zones with high glazing fractions.
7. Suitable for peak design cooling load under steady-periodic design-day
   conditions; not for annual energy simulation.
8. Applicable to all-air convective systems. Radiant cooling systems require
   response factors generated for that configuration.

---

## 8. Reproducibility

All figures in Section 5 were produced by executing the solver and, where
stated, EnergyPlus, and not by inspection of source code. To reproduce:

1. Record `rtf`, `balance`, `cycles`, `converged` and `settings` for the case of
   interest.
2. For mesh sensitivity, repeat with control volumes per layer set to 6, 12, 24,
   48 and 96.
3. For the time-step effect of Section 5.7.6, repeat with the conduction step
   set to 3 600, 1 800, 900 and 60 s and record `r0`, both with the inputs as
   entered for a real room and with the recovered reference-zone inputs of
   Section 5.7.1. The sign of the effect on agreement differs between the two.
4. For the convergence sweep, iterate the four geometries and the parameter
   combinations listed in Section 5.3 and record `converged` and `cycles`.
5. For Section 5.7.0, read the computed factors stored on the reference
   generator's hidden zone sheets and compare them with the table held on its
   own data sheet, after identifying the matching column from the glazed
   fraction of the windowed wall.
6. For the reconstruction ladder of Section 5.7.3, substitute the film
   coefficients and then the layer stacks one at a time, clearing any cached
   conduction kernels between substitutions, and record `r0` at 10, 50 and 90%
   glazing for both construction classes.
7. For the EnergyPlus cross-check, generate an input file with all surfaces
   adiabatic, inside convection coefficients fixed per surface, Carroll MRT
   selected, and a fully radiant one-hour pulse, then normalise the hourly zone
   surface convection rate.
