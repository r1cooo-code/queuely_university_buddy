import type {
  AccessibilityPrefs,
  Announcement,
  AuditLogItem,
  CalendarEvent,
  ChatTranscript,
  ComputedOfficeStatus,
  DocumentRequest,
  DocumentRequestStatus,
  EmailDispatchRecord,
  EmployeeRecord,
  FaqItem,
  FeedbackItem,
  LanguageCode,
  LoginHistoryItem,
  NotificationItem,
  OfficeStatusConfig,
  OfficeStatusType,
  PortalType,
  PublicPortalData,
  PublicUser,
  QuestProgress,
  ScheduleSlot,
  UserRole,
} from '../shared/types';

// Keep auth token strictly in JS memory rather than localStorage/sessionStorage
let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'Queuely-SPA');
  if (inMemoryAuthToken) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }

  const res = await fetch(url, {
    ...options,
    cache: 'no-store',
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string })?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface EmailConfirmationSummary {
  sentTo: string;
  subject: string;
  transportMode: string;
  previewUrl?: string;
  unfamiliarDevice: boolean;
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
  emailConfirmation?: EmailConfirmationSummary | null;
}

export interface PersonnelOverviewData {
  officeStatus: ComputedOfficeStatus;
  officeConfig: OfficeStatusConfig;
  employees: EmployeeRecord[];
  schedule: ScheduleSlot[];
  announcements: Announcement[];
  faqs: FaqItem[];
  calendarEvents: CalendarEvent[];
  documentRequests: DocumentRequest[];
  feedback: FeedbackItem[];
  chatTranscripts: ChatTranscript[];
  auditLogs: AuditLogItem[];
  loginHistory: LoginHistoryItem[];
  emailLogs: EmailDispatchRecord[];
  personnelAccounts: PublicUser[];
  permissions: {
    canManageStaffAccounts: boolean;
    canManageDirectory: boolean;
    canViewInquiries: boolean;
    canViewSecurityLogs: boolean;
  };
}

export interface ClientNotification extends NotificationItem {
  read: boolean;
}

