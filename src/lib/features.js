import site from '../../site.config.mjs';
const defaults = { search: true, scaler: true, cookMode: true, print: true, randomRecipe: true, reviewPage: true };
/** feature('scaler') → true/false, from site.config.mjs `features`. */
export function feature(name) {
  return { ...defaults, ...(site.features ?? {}) }[name] !== false;
}
