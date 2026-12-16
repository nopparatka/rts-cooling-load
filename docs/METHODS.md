# RTS Cooling Load — calculation methods

This document describes, step by step, what `rts-cooling-load.js` (v2.1.1) computes and
which equations it uses. Section numbers follow the order of the calculation; the
source module implementing each step is named at the start of each section. Numerical
settings are the values compiled into the engine; every stored result also carries the
settings that produced it.

Units are SI throughout: temperatures in °C (K where stated), areas in m², heat flows in
W, thermal conductivity in W/(m·K), surface conductances and U-factors in W/(m²·K),
humidity ratio in g/kg of dry air, pressure in kPa, angles in degrees. Hourly series are
indexed by hour 1–24 of local standard time; monthly arrays by January–December.

Contents

1. Overview of the procedure
2. Design-day weather (`weather-parser.js`, `weather-hourly.js`)
3. Solar position and clear-sky irradiance (`solar.js`)
4. Conduction time factors (`cts.js`)
5. Wall and roof cooling load (`opaque-load.js`)
6. Radiant time factors (`rts.js`)
7. Window heat gain and cooling load (`window.js`, `reference-data.js`)
8. Internal loads (`internal-loads.js`)
9. Outdoor air and psychrometrics (`outdoor-air.js`)
10. Room aggregation and design summary (`combine.js`, `output-summary.js`)
11. Numerical settings
12. Scope and limitations
13. References

---

## 1. Overview of the procedure

The engine implements the Radiant Time Series Method (RTSM) of the ASHRAE
Handbook—Fundamentals, chapter 18 [1], for the design (peak) cooling load of a single
nonresidential zone under steady-periodic design-day conditions. For each of the twelve
months a 24-hour design day is built from the monthly design conditions, every heat-gain
component is evaluated hour by hour, and the hour and month of the largest design total
are reported.

The calculation chain for one month is:

```
monthly design conditions ──► 24-h outdoor dry-bulb / wet-bulb / RH profile        (§2)
                               │
solar position, clear-sky Eb, Ed ──► surface irradiance Et                          (§3)
                               │
walls / roofs:  sol-air temperature ──► heat input U·A·(te − trc)
                ──► conduction time series (24 CTS, computed for the assembly, §4)
                ──► conduction heat gain ──► radiant / convective split            (§5)
windows:        beam, diffuse, conduction heat gain with SHGC(θ) and IAC           (§7)
internal:       occupants, lighting, equipment, miscellaneous                      (§8)
outdoor air:    sensible and latent, optional DOAS / ERV / HRV                     (§9)
                               │
radiant parts ──► radiant time series (24 nonsolar + 24 solar RTF, computed for the
                  zone, §6) ──► radiant cooling load
convective parts ──► instantaneous cooling load
                               │
sum of components ──► duct loss, fan heat, safety factor ──► design total          (§10)
12 months × 24 h ──► annual peak month and hour
```

Two elements distinguish this implementation from a table-based RTSM calculation:

- the 24 **conduction time factors** of every wall and roof are generated at run time
  from the layer assembly entered (§4), and
- the 24 **nonsolar and solar radiant time factors** are generated at run time for the
  zone entered (§6).

No conduction or radiant time factor tables and no climatic data are distributed with
the engine.

The periodic convolutions that define the method are, for the conduction heat gain
through an opaque surface,

    q(θ) = Σ_{n=0}^{23} c_n · q_i(θ − n δ)                                           (1)

and, for the conversion of radiant heat gain into cooling load,

    Q_r(θ) = Σ_{n=0}^{23} r_n · q_r(θ − n δ)                                         (2)

where q_i is the conductive heat input at the outside face, q_r the radiant heat gain,
δ = 1 h, c_n the conduction time factors and r_n the radiant time factors; both sets sum
to 1 (100 %). The engine evaluates both as circular convolutions over the 24-hour cycle
(`convolve24()`):

    out[t] = Σ_{n=0}^{23} pct[n]/100 · in[(t − n + 24) mod 24]                      (3)

## 2. Design-day weather