export const api = {
  getPublicPortal(): Promise<PublicPortalData> {
    return apiFetch('/api/portal/public');
  },

  getBootstrapStatus(): Promise<{
    adminClaimed: boolean;
    envPasscodeConfigured: boolean;
    canClaimInitialAdmin: boolean;
  }> {
    return apiFetch('/api/auth/bootstrap-status');
  },

  claimInitialAdmin(payload: {
    name: string;
    email: string;
    identifier: string;
    password: string;
    department: string;
  }): Promise<AuthResponse> {
    return apiFetch('/api/auth/personnel/claim-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  registerStudent(payload: {
    name: string;
    studentId: string;
    email: string;
    password: string;
    program: string;
    yearLevel: string;
  }): Promise<AuthResponse> {
    return apiFetch('/api/auth/student/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: {
    portal: PortalType;
    identifierOrEmail: string;
    password: string;
    rememberMe: boolean;
  }): Promise<AuthResponse> {
    return apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  requestPasswordReset(payload: {
    portal: PortalType;
    identifierOrEmail: string;
  }): Promise<{ ok: boolean; message: string; previewUrl?: string; demoResetHint?: string }> {
    return apiFetch('/api/auth/password-reset/request', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  confirmPasswordReset(payload: {
    identifierOrEmail: string;
    code: string;
    newPassword: string;
  }): Promise<{ ok: boolean; message: string }> {
    return apiFetch('/api/auth/password-reset/confirm', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateProfile(payload: {
    name?: string;
    program?: string;
    yearLevel?: string;
    language?: LanguageCode;
    accessibility?: AccessibilityPrefs;
    quests?: Partial<QuestProgress>;
  }): Promise<{ user: PublicUser }> {
    return apiFetch('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  getNotifications(): Promise<{ notifications: ClientNotification[] }> {
    return apiFetch('/api/notifications');
  },

  markAllNotificationsRead(): Promise<{ ok: boolean }> {
    return apiFetch('/api/notifications/read-all', { method: 'POST' });
  },

  markNotificationRead(id: string): Promise<{ ok: boolean }> {
    return apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
  },

  clearNotifications(): Promise<{ ok: boolean }> {
    return apiFetch('/api/notifications', { method: 'DELETE' });
  },

  getDocumentRequests(): Promise<{ requests: DocumentRequest[] }> {
    return apiFetch('/api/requests');
  },

  createDocumentRequest(payload: {
    documentType: string;
    purpose: string;
    copies: number;
  }): Promise<{ request: DocumentRequest }> {
    return apiFetch('/api/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  submitFeedback(payload: {
    rating: number;
    category: string;
    comment: string;
  }): Promise<{ feedback: FeedbackItem }> {
    return apiFetch('/api/feedback', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  sendAiChat(payload: {
    message: string;
    mode: 'voice' | 'text';
    language: LanguageCode;
    history: Array<{ role: 'user' | 'assistant'; text: string }>;
  }): Promise<{ reply: string; demoMode: boolean; model: string; errorNote?: string }> {
    return apiFetch('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  synthesizeSpeech(payload: {
    text: string;
    language: LanguageCode;
  }): Promise<{ audioBase64?: string; mimeType?: string; demoMode: boolean }> {
    return apiFetch('/api/ai/tts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  transcribeAudio(payload: {
    audioBase64: string;
    mimeType: string;
    language: LanguageCode;
  }): Promise<{ text: string; demoMode: boolean; error?: string }> {
    return apiFetch('/api/ai/transcribe', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Personnel routes
  getPersonnelOverview(): Promise<PersonnelOverviewData> {
    return apiFetch('/api/personnel/overview');
  },

  updateOfficeStatus(payload: {
    mode: 'auto' | 'manual';
    manualStatus: OfficeStatusType;
    manualReason: string;
  }): Promise<{ officeStatus: ComputedOfficeStatus; officeConfig: OfficeStatusConfig }> {
    return apiFetch('/api/personnel/office-status', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  updateEmployee(id: string, payload: Partial<EmployeeRecord>): Promise<{ employee: EmployeeRecord }> {
    return apiFetch(`/api/personnel/employees/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  addEmployee(payload: Omit<EmployeeRecord, 'id' | 'status' | 'publicVisible'>): Promise<{ employee: EmployeeRecord }> {
    return apiFetch('/api/personnel/employees', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteEmployee(id: string): Promise<{ ok: boolean }> {
    return apiFetch(`/api/personnel/employees/${id}`, { method: 'DELETE' });
  },

  updateSchedule(schedule: ScheduleSlot[]): Promise<{ schedule: ScheduleSlot[]; officeStatus: ComputedOfficeStatus }> {
    return apiFetch('/api/personnel/schedule', {
      method: 'PUT',
      body: JSON.stringify({ schedule }),
    });
  },

  publishAnnouncement(payload: {
    tag: Announcement['tag'];
    title: string;
    content: string;
    titleFil?: string;
    contentFil?: string;
  }): Promise<{ announcement: Announcement }> {
    return apiFetch('/api/personnel/announcements', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteAnnouncement(id: string): Promise<{ ok: boolean }> {
    return apiFetch(`/api/personnel/announcements/${id}`, { method: 'DELETE' });
  },

  addFaq(payload: {
    category: FaqItem['category'];
    question: string;
    answer: string;
    questionFil?: string;
    answerFil?: string;
  }): Promise<{ faq: FaqItem }> {
    return apiFetch('/api/personnel/faqs', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteFaq(id: string): Promise<{ ok: boolean }> {
    return apiFetch(`/api/personnel/faqs/${id}`, { method: 'DELETE' });
  },

  updateDocumentRequest(
    id: string,
    payload: { status: DocumentRequestStatus; remarks: string }
  ): Promise<{ request: DocumentRequest }> {
    return apiFetch(`/api/personnel/requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  addCalendarEvent(payload: Omit<CalendarEvent, 'id'>): Promise<{ event: CalendarEvent }> {
    return apiFetch('/api/personnel/calendar', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteCalendarEvent(id: string): Promise<{ ok: boolean }> {
    return apiFetch(`/api/personnel/calendar/${id}`, { method: 'DELETE' });
  },

  createPersonnelAccount(payload: {
    name: string;
    email: string;
    identifier: string;
    password: string;
    role: UserRole;
    department: string;
    position?: string;
    windowNumber?: string;
  }): Promise<{ account: PublicUser; employee?: EmployeeRecord }> {
    return apiFetch('/api/personnel/accounts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
