"use client";

import { useState } from "react";
import { motion } from "framer-motion";

const SAMPLES = [
  {
    id: "safe",
    label: "Known sender",
    verdict: "Safe",
    sender: "no-reply@robinhood.com",
    subject: "Important information about your application",
    body: "Hi Tawfiq, thank you for taking the time to apply. We wanted to let you know that we are no longer accepting applications for the New Grad, Toronto position.",
    phishing: 1.6,
    signals: ["verified sender", "no credential request", "no payment pressure"],
  },
  {
    id: "phishing",
    label: "Urgent impersonation",
    verdict: "Phishing",
    sender: "security-payments@rnicrosoft-login.co",
    subject: "Account access suspended",
    body: "Your account has been restricted. Confirm your identity within 30 minutes at http://rnicrosoft-login.co/verify or your mailbox will be deleted.",
    phishing: 96.8,
    signals: ["lookalike domain", "deadline pressure", "credential link"],
  },
];

export function Scanner() {
  const [index, setIndex] = useState(0);
  const sample = SAMPLES[index];
  const danger = sample.verdict === "Phishing";
  const cleaned = sample.body.replace(/http\S+/g, "").replace(/[^A-Za-z0-9\s]+/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  return <div className="phish-scanner">
    <div className="phish-scanner-pick" role="group" aria-label="Choose an example message">
      {SAMPLES.map((item, i) => <button key={item.id} type="button" aria-pressed={i === index} onClick={() => setIndex(i)}>{item.label}</button>)}
    </div>
    <div className="phish-scanner-grid">
      <article className="phish-mail">
        <p className="phish-mail-from">{sample.sender}</p>
        <p className="phish-mail-subject">{sample.subject}</p>
        <p>{sample.body}</p>
        <p className="phish-mail-clean"><span>Cleaned</span>{cleaned}</p>
      </article>
      <div className="phish-verdict" data-tone={danger ? "danger" : "safe"} aria-live="polite" aria-atomic="true">
        <p className="phish-verdict-word">{sample.verdict}</p>
        <p className="phish-verdict-score">{(danger ? sample.phishing : 100 - sample.phishing).toFixed(1)}% confidence</p>
        <div className="phish-meter" aria-hidden="true"><motion.span initial={false} animate={{ width: `${sample.phishing}%` }} transition={{ duration: .7, ease: [0.16, 1, 0.3, 1] }} /></div>
        <p className="phish-meter-legend"><span>Safe</span><span>Phishing</span></p>
        <ul>{sample.signals.map(signal => <li key={signal}>{signal}</li>)}</ul>
      </div>
    </div>
    <p className="pp-note">Illustrative examples. Nothing you see here is sent anywhere.</p>
  </div>;
}
