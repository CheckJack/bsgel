"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Download, Loader2, Mail } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/utils";
import { useLanguage } from "@/contexts/language-context";
import { toast } from "@/components/ui/toast";
import { parseOrderShippingAddress } from "@/lib/parse-order-shipping-address";
import { isManualPaymentAwaiting } from "@/lib/order-status-display";
import {
  getOrderAdminActions,
  type OrderStatus as AdminOrderStatus,
} from "@/lib/order-admin-actions";
import { ShipOrderTrackingModal } from "@/components/admin/ship-order-tracking-modal";

type OrderStatus = "PENDING" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED";

interface OrderItem {
  id: string;
  quantity: number;
  price: string;
  product: {
    id: string;
    name: string;
    image: string | null;
  };
}

interface OrderTrainingItem {
  id: string;
  quantity: number;
  price: string;
  program: {
    id: string;
    title: string;
    image: string | null;
  };
  session: {
    id: string;
    startDate: string;
    endDate: string | null;
    location: string | null;
  };
}

interface Order {
  id: string;
  userId: string;
  total: string;
  status: OrderStatus;
  shippingAddress: string | null;
  billingNif?: string | null;
  billingAddress?: string | null;
  billingPostalCode?: string | null;
  shopPaymentMethod?: string | null;
  manualPaymentStatus?: string | null;
  paymentIntentId?: string | null;
  appliedCouponCode?: string | null;
  discountAmount?: string | null;
  shippingAmount?: string | null;
  paymentFeeAmount?: string | null;
  trackingUrl?: string | null;
  taxRate: number | null;
  taxAmount: string | null;
  taxRegion: string | null;
  createdAt: string;
  user: {
    id?: string;
    email: string;
    name: string | null;
  };
  items: OrderItem[];
  trainingItems?: OrderTrainingItem[];
}

function AddressField({ label, value }: { label: string; value?: string | null }) {
  if (!value?.trim()) return null;
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne">{label}</dt>
      <dd className="mt-0.5 text-sm text-[#211f1c] dark:text-white">{value}</dd>
    </div>
  );
}

function paymentMethodLabel(method: string | null | undefined, t: (key: string) => string) {
  switch (method) {
    case "STRIPE_CARD":
      return t("orders.paymentStripeCard");
    case "STRIPE_KLARNA":
      return t("orders.paymentStripeKlarna");
    case "MBWAY":
      return t("orders.paymentMbway");
    case "BANK_TRANSFER":
      return t("orders.paymentBank");
    default:
      return method ? method : t("orders.paymentLegacy");
  }
}

function statusBadgeClass(status: OrderStatus) {
  switch (status) {
    case "PENDING":
      return "bg-[#f4f0eb] text-brand-champagne-dark";
    case "PROCESSING":
      return "bg-brand-sweet-bianca text-pink-900";
    case "SHIPPED":
      return "bg-pink-900 text-white";
    case "DELIVERED":
      return "bg-brand-black text-white";
    case "CANCELLED":
      return "bg-red-50 text-red-700";
    default:
      return "bg-[#f4f0eb] text-brand-champagne-dark";
  }
}