**Input.** The engine takes a `WeatherData` object: station latitude (signed), longitude,
elevation, time zone, the monthly 0.4 % design dry-bulb temperature (DB) with its mean
coincident wet-bulb temperature (MCWB), the monthly mean daily dry-bulb range (MDBR), the
mean coincident wet-bulb range (MCWBR), and the monthly clear-sky optical depths τ_b, τ_d.
`parseWeatherFile()` / `extractWeatherData()` read these from a user-supplied workbook
laid out as an ASHRAE climatic-design-conditions station report; the object can also be
built directly.

**Hourly dry-bulb and wet-bulb temperature.** For each month the 24-hour profile is
built from the design value and the daily range with the fraction-of-daily-range profile
of ASHRAE Handbook—Fundamentals 2021, chapter 14, Table 6 [2] (`PDR_PROFILE_24`, in %):

    T_db(h) = DB_0.4%  − MDBR  · f(h)/100
    T_wb(h) = MCWB     − MCWBR · f(h)/100                                             (4)

where f(h), h = 1…24, is the fraction of the daily range for hour h given in [2],
chapter 14, Table 6. The 24 values used by the engine are held in the constant
`PDR_PROFILE_24` (`src/weather-hourly.js`; exported by `rts-cooling-load.js`).

Chapter 14 states that the same profile applies to dry-bulb and wet-bulb temperature.
The design day is taken as the 21st of each month.

**Hourly relative humidity** (`hourlyOutdoorRHForMonth()`), from the hourly dry-bulb and
wet-bulb temperatures at the station pressure p:

    W_s*(T_wb) = 0.621945 · p_ws(T_wb) / (p − p_ws(T_wb))
    W = [ (2501 − 2.326 T_wb) W_s* − 1.006 (T_db − T_wb) ] / (2501 + 1.86 T_db − 4.186 T_wb)
    RH = [ W p / (0.621945 + W) ] / p_ws(T_db)                                        (5)

with p_ws from the Hyland–Wexler correlation (§9) and p from the elevation (§9).

## 3. Solar position and clear-sky irradiance

(`surfaceIrradiance()`; the same relations are repeated inside `windowHourGain()`.)
The model is the clear-sky model of ASHRAE Handbook—Fundamentals chapter 14 [2]. With
n the day of year (1 January = 1 in the declination and E0 relations below),

    ET  = 2.2918 [0.0075 + 0.1868 cos Γ − 3.2077 sin Γ − 1.4615 cos 2Γ − 4.089 sin 2Γ],
          Γ = 360 (n − 1)/365                                   (equation of time, min)
    δ   = 23.45 sin[360 (n + 284)/365]                                   (declination)
    E0  = 1367 [1 + 0.033 cos(360 (n − 3)/365)]        (extraterrestrial irradiance, W/m²)
    AST = LST + ET/60 + (LON − LSM)/15,   LSM = 15 · (time zone)     (apparent solar time)
    H   = 15 (AST − 12)                                                     (hour angle)
    sin β = cos L cos δ cos H + sin L sin δ                               (solar altitude)
    φ   = atan2( sin H cos δ ,  cos H cos δ sin L − sin δ cos L )  (solar azimuth from south)
    m   = 1 / [ sin β + 0.50572 (6.07995 + β)^−1.6364 ]                  (relative air mass)
    ab  = 1.454 − 0.406 τ_b − 0.268 τ_d + 0.021 τ_b τ_d
    ad  = 0.507 + 0.205 τ_b − 0.080 τ_d − 0.190 τ_b τ_d
    E_b = E0 exp(−τ_b m^ab),   E_d = E0 exp(−τ_d m^ad)         (beam normal, diffuse horizontal)

