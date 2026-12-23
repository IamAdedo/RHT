// Types for the RIVA HNTR solar quote checker. The engine is pure: it takes the
// quote's parts, the house's loads, the city's worst-month sunshine and returns
// one status per check plus an overall verdict.

export type Chemistry = 'lifepo4' | 'tubular' | 'agm';

export interface QuoteInput {
  inverterKva: number;
  systemVolts: number; // 12 | 24 | 48
  batteryChemistry: Chemistry;
  batteryVolts: number; // 12
  batteryAh: number;
  batteryCount: number;
  panelWatts: number;
  panelCount: number;
  quoteTotal: number; // naira, 0 when unknown
  hasChargeController: boolean;
  hasBreakers: boolean;
  hasEarthing: boolean;
  hasWarranty: boolean;
}

export interface LoadItem {
  id: string;
  name: string;
  watts: number;
  qty: number;
  dayHours: number;
  nightHours: number;
  motor: boolean;
  surge: number; // starting multiplier for motor loads
}

export interface CheckInput {
  cityId: string;
  quote: QuoteInput;
  loads: LoadItem[];
}

export type Status = 'pass' | 'tight' | 'warn' | 'check' | 'fail' | 'info';

export type Verdict = 'looks_right' | 'check_before_you_pay' | 'dont_pay_yet';

export interface CheckResult {
  id: string;
  title: string;
  status: Status;
  summary: string;
  detail?: string;
}

export interface CheckReport {
  verdict: Verdict;
  checks: CheckResult[];
  fixes: string[];
  energy: {
    continuousWatts: number;
    surgeWatts: number;
    inverterWatts: number;
    nightKwh: number;
    nightHoursCovered: number;
    usableBatteryKwh: number;
    dailyPvKwh: number;
    dailyNeedKwh: number;
  };
  estimate: { naira: number; quoted: number } | null;
}
