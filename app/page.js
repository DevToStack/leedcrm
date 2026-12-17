import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  KanbanSquare,
  Layers,
  Shield,
  Sparkles,
  Star,
  Tag,
  Users,
  Zap,
  Clock,
  TrendingUp,
  MousePointerClick,
} from "lucide-react";
import { HeroDemo } from "@/components/landing/HeroDemo";
import { AnimatedCounter } from "@/components/landing/AnimatedCounter";
import { Suspense } from "react";
import CopyrightYear from "@/components/CopyrightYear";

/* ──────────────────────────────────────────────────────────────
   Landing page
   ────────────────────────────────────────────────────────────── */
export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900 antialiased selection:bg-indigo-100 selection:text-indigo-900">
      <Nav />
      <Hero />
      <ProofBar />
      <Features />
      <DeepDive />
      <Pricing />
      <FAQ />
      <FinalCta />
      <Footer />
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   Nav
   ────────────────────────────────────────────────────────────── */
function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/60 bg-white/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="group flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 shadow-sm shadow-indigo-500/30 transition-transform group-hover:scale-105">
            <Layers className="h-4 w-4 text-white" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-900">
            Pipeline
          </span>
        </Link>

        <nav className="hidden items-center gap-8 text-sm md:flex">
          <a
            href="#features"
            className="relative text-slate-600 transition-colors hover:text-slate-900"
          >
            Features
          </a>
          <a
            href="#how-it-works"
            className="relative text-slate-600 transition-colors hover:text-slate-900"
          >
            How it works
          </a>
          <a
            href="#pricing"
            className="relative text-slate-600 transition-colors hover:text-slate-900"
          >
            Pricing
          </a>
          <a
            href="#faq"
            className="relative text-slate-600 transition-colors hover:text-slate-900"
          >
            FAQ
          </a>
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="hidden rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 sm:inline-block"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-slate-800 hover:shadow-md active:scale-[0.98]"
          >
            Start free
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </header>
  );
}

/* ──────────────────────────────────────────────────────────────
   Hero
   ────────────────────────────────────────────────────────────── */
function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* Gradient glow */}
      <div className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2">
        <div className="h-[640px] w-[1000px] rounded-full bg-gradient-to-b from-indigo-100 via-violet-50 to-transparent blur-3xl" />
      </div>
      {/* Grid */}
      <div className="pointer-events-none absolute inset-0 [background-image:linear-gradient(to_right,rgba(15,23,42,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.035)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_70%)]" />

      <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 sm:pt-24 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          {/* Eyebrow badge */}
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-3 py-1 text-xs font-medium text-slate-700 shadow-sm backdrop-blur">
            <span className="flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-1.5 w-1.5 animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
            </span>
            Live — 2,300+ teams use Pipeline
          </div>

          <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-6xl">
            The CRM your reps
            <span className="block bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">
              actually use
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            No 40-tab navigation. No admin setup hell. Just a
            pipeline board your team opens on their own — and
            updates without being asked.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/register"
              className="group inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 text-sm font-semibold text-white shadow-lg shadow-slate-900/10 transition-all hover:bg-slate-800 hover:shadow-xl active:scale-[0.98]"
            >
              Start free — no card
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="#how-it-works"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:bg-slate-50"
            >
              See how it works
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <p className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3 text-emerald-500" />
              Free forever plan
            </span>
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3 text-emerald-500" />
              Set up in 5 minutes
            </span>
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3 text-emerald-500" />
              Cancel anytime
            </span>
          </p>
        </div>

        {/* Interactive demo — the star of the page */}
        <div className="relative mx-auto mt-16 max-w-5xl">
          <div className="absolute -inset-4 rounded-3xl bg-gradient-to-b from-indigo-200/40 to-transparent blur-2xl" />
          <HeroDemo />
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          <MousePointerClick className="mr-1 inline h-3 w-3" />
          Drag a card between columns — it&apos;s live
        </p>
      </div>
    </section>
  );
}

