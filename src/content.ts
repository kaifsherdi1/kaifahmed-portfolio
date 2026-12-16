// Everything the site says. Numbers come from src/generated (run `npm run data` after editing the role list).
import roles from './generated/roles.json'
import totals from './generated/totals.json'

const n = (v: number) => v.toLocaleString('en-US')
const of = (c: keyof typeof totals.countries) => totals.countries[c]
const count = (c: keyof typeof totals.countries) => `${c === 'Philippines' ? Math.floor(of(c).total / 10) * 10 : of(c).total}${of(c).more ? '+' : ''}`

/** Functions hired for in a country, largest first. */
const functions = (country: string) => {
  const m = new Map<string, number>()
  for (const r of roles) if (r.country === country) m.set(r.fn, (m.get(r.fn) ?? 0) + 1)
  return [...m].filter(([f]) => f !== 'Other').sort((a, b) => b[1] - a[1]).slice(0, 5)
}

export const person = {
  name: 'Kaif Ahmed Sherdi',
  email: 'kaifsherdi19@gmail.com',
  phone: '+91 78297 47061',
  linkedin: 'https://www.linkedin.com/in/kaif-sherdi-3b6961392',
  resume: 'kaif-sherdi-resume.pdf', // put this file in public/ and the download links appear
  site: '', // the final address, e.g. 'https://kaifsherdi.com'; needed for link previews
  title: 'Kaif Ahmed Sherdi, global recruiter and ex-software developer',
  description: `Kaif Ahmed Sherdi is a global recruiter hiring for IT, non-IT, finance, HR, customer service and SAP roles in India, the Philippines and Malaysia. ${n(totals.applications)} applications handled, ${n(totals.progressed)} progressed.`,
}

export type Block =
  | { kind: 'list'; title: string; items: string[] }
  | { kind: 'tally'; title: string; items: [string, number][] }
  | { kind: 'text'; title: string; text: string }
  | { kind: 'chips'; title: string; items: string[] }
  | { kind: 'results'; title: string; items: { name: string; where: string; result: string }[] }

export interface Stop {
  id: string
  shape: string
  rail: [string, string]
  /** the large line; a word between *stars* gets the yellow marker; the 3D word that stands on the stage is set in scene/type.ts */
  big: string
  role?: string
  lead?: string
  text?: string
  note?: string
  /** explains the drawing; hidden when the dots are not shown */
  caption?: string
  roles?: keyof typeof totals.countries
  /** real websites shown in the browser windows on the stage (two); pictures are in public/sites */
  sites?: { name: string; what: string; url: string; image: string }[]
  /** a logo on a card in front of the dots; a picture in public */
  logo?: string
  /** hang tags that circle the stage */
  tags?: string[]
  blocks?: Block[]
}

