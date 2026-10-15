"use client";

import { Fragment } from "react";
import Link from "next/link";
import { useLanguage } from "@/contexts/language-context";
import {
  cookiePolicyContent,
  type CookiePolicyTable,
} from "@/lib/legal/cookie-policy-content";

function PolicyTable({ headers, rows }: CookiePolicyTable) {
  return (
    <>
      {/* Mobile / tablet: stacked cards */}
      <div className="my-6 space-y-3 md:hidden">
        {rows.map((row, rowIndex) => (
          <div
            key={`${row[0]}-${rowIndex}`}
            className="rounded-lg border border-black/10 bg-white p-4"
          >
            {row.map((cell, index) => (
              <div
                key={`${row[0]}-${index}`}
                className={index > 0 ? "mt-3 border-t border-black/5 pt-3" : ""}
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-brand-black/50">
                  {headers[index]}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-gray-700">{cell}</p>
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Desktop table */}
      <div className="my-6 hidden overflow-x-auto rounded-lg border border-black/10 md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-[#f7f4f1]">
            <tr>
              {headers.map((header) => (
                <th
                  key={header}
                  className="border-b border-black/10 px-4 py-3 font-semibold text-brand-black"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr
                key={`${row[0]}-${rowIndex}`}
                className="align-top odd:bg-white even:bg-[#faf9f8]"
              >
                {row.map((cell, index) => (
                  <td
                    key={`${row[0]}-${index}`}
                    className="border-b border-black/5 px-4 py-3 text-gray-700 leading-relaxed"
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="my-4 list-disc space-y-2 pl-5 text-gray-700 leading-relaxed">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function LinkedText({ text }: { text: string }) {
  const parts = text.split(/(info@biosculpture\.pt|\+351 935172295|Cookie Settings|Definições de Cookies)/g);

  return (
    <>
      {parts.map((part, index) => {
        if (part === "info@biosculpture.pt") {
          return (
            <a
              key={`${part}-${index}`}
              href="mailto:info@biosculpture.pt"
              className="underline underline-offset-2"
            >
              {part}
            </a>
          );
        }
        if (part === "+351 935172295") {
          return (
            <a
              key={`${part}-${index}`}
              href="tel:+351935172295"
              className="underline underline-offset-2"
            >
              {part}
            </a>
          );
        }
        if (part === "Cookie Settings" || part === "Definições de Cookies") {
          return (
            <button
              key={`${part}-${index}`}
              type="button"
              className="font-medium text-brand-black underline underline-offset-2"
              onClick={() => {
                window.dispatchEvent(new CustomEvent("openCookieSettings"));
              }}
            >
              {part}
            </button>
          );
        }
        return <Fragment key={`${part}-${index}`}>{part}</Fragment>;
      })}
    </>
  );
}

export default function CookiesPolicyPage() {
  const { language, t } = useLanguage();
  const content = cookiePolicyContent[language === "en" ? "en" : "pt"];

  return (
    <div className="container mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14 md:py-24">
      <h1 className="mb-3 text-2xl font-bold leading-tight text-brand-black sm:text-3xl md:text-4xl">
        {t("footer.cookiePolicy")}
      </h1>
      <p className="mb-2 text-xs text-gray-600 sm:text-sm">
        {content.effectiveDateLabel}: {content.effectiveDate}
      </p>
      <p className="mb-8 text-xs text-gray-600 sm:mb-10 sm:text-sm">
        {content.lastUpdatedLabel}: {content.lastUpdated}
      </p>

      <div className="prose prose-slate max-w-none space-y-8 sm:space-y-10">
        {content.sections.map((section) => (
          <section key={section.title}>
            <h2 className="mb-3 text-lg font-semibold text-brand-black sm:mb-4 sm:text-xl">
              {section.title}
            </h2>

            {section.paragraphs?.map((paragraph, index) => (
              <p
                key={`${section.title}-p-${index}`}
                className={`${index > 0 ? "mt-4 " : ""}text-sm leading-relaxed text-gray-700 sm:text-base`}
              >
                <LinkedText text={paragraph} />
              </p>
            ))}

            {section.bullets ? <BulletList items={section.bullets} /> : null}

            {section.afterBullets?.map((paragraph, index) => (
              <p
                key={`${section.title}-ab-${index}`}
                className={`${index > 0 ? "mt-4 " : ""}text-sm leading-relaxed text-gray-700 sm:text-base`}
              >
                <LinkedText text={paragraph} />
              </p>
            ))}

            {section.table ? <PolicyTable {...section.table} /> : null}

            {section.afterTable?.map((paragraph, index) => (
              <p
                key={`${section.title}-at-${index}`}
                className={`${index > 0 ? "mt-4 " : ""}text-sm leading-relaxed text-gray-700 sm:text-base`}
              >
                <LinkedText text={paragraph} />
              </p>
            ))}

            {section.contactBlock ? (
              <ul className="my-4 list-none space-y-3 pl-0 text-sm leading-relaxed text-gray-700 sm:space-y-2 sm:text-base">
                {section.contactBlock.map((item) => (
                  <li key={item.label}>
                    <strong className="text-brand-black">{item.label}:</strong>{" "}
                    {item.href ? (
                      <a href={item.href} className="break-all underline underline-offset-2">
                        {item.value}
                      </a>
                    ) : (
                      item.value
                    )}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>

      <p className="mt-10 text-sm text-gray-600 sm:mt-12">
        <Link href="/privacy" className="font-medium text-brand-black underline">
          {t("footer.privacyPolicy")}
        </Link>
      </p>
    </div>
  );
}
