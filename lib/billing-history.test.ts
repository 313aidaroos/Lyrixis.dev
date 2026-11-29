import { describe, expect, it } from "vitest";
import {
  buildBillingEntries,
  formatBillingDate,
  methodLabel,
  payMethod,
  subscriptionFromStripe,
} from "./billing-history";

describe("billing history", () => {
  it("lists a card unlock with a Stripe receipt and an Ixis unlock with a printable receipt", () => {
    const rows = buildBillingEntries({
      unlocks: [
        {
          recordingPublicId: "rec_card",
          receiptId: "card:cs_test_123",
          unlockedAt: "2026-11-02T12:00:00.000Z",
          title: "Amazing Grace",
          artist: "Public domain",
        },
        {
          recordingPublicId: "rec_ixis",
          receiptId: "rcpt_ixis",
          unlockedAt: "2026-11-01T12:00:00.000Z",
          title: "House of the Rising Sun",
          artist: "Traditional",
        },
      ],
      cardReceipts: [
        {
          id: "cs_test_123",
          at: "2026-11-02T12:00:00.000Z",
          amountCents: 300,
          description: "Lyrixis song unlock",
          receiptUrl: "https://pay.stripe.com/receipts/abc",
        },
      ],
      walletHistory: [
        {
          id: "rcpt_ixis",
          kind: "capture",
          description: "lyrixis.track.unlock",
          amount: -300,
          createdAt: "2026-11-01T12:00:00.000Z",
        },
      ],
    });

    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      description: "Song unlock — Amazing Grace — Public domain",
      amountLabel: "$3.00",
      method: "card",
      methodLabel: "Card",
      receiptHref: "https://pay.stripe.com/receipts/abc",
      receiptExternal: true,
    });
    expect(rows[1]).toMatchObject({
      description: "Song unlock — House of the Rising Sun — Traditional",
      amountLabel: "300 Ixis",
      method: "ixis",
      receiptHref: "/billing/receipts/unlock/rec_ixis",
      receiptExternal: false,
    });
  });

  it("keeps a paid upload when the charge itself was not stored", () => {
    const [row] = buildBillingEntries({
      uploads: [{ publicId: "trx_1", title: "Demo", artist: null, updatedAt: "2026-10-01T00:00:00.000Z" }],
    });
    expect(row.method).toBe("unknown");
    expect(row.methodLabel).toBe("Not stored");
    expect(row.amountLabel).toBe("Not stored");
    expect(row.receiptHref).toBe("/billing/receipts/upload/trx_1");
  });

  it("skips voice holds that were released and labels a captured voice song", () => {
    const rows = buildBillingEntries({
      voicePurchases: [
        {
          id: "v1",
          sku: "lyrixis.voice.song",
          priceIxis: 600,
          method: "ixis",
          status: "captured",
          walletReceiptId: "rcpt_voice",
          stripeSessionId: null,
          createdAt: "2026-11-03T00:00:00.000Z",
        },
        {
          id: "v2",
          sku: "lyrixis.voice.setup",
          priceIxis: 500,
          method: "card",
          status: "released",
          walletReceiptId: null,
          stripeSessionId: null,
          createdAt: "2026-11-04T00:00:00.000Z",
        },
      ],
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].description).toBe("Voice song");
    expect(rows[0].amountLabel).toBe("600 Ixis");
    expect(payMethod("owner_bypass")).toBe("owner");
    expect(methodLabel("allowance")).toBe("All-Access allowance");
  });

  it("formats dates in UTC and describes the next card renewal", () => {
    expect(formatBillingDate("2026-11-29T15:00:00.000Z")).toBe("Nov 29, 2026");
    const active = subscriptionFromStripe({
      configured: true,
      customerId: "cus_1",
      userId: "user-1",
      subscriptions: [
        {
          id: "sub_1",
          status: "active",
          cancelAtPeriodEnd: false,
          currentPeriodEnd: Date.parse("2026-12-29T00:00:00.000Z") / 1000,
          product: "all_access",
          userId: "user-1",
        },
      ],
    });
    expect(active.state).toBe("active");
    expect(active.renewsOn).toBe("2026-12-29T00:00:00.000Z");
    expect(active.note).toMatch(/Dec 29, 2026/);

    const missing = subscriptionFromStripe({ configured: false, customerId: null, userId: "user-1", subscriptions: [] });
    expect(missing.state).toBe("unavailable");
    expect(missing.note).toMatch(/no card key/i);
  });
});
