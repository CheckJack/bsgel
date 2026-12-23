"use client";

import { CSSProperties, FormEvent, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, ChevronDown, Loader2, Plus } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import styles from "./portal.module.css";

type FormState = {
  name: string;
  phone: string;
  email: string;
  profession: string;
};

/** Same rules as /api/bio-experience, checked before sending. */
function invalidFields(form: FormState): (keyof FormState)[] {
  const invalid: (keyof FormState)[] = [];
  if (!form.name.trim()) invalid.push("name");
  if (form.phone.replace(/\D/g, "").length < 6) invalid.push("phone");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) invalid.push("email");
  if (!form.profession.trim()) invalid.push("profession");
  return invalid;
}

const ERROR_KEYS = {
  name: "bioExperience.errName",
  phone: "bioExperience.errPhone",
  email: "bioExperience.errEmail",
  profession: "bioExperience.errProfession",
} as const;

const EMPTY: FormState = {
  name: "",
  phone: "",
  email: "",
  profession: "",
};

const PHOTO = "/home-training-banner-desktop.jpg";
const LEARN_PHOTO = "/training-hero-custom.png";
const CLOSING_PHOTO = "/training-benefits-bg-custom.png";

const TOPICS = [
  ["bioExperience.benefit1Title", "bioExperience.benefit1"],
  ["bioExperience.benefit2Title", "bioExperience.benefit2"],
  ["bioExperience.benefit3Title", "bioExperience.benefit3"],
] as const;

const STEPS = [
  ["bioExperience.step1Title", "bioExperience.step1Body"],
  ["bioExperience.step2Title", "bioExperience.step2Body"],
  ["bioExperience.step3Title", "bioExperience.step3Body"],
] as const;

const QUESTIONS = [
  ["bioExperience.faqQ1", "bioExperience.faqA1"],
  ["bioExperience.faqQ2", "bioExperience.faqA2"],
  ["bioExperience.faqQ3", "bioExperience.faqA3"],
  ["bioExperience.faqQ4", "bioExperience.faqA4"],
  ["bioExperience.faqQ5", "bioExperience.faqA5"],
  ["bioExperience.faqQ6", "bioExperience.faqA6"],
] as const;

/** Section headings stay in the sans face; the display serif belongs to the page title only. */
const HEADING = "font-header text-2xl font-medium leading-tight tracking-tight sm:text-3xl";

function scrollToId(id: string) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

/** Hides [data-reveal] blocks that start below the fold, then shows each one as it scrolls in. */
function useScrollReveal() {
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          (entry.target as HTMLElement).dataset.reveal = "shown";
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -10% 0px" }
    );
    root.querySelectorAll<HTMLElement>("[data-reveal]").forEach((el) => {
      // Anything already on screen stays as it is, so nothing flashes.
      if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return;
      el.dataset.reveal = "hidden";
      observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);
  return rootRef;
}

