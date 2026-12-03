// Tells TypeScript and the linter what an imported image is. Next.js writes
// the same reference into next-env.d.ts, but only once it has built, and
// the linter can run before that.
/// <reference types="next/image-types/global" />
