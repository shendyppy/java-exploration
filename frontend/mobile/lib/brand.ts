/** Brand terpusat (selaras dengan web `lib/brand.ts`). */
export const brand = {
  name: "nabunk",
  displayName: "Nabunk",
  tagline: "Digital Banking",
  supportEmail: "halo@nabunk.id",
  demoDomain: "nabunk.test",
} as const;

export function demoEmail(local: string): string {
  return `${local}@${brand.demoDomain}`;
}
