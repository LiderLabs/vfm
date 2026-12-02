// Starting content. Used in two places:
//  1. The homepage endpoints return DEFAULT_HOMEPAGE until an editor saves for the first time,
//     so the public site is never blank on a fresh database.
//  2. scripts/seed-content.ts inserts DEFAULT_PAGES.
// These match the frontend's mock (src/cms/services/mockData.js, initialHomepageData).

export interface HomepageContent {
  heroSlides: {
    headline1: string;
    headline2: string;
    subheadline: string;
    btnText: string;
    btnLink: string;
    bgImage: string;
  }[];
  stats: { label: string; value: string }[];
  publicActions: { title: string; description: string; link: string }[];
}

export const DEFAULT_HOMEPAGE: HomepageContent = {
  heroSlides: [
    {
      headline1: 'Every Cedi Counts.',
      headline2: 'Every Outcome Matters.',
      subheadline:
        "The Value for Money Office is an independent statutory authority established under Act 1172 to regulate, monitor, and conduct value for money assessments across Ghana's public sector.",
      btnText: 'Learn About Our Mandate',
      btnLink: '/about',
      bgImage: '/hero-bg.jpg',
    },
    {
      headline1: 'Statutory Independence.',
      headline2: 'Unwavering Fiscal Integrity.',
      subheadline:
        'Except as otherwise provided by law, the Office is not subject to the direction or control of any person or authority in the performance of its statutory functions. (Section 12)',
      btnText: 'Read Our Institutional Values',
      btnLink: '/about#values',
      bgImage: '/hero-slide-2.jpg',
    },
    {
      headline1: 'Protecting the Public Purse.',
      headline2: 'Guaranteeing Citizen Value.',
      subheadline:
        'We provide a confidential, legally protected mechanism for citizens and entities to report contract inflation, cost irregularities, and the abuse of public resources.',
      btnText: 'Report a Concern',
      btnLink: '/submit',
      bgImage: '/hero-slide-3.jpg',
    },
  ],
  stats: [
    { label: 'Assessments Conducted', value: '1,245' },
    { label: 'Contracts Flagged', value: '86' },
    { label: 'Active Investigations', value: '14' },
    { label: 'Total Savings Identified', value: 'GH₵ 250M+' },
  ],
  publicActions: [
    {
      title: 'Report a Concern',
      link: '/submit',
      description:
        'Submit a confidential, legally protected report regarding contract inflation or misuse of public funds under Act 720 and Act 1172.',
    },
    {
      title: 'Verify a Clearance',
      link: '/clearance',
      description:
        'Search the public statutory register to confirm if a major government contract has received an authentic Certificate of Clearance.',
    },
    {
      title: 'Check Debarments',
      link: '/sanctions',
      description:
        'View the official gazetted register of contractors and suppliers currently banned from public procurement for cost inflation.',
    },
  ],
};

// One editable entry for every page of the public website that has its own screen (the homepage is
// edited separately, under /homepage). slug = the page's route on the public site without the leading
// slash, so /open-data is 'open-data'. Run `npm run seed:content` after changing this list: it adds
// missing slugs and refreshes their order, and never overwrites a title or content an editor saved.
// Pages are seeded as drafts with an empty body: nothing is public until an editor publishes it.
export const DEFAULT_PAGES: { slug: string; title: string; summary: string }[] = [
  { slug: 'about', title: 'About Us', summary: 'Who the Value for Money Office is and why it exists.' },
  { slug: 'what-we-do', title: 'What We Do', summary: 'The Office’s statutory functions and pillars.' },
  { slug: 'publications', title: 'News & Publications', summary: 'Press releases, reports and official frameworks.' },
  { slug: 'contact', title: 'Contact', summary: 'How to reach the Office.' },
  { slug: 'faq', title: 'Frequently Asked Questions', summary: 'Answers to common questions.' },
  { slug: 'forms', title: 'Forms', summary: 'Downloadable and online forms.' },
  { slug: 'submit', title: 'Report a Concern', summary: 'Confidential reporting of contract inflation or misuse of funds.' },
  { slug: 'track', title: 'Track a Complaint', summary: 'Check the status of a submitted report.' },
  { slug: 'clearance', title: 'Certificate of Clearance', summary: 'Verify a contract’s clearance.' },
  { slug: 'sanctions', title: 'Sanctions & Debarment', summary: 'The public register of debarred contractors.' },
  { slug: 'open-data', title: 'Open Data Portal', summary: 'National savings and project data.' },
  { slug: 'engagement', title: 'Public Engagement', summary: 'Public hearings and citizen feedback.' },
  { slug: 'review-panel', title: 'Review Panel', summary: 'How decisions can be reviewed.' },
  { slug: 'whistleblower', title: 'Whistleblower Policy', summary: 'Protection for people who report.' },
];
