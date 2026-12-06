export const site = {
  name: 'Qarehub',
  legalName: 'Qarehub Technologies Private Limited',
  origin: 'https://qarehub.in',
  email: 'support@qarehub.in',
};

export const products = [
  {
    slug: 'quickqare', name: 'QuickQare', category: 'Home services', theme: 'green', featured: true,
    tagline: 'Home services, at your doorstep.',
    description: 'Book AC services, at-home beauty and salon appointments, and mehendi in supported areas of Kolkata.',
    features: [
      ['AC care', 'Find AC servicing, repairs and installation.'],
      ['Beauty at home', 'Explore salon, skincare and hair services.'],
      ['Mehendi', 'Find mehendi services for everyday occasions and weddings.'],
    ],
    url: 'https://quickqare.in',
    support: 'Visit QuickQare for booking enquiries, service coverage, and help with an existing appointment.',
  },
  {
    slug: 'indopdf', name: 'IndoPDF', category: 'Document tools', theme: 'purple', featured: true,
    tagline: 'Your documents, sorted.',
    description: 'Scan paper documents with your phone, crop your pages and turn them into portable PDFs.',
    features: [
      ['Scan documents', 'Capture receipts, forms, notes and other paper documents.'],
      ['Review pages', 'Check your scan and adjust the page crop before saving.'],
      ['Create PDFs', 'Save your scans as PDF documents for filing and sharing.'],
    ],
    support: 'For a clearer scan, lay the document flat, use even lighting and review the crop before saving your PDF.',
  },
  {
    slug: 'indocut', name: 'IndoCut', category: 'Video editing', theme: 'coral', featured: true,
    tagline: 'Make the cut.',
    description: 'A mobile video editor for turning everyday footage into videos you can share.',
    features: [
      ['Mobile editing', 'Work on videos directly from your phone.'],
      ['Everyday projects', 'Create videos from the clips you already capture.'],
    ],
    support: 'If an export fails, check your available device storage and confirm the source clips are still accessible.',
  },
  {
    slug: 'quickqare-partner', name: 'QuickQare Partner', category: 'Service professionals', theme: 'green', partnerApp: true,
    tagline: 'Manage your QuickQare jobs.',
    description: 'The companion app for QuickQare service professionals to receive jobs, manage appointments and track earnings.',
    features: [
      ['Job requests', 'Review new jobs and see your upcoming appointments.'],
      ['Service updates', 'Keep customers informed as you travel to and complete a job.'],
      ['Earnings', 'Review your wallet and payout information.'],
    ],
    support: 'For onboarding and service partner enquiries, use the QuickQare website.',
  },
  {
    slug: 'indosheet', name: 'IndoSheet', category: 'Spreadsheets', theme: 'green',
    tagline: 'Mobile spreadsheet tools.',
    description: 'A spreadsheet app in development for working with tables and everyday data.',
    features: [],
    support: 'Support information will be added when the app is ready for release.',
  },
  {
    slug: 'carrom-royale', name: 'Carrom Royale', category: 'Games', theme: 'gold',
    tagline: 'Carrom on your phone.',
    description: 'A mobile carrom game in development, built around the familiar striker and board.',
    features: [],
    support: 'Support information will be added when the game is ready for release.',
  },
];
