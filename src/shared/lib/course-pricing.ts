/** A course's price as every screen shows it: what is charged, the list price, and the discount when it is on sale. */
export function coursePricing(course?: { price?: number | null; discountedPrice?: number | null } | null) {
  const list = course?.price ?? 0;
  const sale = course?.discountedPrice;
  const effective = sale ?? list;
  const onSale = sale != null && sale < list;
  return {
    /** What the learner pays. */
    effective,
    /** The list price, 0 when the course has none. */
    list,
    /** The list price when it is higher than what is charged, else null: the figure to strike through. */
    original: onSale ? list : null,
    /** The discount in percent, 0 when not on sale. */
    off: onSale ? Math.round((1 - sale / list) * 100) : 0,
  };
}
