/**
 * Celebrate my wins: an optional warmer voice for good news. Plain otherwise.
 * Never used for bad news, and never mocks essentials (the Cleo lesson).
 */
export function cheer(on: boolean, plain: string, hype: string) {
  return on ? hype : plain;
}
