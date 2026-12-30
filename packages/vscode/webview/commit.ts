// The page of the Commit panel. It draws what the extension sends and says what was pressed.
import arrowDown from "@vaporsoft-dev/design-system/icons/glyphs/current/navigation/arrow-down-16.svg";
import arrowUp from "@vaporsoft-dev/design-system/icons/glyphs/current/navigation/arrow-up-16.svg";
import branchGlyph from "@vaporsoft-dev/design-system/icons/glyphs/current/interface/branch-16.svg";
import check from "@vaporsoft-dev/design-system/icons/glyphs/current/interface/check-16.svg";
import chevronDown from "@vaporsoft-dev/design-system/icons/glyphs/current/interface/chevron-down-16.svg";
import gear from "@vaporsoft-dev/design-system/icons/glyphs/current/interface/settings-16.svg";
import type { Action, Said, Shown } from "../src/tab/commitMessages.ts";

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = className;
  e.append(...children);
  return e;
}

/** A drawing of the design system. It is a file of ours, so nothing from outside gets in here. */
function glyph(file: string): Element {
  const svg = new DOMParser().parseFromString(file.slice(file.indexOf("<svg")), "image/svg+xml").documentElement;
  svg.setAttribute("aria-hidden", "true");
  svg.removeAttribute("aria-label");
  svg.removeAttribute("role");
  return document.importNode(svg, true);
}

const plural = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : "s"}`;

/** Draws the panel into `into` and gives back what listens to the extension. */
export function commitPanel(into: HTMLElement, say: (said: Said) => void): (message: unknown) => void {
  let now: Shown | undefined;
  let typed = 0;

  const button = (className: string, act: Action | undefined, ...children: (Node | string)[]) => {
    const b = el("button", `btn sm ${className}`, ...children);
    b.type = "button";
    if (act) b.addEventListener("click", () => say({ do: act }));
    return b;
  };
  const named = (b: HTMLElement, name: string) => { b.title = name; b.setAttribute("aria-label", name); };

  const branch = el("span", "");
  const behind = el("span", ""), ahead = el("span", "");
  const switcher = button("g branch", "branch", glyph(branchGlyph), branch);
  switcher.title = "Switch or create a branch";
  const pull = button("g", "pull", glyph(arrowDown), behind), push = button("g", "push", glyph(arrowUp), ahead);
  const settings = button("g ic", "settings", glyph(gear));
  named(settings, "Kiwame settings");
  const top = el("div", "top", switcher, pull, push, settings);

  const box = el("textarea", "");
  box.rows = 1;
  box.placeholder = "Message";
  box.setAttribute("aria-label", "Commit message");
  const field = el("div", "iw sm", box);

  const says = el("p", "says");
  says.setAttribute("role", "status");

  const text = el("span", ""), icon = el("span", "icon");
  const main = button("p", undefined, icon, text);
  const more = button("p ic", "more", glyph(chevronDown));
  named(more, "More ways to commit");
  const buttons = el("div", "bgroup", main, more);
  into.replaceChildren(top, field, says, buttons);

  const line = (words = "") => { says.textContent = words; says.hidden = !words; };
  const write = () => { line("Write a message first"); box.focus(); };
  const press = () => {
    if (!now || now.busy) return;
    if (now.button.does === "commit" && !box.value.trim()) write();
    else say({ do: "main" });
  };

  main.addEventListener("click", press);
  box.addEventListener("input", () => {
    line(now?.says);
    say({ message: box.value, n: ++typed });
  });
  box.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    if (now?.button.does === "commit") press();
  });
  // Git says nothing when someone types in Source Control's own box, so ask when the panel is used again.
  addEventListener("focus", () => say({ do: "look" }));

  const draw = (shown: Shown) => {
    now = shown;
    const { does } = shown.button;
    top.hidden = shown.branch === undefined;
    branch.textContent = shown.branch ?? "";
    for (const [b, n, label, name] of [[pull, shown.behind, behind, "Pull"], [push, shown.ahead, ahead, "Push"]] as const) {
      b.hidden = n === undefined;
      label.textContent = String(n ?? "");
      named(b, `${name}, ${plural(n ?? 0, "commit")}`);
    }
    push.disabled = shown.busy || !shown.ahead;
    for (const b of [switcher, pull, more]) b.disabled = shown.busy;
    field.hidden = shown.message === undefined;
    // What was typed here since the extension last looked is newer than what it sends.
    if (shown.message !== undefined && shown.n === typed && shown.message !== box.value) box.value = shown.message;
    if (says.textContent !== "Write a message first" || does !== "commit" || box.value.trim()) line(shown.says);
    text.textContent = shown.button.text;
    icon.replaceChildren(...(does === "commit" ? [glyph(check)] : does === "push" ? [glyph(arrowUp)] : []));
    // Not only hidden: the group squares the corner between two buttons.
    if (does === "commit") buttons.append(more); else more.remove();
    main.classList.toggle("idle", does === "none");
    main.disabled = shown.busy || does === "none";
  };

  return (message) => {
    if (typeof message !== "object" || message === null) return;
    if ("show" in message && message.show) draw(message.show as Shown);
    else if ("write" in message) write();
  };
}
