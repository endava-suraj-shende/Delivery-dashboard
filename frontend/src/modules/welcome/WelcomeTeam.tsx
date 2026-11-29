import { useRef, useState } from 'react'
import { ArrowLeft, Check, ChevronRight, Mail, Quote, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Team behind the product. Add a member here and the directory renders it. */
export type Member = {
  name: string; role: string; group: 'Leadership' | 'Product lead' | 'Core team'
  quote: string; bio: string; impact: string; skills: string[]; email: string; initials: string; tone: string
  expertise: { label: string; items: string[] }[]; highlights: string[]
}

export const TEAM: Member[] = [
  { name: 'Gangadhar Ambati', role: 'Delivery Manager', group: 'Leadership', initials: 'GA', tone: 'from-blue-600 via-indigo-500 to-violet-500', email: 'Gangadhar.Ambati@endava.com',
    quote: 'Great delivery is not about knowing everything - it is about knowing early, and having the courage to act on it.',
    bio: 'Gangadhar set the vision for a delivery-intelligence platform built for technology-services teams and kept it anchored to what directors and clients actually need: fewer surprises, honest dates and a status that can be verified. His sponsorship turned an idea into a product.',
    impact: 'Direction, sponsorship and continuous support from the first sketch to the product you see today.', skills: ['Delivery management', 'Programme governance', 'Client engagement', 'Agile at scale', 'Product vision'],
    expertise: [
      { label: 'Delivery management', items: ['Multi-team, multi-client programme delivery', 'Agile, Scrum, Kanban and SAFe at scale', 'Release planning, roadmaps and milestone tracking', 'Risk, issue and dependency management (RAID)', 'Scope, change and commercial governance'] },
      { label: 'Governance & finance', items: ['Budget, burn and margin management', 'Resource and capacity planning', 'SLAs, KPIs and delivery metrics (DORA, flow)', 'Steering committees and executive reporting'] },
      { label: 'Leadership', items: ['Client relationship and expectation management', 'Stakeholder communication and escalation', 'Team coaching, growth and performance', 'Vendor and partner management', 'Jira / Confluence delivery tooling'] },
    ],
    highlights: ['Framed the problem this product solves: one accountable view across many clients and Jiras', 'Championed honest, probability-based dates over promised dates', 'Sponsored the team and removed blockers from idea to working product'] },

  { name: 'Suraj Shende', role: 'Product owner, architect, full-stack and AI engineer', group: 'Product lead', initials: 'SS', tone: 'from-violet-600 via-fuchsia-500 to-pink-500', email: 'Suraj-Gopal.Shende@endava.com',
    quote: 'I do not build dashboards. I build the moment a delivery leader stops guessing - where every number can be traced, every date can be defended, and the AI earns trust by showing its work.',
    bio: 'Suraj conceived Delivery AI Intelligence and carried it end to end: problem framing and UX, the system architecture, the data and analytics engine, the React frontend, the machine-learning risk model, Monte-Carlo forecasting, Pulse AI and its security guardrails. He owns the roadmap, the demo and the competitive positioning - and holds the whole product to one rule: no invented numbers.',
    impact: 'Multi-Jira read-only ingestion, the analytics engine, portfolio health, commitments with probability, forecasting, Pulse AI and the guardrails - designed, built and shipped.', skills: ['Product design', 'Solution architecture', 'Data engineering', 'Python / FastAPI', 'React / TypeScript', 'AI & ML', 'Cloud & DevOps', 'Security'],
    expertise: [
      { label: 'Backend & APIs', items: ['Python 3.12, FastAPI, Pydantic, SQLAlchemy, Alembic', 'Async I/O, background jobs, rate limiting', 'REST and OpenAPI design, versioning, webhooks', 'Node.js / TypeScript services', 'Jira Cloud REST and Atlassian integrations, multi-site'] },
      { label: 'Data engineering', items: ['Pandas / NumPy / Polars analytics pipelines', 'ETL / ELT, incremental sync and change capture', 'PostgreSQL, SQLite, MySQL; indexing and query tuning', 'Redis caching, queues and pub/sub', 'Parquet / Arrow, data modelling, data quality checks', 'Airflow / Prefect-style orchestration'] },
      { label: 'AI & machine learning', items: ['Logistic and tree-based risk models (scikit-learn, XGBoost)', 'Monte-Carlo / bootstrap forecasting and calibration', 'Anomaly detection on time series', 'LLM integration: OpenAI, Azure OpenAI, local models', 'RAG, embeddings and vector search, agentic workflows', 'Prompt safety, guardrails and grounded answers'] },
      { label: 'Frontend', items: ['React 19, TypeScript, Vite, TanStack Query', 'Tailwind CSS, shadcn/ui, Radix, Recharts / D3', 'Design systems, accessibility, motion', 'Playwright and Vitest testing'] },
      { label: 'Cloud, DevOps & security', items: ['Docker, Kubernetes, GitHub Actions CI/CD', 'Azure and AWS services; Terraform basics', 'Observability: OpenTelemetry, structured logging, metrics', 'OIDC / OAuth2 SSO, RBAC, audit logging, CSRF, Argon2id', 'Secret management, encryption at rest, prompt-injection defence'] },
    ],
    highlights: ['Designed and shipped the complete product: ingestion, engine, API, UI, AI and demo', 'Built the forecast and commitment-probability engine (10,000 simulated futures per answer)', 'Authored the competitive strategy and the AI trust model (no invented numbers)'] },

  { name: 'Nikhil Bankar', role: 'AI and machine-learning consultant', group: 'Core team', initials: 'NB', tone: 'from-fuchsia-600 via-pink-500 to-rose-500', email: 'Nikhil.Bankar@endava.com',
    quote: 'The best model is the one a delivery manager can argue with - and still trust.',
    bio: 'Nikhil shaped the intelligence layer: scoring slip-risk from a team\'s own history, detecting early warnings against each series\' own normal, and keeping the language model grounded so it explains computed results instead of inventing them. His guidance is why the AI here is auditable by design.',
    impact: 'Risk model design, anomaly detection approach and the trust-first architecture behind Pulse AI.', skills: ['Data science', 'Machine learning', 'Generative AI', 'RAG', 'Agentic AI', 'MLOps'],
    expertise: [
      { label: 'Data science & ML', items: ['Supervised learning, classification and calibration', 'Feature engineering on ticket and event histories', 'Time-series forecasting and anomaly detection', 'Statistics, A/B testing and experiment design', 'Python, scikit-learn, XGBoost, PyTorch, Pandas'] },
      { label: 'Generative & agentic AI', items: ['LLM application design (OpenAI, Azure OpenAI, open-weights models)', 'RAG: chunking, embeddings, vector databases (FAISS, pgvector, Pinecone)', 'Agentic AI: tool use, planning, multi-agent orchestration (LangChain, LangGraph)', 'Prompt engineering, evaluation and guardrails', 'Explainability and responsible-AI practice'] },
      { label: 'MLOps & delivery', items: ['Model evaluation, monitoring and drift detection', 'MLflow, experiment tracking, reproducible pipelines', 'Deploying models as services (FastAPI, Docker)', 'Data governance and privacy-aware ML'] },
    ],
    highlights: ['Shaped the slip-risk model so every score comes with its contributing factors', 'Defined early-warning detection against each series\' own baseline', 'Set the principle that the AI explains computed results and never generates figures'] },

  { name: 'Krushnat Mangore', role: 'Development lead - Product design and architecture', group: 'Core team', initials: 'KM', tone: 'from-blue-600 via-sky-500 to-cyan-500', email: 'Krushnat.Mangore@endava.com',
    quote: 'Design the product so the right thing is the easy thing - for the user and for the next engineer.',
    bio: 'Krushnat guided the product design and solution architecture: how data sources, the analytics engine, the API layer and the frontend fit together so a number means the same thing on every page and in every answer. His decisions on service boundaries and caching are why the product stays fast as boards are added.',
    impact: 'Product design direction, architecture, service boundaries and the integration between engine, API and UI.', skills: ['Product design', 'Solution architecture', '.NET / C#', 'Python', 'API design', 'Cloud'],
    expertise: [
      { label: 'Architecture & design', items: ['Service boundaries, modular and clean architecture', 'Domain modelling, CQRS and event-driven patterns', 'API design, versioning and contracts (REST, gRPC)', 'Caching, performance and scalability (Redis, CDN)', 'Data modelling, migrations and multi-tenancy'] },
      { label: '.NET & backend', items: ['.NET 8 / C#, ASP.NET Core Web API, Entity Framework Core', 'Python / FastAPI services', 'SQL Server, PostgreSQL; query tuning', 'Messaging: Azure Service Bus, RabbitMQ', 'Unit and integration testing (xUnit, pytest)'] },
      { label: 'Cloud & leadership', items: ['Azure: App Service, Functions, AKS, Key Vault', 'CI/CD with Azure DevOps and GitHub Actions', 'Code review, standards and engineering mentoring', 'Product design reviews and technical road-mapping'] },
    ],
    highlights: ['Guided the product design so each role gets one coherent first screen', 'Defined how engine, API and UI fit together - one meaning per number everywhere', 'Steered caching and service boundaries that keep the product fast as boards grow'] },

  { name: 'Sayli Gumte', role: 'Automation QA lead', group: 'Core team', initials: 'SG', tone: 'from-emerald-600 via-teal-500 to-cyan-500', email: 'Sayli-Sheetalnath.Gumte@endava.com',
    quote: 'Quality is not a phase at the end - it is the reason a release can be trusted at all.',
    bio: 'Sayli built the end-to-end automation that keeps every release honest - sign-in, portfolio, engagements, AI Insights, reports and the assistant - and drove the performance work that made the product fast on real data. Her suite is what lets the team ship with confidence.',
    impact: 'Playwright end-to-end suite, API test coverage and performance improvements across the product.', skills: ['Java automation', 'Selenium', 'Playwright', 'API testing', 'Performance testing', 'CI/CD'],
    expertise: [
      { label: 'Java test automation', items: ['Java, Selenium WebDriver, TestNG / JUnit', 'Cucumber BDD, Page Object Model frameworks', 'Rest Assured API automation', 'Maven / Gradle, Allure and Extent reporting', 'Appium mobile automation'] },
      { label: 'Modern web & API automation', items: ['Playwright (TypeScript) end-to-end suites', 'Cypress, Postman / Newman collections', 'pytest and FastAPI TestClient API tests', 'Contract and schema testing', 'Test data strategy and synthetic workspaces'] },
      { label: 'Performance & quality engineering', items: ['JMeter, k6 and Gatling load testing', 'Performance profiling and bottleneck analysis', 'CI/CD pipelines (Jenkins, GitHub Actions), flake control', 'Risk-based test design, accessibility and cross-browser checks', 'Release readiness, quality metrics and reporting'] },
    ],
    highlights: ['Built the end-to-end suite covering sign-in, portfolio, engagements, AI Insights, reports and the assistant', 'Drove performance improvements that made the product fast on real data volumes', 'Made every release verifiable - the reason the team can ship with confidence'] },

  { name: 'Prathamesh Sonawane', role: 'Frontend design lead', group: 'Core team', initials: 'PS', tone: 'from-indigo-600 via-violet-500 to-purple-500', email: 'Prathamesh.Sonawane@endava.com',
    quote: 'A dense dashboard should feel calm. Clarity is a feature.',
    bio: 'Prathamesh guided the frontend architecture and design system - component structure, state and data-fetching patterns, and the UX standards that make a data-heavy delivery dashboard readable at a glance. The role-based page structure and consistent visual language carry his influence.',
    impact: 'Frontend architecture, design language, role-based navigation and the UX standards used across the product.', skills: ['React', 'Angular', 'TypeScript', 'Design systems', 'UX / UI', 'Accessibility'],
    expertise: [
      { label: 'Frontend engineering', items: ['React 18/19, Next.js, Angular, TypeScript', 'State management: TanStack Query, Redux Toolkit, Zustand, NgRx', 'Micro-frontends and module federation', 'Vite / Webpack, performance budgets, Core Web Vitals', 'Testing: Playwright, Jest / Vitest, Testing Library'] },
      { label: 'Design systems & UX', items: ['Design tokens, Tailwind CSS, shadcn/ui, Material, Storybook', 'Figma to code, component libraries and documentation', 'Information hierarchy and data visualisation (Recharts, D3)', 'Accessibility (WCAG 2.2) and keyboard support', 'Motion design and micro-interactions'] },
      { label: 'Platform', items: ['REST / GraphQL integration, auth flows (OIDC)', 'CI/CD for frontends, feature flags', 'Monitoring: Sentry, web analytics'] },
    ],
    highlights: ['Guided the frontend architecture and the role-based page structure', 'Set the UX standards that keep a data-heavy dashboard readable at a glance', 'Shaped the consistent visual language used across every module'] },

  { name: 'Tejas Shinde', role: 'Software developer', group: 'Core team', initials: 'TS', tone: 'from-amber-500 via-orange-500 to-red-500', email: 'TejasMahendra.Shinde@endava.com',
    quote: 'Good code is the quiet part of a great product - nobody notices it, everybody relies on it.',
    bio: 'Tejas worked hands-on across backend and frontend features - building screens, endpoints and the plumbing between them, and turning design decisions into working, tested code. His contributions run through the delivery, people and reporting modules.',
    impact: 'Feature development across delivery, people and reporting; endpoints, screens and integration.', skills: ['Java', 'Spring Boot', 'Python', 'React', 'REST APIs', 'SQL'],
    expertise: [
      { label: 'Java & backend', items: ['Java 17/21, Spring Boot, Spring Data JPA, Hibernate', 'Microservices, REST APIs and OpenAPI', 'Python / FastAPI endpoints', 'SQL: PostgreSQL, MySQL; JPA tuning', 'Kafka / RabbitMQ messaging basics'] },
      { label: 'Frontend & integration', items: ['React + TypeScript screens and forms', 'REST integration, error handling and loading states', 'Tailwind CSS, responsive layouts'] },
      { label: 'Practices', items: ['JUnit, Mockito, pytest; integration testing', 'Git workflow, code review, clean code', 'Docker, CI/CD pipelines', 'Agile delivery'] },
    ],
    highlights: ['Delivered features across the delivery, people and reporting modules', 'Turned design decisions into working, tested endpoints and screens', 'Kept the plumbing between backend and frontend reliable'] },

  { name: 'Sakshi Moholkar', role: 'Software developer', group: 'Core team', initials: 'SM', tone: 'from-rose-500 via-pink-500 to-fuchsia-500', email: 'SakshiSantosh.Moholkar@endava.com',
    quote: 'The small details are the product - that is where users decide whether to trust it.',
    bio: 'Sakshi contributed across the product - UI components, data handling and fixes - with an eye for detail that shows in the small interactions users notice every day. Her work is part of why the product feels finished rather than merely functional.',
    impact: 'Feature development, UI polish and defect resolution across the frontend and backend.', skills: ['.NET / C#', 'React', 'TypeScript', 'Python', 'SQL', 'UI polish'],
    expertise: [
      { label: '.NET & backend', items: ['.NET 6/8, C#, ASP.NET Core Web API', 'Entity Framework Core, LINQ', 'SQL Server, PostgreSQL', 'Python backend fixes and data handling', 'Unit testing with xUnit / NUnit'] },
      { label: 'Frontend', items: ['React + TypeScript components', 'Responsive layout and styling (Tailwind, CSS)', 'Forms, validation and accessibility details', 'Debugging and cross-browser fixes'] },
      { label: 'Practices', items: ['Attention to UI detail and consistency', 'Testing and verification', 'Git, code review and collaboration', 'Azure DevOps / GitHub, Agile delivery'] },
    ],
    highlights: ['Contributed UI components and data handling across the product', 'Polished the small interactions users notice every day', 'Resolved defects quickly so the product feels finished, not just functional'] },
]

/** 3D tilt card used for the team grid. */
function Tilt3D({ children, className, onClick, label }: { children: React.ReactNode; className?: string; onClick: () => void; label: string }) {
  const ref = useRef<HTMLButtonElement>(null)
  const onMove = (e: React.MouseEvent) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    el.style.transform = `perspective(900px) rotateY(${x * 16}deg) rotateX(${-y * 16}deg) translateY(-6px) scale(1.02)`
    el.style.setProperty('--mx', `${(x + 0.5) * 100}%`)
    el.style.setProperty('--my', `${(y + 0.5) * 100}%`)
  }
  const reset = () => { if (ref.current) ref.current.style.transform = '' }
  return (
    <button ref={ref} type="button" onClick={onClick} onMouseMove={onMove} onMouseLeave={reset} aria-label={`Open profile: ${label}`}
      className={cn('wl-team-card group relative flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 text-left shadow-sm transition-[transform,box-shadow] duration-200 ease-out hover:shadow-2xl hover:shadow-indigo-500/15', className)}>
      {children}
    </button>
  )
}

