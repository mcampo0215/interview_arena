// Stand-in for next/cache outside the Next.js runtime (Vitest). Caching is a no-op in tests.
export function cacheLife(): void {}
export function cacheTag(): void {}
export function revalidateTag(): void {}
