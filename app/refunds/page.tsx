import type { Metadata } from "next";
import { LegalPage, LEGAL_EMAIL, LEGAL_ENTITY, LEGAL_PLACE, LEGAL_UPDATED } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Refund Policy | Lyrixis",
  description: "Cancellation and refunds for Lyrixis song unlocks, All-Access, Voice Songs and Ixis.",
};

const mail = <a href={`mailto:${LEGAL_EMAIL}`} className="text-cyan hover:underline">{LEGAL_EMAIL}</a>;

export default function RefundsPage() {
  return (
    <LegalPage
      title="Refund Policy"
      updated={LEGAL_UPDATED}
      intro={[
        <p key="a">
          Lyrixis (https://lyrixis.apixis.dev) is operated by {LEGAL_ENTITY}, {LEGAL_PLACE}, and is a fully online business. This page
          explains cancellation and refunds. For a refund request, email {mail}.
        </p>,
      ]}
      sections={[
        { heading: "All-Access ($30 a month)", body: [
          "All-Access renews every month until you cancel. You can cancel at any time from Billing. Cancellation takes effect at the end of the month you paid for, and you keep access until then. We do not refund partial months unless the law requires it.",
        ] },
        { heading: "Song unlocks ($3 or 300 Ixis)", body: [
          "A song unlock is delivered as soon as the lyrics are ready, so it is non-refundable once delivered. If processing fails or the result is unusable and we cannot fix it, we refund that unlock.",
        ] },
        { heading: "Voice Songs", body: [
          "Voice setup, voice songs, extra takes and release requests are non-refundable once the work has started. If a job fails on our side, we refund it or run it again at no charge. A release request does not guarantee that a distributor or store accepts the song.",
        ] },
        { heading: "Ixis", body: [
          "Ixis is bought in the Apixis Wallet and follows the Wallet's terms. Ixis spent on Lyrixis is non-refundable once used, except where this page says otherwise. Ixis has no cash value and cannot be withdrawn.",
        ] },
        { heading: "Failed or duplicate charges", body: [
          <>If a charge fails or is duplicated, we refund the failed or duplicate amount. Email {mail} with the date, the amount, and the last four digits of the card or the Ixis receipt.</>,
        ] },
        { heading: "How refunds are paid", body: [
          "Card refunds go back to the original card through Stripe and usually appear within 5 to 10 business days. Ixis refunds go back to your Apixis Wallet.",
        ] },
        { heading: "Contact and law", body: [
          <>{LEGAL_ENTITY}, {LEGAL_PLACE}. Email {mail}. This policy is governed by the laws of the State of Illinois. Nothing here limits rights you have under the consumer laws of the place where you live.</>,
        ] },
      ]}
    />
  );
}
