# Conduction Time Series Solver — Concept, Theory, Method and Validation

RTS Cooling Load / ezyRTS Web
Document version: 16 August 2026
Scope: generation of 24 conduction time factors for an arbitrary layered
opaque assembly, computed at run time from the layers the user has entered.

---

## 1. Purpose and scope

### 1.1 What this solver does

Given an ordered list of material layers — outdoor surface film, solid layers,
optional air cavities, indoor surface film — the solver returns:

- 24 conduction time factors `c0 … c23`, expressed as percentages summing to
  100%;
- the overall thermal transmittance `U` obtained as a by-product of the same
  calculation;
- diagnostic fields used for self-checking (Section 6).

The factors are computed for the specific assembly entered, not selected from a
table of representative constructions.

### 1.2 What this solver does not do

It does not compute sol-air temperature, solar irradiance, fenestration heat
gain, infiltration, latent load, or equipment sizing. It does not handle
two- or three-dimensional heat flow (thermal bridges), moisture transport,
temperature-dependent properties, or non-periodic boundary conditions.

---

## 2. Concept and theory

### 2.1 Why conduction needs a time series

Heat entering the outside face of a massive wall or roof does not appear at the
inside face at the same instant. Part of it is stored in the mass and released
later, so the inside-face heat gain is both delayed and damped relative to the
outside-face heat input. Any cooling load procedure that assumes steady state
across the assembly will misplace the peak in time and overstate its magnitude.

The conduction time series method represents this with a 24-term convolution.
For design load calculations the boundary condition is assumed steady-periodic
— the design day repeats identically — so a 24-hour kernel is sufficient:

    q(θ) = c0·qi(θ) + c1·qi(θ−1) + c2·qi(θ−2) + … + c23·qi(θ−23)                (1)

where `qi(θ−n)` is the conductive heat input at the outside face `n` hours ago
and `q(θ)` is the heat gain at the inside face for the current hour. The
coefficients `cn` are the conduction time factors. By construction they sum to
unity, because at steady state the inside-face gain must equal the outside-face
input.

### 2.2 Periodic response factors

Equation (1) is a periodic convolution. Its kernel is the set of periodic
response factors of the assembly: the inside-face flux history produced by a
unit excitation applied at the outside face and repeated every 24 hours.

Three response sets can be defined for a layered assembly — outside, cross and
inside. The conduction time series uses the **cross** set: excitation at the
outside face, response measured at the inside face. Conduction time factors are
the cross response factors normalised by their own sum.

### 2.3 The property that makes the method self-checking

The sum of the periodic cross response factors is exactly the steady-state
transmittance of the assembly:

    Σ Yn = U = 1 / Σ R                                                          (2)

This is not an empirical observation or a calibration target. A constant
outside-face excitation is the sum of all its periodic components; at steady
state the inside-face flux must equal `U·ΔT`. Equation (2) therefore holds for
any correct discretisation, and an error in the total resistance, the boundary
treatment or a truncated response window will break it. It is a steady-state
consistency test: a coarse mesh can preserve U while distorting the shape and
phase of the response, which Section 6 checks separately (mesh study and the
comparison with an independent implementation).

Normalising by the sum removes this information from the factors themselves —
`c0 … c23` sum to 100% whether or not the underlying physics is right. This is
precisely why the check must be performed on the un-normalised response, before
normalisation, and why reporting only "the factors sum to 100%" is not evidence
of correctness.

---

## 3. Input model

### 3.1 Layer convention

Layers are ordered outside → inside. Surface films are ordinary entries at the
first and last positions, identified by a material flag rather than passed as
separate arguments. This matches the convention already used by the U-factor
calculation, so a single layer list drives both, and the two cannot disagree.

| Layer kind | Required data | Treatment |
|---|---|---|
| Solid | thickness (mm), k (W/m·K), ρ (kg/m³), c (J/kg·K) | discretised, stores heat |
| Surface film | h (W/m²·K) | resistance R = 1/h |
| Air cavity | h (W/m²·K) | resistance R = 1/h |

