/**
 * Devices we accept in trade-in. Laptop-first (that is the core business), with
 * a few phones/tablets. Ported and trimmed from SwapDesk's phones.ts.
 */

export type Biometric = 'face' | 'fingerprint' | 'touch_id';
export type DeviceKind = 'phone' | 'tablet' | 'laptop';

export type DeviceModel = {
  id: string;
  brand: string;
  name: string;
  kind?: DeviceKind; // laptop when left out
  biometric: Biometric;
  storages: number[]; // GB
};

export const DEVICES: DeviceModel[] = [
  // Apple laptops
  { id: 'macbook-air-m1', brand: 'Apple', name: 'MacBook Air M1', kind: 'laptop', biometric: 'touch_id', storages: [256, 512] },
  { id: 'macbook-pro-13-m1', brand: 'Apple', name: 'MacBook Pro 13" M1', kind: 'laptop', biometric: 'touch_id', storages: [256, 512] },
  { id: 'macbook-pro-14-m1-pro', brand: 'Apple', name: 'MacBook Pro 14" M1 Pro', kind: 'laptop', biometric: 'touch_id', storages: [512, 1024] },
  { id: 'macbook-air-m2', brand: 'Apple', name: 'MacBook Air M2', kind: 'laptop', biometric: 'touch_id', storages: [256, 512] },

  // Windows laptops
  { id: 'dell-xps-15-9520', brand: 'Dell', name: 'Dell XPS 15 9520', kind: 'laptop', biometric: 'fingerprint', storages: [256, 512, 1024] },
  { id: 'hp-pavilion-15', brand: 'HP', name: 'HP Pavilion 15', kind: 'laptop', biometric: 'fingerprint', storages: [256, 512] },
  { id: 'hp-elitebook-840-g7', brand: 'HP', name: 'HP EliteBook 840 G7', kind: 'laptop', biometric: 'fingerprint', storages: [256, 512] },
  { id: 'lenovo-thinkpad-t14', brand: 'Lenovo', name: 'Lenovo ThinkPad T14 Gen 2', kind: 'laptop', biometric: 'fingerprint', storages: [256, 512] },

  // Phones / tablets (common Nigerian trade-ins)
  { id: 'iphone-11', brand: 'Apple', name: 'iPhone 11', kind: 'phone', biometric: 'face', storages: [64, 128, 256] },
  { id: 'iphone-13', brand: 'Apple', name: 'iPhone 13', kind: 'phone', biometric: 'face', storages: [128, 256, 512] },
  { id: 'galaxy-s22-ultra', brand: 'Samsung', name: 'Galaxy S22 Ultra', kind: 'phone', biometric: 'fingerprint', storages: [128, 256, 512] },
  { id: 'ipad-9', brand: 'Apple', name: 'iPad 9th gen', kind: 'tablet', biometric: 'touch_id', storages: [64, 256] },
];

const byId = new Map(DEVICES.map((d) => [d.id, d]));

export function getDevice(id: string): DeviceModel | undefined {
  return byId.get(id);
}

export function listDevices(): DeviceModel[] {
  return DEVICES;
}

export function kindOf(m: DeviceModel | undefined): DeviceKind {
  return m?.kind ?? 'laptop';
}

/** The word a customer sees for their own device. */
export function deviceWord(m: DeviceModel | undefined): string {
  if (!m) return 'device';
  const k = kindOf(m);
  const apple = m.brand.toLowerCase() === 'apple';
  return k === 'tablet'
    ? apple
      ? 'iPad'
      : 'tablet'
    : k === 'laptop'
      ? apple
        ? 'MacBook'
        : 'laptop'
      : 'phone';
}

export function biometricName(m: DeviceModel | undefined): string {
  if (!m) return 'Face ID or fingerprint';
  const apple = m.brand.toLowerCase() === 'apple';
  if (m.biometric === 'face') return apple ? 'Face ID' : 'Face unlock';
  return m.biometric === 'touch_id' && apple ? 'Touch ID' : 'Fingerprint';
}
