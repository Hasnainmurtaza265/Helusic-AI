import React, { useState } from "react";
import { ShieldCheck, Scale, X } from "lucide-react";

const privacySections = [
  ["Information we collect", [
    "Account details such as your name and email address when you create an account.",
    "Conversation content and related metadata when you are signed in and chat history is saved.",
    "Basic technical and diagnostic information needed to operate, secure, and troubleshoot the service.",
    "Guest prompts are processed to generate a reply, but guest conversation content is not saved to the HELUSIC conversation-history database. A guest-usage counter may be stored to enforce the free-message limit."
  ]],
  ["How we use information", [
    "To provide chat, coding, research, voice, and website-generation features.",
    "To authenticate accounts, save and display signed-in conversation history, and protect the service against abuse.",
    "To diagnose errors, maintain security, and improve reliability."
  ]],
  ["AI and service providers", [
    "When you submit a prompt, the relevant content may be sent to third-party AI model providers to generate a response. Research requests may also be sent to web-search providers to retrieve sources.",
    "Those providers process information under their own terms and privacy practices. Do not submit passwords, payment-card details, government identifiers, confidential business information, or other sensitive information unless you are comfortable with that processing.",
    "Generated answers can be inaccurate. Verify important information independently."
  ]],
  ["Conversation retention and deletion", [
    "Each signed-in chat message is automatically deleted 30 days after that individual message was sent. New messages in the same conversation do not extend the retention period of older messages. The conversation remains available while it contains messages that have not expired; it may disappear once all its messages have expired.",
    "Expired messages are removed by scheduled cleanup and when conversation history is accessed. Scheduled cleanup may not run at the exact moment the 30-day period ends.",
    "You can also delete a saved conversation yourself from the chat sidebar. A deleted conversation is removed from the active conversation database and cannot be restored through the app.",
    "Guest conversation content is not stored in the conversation-history database. Browser-local data, such as cached chat display or session information, may remain on your device until cleared."
  ]],
  ["Storage and security", [
    "Account passwords are stored as password hashes with salts, not as readable passwords. Authentication tokens and some interface state may be stored in your browser.",
    "We use reasonable technical measures to protect information, but no online service or transmission method can be guaranteed completely secure."
  ]],
  ["Your choices and updates", [
    "You can choose what you submit, delete saved conversations, sign out, and clear HELUSIC AI site data from your browser.",
    "This policy may be updated as features, providers, or legal requirements change. The latest version will be published in the app with its effective date."
  ]]
];

const termsSections = [
  ["Using HELUSIC AI", [
    "You must provide accurate account information, keep your sign-in credentials secure, and be legally permitted to use the service in your location.",
    "You are responsible for the prompts, files, code, and other content you submit, and for reviewing outputs before using or publishing them.",
    "Do not use HELUSIC AI for unlawful activity, harassment, fraud, infringement, security abuse, or to create or distribute harmful content."
  ]],
  ["AI outputs and generated websites", [
    "Responses, research summaries, code, and generated websites are provided for assistance and may contain errors, omissions, outdated information, or insecure code.",
    "You are responsible for testing, reviewing, licensing, securing, and adapting generated material before production use. No output is guaranteed to be unique, error-free, or fit for a particular purpose.",
    "A generated storefront's sample cart and checkout may be demonstrations only. Unless a feature explicitly confirms otherwise, HELUSIC AI does not process real payments, place orders, manage live inventory, or connect shipping services."
  ]],
  ["Accounts and conversation history", [
    "You are responsible for activity under your account. We may restrict access when needed to protect the service or address misuse.",
    "Each signed-in chat message is automatically deleted 30 days after it was sent, including messages in pinned conversations. New messages do not extend older messages' retention periods. A conversation may disappear when all of its messages have expired. You can delete conversations earlier from the sidebar.",
    "Do not rely on HELUSIC AI as the sole place to keep important records, code, or other materials. Save your own copies."
  ]],
  ["Third-party services and availability", [
    "Some features rely on external AI, search, hosting, or infrastructure providers. Their services may change, become unavailable, or be governed by separate terms.",
    "HELUSIC AI may be changed, suspended, or discontinued, and features may be added, limited, or removed as the service evolves."
  ]],
  ["No professional advice; limitation", [
    "HELUSIC AI is a general-purpose assistant, not a substitute for qualified legal, medical, financial, cybersecurity, or other professional advice.",
    "To the extent permitted by applicable law, the service is provided on an “as available” basis without guarantees of uninterrupted operation, accuracy, or fitness for a particular purpose. Nothing in these terms excludes liability that cannot lawfully be excluded."
  ]],
  ["Changes and contact", [
    "We may update these terms from time to time. Continued use after an updated version is published means you accept the revised terms to the extent permitted by law.",
    "A public support and legal-contact address has not yet been published in this early-access build. Do not treat this draft as a substitute for a final, jurisdiction-specific legal review."
  ]]
];

export default function Legal({ initialPage = "privacy", onClose }) {
  const [page, setPage] = useState(initialPage);
  const sections = page === "privacy" ? privacySections : termsSections;
  return <div className="legal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="legal-modal" role="dialog" aria-modal="true" aria-labelledby="legal-title">
      <header className="legal-header">
        <div className="legal-brand"><span className="legal-mark"><ShieldCheck size={18}/></span><div><strong>HELUSIC AI</strong><small>TRUST & TRANSPARENCY</small></div></div>
        <button className="auth-close" onClick={onClose} aria-label="Close legal information"><X size={18}/></button>
      </header>
      <div className="legal-tabs" role="tablist" aria-label="Legal documents">
        <button role="tab" aria-selected={page === "privacy"} className={page === "privacy" ? "active" : ""} onClick={() => setPage("privacy")}><ShieldCheck size={14}/> Privacy Policy</button>
        <button role="tab" aria-selected={page === "terms"} className={page === "terms" ? "active" : ""} onClick={() => setPage("terms")}><Scale size={14}/> Terms of Service</button>
      </div>
      <div className="legal-content">
        <span className="legal-kicker">EFFECTIVE DATE · 29 DECEMBER 2026</span>
        <h2 id="legal-title">{page === "privacy" ? "Privacy Policy" : "Terms of Service"}</h2>
        <p className="legal-intro">{page === "privacy"
          ? "This policy explains what HELUSIC AI handles when you use the app, why it is used, and how conversation retention works."
          : "These terms describe the basic rules for using HELUSIC AI, including AI-generated content, accounts, and service limitations."}</p>
        {sections.map(([heading, paragraphs]) => <section className="legal-section" key={heading}>
          <h3>{heading}</h3>
          {paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
        </section>)}
        <p className="legal-disclaimer">HELUSIC AI is an early-access product. These documents are an informational starting point, not legal advice or a guarantee of compliance with every law. Have them reviewed for the jurisdictions and providers involved before public commercial launch.</p>
      </div>
      <footer className="legal-footer"><span>HELUSIC AI · EARLY ACCESS</span><button onClick={onClose}>Close</button></footer>
    </section>
  </div>;
}