/* ──────────────────────────────────────────────────────────────
   Proof bar — animated stats
   ────────────────────────────────────────────────────────────── */
function ProofBar() {
  return (
    <section className="border-y border-slate-200/70 bg-slate-50/50 py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          <Stat value={2300} suffix="+" label="Teams on Pipeline" />
          <Stat value={48} prefix="$" suffix="M+" label="Pipeline tracked" />
          <Stat value={99.9} suffix="%" label="Uptime" decimals={1} />
          <Stat value={4.9} suffix="/5" label="Customer rating" decimals={1} />
        </div>
      </div>
    </section>
  );
}

function Stat({ value, prefix = "", suffix = "", label, decimals = 0 }) {
  return (
    <div className="text-center">
      <p className="bg-gradient-to-br from-slate-900 to-slate-500 bg-clip-text text-3xl font-bold tracking-tight text-transparent sm:text-4xl">
        <AnimatedCounter value={value} prefix={prefix} suffix={suffix} decimals={decimals} />
      </p>
      <p className="mt-2 text-xs text-slate-500 sm:text-sm">{label}</p>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   Features — bento grid
   ────────────────────────────────────────────────────────────── */
function Features() {
  return (
    <section id="features" className="relative py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-indigo-600">
            Features
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Everything you need. Nothing you don&apos;t.
          </h2>
          <p className="mt-4 text-base text-slate-600">
            Built around the one thing that matters: moving deals
            forward. Every feature earns its place.
          </p>
        </div>

        {/* Bento grid */}
        <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* Big card — pipeline */}
          <div className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-indigo-50 via-violet-50 to-fuchsia-50 p-6 shadow-[0_1px_0_0_rgba(15,23,42,0.03)] transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_24px_-16px_rgba(15,23,42,0.18)] sm:col-span-2 lg:row-span-2">
            <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-indigo-200/40 blur-2xl" />
            <div className="relative">
              <div className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/30">
                <KanbanSquare className="h-5 w-5 text-white" strokeWidth={2} />
              </div>
              <h3 className="text-xl font-semibold text-slate-900">
                A pipeline you actually look at
              </h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                Drag leads between stages. See totals update
                live. Customize stages to match your process —
                not the other way around.
              </p>

              {/* Mini board preview */}
              <div className="mt-6 grid grid-cols-3 gap-2">
                {[
                  { stage: "New", count: 8, color: "bg-sky-500" },
                  { stage: "Qualified", count: 5, color: "bg-violet-500" },
                  { stage: "Won", count: 3, color: "bg-emerald-500" },
                ].map((c) => (
                  <div
                    key={c.stage}
                    className="rounded-lg border border-white/60 bg-white/70 p-2 backdrop-blur"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className={`h-1.5 w-1.5 rounded-full ${c.color}`} />
                      <span className="text-[10px] font-semibold text-slate-900">
                        {c.stage}
                      </span>
                      <span className="ml-auto rounded-full bg-slate-100 px-1 text-[9px] text-slate-500">
                        {c.count}
                      </span>
                    </div>
                    <div className="mt-1.5 space-y-1">
                      {[1, 2].map((i) => (
                        <div key={i} className="h-1.5 rounded bg-slate-200/70" />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Small cards */}
          <FeatureCard
            icon={Users}
            title="Leads, organized"
            body="Full timeline per lead — calls, emails, notes, tasks, files. Search and filter anything."
            accent="from-violet-500 to-fuchsia-600"
          />
          <FeatureCard
            icon={CheckCircle2}
            title="Follow-ups that don't slip"
            body="Tasks with due dates, overdue alerts, and a single inbox for what needs attention today."
            accent="from-emerald-500 to-teal-600"
          />
          <FeatureCard
            icon={BarChart3}
            title="Reports without spreadsheets"
            body="Agent performance, source ROI, conversion by stage. All the numbers, zero setup."
            accent="from-amber-500 to-orange-600"
          />
          <FeatureCard
            icon={Tag}
            title="Tags for everything"
            body="Color-coded labels for priority, segments, campaigns. Filter leads by any combination."
            accent="from-rose-500 to-pink-600"
          />
          <FeatureCard
            icon={Shield}
            title="Multi-tenant by design"
            body="Every business gets its own workspace. Role-based access for owners, admins, and agents."
            accent="from-sky-500 to-cyan-600"
          />
        </div>
      </div>
    </section>
  );
}

function FeatureCard({ icon: Icon, title, body, accent }) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_0_0_rgba(15,23,42,0.03)] transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_8px_24px_-16px_rgba(15,23,42,0.18)]">
      <div
        className={`mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${accent} shadow-lg shadow-slate-900/10`}
      >
        <Icon className="h-4 w-4 text-white" strokeWidth={2} />
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{body}</p>
    </div>
    )
}

/* ──────────────────────────────────────────────────────────────
   Deep dive — how it works (3 steps)
   ────────────────────────────────────────────────────────────── */
function DeepDive() {
  const steps = [
    {
      n: "01",
      title: "Import your leads",
      body: "CSV upload or manual entry. Map columns once, import in seconds.",
      icon: Users,
    },
    {
      n: "02",
      title: "Move deals through stages",
      body: "Drag leads across your pipeline. Totals update instantly.",
      icon: KanbanSquare,
    },
    {
      n: "03",
      title: "Close and report",
      body: "Won deals show up in reports. Your team knows what's working.",
      icon: TrendingUp,
    },
  ];

  return (
    <section
      id="how-it-works"
      className="relative border-y border-slate-200/70 bg-gradient-to-b from-slate-50/60 to-white py-24 sm:py-32"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-violet-600">
            How it works
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            From cold list to closed deal
          </h2>
          <p className="mt-4 text-base text-slate-600">
            Three steps. Five minutes. No onboarding calls.
          </p>
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {steps.map((step, i) => {
            const Icon = step.icon;
            return (
              <div key={step.n} className="relative">
                {/* Connector line */}
                {i < steps.length - 1 && (
                  <div className="absolute left-1/2 top-12 hidden h-px w-full bg-gradient-to-r from-slate-200 to-transparent md:block" />
                )}

                <div className="relative flex flex-col items-center text-center">
                  <div className="relative">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-lg shadow-slate-900/5">
                      <Icon className="h-6 w-6 text-indigo-600" strokeWidth={1.8} />
                    </div>
                    <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-[10px] font-bold text-white">
                      {step.n}
                    </span>
                  </div>
                  <h3 className="mt-6 text-base font-semibold text-slate-900">
                    {step.title}
                  </h3>
                  <p className="mt-2 max-w-xs text-sm text-slate-600">
                    {step.body}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* CTA */}
        <div className="mt-16 text-center">
          <Link
            href="/register"
            className="group inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Try it yourself — no signup needed
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ──────────────────────────────────────────────────────────────
   Pricing with toggle
   ────────────────────────────────────────────────────────────── */
/* ──────────────────────────────────────────────────────────────
Pricing
────────────────────────────────────────────────────────────── */
function Pricing() {
  return (
    <section id="pricing" className="relative py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-amber-600">
            Pricing
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Start free. Upgrade when it clicks.
          </h2>
          <p className="mt-4 text-base text-slate-600">
            Flat pricing per workspace. No per-seat surprises.
            Cancel anytime.
          </p>
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {PLANS.map((plan) => (
            <PlanCard key={plan.name} plan={plan} />
          ))}
        </div>

        <p className="mt-10 text-center text-xs text-slate-500">
          Every plan includes a 1-owner workspace. Seats shown are the
          agents you can add on top of the owner. Prices in INR,
          billed monthly.
        </p>
      </div>
    </section>
  );
}

const PLANS = [
  {
    name: "Free",
    price: "₹0",
    period: "forever",
    description: "Get started with the essentials.",
    features: [
      "1 owner + 1 agent",
      "100 leads",
      "1 pipeline",
      "Basic lead management",
      "Custom tags",
      "Basic task assignments",
      "Activity records & notes",
      "Basic search & filtering",
    ],
    cta: "Start free",
    highlighted: false,
  },
  {
    name: "Starter",
    price: "₹199",
    period: "per month",
    description: "For small teams getting organized.",
    features: [
      "1 owner + 2 agents",
      "1,000 leads",
      "2 pipelines with stages",
      "Drag & drop progression",
      "Task management page",
      "Full activity tracking",
      "Advanced filtering",
    ],
    cta: "Start Starter",
    highlighted: false,
  },
  {
    name: "Pro",
    price: "₹799",
    period: "per month",
    description: "For growing teams that need more.",
    features: [
      "1 owner + 5 agents",
      "5,000 leads",
      "5 pipelines",
      "Multi-team invitations",
      "Advanced task assignment",
      "Team activity tracking",
      "Customizable pipelines",
      "Enhanced pipeline management",
    ],
    cta: "Start free trial",
    highlighted: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "contact us",
    description: "For larger organizations.",
    features: [
      "1 owner + 15 agents",
      "20,000 leads",
      "Unlimited pipelines",
      "File attachments",
      "Advanced permissions",
      "Advanced activity history",
      "Team management",
    ],
    cta: "Contact sales",
    highlighted: false,
  },
];

function PlanCard({ plan }) {
  return (
    <div
      className={`relative flex flex-col rounded-2xl border p-6 transition-all ${plan.highlighted
        ? "border-indigo-300 bg-gradient-to-b from-indigo-50 to-white shadow-xl shadow-indigo-900/10 hover:-translate-y-0.5"
        : "border-slate-200 bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.03)] hover:-translate-y-0.5 hover:shadow-[0_8px_24px_-16px_rgba(15,23,42,0.18)]"
        }`}
    >
      {plan.highlighted && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-500 to-violet-600 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-white shadow-sm">
          Most popular
        </div>
      )}

      <p className="text-sm font-semibold text-slate-900">{plan.name}</p>
      <div className="mt-3 flex items-baseline gap-1">
        <span className="text-3xl font-bold tracking-tight text-slate-900">
          {plan.price}
        </span>
        {plan.period && (
          <span className="text-xs text-slate-500">{plan.period}</span>
        )}
      </div>
      <p className="mt-2 text-xs text-slate-600">{plan.description}</p>

      <ul className="mt-6 flex-1 space-y-2.5">
        {plan.features.map((f) => (
          <li
            key={f}
            className="flex items-start gap-2 text-xs text-slate-700"
          >
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
            {f}
          </li>
        ))}
      </ul>

      <Link
        href="/register"
        className={`mt-8 flex h-10 w-full items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition-all active:scale-[0.98] ${plan.highlighted
          ? "bg-slate-900 text-white hover:bg-slate-800"
          : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
      >
        {plan.cta}
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
   FAQ
   ────────────────────────────────────────────────────────────── */
const FAQS = [
  {
    q: "Do I need a credit card to start?",
    a: "No. The free plan is free forever, and the Pro trial doesn't require a card upfront. You'll only be asked for payment info when you decide to upgrade.",
  },
  {
    q: "Can I import my existing leads?",
    a: "Yes. CSV import is available on Pro and Enterprise plans. You can map columns to lead fields before importing.",
  },
  {
    q: "How does team access work?",
    a: "Each workspace has an owner, admins, and agents. Owners control billing and team membership. Admins can manage leads and invite agents.",
  },
  {
    q: "Is my data isolated from other customers?",
    a: "Yes. Every query is scoped to your workspace. No data ever crosses tenant boundaries.",
  },
  {
    q: "Can I cancel anytime?",
    a: "Yes. Cancel from the billing page. Your data stays accessible until the end of your billing period.",
  },
  {
    q: "What happens if I hit the Free plan limits?",
    a: "We'll show a banner in your dashboard with a one-click upgrade. Nothing stops working — you just can't add new leads until you either upgrade or archive some.",
  },
];

function FAQ() {
  return (
    <section id="faq" className="border-t border-slate-200/70 py-24 sm:py-32">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-sky-600">
            FAQ
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Questions, answered
          </h2>
          <p className="mt-4 text-base text-slate-600">
            Can&apos;t find what you&apos;re looking for?{" "}
            <a href="mailto:hello@pipeline.io" className="font-medium text-indigo-600 hover:underline">
              Email us
            </a>
            .
          </p>
        </div>

        <div className="mt-12 space-y-3">
          {FAQS.map((faq) => (
            <details
              key={faq.q}
              className="group rounded-xl border border-slate-200 bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.03)] transition-colors open:border-slate-300 open:shadow-[0_8px_24px_-16px_rgba(15,23,42,0.18)]"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-medium text-slate-900">
                {faq.q}
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-90" />
              </summary>
              <div className="px-5 pb-4 text-sm leading-relaxed text-slate-600">
                {faq.a}
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ──────────────────────────────────────────────────────────────
   Final CTA
   ────────────────────────────────────────────────────────────── */
function FinalCta() {
  return (
    <section className="relative overflow-hidden py-24 sm:py-32">
      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="h-[400px] w-[800px] rounded-full bg-gradient-to-br from-indigo-200/60 via-violet-200/50 to-fuchsia-200/40 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
        <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Ready to run a tighter pipeline?
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-base text-slate-600">
          Join 2,300+ sales teams closing more deals with less
          busywork. Free forever plan, no credit card required.
        </p>

        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/register"
            className="group inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 text-sm font-semibold text-white shadow-lg shadow-slate-900/10 transition-all hover:bg-slate-800 hover:shadow-xl active:scale-[0.98]"
          >
            Start free trial
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link
            href="/login"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:bg-slate-50"
          >
            Sign in
          </Link>
        </div>

        <p className="mt-6 text-xs text-slate-500">
          Free forever plan · 14-day Pro trial · No credit card required
        </p>
      </div>
    </section>
  );
}

/* ──────────────────────────────────────────────────────────────
   Footer
   ────────────────────────────────────────────────────────────── */
function Footer() {
  return (
    <footer className="border-t border-slate-200/70 bg-slate-50/50">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-5">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 shadow-sm shadow-indigo-500/30">
                <Layers className="h-4 w-4 text-white" />
              </div>
              <span className="text-sm font-semibold tracking-tight text-slate-900">
                Pipeline
              </span>
            </div>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-500">
              The CRM for small sales teams that want to move fast.
            </p>

            {/* System status */}
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-2 w-2 animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              All systems operational
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Product
            </p>
            <ul className="mt-4 space-y-2 text-sm">
              <li>
                <a href="#features" className="text-slate-500 transition-colors hover:text-slate-900">
                  Features
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="text-slate-500 transition-colors hover:text-slate-900">
                  How it works
                </a>
              </li>
              <li>
                <a href="#pricing" className="text-slate-500 transition-colors hover:text-slate-900">
                  Pricing
                </a>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Account
            </p>
            <ul className="mt-4 space-y-2 text-sm">
              <li>
                <Link href="/login" className="text-slate-500 transition-colors hover:text-slate-900">
                  Sign in
                </Link>
              </li>
              <li>
                <Link href="/register" className="text-slate-500 transition-colors hover:text-slate-900">
                  Create account
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Support
            </p>
            <ul className="mt-4 space-y-2 text-sm">
              <li>
                <a href="mailto:hello@pipeline.io" className="text-slate-500 transition-colors hover:text-slate-900">
                  Email us
                </a>
              </li>
              <li>
                <a href="#faq" className="text-slate-500 transition-colors hover:text-slate-900">
                  FAQ
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-slate-200 pt-8 text-xs text-slate-500 sm:flex-row">
          <p>© <Suspense fallback="2026">
            <CopyrightYear />
          </Suspense> Pipeline. All rights reserved.</p>
          <p>Built for teams that ship.</p>
        </div>
      </div>
    </footer>
  );
}