export default function PortalFormacaoPage() {
  const rootRef = useScrollReveal();
  const { t, language } = useLanguage();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ name: string; email: string } | null>(null);
  const [invalid, setInvalid] = useState<(keyof FormState)[]>([]);

  const successRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (sent) successRef.current?.focus();
  }, [sent]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    const missing = invalidFields(form);
    setInvalid(missing);
    if (missing.length) {
      document.getElementById(`be-${missing[0]}`)?.focus();
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/bio-experience", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          profession: form.profession.trim(),
          language: language === "en" ? "en" : "pt",
        }),
      });
      if (!res.ok) {
        setError(t(res.status === 429 ? "bioExperience.errTooMany" : "bioExperience.errSend"));
        return;
      }
      setSent({ name: form.name.trim().split(/\s+/)[0], email: form.email.trim() });
      setForm(EMPTY);
    } catch {
      setError(t("bioExperience.errSend"));
    } finally {
      setSubmitting(false);
    }
  };

  const fields = [
    ["name", "text", "name"],
    ["phone", "tel", "tel"],
    ["email", "email", "email"],
    ["profession", "text", "organization-title"],
  ] as const;

  const goToForm = () => {
    scrollToId("inscricao");
    document.getElementById("be-name")?.focus({ preventScroll: true });
  };

  return (
    <div ref={rootRef} className={`${styles.root} bg-brand-white text-brand-black`}>
    <section className="relative isolate flex flex-col bg-brand-white lg:min-h-[calc(100dvh-var(--site-header-height,113px))] lg:justify-center lg:bg-brand-black lg:py-10">
      <div className={`${styles.heroPhoto} relative h-[130px] shrink-0 overflow-clip sm:h-[300px] lg:absolute lg:inset-0 lg:-z-10 lg:h-auto`}>
        <Image src={PHOTO} alt="" fill priority sizes="100vw" className="object-cover object-[70%_50%]" />
      </div>

      <div id="inscricao" className={`${styles.heroCard} flex-1 scroll-mt-4 bg-brand-white px-6 py-6 lg:scroll-mt-[calc(var(--site-header-height,151px)+24px)] sm:px-10 lg:ml-[max(48px,calc((100%-1360px)/2))] lg:w-[460px] lg:flex-none lg:rounded-3xl lg:py-11`}>
        <div className="mx-auto max-w-md">
          {sent ? (
            <div className="motion-safe:animate-[fadeInUp_0.4s_cubic-bezier(0.16,1,0.3,1)]">
              <CheckCircle2 className="size-10 text-brand-champagne-dark" strokeWidth={1.4} aria-hidden />
              <h1
                ref={successRef}
                tabIndex={-1}
                className="mt-4 font-display text-4xl font-normal tracking-tight text-brand-black outline-none"
              >
                {t("bioExperience.successThanks")} {sent.name}
              </h1>
              <p className="mt-4 font-header text-base leading-relaxed text-brand-black/70">
                {t("bioExperience.successSentTo")}{" "}
                <span className="break-all font-medium text-brand-black">{sent.email}</span>.
              </p>
              <p className="mt-3 font-header text-base leading-relaxed text-brand-black/70">
                {t("bioExperience.successNextBody")}
              </p>
              <button
                type="button"
                onClick={() => setSent(null)}
                className="mt-4 py-3 font-header text-sm text-brand-black/60 underline underline-offset-4 hover:text-brand-black"
              >
                {t("bioExperience.submitAnother")}
              </button>
            </div>
          ) : (
            <>
              <h1 className="font-display text-[2.5rem] font-normal leading-none tracking-tight text-brand-black sm:text-5xl">
                {t("bioExperience.heroTitle")}
              </h1>
              <p className="mt-4 font-header text-base leading-relaxed text-brand-black/70">
                {t("bioExperience.heroSubtitle")}
              </p>
              <form onSubmit={onSubmit} noValidate className="mt-7 space-y-2.5">
                {fields.map(([key, type, autoComplete]) => (
                  <div key={key}>
                    <div className="relative">
                    <input
                      id={`be-${key}`}
                      type={type}
                      required
                      placeholder=" "
                      value={form[key]}
                      autoComplete={autoComplete}
                      onChange={(e) => {
                        setForm((f) => ({ ...f, [key]: e.target.value }));
                        setInvalid((list) => list.filter((item) => item !== key));
                      }}
                      aria-invalid={invalid.includes(key)}
                      aria-describedby={invalid.includes(key) ? `be-${key}-error` : undefined}
                      className="peer h-14 w-full rounded-full border border-transparent bg-black/[0.05] px-5 pb-1 pt-5 font-header text-base text-brand-black outline-none transition focus:border-brand-black focus:bg-brand-white aria-[invalid=true]:border-red-700"
                    />
                    <label
                      htmlFor={`be-${key}`}
                      className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 font-header text-base text-black/55 transition-all duration-150 ease-out motion-reduce:transition-none peer-focus:top-4 peer-focus:text-xs peer-[:not(:placeholder-shown)]:top-4 peer-[:not(:placeholder-shown)]:text-xs"
                    >
                      {t(`bioExperience.${key}` as "bioExperience.name")}
                    </label>
                    </div>
                    {invalid.includes(key) ? (
                      <p id={`be-${key}-error`} className="mt-1 px-5 font-header text-[13px] text-red-700">
                        {t(ERROR_KEYS[key])}
                      </p>
                    ) : null}
                  </div>
                ))}

                {error ? (
                  <p className="px-5 font-header text-sm text-red-700" role="alert">
                    {error}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-brand-black font-header text-base text-brand-white transition-colors hover:bg-brand-champagne-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-black disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                  {t(submitting ? "bioExperience.sending" : "bioExperience.submit")}
                </button>
              </form>
              <p className="mt-4 text-center font-header text-sm leading-relaxed text-brand-black/70">
                {t("bioExperience.formHint")}
              </p>
              <p className="mt-5 border-t border-black/10 pt-4 text-center font-header text-xs leading-relaxed text-brand-black/55">
                {t("bioExperience.privacyNote")}{" "}
                <Link href="/privacy" className="underline underline-offset-2 hover:text-brand-black">
                  {t("bioExperience.privacyLink")}
                </Link>
                .
              </p>
            </>
          )}
        </div>
      </div>

      {sent ? null : (
        <button
          type="button"
          onClick={() => scrollToId("aprender")}
          className={`${styles.heroLink} mx-auto mb-2 mt-2 flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-5 font-header text-sm text-brand-black underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-black lg:absolute lg:left-[calc(50%+230px+max(48px,calc((100%-1360px)/2))/2)] lg:top-[calc(100dvh-var(--site-header-height,151px)-68px)] lg:mt-0 lg:-translate-x-1/2 lg:bg-brand-white lg:hover:bg-brand-sweet-bianca lg:hover:no-underline lg:mb-0`}
        >
          {t("bioExperience.discoverLink")}
          <ChevronDown className="size-4" aria-hidden />
        </button>
      )}
    </section>

    <section
      id="aprender"
      aria-labelledby="aprender-title"
      className="scroll-mt-0 px-6 py-14 sm:px-10 lg:scroll-mt-[var(--site-header-height,151px)] lg:px-12 lg:py-24"
    >
      <div className="mx-auto grid max-w-[1360px] gap-10 lg:grid-cols-[5fr_6fr] lg:items-center lg:gap-20">
        <div data-reveal className="relative aspect-[4/3] overflow-clip rounded-3xl lg:aspect-square">
          <Image
            src={LEARN_PHOTO}
            alt=""
            fill
            sizes="(min-width: 1024px) 520px, 100vw"
            className={`${styles.parallax} object-cover object-[50%_65%] lg:object-bottom`}
          />
        </div>
        <div>
          <h2 data-reveal id="aprender-title" className={HEADING}>
            {t("bioExperience.discoverTitle")}
          </h2>
          <p data-reveal style={delay(80)} className="mt-4 max-w-md font-header text-base leading-relaxed text-brand-black/70">
            {t("bioExperience.discoverIntro")}
          </p>
          <ul className="mt-8 divide-y divide-black/10 border-y border-black/10">
            {TOPICS.map(([title, body], index) => (
              <li key={title} data-reveal style={delay(index * 100)} className="py-6">
                <h3 className="font-header text-lg font-medium">{t(title)}</h3>
                <p className="mt-1.5 font-header text-base leading-relaxed text-brand-black/70">{t(body)}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>

    <section aria-labelledby="acesso-title" className="bg-black/[0.04] px-6 py-14 sm:px-10 lg:px-12 lg:py-20">
      <div className="mx-auto max-w-[1360px]">
        <h2 data-reveal id="acesso-title" className={HEADING}>
          {t("bioExperience.flowTitle")}
        </h2>
        <ol className="mt-10 lg:grid lg:grid-cols-3 lg:gap-10">
          {STEPS.map(([title, body], index) => (
            <li key={title} data-reveal style={delay(index * 200)} className="group relative flex gap-5 pb-8 last:pb-0 lg:block lg:pb-0">
              <span
                aria-hidden
                className={`${styles.line} absolute bottom-0 left-5 top-10 w-px bg-black/20 group-last:hidden lg:-right-10 lg:bottom-auto lg:left-10 lg:top-5 lg:h-px lg:w-auto`}
              />
              <span
                aria-hidden
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-black font-header text-sm text-brand-white"
              >
                {index + 1}
              </span>
              <div className="lg:mt-5 lg:max-w-xs">
                <h3 className="pt-2 font-header text-lg font-medium lg:pt-0">{t(title)}</h3>
                <p className="mt-1.5 font-header text-base leading-relaxed text-brand-black/70">{t(body)}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>

    <section aria-labelledby="perguntas-title" className="px-6 py-14 sm:px-10 lg:px-12 lg:py-24">
      <div className="mx-auto grid max-w-[1360px] gap-8 lg:grid-cols-[5fr_6fr] lg:gap-20">
        <h2 data-reveal id="perguntas-title" className={HEADING}>
          {t("bioExperience.faqTitle")}
        </h2>
        <div data-reveal style={delay(100)} className="divide-y divide-black/10 border-y border-black/10">
          {QUESTIONS.map(([question, answer]) => (
            <details key={question} className="group">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 font-header text-base font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-black [&::-webkit-details-marker]:hidden">
                {t(question)}
                <Plus
                  className="size-5 shrink-0 transition-transform group-open:rotate-45 motion-reduce:transition-none"
                  strokeWidth={1.5}
                  aria-hidden
                />
              </summary>
              <p className={`${styles.answer} pb-6 pr-9 font-header text-base leading-relaxed text-brand-black/70`}>{t(answer)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>

    {sent ? null : (
      <section
        aria-labelledby="fecho-title"
        className="relative isolate overflow-clip bg-brand-black px-6 py-20 text-center text-brand-white lg:py-28"
      >
        <Image src={CLOSING_PHOTO} alt="" fill sizes="100vw" className={`${styles.parallax} -z-20 object-cover`} />
        <div aria-hidden className="absolute inset-0 -z-10 bg-black/10" />
        <h2 data-reveal id="fecho-title" className={HEADING}>
          {t("bioExperience.closingTitle")}
        </h2>
        <p data-reveal style={delay(100)} className="mt-3 font-header text-base text-brand-white/75">{t("bioExperience.closingBody")}</p>
        <div data-reveal style={delay(200)} className="mt-7">
          <button
            type="button"
            onClick={goToForm}
            className="h-[52px] w-full max-w-xs rounded-full bg-brand-white font-header text-base text-brand-black transition-colors hover:bg-brand-sweet-bianca focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-white"
          >
            {t("bioExperience.submit")}
          </button>
        </div>
      </section>
    )}
    </div>
  );
}
