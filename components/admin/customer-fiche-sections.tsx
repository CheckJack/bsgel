"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/utils";
import {
  parseStoredShippingAddress,
  type CheckoutShippingFields,
} from "@/lib/checkout/checkout-address";
import { toast } from "@/components/ui/toast";

export type CustomerFicheOrder = {
  id?: string;
  total: string;
  status?: string;
  createdAt?: string | Date;
  shippingAddress?: string | null;
  billingNif?: string | null;
  billingAddress?: string | null;
  billingPostalCode?: string | null;
  shopPaymentMethod?: string | null;
  manualPaymentStatus?: string | null;
};

export type CustomerFicheChatThread = {
  id: string;
  message: string;
  adminResponse: string | null;
  readByAdmin: boolean;
  createdAt: string | Date;
  updatedAt: string | Date;
  latestReplies: Array<{ id: string; body: string; createdAt: string | Date }>;
};

type TranslateFn = (key: string, params?: Record<string, string>) => string;

function formatWhen(value: string | Date | undefined, emptyLabel: string) {
  if (!value) return emptyLabel;
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return emptyLabel;
  return d.toLocaleString("pt-PT", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
        {label}
      </p>
      <div className="text-sm leading-relaxed text-[#211f1c] dark:text-white">
        {children}
      </div>
    </div>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-md border border-brand-champagne/20 bg-white p-4 dark:border-white/10 dark:bg-[#211f1c]">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h4 className="text-sm font-semibold text-[#211f1c] dark:text-white">
          {title}
        </h4>
        {action}
      </div>
      {children}
    </section>
  );
}

function StructuredShipping({
  fields,
  t,
}: {
  fields: CheckoutShippingFields;
  t: TranslateFn;
}) {
  const name = [fields.firstName, fields.lastName].filter(Boolean).join(" ");
  const lines: Array<{ label: string; value: string }> = [
    { label: t("common.name"), value: name },
    { label: t("common.email"), value: fields.email },
    { label: t("admin.customers.colPhone"), value: fields.phone },
    { label: t("admin.customers.addressStreet"), value: fields.addressLine1 },
    {
      label: t("admin.customers.addressStreet2"),
      value: fields.addressLine2,
    },
    {
      label: t("admin.customers.addressPostalCity"),
      value: [fields.postalCode, fields.city].filter(Boolean).join(" "),
    },
    { label: t("admin.customers.addressDistrict"), value: fields.district },
    { label: t("admin.customers.addressCountry"), value: fields.country },
  ].filter((l) => l.value.trim());

  return (
    <dl className="space-y-2">
      {lines.map((line) => (
        <div key={line.label}>
          <dt className="text-[10px] font-medium uppercase tracking-wide text-brand-champagne">
            {line.label}
          </dt>
          <dd className="text-sm text-[#211f1c] dark:text-white">{line.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function AddressBlock({
  label,
  raw,
  fallbackRaw,
  fromOrder,
  t,
  empty,
}: {
  label: string;
  raw: string | null | undefined;
  fallbackRaw?: string | null;
  fromOrder?: boolean;
  t: TranslateFn;
  empty: string;
}) {
  const primary = raw?.trim() || "";
  const fallback = fallbackRaw?.trim() || "";
  const source = primary || fallback;
  const usedFallback = !primary && !!fallback;
  const parsed = source ? parseStoredShippingAddress(source) : null;

  return (
    <div className="rounded-md border border-brand-champagne/15 bg-[#f7f5f2]/60 p-3 dark:border-white/10 dark:bg-white/[0.03]">
      <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
        {label}
      </p>
      {!source ? (
        <p className="text-sm text-brand-champagne">{empty}</p>
      ) : parsed ? (
        <StructuredShipping fields={parsed} t={t} />
      ) : (
        <p className="whitespace-pre-wrap text-sm text-[#211f1c] dark:text-white">
          {source}
        </p>
      )}
      {usedFallback || fromOrder ? (
        <p className="mt-2 text-[11px] text-brand-champagne">
          {t("admin.customers.fromLatestOrder")}
        </p>
      ) : null}
    </div>
  );
}

type Props = {
  t: TranslateFn;
  customerId: string;
  shippingAddress: string | null;
  billingNif: string | null;
  billingAddress: string | null;
  billingPostalCode: string | null;
  adminNotes: string | null;
  orders: CustomerFicheOrder[];
  chatThreads: CustomerFicheChatThread[];
  onNotesSaved: (notes: string | null) => void;
};

export function CustomerFicheSections({
  t,
  customerId,
  shippingAddress,
  billingNif,
  billingAddress,
  billingPostalCode,
  adminNotes,
  orders,
  chatThreads,
  onNotesSaved,
}: Props) {
  const [notes, setNotes] = useState(adminNotes || "");
  const [savingNotes, setSavingNotes] = useState(false);
  const empty = t("admin.customers.notProvided");

  const latestOrderWithShip = orders.find((o) => o.shippingAddress?.trim());
  const latestOrderWithBill = orders.find(
    (o) => o.billingAddress?.trim() || o.billingNif?.trim()
  );

  const orderShipping = latestOrderWithShip?.shippingAddress || null;
  const orderBillingParts = latestOrderWithBill
    ? [latestOrderWithBill.billingAddress?.trim(), latestOrderWithBill.billingPostalCode?.trim()]
        .filter(Boolean)
        .join("\n")
    : "";
  const profileBilling = [billingAddress?.trim(), billingPostalCode?.trim()]
    .filter(Boolean)
    .join("\n");

  const shownNif =
    billingNif?.trim() ||
    latestOrderWithBill?.billingNif?.trim() ||
    empty;

  const saveNotes = async () => {
    setSavingNotes(true);
    try {
      const res = await fetch(`/api/users/${customerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminNotes: notes }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast(
          typeof data.error === "string"
            ? data.error
            : t("admin.customers.notesSaveFailed"),
          "error"
        );
        return;
      }
      const trimmed = notes.trim();
      onNotesSaved(trimmed === "" ? null : trimmed);
      toast(t("admin.customers.notesSaved"), "success");
    } catch {
      toast(t("admin.customers.notesSaveFailed"), "error");
    } finally {
      setSavingNotes(false);
    }
  };

  return (
    <div className="space-y-4">
      <Section title={t("admin.customers.ficheAddresses")}>
        <div className="mb-3">
          <Field label={t("admin.customers.billingNif")}>
            <span className="font-medium">{shownNif}</span>
            {!billingNif?.trim() && latestOrderWithBill?.billingNif?.trim() ? (
              <span className="ml-2 text-[11px] text-brand-champagne">
                ({t("admin.customers.fromLatestOrder")})
              </span>
            ) : null}
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <AddressBlock
            label={t("admin.customers.shippingAddress")}
            raw={shippingAddress}
            fallbackRaw={orderShipping}
            t={t}
            empty={empty}
          />
          <AddressBlock
            label={t("admin.customers.billingAddress")}
            raw={profileBilling || null}
            fallbackRaw={orderBillingParts || null}
            t={t}
            empty={empty}
          />
        </div>
      </Section>

      <Section
        title={t("admin.customers.ficheOrders")}
        action={
          <Link
            href="/admin/orders"
            className="text-xs font-medium text-pink-900 hover:underline dark:text-brand-sweet-bianca"
          >
            {t("admin.customers.openOrders")}
          </Link>
        }
      >
        {orders.length === 0 ? (
          <p className="text-sm text-brand-champagne">
            {t("admin.customers.noOrdersYet")}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-md border border-brand-champagne/15 dark:border-white/10">
            <table className="min-w-full text-sm">
              <thead className="bg-[#f7f5f2]/80 text-left text-brand-champagne dark:bg-white/[0.03]">
                <tr>
                  <th className="px-3 py-2 text-[11px] font-medium uppercase tracking-wide">
                    {t("admin.customers.colOrderRef")}
                  </th>
                  <th className="px-3 py-2 text-[11px] font-medium uppercase tracking-wide">
                    {t("admin.customers.colOrderDate")}
                  </th>
                  <th className="px-3 py-2 text-[11px] font-medium uppercase tracking-wide">
                    {t("admin.customers.colOrderStatus")}
                  </th>
                  <th className="px-3 py-2 text-[11px] font-medium uppercase tracking-wide">
                    {t("admin.customers.colOrderTotal")}
                  </th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-champagne/10 dark:divide-white/10">
                {orders.map((order) =>
                  order.id ? (
                    <tr key={order.id}>
                      <td className="px-3 py-2 font-mono text-xs uppercase text-[#211f1c] dark:text-white">
                        #{order.id.slice(0, 8)}
                      </td>
                      <td className="px-3 py-2 text-[#211f1c] dark:text-white/90">
                        {formatWhen(order.createdAt, empty)}
                      </td>
                      <td className="px-3 py-2 text-[#211f1c] dark:text-white/90">
                        {order.status || empty}
                        {order.shopPaymentMethod
                          ? ` · ${order.shopPaymentMethod}`
                          : ""}
                      </td>
                      <td className="px-3 py-2 font-medium text-[#211f1c] dark:text-white">
                        {formatPrice(parseFloat(order.total))}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="text-xs font-medium text-pink-900 hover:underline dark:text-brand-sweet-bianca"
                        >
                          {t("admin.customers.viewOrder")}
                        </Link>
                      </td>
                    </tr>
                  ) : null
                )}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title={t("admin.customers.adminNotes")}>
        <p className="mb-2 text-xs text-brand-champagne">
          {t("admin.customers.adminNotesHint")}
        </p>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={4}
          className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
          placeholder={t("admin.customers.adminNotesPlaceholder")}
        />
        <div className="mt-2 flex justify-end">
          <Button
            type="button"
            onClick={saveNotes}
            disabled={savingNotes || notes === (adminNotes || "")}
            className="bg-pink-900 text-white hover:bg-pink-950"
          >
            {savingNotes
              ? t("admin.customers.savingNotes")
              : t("admin.customers.saveNotes")}
          </Button>
        </div>
      </Section>

      <Section
        title={t("admin.customers.ficheMessages")}
        action={
          <Link
            href="/admin/messages"
            className="text-xs font-medium text-pink-900 hover:underline dark:text-brand-sweet-bianca"
          >
            {t("admin.customers.openMessages")}
          </Link>
        }
      >
        {chatThreads.length === 0 ? (
          <p className="text-sm text-brand-champagne">
            {t("admin.customers.noMessagesYet")}
          </p>
        ) : (
          <ul className="space-y-3">
            {chatThreads.map((thread) => (
              <li
                key={thread.id}
                className="rounded-md border border-brand-champagne/15 bg-[#f7f5f2]/50 p-3 dark:border-white/10 dark:bg-white/[0.03]"
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="text-xs text-brand-champagne">
                    {formatWhen(thread.updatedAt || thread.createdAt, empty)}
                  </span>
                  {!thread.readByAdmin ? (
                    <span className="rounded-full bg-pink-900/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-pink-900 dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca">
                      {t("admin.customers.unreadThread")}
                    </span>
                  ) : null}
                </div>
                <p className="whitespace-pre-wrap text-sm text-[#211f1c] dark:text-white">
                  {thread.message}
                </p>
                {(thread.latestReplies?.length
                  ? thread.latestReplies
                  : thread.adminResponse
                    ? [
                        {
                          id: "legacy",
                          body: thread.adminResponse,
                          createdAt: thread.updatedAt,
                        },
                      ]
                    : []
                ).map((reply) => (
                  <p
                    key={reply.id}
                    className="mt-2 whitespace-pre-wrap border-l-2 border-pink-900/40 pl-2 text-sm text-[#211f1c]/90 dark:text-white/85"
                  >
                    <span className="mb-0.5 block text-[10px] font-medium uppercase tracking-wide text-pink-900 dark:text-brand-sweet-bianca">
                      {t("admin.customers.adminReply")}
                    </span>
                    {reply.body}
                  </p>
                ))}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
