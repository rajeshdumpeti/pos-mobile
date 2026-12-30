/** A piece of the plate, from 0 to 1 around it, starting at the top. */
export function wedge(from: number, to: number, radius: number, middle = 60): string {
  // A whole circle has no start and end, so it stops just before.
  const end = Math.min(to, from + 0.9995);
  const point = (part: number) => {
    const angle = (part - 0.25) * 2 * Math.PI;
    return `${(middle + radius * Math.cos(angle)).toFixed(2)} ${(middle + radius * Math.sin(angle)).toFixed(2)}`;
  };
  return `M${middle} ${middle}L${point(from)}A${radius} ${radius} 0 ${end - from > 0.5 ? 1 : 0} 1 ${point(end)}Z`;
}

export type Slice = { id: string; picture: string; value: number };
/** Every food is a piece. The empty part is what is left of the goal; without a goal it is full. */
export function piecesOf(slices: readonly Slice[], goal?: number) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const whole = goal ? Math.max(goal, total) : total;
  let at = 0;
  return slices.flatMap((slice) => {
    if (slice.value <= 0 || whole <= 0) return [];
    const from = at;
    at += slice.value / whole;
    return [{ id: slice.id, picture: slice.picture, from, to: at }];
  });
}