export function TeamDirectory() {
  const [open, setOpen] = useState<number | null>(null)
  if (open !== null) {
    const m = TEAM[open]
    return (
      <div className="mt-2">
        <button type="button" onClick={() => setOpen(null)} className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition hover:border-indigo-400 hover:text-indigo-700"><ArrowLeft className="h-3.5 w-3.5" /> All people</button>
        <Profile m={m} />
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">Next:</span>
          {TEAM.map((t, k) => k !== open && (
            <button key={t.name} type="button" onClick={() => setOpen(k)} title={t.name} className={cn('flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br text-[11px] font-bold text-white shadow transition hover:scale-110', t.tone)}>{t.initials}</button>
          ))}
        </div>
      </div>
    )
  }
  return (
    <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
      {TEAM.map((t, k) => (
        <Tilt3D key={t.name} label={t.name} onClick={() => setOpen(k)} className={cn('animate-in fade-in-0 zoom-in-95 fill-mode-backwards duration-500', t.group !== 'Core team' ? 'sm:col-span-2 lg:col-span-3' : 'lg:col-span-2')}>
          <span className={cn('absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r', t.tone)} />
          <span className={cn('absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br opacity-10 blur-2xl transition group-hover:opacity-25', t.tone)} />
          <div className="relative flex items-start gap-4" style={{ transform: 'translateZ(30px)' }}>
            <span className={cn('flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-lg font-bold text-white shadow-lg', t.tone)}>{t.initials}</span>
            <span className="min-w-0">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">{t.group}</span>
              <span className="block text-base font-semibold leading-tight tracking-tight text-slate-900">{t.name}</span>
              <span title={t.role} className={cn('mt-0.5 block truncate bg-gradient-to-r bg-clip-text text-xs font-semibold text-transparent', t.tone)}>{t.role}</span>
            </span>
          </div>
          <p className="relative mt-4 font-serif text-[15px] italic leading-7 text-slate-700" style={{ transform: 'translateZ(20px)' }}>"{t.quote}"</p>
          <span className="relative mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 transition group-hover:gap-2">Show more <ChevronRight className="h-3.5 w-3.5" /></span>
        </Tilt3D>
      ))}
    </div>
  )
}