export default function AdminOrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const { t, language } = useLanguage();
  const [order, setOrder] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [manualBusy, setManualBusy] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<OrderStatus>("PROCESSING");
  const [shipModalOpen, setShipModalOpen] = useState(false);

  const fetchOrder = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${params.id}`);
      if (res.ok) {
        const data = await res.json();
        setOrder(data);
        setSelectedStatus(data.status);
      }
    } catch (error) {
      console.error("Failed to fetch order:", error);
    } finally {
      setIsLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    if (params.id && session) {
      fetchOrder();
    }
  }, [params.id, session, fetchOrder]);

  const patchOrder = async (
    payload: {
      status?: AdminOrderStatus;
      manualPaymentAction?: "confirm" | "cancel";
      trackingUrl?: string;
    },
    setBusy: (value: boolean) => void = setActionBusy
  ) => {
    if (!order) return false;

    setBusy(true);

    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        toast(
          typeof data.error === "string" ? data.error : t("orders.statusSaveError"),
          "error"
        );
        return false;
      }

      setOrder(data);
      setSelectedStatus(data.status);
      toast(
        payload.status === "SHIPPED" ? t("orders.shippedEmailSent") : t("orders.statusSaved"),
        "success"
      );
      return true;
    } finally {
      setBusy(false);
    }
  };

  const requestStatusChange = (nextStatus: AdminOrderStatus) => {
    if (!order || nextStatus === order.status) return;
    if (nextStatus === "SHIPPED") {
      setShipModalOpen(true);
      return;
    }
    void patchOrder({ status: nextStatus }, setActionBusy);
  };

  const patchManualPayment = async (action: "confirm" | "cancel") => {
    await patchOrder({ manualPaymentAction: action }, setManualBusy);
  };

  const saveStatus = async () => {
    if (!order || selectedStatus === order.status) return;
    if (selectedStatus === "SHIPPED") {
      setShipModalOpen(true);
      return;
    }
    await patchOrder({ status: selectedStatus }, setStatusBusy);
  };

  const confirmShipWithTracking = async (trackingUrl: string) => {
    const ok = await patchOrder({ status: "SHIPPED", trackingUrl }, setActionBusy);
    if (ok) {
      setShipModalOpen(false);
      setSelectedStatus("SHIPPED");
    }
  };

  const parsedShipping = useMemo(
    () => parseOrderShippingAddress(order?.shippingAddress),
    [order?.shippingAddress]
  );

  const formatTrainingSessionDate = (value: string) =>
    new Date(value).toLocaleDateString(language === "pt" ? "pt-PT" : "en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });

  const getStatusLabel = (status: OrderStatus) => {
    const map: Record<OrderStatus, string> = {
      PENDING: t("orders.pending"),
      PROCESSING: t("orders.processing"),
      SHIPPED: t("orders.shipped"),
      DELIVERED: t("orders.delivered"),
      CANCELLED: t("orders.cancelled"),
    };
    return map[status];
  };

  const getWorkflowMessage = (current: Order) => {
    if (isManualPaymentAwaiting(current)) {
      return t("orders.workflowPendingManual");
    }
    const hasProducts = current.items.length > 0;
    const hasTraining = (current.trainingItems?.length ?? 0) > 0;

    switch (current.status) {
      case "PENDING":
        return t("orders.workflowPendingManual");
      case "PROCESSING":
        return hasTraining && !hasProducts
          ? t("orders.workflowProcessingTraining")
          : t("orders.workflowProcessing");
      case "SHIPPED":
        return t("orders.workflowShipped");
      case "DELIVERED":
        return t("orders.workflowDelivered");
      case "CANCELLED":
        return t("orders.workflowCancelled");
      default:
        return "";
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-brand-champagne/25 border-t-pink-900" />
          <span className="text-xs uppercase tracking-[0.16em] text-brand-champagne">
            {t("orders.title")}
          </span>
        </div>
      </div>
    );
  }

  if (!order || !session || session.user.role !== "ADMIN") {
    return (
      <div className="px-4 py-8 text-center">
        <p className="text-brand-champagne">{t("orders.notFound")}</p>
        <Button
          onClick={() => router.push("/admin/orders")}
          className="mt-4 bg-brand-black text-white hover:bg-pink-900"
        >
          {t("orders.backToOrders")}
        </Button>
      </div>
    );
  }

  const trainingItems = order.trainingItems ?? [];
  const productSubtotal = order.items.reduce(
    (sum, item) => sum + parseFloat(item.price) * item.quantity,
    0
  );
  const trainingSubtotal = trainingItems.reduce(
    (sum, item) => sum + parseFloat(item.price) * item.quantity,
    0
  );
  const subtotal = productSubtotal + trainingSubtotal;
  const shipping = order.shippingAmount ? parseFloat(order.shippingAmount) : 0;
  const paymentFeeAmount = order.paymentFeeAmount
    ? parseFloat(order.paymentFeeAmount)
    : 0;
  const discountAmount = order.discountAmount ? parseFloat(order.discountAmount) : 0;
  const couponCode = order.appliedCouponCode?.trim() || "";
  const total = parseFloat(order.total);
  const awaitingManual = isManualPaymentAwaiting(order);
  const adminActions = getOrderAdminActions(order);
  const quickActions = adminActions.filter((action) => action.type === "set_status");

  const brandCard =
    "border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-brand-champagne/15 pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/admin/orders"
            className="mb-2 inline-flex items-center gap-1 text-sm text-brand-champagne transition-colors hover:text-pink-900"
          >
            <ArrowLeft className="size-4" />
            {t("orders.backToOrders")}
          </Link>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
            Bio Sculpture
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
            {t("orderConfirmation.orderNumber", { id: order.id.slice(0, 8) })}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne">
            {new Date(order.createdAt).toLocaleString(language === "pt" ? "pt-PT" : "en-GB")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="inline-flex items-center gap-2 border-brand-champagne/30"
            onClick={() => {
              window.open(`/api/orders/${order.id}/invoice`, "_blank");
            }}
          >
            <Download className="h-4 w-4" />
            {awaitingManual
              ? t("orderConfirmation.downloadProforma")
              : t("orderConfirmation.downloadInvoice")}
          </Button>
          <Link
            href={`/admin/emails?${new URLSearchParams({
              userId: order.userId || order.user.id || "",
              email: order.user.email,
              name: order.user.name || "",
            }).toString()}`}
          >
            <Button
              type="button"
              variant="outline"
              className="inline-flex items-center gap-2 border-brand-champagne/30"
            >
              <Mail className="h-4 w-4" />
              {t("admin.emails.orderFollowUp")}
            </Button>
          </Link>
          <span
            className={`inline-flex w-fit rounded-full px-3 py-1 text-sm font-semibold uppercase tracking-wide ${statusBadgeClass(order.status)}`}
          >
            {getStatusLabel(order.status)}
          </span>
        </div>
      </div>

      <Card className={`${brandCard} border-pink-900/15 bg-brand-sweet-bianca/35 dark:bg-brand-sweet-bianca/10`}>
        <CardHeader className="pb-2">
          <CardTitle className="text-base text-[#211f1c] dark:text-white">
            {t("orders.workflowTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-[#211f1c]/85 dark:text-white/80">
          {getWorkflowMessage(order)}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
              {trainingItems.length > 0 && (
                <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
                  <CardHeader>
                    <CardTitle>{t("orders.trainingSection")}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {trainingItems.map((item) => (
                      <div key={item.id} className="flex gap-4 border-b pb-4 last:border-0 last:pb-0">
                        <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-brand-champagne/15">
                          {item.program.image ? (
                            <Image
                              src={item.program.image}
                              alt={item.program.title}
                              fill
                              className="object-cover"
                              sizes="64px"
                              unoptimized={
                                item.program.image.startsWith("data:") ||
                                item.program.image.startsWith("blob:")
                              }
                            />
                          ) : (
                            <div className="flex size-full items-center justify-center text-[10px] font-medium uppercase text-brand-champagne">
                              {t("cart.trainingBadge")}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[#211f1c] dark:text-white">
                            {item.program.title}
                          </p>
                          <p className="mt-1 text-sm text-brand-champagne dark:text-white/55">
                            {formatTrainingSessionDate(item.session.startDate)}
                            {item.session.location ? ` · ${item.session.location}` : ""}
                          </p>
                          <p className="mt-2 text-sm font-medium">
                            {formatPrice(parseFloat(item.price))}
                          </p>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {order.items.length > 0 && (
                <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
                  <CardHeader>
                    <CardTitle>{t("orders.productsSection")}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {order.items.map((item) => (
                      <div key={item.id} className="flex gap-4 border-b pb-4 last:border-0 last:pb-0">
                        <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-[#f4f0eb]">
                          {item.product.image ? (
                            <Image
                              src={item.product.image}
                              alt={item.product.name}
                              fill
                              className="object-contain"
                              sizes="64px"
                            />
                          ) : (
                            <div className="flex size-full items-center justify-center text-[10px] text-brand-champagne/80">
                              —
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[#211f1c] dark:text-white">
                            {item.product.name}
                          </p>
                          <p className="mt-1 text-sm text-brand-champagne dark:text-white/55">
                            {t("orders.quantity")}: {item.quantity}
                          </p>
                          <p className="mt-2 text-sm font-medium">
                            {formatPrice(parseFloat(item.price) * item.quantity)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {order.items.length === 0 && trainingItems.length === 0 && (
                <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
                  <CardContent className="py-8 text-center text-brand-champagne">
                    {t("orders.noItems")}
                  </CardContent>
                </Card>
              )}

              <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
                <CardHeader>
                  <CardTitle>{t("orders.summary")}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-brand-champagne">{t("orders.subtotal")}</span>
                    <span>{formatPrice(subtotal)}</span>
                  </div>
                  {discountAmount > 0 ? (
                    <div className="flex justify-between">
                      <span className="text-brand-champagne">
                        {couponCode
                          ? t("orders.discountWithCode", { code: couponCode })
                          : t("orders.discount")}
                      </span>
                      <span>-{formatPrice(discountAmount)}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between">
                    <span className="text-brand-champagne">{t("orders.shipping")}</span>
                    <span>{formatPrice(shipping)}</span>
                  </div>
                  {paymentFeeAmount > 0 ? (
                    <div className="flex justify-between">
                      <span className="text-brand-champagne">{t("orders.paymentFee")}</span>
                      <span>{formatPrice(paymentFeeAmount)}</span>
                    </div>
                  ) : null}
                  {order.taxRegion && (
                    <div className="flex justify-between text-brand-champagne">
                      <span>{order.taxRegion}</span>
                      <span>
                        {order.taxAmount ? formatPrice(parseFloat(order.taxAmount)) : "—"}
                      </span>
                    </div>
                  )}
                  <p className="text-xs text-brand-champagne">{t("orders.ivaIncluded")}</p>
                  <div className="flex justify-between border-t pt-3 text-base font-bold">
                    <span>{t("orders.total")}</span>
                    <span>{formatPrice(total)}</span>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
                <CardHeader>
                  <CardTitle>{t("orders.customerSection")}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p className="font-medium text-[#211f1c] dark:text-white">
                    {order.user.name || "—"}
                  </p>
                  <p className="text-brand-champagne dark:text-white/55">{order.user.email}</p>
                </CardContent>
              </Card>

              <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
                <CardHeader>
                  <CardTitle>{t("orders.paymentSection")}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm text-[#211f1c] dark:text-white/80">
                  <p>
                    <span className="text-brand-champagne">{t("checkout.paymentMethod")}: </span>
                    {paymentMethodLabel(order.shopPaymentMethod, t)}
                  </p>
                  {order.paymentIntentId && (
                    <p className="break-all">
                      <span className="text-brand-champagne">{t("orders.stripePaymentId")}: </span>
                      {order.paymentIntentId}
                    </p>
                  )}
                  {couponCode && (
                    <p>
                      <span className="text-brand-champagne">{t("orders.coupon")}: </span>
                      {couponCode}
                      {discountAmount > 0 ? ` (−${formatPrice(discountAmount)})` : ""}
                    </p>
                  )}
                  {awaitingManual && (
                    <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
                      {t("orders.paymentInfoReadOnly")}
                    </p>
                  )}
                </CardContent>
              </Card>

              {parsedShipping ? (
                <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
                  <CardHeader>
                    <CardTitle>{t("orders.shippingSection")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <dl className="grid gap-3 text-sm sm:grid-cols-2">
                      <AddressField label={t("orders.contactName")} value={parsedShipping.name} />
                      <AddressField label={t("orders.contactEmail")} value={parsedShipping.email} />
                      <AddressField label={t("orders.contactPhone")} value={parsedShipping.phone} />
                      <AddressField
                        label={t("orders.address")}
                        value={parsedShipping.addressLines.join(", ")}
                      />
                      <AddressField label={t("orders.postalCity")} value={parsedShipping.postalCity} />
                      <AddressField label={t("orders.district")} value={parsedShipping.district} />
                      <AddressField label={t("orders.country")} value={parsedShipping.country} />
                    </dl>
                  </CardContent>
                </Card>
              ) : order.shippingAddress ? (
                <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
                  <CardHeader>
                    <CardTitle>{t("orders.shippingSection")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="whitespace-pre-wrap text-sm text-gray-700 dark:text-gray-300">
                      {order.shippingAddress}
                    </p>
                  </CardContent>
                </Card>
              ) : null}

              {(order.billingNif ||
                order.billingAddress ||
                order.billingPostalCode) && (
                <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
                  <CardHeader>
                    <CardTitle>{t("orders.billingSection")}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    {order.billingNif && (
                      <p>
                        <span className="text-brand-champagne">{t("orders.nif")}: </span>
                        {order.billingNif}
                      </p>
                    )}
                    {order.billingAddress && (
                      <p className="whitespace-pre-wrap">{order.billingAddress}</p>
                    )}
                    {order.billingPostalCode && (
                      <p>
                        <span className="text-brand-champagne">
                          {t("orders.billingPostalCode")}:{" "}
                        </span>
                        {order.billingPostalCode}
                      </p>
                    )}
                  </CardContent>
                </Card>
              )}
        </div>

        <div className="lg:col-span-1">
          <div className="lg:sticky lg:top-6">
            <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
              <CardHeader>
                <CardTitle>{t("orders.orderActionsTitle")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-brand-champagne">
                    {t("orders.orderStatus")}
                  </p>
                  <p
                    className={`mt-2 inline-flex rounded-full px-3 py-1 text-sm font-semibold uppercase tracking-wide ${statusBadgeClass(order.status)}`}
                  >
                    {getStatusLabel(order.status)}
                  </p>
                </div>

                {awaitingManual && (
                  <div className="space-y-3 border-t pt-4">
                    <p className="text-sm font-semibold text-[#211f1c] dark:text-white">
                      {t("orders.paymentStep")}
                    </p>
                    <p className="text-xs text-brand-champagne dark:text-white/55">
                      {t("orders.paymentActionsHint")}
                    </p>
                    <Button
                      className="w-full bg-brand-black text-white hover:bg-pink-900"
                      disabled={manualBusy || actionBusy}
                      onClick={() => patchManualPayment("confirm")}
                    >
                      {manualBusy ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        t("orders.confirmPaymentReceived")
                      )}
                    </Button>
                    <Button
                      className="w-full"
                      variant="outline"
                      disabled={manualBusy || actionBusy}
                      onClick={() => patchManualPayment("cancel")}
                    >
                      {t("orders.cancelOrder")}
                    </Button>
                  </div>
                )}

                {!awaitingManual && quickActions.length > 0 && (
                  <div className="space-y-3 border-t pt-4">
                    <p className="text-sm font-semibold text-[#211f1c] dark:text-white">
                      {t("orders.fulfilmentStep")}
                    </p>
                    {quickActions.map((action) =>
                      action.type === "set_status" ? (
                        <Button
                          key={action.status}
                          className={
                            action.variant === "outline"
                              ? "w-full border-brand-champagne/30"
                              : "w-full bg-brand-black text-white hover:bg-pink-900"
                          }
                          variant={action.variant === "outline" ? "outline" : "default"}
                          disabled={actionBusy || manualBusy || statusBusy}
                          onClick={() => requestStatusChange(action.status)}
                        >
                          {actionBusy ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            t(action.labelKey)
                          )}
                        </Button>
                      ) : null
                    )}
                  </div>
                )}

                {order.trackingUrl ? (
                  <div className="space-y-2 border-t pt-4">
                    <p className="text-sm font-semibold text-[#211f1c] dark:text-white">
                      {t("orders.trackingLink")}
                    </p>
                    <a
                      href={order.trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="break-all text-sm text-pink-900 underline hover:text-brand-black dark:text-brand-sweet-bianca"
                    >
                      {order.trackingUrl}
                    </a>
                  </div>
                ) : null}

                <div className="space-y-3 border-t pt-4">
                  <p className="text-sm font-semibold text-[#211f1c] dark:text-white">
                    {t("orders.statusOverride")}
                  </p>
                  <select
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value as OrderStatus)}
                    className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:border-brand-champagne focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-white/5 dark:text-white"
                    disabled={actionBusy || manualBusy || statusBusy}
                  >
                    <option value="PENDING">{t("orders.pending")}</option>
                    <option value="PROCESSING">{t("orders.processing")}</option>
                    <option value="SHIPPED">{t("orders.shipped")}</option>
                    <option value="DELIVERED">{t("orders.delivered")}</option>
                    <option value="CANCELLED">{t("orders.cancelled")}</option>
                  </select>
                  <Button
                    className="w-full border-brand-champagne/30"
                    variant="outline"
                    onClick={saveStatus}
                    disabled={
                      statusBusy ||
                      actionBusy ||
                      manualBusy ||
                      selectedStatus === order.status
                    }
                  >
                    {statusBusy ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      t("orders.saveStatus")
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <ShipOrderTrackingModal
        isOpen={shipModalOpen}
        isSubmitting={actionBusy || statusBusy}
        initialUrl={order.trackingUrl}
        onClose={() => setShipModalOpen(false)}
        onConfirm={(trackingUrl) => {
          void confirmShipWithTracking(trackingUrl);
        }}
      />
    </div>
  );
}
