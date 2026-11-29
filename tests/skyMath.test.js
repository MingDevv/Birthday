import { describe, it, expect } from 'vitest';
import { gmstDeg, lstDeg, raDecToAltAz, stereo, zenith, CERT_TIME, CERT_SITE, formatRaDec } from '../src/app/logic/skyMath.js';

describe('sky math', () => {
  it('certificate moment is 20:00 Chiang Rai = 13:00 UTC, 13 Jan 2011', () => {
    expect(CERT_TIME.toISOString()).toBe('2011-01-13T13:00:00.000Z');
    expect(CERT_SITE).toEqual({ lat: 19.9105, lon: 99.8406 });
  });
  it('zenith RA ≈ 47.50°, Dec = latitude', () => {
    const z = zenith();
    expect(Math.abs(z.raDeg - 47.5)).toBeLessThan(0.05);
    expect(z.decDeg).toBe(19.9105);
  });
  it('the zenith is at altitude 90°', () => {
    const z = zenith();
    const { alt } = raDecToAltAz(z.raDeg, z.decDeg, CERT_SITE.lat, lstDeg(CERT_TIME, CERT_SITE.lon));
    expect(Math.abs(alt - 90)).toBeLessThan(0.01);
  });
  it('gmst is in [0,360)', () => {
    const g = gmstDeg(CERT_TIME);
    expect(g).toBeGreaterThanOrEqual(0); expect(g).toBeLessThan(360);
  });
  it('stereo: zenith at centre, horizon on the unit circle', () => {
    expect(stereo(90, 0)[0]).toBeCloseTo(0); expect(stereo(90, 0)[1]).toBeCloseTo(0);
    for (const az of [0, 77, 180, 300]) expect(Math.hypot(...stereo(0, az))).toBeCloseTo(1);
  });
  it('formats RA/Dec for the certificate', () => {
    expect(formatRaDec(47.5, 19.9105)).toBe('RA 03h 10m · Dec +19° 55′');
  });
});
