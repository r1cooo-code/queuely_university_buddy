import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import type {
  AccessibilityPrefs,
  Announcement,
  AuditLogItem,
  CalendarEvent,
  ChatTranscript,
  ComputedOfficeStatus,
  DocumentGuideItem,
  DocumentRequest,
  EmailDispatchRecord,
  EmployeeRecord,
  FaqItem,
  FeedbackItem,
  LanguageCode,
  LoginHistoryItem,
  NotificationItem,
  OfficeStatusConfig,
  PublicUser,
  QuestProgress,
  ScheduleSlot,
  UserRole,
} from '../shared/types.ts';
import { createId } from './security.ts';

export interface StoredUser extends PublicUser {
  passwordHash: string;
  knownDevices: string[];
  resetTokenHash?: string;
  resetTokenExpiresAt?: number;
}

export interface QueuelyDatabase {
  users: StoredUser[];
  employees: EmployeeRecord[];
  schedule: ScheduleSlot[];
  officeConfig: OfficeStatusConfig;
  announcements: Announcement[];
  faqs: FaqItem[];
  documentGuides: DocumentGuideItem[];
  documentRequests: DocumentRequest[];
  calendarEvents: CalendarEvent[];
  notifications: NotificationItem[];
  auditLogs: AuditLogItem[];
  loginHistory: LoginHistoryItem[];
  emailLogs: EmailDispatchRecord[];
  chatTranscripts: ChatTranscript[];
  feedback: FeedbackItem[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'queuely-db.json');
const OFFICE_TIMEZONE = process.env.OFFICE_TIMEZONE?.trim() || 'Asia/Manila';

function getOfficeTimeParts(date: Date = new Date()): {
  dateStr: string;
  dayOfWeek: number;
  hourDecimal: number;
} {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: OFFICE_TIMEZONE,
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    const parts = formatter.formatToParts(date);
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const weekdayMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };
    const dayOfWeek = weekdayMap[map.weekday] ?? date.getDay();
    const hour = Number(map.hour) % 24;
    const minute = Number(map.minute) || 0;
    return {
      dateStr: `${map.year}-${map.month}-${map.day}`,
      dayOfWeek,
      hourDecimal: hour + minute / 60,
    };
  } catch {
    return {
      dateStr: date.toISOString().slice(0, 10),
      dayOfWeek: date.getDay(),
      hourDecimal: date.getHours() + date.getMinutes() / 60,
    };
  }
}

export const DEFAULT_ACCESSIBILITY: AccessibilityPrefs = {
  theme: 'light',
  textScale: 'md',
  readableFont: false,
  highContrast: false,
};

export const DEFAULT_QUESTS: QuestProgress = {
  completedProfile: false,
  readAnnouncements: false,
  usedVoiceAssistant: false,
  checkedOfficeStatus: false,
  exploredDocumentGuide: false,
  submittedFeedback: false,
};

