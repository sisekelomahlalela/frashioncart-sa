import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "./auth-store";
import type { SupportTicket } from "./admin-store";

export const TICKETS_STORAGE_KEY = "frashioncart.admin.tickets";
export const DIRECT_THREADS_KEY = "frashioncart.direct_threads";
export const WALLET_STORAGE_KEY = "frashioncart.wallet";

export type DirectMessage = {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: "buyer" | "seller" | "admin";
  body: string;
  createdAt: string;
  readByBuyer?: boolean;
  readBySeller?: boolean;
};

export type DirectThread = {
  id: string;
  buyerId: string;
  buyerName: string;
  buyerEmail: string;
  sellerId: string;
  sellerName: string;
  brandSlug?: string;
  productId?: string;
  productTitle?: string;
  orderId?: string;
  orderNumber?: string;
  subject: string;
  status: "open" | "resolved";
  messages: DirectMessage[];
  createdAt: string;
  updatedAt: string;
};

export type WalletTransaction = {
  id: string;
  userId: string;
  type: "voucher_redeem" | "refund_credit" | "checkout_spend" | "admin_adjustment";
  amount: number;
  description: string;
  reference?: string;
  createdAt: string;
};

export type UserWalletState = {
  balances: Record<string, number>;
  redeemedCodes: Record<string, string[]>;
  transactions: WalletTransaction[];
};

const VALID_VOUCHERS: Record<string, { amount: number; description: string }> = {
  GIFT500: { amount: 500, description: "FrashionCart Gift Voucher (R500)" },
  VOUCHER500: { amount: 500, description: "Welcome Atelier Gift Voucher (R500)" },
  WELCOME250: { amount: 250, description: "Subscriber Store Credit (R250)" },
};

type MessagingContextValue = {
  // Support tickets (shared with admin)
  myTickets: SupportTicket[];
  allTickets: SupportTicket[];
  createSupportTicket: (input: {
    subject: string;
    category?: SupportTicket["category"];
    priority?: SupportTicket["priority"];
    orderNumber?: string;
    message: string;
  }) => Promise<{ ok: true; ticket: SupportTicket } | { ok: false; error: string }>;
  replyToSupportTicket: (ticketId: string, body: string) => void;
  refreshTickets: () => void;

  // Buyer <-> Seller direct messaging
  myThreads: DirectThread[];
  unreadDirectCount: number;
  sendDirectMessage: (input: {
    threadId?: string;
    sellerId: string;
    sellerName: string;
    brandSlug?: string;
    productId?: string;
    productTitle?: string;
    orderId?: string;
    orderNumber?: string;
    subject: string;
    body: string;
  }) => Promise<{ ok: true; thread: DirectThread } | { ok: false; error: string }>;
  markThreadRead: (threadId: string) => void;

  // Store credit & vouchers
  walletBalance: number;
  walletTransactions: WalletTransaction[];
  redeemGiftVoucher: (code: string) => {
    ok: boolean;
    amount?: number;
    error?: string;
    description?: string;
  };
  creditWalletForUser: (
    userId: string,
    amount: number,
    description: string,
    reference?: string,
  ) => void;
  deductWalletBalance: (
    amount: number,
    description: string,
    reference?: string,
  ) => { ok: boolean; deducted: number; error?: string };
};

const MessagingContext = createContext<MessagingContextValue | null>(null);