For a surface of tilt Σ and azimuth ψ (ASHRAE convention, south = 0, west positive):

    γ   = φ − ψ                                                  (surface-solar azimuth)
    cos θ = cos β cos γ sin Σ + sin β cos Σ                         (angle of incidence)
    E_t,b = E_b cos θ                      (θ < 90°, else 0)
    Y     = max(0.45, 0.55 + 0.437 cos θ + 0.313 cos² θ)
    E_t,d = E_d (Y sin Σ + cos Σ)          (Σ ≤ 90°)
    E_t,r = (E_b sin β + E_d) ρ_g (1 − cos Σ)/2,   ρ_g = 0.2
    E_t   = E_t,b + E_t,d + E_t,r                                                     (6)

E_b and E_d are set to zero when the sun is below the horizon.

## 4. Conduction time factors

(`computeCtsFromLayers()`; detailed derivation and verification in
`CTS_Solver_Method_and_Validation.md`.)

**Input.** The layer list of the assembly, ordered outside → inside, with the outdoor and
indoor surface films as the first and last entries. Each solid layer carries thickness,
k, ρ and c; films and air cavities carry a conductance h = 1/R and are treated as pure
resistances (represented numerically as still-air slabs of the same resistance, whose
heat capacity is negligible).

**Method.** The conduction time factors are the periodic cross response factors of the
assembly, normalised by their sum:

1. Each solid layer is divided into N_c equal control volumes; inter-node conductances
   use the harmonic mean, G_i = 2 k_i k_{i+1} / (Δx_i k_{i+1} + Δx_{i+1} k_i); each outer
   face connects to its node through the half-cell conductance k/(Δx/2).
2. The outside face is driven by a unit triangular temperature pulse (0 → 1 over the
   first hour, 1 → 0 over the second). The 1-D conduction equation is integrated with
   the fully implicit (backward Euler) scheme and a fixed step Δt; each step is a
   tridiagonal solve (Thomas algorithm).
3. The flux leaving the inside face is sampled hourly over a response window long
   enough for the response to decay, then folded onto 24 hours:
   Y_h = Σ_d flux(h + 24 d).
4. The folded values sum to the steady-state transmittance of the assembly. This
   identity is checked on every call,

       Σ_h Y_h = U = 1 / Σ R                                                          (7)

   and the result is flagged `converged` only if the relative error is below the
   tolerance (§11). The identity checks steady-state consistency (total resistance, boundary
   treatment, response window); it does not test the shape or phase of the response,
   which is checked against the CTS generator (VALIDATION.md §2).
5. c_n = Y_n / Σ Y, reported in %.

The U-factor used in the heat-input equation (§5) is U = 1/ΣR from the same layer list
(`uExactWm2K`), so the U-factor and the time factors cannot disagree.

## 5. Wall and roof cooling load

(`calcOpaqueSurfaceCoolingLoad24()` / `…12Month()`)

    t_e(h)   = t_o(h) + (α/h_o) E_t(h) − ΔR_corr                    (sol-air temperature)
    q_i(h)   = U A [ t_e(h) − t_rc ]                                   (heat input, W)
    q(h)     = Σ_n c_n q_i(h − n)                                      (conduction heat gain, eq. 1)
    q_conv   = f_c q,   q_rad = (1 − f_c) q
    Q_r(h)   = Σ_n r_n^ns q_rad(h − n)                                 (eq. 2, nonsolar RTF)
    Q(h)     = Q_r(h) + q_conv(h)                                      (cooling load)        (8)

Constants: α/h_o = 0.026 (light-coloured) or 0.052 m²·K/W (dark-coloured) surface;
long-wave correction ΔR_corr = 0 °C for vertical walls and 4 °C for horizontal roofs;
convective fraction f_c = 0.54 for walls and 0.40 for roofs. The room temperature t_rc is
constant over the day.

## 6. Radiant time factors

(`rts2Compute()`; detailed derivation and verification in
`RTS_Solver_Method_and_Validation.md`.)

**Input.** Zone width W, depth D and height H; construction class (Light / Medium /
Heavy, which selects the layer stacks of exterior walls, partitions, ceiling and floor);
floor covering (carpet yes/no); and the fractions of partition (of total wall area),
glazing (of exterior wall area) and furnishings (of floor area). Layer properties are
read from the engine's `MATERIALS` database; layer thicknesses of the reference stacks
are fixed in `rts.js`.

