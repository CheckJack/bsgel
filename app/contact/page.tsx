"use client";

import { FormEvent, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useLanguage } from "@/contexts/language-context";
import { toast } from "@/components/ui/toast";
import {
  CHAT_TICKET_SUBJECTS,
  type ChatTicketSubjectValue,
} from "@/lib/chat";

export default function ContactPage() {
  const { t } = useLanguage();
  const { data: session } = useSession();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] =
    useState<ChatTicketSubjectValue>("ORDERS_SHIPPING");
  const [message, setMessage] = useState("");
  const [prefilled, setPrefilled] = useState(false);

  useEffect(() => {
    if (prefilled || !session?.user) return;
    if (session.user.name) setName(session.user.name);
    if (session.user.email) setEmail(session.user.email);
    setPrefilled(true);
  }, [session, prefilled]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const payload = {
      name: name.trim(),
      email: email.trim(),
      subject,
      message: message.trim(),
    };

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (res.status === 429) {
          toast(t("contact.rateLimited"), "warning");
        } else {
          toast(
            typeof data.error === "string" ? data.error : t("contact.sendFailed"),
            "error"
          );
        }
        return;
      }

      toast(t("contact.sendSuccess"), "success");
      setMessage("");
      setSubject("ORDERS_SHIPPING");
      if (!session?.user) {
        setName("");
        setEmail("");
      }
    } catch {
      toast(t("contact.sendFailed"), "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="bg-brand-white">
        <section className="px-4 pb-12 pt-8 sm:px-6 sm:pb-16 sm:pt-10 md:pb-20 md:pt-12">
          <div className="container mx-auto max-w-6xl w-full">
            <div className="grid md:grid-cols-2 gap-8 sm:gap-12">
              <div>
                <h1 className="font-display mb-4 text-2xl font-normal tracking-tight text-brand-black sm:mb-6 sm:text-3xl md:text-4xl">
                  {t("contact.sendUsMessage")}
                </h1>
                <div className="w-24 h-1 bg-brand-champagne mb-6 sm:mb-8"></div>
                <form className="space-y-6" onSubmit={handleSubmit}>
                  <div>
                    <label htmlFor="name" className="block text-sm font-medium text-brand-black mb-2">
                      {t("contact.name")} *
                    </label>
                    <input
                      type="text"
                      id="name"
                      name="name"
                      required
                      maxLength={120}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      disabled={isSubmitting}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-champagne focus:border-brand-champagne outline-none font-light disabled:opacity-60"
                      placeholder={t("contact.namePlaceholder")}
                    />
                  </div>
                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-brand-black mb-2">
                      {t("contact.email")} *
                    </label>
                    <input
                      type="email"
                      id="email"
                      name="email"
                      required
                      maxLength={200}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={isSubmitting}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-champagne focus:border-brand-champagne outline-none font-light disabled:opacity-60"
                      placeholder={t("contact.emailPlaceholder")}
                    />
                  </div>
                  <div>
                    <label htmlFor="subject" className="block text-sm font-medium text-brand-black mb-2">
                      {t("contact.subject")} *
                    </label>
                    <select
                      id="subject"
                      name="subject"
                      required
                      value={subject}
                      onChange={(e) =>
                        setSubject(e.target.value as ChatTicketSubjectValue)
                      }
                      disabled={isSubmitting}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-champagne focus:border-brand-champagne outline-none font-light disabled:opacity-60 bg-white"
                    >
                      {CHAT_TICKET_SUBJECTS.map((s) => (
                        <option key={s} value={s}>
                          {t(`chat.subjects.${s}` as any)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="message" className="block text-sm font-medium text-brand-black mb-2">
                      {t("contact.message")} *
                    </label>
                    <textarea
                      id="message"
                      name="message"
                      required
                      rows={6}
                      maxLength={5000}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      disabled={isSubmitting}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-champagne focus:border-brand-champagne outline-none font-light resize-none disabled:opacity-60"
                      placeholder={t("contact.messagePlaceholder")}
                    ></textarea>
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full px-8 py-3 bg-brand-black text-brand-white hover:bg-brand-champagne transition-colors font-medium rounded-lg disabled:opacity-60"
                  >
                    {isSubmitting ? t("contact.sending") : t("contact.sendMessage")}
                  </button>
                </form>
              </div>

              <div>
                <h2 className="font-display mb-4 text-2xl font-normal tracking-tight text-brand-black sm:mb-6 sm:text-3xl md:text-4xl">
                  {t("contact.getInTouch")}
                </h2>
                <div className="w-24 h-1 bg-brand-champagne mb-6 sm:mb-8"></div>
                <div className="space-y-6 sm:space-y-8">
                  <div>
                    <h3 className="text-lg sm:text-xl font-medium mb-2 sm:mb-3 text-brand-black">
                      {t("contact.generalInquiries")}
                    </h3>
                    <p className="text-sm sm:text-base font-light text-brand-champagne leading-relaxed">
                      {t("contact.generalInquiriesDesc")}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-lg sm:text-xl font-medium mb-2 sm:mb-3 text-brand-black">
                      {t("contact.customerSupport")}
                    </h3>
                    <p className="text-sm sm:text-base font-light text-brand-champagne leading-relaxed mb-2">
                      <strong className="text-brand-black">{t("contact.emailLabel")}</strong>{" "}
                      <a
                        href="mailto:info@biosculpture.pt"
                        className="hover:text-brand-black transition-colors"
                      >
                        info@biosculpture.pt
                      </a>
                    </p>
                    <p className="text-sm sm:text-base font-light text-brand-champagne leading-relaxed mb-2">
                      <strong className="text-brand-black">{t("contact.phone")}</strong>{" "}
                      <a
                        href="tel:+351935172295"
                        className="hover:text-brand-black transition-colors"
                      >
                        +351 935 172 295{" "}
                        <span className="text-brand-champagne/80">(rede móvel nacional)</span>
                      </a>
                    </p>
                    <p className="text-sm sm:text-base font-light text-brand-champagne leading-relaxed">
                      <strong className="text-brand-black">{t("contact.hours")}</strong>{" "}
                      {t("contact.hoursValue")}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-lg sm:text-xl font-medium mb-2 sm:mb-3 text-brand-black">
                      {t("contact.trainingEducation")}
                    </h3>
                    <p className="text-sm sm:text-base font-light text-brand-champagne leading-relaxed">
                      {t("contact.trainingEducationDesc")}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-lg sm:text-xl font-medium mb-2 sm:mb-3 text-brand-black">
                      {t("contact.findASalon")}
                    </h3>
                    <p className="text-sm sm:text-base font-light text-brand-champagne leading-relaxed mb-4">
                      {t("contact.findASalonDesc")}
                    </p>
                    <a
                      href="/salons"
                      className="inline-block px-5 sm:px-6 py-2 bg-brand-black text-brand-white hover:bg-brand-champagne transition-colors font-medium rounded text-sm sm:text-base"
                    >
                      {t("contact.findASalon")}
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
