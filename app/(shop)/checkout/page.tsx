"use client";

import { useEffect, useRef, useState } from "react";
import { Lock } from "lucide-react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  CardElement,
  CardNumberElement,
  Elements,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPrice, toast } from "@/lib/utils";
import { useCart } from "@/contexts/cart-context";
import { useLanguage } from "@/contexts/language-context";
import Image from "next/image";
import { getStripe } from "@/lib/stripe-browser";
import type { CheckoutPaymentChoice } from "@/components/checkout/payment-method-brands";
import type { OfflinePaymentDetails } from "@/lib/checkout/offline-payment-instructions";
import {
  calculatePaymentFee,
  checkoutChoiceToPaymentMethod,
  DEFAULT_PAYMENT_FEE_CONFIG,
  type PaymentFeeConfig,
} from "@/lib/checkout/payment-fees-shared";
import {
  parseStoredShippingAddress,
  splitFullName,
  type CheckoutShippingFields,
} from "@/lib/checkout/checkout-address";
import {
  PORTUGAL_COUNTRY_NAME,
  formatPortugalPostalCode,
  maskPortugalPostalCodeInput,
  type PortugalShippingErrorCode,
} from "@/lib/checkout/portugal-shipping-shared";
import { resolveEffectiveUnitPrice } from "@/lib/pricing/effective-price";
import { PaymentMethodSection } from "@/components/checkout/payment-method-section";
import {
  readStoredCartCoupon,
  storeCartCoupon,
  translateCouponError,
} from "@/lib/cart/cart-coupon";

function billingAddressFromShipping(address: {
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
}): string {
  const street = [address.addressLine1, address.addressLine2]
    .map((part) => (part || "").trim())
    .filter(Boolean)
    .join(", ");
  return [street, (address.city || "").trim()].filter(Boolean).join("\n");
}

interface ShippingAddress {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  postalCode: string;
  district: string;
  country: string;
}

