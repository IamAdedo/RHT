import { valueKey, type TradeInRules } from './quote';

/**
 * RIVA HNTR valuation rules. Values are what we would pay for a clean device
 * (before deductions) in naira; tune them as the market moves.
 */
export const TRADE_IN_RULES: TradeInRules = {
  values: {
    // Apple laptops
    [valueKey('macbook-air-m1', 256)]: 380_000,
    [valueKey('macbook-air-m1', 512)]: 450_000,
    [valueKey('macbook-pro-13-m1', 256)]: 430_000,
    [valueKey('macbook-pro-13-m1', 512)]: 500_000,
    [valueKey('macbook-pro-14-m1-pro', 512)]: 850_000,
    [valueKey('macbook-pro-14-m1-pro', 1024)]: 1_000_000,
    [valueKey('macbook-air-m2', 256)]: 500_000,
    [valueKey('macbook-air-m2', 512)]: 600_000,

    // Windows laptops
    [valueKey('dell-xps-15-9520', 256)]: 420_000,
    [valueKey('dell-xps-15-9520', 512)]: 470_000,
    [valueKey('dell-xps-15-9520', 1024)]: 520_000,
    [valueKey('hp-pavilion-15', 256)]: 200_000,
    [valueKey('hp-pavilion-15', 512)]: 240_000,
    [valueKey('hp-elitebook-840-g7', 256)]: 230_000,
    [valueKey('hp-elitebook-840-g7', 512)]: 270_000,
    [valueKey('lenovo-thinkpad-t14', 256)]: 240_000,
    [valueKey('lenovo-thinkpad-t14', 512)]: 280_000,

    // Phones / tablets
    [valueKey('iphone-11', 64)]: 180_000,
    [valueKey('iphone-11', 128)]: 210_000,
    [valueKey('iphone-11', 256)]: 240_000,
    [valueKey('iphone-13', 128)]: 380_000,
    [valueKey('iphone-13', 256)]: 420_000,
    [valueKey('iphone-13', 512)]: 460_000,
    [valueKey('galaxy-s22-ultra', 128)]: 280_000,
    [valueKey('galaxy-s22-ultra', 256)]: 320_000,
    [valueKey('galaxy-s22-ultra', 512)]: 360_000,
    [valueKey('ipad-9', 64)]: 150_000,
    [valueKey('ipad-9', 256)]: 200_000,
  },
  deductions: {
    battery_below_85: { kind: 'percent', value: 8 },
    battery_below_80: { kind: 'percent', value: 15 },
    biometric_broken: { kind: 'amount', value: 20_000 },
    screen_scratches: { kind: 'amount', value: 15_000 },
    screen_cracked: { kind: 'percent', value: 35 },
    screen_replaced: { kind: 'amount', value: 30_000 },
    body_dents: { kind: 'amount', value: 15_000 },
    back_cracked: { kind: 'percent', value: 15 },
    past_repair: { kind: 'percent', value: 10 },
    no_box: { kind: 'amount', value: 5_000 },
  },
  floorPercent: 25,
  roundTo: 5_000,
  buysForCash: true,
  cashPercent: 85,
};
