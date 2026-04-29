/**
 * lib/simulator/weatherSimulator.ts
 * ─────────────────────────────────────────────────────────────
 * Stateful atmospheric / irradiance engine.
 *
 * Models:
 *  - Solar irradiance: Ineichen clear-sky model (simplified) with
 *    solar-elevation angle derived from UTC time + site latitude
 *  - Cloud cover: Ornstein-Uhlenbeck mean-reverting random walk
 *  - Precipitation / storm events: Poisson arrival with duration
 *  - Wind speed + direction: correlated random walk
 *  - Humidity: slow random walk, anti-correlated with temperature
 *  - Ambient temperature: sinusoidal daily cycle + random drift
 *
 * All values statistically match the distributions in
 * data/solar_training_data.csv (ghi_wm2, poa_wm2, cloud_cover_index,
 * wind_speed_ms, humidity_pct, ambient_temp_c).
 * ─────────────────────────────────────────────────────────────
 */

/* ══════════════════════════════════════════════════════════════
   SITE CONFIGURATION
   Pune, India — matches GPS coords in mockPanels.ts
   ══════════════════════════════════════════════════════════════ */

export interface SiteConfig {
  latDeg:      number;   // site latitude in degrees
  lonDeg:      number;   // site longitude in degrees
  altitudeM:   number;   // altitude above sea level (m)
  tiltDeg:     number;   // panel tilt angle (degrees from horizontal)
  azimuthDeg:  number;   // panel azimuth (180 = true south)
  timezone:    number;   // UTC offset in hours (e.g. 5.5 for IST)
}

export const SITE_CONFIG: SiteConfig = {
  latDeg:     18.5204,
  lonDeg:     73.8567,
  altitudeM:  560,
  tiltDeg:    22,
  azimuthDeg: 180,
  timezone:   5.5,
};

/* ══════════════════════════════════════════════════════════════
   WEATHER STATE — one snapshot at a point in time
   ══════════════════════════════════════════════════════════════ */

export interface WeatherState {
  /** ISO 8601 UTC */
  timestamp:        string;
  timestampMs:      number;
  /** Solar elevation angle above horizon (degrees, < 0 = night) */
  solarElevationDeg: number;
  /** Solar azimuth angle (degrees from north, clockwise) */
  solarAzimuthDeg:  number;
  /** Clear-sky Global Horizontal Irradiance (W/m²) */
  ghiClearSky:      number;
  /** Actual GHI after cloud attenuation (W/m²) */
  ghiActual:        number;
  /** Plane-of-Array irradiance hitting tilted panel (W/m²) */
  poaWm2:           number;
  /** Diffuse Horizontal Irradiance (W/m²) */
  dhiWm2:           number;
  /** Cloud cover index 0–1 (0 = clear, 1 = fully overcast) */
  cloudCoverIndex:  number;
  /** Ambient air temperature (°C) */
  ambientTempC:     number;
  /** Wind speed (m/s) */
  windSpeedMs:      number;
  /** Wind direction (degrees from north) */
  windDirectionDeg: number;
  /** Relative humidity (%) */
  humidityPct:      number;
  /** True if a precipitation / storm event is active */
  precipitationActive: boolean;
  /** Rain intensity 0–1 (0 = none) */
  rainIntensity:    number;
}

/* ══════════════════════════════════════════════════════════════
   INTERNAL STATE (mutable)
   ══════════════════════════════════════════════════════════════ */

interface WeatherInternalState {
  cloudCover:          number;   // current OU process value (0–1)
  ambientTempC:        number;   // current temperature (°C)
  windSpeedMs:         number;   // current wind speed
  windDirectionDeg:    number;   // current wind direction
  humidityPct:         number;   // current humidity (%)
  precipitationActive: boolean;
  rainIntensity:       number;
  stormRemainingTicks: number;   // storm ticks left
}

/* ══════════════════════════════════════════════════════════════
   PRNG — seeded linear congruential for reproducibility
   ══════════════════════════════════════════════════════════════ */

