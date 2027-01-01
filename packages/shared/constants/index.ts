export const USER_ROLES = ['SUPER_ADMIN', 'STAFF', 'BUSINESS_OWNER'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const BUSINESS_STATUSES = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'ARCHIVED'] as const;
export type BusinessStatus = (typeof BUSINESS_STATUSES)[number];

export const THEME_PRESETS = ['light', 'dark', 'slate', 'emerald'] as const;
export type ThemePreset = (typeof THEME_PRESETS)[number];

export const CARD_STATUSES = [
  'UNASSIGNED',
  'ASSIGNED',
  'ACTIVE',
  'INACTIVE',
  'LOST',
  'DAMAGED',
  'SUSPENDED',
  'RETIRED',
] as const;
export type CardStatus = (typeof CARD_STATUSES)[number];

export const CARD_TYPES = ['NTAG213', 'NTAG215', 'NTAG216', 'METAL', 'PVC', 'STANDEE'] as const;
export type CardType = (typeof CARD_TYPES)[number];

export const AVAILABILITY_STATUSES = ['IN_STOCK', 'OUT_OF_STOCK', 'ON_ORDER'] as const;
export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];

export const EVENT_SOURCES = ['NFC', 'QR', 'DIRECT'] as const;
export type EventSource = (typeof EVENT_SOURCES)[number];

