/** @type {import('next').NextConfig} */
const nextConfig = {
  // PGlite ships its own WebAssembly files, so it is loaded from node_modules, not bundled.
  serverExternalPackages: ['@electric-sql/pglite'],
};

export default nextConfig;
