const D = Math.PI / 180;

export const CERT_TIME = new Date('2011-01-13T13:00:00Z'); // 20:00 in Chiang Rai
export const CERT_SITE = { lat: 19.9105, lon: 99.8406 };

const norm360 = (x) => ((x % 360) + 360) % 360;

/** Greenwich mean sidereal time in degrees. */
export function gmstDeg(date) {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const d = jd - 2451545.0;
  return norm360(280.46061837 + 360.98564736629 * d);
}
export const lstDeg = (date, lonDeg) => norm360(gmstDeg(date) + lonDeg);

export function raDecToAltAz(raDeg, decDeg, latDeg, lst) {
  const H = (lst - raDeg) * D; const dec = decDeg * D; const lat = latDeg * D;
  const sinAlt = Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(H);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  const az = Math.atan2(-Math.sin(H) * Math.cos(dec), Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(H));
  return { alt: alt / D, az: norm360(az / D) };
}

/** Zenith-centred stereographic projection; horizon at r = 1; north up, east left (looking up). */
export function stereo(altDeg, azDeg) {
  const r = Math.tan(((90 - altDeg) * D) / 2);
  return [-r * Math.sin(azDeg * D), r * Math.cos(azDeg * D)];
}

export const zenith = () => ({ raDeg: lstDeg(CERT_TIME, CERT_SITE.lon), decDeg: CERT_SITE.lat });

export function formatRaDec(raDeg, decDeg) {
  const totalMin = Math.round((raDeg / 15) * 60);
  const h = Math.floor(totalMin / 60); const m = totalMin % 60;
  const sign = decDeg >= 0 ? '+' : '−';
  const a = Math.abs(decDeg); const dd = Math.floor(a); const mm = Math.round((a - dd) * 60);
  return `RA ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m · Dec ${sign}${dd}° ${mm}′`;
}