export const stops: Stop[] = [
  {
    id: 'intro', shape: 'portrait', tags: ['IT', 'Finance', 'SAP', 'Non-IT', 'HR', 'Support'], rail: ['Hi', 'Intro'],
    big: 'Global *recruiter*, ex-software developer.',
    text: 'I hire for IT, non-IT, finance, HR, customer service, SAP and other roles in India, the Philippines and Malaysia.',
  },
  {
    id: 'college', shape: 'bulb', tags: ['Java', 'DSA', 'Full Stack', 'MERN'], rail: ['2021–24', 'College'],
    big: '2021–24', role: 'AGMR College of Engineering, Varur, Hubli',
    lead: 'A degree in electrical and electronics engineering, and my first practice at organising people.',
    blocks: [
      { kind: 'list', title: 'On campus', items: ['Class Representative', 'Cultural Coordinator', 'Led major college events and raised student engagement by 40%'] },
      { kind: 'list', title: 'Certificates', items: ['Java & DSA, Apna College', 'Full Stack Development, Apna College', '30-Day MERN Stack Coding Bootcamp'] },
    ],
  },
  {
    id: 'developer', shape: 'browser', tags: ['React.js', 'Laravel', 'Node.js', 'Razorpay', 'Express.js', 'Postman'], rail: ['2024–25', '7Crore'],
    big: '2024–25', role: 'Associate Software Developer, 7Crore Technologies, Hubli',
    lead: 'I built web apps before I started hiring the people who build them.',
    text: 'More than five full-stack projects, each delivered to a strict deadline. It is why I can read a technical requirement properly and screen developers on what they have really done.',
    sites: [
      { name: 'City Florist', what: 'Florist and decorators, Hubballi', url: 'https://cityfloristhubli.com/', image: 'city-florist.webp' },
      { name: 'LetsShop', what: 'Online store', url: 'https://lets-shop-gold.vercel.app/', image: 'lets-shop.webp' },
    ],
    blocks: [
      { kind: 'list', title: 'What I built', items: ['Responsive web apps in React.js, Node.js and Laravel', 'REST APIs for e-commerce, referral and course platforms', 'Database schemas, controllers and routes in Laravel and Express.js', 'Razorpay payments and SMS notifications', 'API tests in Postman for login, permissions and data integrity'] },
      { kind: 'text', title: 'Technologies I can talk through', text: 'React.js, Node.js, Laravel, Java, Python, Spring Boot, .NET, Flutter' },
    ],
  },
  {
    id: 'recruiter', shape: 'blocks', logo: 'myglit.webp', tags: ['Boolean', 'Naukri', 'LinkedIn', 'Workday', 'X-Ray', 'Indeed'], rail: ['2026–now', 'Gratitude'],
    big: '2026–now', role: 'HR Recruiter & Admin, Gratitude India, Mumbai (remote)',
    lead: `${Math.floor(totals.roles / 10) * 10}+ roles in three countries, for more than ${totals.clients} clients.`,
    text: 'I run the full cycle: sourcing, screening, interviews, offers and onboarding. I plan sourcing with hiring managers and put urgent roles first.',
    note: `${n(totals.applications)} applications to the ${totals.listed} roles counted so far. ${n(totals.progressed)} of them progressed.`,
    caption: 'Each dot is one application.',
    blocks: [
      { kind: 'text', title: 'Sourcing', text: 'Boolean and X-Ray search, LinkedIn Recruiter, Naukri, Indeed' },
      { kind: 'text', title: 'ATS', text: 'MyGlit, Workday' },
      { kind: 'text', title: 'Languages I have hired for', text: 'Portuguese, German, Italian, Spanish, French, Dutch, Arabic, Mandarin, Cantonese, Japanese, Bahasa Indonesia' },
      { kind: 'text', title: 'US visas and tax terms', text: 'H1B, OPT, CPT, STEM OPT, H4 EAD, L1, TN, GC, USC, W2, C2C, 1099' },
    ],
  },
  {
    id: 'india', shape: 'india', tags: ['TCS', 'Accenture', 'Firstsource', 'Digitide'], rail: [`${count('India')} roles`, 'India'], roles: 'India',
    big: `${count('India')} roles`, role: 'Recruiting in India',
    lead: 'Finance, HR services and voice support, mostly for TCS and Accenture.',
    text: `${n(of('India').applications)} applications to the ${of('India').listed} roles counted so far. ${n(of('India').progressed)} of them progressed.`,
    caption: 'Taller column, more of my roles there.',
    blocks: [
      { kind: 'results', title: 'Where most people progressed', items: totals.highlights.map((h) => ({
        name: h.title, where: [h.client, h.city].filter(Boolean).join(', '), result: `${n(h.progressed)} of ${n(h.applications)}` })) },
      { kind: 'tally', title: 'Main functions', items: functions('India') },
    ],
  },
  {
    id: 'philippines', shape: 'philippines', tags: ['Wipro', 'Accenture', 'CGI', 'Concentrix', 'TCS'], rail: [`${count('Philippines')} roles`, 'Philippines'], roles: 'Philippines',
    big: `${count('Philippines')} roles`, role: 'Recruiting in the Philippines',
    lead: 'SAP architects, cloud and security engineers, US-registered nurses and support teams, mostly around Metro Manila and Cebu.',
    text: 'Clients include Teleperformance, Accenture, Wipro, Tech Mahindra, TCS, CGI and Concentrix.',
    caption: 'Taller column, more of my roles there.',
    blocks: [
      { kind: 'list', title: 'Specialist roles', items: ['Business Architect, SAP HANA DB Administration', 'Security Engineer (SIEM & SOAR)', 'Clinical Utilization Management Nurse Specialist', 'Global Trade Compliance Counsel'] },
      { kind: 'tally', title: 'Main functions', items: functions('Philippines') },
    ],
  },
  {
    id: 'malaysia', shape: 'malaysia', tags: ['Legrand', 'Roche', 'Simplify QA', 'Startek'], rail: [`${count('Malaysia')} roles`, 'Malaysia'], roles: 'Malaysia',
    big: `${count('Malaysia')} roles`, role: 'Recruiting in Malaysia',
    lead: 'Developers and testers, electrical sales, and Japanese and Cantonese speakers.',
    text: 'Clients include Simplify QA, Legrand, Roche, Tech Mahindra and Startek.',
    caption: 'The map is stacked in 13 layers, one for each role.',
    blocks: [
      { kind: 'list', title: 'For example', items: ['.NET Developer, Simplify QA', 'Accounts Payable Analyst (Japanese), Roche', 'Enterprise Sales Executive, Data Center Solutions, Legrand', 'Interpretation Support (Cantonese), Tech Mahindra'] },
    ],
  },
  {
    id: 'contact', shape: 'chair', tags: ['English', 'Hindi', 'Kannada'], rail: ['Now', 'Contact'],
    big: 'Is there a *seat* on your hiring team?',
    lead: 'If you need a recruiter who can fill technical and non-technical roles across countries, write to me.',
    blocks: [{ kind: 'chips', title: 'I speak', items: ['English', 'Hindi', 'Kannada'] }],
  },
]
export { roles, totals }