function CheckoutForm() {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const { data: session } = useSession();
  const { items, trainingItems, isLoading, clearCart } = useCart();
  const { t, language } = useLanguage();
  const initialName = splitFullName(session?.user?.name || "");
  const [shippingAddress, setShippingAddress] = useState<ShippingAddress>({
    firstName: initialName.firstName,
    lastName: initialName.lastName,
    email: session?.user?.email || "",
    phone: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    postalCode: "",
    district: "",
    country: PORTUGAL_COUNTRY_NAME,
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: string;
    description?: string;
    freeShipping?: boolean;
    forcePaidShipping?: boolean;
  } | null>(null);
  const [couponError, setCouponError] = useState("");
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
  const [shippingInfo, setShippingInfo] = useState<{
    shippingAmount: number;
    shippingZone: string;
    isFreeShipping: boolean;
  } | null>(null);
  const [shippingError, setShippingError] = useState("");
  const [isCalculatingShipping, setIsCalculatingShipping] = useState(false);
  const [billingNif, setBillingNif] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [billingPostalCode, setBillingPostalCode] = useState("");
  const [billingSameAsShipping, setBillingSameAsShipping] = useState(true);
  const storedCouponAttempted = useRef(false);
  type PaymentChoice = CheckoutPaymentChoice;
  const [paymentChoice, setPaymentChoice] = useState<PaymentChoice>("CARD");
  const [offlineDetails, setOfflineDetails] = useState<OfflinePaymentDetails | null>(null);
  const [offlineExpiryDays, setOfflineExpiryDays] = useState(5);
  const [paymentFees, setPaymentFees] = useState<PaymentFeeConfig>({
    ...DEFAULT_PAYMENT_FEE_CONFIG,
  });
  const [showAllOrderItems, setShowAllOrderItems] = useState(false);

  useEffect(() => {
    fetch("/api/checkout/offline-payment-copy")
      .then((r) => r.json())
      .then((d) => {
        if (d?.details) {
          setOfflineDetails({
            mbwayPhone: d.details.mbwayPhone || "",
            bankAccountName: d.details.bankAccountName || "",
            bankName: d.details.bankName || "",
            bankIban: d.details.bankIban || "",
            bankBic: d.details.bankBic || "",
          });
        }
        if (typeof d?.expiryDays === "number") {
          setOfflineExpiryDays(d.expiryDays);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch("/api/checkout/payment-fees")
      .then((r) => r.json())
      .then((d) => {
        if (d?.fees) {
          setPaymentFees({ ...DEFAULT_PAYMENT_FEE_CONFIG, ...d.fees });
        }
      })
      .catch(() => {});
  }, []);

  // Load saved shipping address and prefill contact fields from the logged-in profile
  useEffect(() => {
    const loadSavedAddress = async () => {
      if (!session?.user?.id) return;

      try {
        const res = await fetch("/api/users/profile");
        if (!res.ok) {
          const fromSession = splitFullName(session?.user?.name || "");
          setShippingAddress((prev) => ({
            ...prev,
            firstName: prev.firstName || fromSession.firstName,
            lastName: prev.lastName || fromSession.lastName,
            email: prev.email || session?.user?.email || "",
          }));
          return;
        }

        const data = await res.json();
        const user = data.user;
        const fromName = splitFullName(user?.name || session?.user?.name || "");
        const profilePhone = typeof user?.phone === "string" ? user.phone : "";
        const profileEmail = user?.email || session?.user?.email || "";

        const saved: Partial<CheckoutShippingFields> =
          parseStoredShippingAddress(user?.shippingAddress) || {};

        setShippingAddress((prev) => ({
          firstName: prev.firstName || saved.firstName || fromName.firstName || "",
          lastName: prev.lastName || saved.lastName || fromName.lastName || "",
          email: prev.email || saved.email || profileEmail || "",
          phone: prev.phone || saved.phone || profilePhone || "",
          addressLine1: prev.addressLine1 || saved.addressLine1 || "",
          addressLine2: prev.addressLine2 || saved.addressLine2 || "",
          city: prev.city || saved.city || "",
          postalCode: prev.postalCode || saved.postalCode || "",
          district: prev.district || saved.district || "",
          country: PORTUGAL_COUNTRY_NAME,
        }));

        if (user?.billingNif) {
          setBillingNif((prev) => prev || String(user.billingNif));
        }
        if (user?.billingAddress) {
          setBillingAddress((prev) => prev || String(user.billingAddress));
          const savedBilling = String(user.billingAddress).trim();
          const savedBillingPostal = formatPortugalPostalCode(user?.billingPostalCode);
          const matchesShipping =
            savedBilling === billingAddressFromShipping(saved) &&
            (!savedBillingPostal ||
              savedBillingPostal === formatPortugalPostalCode(saved.postalCode));
          if (!matchesShipping) setBillingSameAsShipping(false);
        }
        if (user?.billingPostalCode) {
          setBillingPostalCode((prev) =>
            prev || maskPortugalPostalCodeInput(String(user.billingPostalCode))
          );
        }
      } catch (error) {
        console.error("Failed to load saved address:", error);
        const fromSession = splitFullName(session?.user?.name || "");
        setShippingAddress((prev) => ({
          ...prev,
          firstName: prev.firstName || fromSession.firstName,
          lastName: prev.lastName || fromSession.lastName,
          email: prev.email || session?.user?.email || "",
        }));
      }
    };
    loadSavedAddress();
  }, [session]);

  const getSubtotal = () =>
    items.reduce(
      (sum, item) =>
        sum +
        resolveEffectiveUnitPrice(item.product.price, item.product.salePrice) * item.quantity,
      0
    ) +
    trainingItems.reduce((sum, item) => sum + parseFloat(item.program.price), 0);

  const formatTrainingSessionDate = (value: string) =>
    new Date(value).toLocaleDateString(language === "pt" ? "pt-PT" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const applyCouponCode = async (rawCode: string) => {
    const code = rawCode.trim();
    if (!code) {
      setCouponError(t("checkout.couponEnterCode"));
      return;
    }

    setIsApplyingCoupon(true);
    setCouponError("");

    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          subtotal: getSubtotal(),
          cartItems: items.map((item) => ({
            productId: item.product.id,
            quantity: item.quantity,
          })),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setCouponError(translateCouponError(data?.error, t));
        setAppliedCoupon(null);
        storeCartCoupon(null);
        return;
      }

      if (data.valid) {
        setAppliedCoupon({
          code: data.coupon.code,
          discountAmount: data.discountAmount,
          description: data.coupon.description,
          freeShipping: Boolean(data.freeShipping ?? data.coupon?.freeShipping),
          forcePaidShipping: Boolean(
            data.forcePaidShipping ?? data.coupon?.forcePaidShipping
          ),
        });
        setCouponCode(data.coupon.code);
        setCouponError("");
        storeCartCoupon(data.coupon.code);
      }
    } catch {
      setCouponError(t("checkout.couponFailed"));
      setAppliedCoupon(null);
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  // Coupon chosen in the cart is re-validated here before it affects the order.
  useEffect(() => {
    if (storedCouponAttempted.current || isLoading || items.length === 0) return;
    storedCouponAttempted.current = true;
    const stored = readStoredCartCoupon();
    if (!stored || appliedCoupon) return;
    setCouponCode(stored);
    void applyCouponCode(stored);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once when the cart is ready
  }, [isLoading, items.length]);

  const shippingErrorFromCode = (code?: string) => {
    switch (code as PortugalShippingErrorCode | undefined) {
      case "COUNTRY_NOT_PORTUGAL":
        return t("checkout.portugalOnlyDelivery");
      case "INVALID_POSTAL_CODE":
        return t("checkout.invalidPostalCode");
      case "NO_SHIPPING_ZONE":
        return t("checkout.noShippingZone");
      case "POSTAL_REQUIRED":
        return t("checkout.postalRequired");
      default:
        return t("checkout.invalidPostalCode");
    }
  };

  // Calculate shipping when postal code or subtotal changes
  useEffect(() => {
    const calculateShippingForPostalCode = async () => {
      const subtotal = getSubtotal();
      const discount = appliedCoupon ? parseFloat(appliedCoupon.discountAmount) : 0;
      const subtotalAfterDiscount = Math.max(0, subtotal - discount);

      if (!shippingAddress.postalCode || (items.length === 0 && trainingItems.length === 0)) {
        setShippingInfo(null);
        setShippingError("");
        return;
      }

      const formatted = formatPortugalPostalCode(shippingAddress.postalCode);
      if (!formatted) {
        setShippingInfo(null);
        // Only show error once the user has typed a full-looking code
        const digits = shippingAddress.postalCode.replace(/\D/g, "");
        setShippingError(
          digits.length >= 7 ? t("checkout.invalidPostalCode") : ""
        );
        return;
      }

      setIsCalculatingShipping(true);
      try {
        const shipRes = await fetch("/api/shipping/calculate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subtotal: subtotalAfterDiscount,
            postalCode: formatted,
            country: PORTUGAL_COUNTRY_NAME,
            forcePaidShipping: Boolean(
              appliedCoupon?.forcePaidShipping && !appliedCoupon?.freeShipping
            ),
          }),
        });
        if (shipRes.ok) {
          const data = await shipRes.json();
          setShippingInfo(data);
          setShippingError("");
        } else {
          const errJson = await shipRes.json().catch(() => ({} as { code?: string }));
          setShippingInfo(null);
          setShippingError(shippingErrorFromCode(errJson.code));
        }
      } catch (error) {
        console.error("Error calculating shipping:", error);
        setShippingInfo(null);
        setShippingError(t("checkout.invalidPostalCode"));
      } finally {
        setIsCalculatingShipping(false);
      }
    };

    calculateShippingForPostalCode();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- getSubtotal/t stable enough for postal-driven calc
  }, [shippingAddress.postalCode, items, trainingItems, appliedCoupon]);

  const cartLineCount = items.length + trainingItems.length;

  if (isLoading) {
    return <div className="text-center py-8">{t("checkout.loading")}</div>;
  }

  if (cartLineCount === 0) {
    return (
      <div className="text-center py-8">
        <p className="mb-4">{t("checkout.cartEmpty")}</p>
        <Button onClick={() => router.push("/products")}>{t("cart.continueShopping")}</Button>
      </div>
    );
  }

  const subtotal = getSubtotal();
  const discount = appliedCoupon ? parseFloat(appliedCoupon.discountAmount) : 0;
  const subtotalAfterDiscount = Math.max(0, subtotal - discount);
  const couponFreeShipping = Boolean(appliedCoupon?.freeShipping);
  const couponForcePaidShipping =
    Boolean(appliedCoupon?.forcePaidShipping) && !couponFreeShipping;
  const shipping = couponFreeShipping ? 0 : shippingInfo?.shippingAmount || 0;
  const showFreeShipping =
    !couponForcePaidShipping &&
    (couponFreeShipping || Boolean(shippingInfo?.isFreeShipping));
  const paymentFee = calculatePaymentFee(
    checkoutChoiceToPaymentMethod(paymentChoice),
    subtotalAfterDiscount + shipping,
    paymentFees
  );
  const total = subtotalAfterDiscount + shipping + paymentFee;
  const shippingKnown = couponFreeShipping || Boolean(shippingInfo);
  const orderLines = [
    ...trainingItems.map((item) => ({ kind: "training" as const, item })),
    ...items.map((item) => ({ kind: "product" as const, item })),
  ];
  const visibleOrderLines =
    orderLines.length > 2 && !showAllOrderItems ? orderLines.slice(0, 2) : orderLines;
  const hiddenOrderCount = Math.max(0, orderLines.length - 2);

  const assertPortugalShippingReady = (): boolean => {
    const formatted = formatPortugalPostalCode(shippingAddress.postalCode);
    if (!formatted) {
      const msg = t("checkout.invalidPostalCode");
      setShippingError(msg);
      setError(msg);
      toast(msg, "error");
      return false;
    }
    if (!shippingInfo || shippingError) {
      const msg = shippingError || t("checkout.noShippingZone");
      setShippingError(msg);
      setError(msg);
      toast(msg, "error");
      return false;
    }
    return true;
  };

  const handlePlaceOrder = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isProcessing) return;
    setError("");
    if (!assertPortugalShippingReady()) {
      setIsProcessing(false);
      return;
    }

    const stripeSdk = stripe;
    const elementsSdk = elements;

    const needsStripe = paymentChoice === "CARD" || paymentChoice === "KLARNA";
    if (needsStripe && !stripeSdk) {
      setError(t("checkout.cardUnavailable"));
      return;
    }

    setIsProcessing(true);

    try {
      const safePostal =
        formatPortugalPostalCode(shippingAddress.postalCode) ||
        shippingAddress.postalCode;
      const addressForOrder = {
        ...shippingAddress,
        postalCode: safePostal,
        country: PORTUGAL_COUNTRY_NAME,
      };
      const formattedAddress = `${addressForOrder.firstName} ${addressForOrder.lastName}\n${addressForOrder.email}\n${addressForOrder.phone}\n${addressForOrder.addressLine1}${addressForOrder.addressLine2 ? `\n${addressForOrder.addressLine2}` : ""}\n${addressForOrder.postalCode} ${addressForOrder.city}\n${addressForOrder.district}\n${addressForOrder.country}`;

      const addressJson = JSON.stringify(addressForOrder);
      const nifTrim = billingNif.trim();
      const billingTrim = billingSameAsShipping
        ? billingAddressFromShipping(addressForOrder)
        : billingAddress.trim();
      const billingPostalTrim = billingSameAsShipping
        ? safePostal
        : formatPortugalPostalCode(billingPostalCode) || billingPostalCode.trim();
      const fullName = `${shippingAddress.firstName} ${shippingAddress.lastName}`.trim();
      if (session?.user?.id) {
        try {
          await fetch("/api/users/profile", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: fullName || undefined,
              phone: shippingAddress.phone,
              shippingAddress: addressJson,
              billingNif: nifTrim,
              billingAddress: billingTrim,
              billingPostalCode: billingPostalTrim,
            }),
          });
        } catch (error) {
          console.error("Failed to save address to profile:", error);
        }
      }

      const orderBodyBase = {
        shippingAddress: formattedAddress,
        postalCode: addressForOrder.postalCode,
        couponCode: appliedCoupon?.code || null,
        billingNif: nifTrim,
        billingAddress: billingTrim,
        billingPostalCode: billingPostalTrim,
        shippingStructured: addressForOrder,
      };

      if (paymentChoice === "MBWAY" || paymentChoice === "BANK") {
        const orderRes = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...orderBodyBase,
            shopPaymentMethod: paymentChoice === "MBWAY" ? "MBWAY" : "BANK_TRANSFER",
          }),
        });
        const errJson = orderRes.ok
          ? null
          : await orderRes.json().catch(() => ({} as { error?: string; code?: string }));
        if (!orderRes.ok) {
          const msg = errJson?.code
            ? shippingErrorFromCode(errJson.code)
            : errJson?.error || t("checkout.orderFailed");
          throw new Error(msg);
        }
        const order = await orderRes.json();
        await clearCart();
        storeCartCoupon(null);
        if (session?.user?.id) {
          router.push(`/orders/${order.id}`);
        } else {
          router.push(`/checkout/success?orderId=${encodeURIComponent(order.id)}`);
        }
        return;
      }

      if (paymentChoice === "KLARNA") {
        const res = await fetch("/api/payments/create-intent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            shippingAddress: formattedAddress,
            postalCode: addressForOrder.postalCode,
            couponCode: appliedCoupon?.code || null,
            paymentMode: "klarna",
            billingNif: nifTrim,
            billingAddress: billingTrim,
            billingPostalCode: billingPostalTrim,
            shippingStructured: addressForOrder,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.clientSecret) {
          throw new Error(
            data.code ? shippingErrorFromCode(data.code) : data.error || t("checkout.paymentIntentFailed")
          );
        }
        const { error: kErr } = await stripeSdk!.confirmKlarnaPayment(data.clientSecret, {
          return_url: `${window.location.origin}/checkout/payment-return`,
        });
        if (kErr) {
          setError(kErr.message || t("checkout.klarnaFailed"));
          setIsProcessing(false);
          return;
        }
        return;
      }

      const res = await fetch("/api/payments/create-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shippingAddress: formattedAddress,
          postalCode: addressForOrder.postalCode,
          couponCode: appliedCoupon?.code || null,
          paymentMode: "card",
          billingNif: nifTrim,
          billingAddress: billingTrim,
          billingPostalCode: billingPostalTrim,
          shippingStructured: addressForOrder,
        }),
      });

      const data = await res
        .json()
        .catch(() => ({} as { clientSecret?: string; error?: string; code?: string }));
      const clientSecret = data.clientSecret;

      if (!res.ok || !clientSecret) {
        throw new Error(
          data.code ? shippingErrorFromCode(data.code) : data.error || t("checkout.paymentIntentFailed")
        );
      }

      const cardElement =
        elementsSdk?.getElement(CardNumberElement) || elementsSdk?.getElement(CardElement);
      if (!cardElement) {
        throw new Error(t("checkout.cardUnavailable"));
      }

      const { error: paymentError, paymentIntent } = await stripeSdk!.confirmCardPayment(clientSecret, {
        payment_method: {
          card: cardElement,
        },
      });

      if (paymentError) {
        setError(paymentError.message || t("checkout.paymentFailed"));
        setIsProcessing(false);
        return;
      }

      if (paymentIntent?.status === "succeeded") {
        const orderRes = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...orderBodyBase,
            paymentIntentId: paymentIntent.id,
            shopPaymentMethod: "STRIPE_CARD",
          }),
        });

        if (orderRes.ok) {
          const order = await orderRes.json();
          await clearCart();
          storeCartCoupon(null);
          if (session?.user?.id) {
            router.push(`/orders/${order.id}`);
          } else {
            router.push(`/checkout/success?orderId=${encodeURIComponent(order.id)}`);
          }
        } else {
          const lookup = await fetch(
            `/api/orders/lookup-by-payment-intent?payment_intent=${encodeURIComponent(paymentIntent.id)}`
          );
          const existing = lookup.ok ? await lookup.json() : null;
          if (existing?.id) {
            await clearCart();
            storeCartCoupon(null);
            if (session?.user?.id) {
              router.push(`/orders/${existing.id}`);
            } else {
              router.push(`/checkout/success?orderId=${encodeURIComponent(existing.id)}`);
            }
            return;
          }
          const ed = await orderRes.json().catch(() => ({} as { error?: string }));
          throw new Error(ed.error || t("checkout.orderFailed"));
        }
      }
    } catch (err: any) {
      setError(err.message || t("checkout.genericError"));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAddressChange = (field: keyof ShippingAddress, value: string) => {
    if (field === "country") return;
    setShippingAddress((prev) => ({ ...prev, [field]: value }));
  };

  const handleApplyCoupon = () => applyCouponCode(couponCode);

  const handleRemoveCoupon = () => {
    setCouponCode("");
    setAppliedCoupon(null);
    setCouponError("");
    storeCartCoupon(null);
  };

  const placeOrderDisabled =
    isProcessing ||
    ((paymentChoice === "CARD" || paymentChoice === "KLARNA") && !stripe);
  const placeOrderLabel = isProcessing
    ? t("checkout.processing")
    : `${t("checkout.placeOrder")} ${formatPrice(total)}`;

  return (
    <form
      onSubmit={handlePlaceOrder}
      className="flex flex-col gap-4 pb-[calc(7.25rem+env(safe-area-inset-bottom,0px))] sm:gap-6 md:gap-8 lg:flex-row lg:items-start lg:pb-0"
    >
      <div className="order-2 flex-1 space-y-4 sm:space-y-6 lg:order-1">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg sm:text-xl">{t("checkout.shippingInformation")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">{t("checkout.firstName")} *</label>
              <Input
                placeholder={t("checkout.firstNamePlaceholder")}
                value={shippingAddress.firstName}
                onChange={(e) => handleAddressChange("firstName", e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">{t("checkout.lastName")} *</label>
              <Input
                placeholder={t("checkout.lastNamePlaceholder")}
                value={shippingAddress.lastName}
                onChange={(e) => handleAddressChange("lastName", e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">{t("checkout.email")} *</label>
            <Input
              type="email"
              placeholder={t("checkout.emailPlaceholder")}
              value={shippingAddress.email}
              onChange={(e) => handleAddressChange("email", e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">{t("checkout.phoneNumber")} *</label>
            <Input
              type="tel"
              placeholder={t("checkout.phonePlaceholder")}
              value={shippingAddress.phone}
              onChange={(e) => handleAddressChange("phone", e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">{t("checkout.addressLine1")} *</label>
            <Input
              placeholder={t("checkout.addressLine1Placeholder")}
              value={shippingAddress.addressLine1}
              onChange={(e) => handleAddressChange("addressLine1", e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">{t("checkout.addressLine2")}</label>
            <Input
              placeholder={t("checkout.addressLine2Placeholder")}
              value={shippingAddress.addressLine2}
              onChange={(e) => handleAddressChange("addressLine2", e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">{t("checkout.postalCode")} *</label>
              <Input
                placeholder={t("checkout.postalCodePlaceholder")}
                value={shippingAddress.postalCode}
                onChange={(e) => {
                  let input = e.target.value;
                  
                  // Remove everything except digits and hyphen
                  let cleaned = input.replace(/[^\d-]/g, "");
                  
                  // Extract only digits to check length
                  let digits = cleaned.replace(/-/g, "");
                  
                  // Limit to 7 digits maximum
                  if (digits.length > 7) {
                    digits = digits.slice(0, 7);
                  }
                  
                  // Format: if we have digits, format as XXXX-XXX
                  let formatted = "";
                  if (digits.length === 0) {
                    formatted = "";
                  } else if (digits.length <= 4) {
                    formatted = digits;
                  } else {
                    // Always format as XXXX-XXX when we have more than 4 digits
                    formatted = digits.slice(0, 4) + "-" + digits.slice(4);
                  }
                  
                  handleAddressChange("postalCode", formatted);
                }}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">{t("checkout.city")} *</label>
              <Input
                placeholder={t("checkout.cityPlaceholder")}
                value={shippingAddress.city}
                onChange={(e) => handleAddressChange("city", e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">{t("checkout.district")} *</label>
            <Input
              placeholder={t("checkout.districtPlaceholder")}
              value={shippingAddress.district}
              onChange={(e) => handleAddressChange("district", e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">{t("checkout.country")} *</label>
            <Input value={PORTUGAL_COUNTRY_NAME} readOnly disabled className="bg-muted/50" />
            <p className="mt-1 text-xs text-muted-foreground">{t("checkout.countryLockedHint")}</p>
          </div>

          {shippingError ? (
            <p className="text-sm text-red-600" role="alert">
              {shippingError}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg sm:text-xl">{t("checkout.billingInformation")}</CardTitle>
          <p className="text-sm text-muted-foreground font-normal mt-1">
            {t("checkout.billingInformationHint")}
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">{t("checkout.billingNif")} *</label>
            <Input
              inputMode="numeric"
              autoComplete="off"
              placeholder={t("checkout.billingNifPlaceholder")}
              value={billingNif}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 9);
                setBillingNif(digits);
              }}
              required
              maxLength={9}
            />
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-sm border border-brand-black/10 bg-[#faf9f7] p-3">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 shrink-0 accent-brand-black"
              checked={billingSameAsShipping}
              onChange={(e) => {
                const next = e.target.checked;
                setBillingSameAsShipping(next);
                if (!next) {
                  setBillingAddress((prev) => prev.trim() || billingAddressFromShipping(shippingAddress));
                  setBillingPostalCode((prev) =>
                    prev.trim() || maskPortugalPostalCodeInput(shippingAddress.postalCode)
                  );
                }
              }}
            />
            <span className="min-w-0">
              <span className="block text-sm font-medium text-brand-black">
                {t("checkout.billingSameAsShipping")}
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {t("checkout.billingSameAsShippingHint")}
              </span>
            </span>
          </label>
          {billingSameAsShipping ? (
            billingAddressFromShipping(shippingAddress) ? (
              <div className="rounded-sm border border-dashed border-brand-black/15 px-3 py-2.5 text-sm text-brand-black/70">
                <p className="whitespace-pre-line">{billingAddressFromShipping(shippingAddress)}</p>
                {shippingAddress.postalCode ? <p>{shippingAddress.postalCode}</p> : null}
              </div>
            ) : null
          ) : (
            <>
              <div>
                <label className="block text-sm font-medium mb-1">{t("checkout.billingAddress")} *</label>
                <Textarea
                  placeholder={t("checkout.billingAddressPlaceholder")}
                  value={billingAddress}
                  onChange={(e) => setBillingAddress(e.target.value)}
                  required
                  rows={4}
                  className="resize-y min-h-[100px]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  {t("checkout.billingPostalCode")} *
                </label>
                <Input
                  inputMode="numeric"
                  autoComplete="postal-code"
                  placeholder={t("checkout.postalCodePlaceholder")}
                  value={billingPostalCode}
                  onChange={(e) =>
                    setBillingPostalCode(maskPortugalPostalCodeInput(e.target.value))
                  }
                  required
                  maxLength={8}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>
      </div>

      <div className="order-1 w-full space-y-4 sm:space-y-6 lg:order-2 lg:w-[min(100%,36rem)] lg:shrink-0">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg sm:text-xl">{t("checkout.orderItems")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 sm:space-y-6">
                {items.length === 0 && trainingItems.length === 0 ? (
                  <p className="py-4 text-center text-sm text-gray-500 sm:text-base">{t("checkout.cartEmpty")}</p>
                ) : (
                  <>
                    {visibleOrderLines.map((line) =>
                      line.kind === "training" ? (
                      <div key={line.item.id} className="flex gap-3 border-b pb-4 last:border-b-0 last:pb-0 sm:gap-4 sm:pb-6">
                        <div className="relative h-20 w-20 flex-shrink-0 overflow-hidden rounded-lg bg-brand-champagne/15 sm:h-24 sm:w-24">
                          {line.item.program.image ? (
                            <Image
                              src={line.item.program.image}
                              alt={line.item.program.title}
                              fill
                              sizes="(max-width: 640px) 80px, 96px"
                              className="object-cover"
                              unoptimized={
                                line.item.program.image.startsWith("data:") ||
                                line.item.program.image.startsWith("blob:")
                              }
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-xs font-medium text-brand-champagne">
                              {t("cart.trainingBadge")}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="mb-1 break-words text-base font-semibold sm:text-lg">
                            {line.item.program.title}
                          </h3>
                          <p className="mb-1 text-xs text-gray-500 sm:text-sm">{t("cart.trainingProgram")}</p>
                          <p className="mb-1 text-xs text-gray-500 sm:text-sm">
                            {formatTrainingSessionDate(line.item.session.startDate)}
                            {line.item.session.location ? ` · ${line.item.session.location}` : ""}
                          </p>
                          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-0">
                            <span className="text-xs text-gray-500 sm:text-sm">{t("checkout.quantity")} 1</span>
                            <span className="text-sm font-semibold sm:text-base">
                              {formatPrice(line.item.program.price)}
                            </span>
                          </div>
                        </div>
                      </div>
                      ) : (
                      <div key={line.item.id} className="flex gap-3 border-b pb-4 last:border-b-0 last:pb-0 sm:gap-4 sm:pb-6">
                        <div className="relative h-20 w-20 flex-shrink-0 overflow-hidden rounded-lg bg-gray-100 sm:h-24 sm:w-24">
                          {line.item.product.image ? (
                            <Image
                              src={line.item.product.image}
                              alt={line.item.product.name}
                              fill
                              sizes="(max-width: 640px) 80px, 96px"
                              className="object-contain"
                              priority
                              loading="eager"
                              unoptimized={
                                line.item.product.image?.startsWith("data:") ||
                                line.item.product.image?.startsWith("blob:")
                              }
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-xs text-gray-400">
                              {t("cart.noImage")}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="mb-1 break-words text-base font-semibold sm:text-lg">{line.item.product.name}</h3>
                          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-0">
                            <span className="text-xs text-gray-500 sm:text-sm">
                              {t("checkout.quantity")} {line.item.quantity}
                            </span>
                            <span className="text-sm font-semibold sm:text-base">
                              {formatPrice(
                                resolveEffectiveUnitPrice(
                                  line.item.product.price,
                                  line.item.product.salePrice
                                ) * line.item.quantity
                              )}
                            </span>
                          </div>
                        </div>
                      </div>
                      )
                    )}
                    {orderLines.length > 2 && (
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        onClick={() => setShowAllOrderItems((open) => !open)}
                      >
                        {showAllOrderItems
                          ? t("checkout.seeFewerItems")
                          : t("checkout.seeMoreItems", { count: String(hiddenOrderCount) })}
                      </Button>
                    )}
                  </>
                )}
              </div>
            </CardContent>
          </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg sm:text-xl">{t("checkout.couponCode")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {appliedCoupon ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 p-3 bg-green-50 border border-green-200 rounded-md">
                <div className="min-w-0">
                  <p className="font-medium text-green-800">
                    {t("checkout.couponApplied")}: {appliedCoupon.code}
                  </p>
                  {appliedCoupon.description && (
                    <p className="text-sm text-green-600">{appliedCoupon.description}</p>
                  )}
                  <p className="text-sm font-semibold text-green-700 mt-1">
                    {t("checkout.discount")}: -{formatPrice(parseFloat(appliedCoupon.discountAmount))}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleRemoveCoupon}
                  className="shrink-0 text-red-600 hover:text-red-700"
                >
                  {t("checkout.removeCoupon")}
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex gap-2">
                <Input
                  placeholder={t("checkout.couponCode")}
                  value={couponCode}
                  onChange={(e) => {
                    setCouponCode(e.target.value.toUpperCase());
                    setCouponError("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleApplyCoupon();
                    }
                  }}
                  className="flex-1 min-w-0"
                />
                <Button
                  type="button"
                  onClick={handleApplyCoupon}
                  disabled={isApplyingCoupon || !couponCode.trim()}
                  className="shrink-0"
                >
                  {isApplyingCoupon ? t("checkout.processing") : t("checkout.applyCoupon")}
                </Button>
              </div>
              {couponError && (
                <p className="text-sm text-red-600">{couponError}</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg sm:text-xl">{t("checkout.orderSummary")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex justify-between text-sm sm:text-base">
            <span>{t("checkout.subtotal")}</span>
            <span>{formatPrice(subtotal)}</span>
          </div>
          {appliedCoupon && (
            <div className="flex justify-between text-green-600 text-sm sm:text-base">
              <span>{t("checkout.discount")} ({appliedCoupon.code})</span>
              <span>-{formatPrice(parseFloat(appliedCoupon.discountAmount))}</span>
            </div>
          )}
          <p className="text-xs sm:text-sm text-gray-500">
            {t("checkout.ivaIncluded")}
          </p>
          <div className="flex justify-between text-sm sm:text-base">
            <span>
              {isCalculatingShipping ? (
                <span className="text-gray-500">
                  {t("checkout.shipping")} ({t("checkout.shippingCalculating")})
                </span>
              ) : showFreeShipping ? (
                `${t("checkout.shipping")} (${t("checkout.shippingFree")})`
              ) : (
                t("checkout.shipping")
              )}
            </span>
            <span>
              {isCalculatingShipping ? (
                <span className="text-gray-500">{t("checkout.shippingCalculating")}</span>
              ) : !shippingKnown ? (
                <span className="text-right text-xs text-muted-foreground sm:text-sm">
                  {t("checkout.shippingPending")}
                </span>
              ) : showFreeShipping ? (
                formatPrice(0)
              ) : (
                formatPrice(shipping)
              )}
            </span>
          </div>
          <div className="flex justify-between text-sm sm:text-base">
            <span>
              {t("checkout.paymentFee")}
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                (
                {paymentChoice === "CARD"
                  ? t("checkout.payCardShort")
                  : paymentChoice === "KLARNA"
                    ? t("checkout.payKlarna")
                    : paymentChoice === "MBWAY"
                      ? t("checkout.payMbway")
                      : t("checkout.payBank")}
                )
              </span>
            </span>
            <span>
              {paymentFee > 0 ? formatPrice(paymentFee) : t("checkout.noPaymentFee")}
            </span>
          </div>
          <div className="border-t pt-2 flex justify-between font-bold text-base sm:text-lg">
            <span>{shippingKnown ? t("checkout.total") : t("checkout.totalBeforeShipping")}</span>
            <span>{formatPrice(total)}</span>
          </div>
          {!shippingKnown && !isCalculatingShipping ? (
            <p className="text-right text-xs text-muted-foreground">
              {t("checkout.shippingPendingTotalNote")}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg sm:text-xl">
            {t("checkout.paymentMethod")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <PaymentMethodSection
            paymentChoice={paymentChoice}
            onPaymentChoiceChange={setPaymentChoice}
            offlineDetails={offlineDetails}
            expiryDays={offlineExpiryDays}
            feeBaseAmount={subtotalAfterDiscount + shipping}
            paymentFees={paymentFees}
            isProcessing={isProcessing}
          />
        </CardContent>
      </Card>

      {error ? (
        <div className="p-3 text-sm text-red-600 bg-red-50 rounded-md">
          {error}
        </div>
      ) : null}

      {/* Desktop / large screens — CTA in summary column */}
      <Button
        type="submit"
        className="hidden w-full lg:inline-flex"
        size="lg"
        disabled={placeOrderDisabled}
      >
        {placeOrderLabel}
      </Button>
      <p className="hidden items-center justify-center gap-1.5 text-center text-xs text-muted-foreground lg:flex">
        <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>
          {t("checkout.trustSecure")} · {t("checkout.trustVat")} · {t("checkout.trustDelivery")}
        </span>
      </p>
      </div>

      {/* Mobile — sticky bottom bar (iOS/Android safe-area) */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#e8e4de] bg-white/95 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] backdrop-blur-sm lg:hidden"
        style={{
          paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))",
          paddingLeft: "max(1rem, env(safe-area-inset-left, 0px))",
          paddingRight: "max(1rem, env(safe-area-inset-right, 0px))",
        }}
      >
        <div className="mx-auto flex max-w-lg items-center gap-3 px-0 pt-3">
          <div className="min-w-0 shrink">
            <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-brand-black/50">
              {t("checkout.total")}
            </p>
            <p className="truncate text-base font-semibold text-brand-black">
              {formatPrice(total)}
            </p>
            {!shippingKnown ? (
              <p className="truncate text-[10px] text-brand-black/50">+ {t("checkout.shipping").toLowerCase()}</p>
            ) : null}
          </div>
          <Button
            type="submit"
            size="lg"
            disabled={placeOrderDisabled}
            className="min-h-12 flex-1 bg-brand-black text-base font-semibold text-white hover:bg-brand-black/90"
          >
            <Lock className="mr-1.5 h-4 w-4 shrink-0" aria-hidden />
            {isProcessing ? t("checkout.processing") : t("checkout.placeOrder")}
          </Button>
        </div>
        <p className="mx-auto mt-1.5 max-w-lg truncate text-center text-[10px] text-brand-black/45">
          {t("checkout.trustSecure")} · {t("checkout.trustVat")}
        </p>
      </div>
    </form>
  );
}

export default function CheckoutPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { items, trainingItems, isLoading } = useCart();
  const { t, language } = useLanguage();

  // Guests may checkout only with product carts (no training). Pro carts still require login.
  const guestCheckoutAllowed =
    status === "unauthenticated" &&
    items.length > 0 &&
    trainingItems.length === 0;

  useEffect(() => {
    if (status !== "unauthenticated") return;
    if (isLoading) return;
    if (guestCheckoutAllowed) return;
    router.push("/login");
  }, [status, router, isLoading, guestCheckoutAllowed]);

  if (status === "loading" || isLoading) {
    return <div className="container mx-auto px-4 py-8 text-center">{t("checkout.loading")}</div>;
  }

  if (!session && !guestCheckoutAllowed) {
    return null;
  }

  return (
    <div className="container mx-auto px-4 py-4 sm:px-6 sm:py-6 md:py-8">
      <h1 className="mb-4 text-xl font-bold sm:mb-6 sm:text-2xl md:mb-8 md:text-3xl lg:text-4xl">
        {t("checkout.title")}
      </h1>
      {!session ? (
        <p className="mb-4 text-sm text-brand-black/70">
          {language === "en"
            ? "Checking out as a guest. Professional / certification products still require sign-in."
            : "A finalizar como convidado. Produtos profissionais / com certificação continuam a exigir início de sessão."}
        </p>
      ) : null}
      <Elements
        stripe={getStripe()}
        options={{ locale: language === "en" ? "en" : "pt" }}
      >
        <CheckoutForm />
      </Elements>
    </div>
  );
}
