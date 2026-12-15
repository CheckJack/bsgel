"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { parseCartStockResponse, type CartAddResult } from "@/lib/stock-client";
import { useLanguage } from "@/contexts/language-context";
import { toast } from "@/components/ui/toast";

interface CartItem {
  id: string;
  product: {
    id: string;
    slug?: string;
    name: string;
    price: string;
    salePrice?: string | null;
    image: string | null;
    description: string | null;
    categoryId: string | null;
    stockQuantity?: number | null;
    outOfStock?: boolean;
    category: {
      id: string;
      name: string;
      slug: string;
    } | null;
  };
  quantity: number;
}

interface CartTrainingItem {
  id: string;
  sessionId: string;
  bookingId: string | null;
  program: {
    id: string;
    title: string;
    price: string;
    image: string | null;
  };
  session: {
    id: string;
    startDate: string;
    endDate: string;
    location: string | null;
    format: string;
  };
}

export type { CartItem, CartTrainingItem };

interface CartContextType {
  items: CartItem[];
  trainingItems: CartTrainingItem[];
  itemCount: number;
  isLoading: boolean;
  addItem: (productId: string, quantity: number) => Promise<boolean>;
  /** Same as addItem, but returns why it failed so UI can avoid duplicate toasts. */
  addItemDetailed: (
    productId: string,
    quantity: number
  ) => Promise<CartAddResult | "unauthenticated">;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<boolean>;
  removeTrainingItem: (itemId: string) => Promise<boolean>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const { t } = useLanguage();
  const [items, setItems] = useState<CartItem[]>([]);
  const [trainingItems, setTrainingItems] = useState<CartTrainingItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const cartFetchGenerationRef = useRef(0);

  const fetchCart = async () => {
    const generation = ++cartFetchGenerationRef.current;

    try {
      // Guests and logged-in users both use /api/cart (cookie or session).
      const res = await fetch("/api/cart", { credentials: "same-origin" });
      if (generation !== cartFetchGenerationRef.current) {
        return;
      }

      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        setTrainingItems(data.trainingItems || []);
      } else if (!session) {
        setItems([]);
        setTrainingItems([]);
      }
    } catch (error) {
      console.error("Failed to fetch cart:", error);
    } finally {
      if (generation === cartFetchGenerationRef.current) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    fetchCart();
  }, [session?.user?.id]); // Refetch on login/logout (guest merge happens server-side)

  const addItemDetailed = async (
    productId: string,
    quantity: number
  ): Promise<CartAddResult | "unauthenticated"> => {
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ productId, quantity }),
      });

      if (res.status === 403) {
        const data = await res.json().catch(() => ({}));
        if (data?.requiresLogin || data?.code === "CERTIFICATION_REQUIRED") {
          return "unauthenticated";
        }
      }

      const partialLabel = t("stock.partialAdded");
      const result = await parseCartStockResponse(res, partialLabel, t);
      if (result === "ok" || result === "partial") {
        await fetchCart();
      }
      return result;
    } catch (error) {
      console.error("Failed to add item:", error);
      return "blocked";
    }
  };

  const addItem = async (productId: string, quantity: number): Promise<boolean> => {
    const result = await addItemDetailed(productId, quantity);
    return result === "ok" || result === "partial";
  };

  const updateQuantity = async (itemId: string, quantity: number) => {
    if (quantity <= 0) {
      await removeItem(itemId);
      return;
    }

    setItems((current) =>
      current.map((item) => (item.id === itemId ? { ...item, quantity } : item))
    );

    try {
      const res = await fetch(`/api/cart/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity }),
      });

      if (!res.ok) {
        const result = await parseCartStockResponse(res, t("cart.quantityLimited"), t);
        if (result === "blocked") toast(t("cart.addFailedRetry"), "error");
      }
    } catch (error) {
      console.error("Failed to update quantity:", error);
      toast(t("cart.addFailedRetry"), "error");
    } finally {
      await fetchCart();
    }
  };

  const removeItem = async (itemId: string): Promise<boolean> => {
    const generation = ++cartFetchGenerationRef.current;
    let previousItems: CartItem[] = [];

    setItems((current) => {
      previousItems = current;
      return current.filter((item) => item.id !== itemId);
    });

    try {
      const res = await fetch(`/api/cart/${itemId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        if (generation === cartFetchGenerationRef.current) {
          setItems(previousItems);
        }
        toast(t("cart.removeFailed"), "error");
        return false;
      }

      await fetchCart();
      return true;
    } catch (error) {
      console.error("Failed to remove item:", error);
      if (generation === cartFetchGenerationRef.current) {
        setItems(previousItems);
      }
      toast(t("cart.removeFailed"), "error");
      return false;
    }
  };

  const removeTrainingItem = async (itemId: string): Promise<boolean> => {
    const generation = ++cartFetchGenerationRef.current;
    let previousTrainingItems: CartTrainingItem[] = [];

    setTrainingItems((current) => {
      previousTrainingItems = current;
      return current.filter((item) => item.id !== itemId);
    });

    try {
      const res = await fetch(`/api/cart/training/${itemId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        if (generation === cartFetchGenerationRef.current) {
          setTrainingItems(previousTrainingItems);
        }
        toast(t("cart.removeFailed"), "error");
        return false;
      }

      await fetchCart();
      return true;
    } catch (error) {
      console.error("Failed to remove training item:", error);
      if (generation === cartFetchGenerationRef.current) {
        setTrainingItems(previousTrainingItems);
      }
      toast(t("cart.removeFailed"), "error");
      return false;
    }
  };

  const clearCart = async () => {
    try {
      const res = await fetch("/api/cart", {
        method: "DELETE",
      });

      if (res.ok) {
        setItems([]);
        setTrainingItems([]);
      }
    } catch (error) {
      console.error("Failed to clear cart:", error);
    }
  };

  const itemCount =
    items.reduce((sum, item) => sum + item.quantity, 0) + trainingItems.length;

  return (
    <CartContext.Provider
      value={{
        items,
        trainingItems,
        itemCount,
        isLoading,
        addItem,
        addItemDetailed,
        updateQuantity,
        removeItem,
        removeTrainingItem,
        clearCart,
        refreshCart: fetchCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}