**Zone model.** Each of the four wall planes carries exterior-wall, glazing and
partition surfaces in the entered proportions; floor, ceiling and four furnishing panels
complete the zone (up to 18 surfaces). Each surface is a one-dimensional heat-storage
element that conducts internally, convects to the room air at
a constant film coefficient h_c and exchanges long-wave radiation with all other
surfaces through the mean-radiant-temperature network of Carroll [3]:

    F_i  = 1 / (1 − A_i F_i / Σ_j A_j F_j)                 (iterated; area-based geometric factor)
    h_r,i = 4 σ T_ref³ / ( 1/F_i + (1 − ε)/ε ),   T_ref = 300 K,  ε = 0.90
    T_mrt(h) = Σ_i A_i h_r,i T_s,i(h) / Σ_i A_i h_r,i                                   (9)

with the temperature correction h_r,i(h) = (0.865 + T_s,i(h)/200) · h_r,i applied inside the
coupling iteration (T_s in °C). Inside convection coefficients are Walton's constant set
[4]: 3.076 (vertical), 4.040 (floor, heat flow up) and 0.948 W/(m²·K) (ceiling, heat flow
down).

**Pulse.** A radiant pulse of 1000 W lasting one hour is applied at hour 1 and repeated
every 24 h. The nonsolar pulse is distributed over all surfaces in proportion to ε·A
(uniform incident flux); the solar pulse over the floor and furnishings in proportion to
area.

**Solution.** For each surface a periodic conduction kernel is built as in §4 (pulse
response, folded to 24 h) as Y − Z·ΣY/ΣZ from the cross (Y) and inside (Z) responses; since
ΣY = ΣZ = U it sums to zero and represents a surface whose far face follows the same
temperature history as its room face — the formulation of the ASHRAE RTF generator
(subroutine RTF, array PRFYMINUSZ). For a symmetric construction this equals an adiabatic
mid-plane, not an adiabatic far face. The inside-surface heat balance

    q_cond,i(h) = h_c,i [T_a − T_s,i(h)] + h_r,i(h) [T_mrt(h) − T_s,i(h)] + q_pulse,i(h)   (10)

is written for all 24 hours at once as a cyclic 24 × 24 linear system per surface (kernel
on the off-diagonals, film terms h_c,i + h_r,i(h) on the diagonal) and solved directly by
Gaussian elimination with partial pivoting, at fixed room air temperature T_a = 24 °C.
Because T_mrt couples the surfaces, the per-surface solves are repeated in an outer
iteration, updating h_r,i(h) and T_mrt(h) after each surface, until the 24 hourly loads
change by less than the tolerance (§11). The same h_r,i(h) is used in Eq. (10) and in the
T_mrt weights of Eq. (9), so the long-wave exchange sums to zero over the surfaces and the
network conserves energy; because h_r depends on surface temperature, the factors depend
slightly on the pulse magnitude (see `VALIDATION.md` §3), and the method's 1000 W pulse is
used throughout. `rts2ComputeSurfaces()` accepts the surface list directly. The hourly cooling
load is the convective transfer to the room air,

    Q(h) = Σ_i A_i h_c,i [T_s,i(h) − T_a]                                              (11)

and the radiant time factors are r_h = Q(h) / Σ Q, in %. The energy balance
Σ Q / 1000 W is returned with every result (`balance`; equal to 1 within 10⁻⁶ in the
864-case sweep); the web application refuses a result whose balance departs from 1 by
more than 0.5 %.

## 7. Window heat gain and cooling load

(`windowHourGain()`, `calcWindowCoolingLoad24()`; SHGC curves in `reference-data.js`.)

Per hour, with the solar quantities of §3 for the window's azimuth and tilt:

    q_b    = A · SHGC(θ) · IAC_b · E_t,b                         (beam)
    q_d    = A · SHGC_hemis · IAC_d · (E_t,d + E_t,r)             (diffuse: sky + ground)
    q_cond = U A (t_o − t_rc)                                     (conduction, no delay)   (12)

