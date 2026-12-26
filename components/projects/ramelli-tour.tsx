"use client";

import { useEffect, useRef, useState } from "react";
import { IPhone } from "@/components/projects/device-frames";

const STEPS = [
  { id: "home", title: "One field", text: "The app opens on a question, set as large as it can be. Everything else is plain rows around it: suggestions, chats, and what each will cost.", alt: "Ramelli’s home screen on iPhone: a large empty question field with four suggestions under it" },
  { id: "models", title: "Pick a model in one step", text: "One page holds every model, and how hard it should think sits right under the one in use. Hold a model for its details, or choose up to four and ask them together.", alt: "Ramelli’s model picker with Gemini 3 Flash selected and four thinking levels below it" },
  { id: "compare-blind", title: "Vote without knowing", text: "Blind Arena sends one question to two hidden models. You read both, choose, and only then see their names. Your own rankings build up over time.", alt: "A Blind Arena round on iPhone with Response A and Response B, and a button to choose" },
  { id: "research-card", title: "Send it to do the reading", text: "Pro Search and Deep Research report as they go, in a card that opens to every query and page. The sources stay with the answer, rated by authority.", alt: "Two research answers in Ramelli, one complete after reading six pages and one still reading sources" },
  { id: "schedules", title: "Have it ready by morning", text: "Schedule a prompt and the answer is waiting in your history when you wake up.", alt: "Ramelli’s scheduled prompts, with a daily morning briefing and a weekly reading list" },
];

/** The app, a step at a time: the phone stays put and turns its page as the words pass it. */
export function RamelliTour() {
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step));
    }, { rootMargin: "-50% 0px -50% 0px" });
    for (const item of list.children) observer.observe(item);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="ram-tour">
      <ol ref={listRef}>
        {STEPS.map((step, index) => (
          <li key={step.id} data-step={index} data-active={active === index ? "" : undefined}>
            <div className="ram-tour-inline"><IPhone src={`/ramelli/phone/${step.id}`} alt={step.alt} sizes="260px" /></div>
            <h3>{step.title}</h3>
            <p>{step.text}</p>
          </li>
        ))}
      </ol>
      {/* The same screens again, as one phone, where there is room beside the words. */}
      <div className="ram-tour-phone" aria-hidden="true">
        <div>
          {STEPS.map((step, index) => <div key={step.id} data-active={active === index ? "" : undefined}><IPhone src={`/ramelli/phone/${step.id}`} alt="" sizes="330px" /></div>)}
        </div>
      </div>
    </div>
  );
}
