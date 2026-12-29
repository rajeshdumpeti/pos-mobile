/**
 * A finished workout on its way to Today. The finish page leaves it here, and Today takes it once,
 * so the light flies one time and never again when someone comes back later.
 */
let waiting = false;
export const sendArrival = () => {
  waiting = true;
};
export const takeArrival = () => {
  const was = waiting;
  waiting = false;
  return was;
};
