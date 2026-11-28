import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The interview page needs the microphone, and the camera for an optional self-view; nothing needs location.
  { key: "Permissions-Policy", value: "camera=(self), geolocation=(), microphone=(self)" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  // Packages that load WebAssembly or native code at runtime stay outside the bundle.
  serverExternalPackages: ["@electric-sql/pglite", "postgres", "pyodide", "quickjs-emscripten", "unpdf", "mammoth", "nodemailer"],
  // The code sandbox runs as its own Node process, so ship its files with the server build.
  outputFileTracingIncludes: {
    "/**": [
      "./runner/**",
      "./node_modules/pyodide/**",
      "./node_modules/quickjs-emscripten/**",
      "./node_modules/quickjs-emscripten-core/**",
      "./node_modules/@jitl/**",
    ],
  },
  experimental: {
    // Resumes are uploaded through a Server Action; the file itself is capped at 5 MB in code.
    serverActions: { bodySizeLimit: "6mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
