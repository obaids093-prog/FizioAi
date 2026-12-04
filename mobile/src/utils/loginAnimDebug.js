/**
 * Hidden debug flag for Login screen animations.
 * Off (false) by default — flip to `true` temporarily to log when each animation starts.
 */
export const DEBUG_LOGIN_ANIMATIONS = false;

export function logLoginAnim(name, details = '') {
  if (!DEBUG_LOGIN_ANIMATIONS) return;
  const suffix = details ? ` | ${details}` : '';
  console.log(`[LoginAnim] ${name}${suffix}`);
}
