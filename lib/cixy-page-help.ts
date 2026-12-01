/**
 * Page-by-page directions from Cixy (ported from Socixis `CixyPageHelp`, PR #76; 2026-10-05, Grok).
 * Steps describe what the Lyrixis code on each page actually does. Keep them plain and short.
 * Cixy's picture is the shared family photo, never an SVG stand-in. No religious wording.
 */
export const CIXY_AVATAR_SRC = "/cixy/cixy-lyrixis-avatar.webp";

export type CixyPageHelpEntry = {
  title: string;
  /** 3–6 plain-language steps for this page. */
  steps: string[];
  tips: string[];
  /** One-tap questions that open the Cixy chat with the question filled in. */
  suggestions: string[];
};

export const PAGE_HELP: Record<string, CixyPageHelpEntry> = {
  "/": {
    title: "Lyrixis home",
    steps: [
      "Type a song, artist, writer or ISRC in the search box and press Search the catalog, or tap one of the Examples.",
      "Scroll to the live demo to see how a track becomes synced lyrics. How to use Lyrixis walks through every step.",
      "All-Access is $30 a month (3,000 Ixis). One song without the plan is $3 (300 Ixis). Labels use Contact sales.",
      "Pay by card or with Ixis (100 Ixis = $1). Every Ixis site takes card AND Ixis, and lets you buy Ixis right on the site through Apixis Wallet. Where card checkout or on-site Ixis top-up isn't working on this site yet, it's coming soon. Add Ixis in the Apixis Wallet.",
      "To process your own song, sign in with Apixis ID and use Upload.",
    ],
    tips: ["The round ◈ button at the bottom right opens a full chat with me."],
    suggestions: ["What can Lyrixis do with my song?", "How much does one song cost?", "How do I upload a track?"],
  },
  "/catalog": {
    title: "Catalog search",
    steps: [
      "Search by title, artist, writer, year, ISRC or ISWC and press Search.",
      "Results are the public seed catalog (public-domain or original works). Commercial tracks stay licensed.",
      "Click a recording to open its page with metadata and lyrics on file.",
      "On a recording page, Redeem · 300 Ixis ($3) unlocks its exports. All-Access is $30 a month when you are on that plan.",
    ],
    tips: ["Searching is free. You only spend Ixis when you press Redeem."],
    suggestions: ["Which tracks are in the catalog right now?", "What is the difference between ISRC and ISWC?"],
  },
  "/catalog/": {
    title: "Recording page",
    steps: [
      "The top shows title, artist and IDs (ISRC, ISWC, UPC, writers) on file.",
      "Press Redeem · 300 Ixis ($3) to unlock this recording. You need to be signed in. All-Access is $30 a month.",
      "Pay by card or with Ixis. Every Ixis site takes card AND Ixis, and lets you buy Ixis right on the site through Apixis Wallet. Where card checkout or on-site Ixis top-up isn't working on this site yet, it's coming soon. If your Wallet is short, buy Ixis and come back.",
      "Once unlocked, download the lyrics as .txt, .lrc or .json from the same card.",
    ],
    tips: ["Redeeming the same recording again doesn't charge you twice."],
    suggestions: ["What do I get when I redeem?", "What is an LRC file?"],
  },
  "/add": {
    title: "Add a recording",
    steps: [
      "Fill in Title and Artist. Album, year, ISRC, ISWC, UPC and writers are optional but make the record searchable.",
      "Pick the lyrics license: Original work I wrote, or Public domain. Commercial lyrics are not accepted.",
      "Paste the lyrics and save. You land on the new recording's page.",
      "For many songs, use Bulk ingest below: paste CSV with the header shown, one recording per row.",
      "Metadata-only CSV rows need an ISRC, ISWC or UPC.",
    ],
    tips: ["ISRC looks like CC-XXX-YY-NNNNN and ISWC like T-000.000.001-0."],
    suggestions: ["How do I format the CSV?", "Can I add lyrics I didn't write?"],
  },
  "/pricing": {
    title: "Pricing",
    steps: [
      "Lyrixis All-Access is $30 a month (3,000 Ixis). It renews every month. Cancel anytime; it stays on until the end of the paid month.",
      "Included now: unlimited song lyrics, plus your own voice model, 4 voice songs, and 1 release a month. Lyric video downloads, translations, and the Voices marketplace are marked Coming soon.",
      "Without the plan, one song is $3 (300 Ixis). That unlock still works today.",
      "The full price list is on this page: song $3 (300 Ixis), voice setup $5 (500), voice song $6 (600), extra take 100 Ixis, release $9 (900, pending distributor), All-Access $30 a month. Every Ixis site takes card AND Ixis, and lets you buy Ixis right on the site through Apixis Wallet. Where card checkout or on-site Ixis top-up isn't working on this site yet, it's coming soon.",
      "Labels and companies: fill in Contact sales. Company, your name, work email, phone if you want, songs per month, seats, and a message.",
      "After Awad approves the company, the owner opens Team and invites people by email. They get All-Access on that company's songs.",
    ],
    tips: ["The thank-you screen means the request was saved. It is emailed to awad@apixis.dev when email is set up."],
    suggestions: ["What do I get for $30?", "Can I pay with a card?", "How do I cancel?", "What is Ixis?"],
  },
  "/cixy": {
    title: "Chat with Cixy",
    steps: [
      "Type a question in the chat box, or tap a starter question.",
      "I can search the Lyrixis catalog live and cite records by title, ISRC and writers.",
      "Ask about mixing, mastering loudness, metadata, splits, distribution or royalties. I answer with real numbers.",
      "I can't see your account, charge Ixis or change anything for you.",
    ],
    tips: ["No legal or tax advice. I'll tell you what to ask a lawyer or accountant."],
    suggestions: ["What LUFS should I master for Spotify?", "Explain ISRC vs ISWC and splits."],
  },
  "/feed": {
    title: "Family feed",
    steps: [
      "This is the shared Socixis feed with posts from every Apixis company.",
      "Scroll to read. Sign in with your Apixis ID to post, follow, comment and tip in Ixis.",
      "Tips come from your Apixis Wallet balance.",
    ],
    tips: [],
    suggestions: ["What is the family feed?", "How do tips work?"],
  },
  "/companies": {
    title: "Apixis companies",
    steps: [
      "Each card is one company in the Apixis family, with a one-line description.",
      "Press Visit site on a card to open that company in a new tab.",
      "One Apixis ID and one Apixis Wallet work across all of them.",
    ],
    tips: [],
    suggestions: ["What is Apixis ID?", "Which company does what?"],
  },
  "/vision": {
    title: "Vision & FAQ",
    steps: [
      "The top explains why Lyrixis exists and where it's going.",
      "Open any question in the FAQ below to read the answer.",
      "Still stuck? Ask me, or email lyrixis@apixis.dev.",
    ],
    tips: [],
    suggestions: ["Is search free?", "What will Lyrixis do next?"],
  },
  "/terms": {
    title: "Terms of Service",
    steps: [
      "These are the rules for using Lyrixis, from Apixis Dev LLC in Peoria, Illinois.",
      "Prices, renewal and cancellation are in section 6. Uploads and your rights are in section 4.",
      "Questions? Ask me, or email lyrixis@apixis.dev.",
    ],
    tips: [],
    suggestions: ["Can I cancel All-Access anytime?", "Who owns my uploads?"],
  },
  "/privacy": {
    title: "Privacy Policy",
    steps: [
      "This page lists what Lyrixis collects, why, and who helps us process it.",
      "To get a copy of your data or delete your account, email lyrixis@apixis.dev.",
    ],
    tips: [],
    suggestions: ["Do you train AI on my songs?", "How do I delete my account?"],
  },
  "/refunds": {
    title: "Refund Policy",
    steps: [
      "All-Access stops renewing when you cancel and stays on until the end of the paid month.",
      "Song unlocks and Voice Songs are refunded if the job fails on our side.",
      "Email lyrixis@apixis.dev with the date and receipt to ask for a refund.",
    ],
    tips: [],
    suggestions: ["How do I cancel?", "My song failed. Can I get a refund?"],
  },
  "/updates": {
    title: "Updates",
    steps: ["This page lists what shipped on Lyrixis, newest first.", "The catalog itself is the best place to see what's new."],
    tips: [],
    suggestions: ["What's new on Lyrixis?"],
  },
  "/waitlist": {
    title: "Early access",
    steps: [
      "Enter your full name and work email. Company or artist name is optional.",
      "Submit to join the early-access list. The page shows how many people have joined.",
      "We'll email you from lyrixis@apixis.dev when your access opens.",
    ],
    tips: [],
    suggestions: ["What does early access include?"],
  },
  "/support": {
    title: "Support",
    steps: [
      "Enter your email so we can reply.",
      "Add a short subject and pick a category: General, Bug Report, Feature Request or Billing.",
      "Describe what happened, including the page and what you pressed, then send.",
      "Replies come from lyrixis@apixis.dev.",
    ],
    tips: ["For Ixis balance questions, the Apixis Wallet holds the record of every charge."],
    suggestions: ["I was charged but the track is still locked", "How do I report a bug?"],
  },
  "/login": {
    title: "Sign in",
    steps: [
      "Press Log in with Apixis ID. One Apixis ID works on every Apixis site.",
      "Existing email accounts can use Magic link (we email a sign-in link) or Password.",
      "Forgot your password? Use Forgot password in the footer, the menu, or on this page. Open the reset link we email you.",
      "The sign-in help card on this page can answer questions about magic links and Apixis ID.",
    ],
    tips: ["Nobody from Lyrixis will ever ask for your password."],
    suggestions: ["I forgot my password", "What is Apixis ID?"],
  },
  "/signup": {
    title: "Create your account",
    steps: [
      "New accounts are Apixis ID only. Press Create your Apixis ID. That opens https://www.apixis.dev/enter?from=lyrixis.",
      "This page has no magic-link signup and no password signup.",
      "Every new Apixis ID gets 1,000 free Ixis once, in the shared Apixis Wallet. Forgot password is in the footer and on Sign in.",
    ],
    tips: [],
    suggestions: ["What is Apixis ID?", "Is it free to start?"],
  },
  "/set-password": {
    title: "Choose a password",
    steps: [
      "Type a new password and confirm it.",
      "Save, and you're signed in with the new password.",
      "Reset links expire after an hour and work once. If yours expired, request a new one from Sign in.",
    ],
    tips: [],
    suggestions: ["My reset link expired"],
  },
  "/dashboard": {
    title: "Your dashboard",
    steps: [
      "Your tracks table lists every song you uploaded, with status, language, access and confidence.",
      "Click a title to open its synced lyrics. Status moves from Queued to Completed (or Needs review) on its own.",
      "Paid shows Preview until you unlock a song for $3 (300 Ixis), or until your company Enterprise plan covers it.",
      "Upload a track adds a new song. All-Access is $30 a month. Every Ixis site takes card AND Ixis, and lets you buy Ixis right on the site through Apixis Wallet. Where card checkout or on-site Ixis top-up isn't working on this site yet, it's coming soon.",
      "The Ixis pill in the top bar is your Apixis Wallet balance. Buy Ixis tops it up.",
    ],
    tips: ["Confidence is how sure the transcription is. Low-confidence tracks are marked for review."],
    suggestions: ["How do I upload a song?", "What does Needs review mean?", "Where is my Ixis balance?"],
  },
  "/upload": {
    title: "Upload a song",
    steps: [
      "Choose an audio file: MP3, WAV, FLAC, M4A or OGG, up to 100 MB and 12 minutes.",
      "Title and Artist are optional. If you leave them empty, Lyrixis reads them from the file's tags.",
      "Tick the box confirming you have the rights to this recording. Lyrixis stores that confirmation.",
      "Press Upload and process. You go straight to the track page while the lyrics are made.",
    ],
    tips: ["Processing is free. You pay $3 (300 Ixis) to unlock one song, or $30 a month for All-Access. Every Ixis site takes card AND Ixis, and lets you buy Ixis right on the site through Apixis Wallet. Where card checkout or on-site Ixis top-up isn't working on this site yet, it's coming soon."],
    suggestions: ["Which file format is best?", "How long does processing take?", "What does the rights box mean?"],
  },
  "/tracks/": {
    title: "Your track",
    steps: [
      "The status badge updates every few seconds until the lyrics are Completed (or Needs review).",
      "Press play. The current line highlights, and you can click any word to jump the audio there.",
      "Before unlocking you see the first 30 seconds. Press Unlock full lyrics · 300 Ixis ($3), unless your company plan already covers it.",
      "All-Access is $30 a month. Pay by card or with Ixis. Every Ixis site takes card AND Ixis, and lets you buy Ixis right on the site through Apixis Wallet. Where card checkout or on-site Ixis top-up isn't working on this site yet, it's coming soon. The 300 Ixis unlock works today.",
      "After unlocking, use Correct to fix a line and Exports for TXT, SRT, LRC, or JSON. Lyric video is coming soon.",
    ],
    tips: [
      "If your Wallet is short, you're sent to buy Ixis and brought back to this track.",
      "If processing failed or stopped, press Retry processing. It picks up where it stopped and costs nothing.",
    ],
    suggestions: ["What do the amber marks mean?", "Which export do I need for Spotify or Apple Music?"],
  },
  "/how-to": {
    title: "How to use Lyrixis",
    steps: [
      "Follow the numbered steps on this page: account, upload, processing, playback, retry, and paying.",
      "All-Access is $30 a month (3,000 Ixis). One song is $3 (300 Ixis). Every Ixis site takes card AND Ixis, and lets you buy Ixis right on the site through Apixis Wallet. Where card checkout or on-site Ixis top-up isn't working on this site yet, it's coming soon.",
      "Lyric video downloads, translations, and Voices are marked Coming soon because they are not available yet.",
      "Label / Enterprise: fill in Contact sales on Pricing. After approval, the owner invites the team from Team.",
    ],
    tips: ["Companies only see their own songs."],
    suggestions: ["What do I get for $30?", "How does a company join?"],
  },
  "/team": {
    title: "Your company team",
    steps: [
      "This page is for a company Awad has marked as Enterprise. If you are not on one, start with Contact sales.",
      "Sign in with the work email on the request. The owner sees members, open invites, and songs processed.",
      "The owner invites teammates by email. They sign in with that email and land on this company.",
      "Everyone on the company gets All-Access for the company's songs. Another company's songs stay hidden.",
      "Unlimited song lyrics is included. Lyric video downloads, translations, and Voices are still coming soon.",
    ],
    tips: ["Seat count includes members and people who have not accepted yet."],
    suggestions: ["How do I invite my team?", "What do company members get?"],
  },
  "/admin/enterprise": {
    title: "Approve a company",
    steps: [
      "This page is only for Awad (alaidaroosawad@gmail.com and awad@apixis.dev).",
      "Each new Contact sales request is listed with the company, work email, songs per month, and seats.",
      "Press Mark as Enterprise. That creates the company and makes the contact the owner, or invites them if they have no account yet.",
      "They sign in with that work email, open Team, and invite the rest of the company.",
    ],
    tips: ["The database migration 20261006_enterprise_accounts.sql has to be applied before requests can be saved."],
    suggestions: ["How do I approve a company?"],
  },
  "/voice-songs": {
    title: "Voice songs",
    steps: [
      "Open Record. Check the mic and the room, read the consent line aloud, then read each script line. Re-record any line that clips or sounds noisy.",
      "On Consent, agree in plain words, then read the phrase on screen out loud.",
      "On Lyrics, pick a theme, mood, and genre. Write with Cixy, then edit the lines. Other artists' names are refused.",
      "On Song, generate a preview and download it. A live song needs the music keys. Until then the page says not configured.",
      "Voice setup is $5 (500 Ixis). A voice song is $6 (600 Ixis). Pay on Checkout. You keep 90% of master royalties.",
    ],
    tips: ["Sign in with Apixis ID. Delete my voice removes the sample and the model."],
    suggestions: ["How do I record my voice?", "What does a voice song cost?", "Can I sing in someone else's voice?"],
  },
  "/voice-songs/record": {
    title: "Record your voice",
    steps: [
      "Start with the room check, then the mic check. The meter should sit low in a quiet room.",
      "Read the consent line aloud, then each script line at the pace shown. The counter shows how many lines are done.",
      "Re-record one line if it clips, is too quiet, or has room noise. The other lines stay.",
      "Save the sample when every line is done. Delete my voice removes the recording, the model, and the songs tied to it.",
    ],
    tips: ["A saved audio file is only a fallback. The mic recording is the path to use."],
    suggestions: ["How long should the sample be?", "How do I delete my voice?"],
  },
  "/voice-songs/consent": {
    title: "Voice consent",
    steps: [
      "Read the consent. It says the recording is your own voice and is used only for your Apixis ID.",
      "Tick the box and press Sign consent.",
      "Read the phrase on the right out loud, in the same voice as the sample, then stop.",
      "If the words do not match, read it again. We do not clone anyone else.",
    ],
    tips: ["The phrase is chosen on the server. It is not a famous lyric."],
    suggestions: ["Why do I read a phrase?", "Who can use my voice model?"],
  },
  "/voice-songs/lyrics": {
    title: "Write the lyric",
    steps: [
      "Set a title, theme, genre, and mood.",
      "Press Write with Cixy for a draft, or type your own lines.",
      "Cixy refuses other artists' names, song titles, and copied lyrics.",
      "Save and preview stores the lyric on your account.",
    ],
    tips: ["Edit any line before you generate. The draft is yours."],
    suggestions: ["Write a chorus about a night drive", "Why was my prompt refused?"],
  },
  "/voice-songs/preview": {
    title: "Your voice song",
    steps: [
      "Press Generate song after the sample, consent, phrase, and lyric are done.",
      "The first pass trains your voice, then writes the music, then re-sings it in your voice.",
      "Play the preview and download it. Previews are watermarked.",
      "If the page says not configured, the server is missing ELEVENLABS_API_KEY or REPLICATE_API_TOKEN.",
    ],
    tips: ["A voice song includes 3 takes. Setup is $5 (500 Ixis) and a song is $6 (600 Ixis)."],
    suggestions: ["How long does a song take?", "Why is the song not configured?"],
  },
  "/voice-songs/checkout": {
    title: "Voice songs checkout",
    steps: [
      "The prices are voice setup $5 (500 Ixis), a voice song $6 (600 Ixis), an extra take (100 Ixis), and a release $9 (900 Ixis).",
      "Pay with Ixis or by card. Every Ixis site takes card AND Ixis, and lets you buy Ixis right on the site through Apixis Wallet. Where card checkout or on-site Ixis top-up isn't working on this site yet, it's coming soon. Voice-song Ixis stays closed until those Wallet products are registered. Nothing is charged until then.",
      "All-Access ($30 a month) includes the voice model, 4 voice songs, and 1 release a month. A release stays pending distributor. The owner test pass skips the charge.",
      "An extra take is 100 Ixis only. 100 Ixis equals $1.",
    ],
    tips: ["100 Ixis equals $1. You keep 90% of master royalties."],
    suggestions: ["What does a voice song cost?", "Can I pay with Ixis?"],
  },
  "/voice-songs/release": {
    title: "Release your song",
    steps: [
      "Add the title, artist, genre, cover, release date, explicit flag, and the writers with splits that add up to 100%.",
      "The master royalty split is 90% artist and 10% Lyrixis. That is separate from the writer splits.",
      "AI vocals, AI music, and AI-assisted lyrics stay on. Confirm you have the rights.",
      "Submit for review. The status is pending distributor. The song is not on Spotify, Apple Music, Tidal, or any other store.",
    ],
    tips: ["Other artists' names are refused as the artist name and as the title."],
    suggestions: ["How do I release a voice song?", "What has to stay disclosed?"],
  },
  "/admin/voice-songs": {
    title: "Voice release queue",
    steps: [
      "This queue is only for the Lyrixis owner.",
      "Each request shows the artist, title, AI disclosure, and the 90 / 10 royalty split.",
      "Reject it with a note, or approve it.",
      "Approval keeps the store status at pending distributor. The song is not placed on a store.",
    ],
    tips: ["Apply database/migrations/0008_voice_song_releases.sql before the queue can load."],
    suggestions: ["How do I approve a voice release?"],
  },
  "/voice-songs/songs/": {
    title: "A voice song",
    steps: [
      "This page is one song from your account. Nobody else can open it.",
      "Press play to hear the watermarked preview, or download the file.",
      "Generate again for another of the included takes.",
      "If status says not configured, the music keys are not on the server yet.",
    ],
    tips: ["You own the master. Lyrixis keeps 10% of the royalties the distributor reports."],
    suggestions: ["Where do I download the song?", "How many takes do I get?"],
  },
  "/checkout/return": {
    title: "Card payment",
    steps: [
      "This page confirms a card payment after checkout.",
      "A song unlock is written on your account. All-Access renews monthly.",
      "Ixis payments still go through the Apixis Wallet. This page does not change your Ixis balance.",
    ],
    tips: ["If the payment is not confirmed, you can pay with Ixis instead."],
    suggestions: ["Can I pay with Ixis instead?"],
  },
  "/voice-songs/desk": {
    title: "Voice sample desk",
    steps: [
      "This desk is the 3 to 5 minute sample walkthrough. The guided studio stays on Voice songs.",
      "Sign in with Apixis ID, or open the demo. One private voice model belongs to that ID.",
      "Record 3 to 5 minutes, sign the consent, and read the random phrase aloud.",
      "Train the model, then write original lyrics with Cixy. Other artists' names are refused.",
      "A voice song is $6 (600 Ixis) and includes 3 takes. Setup is $5 (500 Ixis) once. An extra take is 100 Ixis.",
      "All-Access at $30 a month includes the voice model, 4 voice songs, and 1 release each month.",
    ],
    tips: ["Delete my voice removes the model and the recording. Preview audio is watermarked."],
    suggestions: ["How much is a voice song?", "Can I clone someone else's voice?"],
  },
  "/voice-songs/desk/record": {
    title: "Record a voice sample",
    steps: [
      "Use the prompts: talk, sing on la, read the line, then hum.",
      "Press Start recording and watch the level. Clipping or a very quiet take will be rejected.",
      "Stop between 3 and 5 minutes, then Save sample.",
      "In the demo, Use a demo sample stands in so you can click through without a microphone.",
    ],
    tips: ["The file stays in a private bucket. Other accounts cannot read it."],
    suggestions: ["How long should the sample be?", "What if the mic clips?"],
  },
  "/voice-songs/desk/consent": {
    title: "Desk voice consent",
    steps: [
      "Read the consent. It says this is your voice, stored only for songs you ask for, and deletable in one step.",
      "Tick the box and sign. Lyrixis will not train without that.",
      "Read the random phrase on the screen aloud. The words have to match.",
      "Then pay for setup ($5 or 500 Ixis) or use the All-Access allowance if it is on.",
    ],
    tips: ["The phrase changes. It is the liveness check, the same idea as a read-aloud captcha."],
    suggestions: ["What am I agreeing to?", "Why do I read a phrase?"],
  },
  "/voice-songs/desk/train": {
    title: "Train your voice",
    steps: [
      "Press Train model after consent and the read-aloud check.",
      "Live training needs the voice provider key. If it is missing, the page says not configured.",
      "The demo finishes immediately and labels the model as a demo.",
      "Delete my voice removes the model and the raw recording together.",
    ],
    tips: ["Re-recording is included in the one-time setup."],
    suggestions: ["How long does training take?", "How do I delete my voice?"],
  },
  "/voice-songs/desk/write": {
    title: "Write with Cixy",
    steps: [
      "Choose a theme, mood, and genre, and add a note that is yours.",
      "Ask Cixy for a verse and chorus. Edit any line in the box.",
      "Cixy refuses another artist's name, a known song title, or a request to copy a voice.",
      "Pay $6 (600 Ixis) or use one of the 4 monthly All-Access songs, then the song is generated.",
    ],
    tips: ["If Cixy is not configured, the demo writer drafts an original lyric and says so."],
    suggestions: ["Will Cixy copy a famous song?", "What is included in a voice song?"],
  },
  "/voice-songs/desk/song/": {
    title: "Preview your song",
    steps: [
      "Play the watermarked preview. The badge names the music provider and the voice provider.",
      "Edit the lyric and move the voice/backing mix, then press Re-sing.",
      "Three takes are included. After that, an extra take is 100 Ixis ($1).",
      "When a take is ready, Request a release to send it to review.",
    ],
    tips: ["A missing provider key stops a live render and explains which key is needed. The demo still plays a stand-in."],
    suggestions: ["Why is the preview watermarked?", "How do I get another take?"],
  },
  "/voice-songs/desk/release": {
    title: "Desk release",
    steps: [
      "Enter your own artist name and the title. Another artist's name is blocked.",
      "Add credits, optional cover art, and read the AI disclosure.",
      "The split is recorded as you 90% and Lyrixis 10%.",
      "Accept the rights line. The release is $9 (900 Ixis), or the 1 release included with All-Access.",
      "It waits in the review queue. Stores are contacted only after approval, and only if a distributor key exists.",
    ],
    tips: ["You can request at most 4 releases in a month."],
    suggestions: ["What does the AI disclosure say?", "When does it reach a store?"],
  },
  "/voice-songs/desk/admin": {
    title: "Desk release review",
    steps: [
      "This queue is for a Lyrixis reviewer. In the demo you only see your own requests.",
      "Read the artist, title, split, and AI disclosure.",
      "Approve to hand it to the distributor. Reject to send it back.",
      "If Too Lost or Revelator is not configured, approval stays on file and the distributor line says not configured.",
    ],
    tips: ["Raw voice recordings are not shown on this page. The studio queue is at Admin, Voice songs."],
    suggestions: ["What happens when I approve?"],
  },
  "/voice-songs/train": {
    title: "Train your voice",
    steps: [
      "This address opens the desk training page.",
      "Press Train model after consent and the read-aloud check.",
      "If the voice provider key is missing, the page says not configured. The demo finishes immediately and says it is a demo.",
      "Delete my voice removes the model and the raw recording together.",
    ],
    tips: ["Re-recording is included in the one-time setup."],
    suggestions: ["How long does training take?"],
  },
  "/voice-songs/write": {
    title: "Write the lyric",
    steps: [
      "This address opens the desk writing page.",
      "Choose a theme, mood, and genre, and add a note that is yours.",
      "Ask Cixy for a verse and chorus, then edit any line.",
      "Cixy refuses another artist's name, a known song title, or a request to copy a voice.",
    ],
    tips: ["Pay $6 (600 Ixis) or use one of the 4 monthly All-Access songs, then the song is generated."],
    suggestions: ["Will Cixy copy a famous song?"],
  },
  "/voice-songs/admin": {
    title: "Voice release queue",
    steps: [
      "This address opens the desk review queue.",
      "Read the artist, title, split, and AI disclosure.",
      "Approve to hand it to the distributor, or reject to send it back.",
      "If a distributor is not configured, approval stays on file and the page says not configured.",
    ],
    tips: ["The song is not placed on a store from this page."],
    suggestions: ["What happens when I approve?"],
  },
  "/voice-songs/song/": {
    title: "A voice song",
    steps: [
      "This address opens that song on the desk.",
      "Play the watermarked preview. The badge names the music provider and the voice provider.",
      "Edit the lyric and press Re-sing. Three takes are included.",
      "Request a release when a take is ready. The status stays pending distributor.",
    ],
    tips: ["An extra take after the included three is 100 Ixis."],
    suggestions: ["Where do I download the song?"],
  },
  "/billing": {
    title: "Billing",
    steps: [
      "This page lists card and Ixis payments on your account: the date, the amount, what it was for, and the method.",
      "A card payment opens the processor receipt when one is stored. An Ixis payment opens a receipt you can print.",
      "All-Access shows the next card renewal date when a card subscription is on the account.",
      "Cancel All-Access stops the next card charge. Access stays on until the date shown.",
      "If a row says Not stored, Lyrixis does not have that detail in an existing table. The note at the bottom names the gap.",
    ],
    tips: ["The Apixis Wallet is the balance of record. 100 Ixis equals $1."],
    suggestions: ["How do I cancel All-Access?", "Where is my receipt?"],
  },
  "/billing/receipts/": {
    title: "Receipt",
    steps: [
      "This page is one payment: the date, your account email, what it was for, the amount, and the method.",
      "Press Print receipt to print or save it.",
      "A card payment that has a processor link also shows Open the card receipt.",
      "Back to billing returns to the full list.",
    ],
    tips: ["Ixis receipts say the Wallet is the balance of record."],
    suggestions: ["What does this receipt mean?"],
  },
  "/voices": {
    title: "Lyrixis Voices",
    steps: [
      "If the page says Opening soon, Voices is invite-only. Press Join the waitlist and leave your email.",
      "When Voices is open, search by name, language, dialect, or use, then press Filter.",
      "Open a voice to read its dialect, permissions, and price in Ixis. Save or Compare keeps a shortlist on this device.",
      "License asks for the use, channel, and territory. You pay from the Apixis Wallet, or with a plan allowance. The receipt freezes the terms.",
      "Your own singing voice is Voice songs, not this marketplace. It is not part of the $30 plan.",
    ],
    tips: ["Invite-only means sign in only helps if you already have access."],
    suggestions: ["What is Lyrixis Voices?", "How do I license a voice?"],
  },
  "/voices/compare": {
    title: "Compare voices",
    steps: [
      "The shortlist is stored on this device only. It is not an account.",
      "Add voices with Compare on a voice card or a voice page.",
      "Read dialect, tone, verification, and the starting Ixis price side by side.",
      "Open a name to go to that voice, then License if you want to pay.",
    ],
    tips: ["Clearing this browser's storage clears the shortlist."],
    suggestions: ["Where is my shortlist kept?"],
  },
  "/voices/saved": {
    title: "Saved and recent voices",
    steps: [
      "Saved voices and recently opened voices are stored on this device only.",
      "Open a name to go back to that voice page.",
      "Nothing here is a purchase. A license and its receipt live in the workspace.",
    ],
    tips: ["A different browser will not show this list."],
    suggestions: ["Why is my saved list empty?"],
  },
  "/voices/workspace": {
    title: "Voices workspace",
    steps: [
      "Sign in. This page is your business workspace: plan voiceovers left, Ixis credit, and what you spent this month.",
      "Open a project, write the script, and choose a voice you are allowed to use.",
      "Pay from the workspace allowance or from your Apixis Wallet. Nothing is charged before you confirm.",
      "When a job is delivered, open its receipt. The terms are the ones frozen at purchase.",
    ],
    tips: ["If Voices is still opening soon, this page stays on the waitlist instead of the workspace."],
    suggestions: ["Where are my voiceovers?", "How do I pay for a license?"],
  },
  "/voices/creator": {
    title: "Voices creator",
    steps: [
      "Sign in, then create a creator profile with a handle, a display name, and a short bio.",
      "Choose what the voice may be used for, whether you approve scripts, and the languages and dialects.",
      "Record or upload samples only as yourself. We do not take someone else's voice.",
      "Earnings are described as 60 percent of each license after the Apixis fee and provider cost, in Ixis. Payouts are not available yet, so they stay on the Lyrixis ledger.",
    ],
    tips: ["You can pause or retire a voice later. Earnings are not guaranteed."],
    suggestions: ["How do I offer my voice?", "When do creators get paid?"],
  },
  "/voices/admin": {
    title: "Voices admin",
    steps: [
      "This queue is only for a Lyrixis Voices admin. Anyone else gets a not-found page.",
      "Review voices waiting for verification and dialect review.",
      "Read the ledger balance. Release matured earnings only from this page.",
      "Purchases and workspaces listed here are the live or demo records, not a new charge.",
    ],
    tips: ["If Voices is closed, the page shows Opening soon instead of the queue."],
    suggestions: ["How do I review a voice?"],
  },
  "/voices/creators/": {
    title: "A creator's voices",
    steps: [
      "This page is one creator's public storefront: name, bio, and the voices they offer.",
      "A demo badge means the creator is fictional sample data, not a real person.",
      "Open a voice to read permissions and price, then License if it is available.",
    ],
    tips: ["Hire for a custom recording only shows when that creator turned it on."],
    suggestions: ["Is this a real person?"],
  },
  "/voices/receipts/": {
    title: "Voice license receipt",
    steps: [
      "Sign in. This receipt is one license: the voice, the seconds billed, and the Ixis or plan allowance that paid.",
      "The license terms are frozen at purchase. They do not change if the voice's permissions change later.",
      "Download the delivery from this page when the job is fulfilled.",
      "A demo badge means no real money moved.",
    ],
    tips: ["The Wallet receipt id, when present, is the Apixis Wallet's record of the same charge."],
    suggestions: ["Where do I download the voiceover?"],
  },
  "/voices/profile": {
    title: "A voice",
    steps: [
      "Read the dialect, verification, and what this voice may be used for.",
      "Play a sample. A demo badge means the voice is fictional.",
      "Save or Compare keeps it on this device.",
      "Press License when the voice is active and paid generation is allowed. The price is in Ixis.",
    ],
    tips: ["If the voice is not available for new licenses, the license page says so."],
    suggestions: ["What am I allowed to do with this voice?"],
  },
  "/voices/license": {
    title: "License a voice",
    steps: [
      "Sign in with Apixis ID. Forgot password is on this page if you use an email login.",
      "Choose the use, channel, territory, and term. Blocked uses are not offered.",
      "Write the script. If the creator must approve it, nothing is charged until they do.",
      "Pay from your Apixis Wallet or a plan allowance. The receipt freezes the terms.",
    ],
    tips: ["Publication is offered only when that voice allows it."],
    suggestions: ["When am I charged?", "What if the creator has to approve the script?"],
  },
};

