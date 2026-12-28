/**
 * Everything the site says lives here.
 * Edit this file to change the name, links and what the computer lists.
 */

export interface Link {
  label: string;
  href: string;
}

export interface Entry {
  /** Company, school or project. */
  title: string;
  /** Role or degree. */
  subtitle: string;
  /** Shown as written, e.g. "2024 - now". Keep to plain ASCII. */
  dates: string;
  location?: string;
  /** Path to a logo in public/, e.g. "/logos/acme.svg". Shown in one colour on the screen. */
  logo?: string;
  /** One or two plain sentences. */
  note?: string;
}

export interface Section {
  heading: string;
  entries: Entry[];
}

export interface Content {
  name: string;
  tagline: string;
  links: Link[];
  sections: Section[];
}

// TODO: the tagline and links are still placeholders.
export const content: Content = {
  name: "David Wang",
  tagline: "Software engineer.",
  links: [
    { label: "email", href: "davidwang1089[at]gmail.com" },
    { label: "github", href: "https://github.com/dwang88" },
    { label: "linkedin", href: "https://www.linkedin.com/in/davidwang1089" },
    { label: "x", href: "https://x.com/davidxwangg" },
  ],
  sections: [
    {
      heading: "Experience",
      entries: [
        {
          title: "Wayframe",
          logo: "/logos/wayframe.svg",
          subtitle: "Founding Engineer",
          dates: "Feb 2026 - now",
          location: "San Francisco, CA",
          note: "Creative agents for enterprise",
        },
        {
          title: "Aspect",
          logo: "/logos/aspect.svg",
          subtitle: "Founding Engineer",
          dates: "Sep 2025 - Feb 2026",
          location: "San Mateo, CA",
          note: "Scaled to 700K+ users and $2M ARR",
        },
        {
          title: "Letta",
          logo: "/logos/letta.svg",
          subtitle: "Software Engineer Intern",
          dates: "Jun 2025 - Sep 2025",
          location: "San Francisco, CA",
          note: "Stateful agents and memory",
        },
      ],
    },
    {
      heading: "Education",
      entries: [
        {
          title: "University of California, San Diego",
          subtitle: "B.S. Math",
          dates: "Jan 2026",
        },
      ],
    },
  ],
};

/**
 * Where a link leads when it is followed. An address written as
 * `name[at]example.com`, to keep it from scrapers, becomes a mail link.
 */
export function linkTarget(href: string) {
  if (/^(https?:|mailto:)/.test(href)) return href;
  const address = href.replace(/\s*\[at\]\s*/i, "@");
  return address.includes("@") ? `mailto:${address}` : href;
}