**Angle-dependent SHGC.** Each glazing entry stores SHGC(0) and a curve code; the angular
dependence follows the simple-performance-index correlation of Arasteh, Kohler and
Griffith [5]:

    SHGC(θ) = SHGC(0) · τ(θ)/τ(0),   τ(θ) = a + b cos θ + c cos² θ + d cos³ θ + e cos⁴ θ
    SHGC_hemis = SHGC(0) · 2 ∫_0^{90°} [τ(θ)/τ(0)] cos θ sin θ dθ                        (13)

The hemispherical integral is evaluated by composite Simpson's rule on a 5° grid. The
coefficient sets (curves A, B, D, E, J) are those published for the simple window model.

**Shading and RTS treatment.** Without interior shading, IAC_b = IAC_d = 1; the beam gain
is 100 % radiant and is converted with the *solar* RTF, while (q_d + q_cond) is split into
convective and radiant parts and converted with the *nonsolar* RTF. With interior
shading, IAC_b = 0.55 and IAC_d = 0.40, and all three gains are combined, split, and
converted with the nonsolar RTF only. The convective fraction is 0.67 when SHGC(θ) > 0.5
and 0.54 otherwise, applied hour by hour.

## 8. Internal loads

(`calcOccupantLoad24()`, `calcLightingLoad24()`, `calcEquipmentLoad24()`,
`calcMiscLoad24()`.) Each load is scaled by the hourly usage fraction u(h) ∈ [0, 1] of its
usage profile.

- **Occupants:** sensible S and latent L heat per person for the selected activity
  (`ACTIVITY_LEVELS`), with radiant fraction f_r of the sensible part:
  q_lat = N u L; q_conv = N u S (1 − f_r); q_rad = N u S f_r → nonsolar RTF.
- **Lighting:** q = P u; radiant / convective split by fixture type
  (`LIGHTING_FIXTURES`); radiant part → nonsolar RTF.
- **Equipment:** sensible q = P_s u split by cooling type (`EQUIPMENT_COOLING_TYPES`);
  latent P_l u added directly; radiant part → nonsolar RTF.
- **Miscellaneous:** sensible and latent, 100 % instantaneous.

## 9. Outdoor air and psychrometrics

(`calcOutdoorAirLoad24()`, `calcOutdoorAirLoad24WithTreatment()`, `solveTadp()`.)

    p        = 101.325 (1 − 2.25577 × 10⁻⁵ z)^5.2559                  (station pressure, kPa)
    p_ws(T)  = Hyland–Wexler correlation over liquid water [6]  (`pwsExact`)
    W        = 622 · RH p_ws / (p − RH p_ws)                           (g/kg)
    h        = 1.006 T + (W/1000)(2501 + 1.86 T)                       (kJ/kg)              (14)

(`humidityRatio()` uses a Magnus-form p_ws; the hourly RH derivation of §2 and the
apparatus dew point use the Hyland–Wexler form.)

Outdoor-air loads per hour, for flow V̇ in L/s and usage u(h):

    q_s = 1.23 V̇ (t_o − t_i) u,     q_l = 3010 V̇ (W_o − W_i)/1000 u                    (15)

With a treatment system: DOAS supplies air at a fixed state (t_s, RH_s), so
q_s = 1.23 V̇ (t_s − t_i) u and q_total = 1.2 V̇ (h_s − h_i) u; ERV/HRV reduce the inlet
temperature by the temperature effectiveness, t_in = t_o − η_t (t_o − t_i), and ERV
additionally caps the total at min[(q_s,raw + q_l,raw)(1 − η_h), q_s,treated + q_l,raw];
HRV passes the latent load unchanged.

**Apparatus dew point.** T_adp is the temperature at which the line of slope RSHR from
the room state meets the saturation curve,

    1.006 (t_i − T) / [h_i − h_sat(T)] = RSHR                                              (16)

solved by a sign-change scan from low temperature upward followed by bisection to
0.001 °C; the scan is used first because the residual also changes sign at the pole
where h_sat = h_i. A null result is returned when the line does not reach saturation.

