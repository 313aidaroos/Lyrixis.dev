import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LEGAL_EMAIL, LEGAL_ENTITY, LEGAL_PLACE, LEGAL_UPDATED } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Refunds & cancellation | Lyrixis",
  description: "Cancellation and refunds for Lyrixis song unlocks, All-Access, Voice Songs and Ixis. Pay by card or with Ixis.",
};

const mail = <a href={`mailto:${LEGAL_EMAIL}`} className="text-cyan hover:underline">{LEGAL_EMAIL}</a>;

export default function RefundsPage() {
  return (
    <LegalPage
      title="Refunds & cancellation"
      updated={LEGAL_UPDATED}
      intro={[
        <p key="a">
          Lyrixis (https://lyrixis.apixis.dev) is operated by {LEGAL_ENTITY}, {LEGAL_PLACE}, and is a fully online business. This page
          explains cancellation and refunds for payments by card or with Ixis. To request a refund or to dispute a charge, email {mail}.
        </p>,
      ]}
      sections={[
        { heading: "All-Access ($30 a month)", body: [
          "All-Access is $30 a month (3,000 Ixis). It renews every month until you cancel. You can pay by card or with Ixis. You can cancel at any time from your account Billing page, or by emailing us. Cancellation takes effect at the end of the current paid period, and you keep access until then. We do not refund a partial month unless the law requires it.",
          "The $30 plan is the plan that includes song lyrics, lyric video downloads, translations, and Voices. Lyric video downloads, translations, and the Voices marketplace are marked Coming soon on the Pricing page and are not a failed delivery. They are not a reason for a partial-month refund.",
        ] },
        { heading: "No activation fee", body: [
          "Lyrixis does not charge a one-time activation fee for All-Access or for a song unlock. A one-time activation fee is non-refundable.",
        ] },
        { heading: "Song unlocks ($3 or 300 Ixis)", body: [
          "A song unlock is a one-time charge of $3 (300 Ixis), paid by card or with Ixis. It is delivered as soon as the lyrics are ready, so it is non-refundable once delivered. If processing fails or the result is unusable and we cannot fix it, we refund that unlock.",
        ] },
        { heading: "Voice Songs", body: [
          "Voice setup, voice songs, extra takes and release requests are one-time charges and are non-refundable once the work has started. If a job fails on our side, we refund it or run it again at no charge. A release request does not guarantee that a distributor or store accepts the song.",
        ] },
        { heading: "Ixis", body: [
          "Ixis is bought in the Apixis Wallet and follows the Wallet's terms. You can pay Lyrixis charges with Ixis. 100 Ixis equals $1. Ixis spent on Lyrixis is non-refundable once used, except where this page says otherwise or the law requires a refund. Ixis has no cash value and cannot be withdrawn.",
        ] },
        { heading: "Receipts and your Billing page", body: [
          <>Every charge, by card or with Ixis, gets an emailed receipt and a permanent record on your account <Link href="/billing" className="text-cyan hover:underline">Billing</Link> page. That page is the payment history for the account. Each row keeps the date, what the charge was for, the amount, whether it was card or Ixis, and a receipt.</>,
        ] },
        { heading: "How to request a refund or dispute a charge", body: [
          <>Email {mail} with the date, the amount, and the receipt (or the last four digits of the card, for a card charge). You can open the same charge on your Billing page. Please write to us before you dispute a card charge with your bank, so we can match the receipt. We answer refund and dispute requests at this address.</>,
        ] },
        { heading: "Failed or duplicate charges", body: [
          <>If a charge fails or is duplicated, we refund the failed or duplicate amount. Use the same email, {mail}, and include the receipt.</>,
        ] },
        { heading: "How refunds are paid", body: [
          "Card refunds go back to the original card and usually appear within 5 to 10 business days. Ixis refunds go back to your Apixis Wallet. A refund is also recorded on your Billing page.",
        ] },
        { heading: "Contact and law", body: [
          <>{LEGAL_ENTITY}, {LEGAL_PLACE}. Email {mail}. This policy is governed by the laws of the State of Illinois, without regard to its conflict-of-law rules. Disputes are brought in the state or federal courts located in Peoria County, Illinois. Nothing here limits rights you have under the consumer laws of the place where you live. These terms also sit with the <Link href="/terms" className="text-cyan hover:underline">Terms of Service</Link> and the <Link href="/privacy" className="text-cyan hover:underline">Privacy Policy</Link>.</>,
        ] },
      ]}
    />
  );
}