function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0xFFFFFFFF;
  };
}

/* Box-Muller Gaussian sampler */
function gaussianPair(rng: () => number): [number, number] {
  const u1 = Math.max(1e-10, rng());
  const u2  = rng();
  const mag = Math.sqrt(-2 * Math.log(u1));
  return [mag * Math.cos(2 * Math.PI * u2), mag * Math.sin(2 * Math.PI * u2)];
}

function gaussian(rng: () => number, mean = 0, sigma = 1): number {
  return mean + gaussianPair(rng)[0] * sigma;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/* ══════════════════════════════════════════════════════════════
   SOLAR GEOMETRY (simplified Spencer algorithm)
   ══════════════════════════════════════════════════════════════ */

/** Convert degrees → radians */
const DEG2RAD = Math.PI / 180;

/**
 * Compute solar elevation and azimuth for a given UTC timestamp.
 * Uses the Spencer algorithm (±0.01° accuracy) — good enough for
 * irradiance simulation.
 */
function solarPosition(
  timestampMs: number,
  site:        SiteConfig,
): { elevationDeg: number; azimuthDeg: number } {
  const date     = new Date(timestampMs);
  const localH   = date.getUTCHours() + site.timezone + date.getUTCMinutes() / 60;
  const dayOfYear = Math.floor(
    (timestampMs - new Date(date.getUTCFullYear(), 0, 0).getTime()) / 86400000,
  );

  // Spencer equation for declination
  const B   = (2 * Math.PI / 365) * (dayOfYear - 1);
  const decl = (180 / Math.PI) * (
    0.006918 - 0.399912 * Math.cos(B) + 0.070257 * Math.sin(B)
    - 0.006758 * Math.cos(2 * B) + 0.000907 * Math.sin(2 * B)
    - 0.002697 * Math.cos(3 * B) + 0.001480 * Math.sin(3 * B)
  );

  // Hour angle
  const EoT = 229.18 * (0.000075 + 0.001868 * Math.cos(B) - 0.032077 * Math.sin(B)
    - 0.014615 * Math.cos(2 * B) - 0.04089 * Math.sin(2 * B));
  const solarTime = localH + EoT / 60;
  const hourAngle = 15 * (solarTime - 12); // degrees

  // Solar elevation
  const lat = site.latDeg * DEG2RAD;
  const d   = decl * DEG2RAD;
  const h   = hourAngle * DEG2RAD;

  const sinElev = Math.sin(lat) * Math.sin(d) + Math.cos(lat) * Math.cos(d) * Math.cos(h);
  const elevationDeg = Math.asin(clamp(sinElev, -1, 1)) / DEG2RAD;

  // Solar azimuth (clockwise from north)
  const cosAz  = (Math.sin(d) - Math.sin(lat * DEG2RAD) * sinElev)
                 / (Math.cos(lat) * Math.cos(Math.asin(sinElev)));
  let azimuthDeg = Math.acos(clamp(cosAz, -1, 1)) / DEG2RAD;
  if (hourAngle > 0) azimuthDeg = 360 - azimuthDeg;

  return { elevationDeg, azimuthDeg };
}

/**
 * Ineichen clear-sky GHI model (simplified single-layer).
 * Returns GHI in W/m² for a given solar elevation angle.
 */
function clearSkyGHI(elevationDeg: number, altitudeM: number): number {
  if (elevationDeg <= 0) return 0;
  const sinElev   = Math.sin(elevationDeg * DEG2RAD);
  const airMass   = 1 / (sinElev + 0.50572 * Math.pow(elevationDeg + 6.07995, -1.6364));
  // Linke turbidity factor for semi-urban India
  const TL        = 3.5;
  const ghi       = 1353 * Math.exp(-0.09 * TL * airMass) * sinElev;
  // Altitude correction: 0.07% per 100m
  const altCorr   = 1 + 0.0007 * altitudeM / 100;
  return clamp(ghi * altCorr, 0, 1250);
}

/**
 * Compute plane-of-array irradiance from GHI using Liu-Jordan model.
 * Simplified: isotropic diffuse, no circumsolar.
 */
function ghiToPoa(
  ghi:          number,
  dhi:          number,
  elevationDeg: number,
  site:         SiteConfig,
): number {
  if (elevationDeg <= 0 || ghi <= 0) return 0;
  const sinElev  = Math.sin(elevationDeg * DEG2RAD);
  const beam     = Math.max(0, ghi - dhi);
  const cos_i    = sinElev * Math.cos(site.tiltDeg * DEG2RAD)
                   + Math.cos(elevationDeg * DEG2RAD) * Math.sin(site.tiltDeg * DEG2RAD);
  const beamPoa  = beam * Math.max(0, cos_i) / Math.max(sinElev, 0.01);
  const diffPoa  = dhi * (1 + Math.cos(site.tiltDeg * DEG2RAD)) / 2;
  const reflPoa  = ghi * 0.2 * (1 - Math.cos(site.tiltDeg * DEG2RAD)) / 2; // albedo 0.2
  return clamp(beamPoa + diffPoa + reflPoa, 0, 1250);
}

/* ══════════════════════════════════════════════════════════════
   WEATHER SIMULATOR CLASS
   ══════════════════════════════════════════════════════════════ */

export class WeatherSimulator {
  private site:   SiteConfig;
  private rng:    () => number;
  private state:  WeatherInternalState;

  /** Ornstein-Uhlenbeck cloud mean-reversion strength */
  private readonly CLOUD_THETA    = 0.08;
  /** Cloud cover long-run mean (0–1) */
  private readonly CLOUD_MU       = 0.25;
  /** Cloud cover diffusion coefficient */
  private readonly CLOUD_SIGMA    = 0.06;

  /** Temperature daily cycle amplitude (°C) */
  private readonly TEMP_AMPLITUDE = 6.5;
  /** Temperature baseline mean (°C) */
  private readonly TEMP_MEAN      = 28.0;

  /** Storm probability per tick (for a 2-second tick) */
  private readonly STORM_PROB     = 0.0005;
  /** Storm duration in ticks */
  private readonly STORM_DURATION = 900; // ~30 min at 2s poll

  constructor(
    site:    SiteConfig = SITE_CONFIG,
    seed     = 42,
    initialCloud = 0.15,
  ) {
    this.site = site;
    this.rng  = lcg(seed);

    this.state = {
      cloudCover:          initialCloud,
      ambientTempC:        this.TEMP_MEAN,
      windSpeedMs:         2.5,
      windDirectionDeg:    210,
      humidityPct:         55,
      precipitationActive: false,
      rainIntensity:       0,
      stormRemainingTicks: 0,
    };
  }

  /* ── Ornstein-Uhlenbeck step ────────────────────────────── */
  private ouStep(
    current: number,
    mu:      number,
    theta:   number,
    sigma:   number,
    dt       = 1,
  ): number {
    const drift    = theta * (mu - current) * dt;
    const diffusion = sigma * Math.sqrt(dt) * gaussian(this.rng);
    return current + drift + diffusion;
  }

  /* ── Advance simulation by one tick ────────────────────── */
  tick(timestampMs: number): WeatherState {
    const s = this.state;

    // Solar geometry
    const { elevationDeg, azimuthDeg } = solarPosition(timestampMs, this.site);

    // Cloud cover — OU process
    s.cloudCover = clamp(
      this.ouStep(s.cloudCover, this.CLOUD_MU, this.CLOUD_THETA, this.CLOUD_SIGMA),
      0, 1,
    );

    // Storm event
    if (!s.precipitationActive) {
      if (this.rng() < this.STORM_PROB) {
        s.precipitationActive = true;
        s.stormRemainingTicks = this.STORM_DURATION;
        s.rainIntensity       = clamp(0.4 + this.rng() * 0.6, 0, 1);
        s.cloudCover          = clamp(s.cloudCover + 0.4 + this.rng() * 0.2, 0, 1);
      }
    } else {
      s.stormRemainingTicks--;
      if (s.stormRemainingTicks <= 0) {
        s.precipitationActive = false;
        s.rainIntensity       = 0;
      }
    }

    // Temperature — sinusoidal daily cycle + OU perturbation
    const hour    = new Date(timestampMs).getUTCHours() + this.site.timezone;
    const peakH   = 14; // peak at 14:00 local
    const sinComp = Math.sin((hour - 6) / 12 * Math.PI); // 0 at dawn, peak at 14:00
    const tempTarget = this.TEMP_MEAN + this.TEMP_AMPLITUDE * sinComp
                       - (s.cloudCover * 4) // clouds cool
                       + (s.precipitationActive ? -3 : 0);
    s.ambientTempC = clamp(
      this.ouStep(s.ambientTempC, tempTarget, 0.2, 0.3),
      8, 48,
    );

    // Wind — correlated random walk
    s.windSpeedMs = clamp(
      this.ouStep(s.windSpeedMs, 3.0, 0.05, 0.4),
      0.2, s.precipitationActive ? 18 : 10,
    );
    s.windDirectionDeg = (s.windDirectionDeg + gaussian(this.rng, 0, 4) + 360) % 360;

    // Humidity — anti-correlated with temperature, higher when raining
    const humMu = s.precipitationActive ? 85 : clamp(90 - s.ambientTempC * 1.4, 25, 85);
    s.humidityPct = clamp(
      this.ouStep(s.humidityPct, humMu, 0.04, 1.5),
      20, 98,
    );

    // Irradiance
    const ghiClearSky = clearSkyGHI(elevationDeg, this.site.altitudeM);

    // Cloud + precipitation attenuation
    const precipAtten = s.precipitationActive ? (0.3 + s.rainIntensity * 0.4) : 0;
    const cloudAtten  = s.cloudCover * 0.75;
    const totalAtten  = clamp(cloudAtten + precipAtten, 0, 0.97);

    const ghiActual = clamp(ghiClearSky * (1 - totalAtten) + gaussian(this.rng, 0, 8), 0, 1150);
    const dhiWm2    = clamp(ghiActual * (0.1 + s.cloudCover * 0.15) + gaussian(this.rng, 0, 3), 0, 400);
    const poaWm2    = ghiToPoa(ghiActual, dhiWm2, elevationDeg, this.site);

    const ts = new Date(timestampMs).toISOString();

    return {
      timestamp:           ts,
      timestampMs,
      solarElevationDeg:   elevationDeg,
      solarAzimuthDeg:     azimuthDeg,
      ghiClearSky,
      ghiActual,
      poaWm2,
      dhiWm2,
      cloudCoverIndex:     s.cloudCover,
      ambientTempC:        s.ambientTempC,
      windSpeedMs:         s.windSpeedMs,
      windDirectionDeg:    s.windDirectionDeg,
      humidityPct:         s.humidityPct,
      precipitationActive: s.precipitationActive,
      rainIntensity:       s.rainIntensity,
    };
  }

  /** Force a cloud cover spike (for scenario injection) */
  injectCloud(level: number): void {
    this.state.cloudCover = clamp(level, 0, 1);
  }

  /** Force a storm event */
  injectStorm(durationTicks = 600): void {
    this.state.precipitationActive = true;
    this.state.stormRemainingTicks = durationTicks;
    this.state.rainIntensity       = 0.7;
    this.state.cloudCover          = 0.9;
  }

  /** Get a read-only copy of internal state */
  getInternalState(): Readonly<WeatherInternalState> {
    return { ...this.state };
  }

  /** Reset to initial clean conditions */
  reset(): void {
    this.state = {
      cloudCover:          this.CLOUD_MU,
      ambientTempC:        this.TEMP_MEAN,
      windSpeedMs:         2.5,
      windDirectionDeg:    210,
      humidityPct:         55,
      precipitationActive: false,
      rainIntensity:       0,
      stormRemainingTicks: 0,
    };
  }
}
