// The home page: what SyncSpace is, what it does today, templates, guides, FAQ.
// A server component: the whole page arrives as HTML (good for SEO and first paint).
// Only small pieces are client islands: the nav, scroll reveals, the tagline and
// the sign-up links (they check whether you're already logged in).
import {
  ArrowRightIcon,
  ArrowsClockwiseIcon,
  CaretDownIcon,
  CheckIcon,
  HandGrabbingIcon,
  LinkSimpleIcon,
  LockKeyIcon,
  ShieldCheckIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react/ssr";
import type { Icon } from "@phosphor-icons/react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { GUIDES } from "@/lib/guides";
import { TEMPLATES } from "@/lib/templates";
import { BoardPreview } from "./_components/board-preview";
import { GuideCard } from "./_components/guide-card";
import { Reveal } from "./_components/reveal";
import { StartLink } from "./_components/start-link";
import { TaglineReveal } from "./_components/tagline-reveal";

export const metadata: Metadata = {
  // absolute: skip the "%s · SyncSpace" template from the root layout.
  title: { absolute: "SyncSpace: shared Kanban workspaces for small teams" },
  description:
    "Give each team its own workspace with Kanban boards, invite links and clear roles. Start from a template for engineering, marketing, design, hiring, school projects or events.",
  alternates: { canonical: "/" },
};

const container = "mx-auto w-full max-w-6xl px-4 md:px-6";

// ─── Content ─────────────────────────────────────────────────────────
// Features say what the app does TODAY; unfinished ones are marked "Coming soon".

type Feature = { icon: Icon; title: string; body: string; soon?: boolean };

const FEATURES: Feature[] = [
  {
    icon: UsersThreeIcon,
    title: "A private workspace for every team",
    body: "Each team gets its own space. People outside it can't open it, and can't even tell that it exists.",
  },
  {
    icon: ShieldCheckIcon,
    title: "Roles that match how you work",
    body: "Owner, admin, member or viewer. The server checks every rule on every request, not just the buttons you see.",
  },
  {
    icon: LinkSimpleIcon,
    title: "Invite links that can't be passed around",
    body: "Each link belongs to one email address, works once and expires after 7 days. Revoke it whenever you like.",
  },
  {
    icon: LockKeyIcon,
    title: "Sessions that stay safe",
    body: "Passwords are hashed with bcrypt. Sign in tokens live in cookies that page scripts can't read, and are replaced each time they refresh.",
  },
  {
    icon: HandGrabbingIcon,
    title: "Drag and drop cards",
    body: "Move cards between columns and see the board update at once, with a clear message if a change can't be saved.",
    soon: true,
  },
  {
    icon: ArrowsClockwiseIcon,
    title: "Live updates for everyone",
    body: "Changes will appear on every open screen as they happen, along with who else is looking at the board.",
    soon: true,
  },
];

const STEPS = [
  { title: "Create a workspace", body: "Pick a template for your team or start blank. You become the owner." },
  { title: "Invite your team", body: "Send each person a link and choose their role before they join." },
  { title: "Plan on shared boards", body: "Everyone works from the same columns and cards, with the access their role allows." },
];

const FAQ = [
  {
    q: "What is SyncSpace?",
    a: "A shared workspace for small teams. Each team gets its own space with Kanban boards, invite links and four roles, so everyone plans from the same board.",
  },
  {
    q: "Is it free?",
    a: "Yes. There are no paid plans and you don't need a credit card to sign up.",
  },
  {
    q: "Who can see my workspace?",
    a: "Only the people you invite. Anyone else gets the same \"not found\" answer as for a workspace that doesn't exist, even if they have the link.",
  },
  {
    q: "What can each role do?",
    a: "Owners and admins manage people and settings. Members create boards and do the work. Viewers can look but not change anything. The roles guide has the full table.",
  },
  {
    q: "How do invite links work?",
    a: "You enter someone's email and pick their role. The link only works for that email, works once and expires after 7 days. You can revoke it before it's used.",
  },
  {
    q: "What does a template set up?",
    a: "Your workspace plus its first board, with the columns that kind of team usually needs and a few starter cards. You can add more boards whenever you want.",
  },
  {
    q: "Can I drag cards around and see changes live?",
    a: "Not yet. Drag and drop is the next feature being built, followed by live updates. The features list above marks everything that's still on the way.",
  },
  {
    q: "Does it work on my phone?",
    a: "Yes. Every page is built to work on small screens, from signing up to inviting people.",
  },
];

// FAQ as structured data: search engines and AI answer engines can quote it directly.
const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
};