A per-layer conductivity override, entered by the user in place of the material
default, takes precedence over the database value. The override reaches the
conduction solver, not only the U-factor calculation; a regression test asserts
that changing it changes both.

### 3.2 Refusal conditions

The solver returns a null result — it does not substitute a default and
continue — when:

- there is no surface film at one or both ends, so no film coefficient exists;
- a solid layer has zero or missing thickness;
- a solid layer has no density or specific heat;
- the assembly contains no capacitive layer at all;
- the resulting response sum is not positive (degenerate assembly).

### 3.3 Massless layers

A resistance-only layer is represented as a slab of still air of the same
thermal resistance (k = 0.0263 W/m·K, ρc = 1.17 × 10³ J/m³·K). Its heat capacity
is of order a few J/(m²·K), i.e. negligible against any solid layer, so this is
numerically equivalent to a pure resistance while keeping a single code path for
films, cavities and solids. The equivalence is confirmed by Equation (2), which
holds to the tolerances given in Section 6 for assemblies containing films,
mid-assembly cavities, or both.

---

## 4. Numerical method

### 4.1 Spatial discretisation

Each layer is divided into a fixed number of equal control volumes. Nodes sit at
control-volume centres. The conductance between adjacent nodes uses the
harmonic mean, which is exact for a series arrangement of two half-cells of
different conductivity:

    G_i = 2·k_i·k_{i+1} / (Δx_i·k_{i+1} + Δx_{i+1}·k_i)                         (3)

Both outer faces connect to their adjacent node through the half-cell
conductance `k / (Δx/2)`.

### 4.2 Time integration

Backward Euler (fully implicit) with a fixed step. The resulting system is
tridiagonal and is solved by the Thomas algorithm. The coefficient matrix
depends only on geometry and properties, so it is assembled once per time step
from cached values rather than re-derived.

### 4.3 Excitation and folding

The outside face is driven by a unit triangular temperature pulse: rising
linearly from 0 to 1 over the first hour, falling back to 0 over the second,
zero thereafter. The flux leaving the inside face is sampled at the end of each
hour and accumulated over a window long enough for the response to decay. The
hourly series is then folded onto 24 hours by summing values separated by
multiples of 24 hours. This folding is what converts an aperiodic response into
the periodic response required by Equation (1).

### 4.4 Normalisation

The folded values are summed to obtain `U`, checked against Equation (2), and
divided by that sum to give the conduction time factors.

### 4.5 Numerical settings and their sensitivity

| Setting | Value | Basis |
|---|---|---|
| Control volumes per layer | 6 | see below |
| Time step | 60 s | |
| Response window | 9 600 steps (160 h) | see below |
| Flux cutoff for early exit | 10⁻⁹ W/m²·K | |
| U-identity tolerance | 10⁻³ relative | |

**Mesh.** Refining from 6 to 96 control volumes per layer moves the first
conduction time factor by 0.04 percentage points on the reference construction.
The result is therefore insensitive to this choice within the range tested. The
value 6 is used because it is the setting at which the reference comparison of
Section 6.2 was performed.

**Response window.** This must not be shortened. On a heavy masonry assembly
(102 mm brick + 203 mm dense concrete + gypsum board) truncating the window at
2 400 steps changes the first factor from 2.02% to 1.80% — an error of 0.22
percentage points — because flux is still leaving the inside face at that point.
Light assemblies are unaffected, and an early-exit test means they cost nothing
extra: measured run times are 2–4 ms for light assemblies and up to 38 ms for
heavy ones.

**Boundary flux treatment.** An alternative boundary discretisation, in which
the first and last inter-node conductances are scaled by 4/3, was tested and
rejected. Section 6.4 gives the evidence.

---

## 5. Relationship to the reference implementation

