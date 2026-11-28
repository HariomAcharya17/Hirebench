// Creates or updates the database, then adds the first recruiter and sample jobs.
// Run with: npm run db:setup   (safe to run again; it never duplicates data)

import { randomBytes, scrypt } from "node:crypto";
import { eq } from "drizzle-orm";
import { connect } from "../src/db/connect";
import * as schema from "../src/db/schema";

// Same format as src/lib/server/password.ts
function hash(password: string): Promise<string> {
  const salt = randomBytes(16);
  return new Promise((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(`scrypt$${salt.toString("base64")}$${key.toString("base64")}`),
    ),
  );
}

const SAMPLE_JOBS: (typeof schema.jobs.$inferInsert)[] = [
  {
    slug: "frontend-engineer-react",
    title: "Frontend Engineer (React)",
    company: "Northwind Labs",
    location: "Bengaluru, India",
    workMode: "hybrid",
    level: "entry",
    salaryMin: 900000,
    salaryMax: 1400000,
    currency: "INR",
    summary: "Build fast, accessible interfaces for a product used by 2 million people.",
    description: `You'll join a small product team that ships every week. You'll turn designs into fast, accessible React components, work with the API team on data contracts, and own features from idea to release.

What you'll do
- Build and maintain features in React and TypeScript.
- Keep pages fast: measure, profile and fix.
- Write tests for the parts that matter.
- Review code and learn from reviews.

What we look for
- Projects or internships that show real React work.
- Solid JavaScript fundamentals: async code, the DOM, closures.
- Care for accessibility and detail.`,
    skills: ["React", "JavaScript", "TypeScript", "HTML", "CSS"],
    niceToHave: ["Next.js", "Testing", "Tailwind"],
    codingProblems: ["two-sum", "valid-parentheses"],
    status: "open",
  },
  {
    slug: "backend-engineer-node",
    title: "Backend Engineer (Node.js)",
    company: "Northwind Labs",
    location: "Remote, India",
    workMode: "remote",
    level: "mid",
    salaryMin: 1600000,
    salaryMax: 2600000,
    currency: "INR",
    summary: "Design reliable APIs and data pipelines that handle millions of requests a day.",
    description: `Our backend serves millions of requests a day. You'll design APIs, model data, and make the system faster and more reliable.

What you'll do
- Build REST APIs in Node.js and TypeScript.
- Model data in PostgreSQL and keep queries fast.
- Add monitoring, fix incidents, and write the post-mortem.

What we look for
- 2+ years building production backends.
- Strong SQL and an understanding of indexes and transactions.
- Comfort with Docker and CI/CD.`,
    skills: ["Node.js", "TypeScript", "PostgreSQL", "REST APIs", "Docker"],
    niceToHave: ["Redis", "AWS", "System design"],
    codingProblems: ["merge-intervals", "top-k-frequent"],
    screenThreshold: 65,
    status: "open",
  },
  {
    slug: "ml-engineer-intern",
    title: "Machine Learning Intern",
    company: "Lumen AI",
    location: "Pune, India",
    workMode: "onsite",
    level: "intern",
    salaryMin: 40000,
    salaryMax: 60000,
    currency: "INR",
    employmentType: "Internship (6 months)",
    summary: "Train, evaluate and ship models for document understanding.",
    description: `Work with our research team on document understanding models.

What you'll do
- Clean data and build evaluation sets.
- Train and fine-tune models in PyTorch.
- Write clear reports on what worked and what didn't.

What we look for
- Python and the basics of machine learning.
- A project where you trained and evaluated a model.
- Curiosity and honest reporting of results.`,
    skills: ["Python", "Machine learning", "Data analysis"],
    niceToHave: ["Deep learning", "LLMs", "SQL"],
    codingProblems: ["max-subarray", "longest-unique"],
    interviewQuestions: 5,
    status: "open",
  },
  {
    slug: "full-stack-engineer",
    title: "Full-Stack Engineer",
    company: "Cedar Health",
    location: "Hyderabad, India",
    workMode: "hybrid",
    level: "mid",
    salaryMin: 1800000,
    salaryMax: 3000000,
    currency: "INR",
    summary: "Ship patient-facing features end to end, from database to UI.",
    description: `Help patients book care in minutes. You'll own features across the stack.

What you'll do
- Build features in Next.js, Node.js and PostgreSQL.
- Work closely with design and clinical teams.
- Keep patient data safe and private.

What we look for
- 2+ years shipping full-stack features.
- React and Node.js in production.
- Care for security and privacy.`,
    skills: ["React", "Node.js", "PostgreSQL", "TypeScript"],
    niceToHave: ["Next.js", "AWS", "Testing"],
    codingProblems: ["product-except-self", "count-islands"],
    status: "open",
  },
];

async function main() {
  const { db, close } = await connect();
  // The migrator differs per driver; both read the same ./drizzle folder.
  if (process.env.DATABASE_URL?.startsWith("postgres")) {
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    await migrate(db as never, { migrationsFolder: "./drizzle" });
  } else {
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    await migrate(db as never, { migrationsFolder: "./drizzle" });
  }
  console.log("Database is up to date.");

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  let adminId: string | undefined;
  if (email) {
    const existing = await db.query.users.findFirst({ where: eq(schema.users.email, email) });
    if (existing) {
      adminId = existing.id;
      if (existing.role !== "admin") await db.update(schema.users).set({ role: "admin" }).where(eq(schema.users.id, existing.id));
      console.log(`Admin account exists: ${email}`);
    } else {
      let password = process.env.ADMIN_PASSWORD ?? "";
      let generated = false;
      if (password.length < 10) {
        password = randomBytes(12).toString("base64url");
        generated = true;
      }
      const [row] = await db
        .insert(schema.users)
        .values({ email, name: process.env.ADMIN_NAME || "Hiring Admin", passwordHash: await hash(password), role: "admin" })
        .returning();
      adminId = row!.id;
      console.log(`Created admin account: ${email}`);
      if (generated) console.log(`ADMIN_PASSWORD was missing or shorter than 10 characters. Generated password (shown once): ${password}`);
    }
  } else {
    console.log("Set ADMIN_EMAIL (and ADMIN_PASSWORD) in .env.local, then run this again to create the first recruiter account.");
  }

  for (const job of SAMPLE_JOBS) {
    const exists = await db.query.jobs.findFirst({ where: eq(schema.jobs.slug, job.slug) });
    if (!exists) await db.insert(schema.jobs).values({ ...job, createdBy: adminId ?? null });
  }
  console.log(`Sample jobs ready (${SAMPLE_JOBS.length}).`);
  await close();
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