// ─── Page ────────────────────────────────────────────────────────────

export default function HomePage() {
  return (
    <>
      <Hero />
      <Features />
      <section aria-label="What SyncSpace is about" className={cn(container, "py-24")}>
        <TaglineReveal lines={["One board for the whole team.", "Clear rules for who can change it."]} />
      </section>
      <HowItWorks />
      <Templates />
      <Guides />
      <Faq />
      <FinalCta />
      <script
        type="application/ld+json"
        // JSON.stringify of our own constant: no user input ends up in this script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
    </>
  );
}

function SectionHeader({ eyebrow, title, description, id }: { eyebrow: string; title: string; description: string; id: string }) {
  return (
    <div className="flex max-w-2xl flex-col gap-3">
      <p className="caption-3 text-action uppercase">{eyebrow}</p>
      <h2 id={id} className="heading-4 md:heading-3">
        {title}
      </h2>
      <p className="body-3 text-fg-subtle">{description}</p>
    </div>
  );
}

function Proof() {
  return (
    <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
      {["Free for every team", "No credit card", "Ready in under a minute"].map((item) => (
        <li key={item} className="inline-flex items-center gap-2 caption-2 text-fg-subtle">
          <CheckIcon size={16} weight="bold" className="text-success" aria-hidden />
          {item}
        </li>
      ))}
    </ul>
  );
}

function Hero() {
  return (
    <section aria-labelledby="hero-title" className={cn(container, "flex flex-col items-center gap-16 pt-24 pb-16")}>
      <div className="flex flex-col items-center gap-6 text-center md:mt-16">
        <Link
          href="/#templates"
          className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 caption-1 text-fg-subtle transition-colors duration-300 hover:text-fg"
        >
          New: templates for six kinds of team
          <ArrowRightIcon size={14} aria-hidden />
        </Link>
        <h1
          id="hero-title"
          className="max-w-[680px] bg-linear-to-r from-[#000000] to-[#666666] bg-clip-text pb-1 heading-3 text-transparent md:heading-1"
        >
          Keep your whole team <br className="hidden sm:block" />
          on the same board
        </h1>
        <p className="max-w-[680px] body-3 text-fg-subtle md:title-2">
          SyncSpace gives each team its own workspace with Kanban boards, invite links and clear roles.
          Start from a template made for your kind of team, then invite people with the role that fits them.
        </p>
        <div className="flex flex-col items-center gap-4">
          <StartLink className={buttonClasses("primary", "md")}>
            Create a free workspace
            <ArrowRightIcon size={18} weight="bold" aria-hidden />
          </StartLink>
          <Proof />
        </div>
      </div>
      <BoardPreview />
    </section>
  );
}

function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className={cn(container, "flex scroll-mt-24 flex-col gap-12 py-24")}>
      <Reveal>
        <SectionHeader
          id="features-title"
          eyebrow="Features"
          title="What your team gets on day one"
          description="The parts that make a shared board work for real teams: privacy, roles and invites done properly, not bolted on later."
        />
      </Reveal>
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: FeatureIcon, title, body, soon }, i) => (
          <li key={title}>
            <Reveal delay={(i % 3) * 80} className="h-full">
              <article className="flex h-full flex-col gap-4 rounded-2xl border border-border bg-surface p-6">
                <div className="flex items-start justify-between gap-2">
                  <span className="flex size-10 items-center justify-center rounded-lg bg-action-subtle text-action">
                    <FeatureIcon size={20} aria-hidden />
                  </span>
                  {soon ? (
                    <span className="rounded-full bg-warning-subtle px-2 py-0.5 caption-4 text-warning">Coming soon</span>
                  ) : null}
                </div>
                <div className="flex flex-col gap-2">
                  <h3 className="title-2">{title}</h3>
                  <p className="body-6 text-fg-subtle">{body}</p>
                </div>
              </article>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}

