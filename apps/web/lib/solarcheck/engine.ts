/**
 * RIVA HNTR solar quote checker.
 *
 * Pure rules engine: given the parts on an installer's quote, the house's
 * loads and the city, it answers "does this system carry this home?" with one
 * status per check and an overall verdict. No I/O, so the same code runs in
 * the browser (live) and could run on the server.
 */

import {
  CHEMISTRY,
  NIGHT_HOURS,
  POWER_FACTOR,
  SURGE_MULTIPLIER,
  SYSTEM_LOSS,
  getCity,
} from './data';
import type { CheckInput, CheckReport, CheckResult, Status } from './types';

const round = (n: number, digits = 0) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};
const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;

function result(id: string, title: string, status: Status, summary: string, detail?: string): CheckResult {
  return { id, title, status, summary, detail };
}

const SEVERITY: Record<Status, number> = {
  fail: 5,
  tight: 4,
  warn: 4,
  check: 3,
  info: 1,
  pass: 0,
};

export function runSolarCheck(input: CheckInput): CheckReport {
  const { quote, loads } = input;
  const city = getCity(input.cityId);
  const chem = CHEMISTRY[quote.batteryChemistry];

  /* ------------------------------ energy ------------------------------ */
  const inverterWatts = quote.inverterKva * 1000 * POWER_FACTOR;
  const surgeCapacity = inverterWatts * SURGE_MULTIPLIER;

  const continuousWatts = loads.reduce((s, l) => s + l.watts * l.qty, 0);

  // Motors start one at a time, so the worst case is the largest extra surge.
  let maxMotorExtra = 0;
  for (const l of loads) {
    if (l.motor && l.qty > 0) maxMotorExtra = Math.max(maxMotorExtra, l.watts * (l.surge - 1));
  }
  const surgeWatts = continuousWatts + maxMotorExtra;

  const dayKwh = loads.reduce((s, l) => s + (l.watts * l.qty * l.dayHours) / 1000, 0);
  const nightKwh = loads.reduce((s, l) => s + (l.watts * l.qty * l.nightHours) / 1000, 0);
  const nightKw = nightKwh / NIGHT_HOURS;

  const nominalBatteryKwh = (quote.batteryVolts * quote.batteryAh * quote.batteryCount) / 1000;
  const usableBatteryKwh = nominalBatteryKwh * chem.dod;
  const nightHoursCovered = nightKw > 0 ? (usableBatteryKwh * chem.roundTrip) / nightKw : NIGHT_HOURS;

  const pvWatts = quote.panelWatts * quote.panelCount;
  const dailyPvKwh = (pvWatts / 1000) * city.worstPsh * SYSTEM_LOSS;
  const dailyNeedKwh = dayKwh + nightKwh / chem.roundTrip;

  const checks: CheckResult[] = [];
  const fixes: string[] = [];

  /* ------------------------------ carry ------------------------------- */
  if (continuousWatts > inverterWatts) {
    checks.push(
      result(
        'carry',
        'Inverter can run the house',
        'fail',
        `Your busiest hour draws ${round(continuousWatts)} W, but the ${quote.inverterKva} kVA inverter gives about ${round(inverterWatts)} W.`,
        'Inverters are rated in kVA; at 0.8 power factor a 5 kVA unit is about 4,000 W continuous.'
      )
    );
    fixes.push(`A bigger inverter: at least ${round(continuousWatts / POWER_FACTOR / 1000, 1)} kVA.`);
  } else if (continuousWatts > inverterWatts * 0.85) {
    checks.push(
      result(
        'carry',
        'Inverter can run the house',
        'tight',
        `${round(continuousWatts)} W of load on a ${round(inverterWatts)} W inverter is over 85% of its capacity.`
      )
    );
  } else {
    checks.push(
      result(
        'carry',
        'Inverter can run the house',
        'pass',
        `${round(continuousWatts)} W of load fits the ${round(inverterWatts)} W the inverter can run continuously.`
      )
    );
  }

  /* ------------------------------ surge ------------------------------- */
  if (surgeWatts > surgeCapacity) {
    checks.push(
      result(
        'surge',
        'Inverter can start the motors',
        'fail',
        `Starting the biggest motor needs about ${round(surgeWatts)} W; this inverter can surge to about ${round(surgeCapacity)} W.`
      )
    );
    fixes.push(`A bigger inverter or a soft-start on the motor loads (need ~${round(surgeWatts)} W surge).`);
  } else if (surgeWatts > surgeCapacity * 0.9) {
    checks.push(
      result(
        'surge',
        'Inverter can start the motors',
        'warn',
        `Starting surges reach ${round(surgeWatts)} W, close to the ~${round(surgeCapacity)} W limit.`
      )
    );
  } else {
    checks.push(
      result(
        'surge',
        'Inverter can start the motors',
        'pass',
        `Starting surge (~${round(surgeWatts)} W) stays inside the ~${round(surgeCapacity)} W limit.`
      )
    );
  }

  /* --------------------------- night battery -------------------------- */
  if (nightKw === 0) {
    checks.push(result('night', 'Battery carries the night', 'info', 'No night loads entered, so nothing to check.'));
  } else if (nightHoursCovered < 6) {
    checks.push(
      result(
        'night',
        'Battery carries the night',
        'fail',
        `The battery covers about ${round(nightHoursCovered, 1)} of ${NIGHT_HOURS} night hours.`,
        `${round(usableBatteryKwh, 1)} kWh usable (${chem.label} at ${chem.dod * 100}% depth of discharge) for ~${round(nightKw, 2)} kW of night load.`
      )
    );
    fixes.push(
      `More battery: about ${round((nightKw * NIGHT_HOURS) / chem.roundTrip - usableBatteryKwh, 1)} kWh extra usable capacity.`
    );
  } else if (nightHoursCovered < NIGHT_HOURS) {
    checks.push(
      result(
        'night',
        'Battery carries the night',
        'tight',
        `The battery covers about ${round(nightHoursCovered, 1)} of ${NIGHT_HOURS} night hours.`,
        `${round(usableBatteryKwh, 1)} kWh usable (${chem.label} at ${chem.dod * 100}% depth of discharge).`
      )
    );
  } else {
    checks.push(
      result(
        'night',
        'Battery carries the night',
        'pass',
        `The battery covers the full ${NIGHT_HOURS} night hours (about ${round(nightHoursCovered, 1)} h available).`,
        `${round(usableBatteryKwh, 1)} kWh usable from ${round(nominalBatteryKwh, 1)} kWh nominal, ${chem.label}.`
      )
    );
  }

  /* ----------------------------- panels ------------------------------- */
  if (pvWatts === 0) {
    checks.push(result('panels', 'Panels refill in the dullest month', 'fail', 'No panels on this quote.'));
    fixes.push('Add solar panels.');
  } else {
    const ratio = dailyNeedKwh > 0 ? dailyPvKwh / dailyNeedKwh : 1;
    const panelKwhEach = ((quote.panelWatts / 1000) * city.worstPsh * SYSTEM_LOSS);
    if (ratio < 0.8) {
      checks.push(
        result(
          'panels',
          'Panels refill in the dullest month',
          'fail',
          `${city.name} in its dullest month: panels make ~${round(dailyPvKwh, 1)} kWh/day, the house needs ~${round(dailyNeedKwh, 1)} kWh/day.`
        )
      );
      fixes.push(`More panels: about ${Math.ceil((dailyNeedKwh - dailyPvKwh) / Math.max(0.01, panelKwhEach))} extra panel(s).`);
    } else if (ratio < 1) {
      checks.push(
        result(
          'panels',
          'Panels refill in the dullest month',
          'tight',
          `Panels make ~${round(dailyPvKwh, 1)} kWh/day against ~${round(dailyNeedKwh, 1)} kWh/day needed in ${city.name}'s dullest month.`
        )
      );
      fixes.push(`One or two more panels for margin: about ${Math.ceil((dailyNeedKwh - dailyPvKwh) / Math.max(0.01, panelKwhEach))} extra.`);
    } else {
      checks.push(
        result(
          'panels',
          'Panels refill in the dullest month',
          'pass',
          `Panels make ~${round(dailyPvKwh, 1)} kWh/day against ~${round(dailyNeedKwh, 1)} kWh/day needed in ${city.name}'s dullest month.`
        )
      );
    }
  }

  /* ----------------------------- voltage ------------------------------ */
  const seriesNeeded = quote.systemVolts / quote.batteryVolts;
  if (!Number.isInteger(seriesNeeded)) {
    checks.push(
      result(
        'voltage',
        'Battery voltage matches the inverter',
        'fail',
        `${quote.batteryVolts} V batteries cannot be wired to make ${quote.systemVolts} V.`
      )
    );
  } else if (quote.batteryCount < seriesNeeded) {
    checks.push(
      result(
        'voltage',
        'Battery voltage matches the inverter',
        'fail',
        `A ${quote.systemVolts} V inverter needs at least ${seriesNeeded} × ${quote.batteryVolts} V batteries in series; the quote has ${quote.batteryCount}.`
      )
    );
    fixes.push(`At least ${seriesNeeded} batteries in series for ${quote.systemVolts} V (or a lower-voltage inverter).`);
  } else if (quote.batteryCount % seriesNeeded !== 0) {
    checks.push(
      result(
        'voltage',
        'Battery voltage matches the inverter',
        'warn',
        `${quote.batteryCount} batteries cannot be split into even ${seriesNeeded}-battery strings for ${quote.systemVolts} V.`
      )
    );
  } else {
    checks.push(
      result(
        'voltage',
        'Battery voltage matches the inverter',
        'pass',
        `${quote.batteryCount} × ${quote.batteryVolts} V batteries wire evenly into ${quote.systemVolts} V strings.`
      )
    );
  }

  /* ---------------------------- protection ---------------------------- */
  const missing: string[] = [];
  if (!quote.hasChargeController) missing.push('charge controller / MPPT');
  if (!quote.hasBreakers) missing.push('DC/AC breakers');
  if (!quote.hasEarthing) missing.push('earthing');
  if (!quote.hasWarranty) missing.push('warranty');

  checks.push(
    missing.length === 0
      ? result('protection', 'Safety parts and warranty', 'pass', 'Charge controller, breakers, earthing and warranty are all on the quote.')
      : result(
          'protection',
          'Safety parts and warranty',
          'check',
          `Missing from the quote: ${missing.join(', ')}.`,
          'Ask the installer to list each part and its warranty in writing.'
        )
  );
  if (missing.length) fixes.push(`Ask for: ${missing.join(', ')}.`);

  /* ------------------------------ price ------------------------------- */
  let estimate: CheckReport['estimate'] = null;
  if (quote.quoteTotal > 0) {
    const est =
      quote.inverterKva * 1000 * 150 + // inverter, ≈₦150/W
      nominalBatteryKwh * chem.nairaPerKwh +
      pvWatts * 350; // panels, ≈₦350/Wp
    const withBalance = est * 1.15; // wiring, protection, labour
    const ratio = quote.quoteTotal / withBalance;

    if (ratio > 1.5) {
      checks.push(
        result(
          'price',
          'Price looks reasonable',
          'warn',
          `${naira(quote.quoteTotal)} is well above a rough parts estimate of ${naira(withBalance)}.`,
          'Rough band from typical Nigerian part prices; get a second quote.'
        )
      );
    } else if (ratio < 0.3) {
      checks.push(
        result(
          'price',
          'Price looks reasonable',
          'warn',
          `${naira(quote.quoteTotal)} is far below a rough parts estimate of ${naira(withBalance)}.`,
          'Check that the parts are new and the capacities are real.'
        )
      );
    } else {
      checks.push(
        result('price', 'Price looks reasonable', 'pass', `${naira(quote.quoteTotal)} is in line with a rough parts estimate of ${naira(withBalance)}.`)
      );
    }
    estimate = { naira: Math.round(withBalance), quoted: quote.quoteTotal };
  } else {
    checks.push(result('price', 'Price looks reasonable', 'info', 'No quote total entered, so price was not checked.'));
  }

  /* ----------------------------- verdict ------------------------------ */
  const worst = Math.max(...checks.map((c) => SEVERITY[c.status]));
  const verdict: CheckReport['verdict'] =
    worst >= SEVERITY.fail ? 'dont_pay_yet' : worst >= SEVERITY.check ? 'check_before_you_pay' : 'looks_right';

  return {
    verdict,
    checks,
    fixes,
    energy: {
      continuousWatts: round(continuousWatts),
      surgeWatts: round(surgeWatts),
      inverterWatts: round(inverterWatts),
      nightKwh: round(nightKwh, 2),
      nightHoursCovered: round(nightHoursCovered, 1),
      usableBatteryKwh: round(usableBatteryKwh, 1),
      dailyPvKwh: round(dailyPvKwh, 1),
      dailyNeedKwh: round(dailyNeedKwh, 1),
    },
    estimate,
  };
}
