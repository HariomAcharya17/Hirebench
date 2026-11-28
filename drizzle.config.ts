import { defineConfig } from "drizzle-kit";

// Migrations are plain Postgres SQL, used for both PGlite (local) and Supabase.
export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
});