function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="bg-surface">
      <div className={cn(container, "flex flex-col gap-12 py-24")}>
        <Reveal>
          <SectionHeader
            id="how-title"
            eyebrow="How it works"
            title="From sign up to a shared board in three steps"
            description="No setup calls and no settings to tune first."
          />
        </Reveal>
        <ol className="grid gap-8 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title}>
              <Reveal delay={i * 80} className="flex flex-col gap-4">
                <span className="flex size-10 items-center justify-center rounded-full bg-action title-3 text-action-fg">
                  {i + 1}
                </span>
                <div className="flex flex-col gap-2">
                  <h3 className="title-2">{step.title}</h3>
                  <p className="body-6 text-fg-subtle">{step.body}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Templates() {
  return (
    <section id="templates" aria-labelledby="templates-title" className={cn(container, "flex scroll-mt-24 flex-col gap-12 py-24")}>
      <Reveal>
        <SectionHeader
          id="templates-title"
          eyebrow="Templates"
          title="Start from a board made for your kind of team"
          description="Each template creates your workspace with its first board, the right columns and a few starter cards, so nobody starts from an empty page."
        />
      </Reveal>
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {TEMPLATES.map((template, i) => (
          <li key={template.key}>
            <Reveal delay={(i % 3) * 80} className="h-full">
              <article className="flex h-full flex-col gap-6 rounded-2xl border border-border bg-surface p-6">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-lg bg-action-subtle text-action">
                    <template.icon size={20} aria-hidden />
                  </span>
                  <div className="flex flex-col">
                    <p className="caption-4 text-fg-subtle">{template.team}</p>
                    <h3 className="title-2">{template.board}</h3>
                  </div>
                </div>
                <p className="body-6 text-fg-subtle">{template.description}</p>
                <ol aria-label="Columns" className="flex flex-wrap gap-2">
                  {template.columns.map((column) => (
                    <li key={column} className="rounded-md border border-border bg-canvas px-2 py-1 caption-4">
                      {column}
                    </li>
                  ))}
                </ol>
                <StartLink
                  next={`/workspaces?template=${template.key}`}
                  aria-label={`Use the ${template.team.toLowerCase()} template`}
                  className="group mt-auto inline-flex w-fit items-center gap-1 rounded-sm button-sm text-action"
                >
                  Use this template
                  <ArrowRightIcon
                    size={14}
                    weight="bold"
                    aria-hidden
                    className="transition-transform duration-300 group-hover:translate-x-1"
                  />
                </StartLink>
              </article>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Guides() {
  return (
    <section id="guides" aria-labelledby="guides-title" className="scroll-mt-24 bg-surface">
      <div className={cn(container, "flex flex-col gap-12 py-24")}>
        <Reveal className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeader
            id="guides-title"
            eyebrow="Guides"
            title="Short guides to get your team going"
            description="Each one takes a few minutes and walks through the app as it works today."
          />
          <Link href="/guides" className={cn(buttonClasses("secondary"), "w-fit")}>
            All guides
          </Link>
        </Reveal>
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {GUIDES.map((guide, i) => (
            <li key={guide.slug}>
              <Reveal delay={i * 80} className="h-full">
                <GuideCard guide={guide} />
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className={cn(container, "grid scroll-mt-24 gap-12 py-24 lg:grid-cols-3")}>
      <Reveal className="flex flex-col gap-6">
        <SectionHeader
          id="faq-title"
          eyebrow="FAQ"
          title="Questions teams ask first"
          description="Something missing? The guides go into more detail."
        />
        <Link href="/guides" className="inline-flex w-fit items-center gap-1 rounded-sm button-sm text-action hover:underline">
          Read the guides
          <ArrowRightIcon size={14} weight="bold" aria-hidden />
        </Link>
      </Reveal>
      {/* Native <details>: keyboard and screen reader support for free, works without JavaScript. */}
      <div className="flex flex-col gap-2 lg:col-span-2">
        {FAQ.map(({ q, a }) => (
          <details key={q} className="group rounded-2xl border border-border bg-surface">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-6 py-4 title-3 [&::-webkit-details-marker]:hidden">
              {q}
              <CaretDownIcon
                size={18}
                aria-hidden
                className="shrink-0 text-fg-subtle transition-transform duration-300 group-open:rotate-180"
              />
            </summary>
            <p className="px-6 pb-6 body-6 text-fg-subtle">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className={cn(container, "pb-24")}>
      <Reveal>
        <div className="flex flex-col items-center gap-8 rounded-2xl bg-[#181818] px-6 py-16 text-center md:px-16">
          <div className="flex max-w-[680px] flex-col gap-3">
            <h2 id="cta-title" className="heading-4 text-white md:heading-3">
              Bring your team into one workspace
            </h2>
            <p className="body-3 text-[#9B9B9B]">
              Create a workspace, pick a template and send your first invite. It takes about a minute.
            </p>
          </div>
          <div className="flex flex-col items-center gap-4">
            <StartLink className={buttonClasses("primary", "md")}>
              Create a free workspace
              <ArrowRightIcon size={18} weight="bold" aria-hidden />
            </StartLink>
            <p className="caption-2 text-[#9B9B9B]">Free for every team. No credit card.</p>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
