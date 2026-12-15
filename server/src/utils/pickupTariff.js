// SOP 2.3. Durations are expressed in half-hour blocks after a one-hour minimum.
export const LIFT_RATE = 60000;

export function pickupExtras({ helpers = 0, helperHours = 1, driverHours = 0, waitBlocks = 0 }) {
  const lift = hours => LIFT_RATE * Math.max(1, Math.ceil(hours * 2) / 2);
  const helper = helpers * lift(helperHours);
  const driver = driverHours > 0 ? lift(driverHours) : 0;
  const waiting = waitBlocks * 25000;
  return { helper, driver, waiting, total: helper + driver + waiting };
}