function createSeedDatabase(): QueuelyDatabase {
  const now = new Date().toISOString();
  const today = getOfficeTimeParts(new Date()).dateStr;

  return {
    users: [],
    employees: [
      {
        id: 'emp_1',
        name: 'Maria Santos',
        department: 'Records',
        position: 'Records Officer',
        status: 'Available',
        hours: '8:00 AM - 5:00 PM',
        windowNumber: 'Window 1',
        email: 'm.santos@university.edu',
        publicVisible: true,
      },
      {
        id: 'emp_2',
        name: 'John Reyes',
        department: 'Enrollment',
        position: 'Enrollment Officer',
        status: 'Busy',
        hours: '8:00 AM - 5:00 PM',
        windowNumber: 'Window 2',
        email: 'j.reyes@university.edu',
        publicVisible: true,
      },
      {
        id: 'emp_3',
        name: 'Angela Cruz',
        department: 'Evaluation',
        position: 'Evaluation Staff',
        status: 'Available',
        hours: '8:00 AM - 5:00 PM',
        windowNumber: 'Window 3',
        email: 'a.cruz@university.edu',
        publicVisible: true,
      },
      {
        id: 'emp_4',
        name: 'Robert Dela Cruz',
        department: 'Administration',
        position: 'Administrative Officer',
        status: 'On Break',
        hours: '8:00 AM - 5:00 PM',
        windowNumber: 'Admin Desk',
        email: 'r.delacruz@university.edu',
        publicVisible: true,
      },
      {
        id: 'emp_5',
        name: 'Sofia Garcia',
        department: 'Records',
        position: 'Records Assistant',
        status: 'Available',
        hours: '8:00 AM - 5:00 PM',
        windowNumber: 'Window 4',
        email: 's.garcia@university.edu',
        publicVisible: true,
      },
      {
        id: 'emp_6',
        name: 'Daniel Mendoza',
        department: 'Enrollment',
        position: 'Enrollment Assistant',
        status: 'Available',
        hours: '8:00 AM - 5:00 PM',
        windowNumber: 'Window 5',
        email: 'd.mendoza@university.edu',
        publicVisible: true,
      },
    ],
    schedule: [
      {
        id: 'sch_1',
        title: 'Morning Office Operations',
        titleFil: 'Pang-umagang Operasyon ng Opisina',
        days: 'Monday - Friday',
        timeRange: '8:00 AM - 12:00 PM',
        startHour: 8,
        endHour: 12,
        status: 'OPEN',
        notes: 'Full registrar services: transcript filings, enrollment verification, and document release.',
      },
      {
        id: 'sch_2',
        title: 'Midday Lunch Break',
        titleFil: 'Tanghalian at Pahinga',
        days: 'Monday - Friday',
        timeRange: '12:00 PM - 1:00 PM',
        startHour: 12,
        endHour: 13,
        status: 'ON BREAK',
        notes: 'Windows pause for staff lunch break. AI Voice Buddy remains online 24/7.',
      },
      {
        id: 'sch_3',
        title: 'Afternoon Office Operations',
        titleFil: 'Panghapong Operasyon ng Opisina',
        days: 'Monday - Friday',
        timeRange: '1:00 PM - 5:00 PM',
        startHour: 13,
        endHour: 17,
        status: 'OPEN',
        notes: 'Document releasing, student evaluations, and clearance processing.',
      },
      {
        id: 'sch_4',
        title: 'Weekend & Holiday Schedule',
        titleFil: 'Sabado, Linggo, at Pista Opisyal',
        days: 'Saturday - Sunday',
        timeRange: 'Closed',
        startHour: 0,
        endHour: 0,
        status: 'CLOSED',
        notes: 'No on-site counter service. Online requests and AI guidance remain accessible.',
      },
    ],
    officeConfig: {
      mode: 'auto',
      manualStatus: 'OPEN',
      manualReason: 'Following regular weekday schedule',
      updatedAt: now,
      updatedBy: 'System',
    },
    announcements: [
      {
        id: 'ann_1',
        tag: 'Important',
        title: 'Mid-Term Enrollment Verification & Adding/Dropping',
        titleFil: 'Beripikasyon ng Enrollment at Adding/Dropping',
        content: 'Students with subject load adjustments may visit Window 2 or Window 5 with a signed adviser endorsement slip.',
        contentFil: 'Ang mga estudyanteng may pagbabago sa subject load ay maaaring pumunta sa Window 2 o Window 5 dala ang pirmadong endorsement slip.',
        author: 'Registrar Office',
        createdAt: now,
      },
      {
        id: 'ann_2',
        tag: 'Reminder',
        title: 'Document Request Claiming Guidelines',
        titleFil: 'Gabay sa Pagkuha ng mga Dokumento',
        content: 'Please bring your physical University Student ID and official claim stub when picking up Transcripts or Certificates.',
        contentFil: 'Magdala ng valid Student ID at opisyal na claim stub kapag kukunin ang Transcript of Records o Certificates.',
        author: 'Records Division',
        createdAt: now,
      },
      {
        id: 'ann_3',
        tag: 'Information',
        title: 'Queuely AI Voice Buddy Now Live',
        titleFil: 'Bukas na ang Queuely AI Voice Buddy',
        content: 'Ask spoken or typed questions in English or Filipino anytime about requirements, office hours, and staff availability.',
        contentFil: 'Magtanong gamit ang boses o text sa English o Filipino anumang oras tungkol sa requirements, oras ng opisina, at availability ng staff.',
        author: 'Campus Administration',
        createdAt: now,
      },
    ],
    faqs: [
      {
        id: 'faq_1',
        category: 'Office Hours',
        question: 'What are the Registrar Office operating hours?',
        questionFil: 'Ano ang oras ng bukas ng Registrar Office?',
        answer: 'The Registrar Office is open Monday to Friday from 8:00 AM to 12:00 PM and 1:00 PM to 5:00 PM, with a lunch break from 12:00 PM to 1:00 PM.',
        answerFil: 'Bukas ang Registrar Office mula Lunes hanggang Biyernes, 8:00 AM hanggang 12:00 PM at 1:00 PM hanggang 5:00 PM, at may lunch break mula 12:00 PM hanggang 1:00 PM.',
      },
      {
        id: 'faq_2',
        category: 'Documents',
        question: 'How can I request my Transcript of Records (TOR)?',
        questionFil: 'Paano ako makakapag-request ng Transcript of Records (TOR)?',
        answer: 'Submit a Document Request through the Queuely Document Guide or visit Window 1 (Records) with your Student ID, clearance form, and 2x2 ID photo.',
        answerFil: 'Mag-submit ng Document Request sa Queuely Document Guide o pumunta sa Window 1 (Records) dala ang Student ID, clearance form, at 2x2 ID photo.',
      },
      {
        id: 'faq_3',
        category: 'Enrollment',
        question: 'What documents are required for enrollment?',
        questionFil: 'Anong mga dokumento ang kailangan para sa enrollment?',
        answer: 'Bring your Student ID or Admission Notice, accomplished Registration Form, previous semester grade slip, and any department advising endorsement.',
        answerFil: 'Magdala ng Student ID o Admission Notice, Registration Form, nakaraang grade slip, at advising endorsement kung kinakailangan.',
      },
      {
        id: 'faq_4',
        category: 'General',
        question: 'Where do I submit physical registrar forms?',
        questionFil: 'Saan ko ipapasa ang aking mga dokumento?',
        answer: 'Submit records requests at Window 1 & Window 4, enrollment forms at Window 2 & Window 5, and academic evaluations at Window 3 on the Ground Floor, Administration Building.',
        answerFil: 'Ipasa ang records requests sa Window 1 at 4, enrollment forms sa Window 2 at 5, at academic evaluation sa Window 3 sa Ground Floor ng Administration Building.',
      },
    ],
    documentGuides: [
      {
        id: 'doc_1',
        name: 'Transcript of Records (TOR)',
        nameFil: 'Transcript of Records (TOR)',
        processingTime: '5 - 7 Working Days',
        fee: 'PHP 150 / page',
        department: 'Records (Window 1 & 4)',
        requirements: [
          'Valid University Student ID or Government ID',
          'Accomplished University Clearance Form',
          'Two (2) recent 2x2 studio ID photos (white background)',
          'Official Receipt from Accounting Office',
        ],
        steps: [
          'Submit an online request in Queuely or fill out Form REG-01 at Window 1.',
          'Wait for clearance verification from the Records Officer.',
          'Settle processing fee at the Cashier and present the Official Receipt.',
          'Return on the scheduled release date with your claim stub.',
        ],
      },
      {
        id: 'doc_2',
        name: 'Certificate of Enrollment (COE)',
        nameFil: 'Katibayan ng Pagkakatala (COE)',
        processingTime: '1 - 2 Working Days',
        fee: 'PHP 75',
        department: 'Enrollment (Window 2 & 5)',
        requirements: [
          'Validated Student ID for the current term',
          'Stamped Registration / Assessment Form',
        ],
        steps: [
          'Verify your current term enrollment status in the Registrar Portal.',
          'Request COE online or at Window 2.',
          'Claim signed and dry-sealed certificate after payment confirmation.',
        ],
      },
      {
        id: 'doc_3',
        name: 'Certificate of Grades (COG)',
        nameFil: 'Sertipiko ng mga Marka (COG)',
        processingTime: '1 - 2 Working Days',
        fee: 'PHP 75',
        department: 'Evaluation (Window 3)',
        requirements: [
          'Valid Student ID',
          'Completed semester grade posting confirmation',
        ],
        steps: [
          'Confirm all subject grades are posted by your professors.',
          'Submit request for COG specifying the semester and academic year.',
          'Claim official stamped copy at Window 3.',
        ],
      },
      {
        id: 'doc_4',
        name: 'Good Moral Character Certificate',
        nameFil: 'Sertipiko ng Mabuting Asal',
        processingTime: '2 - 3 Working Days',
        fee: 'PHP 80',
        department: 'Administration & Student Affairs',
        requirements: [
          'Valid Student ID',
          'No pending disciplinary hold',
          'Purpose letter (Scholarship / Transfer / Employment)',
        ],
        steps: [
          'File request via Queuely specifying the recipient institution or purpose.',
          'Registrar coordinates clearance check with Student Affairs.',
          'Pick up sealed certificate at Window 1.',
        ],
      },
      {
        id: 'doc_5',
        name: 'Honorable Dismissal / Transfer Credentials',
        nameFil: 'Honorable Dismissal / Transfer Credentials',
        processingTime: '5 - 7 Working Days',
        fee: 'PHP 250',
        department: 'Records (Window 1)',
        requirements: [
          'Signed Exit Clearance from all departments & Library',
          'Parent/Guardian consent (if minor)',
          'Surrendered Student ID',
        ],
        steps: [
          'Complete the Exit Clearance routing form.',
          'Submit clearance and Student ID to Records Officer Maria Santos.',
          'Claim sealed transfer packet on release date.',
        ],
      },
    ],
    documentRequests: [
      {
        id: 'req_101',
        studentId: '2024-00182',
        studentName: 'Sample Student Record',
        studentEmail: 'student.demo@university.edu',
        documentType: 'Certificate of Enrollment (COE)',
        purpose: 'Scholarship Renewal',
        copies: 1,
        status: 'Ready for Pickup',
        remarks: 'Signed and dry-sealed. Ready at Window 2.',
        createdAt: now,
        updatedAt: now,
      },
    ],
    calendarEvents: [
      {
        id: 'cal_1',
        date: today,
        title: 'Regular Registrar Operations',
        titleFil: 'Regular na Operasyon ng Registrar',
        type: 'office',
        description: 'All windows open 8:00 AM – 5:00 PM (12:00 PM – 1:00 PM lunch break).',
      },
      {
        id: 'cal_2',
        date: addDays(today, 3),
        title: 'Deadline for Adding / Dropping Subjects',
        titleFil: 'Huling Araw ng Adding / Dropping ng Subjects',
        type: 'deadline',
        description: 'Submit signed adviser endorsement forms to Window 2 before 4:30 PM.',
      },
      {
        id: 'cal_3',
        date: addDays(today, 7),
        title: 'Batch Releasing: Transcript of Records',
        titleFil: 'Paglabas ng mga Transcript of Records',
        type: 'enrollment',
        description: 'Claim stubs filed earlier this month are scheduled for release at Window 1.',
      },
      {
        id: 'cal_4',
        date: addDays(today, 12),
        title: 'University Foundation Day (Office Closed)',
        titleFil: 'Araw ng Pamantasan (Sarado ang Opisina)',
        type: 'holiday',
        description: 'On-site registrar counters closed. Online Queuely AI remains available.',
      },
    ],
    notifications: [
      {
        id: 'notif_1',
        targetRole: 'all',
        category: 'announcement',
        title: 'Welcome to Queuely Registrar Buddy',
        message: 'Check live office availability, browse document guides, or talk to Queuely AI using your voice.',
        createdAt: now,
        readBy: [],
      },
      {
        id: 'notif_2',
        targetRole: 'all',
        category: 'reminder',
        title: 'Lunch Break Reminder (12:00 PM - 1:00 PM)',
        message: 'Registrar counters pause daily for lunch break from 12:00 PM to 1:00 PM on weekdays.',
        createdAt: now,
        readBy: [],
      },
    ],
    auditLogs: [],
    loginHistory: [],
    emailLogs: [],
    chatTranscripts: [],
    feedback: [],
  };
}