## 10. Room aggregation and design summary

(`combineRoomLoad12Month()`, `calcOutputSummary()`.) For each month and hour the
component cooling loads are summed into sensible and latent totals; then

    duct loss     = (sensible, latent) × d %
    fan heat      = (sensible + its duct loss) × f %           (sensible only)
    safety        = (sensible, latent after the above) × s %
    design total  = sensible + latent after all three                                    (17)

The design peak is the month and hour with the largest design total over the 12 × 24
grid. RSHR = sensible / total at the peak; supply air flow for a chosen supply
temperature t_sa is V̇ = q_s / [1.23 (t_i − t_sa)].

## 11. Numerical settings

| Solver | Setting | Value |
|---|---|---|
| CTS (§4) | control volumes per solid layer | 6 |
| | time step | 60 s |
| | response window | 9 600 steps (160 h) |
| | early-exit flux cutoff | 10⁻⁹ W/(m²·K) |
| | U-identity tolerance (relative) | 10⁻³ |
| RTF (§6) | control volumes per solid layer | 24 |
| | time step | 60 s |
| | response window | 9 600 steps |
| | boundary conductance factor β | 1 (established by the U identity, CTS document §6.4) |
| | outer iteration cap / tolerance | 200 / 10⁻⁷ W |
| | pulse | 1000 W, 1 h |
| SHGC (§7) | hemispherical integral grid | 5° (19 points, Simpson) |
| T_adp (§9) | scan step / bisection resolution | 0.25 °C / 0.001 °C |

Sensitivity of the CTS and RTF results to mesh and response window is reported in the
two solver documents.

## 12. Scope and limitations

- One zone, steady-periodic design-day conditions; peak design load, not annual energy.
- One-dimensional conduction with constant properties; no thermal bridging or moisture.
- Surface films and air cavities are constant resistances.
- The RTF zone model distributes partition, glazing and furnishing fractions uniformly
  over the four wall planes and uses the Carroll MRT network rather than view factors;
  no energy leaves the zone during RTF generation, and each surface's far face follows the
  same temperature history as its room face (generator convention). Assuming a zero-flux
  far face instead changes r0 by +0.2 pp for the Songkhla corridor and by up to −6.7 pp
  for a light zone with carpet (VALIDATION.md §2).
- All-air, convectively conditioned zones; radiant cooling systems require different
  response factors.
- Clear-sky irradiance from monthly τ_b, τ_d; no measured solar data.
- Results depend on the material property data supplied; the engine reproduces the
  physics of whatever k, ρ, c and film coefficients it is given.

## 13. References

1. ASHRAE. 2021 ASHRAE Handbook—Fundamentals (SI), chapter 18: Nonresidential cooling
   and heating load calculations. Atlanta: ASHRAE; 2021.
2. ASHRAE. 2021 ASHRAE Handbook—Fundamentals (SI), chapter 14: Climatic design
   information. Atlanta: ASHRAE; 2021. (Clear-sky model; Table 6, Fraction of daily
   temperature range.)
3. Carroll JA. An "MRT method" of computing radiant energy exchange in rooms. In:
   Proceedings of the Second Systems Simulation and Economic Analysis Conference, San
   Diego; 1980.
4. Walton GN. Thermal Analysis Research Program reference manual. NBSIR 83-2655.
   Washington, DC: National Bureau of Standards; 1983.
5. Arasteh D, Kohler C, Griffith B. Modeling windows in EnergyPlus with simple
   performance indices. LBNL-2804E. Berkeley: Lawrence Berkeley National Laboratory; 2009.
6. ASHRAE. 2021 ASHRAE Handbook—Fundamentals (SI), chapter 1: Psychrometrics. Atlanta:
   ASHRAE; 2021.
7. Spitler JD, Fisher DE, Pedersen CO. The radiant time series cooling load calculation
   procedure. ASHRAE Transactions 1997;103(2):503–515.
8. Nigusse BA. Improvements to the radiant time series method cooling load calculation
   procedure [PhD thesis]. Stillwater: Oklahoma State University; 2007.
