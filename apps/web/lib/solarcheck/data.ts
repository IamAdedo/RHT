import type { Chemistry, LoadItem } from './types';

/** Power factor used to turn inverter kVA into continuous watts. */
export const POWER_FACTOR = 0.8;
/** Typical low-frequency hybrid inverter surge capability. */
export const SURGE_MULTIPLIER = 2;
/** Round-trip + wiring + inverter losses for the PV estimate. */
export const SYSTEM_LOSS = 0.75;
/** Night window the battery is judged against. */
export const NIGHT_HOURS = 12;

export const CHEMISTRY: Record<Chemistry, { label: string; dod: number; roundTrip: number; nairaPerKwh: number }> = {
  lifepo4: { label: 'Lithium (LiFePO4)', dod: 0.9, roundTrip: 0.9, nairaPerKwh: 350_000 },
  tubular: { label: 'Tubular lead-acid', dod: 0.5, roundTrip: 0.8, nairaPerKwh: 120_000 },
  agm: { label: 'AGM / Gel', dod: 0.5, roundTrip: 0.8, nairaPerKwh: 150_000 },
};

export interface CitySun {
  id: string;
  name: string;
  avgPsh: number;
  worstPsh: number;
}

/**
 * Monthly peak-sun-hour planning figures (kWh/m²/day). These are conservative
 * engineering estimates for sizing, not measured data; a site survey wins.
 */
export const CITIES: CitySun[] = [
  { id: 'ilorin', name: 'Ilorin', avgPsh: 5.0, worstPsh: 3.8 },
  { id: 'lagos', name: 'Lagos', avgPsh: 4.5, worstPsh: 3.4 },
  { id: 'abuja', name: 'Abuja', avgPsh: 5.3, worstPsh: 4.1 },
  { id: 'kano', name: 'Kano', avgPsh: 5.9, worstPsh: 4.9 },
  { id: 'port-harcourt', name: 'Port Harcourt', avgPsh: 4.2, worstPsh: 3.1 },
  { id: 'maiduguri', name: 'Maiduguri', avgPsh: 6.0, worstPsh: 5.0 },
  { id: 'enugu', name: 'Enugu', avgPsh: 4.6, worstPsh: 3.5 },
  { id: 'ibadan', name: 'Ibadan', avgPsh: 4.9, worstPsh: 3.7 },
  { id: 'jos', name: 'Jos', avgPsh: 5.4, worstPsh: 4.3 },
  { id: 'benin', name: 'Benin City', avgPsh: 4.4, worstPsh: 3.3 },
];

export function getCity(id: string): CitySun {
  return CITIES.find((c) => c.id === id) ?? CITIES[0];
}

/** Appliance templates. Hours are typical daily use split day/night. */
export const APPLIANCES: Omit<LoadItem, 'qty'>[] = [
  { id: 'bulb', name: 'LED bulb', watts: 10, dayHours: 4, nightHours: 5, motor: false, surge: 1 },
  { id: 'fan', name: 'Ceiling fan', watts: 75, dayHours: 6, nightHours: 6, motor: true, surge: 2 },
  { id: 'tv', name: 'LED TV', watts: 120, dayHours: 5, nightHours: 3, motor: false, surge: 1 },
  { id: 'laptop', name: 'Laptop charger', watts: 65, dayHours: 6, nightHours: 2, motor: false, surge: 1 },
  { id: 'fridge', name: 'Refrigerator', watts: 350, dayHours: 5, nightHours: 5, motor: true, surge: 3 },
  { id: 'ac', name: '1 HP air conditioner', watts: 800, dayHours: 4, nightHours: 4, motor: true, surge: 2 },
  { id: 'pump', name: 'Water pump (0.75 HP)', watts: 560, dayHours: 1, nightHours: 0, motor: true, surge: 3 },
];

export const PROFILE_PRESETS: Record<string, Record<string, number>> = {
  flat: { bulb: 6, fan: 2, tv: 1, laptop: 1, fridge: 1 },
  family: { bulb: 12, fan: 4, tv: 2, laptop: 2, fridge: 1, ac: 1, pump: 1 },
  office: { bulb: 8, fan: 2, tv: 1, laptop: 4, fridge: 1, ac: 1 },
};

export function loadsFromProfile(profile: string): LoadItem[] {
  const preset = PROFILE_PRESETS[profile] ?? PROFILE_PRESETS.flat;
  return APPLIANCES.map((a) => ({ ...a, qty: preset[a.id] ?? 0 }));
}