function readTicketsFromStorage(): SupportTicket[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(TICKETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SupportTicket[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readThreadsFromStorage(): DirectThread[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(DIRECT_THREADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DirectThread[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readWalletFromStorage(): UserWalletState {
  if (typeof window === "undefined") {
    return { balances: {}, redeemedCodes: {}, transactions: [] };
  }
  try {
    const raw = window.localStorage.getItem(WALLET_STORAGE_KEY);
    if (!raw) return { balances: {}, redeemedCodes: {}, transactions: [] };
    const parsed = JSON.parse(raw) as Partial<UserWalletState>;
    return {
      balances: parsed.balances || {},
      redeemedCodes: parsed.redeemedCodes || {},
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    };
  } catch {
    return { balances: {}, redeemedCodes: {}, transactions: [] };
  }
}

export function MessagingProvider({ children }: { children: ReactNode }) {
  const { user, getAuthHeaders } = useAuth();
  const [tickets, setTickets] = useState<SupportTicket[]>(() => readTicketsFromStorage());
  const [threads, setThreads] = useState<DirectThread[]>(() => readThreadsFromStorage());
  const [wallet, setWallet] = useState<UserWalletState>(() => readWalletFromStorage());

  const refreshTickets = () => {
    setTickets(readTicketsFromStorage());
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sync = () => {
      setTickets(readTicketsFromStorage());
      setThreads(readThreadsFromStorage());
      setWallet(readWalletFromStorage());
    };
    const syncRemote = () => {
      if (!user?.id) return;
      const headers = { Accept: "application/json", ...getAuthHeaders() };
      void fetch("/api/tickets", { headers })
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            tickets?: SupportTicket[];
          };
          if (data.ok && Array.isArray(data.tickets)) {
            persistTickets(data.tickets);
          }
        })
        .catch(() => undefined);

      void fetch("/api/messages", { headers })
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            threads?: Array<{
              id: string;
              customerId: string;
              customerName: string;
              sellerId: string;
              sellerBrandName: string;
              productId?: string;
              productName?: string;
              orderNumber?: string;
              createdAt: string;
              updatedAt: string;
              messages: Array<{
                id: string;
                senderRole: "customer" | "seller";
                senderId: string;
                senderName: string;
                text: string;
                timestamp: string;
                readByCustomer: boolean;
                readBySeller: boolean;
              }>;
            }>;
          };
          if (data.ok && Array.isArray(data.threads)) {
            const mapped: DirectThread[] = data.threads.map((t) => ({
              id: t.id,
              buyerId: t.customerId,
              buyerName: t.customerName,
              buyerEmail: "",
              sellerId: t.sellerId,
              sellerName: t.sellerBrandName,
              productId: t.productId,
              productTitle: t.productName,
              orderNumber: t.orderNumber,
              subject: t.productName ? `Enquiry: ${t.productName}` : `Chat with ${t.sellerBrandName}`,
              status: "open",
              createdAt: t.createdAt,
              updatedAt: t.updatedAt,
              messages: (t.messages || []).map((m) => ({
                id: m.id,
                senderId: m.senderId,
                senderName: m.senderName,
                senderRole: m.senderRole === "seller" ? "seller" : "buyer",
                body: m.text,
                createdAt: m.timestamp,
                readByBuyer: m.readByCustomer,
                readBySeller: m.readBySeller,
              })),
            }));
            persistThreads(mapped);
          }
        })
        .catch(() => undefined);
    };
    syncRemote();
    window.addEventListener("storage", sync);
    window.addEventListener("frashioncart.tickets-updated", sync);
    window.addEventListener("frashioncart.messages-updated", sync);
    window.addEventListener("frashioncart.wallet-updated", sync);
    window.addEventListener("frashioncart.governance-updated", syncRemote);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("frashioncart.tickets-updated", sync);
      window.removeEventListener("frashioncart.messages-updated", sync);
      window.removeEventListener("frashioncart.wallet-updated", sync);
      window.removeEventListener("frashioncart.governance-updated", syncRemote);
    };
  }, [getAuthHeaders, user?.id, user?.role]);

  const persistTickets = (next: SupportTicket[]) => {
    setTickets(next);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event("frashioncart.tickets-updated"));
      } catch {
        // ignore quota errors
      }
    }
  };

  const persistThreads = (next: DirectThread[]) => {
    setThreads(next);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(DIRECT_THREADS_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event("frashioncart.messages-updated"));
      } catch {
        // ignore quota errors
      }
    }
  };

  const persistWallet = (next: UserWalletState) => {
    setWallet(next);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(WALLET_STORAGE_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event("frashioncart.wallet-updated"));
      } catch {
        // ignore quota errors
      }
    }
  };

  const isAdmin = user?.role === "admin" || user?.role === "super_admin";

  // Buyers/Sellers only see their own tickets, and never internal admin notes
  const myTickets = useMemo(() => {
    if (!user) return [];
    const list = isAdmin
      ? tickets
      : tickets.filter(
          (t) =>
            t.customerId === user.id ||
            t.customerEmail.toLowerCase() === user.email.toLowerCase(),
        );
    return list.map((t) =>
      isAdmin
        ? t
        : {
            ...t,
            messages: t.messages.filter((m) => !m.isInternal),
          },
    );
  }, [isAdmin, tickets, user]);

  const createSupportTicket: MessagingContextValue["createSupportTicket"] = async (input) => {
    if (!user) {
      return { ok: false, error: "Please sign in to submit a support ticket." };
    }
    if (!input.subject.trim() || !input.message.trim()) {
      return { ok: false, error: "Subject and message are required." };
    }

    const now = new Date().toISOString();
    const num = Math.floor(10000 + Math.random() * 89999);
    let serverTicketId = `tkt_${Date.now()}`;
    let serverTicketNum = `TKT-${num}`;

    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          subject: input.subject.trim(),
          category: input.category || "general",
          priority: input.priority || "medium",
          orderNumber: input.orderNumber?.trim() || undefined,
          message: input.message.trim(),
        }),
      });
      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          ticket?: { id?: string; ticketNumber?: string };
        };
        if (data.ticket?.id) serverTicketId = data.ticket.id;
        if (data.ticket?.ticketNumber) serverTicketNum = data.ticket.ticketNumber;
      }
    } catch {
      // Continue with local persistence if offline
    }

    const newTicket: SupportTicket = {
      id: serverTicketId,
      ticketNumber: serverTicketNum,
      subject: input.subject.trim(),
      category: input.category || "general",
      priority: input.priority || "medium",
      status: "open",
      customerId: user.id,
      customerName: user.fullName || user.firstName || user.email,
      customerEmail: user.email,
      orderNumber: input.orderNumber?.trim() || undefined,
      messages: [
        {
          id: `tmsg_${Date.now()}`,
          sender: user.role === "seller" ? "seller" : "customer",
          senderName: user.fullName || user.firstName || user.email,
          text: input.message.trim(),
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    persistTickets([newTicket, ...tickets]);
    return { ok: true, ticket: newTicket };
  };

  const replyToSupportTicket = (ticketId: string, body: string) => {
    if (!user || !body.trim()) return;
    const now = new Date().toISOString();
    const sender: SupportTicket["messages"][number]["sender"] = isAdmin
      ? "admin"
      : user.role === "seller"
        ? "seller"
        : "customer";

    const next = tickets.map((t) => {
      if (t.id !== ticketId) return t;
      if (
        !isAdmin &&
        t.customerId !== user.id &&
        t.customerEmail.toLowerCase() !== user.email.toLowerCase()
      ) {
        return t;
      }
      return {
        ...t,
        status: isAdmin ? t.status : ("open" as const),
        updatedAt: now,
        messages: [
          ...t.messages,
          {
            id: `tmsg_${Date.now()}`,
            sender,
            senderName: user.fullName || user.firstName || user.email,
            text: body.trim(),
            timestamp: now,
          },
        ],
      };
    });
    persistTickets(next);
  };

  // Buyer <-> Seller direct messaging (strict participant & admin access)
  const myThreads = useMemo(() => {
    if (!user) return [];
    if (isAdmin) return threads;
    return threads.filter(
      (th) =>
        th.buyerId === user.id ||
        th.sellerId === user.id ||
        (user.role === "seller" && user.brandName && th.sellerName.toLowerCase() === user.brandName.toLowerCase()),
    );
  }, [isAdmin, threads, user]);

  const unreadDirectCount = useMemo(() => {
    if (!user) return 0;
    return myThreads.reduce((count, th) => {
      const hasUnread = th.messages.some((m) => {
        if (m.senderId === user.id) return false;
        if (user.role === "seller" || th.sellerId === user.id) return !m.readBySeller;
        return !m.readByBuyer;
      });
      return count + (hasUnread ? 1 : 0);
    }, 0);
  }, [myThreads, user]);

  const sendDirectMessage: MessagingContextValue["sendDirectMessage"] = async (input) => {
    if (!user) {
      return { ok: false, error: "Please sign in to send messages." };
    }
    if (!input.body.trim()) {
      return { ok: false, error: "Message body cannot be empty." };
    }

    const now = new Date().toISOString();
    const isSellerSender = user.role === "seller";
    const senderRole: DirectMessage["senderRole"] = isAdmin
      ? "admin"
      : isSellerSender
        ? "seller"
        : "buyer";

    const existing = input.threadId
      ? threads.find((t) => t.id === input.threadId)
      : threads.find(
          (t) =>
            t.buyerId === user.id &&
            t.sellerId === input.sellerId &&
            (!input.productId || t.productId === input.productId),
        );

    if (
      existing &&
      !isAdmin &&
      existing.buyerId !== user.id &&
      existing.sellerId !== user.id &&
      !(isSellerSender && user.brandName && existing.sellerName.toLowerCase() === user.brandName.toLowerCase())
    ) {
      return { ok: false, error: "Forbidden: You cannot post to another user's conversation." };
    }

    try {
      await fetch("/api/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          threadId: existing?.id,
          sellerId: existing?.sellerId || input.sellerId,
          sellerName: existing?.sellerName || input.sellerName,
          productId: existing?.productId || input.productId,
          orderId: existing?.orderId || input.orderId,
          orderNumber: existing?.orderNumber || input.orderNumber,
          subject: existing?.subject || input.subject,
          text: input.body.trim(),
        }),
      });
    } catch {
      // keep local persistence working offline
    }

    const newMsg: DirectMessage = {
      id: `dmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: user.id,
      senderName: user.role === "seller" && user.brandName ? user.brandName : (user.fullName || user.firstName || user.email),
      senderRole,
      body: input.body.trim(),
      createdAt: now,
      readByBuyer: senderRole === "buyer",
      readBySeller: senderRole === "seller",
    };

    if (existing) {
      const updatedThread: DirectThread = {
        ...existing,
        updatedAt: now,
        messages: [...existing.messages, newMsg],
      };
      persistThreads(threads.map((t) => (t.id === existing.id ? updatedThread : t)));
      return { ok: true, thread: updatedThread };
    }

    const newThread: DirectThread = {
      id: `thr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      buyerId: user.id,
      buyerName: user.fullName || user.email,
      buyerEmail: user.email,
      sellerId: input.sellerId,
      sellerName: input.sellerName,
      brandSlug: input.brandSlug,
      productId: input.productId,
      productTitle: input.productTitle,
      orderId: input.orderId,
      orderNumber: input.orderNumber,
      subject: input.subject.trim() || `Enquiry for ${input.sellerName}`,
      status: "open",
      messages: [newMsg],
      createdAt: now,
      updatedAt: now,
    };

    persistThreads([newThread, ...threads]);
    return { ok: true, thread: newThread };
  };

  const markThreadRead = (threadId: string) => {
    if (!user) return;
    const isSellerViewer = user.role === "seller";
    const next = threads.map((th) => {
      if (th.id !== threadId) return th;
      if (
        !isAdmin &&
        th.buyerId !== user.id &&
        th.sellerId !== user.id &&
        !(isSellerViewer && user.brandName && th.sellerName.toLowerCase() === user.brandName.toLowerCase())
      ) {
        return th;
      }
      return {
        ...th,
        messages: th.messages.map((m) =>
          isSellerViewer || th.sellerId === user.id
            ? { ...m, readBySeller: true }
            : { ...m, readByBuyer: true },
        ),
      };
    });
    persistThreads(next);
  };

  const userId = user?.id || "guest";
  const walletBalance = wallet.balances[userId] ?? 0;
  const walletTransactions = useMemo(
    () => wallet.transactions.filter((t) => t.userId === userId),
    [userId, wallet.transactions],
  );

  const redeemGiftVoucher: MessagingContextValue["redeemGiftVoucher"] = (rawCode) => {
    if (!user) {
      return { ok: false, error: "Please sign in to redeem a gift voucher." };
    }
    const code = rawCode.trim().toUpperCase();
    const spec = VALID_VOUCHERS[code];
    if (!spec) {
      return {
        ok: false,
        error: "Invalid voucher code. Valid demo codes: GIFT500 or WELCOME250.",
      };
    }
    const used = wallet.redeemedCodes[user.id] || [];
    if (used.includes(code)) {
      return { ok: false, error: `Voucher ${code} has already been redeemed on your account.` };
    }

    const nextBalance = Number(((wallet.balances[user.id] || 0) + spec.amount).toFixed(2));
    const tx: WalletTransaction = {
      id: `wtx_${Date.now()}`,
      userId: user.id,
      type: "voucher_redeem",
      amount: spec.amount,
      description: spec.description,
      reference: code,
      createdAt: new Date().toISOString(),
    };
    persistWallet({
      balances: { ...wallet.balances, [user.id]: nextBalance },
      redeemedCodes: { ...wallet.redeemedCodes, [user.id]: [...used, code] },
      transactions: [tx, ...wallet.transactions],
    });
    return { ok: true, amount: spec.amount, description: spec.description };
  };

  const creditWalletForUser: MessagingContextValue["creditWalletForUser"] = (
    targetUserId,
    amount,
    description,
    reference,
  ) => {
    if (amount <= 0 || !targetUserId) return;
    const nextBalance = Number(((wallet.balances[targetUserId] || 0) + amount).toFixed(2));
    const tx: WalletTransaction = {
      id: `wtx_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      userId: targetUserId,
      type: "refund_credit",
      amount,
      description,
      reference,
      createdAt: new Date().toISOString(),
    };
    persistWallet({
      ...wallet,
      balances: { ...wallet.balances, [targetUserId]: nextBalance },
      transactions: [tx, ...wallet.transactions],
    });
  };

  const deductWalletBalance: MessagingContextValue["deductWalletBalance"] = (
    amount,
    description,
    reference,
  ) => {
    if (!user) return { ok: false, deducted: 0, error: "Sign in required." };
    const current = wallet.balances[user.id] || 0;
    const deducted = Math.min(current, Math.max(0, amount));
    if (deducted <= 0) return { ok: false, deducted: 0, error: "Insufficient store credit." };
    const nextBalance = Number((current - deducted).toFixed(2));
    const tx: WalletTransaction = {
      id: `wtx_${Date.now()}`,
      userId: user.id,
      type: "checkout_spend",
      amount: -deducted,
      description,
      reference,
      createdAt: new Date().toISOString(),
    };
    persistWallet({
      ...wallet,
      balances: { ...wallet.balances, [user.id]: nextBalance },
      transactions: [tx, ...wallet.transactions],
    });
    return { ok: true, deducted };
  };

  return (
    <MessagingContext.Provider
      value={{
        myTickets,
        allTickets: isAdmin ? tickets : myTickets,
        createSupportTicket,
        replyToSupportTicket,
        refreshTickets,
        myThreads,
        unreadDirectCount,
        sendDirectMessage,
        markThreadRead,
        walletBalance,
        walletTransactions,
        redeemGiftVoucher,
        creditWalletForUser,
        deductWalletBalance,
      }}
    >
      {children}
    </MessagingContext.Provider>
  );
}

export function useMessaging() {
  const ctx = useContext(MessagingContext);
  if (!ctx) throw new Error("useMessaging must be used inside MessagingProvider");
  return ctx;
}
