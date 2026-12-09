"use client";

/** Where the content starts: the marked <main>, or, where <main> also holds the navbar, its heading. */
function skipTarget(): HTMLElement | null {
  return (
    document.getElementById("main-content") ??
    document.querySelector<HTMLElement>("main h1") ??
    document.querySelector<HTMLElement>("main")
  );
}

/**
 * The first stop for a keyboard: hidden until focused, it jumps past the navigation.
 * Focus is moved by hand, because the home page handles `#` links itself and would
 * otherwise only scroll. The target is made focusable only for the jump, so a click
 * inside the page never lands focus on it.
 */
export function SkipLink() {
  const skip = (event: React.MouseEvent<HTMLAnchorElement>) => {
    const target = skipTarget();
    if (!target) return;
    event.preventDefault();
    if (!target.hasAttribute("tabindex")) {
      target.setAttribute("tabindex", "-1");
      target.classList.add("outline-none");
      target.addEventListener(
        "blur",
        () => {
          target.removeAttribute("tabindex");
          target.classList.remove("outline-none");
        },
        { once: true },
      );
    }
    target.focus();
  };

  return (
    <a
      href="#main-content"
      onClick={skip}
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:outline-none focus:ring-2 focus:ring-[hsl(var(--gold))]"
    >
      Skip to main content
    </a>
  );
}