The method above is the published conduction time series procedure. The
implementation is independent: it was written from the underlying numerical
methods — finite volumes, implicit integration, tridiagonal solution, periodic
folding — and contains no code, comments or tabulated data taken from any
existing implementation. Material properties come from the host application's
own database.

---

## 6. Verification and validation

The terms are used in their standard sense. **Verification** asks whether the
code solves the equations it is intended to solve. **Validation** asks whether
those equations describe reality. The evidence below is stated separately for
each.

### 6.1 Verification: the U identity (primary test)

Equation (2) is evaluated on every call. The measured relative error between
the summed cross response and the exact `1/ΣR`:

| Assembly | Relative error in U |
|---|---|
| Reference construction (Section 6.2) | 1.0 × 10⁻⁷ |
| Face brick + dense concrete + gypsum board | 4.0 × 10⁻⁸ |
| Steel sheet + 50 mm glass fibre + gypsum board | 2.0 × 10⁻⁷ |
| 150 mm dense concrete | 2.1 × 10⁻⁸ |
| Mortar + brick + mortar | 2.8 × 10⁻⁸ |
| Brick + mid-assembly air cavity + gypsum board | 4.7 × 10⁻⁸ |

This test is stronger than it may appear. A truncated response window would make
the sum *smaller* than `1/ΣR`, because the missing tail carries real energy.
Agreement to 10⁻⁷ therefore verifies the total resistance, the boundary
treatment, the folding and the sufficiency of the response window; it does not
verify the shape or phase of the response (see the mesh study above). The
convergence flag returned to the caller is decided by this test alone.

A flux-decay criterion was considered and deliberately not used: heavy masonry
is still emitting flux above the 10⁻⁹ cutoff at the end of the window while its
U identity is already exact to 4 × 10⁻⁸, so a decay-based flag raises a false
alarm on every heavy assembly.

### 6.2 Validation: comparison with an independent reference implementation

The solver was compared against the unrounded conduction time factors produced
by an independent reference implementation of the same method, for a metal-deck
roof construction (steel deck, rigid insulation, ceiling cavity, gypsum board,
with outdoor and indoor films). Only differences are reported here; the
reference values themselves are third-party material and are not reproduced.

| | Mean absolute difference | Maximum difference |
|---|---|---|
| Present solver | 0.0014 pp (24 values; 0.011 pp over the first three) | 0.017 pp |
| Predecessor solver (see 6.3) | 0.387 pp | 0.633 pp |

Overall U agreed with the reference to 1.0 × 10⁻⁵ in IP units.

The comparison covers one construction. It is a single-point check of the
numerical core, not a demonstration of agreement across the space of
constructions, and should be described as such.

### 6.3 Comparison with the predecessor implementation

The solver replaces an earlier implementation that marched a triangular pulse to
steady-periodic and read the inside-face flux. On ordinary assemblies the two
agree closely:

| Assembly | Mean abs. difference | Maximum |
|---|---|---|
| Brick + concrete + gypsum board | 0.010 pp | 0.054 pp |
| Steel + insulation + gypsum board | 0.022 pp | 0.262 pp |
| 150 mm dense concrete | 0.020 pp | 0.167 pp |
| Mortar + brick + mortar | 0.028 pp | 0.233 pp |

The change was made not because everyday results move — they barely do — but
because the predecessor was 0.39 pp (mean) from the reference on the one
construction where an independent unrounded answer exists, and had never been
checked against a published case.

### 6.4 Determination of the boundary discretisation

Two boundary treatments were compared: the plain half-cell conductance (β = 1)
and a variant in which the first and last inter-node conductances are also
scaled by 4/3. Equation (2) discriminates between them decisively:

| Construction | Relative error in U, β = 1 | Relative error in U, β = 4/3 |
|---|---|---|
| Metal deck roof | +1.0 × 10⁻⁵ % | −24.81 % |
| Brick + concrete | −1.1 × 10⁻³ % | −24.80 % |
| 150 mm concrete | +1.0 × 10⁻⁶ % | −24.61 % |

