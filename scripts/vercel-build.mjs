// Production build for Vercel (or any host with a PostgreSQL database).
// - Derives a PostgreSQL schema from prisma/schema.prisma (the single source of
//   truth, SQLite for local dev), so the two never drift apart.
// - Syncs the database tables, generates the Prisma client, optionally seeds the
//   synthetic demo data once, then runs `next build`.
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const run = (cmd) => {
  console.log(`\n$ ${cmd}`);
  execSync(cmd, { stdio: "inherit" });
};

if (!process.env.DATABASE_URL?.startsWith("postgres")) {
  console.error("DATABASE_URL must be a PostgreSQL connection string (postgres://… or postgresql://…).");
  process.exit(1);
}
if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
  console.error("AUTH_SECRET must be set to a random string of at least 32 characters.");
  process.exit(1);
}

let schema = readFileSync("prisma/schema.prisma", "utf8").replace('provider = "sqlite"', 'provider = "postgresql"');
// Neon's Vercel integration also provides a direct (non-pooled) URL; Prisma uses
// it for schema changes, while the app runs through the pooled DATABASE_URL.
if (process.env.DATABASE_URL_UNPOOLED) {
  schema = schema.replace('url      = env("DATABASE_URL")', 'url       = env("DATABASE_URL")\n  directUrl = env("DATABASE_URL_UNPOOLED")');
}
mkdirSync("prisma/postgres", { recursive: true });
writeFileSync("prisma/postgres/schema.prisma", schema);
const S = "--schema prisma/postgres/schema.prisma";

// db push creates/updates tables to match the schema. It refuses changes that
// would lose data, so a bad schema change fails the build instead of dropping data.
run(`npx prisma db push ${S} --skip-generate`);
run(`npx prisma generate ${S}`);
if (process.env.SEED_DEMO_DATA === "true") run("npx tsx prisma/seed.ts --if-missing");
run("npx next build");
