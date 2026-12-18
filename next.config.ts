import type { NextConfig } from "next";

// Pas de cacheComponents : les notes sont toujours lues en direct dans Supabase,
// et Cloudflare (vinext) exigerait sinon un cache persistant.
// Tailwind passe par postcss.config.mjs, utilisé à la fois par Next.js et par vinext.
const nextConfig: NextConfig = {};

export default nextConfig;