function Profile({ m }: { m: Member }) {
  return (
      <article key={m.name} className="wl-card relative overflow-hidden rounded-3xl animate-in fade-in-0 slide-in-from-bottom-2 duration-400">
        <div className={cn('h-28 bg-gradient-to-br', m.tone)}>
          <div className="h-full w-full bg-[radial-gradient(circle_at_80%_20%,rgba(255,255,255,0.35),transparent_45%)]" />
        </div>
        <div className="px-6 pb-6 md:px-8 md:pb-8">
          <div className="-mt-12 flex flex-wrap items-end justify-between gap-4">
            <span className={cn('flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br text-3xl font-bold text-white shadow-xl ring-4 ring-white', m.tone)}>{m.initials}</span>
            <a href={`mailto:${m.email}`} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-sm transition hover:border-indigo-400 hover:text-indigo-700"><Mail className="h-3.5 w-3.5" /> {m.email}</a>
          </div>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">{m.group}</p>
          <h3 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">{m.name}</h3>
          <p className={cn('mt-1 bg-gradient-to-r bg-clip-text text-sm font-semibold text-transparent', m.tone)}>{m.role}</p>

          <blockquote className="relative mt-6 rounded-2xl border border-slate-200 bg-slate-50 px-6 py-5">
            <Quote className="absolute -left-3 -top-3 h-7 w-7 rounded-full bg-white p-1.5 text-indigo-500 shadow" aria-hidden />
            <p className="font-serif text-lg italic leading-8 text-slate-800">"{m.quote}"</p>
          </blockquote>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_1fr]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">About</p>
              <p className="mt-2 text-[15px] leading-7 text-slate-700">{m.bio}</p>
              <div className="mt-5 flex items-start gap-3 rounded-2xl bg-gradient-to-r from-indigo-50 to-violet-50 px-4 py-3">
                <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-violet-600 shadow-sm"><Sparkles className="h-4 w-4" /></span>
                <p className="text-sm leading-6 text-slate-700"><span className="font-semibold text-slate-900">Contribution. </span>{m.impact}</p>
              </div>
              <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">Highlights</p>
              <ul className="mt-2 space-y-2">
                {m.highlights.map((h) => <li key={h} className="flex items-start gap-3 text-sm leading-6 text-slate-700"><span className={cn('mt-2 h-2 w-2 shrink-0 rounded-full bg-gradient-to-br', m.tone)} />{h}</li>)}
              </ul>
            </div>
            <aside className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">Technical expertise</p>
              <div className="mt-3 space-y-4">
                {m.expertise.map((g) => (
                  <div key={g.label}>
                    <p className={cn('bg-gradient-to-r bg-clip-text text-xs font-semibold uppercase tracking-wide text-transparent', m.tone)}>{g.label}</p>
                    <ul className="mt-1.5 space-y-1">
                      {g.items.map((it) => <li key={it} className="flex items-start gap-2 text-sm leading-6 text-slate-700"><Check className="mt-1.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />{it}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">Skills</p>
              <div className="mt-2 flex flex-wrap gap-1.5">{m.skills.map((sk) => <span key={sk} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 shadow-sm">{sk}</span>)}</div>
            </aside>
          </div>
        </div>
      </article>
  )
}
