import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LEGAL_EMAIL, LEGAL_ENTITY, LEGAL_PLACE, LEGAL_UPDATED } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Terms of Service | Lyrixis",
  description: "The terms for using Lyrixis, operated by Apixis Dev LLC, Peoria, Illinois.",
};

const mail = <a href={`mailto:${LEGAL_EMAIL}`} className="text-cyan hover:underline">{LEGAL_EMAIL}</a>;

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      updated={LEGAL_UPDATED}
      intro={[
        <p key="a">
          These terms are an agreement between you and {LEGAL_ENTITY}, {LEGAL_PLACE} (&quot;Lyrixis&quot;, &quot;we&quot;, &quot;us&quot;), for the
          website and services at https://lyrixis.apixis.dev. Lyrixis is a fully online business. We have no store or office open to the public,
          and every product is delivered over the internet.
        </p>,
        <p key="b">By creating an account, uploading a file, or paying for anything on Lyrixis, you agree to these terms. If you do not agree, do not use Lyrixis.</p>,
      ]}
      sections={[
        { heading: "Who can use Lyrixis", body: [
          "You must be at least 13 years old, and old enough to form a binding contract where you live, or have a parent or guardian agree for you. If you use Lyrixis for a company, you confirm you can bind that company to these terms.",
        ] },
        { heading: "Your account and Apixis ID", body: [
          "You sign in with an Apixis ID, the shared account for the Apixis family of sites. Keep your sign-in details private. You are responsible for activity on your account. Tell us at once if you think someone else has used it.",
        ] },
        { heading: "What Lyrixis does", body: [
          "Lyrixis turns audio you upload into synchronized lyrics and related data (timecodes, structure, language cues and exports such as TXT, SRT, LRC and JSON). It also offers a lyrics catalog, Cixy (an AI assistant), and Voice Songs.",
          "Results are produced by automated systems, including AI models, and can contain mistakes. Check important output before you publish or rely on it.",
        ] },
        { heading: "Your uploads and your rights", body: [
          "Upload only recordings, lyrics and voice samples that you own or have permission to use. When you upload, you confirm you have those rights.",
          "You keep ownership of what you upload. You give us a limited license to store, process and display it only as needed to run Lyrixis for you. We do not sell your uploads, and we do not use them to train third-party AI models.",
          "Voice Songs uses a model of your own voice. Upload only your own voice, and only with your consent. Do not use Lyrixis to imitate another person's voice.",
        ] },
        { heading: "Acceptable use", body: [
          "Do not use Lyrixis to break the law, infringe anyone's rights, upload malware, scrape or overload the service, get around limits or payments, or harass, deceive or harm anyone.",
          "We may remove content or suspend accounts that break these terms.",
        ] },
        { heading: "Prices, payment and renewal", body: [
          "Prices are shown on the Pricing page before you pay, and these terms use the same prices. One song unlock is $3 (300 Ixis). All-Access is $30 a month (3,000 Ixis). Label and Enterprise plans are quoted by our sales team and have no fixed price here.",
          "All-Access is the plan that includes song lyrics, lyric video downloads, translations, and Voices. Lyric video downloads, translations, and the Voices marketplace are not available yet. The Pricing page marks them Coming soon. What works today is what that page marks Included: unlimited song lyrics (synced lyrics, playback, corrections, and TXT, SRT, LRC, and JSON downloads) and the own-voice allowance (your voice model, 4 voice songs, and 1 release each month). A Coming soon feature is not a separate charge. Turning one on does not by itself change the $30 monthly price. Until a feature is offered, these terms do not promise that it works.",
          "You can pay by card or with Ixis from your Apixis Wallet. 100 Ixis equals $1. Ixis is an in-world credit, not money: it has no cash value and cannot be withdrawn or exchanged for cash.",
          "All-Access renews every month until you cancel. You can cancel at any time from the Billing page, or by emailing us. Cancellation takes effect at the end of the current paid period, and you keep access until then. Lyrixis does not charge a one-time activation fee. A one-time activation fee is non-refundable.",
          "Every charge, by card or with Ixis, is emailed to you as a receipt and kept as a permanent record on your account Billing page at https://lyrixis.apixis.dev/billing. That page is the payment history for the account.",
          <>Refunds and cancellation follow our <Link href="/refunds" className="text-cyan hover:underline">Refunds & cancellation</Link> policy.</>,
        ] },
        { heading: "Voice Song releases", body: [
          "A release request does not put a song on any store. Store status stays pending distributor until a distributor accepts it. Master royalties a distributor reports for a Voice Song release are split 90% to you and 10% to Lyrixis.",
        ] },
        { heading: "Copyright complaints", body: [
          <>If you believe content on Lyrixis infringes your copyright, email {mail} with the work, the content and where it appears, your contact details, and a statement that you have a good-faith belief the use is not authorized. We remove infringing content and may close repeat infringers&apos; accounts.</>,
        ] },
        { heading: "Privacy", body: [
          <>Our <Link href="/privacy" className="text-cyan hover:underline">Privacy Policy</Link> explains what we collect and how we use it.</>,
        ] },
        { heading: "Changes and ending", body: [
          "We may change Lyrixis or these terms. If a change is material, we will post the new terms here with a new date before it takes effect. You can stop using Lyrixis at any time and ask us to delete your account. We may suspend or end access if you break these terms.",
        ] },
        { heading: "Disclaimers", body: [
          "Lyrixis is provided as is and as available. To the extent the law allows, we disclaim all warranties, express or implied, including merchantability, fitness for a particular purpose and non-infringement.",
        ] },
        { heading: "Limitation of liability", body: [
          "To the extent the law allows, Apixis Dev LLC is not liable for indirect, incidental, special, consequential or punitive damages, or for lost profits, data or goodwill. Our total liability for any claim is limited to the amount you paid Lyrixis in the 12 months before the claim, or $100, whichever is greater.",
        ] },
        { heading: "Governing law and disputes", body: [
          "These terms are governed by the laws of the State of Illinois, without regard to its conflict-of-law rules. Any dispute will be brought in the state or federal courts located in Peoria County, Illinois, and you and we consent to their jurisdiction. Nothing here limits rights you have under the consumer laws of the place where you live.",
        ] },
        { heading: "Contact", body: [
          <>{LEGAL_ENTITY}, {LEGAL_PLACE}. Email {mail}.</>,
        ] },
      ]}
    />
  );
}