function addDays(isoDate: string, days: number): string {
  const d = new Date(isoDate);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function ensureLoaded(): QueuelyDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const seed = createSeedDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as QueuelyDatabase;
    return parsed;
  } catch {
    const seed = createSeedDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
}

let dbCache: QueuelyDatabase = ensureLoaded();
let pgPool: Pool | null = null;
let pgWriteChain: Promise<void> = Promise.resolve();

function writeLocalJson(data: QueuelyDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

async function createConnectedPool(databaseUrl: string): Promise<Pool> {
  const isLocal =
    databaseUrl.includes('localhost') ||
    databaseUrl.includes('127.0.0.1') ||
    databaseUrl.includes('sslmode=disable');
  const preferSsl =
    !isLocal && (databaseUrl.includes('.render.com') || databaseUrl.includes('sslmode=require'));

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: preferSsl ? { rejectUnauthorized: false } : false,
    max: 5,
    connectionTimeoutMillis: 8000,
  });

  try {
    await pool.query('SELECT 1');
    return pool;
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (!isLocal && !preferSsl && /ssl|pg_hba\.conf/i.test(msg)) {
      await pool.end().catch(() => undefined);
      const sslPool = new Pool({
        connectionString: databaseUrl,
        ssl: { rejectUnauthorized: false },
        max: 5,
        connectionTimeoutMillis: 8000,
      });
      await sslPool.query('SELECT 1');
      return sslPool;
    }
    await pool.end().catch(() => undefined);
    throw err;
  }
}