The β = 4/3 error is near-constant across constructions and does not diminish
under mesh refinement (1.1216 → 1.1045 → 1.1003 W/m²·K from 6 to 96 control
volumes, against an exact value of 1.4652). Scaling the *inter-node*
conductances alters the material's own thermal resistance rather than only the
boundary approximation, which is why the error is a fixed fraction rather than a
discretisation artefact. β = 1 is used.

Notably, the conduction time factors themselves are almost insensitive to this:
at 96 control volumes the first factor differs by only 0.08 pp between the two
treatments. The error is invisible in the normalised series and visible only in
`U`. This is a concrete illustration of the argument in Section 2.3.

### 6.5 Behavioural verification

| Check | Result |
|---|---|
| Factors sum to 100% | to 10⁻⁹ pp, all assemblies tested |
| Conductivity override reaches the solver | changing it changes both the series and U |
| No films present | null returned |
| Zero-thickness solid | null returned |
| Empty layer list | null returned |
| Run time | 2–38 ms per assembly |

### 6.5b Relationship to the companion document

The boundary-discretisation determination in Section 6.4 is the evidence on
which the radiant time series solver's identical choice rests; that document
imports the result rather than repeating it, because no closed-form steady-state
answer exists for the zone response. Conversely, the reproducibility findings
concerning published representative tables are specific to the radiant time
series and are documented there, not here.

### 6.6 What has not been established

- Agreement with published representative conduction time series tables across
  the range of wall and roof types. Only one construction has an independent
  unrounded reference available to this work.
- Agreement with a whole-building heat balance program under the same layer
  inputs.
- Accuracy for assemblies with significant two-dimensional heat flow, for which
  the one-dimensional assumption does not hold.
- Sensitivity to the property data itself. The solver reproduces the physics of
  whatever k, ρ and c it is given; the provenance and accuracy of those values
  is a separate question from the correctness of the solver.

---

## 7. Reported outputs

| Field | Meaning |
|---|---|
| `cts` | 24 conduction time factors, % |
| `converged` | U identity satisfied within tolerance |
| `cycles` | number of hourly response samples used |
| `uWm2K` | U from the summed cross response |
| `uExactWm2K` | U from the layer resistances, 1/ΣR |
| `uRelError` | relative difference between the two |
| `responseDecayed` | whether flux fell below the cutoff inside the window |

Recording `uRelError` alongside every stored result makes the correctness check
auditable after the fact rather than only at run time.

---

## 8. Limitations

1. One-dimensional conduction only; no thermal bridging.
2. Constant thermal properties; no temperature or moisture dependence.
3. Surface films are constant resistances; no dependence on surface temperature,
   air velocity or orientation beyond the value supplied.
4. Air cavities are treated as pure resistances with no heat capacity and no
   internal convection or radiation model.
5. Steady-periodic boundary conditions with a 24-hour period. The method is for
   peak design load calculation, not annual energy simulation.
6. Validation rests on one independently referenced construction (Section 6.2)
   plus the exact U identity (Section 6.1). The latter is general and holds for
   every assembly; the former is a single point.

---

## 9. Reproducibility

Every reported figure in Section 6 was produced by executing the solver, not by
inspection of the code. To reproduce:

1. Run the solver on the assembly in question and record `cts`, `uWm2K`,
   `uExactWm2K` and `uRelError`.
2. For mesh sensitivity, repeat with control volumes per layer set to 6, 12, 24,
   48 and 96 and compare the first factor.
3. For response-window sensitivity, repeat with the window set to 2 400, 3 600,
   4 800 and 9 600 steps on a heavy masonry assembly.
4. For the boundary-treatment comparison, repeat with the inter-node scaling set
   to 1 and to 4/3 and compare `uWm2K` against `1/ΣR` computed by hand from the
   layer list.

Numerical settings actually used are returned with every result and written into
the exported file, so a stored result can be re-run under identical conditions.
