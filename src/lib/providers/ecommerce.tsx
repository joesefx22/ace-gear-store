"use client";

import {
  EcommerceProvider,
  useEcommerce,
} from "@payloadcms/plugin-ecommerce/client/react";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react";

const AUTH_HINT_COOKIE = "ace_auth";
const CART_STORAGE_KEY = "cart";

export const AUTH_CHANGE_EVENT = "ace:auth-change";
export const AUTH_LOGOUT_EVENT = "ace:auth-logout";
export const CART_ACTIVATE_EVENT = "ace:cart-activate";

type CartItemInput = {
  product: number | string;
  variant?: number | string;
};

type EcommerceActions = {
  addItem: (item: CartItemInput, quantity?: number) => Promise<void>;
  incrementItem: (itemID: string) => Promise<void>;
  decrementItem: (itemID: string) => Promise<void>;
  removeItem: (itemID: string) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
  clearSession: () => void;
};

export type StoreCartContextValue = EcommerceActions & {
  cart: any;
  isLoading: boolean;
  isActive: boolean;
  activate: (forceReload?: boolean) => void;
};

const noopAsync = async () => {};
const noop = () => {};

const defaultStoreCartValue: StoreCartContextValue = {
  cart: undefined,
  isLoading: false,
  isActive: false,
  activate: noop,
  addItem: noopAsync,
  incrementItem: noopAsync,
  decrementItem: noopAsync,
  removeItem: noopAsync,
  clearCart: noopAsync,
  refreshCart: noopAsync,
  clearSession: noop,
};

const StoreCartContext = createContext<StoreCartContextValue>(
  defaultStoreCartValue,
);

function hasAuthHintCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((part) => part.trim() === `${AUTH_HINT_COOKIE}=1`);
}

function hasStoredCartId(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    return Boolean(raw && raw.trim().length > 0);
  } catch {
    return false;
  }
}

function isCheckoutPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return /^\/(?:ar|en)\/checkout(?:\/|$)/.test(pathname);
}

export function notifyAuthChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
}

export function notifyAuthLoggedOut(): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(CART_STORAGE_KEY);
      window.localStorage.removeItem(`${CART_STORAGE_KEY}_secret`);
    } catch {}
    window.dispatchEvent(new Event(AUTH_LOGOUT_EVENT));
  }
}

function EcommerceBridge({
  actionsRef,
  onStateChange,
}: {
  actionsRef: MutableRefObject<EcommerceActions | null>;
  onStateChange: (next: { cart: any; isLoading: boolean }) => void;
}) {
  const ecom = useEcommerce();

  useEffect(() => {
    actionsRef.current = {
      addItem: ecom.addItem as EcommerceActions["addItem"],
      incrementItem: ecom.incrementItem,
      decrementItem: ecom.decrementItem,
      removeItem: ecom.removeItem,
      clearCart: ecom.clearCart,
      refreshCart: ecom.refreshCart,
      clearSession: ecom.clearSession,
    };
  }, [
    actionsRef,
    ecom.addItem,
    ecom.incrementItem,
    ecom.decrementItem,
    ecom.removeItem,
    ecom.clearCart,
    ecom.refreshCart,
    ecom.clearSession,
  ]);

  useEffect(() => {
    onStateChange({ cart: ecom.cart, isLoading: ecom.isLoading });
  }, [ecom.cart, ecom.isLoading, onStateChange]);

  return null;
}

/**
 * Lazy EcommerceProvider wrapper (V2.2.2 Performance Contract):
 * - Prevents anonymous visitors (no `ace_auth=1` cookie, no local cart, not on `/checkout`)
 *   from firing `GET /api/users/me` or `GET /api/carts` on initial page mount.
 * - Mounts `@payloadcms/plugin-ecommerce`'s `<EcommerceProvider>` as a sibling bridge once
 *   activated so the page's `{children}` tree NEVER unmounts or remounts.
 */
