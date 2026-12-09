import { ArrowRightIcon, CaretDownIcon, GithubLogoIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { ColumnFlow } from "@/components/ui/column-flow";
import { cn } from "@/lib/cn";
import { DEMO_MOMENTS, DEMO_SIGNUP_TO_BOARD } from "@/lib/demo";
import { GUIDES } from "@/lib/guides";
import { TEMPLATES } from "@/lib/templates";
import { DemoVideo } from "./_components/demo-video";
import { GuideList } from "./_components/guide-card";
import { GITHUB_URL } from "./_components/site-footer";
import { StartLink } from "./_components/start-link";
import { WatchLink } from "./_components/watch-link";

export const metadata: Metadata = {
  title: { absolute: "SyncSpace: shared Kanban workspaces for small teams" },
  description:
    "Give each team its own workspace with Kanban boards, invite links and clear roles. Start from a template for engineering, marketing, design, hiring, school projects or events.",
  alternates: { canonical: "/" },
};

const container = "mx-auto w-full max-w-6xl px-4 md:px-6";
const code = (path: string) => `${GITHUB_URL}/blob/main/${path}`;

const FEATURES = [
  {
    title: "A workspace for each team",
    body: "Start from a template or a blank board. Only the people you invite can open it.",
    at: DEMO_MOMENTS.workspace,
  },
  {
    title: "Drag cards between columns",
    body: "With a mouse, a finger or the keyboard. If a move can't be saved, the card goes back where it was.",
    at: DEMO_MOMENTS.drag,
  },
  {
    title: "Priority, due date and an owner",
    body: "Open a card to write a description, set how urgent it is, when it's due and who's doing it.",
    at: DEMO_MOMENTS.details,
  },
  {
    title: "Invite people with a role",
    body: "Send an invite to their email and choose whether they can manage the workspace, edit boards or only look.",
    at: DEMO_MOMENTS.invite,
  },
];

const BUILT = [
  {
    title: "Permissions are checked on the server",
    body: "Every workspace request goes through one permission check. People outside a workspace get a 404, so they can't tell it exists.",
    href: code("apps/server/src/middleware/require-permission.ts"),
  },
  {
    title: "Passwords and sessions",
    body: "Passwords are hashed with bcrypt. Sessions use a 15 minute access token and a 7 day refresh token, both in HttpOnly cookies. A refresh token works once and is replaced each time.",
    href: code("apps/server/src/modules/auth/auth.service.ts"),
  },
  {
    title: "Tested against a real database",
    body: "The API tests run against Postgres and cover sign in, roles, invites and boards.",
    href: `${GITHUB_URL}/tree/main/apps/server/tests`,
  },
];

const FAQ = [
  {
    q: "Is it free?",
    a: "Yes. There are no paid plans.",
  },
  {
    q: "What can each role do?",
    a: "Owners and admins manage people and settings. Members create boards and work on cards. Viewers can look but can't change anything.",
  },
  {
    q: "How do invite links work?",
    a: "You type their email and pick a role. The link only works for that email, works once and expires after 7 days. You can cancel it before it's used.",
  },
  {
    q: "Will I see other people's changes live?",
    a: "Not yet. For now you see them when you reload or come back to the tab. Live updates are being built next.",
  },
  {
    q: "Does it work on my phone?",
    a: "Yes, every page does, including dragging cards.",
  },
];

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
};

export default function HomePage() {
  return (
    <>
      <Hero />
      <Features />
      <Templates />
      <Guides />
      <Faq />
      <HowItsBuilt />
      <FinalCta />
      <script
        type="application/ld+json"
        // Our own constant, no user input.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
    </>
  );
}

function SectionHeader({ title, description, id }: { title: string; description?: string; id: string }) {
  return (
    <div className="flex max-w-2xl flex-col gap-3">
      <h2 id={id} className="heading-4 md:heading-3">
        {title}
      </h2>
      {description ? <p className="body-3 text-fg-subtle">{description}</p> : null}
    </div>
  );
}

function Hero() {
  return (
    <section aria-labelledby="hero-title" className={cn(container, "flex flex-col items-center gap-16 pt-24 pb-16")}>
      <div className="flex flex-col items-center gap-6 text-center">
        <h1 id="hero-title" className="flex max-w-[680px] flex-col heading-3 md:heading-1">
          <HeroLine>Keep your whole team</HeroLine>
          <HeroLine delay={120}>on the same board</HeroLine>
        </h1>
        <p className="max-w-[680px] body-3 text-pretty text-fg-subtle md:title-2">
          A shared Kanban board for your team. Make a workspace, invite people by email and choose what each person
          is allowed to change.
        </p>
        <div className="flex flex-col items-center gap-4">
          <StartLink className={buttonClasses("primary", "md")}>
            Create a free workspace
            <ArrowRightIcon size={18} weight="bold" aria-hidden />
          </StartLink>
          <p className="caption-2 text-fg-subtle">
            No credit card. The demo below goes from sign up to a working board in {DEMO_SIGNUP_TO_BOARD} seconds.
          </p>
        </div>
      </div>
      <DemoVideo />
    </section>
  );
}

