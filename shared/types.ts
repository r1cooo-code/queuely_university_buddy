export type PortalType = 'student' | 'personnel';

export type UserRole = 'student' | 'staff' | 'supervisor' | 'admin';

export type OfficeStatusType = 'OPEN' | 'BUSY' | 'ON BREAK' | 'CLOSED';

export type EmployeeAvailability = 'Available' | 'Busy' | 'On Break' | 'Offline';

export type DocumentRequestStatus =
  | 'Pending'
  | 'Processing'
  | 'Ready for Pickup'
  | 'Completed'
  | 'Action Required';

export type LanguageCode = 'en' | 'fil';

export interface AccessibilityPrefs {
  theme: 'light' | 'dark';
  textScale: 'sm' | 'md' | 'lg';
  readableFont: boolean;
  highContrast: boolean;
}

export interface QuestProgress {
  completedProfile: boolean;
  readAnnouncements: boolean;
  usedVoiceAssistant: boolean;
  checkedOfficeStatus: boolean;
  exploredDocumentGuide: boolean;
  submittedFeedback: boolean;
}

export interface PublicUser {
  id: string;
  identifier: string; // Student ID or Personnel ID
  email: string;
  name: string;
  role: UserRole;
  department?: string;
  program?: string;
  yearLevel?: string;
  language: LanguageCode;
  accessibility: AccessibilityPrefs;
  quests: QuestProgress;
  lastLoginAt?: string;
  createdAt: string;
}

export interface EmployeeRecord {
  id: string;
  name: string;
  department: 'Records' | 'Enrollment' | 'Evaluation' | 'Administration';
  position: string;
  status: EmployeeAvailability;
  hours: string;
  windowNumber: string;
  email: string;
  publicVisible: boolean;
}

export interface ScheduleSlot {
  id: string;
  title: string;
  titleFil: string;
  days: string;
  timeRange: string;
  startHour: number; // 0-23 decimal e.g. 8.0
  endHour: number;   // 0-23 decimal e.g. 12.0
  status: OfficeStatusType;
  notes: string;
}

export interface OfficeStatusConfig {
  mode: 'auto' | 'manual';
  manualStatus: OfficeStatusType;
  manualReason: string;
  updatedAt: string;
  updatedBy: string;
}

export interface ComputedOfficeStatus {
  status: OfficeStatusType;
  mode: 'auto' | 'manual';
  reason: string;
  nextTransition: string;
  updatedAt: string;
}

export interface Announcement {
  id: string;
  tag: 'Important' | 'Reminder' | 'Information' | 'Schedule Alert';
  title: string;
  titleFil: string;
  content: string;
  contentFil: string;
  author: string;
  createdAt: string;
}

export interface FaqItem {
  id: string;
  category: 'Office Hours' | 'Documents' | 'Enrollment' | 'General';
  question: string;
  questionFil: string;
  answer: string;
  answerFil: string;
}

export interface DocumentGuideItem {
  id: string;
  name: string;
  nameFil: string;
  processingTime: string;
  fee: string;
  requirements: string[];
  steps: string[];
  department: string;
}

export interface DocumentRequest {
  id: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  documentType: string;
  purpose: string;
  copies: number;
  status: DocumentRequestStatus;
  remarks: string;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  titleFil: string;
  type: 'holiday' | 'deadline' | 'enrollment' | 'office';
  description: string;
}

export interface NotificationItem {
  id: string;
  targetRole: 'all' | 'student' | 'personnel';
  targetUserId?: string;
  category: 'announcement' | 'schedule' | 'security' | 'document' | 'reminder';
  title: string;
  message: string;
  createdAt: string;
  readBy: string[];
}

export interface AuditLogItem {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  details: string;
  timestamp: string;
}

export interface LoginHistoryItem {
  id: string;
  userId: string;
  userName: string;
  email: string;
  role: UserRole;
  portal: PortalType;
  deviceLabel: string;
  ipAddress: string;
  unfamiliarDevice: boolean;
  timestamp: string;
}

export interface EmailDispatchRecord {
  id: string;
  recipientEmail: string;
  recipientName: string;
  subject: string;
  unfamiliarDevice: boolean;
  transportMode: 'smtp' | 'ethereal' | 'local-preview';
  previewUrl?: string;
  htmlBody: string;
  sentAt: string;
}

export interface ChatMessageEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  mode: 'voice' | 'text';
  demoMode?: boolean;
}

export interface ChatTranscript {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  lastMessage: string;
  messageCount: number;
  updatedAt: string;
  messages: ChatMessageEntry[];
}

export interface FeedbackItem {
  id: string;
  userId: string;
  userName: string;
  rating: number;
  category: string;
  comment: string;
  createdAt: string;
}

export interface PublicPortalData {
  officeStatus: ComputedOfficeStatus;
  officeConfig: OfficeStatusConfig;
  employees: EmployeeRecord[];
  schedule: ScheduleSlot[];
  announcements: Announcement[];
  faqs: FaqItem[];
  documentGuides: DocumentGuideItem[];
  calendarEvents: CalendarEvent[];
  aiStatus: {
    configured: boolean;
    model: string;
  };
  emailStatus: {
    smtpConfigured: boolean;
  };
}