export function LazyEcommerceProvider({
  children,
  serverURL,
}: {
  children: ReactNode;
  serverURL: string;
}) {
  const pathname = usePathname();
  const [active, setActive] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  const [state, setState] = useState<{ cart: any; isLoading: boolean }>({
    cart: undefined,
    isLoading: false,
  });
  const actionsRef = useRef<EcommerceActions | null>(null);

  const activate = useCallback((forceReload = false) => {
    setActive((prev) => {
      if (prev && forceReload) {
        setSessionKey((k) => k + 1);
      }
      return true;
    });
  }, []);

  // Hydrate automatically only when a session/cart hint exists or when visiting checkout
  useEffect(() => {
    if (active) return;
    if (hasAuthHintCookie() || hasStoredCartId() || isCheckoutPath(pathname)) {
      setActive(true);
    }
  }, [active, pathname]);

  // React to auth/cart lifecycle events across components & tabs
  useEffect(() => {
    const onAuthChange = () => {
      setActive(true);
      setSessionKey((k) => k + 1);
    };

    const onAuthLogout = () => {
      actionsRef.current?.clearSession();
      actionsRef.current = null;
      setState({ cart: undefined, isLoading: false });
      setActive(false);
    };

    const onActivate = () => {
      activate(false);
    };

    const onStorage = () => {
      if (hasStoredCartId()) {
        if (actionsRef.current) {
          void actionsRef.current.refreshCart();
        } else {
          setActive(true);
        }
      }
    };

    window.addEventListener(AUTH_CHANGE_EVENT, onAuthChange);
    window.addEventListener(AUTH_LOGOUT_EVENT, onAuthLogout);
    window.addEventListener(CART_ACTIVATE_EVENT, onActivate);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, onAuthChange);
      window.removeEventListener(AUTH_LOGOUT_EVENT, onAuthLogout);
      window.removeEventListener(CART_ACTIVATE_EVENT, onActivate);
      window.removeEventListener("storage", onStorage);
    };
  }, [activate]);

  const handleStateChange = useCallback(
    (next: { cart: any; isLoading: boolean }) => {
      setState((prev) =>
        prev.cart === next.cart && prev.isLoading === next.isLoading
          ? prev
          : next,
      );
    },
    [],
  );

  const apiConfig = useMemo(
    () => ({
      serverURL,
      cartsFetchQuery: {
        depth: 2,
        populate: {
          products: {
            slug: true,
            title: true,
            primaryImage: true,
            priceMinor: true,
            enableVariants: true,
            onHand: true,
            reserved: true,
            quarantined: true,
          },
          variants: {
            sku: true,
            priceMinor: true,
            options: true,
            onHand: true,
            reserved: true,
            quarantined: true,
          },
        },
      },
    }),
    [serverURL],
  );

  const contextValue = useMemo<StoreCartContextValue>(
    () => ({
      cart: state.cart,
      isLoading: state.isLoading,
      isActive: active,
      activate,
      addItem: async (item, quantity = 1) => {
        if (!actionsRef.current) {
          setActive(true);
          return;
        }
        await actionsRef.current.addItem(item, quantity);
      },
      incrementItem: async (itemID) => {
        await actionsRef.current?.incrementItem(itemID);
      },
      decrementItem: async (itemID) => {
        await actionsRef.current?.decrementItem(itemID);
      },
      removeItem: async (itemID) => {
        await actionsRef.current?.removeItem(itemID);
      },
      clearCart: async () => {
        await actionsRef.current?.clearCart();
      },
      refreshCart: async () => {
        await actionsRef.current?.refreshCart();
      },
      clearSession: () => {
        actionsRef.current?.clearSession();
      },
    }),
    [active, activate, state.cart, state.isLoading],
  );

  return (
    <StoreCartContext.Provider value={contextValue}>
      {active ? (
        <EcommerceProvider
          key={sessionKey}
          enableVariants={true}
          api={apiConfig as any}
        >
          <EcommerceBridge
            actionsRef={actionsRef}
            onStateChange={handleStateChange}
          />
        </EcommerceProvider>
      ) : null}
      {children}
    </StoreCartContext.Provider>
  );
}

export function useStoreCart(): StoreCartContextValue {
  return useContext(StoreCartContext);
}
