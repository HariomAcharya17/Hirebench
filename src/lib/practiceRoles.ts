// Roles offered for mock interviews. Shared by the server and the role picker.

export interface PracticeRole {
  key: string;
  title: string;
  group: "Engineering" | "Data & AI" | "Design & Product" | "Infrastructure & Quality";
  blurb: string;
  skills: string[];
  niceToHave: string[];
  /** What the interviewer focuses on. Fed to the planner as the job description. */
  focus: string;
}

export const PRACTICE_ROLES: PracticeRole[] = [
  {
    key: "full-stack",
    title: "Full-Stack Developer",
    group: "Engineering",
    blurb: "Frontend, APIs, databases and how they fit together.",
    skills: ["JavaScript", "TypeScript", "React", "Node.js", "SQL", "REST APIs"],
    niceToHave: ["Next.js", "Docker", "Testing", "Authentication"],
    focus: "Builds features end to end: UI, API, data model and deployment. Expect questions on state management, API design, database schema and indexing, authentication, performance, and debugging across the stack.",
  },
  {
    key: "frontend",
    title: "Frontend Developer",
    group: "Engineering",
    blurb: "React, browser fundamentals, performance and accessibility.",
    skills: ["JavaScript", "TypeScript", "React", "HTML", "CSS"],
    niceToHave: ["Next.js", "Accessibility", "Testing", "Web performance"],
    focus: "Builds fast, accessible interfaces. Expect questions on the event loop, closures, rendering and re-renders, hooks, CSS layout, accessibility, Core Web Vitals, and component design.",
  },
  {
    key: "backend",
    title: "Backend Developer",
    group: "Engineering",
    blurb: "APIs, databases, caching, queues and reliability.",
    skills: ["Node.js", "SQL", "REST APIs", "Caching", "System design"],
    niceToHave: ["Docker", "Message queues", "Redis", "Microservices"],
    focus: "Designs reliable services. Expect questions on API design, SQL and indexing, transactions, caching, concurrency, rate limiting, queues, scaling and observability.",
  },
  {
    key: "java",
    title: "Java Developer",
    group: "Engineering",
    blurb: "Core Java, Spring Boot, JVM and data access.",
    skills: ["Java", "Spring Boot", "SQL", "REST APIs", "OOP"],
    niceToHave: ["Hibernate", "Microservices", "JUnit", "Kafka"],
    focus: "Builds services in Java. Expect questions on OOP and SOLID, collections, concurrency, the JVM and garbage collection, Spring Boot, JPA, and testing.",
  },
  {
    key: "python",
    title: "Python Developer",
    group: "Engineering",
    blurb: "Python internals, web frameworks and clean code.",
    skills: ["Python", "Django", "FastAPI", "SQL", "REST APIs"],
    niceToHave: ["Celery", "Pytest", "Async IO", "Docker"],
    focus: "Builds back ends and tools in Python. Expect questions on data structures, generators, decorators, the GIL and async, Django or FastAPI, ORMs, and testing.",
  },
  {
    key: "mobile",
    title: "Mobile App Developer",
    group: "Engineering",
    blurb: "Android, iOS or React Native apps.",
    skills: ["Kotlin", "Swift", "React Native", "Mobile UI", "REST APIs"],
    niceToHave: ["Flutter", "Offline storage", "Push notifications", "App performance"],
    focus: "Builds mobile apps. Expect questions on app lifecycle, state, navigation, offline data and sync, performance, battery and memory, and publishing.",
  },
  {
    key: "ai-ml",
    title: "AI / ML Engineer",
    group: "Data & AI",
    blurb: "Models, training, evaluation and LLM applications.",
    skills: ["Python", "Machine learning", "Deep learning", "PyTorch", "LLMs"],
    niceToHave: ["RAG", "MLOps", "Model evaluation", "Vector databases"],
    focus: "Builds and ships models. Expect questions on bias and variance, overfitting, metrics, feature engineering, neural networks, transformers, fine-tuning versus RAG, evaluation and deployment.",
  },
  {
    key: "data-science",
    title: "Data Scientist",
    group: "Data & AI",
    blurb: "Statistics, experiments and predictive models.",
    skills: ["Python", "Statistics", "Machine learning", "SQL", "Data analysis"],
    niceToHave: ["A/B testing", "Visualization", "Pandas", "Feature engineering"],
    focus: "Turns data into decisions. Expect questions on hypothesis testing, A/B tests, regression, classification metrics, data cleaning, and explaining results to non-technical people.",
  },
  {
    key: "data-analyst",
    title: "Data Analyst",
    group: "Data & AI",
    blurb: "SQL, dashboards and business insight.",
    skills: ["SQL", "Excel", "Data analysis", "Data visualization", "Statistics"],
    niceToHave: ["Power BI", "Tableau", "Python", "Business metrics"],
    focus: "Answers business questions with data. Expect questions on SQL joins and window functions, metrics definitions, dashboards, data quality, and presenting insights.",
  },
  {
    key: "data-engineer",
    title: "Data Engineer",
    group: "Data & AI",
    blurb: "Pipelines, warehouses and data modelling.",
    skills: ["SQL", "Python", "ETL", "Data modeling", "Data warehousing"],
    niceToHave: ["Spark", "Airflow", "Kafka", "dbt"],
    focus: "Builds reliable data pipelines. Expect questions on batch versus streaming, schema design, partitioning, idempotent jobs, data quality checks and orchestration.",
  },
  {
    key: "ui-ux",
    title: "UI / UX Designer",
    group: "Design & Product",
    blurb: "Research, interaction design and design systems.",
    skills: ["User research", "Wireframing", "Prototyping", "Figma", "Interaction design"],
    niceToHave: ["Design systems", "Usability testing", "Accessibility", "Visual design"],
    focus: "Designs usable products. Expect questions on the design process, user research methods, turning findings into design decisions, usability testing, accessibility, design systems, and walking through a portfolio case study.",
  },
  {
    key: "product-manager",
    title: "Product Manager",
    group: "Design & Product",
    blurb: "Prioritisation, metrics and working with teams.",
    skills: ["Product strategy", "Prioritization", "Product metrics", "User research", "Stakeholder management"],
    niceToHave: ["A/B testing", "Roadmapping", "SQL", "Agile"],
    focus: "Decides what to build and why. Expect product sense questions, prioritisation frameworks, defining success metrics, handling trade-offs and conflict, and launching features.",
  },
  {
    key: "devops",
    title: "DevOps / Cloud Engineer",
    group: "Infrastructure & Quality",
    blurb: "CI/CD, containers, cloud and monitoring.",
    skills: ["Linux", "Docker", "Kubernetes", "CI/CD", "AWS"],
    niceToHave: ["Terraform", "Monitoring", "Networking", "Bash"],
    focus: "Keeps systems deployable and reliable. Expect questions on CI/CD pipelines, containers, Kubernetes, infrastructure as code, networking basics, monitoring, incident response and cost.",
  },
  {
    key: "qa",
    title: "QA / Test Engineer",
    group: "Infrastructure & Quality",
    blurb: "Test strategy, automation and bug hunting.",
    skills: ["Test planning", "Test automation", "Selenium", "API testing", "Bug reporting"],
    niceToHave: ["Playwright", "Performance testing", "CI/CD", "SQL"],
    focus: "Makes sure software works. Expect questions on test design techniques, the test pyramid, automation frameworks, flaky tests, API testing, and writing a good bug report.",
  },
  {
    key: "cybersecurity",
    title: "Cybersecurity Analyst",
    group: "Infrastructure & Quality",
    blurb: "Threats, web security and incident response.",
    skills: ["Network security", "OWASP Top 10", "Incident response", "Linux", "Threat analysis"],
    niceToHave: ["SIEM", "Penetration testing", "Cloud security", "Cryptography"],
    focus: "Protects systems and data. Expect questions on common web vulnerabilities and fixes, authentication, encryption basics, network security, logs and alerts, and handling an incident.",
  },
];

export const PRACTICE_LEVELS = [
  { key: "intern", label: "Internship" },
  { key: "entry", label: "Fresher / entry level" },
  { key: "mid", label: "Mid level (2–5 years)" },
  { key: "senior", label: "Senior (5+ years)" },
] as const;

export const PRACTICE_LENGTHS = [
  { questions: 4, minutes: 12, label: "Quick", hint: "4 questions · about 12 minutes" },
  { questions: 6, minutes: 20, label: "Standard", hint: "6 questions · about 20 minutes" },
  { questions: 8, minutes: 30, label: "Full", hint: "8 questions · about 30 minutes" },
] as const;

export const roleByKey = (key: string) => PRACTICE_ROLES.find((r) => r.key === key);