export const EVENT_TYPES = [
  'VIEW',
  'WHATSAPP',
  'PHONE',
  'EMAIL',
  'WEBSITE',
  'MAP',
  'VCARD',
  'SHARE',
  'CATALOGUE',
  'ENQUIRY',
  'LINK_CLICK',
  'REVIEW_CLICK',
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const NOTIFICATION_TYPES = ['INFO', 'SUCCESS', 'WARNING', 'CARD', 'BUSINESS'] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const BUSINESS_CATEGORIES = [
  'Retail & Store',
  'Cafe & Restaurant',
  'Clinic & Healthcare',
  'Coaching & Education',
  'Salon & Wellness',
  'Florist & Events',
  'Professional Service',
  'Other',
] as const;
export type BusinessCategory = (typeof BUSINESS_CATEGORIES)[number];

export interface BusinessFieldDef {
  key: string;
  label: string;
  placeholder: string;
  type?: 'text' | 'url' | 'textarea';
}

export const BUSINESS_TYPE_FIELDS: Record<string, BusinessFieldDef[]> = {
  'Cafe & Restaurant': [
    { key: 'cuisine', label: 'Cuisine / Specialty', placeholder: 'South Indian, Specialty Coffee, Bakery' },
    { key: 'avgCost', label: 'Avg Cost for Two', placeholder: '₹450 for two' },
    { key: 'diningOptions', label: 'Dining Options', placeholder: 'Dine-in, Takeaway, Home Delivery' },
    { key: 'fssai', label: 'FSSAI License No.', placeholder: 'Optional license number' },
    { key: 'menuUrl', label: 'Digital Menu / Order Link', placeholder: 'https://...', type: 'url' },
    { key: 'reservationUrl', label: 'Table Reservation Link', placeholder: 'https://...', type: 'url' },
  ],
  'Clinic & Healthcare': [
    { key: 'doctorName', label: 'Doctor / Specialist Name', placeholder: 'Dr. A. Sharma' },
    { key: 'qualifications', label: 'Qualifications & Specialty', placeholder: 'MBBS, MD — General Physician' },
    { key: 'consultationFee', label: 'Consultation Fee (optional)', placeholder: '₹500' },
    { key: 'emergencyContact', label: 'Emergency Helpline', placeholder: '+91 9876543210' },
    { key: 'registrationNo', label: 'Medical Reg. No.', placeholder: 'State council registration' },
    { key: 'appointmentUrl', label: 'Online Appointment Link', placeholder: 'https://...', type: 'url' },
  ],
  'Coaching & Education': [
    { key: 'courses', label: 'Courses / Batches Offered', placeholder: 'NEET, JEE, Class 10–12 Science' },
    { key: 'faculty', label: 'Lead Faculty / Director', placeholder: 'Prof. R. Verma' },
    { key: 'mode', label: 'Teaching Mode', placeholder: 'Offline, Online, Hybrid' },
    { key: 'highlights', label: 'Results / Achievements', placeholder: 'Top ranks, batch size, demo classes', type: 'textarea' },
    { key: 'admissionUrl', label: 'Admission / Brochure Link', placeholder: 'https://...', type: 'url' },
  ],
  'Salon & Wellness': [
    { key: 'services', label: 'Key Services', placeholder: 'Haircut, Bridal Makeup, Spa, Skincare' },
    { key: 'stylist', label: 'Lead Stylist / Therapist', placeholder: 'Name or team intro' },
    { key: 'audience', label: 'Audience', placeholder: 'Unisex, Women, Men' },
    { key: 'bookingMode', label: 'Booking Policy', placeholder: 'Walk-in & Prior Appointment' },
    { key: 'bookingUrl', label: 'Appointment Booking Link', placeholder: 'https://...', type: 'url' },
  ],
  'Florist & Events': [
    { key: 'eventTypes', label: 'Events Covered', placeholder: 'Weddings, Birthdays, Corporate Decor' },
    { key: 'deliveryAreas', label: 'Delivery / Service Areas', placeholder: 'City & nearby towns within 50 km' },
    { key: 'noticePeriod', label: 'Advance Notice Required', placeholder: 'Same-day bouquets, 7 days for events' },
    { key: 'customOrders', label: 'Custom Orders Note', placeholder: 'Personalized hampers & floral walls', type: 'textarea' },
    { key: 'portfolioUrl', label: 'Portfolio / Gallery Link', placeholder: 'https://...', type: 'url' },
  ],
  'Retail & Store': [
    { key: 'productLines', label: 'Product Categories', placeholder: 'Electronics, Apparel, Hardware, Gifts' },
    { key: 'paymentMethods', label: 'Accepted Payments', placeholder: 'UPI, Cash, Cards' },
    { key: 'deliveryInfo', label: 'Home Delivery', placeholder: 'Available within city limits' },
    { key: 'returnPolicy', label: 'Exchange / Return Policy', placeholder: '7-day exchange with bill', type: 'textarea' },
  ],
  'Professional Service': [
    { key: 'services', label: 'Core Expertise', placeholder: 'CA, Legal, Architecture, IT Consulting' },
    { key: 'experience', label: 'Years of Experience', placeholder: '10+ years' },
    { key: 'credentials', label: 'License / Certifications', placeholder: 'Optional credentials' },
    { key: 'coverage', label: 'Service Coverage', placeholder: 'Pan-India remote / On-site' },
    { key: 'consultUrl', label: 'Consultation Booking Link', placeholder: 'https://...', type: 'url' },
  ],
  Other: [
    { key: 'focusArea', label: 'What We Do', placeholder: 'Short summary of your specialty' },
    { key: 'offerings', label: 'Key Offerings', placeholder: 'List main services or work', type: 'textarea' },
    { key: 'serviceArea', label: 'Service Area', placeholder: 'Local / Regional / Pan-India' },
  ],
};

export interface FeatureToggles {
  showLinks: boolean;
  showCatalogue: boolean;
  showPrices: boolean;
  showCall: boolean;
  showWhatsapp: boolean;
  showEmail: boolean;
  showWebsite: boolean;
  showMap: boolean;
  showVcard: boolean;
  showShare: boolean;
  showQr: boolean;
  showReviews: boolean;
  showBusinessDetails: boolean;
  showWorkingHours: boolean;
}

export const DEFAULT_FEATURE_TOGGLES: FeatureToggles = {
  showLinks: true,
  showCatalogue: true,
  showPrices: true,
  showCall: true,
  showWhatsapp: true,
  showEmail: true,
  showWebsite: true,
  showMap: true,
  showVcard: true,
  showShare: true,
  showQr: true,
  showReviews: true,
  showBusinessDetails: true,
  showWorkingHours: true,
};

export const FEATURE_TOGGLE_ITEMS: { key: keyof FeatureToggles; label: string; desc: string }[] = [
  { key: 'showReviews', label: 'Google Review Prompt', desc: 'Show the 5-star review booster card on the public profile.' },
  { key: 'showCatalogue', label: 'Work Gallery / Catalogue', desc: 'Display uploaded work photos, products, and enquiry buttons.' },
  { key: 'showPrices', label: 'Show Prices', desc: 'Display pricing globally across catalogue items (also controllable per item).' },
  { key: 'showLinks', label: 'Custom Links', desc: 'Show social links, PDF menus, and external buttons.' },
  { key: 'showBusinessDetails', label: 'Business-Type Details', desc: 'Show category-specific info (cuisine, doctor, courses, services, etc.).' },
  { key: 'showCall', label: 'Call Button', desc: 'Enable one-tap phone calling.' },
  { key: 'showWhatsapp', label: 'WhatsApp Button', desc: 'Enable direct WhatsApp chat & enquiry actions.' },
  { key: 'showEmail', label: 'Email Button', desc: 'Show direct email contact.' },
  { key: 'showWebsite', label: 'Website Button', desc: 'Show link to the official website.' },
  { key: 'showMap', label: 'Directions / Map', desc: 'Show Google Maps directions shortcut.' },
  { key: 'showVcard', label: 'Save Contact (vCard)', desc: 'Allow visitors to download a sanitized .vcf contact card.' },
  { key: 'showShare', label: 'Share Button', desc: 'Show native share / copy link button.' },
  { key: 'showQr', label: 'In-Card QR Modal', desc: 'Allow visitors to open a scannable QR code popup.' },
  { key: 'showWorkingHours', label: 'Working Hours', desc: 'Display operating hours under the business address.' },
];

export const LINK_ICONS = [
  { value: 'link', label: 'Website' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'file-text', label: 'PDF / Menu' },
  { value: 'map-pin', label: 'Location' },
  { value: 'star', label: 'Review' },
  { value: 'phone', label: 'Phone' },
  { value: 'shopping-bag', label: 'Store' },
  { value: 'message-circle', label: 'WhatsApp' },
] as const;

export const DAKSHYAM_LOGO_URL =
  'https://res.cloudinary.com/dkmyl30gz/image/upload/v1794899741/media/branding/dc44d7ad84ed41dd8669cbd37fed7a5e_tlrwct.png';
export const DEFAULT_TAP_BASE_URL = 'https://tap.dakshyaminnovations.in';
export const NTAG213_MAX_SAFE_BYTES = 137;
export const TEST_WINDOW_MINUTES = 10;
