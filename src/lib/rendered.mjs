/**
 * Hotový obrázek platí jen pro zadání, ze kterého vznikl. Po změně účtu nebo částky se ten starý
 * přestane nabízet hned, ne až se nový povede.
 *
 * @template R, T
 * @param {{ request: R, result: T | null } | null} last poslední dokončené kreslení, `result: null` je neúspěch
 * @param {R} request současné zadání
 * @returns {{ image: T | null, failed: boolean }}
 */
export function renderedFor(last, request) {
  if (!last || last.request !== request) return { image: null, failed: false };
  return { image: last.result, failed: last.result === null };
}