const FALLBACK: CixyPageHelpEntry = {
  title: "Lyrixis",
  steps: [
    "Use the top menu to reach the catalog, pricing and your dashboard.",
    "Signed in? Dashboard lists your tracks and Upload adds a new song.",
    "Ask me anything about this page with Ask Cixy below.",
  ],
  tips: [],
  suggestions: ["What can you do?", "How do I upload a song?"],
};

const DYNAMIC_HELP: { test: RegExp; route: string }[] = [
  { test: /^\/voices\/[^/]+\/license$/, route: "/voices/license" },
  { test: /^\/voices\/[^/]+$/, route: "/voices/profile" },
];

/** Exact route first, then a known dynamic shape, then the longest prefix ending in "/" (e.g. "/tracks/" for /tracks/trx_…). */
export function helpForPath(pathname: string): { route: string; entry: CixyPageHelpEntry } {
  const path = (pathname || "/").split("?")[0].replace(/(.)\/$/, "$1") || "/";
  if (PAGE_HELP[path]) return { route: path, entry: PAGE_HELP[path] };
  const dynamic = DYNAMIC_HELP.find((item) => item.test.test(path) && PAGE_HELP[item.route]);
  if (dynamic) return { route: dynamic.route, entry: PAGE_HELP[dynamic.route] };
  const prefix = Object.keys(PAGE_HELP)
    .filter((route) => route.endsWith("/") && route !== "/" && path.startsWith(route))
    .sort((a, b) => b.length - a.length)[0];
  if (prefix) return { route: prefix, entry: PAGE_HELP[prefix] };
  const section = Object.keys(PAGE_HELP)
    .filter((route) => route !== "/" && !route.endsWith("/") && path.startsWith(`${route}/`))
    .sort((a, b) => b.length - a.length)[0];
  if (section) return { route: section, entry: PAGE_HELP[section] };
  return { route: path, entry: FALLBACK };
}

/** Window event the page help fires; CixyWidget opens and fills in the question. */
export const CIXY_ASK_EVENT = "lyrixis:cixy-ask";
export type CixyAskDetail = { question: string; handled: boolean };
