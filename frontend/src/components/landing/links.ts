// Links shown on the landing page (hero trust row and footer).
//
// DEMO_VIDEO_URL: the YouTube link of the ≤3-minute demo.
// DECK_URL:       the pitch deck PDF, served by the app itself from public/.
// While a value is empty, the page shows the label as plain "soon" text
// instead of a dead link.
export const DEMO_VIDEO_URL = 'https://youtu.be/nHQr-iJVI58'
export const DECK_URL = '/bol-register-deck.pdf'

export const REPO_URL = 'https://github.com/harshareddy-bathala/bol-register'

/** Sources for the problem statement (see components/landing/Problem.tsx). */
export const SOURCES = {
  hpp: {
    label: 'Health Policy and Planning, 2025',
    url: 'https://academic.oup.com/heapol/article/40/4/483/8015911',
  },
  pib: {
    label: 'PIB, Ministry of Health',
    url: 'https://pib.gov.in/PressReleaseIframePage.aspx?PRID=2096075',
  },
  newlines: {
    label: 'New Lines Magazine, 2026',
    url: 'https://newlinesmag.com/reportage/indias-digital-health-push-is-overworking-its-front-line-women/',
  },
} as const