// Slides up out of a mask on load. The bottom padding keeps descenders (p, y) clear of the mask.
function HeroLine({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  return (
    <span className="block overflow-hidden pb-[0.15em] -mb-[0.15em]">
      <span style={{ animationDelay: `${delay}ms` }} className="block text-balance motion-safe:animate-rise-in">
        {children}
      </span>
    </span>
  );
}

function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className={cn(container, "flex scroll-mt-24 flex-col gap-12 py-24")}>
      <SectionHeader id="features-title" title="What you can do in it today" />
      <ul className="grid gap-x-12 gap-y-10 md:grid-cols-2">
        {FEATURES.map((feature) => (
          <li key={feature.title} className="flex flex-col gap-2 border-t border-border pt-6">
            <h3 className="font-display title-2">{feature.title}</h3>
            <p className="max-w-md body-6 text-fg-subtle">{feature.body}</p>
            <WatchLink at={feature.at} label={feature.title.toLowerCase()} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Templates() {
  return (
    <section id="templates" aria-labelledby="templates-title" className="scroll-mt-24 bg-surface">
      <div className={cn(container, "flex flex-col gap-12 py-24")}>
        <SectionHeader
          id="templates-title"
          title="Six starter boards, from sprints to hiring"
          description="Each one creates your workspace with its first board and a few starter cards."
        />
        <ul className="divide-y divide-border border-y border-border">
          {TEMPLATES.map((template) => (
            <li
              key={template.key}
              className="grid gap-2 py-5 md:grid-cols-[16rem_minmax(0,1fr)_auto] md:items-center md:gap-8"
            >
              <div className="flex flex-col">
                <h3 className="font-display title-2">{template.team}</h3>
                <p className="caption-2 text-fg-subtle">{template.board}</p>
              </div>
              <p className="body-6 text-fg-subtle">
                <ColumnFlow columns={template.columns} />
              </p>
              <StartLink
                next={`/workspaces?template=${template.key}`}
                aria-label={`Use the ${template.team.toLowerCase()} template`}
                className="w-fit rounded-sm button-sm text-action underline-offset-4 hover:underline"
              >
                Use this template
              </StartLink>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Guides() {
  return (
    <section id="guides" aria-labelledby="guides-title" className={cn(container, "flex scroll-mt-24 flex-col gap-12 py-24")}>
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <SectionHeader id="guides-title" title="Four guides, each under five minutes" />
        <Link href="/guides" className={cn(buttonClasses("secondary"), "w-fit")}>
          All guides
        </Link>
      </div>
      <GuideList guides={GUIDES} />
    </section>
  );
}

function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className={cn(container, "grid scroll-mt-24 gap-12 pb-24 lg:grid-cols-3")}>
      <div className="flex flex-col gap-6">
        <SectionHeader id="faq-title" title="Common questions" />
        <Link href="/guides" className="w-fit rounded-sm button-sm text-action underline-offset-4 hover:underline">
          Read the guides
        </Link>
      </div>
      {/* Native <details>: works with the keyboard and without JavaScript. */}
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

function HowItsBuilt() {
  return (
    <section id="built" aria-labelledby="built-title" className="scroll-mt-24 bg-surface">
      <div className={cn(container, "grid gap-12 py-24 lg:grid-cols-3")}>
        <SectionHeader
          id="built-title"
          title="How it's built"
          description="For developers reading the code: a Next.js 16 and React 19 front end, an Express 5 API, and Postgres through Prisma 7."
        />
        <dl className="divide-y divide-border border-y border-border lg:col-span-2">
          {BUILT.map((item) => (
            <div key={item.title} className="flex flex-col gap-2 py-5">
              <dt className="title-3">{item.title}</dt>
              <dd className="flex flex-col gap-2">
                <p className="body-6 text-fg-subtle">{item.body}</p>
                <a
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-fit items-center gap-1.5 rounded-sm caption-1 text-action underline-offset-4 hover:underline"
                >
                  <GithubLogoIcon size={14} aria-hidden />
                  View on GitHub
                </a>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className={cn(container, "py-24")}>
      <div className="flex flex-col items-center gap-6 text-center">
        <h2 id="cta-title" className="heading-4 md:heading-3">
          Try it with your team
        </h2>
        <StartLink className={buttonClasses("primary", "md")}>
          Create a free workspace
        </StartLink>
      </div>
    </section>
  );
}
