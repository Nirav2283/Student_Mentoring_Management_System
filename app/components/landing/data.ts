export type LangKey = "en" | "hi" | "gu";

export type ShowcaseRole = "admin" | "mentor" | "student";

export interface ShowcaseView {
  id: string;
  label: string;
  src: string;
  alt: string;
  caption: string;
  note?: string;
}

export interface ShowcaseTab {
  id: ShowcaseRole;
  label: string;
  headline: string;
  description: string;
  views: ShowcaseView[];
}

export const NAV_LINKS = [
  { label: "Features", href: "#features" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Product Preview", href: "#product-preview" },
  { label: "Pricing", href: "#pricing" },
  { label: "FAQ", href: "#faq" },
] as const;

export const PROBLEM_ITEMS = [
  {
    index: "01",
    title: "Manual Excel records",
    body: "Attendance, assignments, and mentoring notes live in disconnected spreadsheets that break whenever batches promote or faculty rotate.",
  },
  {
    index: "02",
    title: "Scattered mentoring information",
    body: "Previous session summaries, student stress observations, and parent contact history sit across notebooks, emails, and chat threads.",
  },
  {
    index: "03",
    title: "Difficult student tracking",
    body: "Coordinators struggle to spot unassigned students, overdue sessions, or recurring attendance gaps before a semester ends.",
  },
  {
    index: "04",
    title: "Administrative workload",
    body: "Preparing signature-ready records for department reviews or accreditation visits takes hours of manual copying and formatting.",
  },
] as const;

export const SHOWCASE_TABS: ShowcaseTab[] = [
  {
    id: "admin",
    label: "Admin dashboard",
    headline: "Oversee every institute, department, and mentor pairing",
    description:
      "Configure multiple programs such as B.Tech and Diploma separately, monitor weekly mentoring activity, and ask the built-in AI assistant for instant overview counts.",
    views: [
      {
        id: "overview",
        label: "Console overview",
        src: "/landing/AdminDashboard.webp",
        alt: "Mentora Admin Console dashboard with student totals, upcoming mentoring reminders, weekly activity chart, and AI assistant",
        caption: "Admin Console overview with reminders, weekly mentoring activity, and AI stats assistant.",
      },
      {
        id: "institutes",
        label: "Institutes & Programs",
        src: "/landing/Institutes.webp",
        alt: "Mentora Institutes and Programs management table showing codes, degrees, department counts, and status",
        caption: "Manage separate institutes and degree programmes under one campus account.",
      },
      {
        id: "departments",
        label: "Departments",
        src: "/landing/Departments.webp",
        alt: "Mentora Departments list showing student counts, mentor counts, and active status per department",
        caption: "Track student and mentor distribution across every academic department.",
      },
      {
        id: "reports",
        label: "Reports & Stats",
        src: "/landing/Reports.webp",
        alt: "Reports and stats",
        caption: "Yearly trend comparison attendance distribution and generation of reports in tabular format as well as pdf format"
      },
      {
        id: "assignmentors",
        label: "Assign Mentors",
        src: "/landing/Assignmentor.webp",
        alt: "Assign mentors",
        caption: "Assign mentors to students Easy and efficient mentor assignment process."
      }
    ],
  },
  {
    id: "mentor",
    label: "Mentor dashboard",
    headline: "Take mentoring Sessions and print official mentoring dossiers",
    description:
      "Take mentoring Sessions, Track monthly and yearly mentoring sessions, review participation rates, and export clean signature-ready student records for HOD or dean sign-off.",
    views: [
      {
        id: "overview",
        label: "Console overview",
        src: "/landing/MentorDashboard.webp",
        alt: "Mentora Mentor Console dashboard with Active mentees, upcoming pairings, upcoming meetings, and pending mentoring.",
        caption: "Mentor console with upcoming mentoring , pending students and upcoming pairing lists and counts.",
      },
      {
        id: "recordsession",
        label: "Record Mentoring Session",
        src: "/landing/RecordSession.webp",
        alt: "Record Mentoring session",
        caption: "Record Session of students select students and fill the form of according to student progress.",
      },
      {
        id: "print",
        label: "Printable record",
        src: "/landing/Print.webp",
        alt: "Mentora official printable student mentoring record sheet with session log table and signature lines for Student, Mentor, and HOD or Dean",
        caption: "Signature-ready mentoring dossier with session logs and approval lines.",
      },
    ],
  },
  {
    id: "student",
    label: "Student dashboard",
    headline: "Prepare for meetings with AI voice pre-mentoring check-ins",
    description:
      "Before meeting their faculty mentor, students speak with Mentora AI to surface coursework challenges, goals, and discussion topics with live subtitles.",
    views: [
      {
        id: "overview",
        label: "Console overview",
        src: "/landing/StudentDashboard.webp",
        alt: "Mentora Student dashboard displaying mentoring overview, assigned mentor, upcoming meetings, and progress summary",
        caption: "Student dashboard with assigned mentor details, session overview, and upcoming meetings.",
      },
      {
        id: "ai-voice",
        label: "AI voice check-in",
        src: "/landing/MentoraAI.webp",
        alt: "Mentora AI live voice pre-mentoring call screen showing student microphone controls and live transcript subtitles",
        caption: "Live voice pre-mentoring call with subtitles and session history.",
      },
      {
        id: "mentor-feedback",
        label: "Mentor feedback",
        src: "/landing/Mentorfeedback.webp",
        alt: "Mentora student view displaying mentor feedback and session notes",
        caption: "Student-visible constructive feedback and notes shared by the mentor after each session.",
      },
    ],
  },
];

export const WORKFLOW_STEPS = [
  {
    step: "1",
    title: "Add students and mentors",
    body: "Use Mentora's CSV template to upload students and faculty mentors from Excel in batches, organized under each institute and department.",
  },
  {
    step: "2",
    title: "Assign mentors",
    body: "Bulk-pair students with faculty mentors using clear start and end dates, avoiding unassigned learners and unbalanced caseloads.",
  },
  {
    step: "3",
    title: "Conduct mentoring meetings",
    body: "Capture attendance, discussion notes, constructive student-visible feedback, and optional AI voice check-in summaries during each session.",
  },
  {
    step: "4",
    title: "Track student progress",
    body: "Monitor monthly trends, share multilingual WhatsApp updates with parents, and print official signed mentoring records on demand.",
  },
] as const;

export const ROLE_BENEFITS = [
  {
    role: "Administrator",
    summary: "Complete campus visibility without spreadsheet chasing.",
    points: [
      "Separate institutes, degree programmes, and departments",
      "Bulk CSV onboarding for students and mentors",
      "Unassigned student and overdue reminder visibility",
      "Yearly mentoring comparisons and printable records",
    ],
  },
  {
    role: "Mentor",
    summary: "Walk into every session prepared and save follow-up time.",
    points: [
      "Pre-session agendas generated from AI voice check-ins",
      "Structured session logs with attendance tracking",
      "One-click tone polish for student-facing feedback",
      "Regional-language WhatsApp parent summaries",
    ],
  },
  {
    role: "Student",
    summary: "A calmer way to share challenges and stay on track.",
    points: [
      "Guided voice pre-mentoring check-in with live subtitles",
      "Clear, constructive feedback after each meeting",
      "Consistent record of discussions and next meeting dates",
      "Accessible from any modern campus or personal device",
    ],
  },
] as const;

export const CORE_FEATURES = [
  {
    title: "Mentor mapping",
    description:
      "Bulk-assign students to mentors across departments with effective dates and straightforward reassignment when batches rotate.",
  },
  {
    title: "Meeting management",
    description:
      "Schedule upcoming mentoring dates, send email reminders, record agendas, and keep structured logs for every meeting.",
  },
  {
    title: "Attendance tracking",
    description:
      "Mark Present, Absent, or Pending per mentoring session and surface participation breakdowns automatically across departments.",
  },
  {
    title: "Student progress",
    description:
      "Pair AI voice check-in signals with session histories and keep private staff notes separate from constructive student-facing feedback.",
  },
  {
    title: "Reports and analytics",
    description:
      "Compare yearly mentoring activity, track sessions per month, and generate official signature-ready mentoring record printouts.",
  },
] as const;

export const WA_PREVIEWS: Record<LangKey, { label: string; text: string }> = {
  en: {
    label: "English",
    text: "Your child completed today's mentoring session. We discussed interview preparation and agreed on a practice plan for the coming week.",
  },
  hi: {
    label: "हिन्दी",
    text: "आपके बच्चे ने आज का मेंटरिंग सत्र पूरा कर लिया है। हमने इंटरव्यू की तैयारी पर चर्चा की और अभ्यास की योजना बनाई है।",
  },
  gu: {
    label: "ગુજરાતી",
    text: "તમારા બાળકે આજનું મેન્ટરિંગ સત્ર પૂર્ણ કર્યું છે. અમે ઇન્ટરવ્યૂની તૈયારી અંગે ચર્ચા કરી અને અભ્યાસની યોજના બનાવી છે.",
  },
};

export const FAQS = [
  {
    q: "What is Mentora?",
    a: "Mentora is a Student Mentoring Management System for colleges and universities to handle institute hierarchies, mentor pairings, AI voice check-ins, session logs, parent WhatsApp updates, and printable mentoring records.",
  },
  {
    q: "Can we import existing students and mentors from Excel?",
    a: "Yes. Export your Excel sheet using Mentora's CSV template to upload students and faculty mentors in bulk, keeping your existing department structure intact.",
  },
  {
    q: "Can separate programs like B.Tech and Diploma exist under one campus?",
    a: "Yes. Create each institute or degree programme under Institutes & Programs, then configure independent departments underneath each one.",
  },
  {
    q: "How does AI pre-mentoring work?",
    a: "Students complete a short voice check-in before meeting their mentor. Mentora summarizes key discussion topics and generates a suggested agenda so faculty arrive prepared.",
  },
  {
    q: "Can mentors send WhatsApp updates in regional languages?",
    a: "Yes. Supportive parent summaries can be prepared in English, हिन्दी, or ગુજરાતી and opened directly in WhatsApp with one click without paid messaging APIs.",
  },
  {
    q: "Can we print official mentoring records for department reviews?",
    a: "Yes. Mentora generates clean, signature-ready student mentoring record sheets with session tables and signature lines for the student, mentor, and HOD or Dean.",
  },
] as const;