export async function initStore(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    return;
  }

  try {
    pgPool = await createConnectedPool(databaseUrl);
    await pgPool.query(`
      CREATE TABLE IF NOT EXISTS queuely_store (
        id TEXT PRIMARY KEY,
        data JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const res = await pgPool.query<{ data: QueuelyDatabase }>(
      'SELECT data FROM queuely_store WHERE id = $1',
      ['main']
    );

    if (res.rows.length > 0 && res.rows[0]?.data) {
      dbCache = res.rows[0].data;
      writeLocalJson(dbCache);
      console.log('Queuely store loaded from PostgreSQL.');
    } else {
      await pgPool.query(
        `INSERT INTO queuely_store (id, data, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
        ['main', JSON.stringify(dbCache)]
      );
      console.log('Queuely store seeded in PostgreSQL.');
    }
  } catch (err) {
    console.error('PostgreSQL connection failed, continuing with local JSON store:', err);
    pgPool = null;
  }
}

export function isPostgresEnabled(): boolean {
  return Boolean(pgPool);
}

export function getDb(): QueuelyDatabase {
  return dbCache;
}

export function saveDb(): void {
  writeLocalJson(dbCache);
  if (pgPool) {
    const activePool = pgPool;
    const payload = JSON.stringify(dbCache);
    pgWriteChain = pgWriteChain
      .then(async () => {
        await activePool.query(
          `INSERT INTO queuely_store (id, data, updated_at)
           VALUES ($1, $2::jsonb, NOW())
           ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
          ['main', payload]
        );
      })
      .catch((err) => {
        console.error('Failed to persist Queuely state to PostgreSQL:', err);
      });
  }
}

export function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    identifier: user.identifier,
    email: user.email,
    name: user.name,
    role: user.role,
    department: user.department,
    program: user.program,
    yearLevel: user.yearLevel,
    language: user.language,
    accessibility: user.accessibility,
    quests: user.quests,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

export function computeOfficeStatus(db: QueuelyDatabase = dbCache): ComputedOfficeStatus {
  const cfg = db.officeConfig;
  if (cfg.mode === 'manual') {
    return {
      status: cfg.manualStatus,
      mode: 'manual',
      reason: cfg.manualReason || `Manually set to ${cfg.manualStatus} by ${cfg.updatedBy}`,
      nextTransition: 'Manual override active until switched to Auto Schedule',
      updatedAt: cfg.updatedAt,
    };
  }

  const now = new Date();
  const { dateStr: todayStr, dayOfWeek: day, hourDecimal } = getOfficeTimeParts(now);

  if (day === 0 || day === 6) {
    return {
      status: 'CLOSED',
      mode: 'auto',
      reason: 'Weekend schedule — Regular office operations resume Monday at 8:00 AM.',
      nextTransition: 'Opens Monday 8:00 AM',
      updatedAt: now.toISOString(),
    };
  }

  // Check if today matches a holiday calendar event
  const holidayToday = db.calendarEvents.find((ev) => ev.date === todayStr && ev.type === 'holiday');
  if (holidayToday) {
    return {
      status: 'CLOSED',
      mode: 'auto',
      reason: `Holiday Closure: ${holidayToday.title}`,
      nextTransition: 'Next regular business day 8:00 AM',
      updatedAt: now.toISOString(),
    };
  }

  const activeSlot = db.schedule.find(
    (slot) => slot.startHour < slot.endHour && hourDecimal >= slot.startHour && hourDecimal < slot.endHour
  );

  if (activeSlot) {
    if (activeSlot.status === 'ON BREAK') {
      return {
        status: 'ON BREAK',
        mode: 'auto',
        reason: `${activeSlot.title} (${activeSlot.timeRange})`,
        nextTransition: 'Resumes at 1:00 PM',
        updatedAt: now.toISOString(),
      };
    }

    // Check if majority of public employees are busy
    const visibleStaff = db.employees.filter((e) => e.publicVisible);
    const busyCount = visibleStaff.filter((e) => e.status === 'Busy').length;
    if (visibleStaff.length > 0 && busyCount / visibleStaff.length >= 0.75) {
      return {
        status: 'BUSY',
        mode: 'auto',
        reason: `${activeSlot.title} — High counter volume (${busyCount}/${visibleStaff.length} staff busy)`,
        nextTransition: activeSlot.endHour === 12 ? 'Lunch break at 12:00 PM' : 'Closes at 5:00 PM',
        updatedAt: now.toISOString(),
      };
    }

    return {
      status: activeSlot.status,
      mode: 'auto',
      reason: `${activeSlot.title} (${activeSlot.timeRange})`,
      nextTransition: activeSlot.endHour === 12 ? 'Lunch break at 12:00 PM' : 'Closes at 5:00 PM',
      updatedAt: now.toISOString(),
    };
  }

  return {
    status: 'CLOSED',
    mode: 'auto',
    reason: 'Outside regular weekday hours (8:00 AM – 5:00 PM).',
    nextTransition: hourDecimal < 8 ? 'Opens today at 8:00 AM' : 'Opens next weekday at 8:00 AM',
    updatedAt: now.toISOString(),
  };
}

export function addNotification(params: {
  targetRole: 'all' | 'student' | 'personnel';
  targetUserId?: string;
  category: NotificationItem['category'];
  title: string;
  message: string;
}): NotificationItem {
  const item: NotificationItem = {
    id: createId('notif'),
    targetRole: params.targetRole,
    targetUserId: params.targetUserId,
    category: params.category,
    title: params.title,
    message: params.message,
    createdAt: new Date().toISOString(),
    readBy: [],
  };
  dbCache.notifications.unshift(item);
  if (dbCache.notifications.length > 100) {
    dbCache.notifications = dbCache.notifications.slice(0, 100);
  }
  saveDb();
  return item;
}

export function addAuditLog(params: {
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  details: string;
}): void {
  dbCache.auditLogs.unshift({
    id: createId('audit'),
    actorId: params.actorId,
    actorName: params.actorName,
    actorRole: params.actorRole,
    action: params.action,
    details: params.details,
    timestamp: new Date().toISOString(),
  });
  if (dbCache.auditLogs.length > 200) {
    dbCache.auditLogs = dbCache.auditLogs.slice(0, 200);
  }
  saveDb();
}

export function sanitizeLanguage(val: unknown): LanguageCode {
  return val === 'fil' ? 'fil' : 'en';
}
