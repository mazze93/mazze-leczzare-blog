/**
 * Each public offer and its server-side inquiry context share one versioned record.
 * Bump `version` whenever price, scope or terms change: inquiries carry it so a
 * request can be matched to the terms the visitor actually read.
 */
export interface ServiceOffer {
  readonly id: string;
  readonly version: string;
  readonly name: string;
  readonly priceUsd: number;
  readonly depositUsd: number;
  readonly turnaround: string;
  readonly path: string;
  readonly requestPath: string;
  readonly scope: string;
  /** Short unit shown on the contact form's offer card, e.g. "One repository". */
  readonly formSummary: string;
  readonly inquiryTemplate: string;
}

export const HARDENING_SPRINT = {
  id: 'github-hardening',
  version: '2026-10-30',
  name: 'GitHub Repository Hardening Sprint',
  priceUsd: 1250,
  depositUsd: 625,
  turnaround: 'Five business days after scope, access and the deposit are confirmed',
  path: '/hire/',
  requestPath: '/contact/?service=github-hardening',
  scope: 'One GitHub repository and up to three existing GitHub Actions workflows',
  formSummary: 'One repository',
  inquiryTemplate: [
    'I would like to discuss the GitHub Repository Hardening Sprint ($1,250 USD).',
    '',
    'Repository URL or a brief description (no private code or credentials):',
    'Public or private repository, and GitHub plan:',
    'Number of GitHub Actions workflows:',
    'Does the current build/test workflow pass?',
    'Team size and who can approve repository settings:',
    'What would you most like to fix, and is there a deadline?',
  ].join('\n'),
} as const satisfies ServiceOffer;

/**
 * Second offer, added 2026-12-26. Price, deposit and turnaround are the
 * recommended option from the draft PR; the owner sets the final terms
 * before this ships.
 */
export const UNTRUSTED_INPUT_REVIEW = {
  id: 'untrusted-input-review',
  version: '2026-12-26',
  name: 'Untrusted Input Review',
  priceUsd: 1750,
  depositUsd: 875,
  turnaround: 'Seven business days after scope, access and the deposit are confirmed',
  path: '/hire/untrusted-input/',
  requestPath: '/contact/?service=untrusted-input-review',
  scope: 'One service or library and up to three entry points that parse untrusted input',
  formSummary: 'One service or library',
  inquiryTemplate: [
    'I would like to discuss the Untrusted Input Review ($1,750 USD).',
    '',
    'Service or library (a link or a brief description; no private code or credentials):',
    'Where untrusted input enters (uploads, API bodies, config, webhooks):',
    'Formats and parsers involved, if known (YAML, JSON, XML, Markdown, archives):',
    'Can the service be built and run outside production?',
    'Team size and who can approve fixes:',
    'Is there a deadline or an incident behind this request?',
  ].join('\n'),
} as const satisfies ServiceOffer;

/** Every offer the contact form and API accept, in the order /hire/ lists them. */
export const SERVICE_OFFERS: readonly ServiceOffer[] = [HARDENING_SPRINT, UNTRUSTED_INPUT_REVIEW];

export function getServiceOffer(value: unknown): ServiceOffer | undefined {
  if (typeof value !== 'string') return undefined;
  return SERVICE_OFFERS.find((offer) => offer.id === value);
}

export function serviceFromSearch(search: string): ServiceOffer | undefined {
  return getServiceOffer(new URLSearchParams(search).get('service'));
}

export function formatUsd(amount: number): string {
  return `$${amount.toLocaleString('en-US')} USD`;
}
