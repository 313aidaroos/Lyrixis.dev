import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LEGAL_EMAIL, LEGAL_ENTITY, LEGAL_PLACE, LEGAL_UPDATED } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy | Lyrixis",
  description: "How Lyrixis, operated by Apixis Dev LLC, collects, uses and protects your information.",
};

const mail = <a href={`mailto:${LEGAL_EMAIL}`} className="text-cyan hover:underline">{LEGAL_EMAIL}</a>;

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated={LEGAL_UPDATED}
      intro={[
        <p key="a">
          This policy explains how {LEGAL_ENTITY}, {LEGAL_PLACE}, collects, uses and shares information when you use Lyrixis at
          https://lyrixis.apixis.dev. Lyrixis is a fully online business.
        </p>,
      ]}
      sections={[
        { heading: "What we collect", body: [
          "Account details from your Apixis ID: your email address, name if you give one, and an account identifier.",
          "Content you upload: audio files, lyrics, corrections, voice samples for Voice Songs, and messages you send to Cixy or to support.",
          "Payment details: you can pay by card or with Ixis. Card payments are handled by Stripe. We receive the amount, date, status and a receipt reference, not your full card number. Ixis payments are recorded by the Apixis Wallet. Every charge is emailed to you as a receipt and kept as a permanent record on your account Billing page.",
          "Usage and device data: pages viewed, actions taken, approximate location from your IP address, browser type and language. We use this to run, secure and improve the service and to pick your language.",
        ] },
        { heading: "How we use it", body: [
          "To provide Lyrixis: process your audio, show your lyrics and exports, run Cixy and Voice Songs, and keep your account working.",
          "To take payments, send receipts and account emails, answer support requests, prevent fraud and abuse, and meet legal duties.",
          "We do not sell your personal information, and we do not use your uploads to train third-party AI models.",
        ] },
        { heading: "Who we share it with", body: [
          "Service providers who process data for us under contract: hosting (Vercel), database and sign-in (Supabase), payments (Stripe), email (Resend), speech-to-text and AI providers that process your audio or messages to produce results, and the Apixis Wallet for Ixis.",
          "Other Apixis sites only see what your shared Apixis ID needs, such as your sign-in and Ixis balance.",
          "Authorities, when the law requires it, or to protect the rights and safety of our users and others. A buyer or successor, if our business is sold or reorganized.",
        ] },
        { heading: "Cookies", body: [
          "We use cookies that are needed to keep you signed in, remember your language and keep the site secure. We do not use advertising cookies.",
        ] },
        { heading: "How long we keep it", body: [
          "We keep your account data and uploads while your account is open. When you delete your account or ask us to, we delete or anonymize your data within 30 days, except records we must keep for tax, accounting or legal reasons.",
        ] },
        { heading: "Your choices and rights", body: [
          <>You can see your account details and download your exports. To delete a song, your uploads or your whole account, email us and we will do it. Depending on where you live, you may also have the right to access, correct, delete or move your data, or to object to some uses. Email {mail} and we will respond within 30 days.</>,
        ] },
        { heading: "Security", body: [
          "We use encryption in transit, access controls and private storage for uploads. No system is perfectly secure, so please use a strong password for your Apixis ID.",
        ] },
        { heading: "Children", body: [
          "Lyrixis is not for children under 13. We do not knowingly collect information from them. If you believe a child has given us information, contact us and we will delete it.",
        ] },
        { heading: "Where data is processed", body: [
          "Lyrixis is run from the United States. If you use it from elsewhere, your information is processed in the United States.",
        ] },
        { heading: "Changes", body: [
          "We will post any change to this policy here with a new date. If a change is material, we will tell you before it takes effect.",
        ] },
        { heading: "Refunds", body: [
          <>Cancellation and refunds are described in <Link href="/refunds" className="text-cyan hover:underline">Refunds & cancellation</Link>. The permanent payment history for your account is the <Link href="/billing" className="text-cyan hover:underline">Billing</Link> page.</>,
        ] },
        { heading: "Contact", body: [
          <>{LEGAL_ENTITY}, {LEGAL_PLACE}. Email {mail}. This policy is governed by the laws of the State of Illinois, without regard to its conflict-of-law rules. Disputes are brought in the state or federal courts located in Peoria County, Illinois.</>,
        ] },
      ]}
    />
  );
}
