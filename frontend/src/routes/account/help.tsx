import { createFileRoute, Link } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { useAuth } from "@/lib/auth-store";
import { useOrders } from "@/lib/orders-store";
import { useMessaging } from "@/lib/messaging-store";
import {
  Mail,
  MessageSquare,
  Clock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/account/help")({
  head: () => ({ meta: [{ title: "Help & Support — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["customer", "seller", "brand", "admin", "super_admin"]}>
      <HelpPage />
    </RequireRole>
  ),
});

const FAQS = [
  {
    q: "How does delivery work across South Africa?",
    a: "FrashionCart partners with premier South African logistics carriers including The Courier Guy and RAM Couriers. Major metro areas (Johannesburg, Pretoria, Cape Town, Durban) receive delivery in 2-4 business days. Regional and outlying areas are delivered in 3-5 business days. Real-time door-to-door tracking is provided via SMS and your Orders dashboard.",
  },
  {
    q: "What is the return and exchange policy?",
    a: "We offer a complimentary 30-day return policy on unworn, unwashed items with original designer tags intact. You can book a free courier collection directly from your Returns dashboard. Refunds are processed to your original payment method or instant store credit within 24-48 hours of warehouse inspection.",
  },
  {
    q: "Are all designer items authentic and locally made?",
    a: "Yes. FrashionCart exclusively verifies independent South African designers, couturiers, and artisanal brands. Every listing undergoes verification before storefront approval, guaranteeing authentic craftsmanship and fair local labor standards.",
  },
  {
    q: "Which payment options are supported?",
    a: "We support Visa, Mastercard, and American Express with 3D Secure 2.0 tokenization via PayFast & Yoco. In addition, Capitec Pay, Instant EFT across all major SA banks, PayFlex Buy Now Pay Later, and SnapScan / Zapper QR codes are supported.",
  },
];

function HelpPage() {
  const { user } = useAuth();
  const { orders } = useOrders();
  const {
    myTickets,
    createSupportTicket,
    replyToSupportTicket,
    myThreads,
    sendDirectMessage,
    markThreadRead,
  } = useMessaging();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [activeReplyId, setActiveReplyId] = useState<string | null>(null);
  const [ticketReplyText, setTicketReplyText] = useState("");
  const [threadReplyMap, setThreadReplyMap] = useState<Record<string, string>>({});

  const [subject, setSubject] = useState("Order Inquiry");
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const userOrders = user ? orders.filter((o) => o.customerId === user.id) : [];

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;

    setSending(true);
    const category =
      subject === "Order Inquiry"
        ? "order"
        : subject === "Return / Exchange"
          ? "return"
          : subject === "Payment / Invoice"
            ? "payment"
            : subject === "Designer / Seller Inquiry"
              ? "seller_inquiry"
              : "general";

    const res = await createSupportTicket({
      subject,
      category,
      orderNumber: selectedOrderId || undefined,
      message,
    });
    setSending(false);
    if (res.ok) {
      setFeedback(
        `Support ticket ${res.ticket.ticketNumber} created and routed to our Admin Support Queue. You can track replies below.`,
      );
      setMessage("");
      setSelectedOrderId("");
    } else {
      setFeedback(res.error);
    }
  };

  return (
    <AccountLayout title="Help & Support">
      <div className="max-w-3xl space-y-10">
        <div>
          <p className="text-sm text-muted-foreground">
            Our South African customer concierge is dedicated to assisting you with order tracking, sizing, returns, and designer inquiries.
          </p>
        </div>

        {/* Contact Channels Grid */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="border border-border p-5 bg-card space-y-2">
            <Mail className="h-5 w-5 text-primary" />
            <h4 className="font-medium text-sm">Concierge Email</h4>
            <p className="text-xs text-muted-foreground">support@frashioncart.co.za</p>
            <div className="text-[11px] text-emerald-600 font-medium pt-1">Reply in ~2 hours</div>
          </div>

          <div className="border border-border p-5 bg-card space-y-2">
            <MessageSquare className="h-5 w-5 text-primary" />
            <h4 className="font-medium text-sm">WhatsApp Concierge</h4>
            <p className="text-xs text-muted-foreground">+27 82 000 8921</p>
            <div className="text-[11px] text-emerald-600 font-medium pt-1">Live Chat Mon-Fri</div>
          </div>

          <div className="border border-border p-5 bg-card space-y-2">
            <Clock className="h-5 w-5 text-primary" />
            <h4 className="font-medium text-sm">Operating Hours</h4>
            <p className="text-xs text-muted-foreground">Mon – Fri: 08:00 – 17:00</p>
            <div className="text-[11px] text-muted-foreground pt-1">Saturday: 09:00 – 13:00 (SAST)</div>
          </div>
        </div>

        {/* Send Support Message Form */}
        <section className="border border-border p-6 bg-card space-y-5">
          <div className="border-b border-border pb-3">
            <h3 className="font-display text-xl">Submit Support Request</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Send a direct message to our support desk</p>
          </div>

          {feedback && (
            <div className="p-4 text-xs flex items-center gap-2 border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{feedback}</span>
            </div>
          )}

          <form onSubmit={handleSendMessage} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="eyebrow mb-1.5 block">Subject</label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full border border-border bg-transparent p-2.5 text-sm outline-none focus:border-foreground"
                >
                  <option value="Order Inquiry">Order Tracking & Delivery</option>
                  <option value="Return / Exchange">Return & Size Exchange</option>
                  <option value="Product Sizing">Product Fabric & Sizing Advice</option>
                  <option value="Payment / Invoice">Payment, VAT & Invoice Query</option>
                  <option value="Designer / Seller Inquiry">Designer & Label Collaboration</option>
                  <option value="Other">General Account Feedback</option>
                </select>
              </div>

              <div>
                <label className="eyebrow mb-1.5 block">Related Order (Optional)</label>
                <select
                  value={selectedOrderId}
                  onChange={(e) => setSelectedOrderId(e.target.value)}
                  className="w-full border border-border bg-transparent p-2.5 text-sm outline-none focus:border-foreground"
                >
                  <option value="">-- No specific order --</option>
                  {userOrders.map((ord) => (
                    <option key={ord.id} value={ord.orderNumber}>
                      {ord.orderNumber} ({new Date(ord.placedAt).toLocaleDateString("en-ZA")})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="eyebrow mb-1.5 block">Your Message</label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe your question or how we can assist you..."
                className="w-full border border-border bg-transparent p-3 text-sm outline-none focus:border-foreground"
                required
              />
            </div>

            <button
              type="submit"
              disabled={sending}
              className="bg-foreground px-6 py-3 text-xs uppercase tracking-widest text-background hover:opacity-90 font-medium"
            >
              {sending ? "Transmitting…" : "Send Message to Concierge"}
            </button>
          </form>
        </section>

        {/* My Support Tickets */}
        <section className="space-y-4">
          <div className="eyebrow border-b border-border pb-2">
            My Support Tickets ({myTickets.length})
          </div>
          {myTickets.length === 0 ? (
            <div className="border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              You have no support tickets yet.
            </div>
          ) : (
            <div className="space-y-4">
              {myTickets.map((tkt) => (
                <div key={tkt.id} className="border border-border bg-card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                    <div>
                      <span className="font-mono text-xs text-primary mr-2">
                        {tkt.ticketNumber}
                      </span>
                      <span className="font-medium text-sm">{tkt.subject}</span>
                    </div>
                    <span className="text-[10px] uppercase tracking-widest border border-border px-2 py-0.5">
                      {tkt.status}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {tkt.messages.map((m) => (
                      <div key={m.id} className="text-xs border-l-2 border-primary/40 pl-3 py-1">
                        <div className="text-[10px] text-muted-foreground uppercase">
                          {m.senderName} ({m.sender}) ·{" "}
                          {new Date(m.timestamp).toLocaleString("en-ZA")}
                        </div>
                        <p className="mt-0.5">{m.text}</p>
                      </div>
                    ))}
                  </div>
                  {activeReplyId === tkt.id ? (
                    <div className="flex gap-2 pt-2">
                      <input
                        type="text"
                        value={ticketReplyText}
                        onChange={(e) => setTicketReplyText(e.target.value)}
                        placeholder="Add follow-up note..."
                        className="flex-1 border border-border bg-transparent px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          replyToSupportTicket(tkt.id, ticketReplyText);
                          setTicketReplyText("");
                          setActiveReplyId(null);
                        }}
                        className="bg-foreground text-background px-4 py-1.5 text-xs uppercase tracking-widest"
                      >
                        Send
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveReplyId(tkt.id)}
                      className="text-xs uppercase tracking-widest underline text-primary"
                    >
                      Reply to ticket
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Direct Seller Conversations */}
        <section className="space-y-4">
          <div className="eyebrow border-b border-border pb-2">
            Seller Messages ({myThreads.length})
          </div>
          {myThreads.length === 0 ? (
            <div className="border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              No direct messages with sellers yet. Ask a question from any product or order page.
            </div>
          ) : (
            <div className="space-y-4">
              {myThreads.map((th) => {
                const hasUnread = th.messages.some(
                  (m) => m.senderId !== user?.id && !m.readByBuyer,
                );
                return (
                  <div
                    key={th.id}
                    onClick={() => hasUnread && markThreadRead(th.id)}
                    className="border border-border bg-card p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
                      <div>
                        <span className="font-medium text-sm">{th.sellerName}</span>
                        <span className="text-xs text-muted-foreground ml-2">— {th.subject}</span>
                      </div>
                      {hasUnread && (
                        <span className="text-[10px] uppercase tracking-widest bg-amber-500/20 text-amber-600 px-2 py-0.5">
                          New Reply
                        </span>
                      )}
                    </div>
                    <div className="space-y-2">
                      {th.messages.map((m) => (
                        <div key={m.id} className="text-xs border-l-2 border-border pl-3 py-1">
                          <div className="text-[10px] text-muted-foreground uppercase">
                            {m.senderName} ({m.senderRole}) ·{" "}
                            {new Date(m.createdAt).toLocaleString("en-ZA")}
                          </div>
                          <p className="mt-0.5">{m.body}</p>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={threadReplyMap[th.id] || ""}
                        onChange={(e) =>
                          setThreadReplyMap((prev) => ({ ...prev, [th.id]: e.target.value }))
                        }
                        placeholder="Message seller..."
                        className="flex-1 border border-border bg-transparent px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const text = (threadReplyMap[th.id] || "").trim();
                          if (!text) return;
                          await sendDirectMessage({
                            threadId: th.id,
                            sellerId: th.sellerId,
                            sellerName: th.sellerName,
                            subject: th.subject,
                            body: text,
                          });
                          setThreadReplyMap((prev) => ({ ...prev, [th.id]: "" }));
                          markThreadRead(th.id);
                        }}
                        className="bg-foreground text-background px-4 py-1.5 text-xs uppercase tracking-widest"
                      >
                        Send
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Frequently Asked Questions */}
        <section className="space-y-4">
          <div className="eyebrow border-b border-border pb-2">Frequently Asked Questions</div>
          <div className="divide-y divide-border border border-border bg-card">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={faq.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full p-4 flex items-center justify-between text-left hover:bg-secondary/40 transition-colors"
                  >
                    <span className="font-medium text-sm text-foreground">{faq.q}</span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 pt-1 text-xs text-muted-foreground leading-relaxed border-t border-border/40 bg-muted/10">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </AccountLayout>
  );
}
