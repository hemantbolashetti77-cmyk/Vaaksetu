// Node.js helpers for loading CommonJS modules, handling paths, and reading file URLs
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
// esbuild compiles all TypeScript backend files into one fast JavaScript bundle
import { build as esbuild } from "esbuild";
// Special esbuild plugin so Pino's background logger worker files also get bundled properly
import esbuildPluginPino from "esbuild-plugin-pino";
// Used to delete the old dist/ folder before creating a fresh build
import { rm } from "node:fs/promises";

// Give bundled plugins access to Node's require() inside an ES module file
globalThis.require = createRequire(import.meta.url);

// Find the exact folder where this build.mjs script lives (backend/)
const backendDir = path.dirname(fileURLToPath(import.meta.url));

/** Bundles src/index.ts and all backend TypeScript code into dist/index.mjs. */
async function buildAll() {
  // 1. Remove any previous build output in backend/dist/
  const distDir = path.resolve(backendDir, "dist");
  await rm(distDir, { recursive: true, force: true });

  // 2. Compile and bundle src/index.ts into a Node.js ESM file
  await esbuild({
    entryPoints: [path.resolve(backendDir, "src/index.ts")], // Starting file of the backend
    platform: "node",                                       // Target Node.js runtime
    bundle: true,                                           // Combine imported files together
    format: "esm",                                          // Output modern ES module (.mjs)
    outdir: distDir,                                        // Save compiled files in backend/dist
    outExtension: { ".js": ".mjs" },                        // Use .mjs extension for ESM
    logLevel: "info",                                       // Show bundle size summary in terminal
    // Native or optional packages that cannot be bundled directly into one JS file
    external: [
      "*.node",
      "sharp",
      "better-sqlite3",
      "sqlite3",
      "canvas",
      "bcrypt",
      "argon2",
      "fsevents",
      "re2",
      "farmhash",
      "xxhash-addon",
      "bufferutil",
      "utf-8-validate",
      "ssh2",
      "cpu-features",
      "dtrace-provider",
      "isolated-vm",
      "lightningcss",
      "pg-native",
      "oracledb",
      "mongodb-client-encryption",
      "nodemailer",
      "handlebars",
      "knex",
      "typeorm",
      "protobufjs",
      "onnxruntime-node",
      "@tensorflow/*",
      "@prisma/client",
      "@mikro-orm/*",
      "@grpc/*",
      "@swc/*",
      "@aws-sdk/*",
      "@azure/*",
      "@opentelemetry/*",
      "@google-cloud/*",
      "@google/*",
      "googleapis",
      "firebase-admin",
      "@parcel/watcher",
      "@sentry/profiling-node",
      "@tree-sitter/*",
      "aws-sdk",
      "classic-level",
      "dd-trace",
      "ffi-napi",
      "grpc",
      "hiredis",
      "kerberos",
      "leveldown",
      "miniflare",
      "mysql2",
      "newrelic",
      "odbc",
      "piscina",
      "realm",
      "ref-napi",
      "rocksdb",
      "sass-embedded",
      "sequelize",
      "serialport",
      "snappy",
      "tinypool",
      "usb",
      "workerd",
      "wrangler",
      "zeromq",
      "zeromq-prebuilt",
      "playwright",
      "puppeteer",
      "puppeteer-core",
      "electron",
    ],
    sourcemap: "linked", // Generate .map files so stack traces point to original TypeScript lines
    plugins: [
      // Bundle pino-pretty transport worker alongside dist/index.mjs
      esbuildPluginPino({ transports: ["pino-pretty"] }),
    ],
    // Add __dirname, __filename, and require() shims at the top of the ESM bundle for CJS libraries like Express
    banner: {
      js: `import { createRequire as __bannerCrReq } from 'node:module';
import __bannerPath from 'node:path';
import __bannerUrl from 'node:url';

globalThis.require = __bannerCrReq(import.meta.url);
globalThis.__filename = __bannerUrl.fileURLToPath(import.meta.url);
globalThis.__dirname = __bannerPath.dirname(globalThis.__filename);
    `,
    },
  });
}

// Run the build and exit with code 1 if anything fails
buildAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
