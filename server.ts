import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  Announcement,
  CalendarEvent,
  ChatMessageEntry,
  DocumentRequest,
  DocumentRequestStatus,
  EmployeeRecord,
  FaqItem,
  OfficeStatusType,
  PortalType,
  PublicPortalData,
  ScheduleSlot,
  UserRole,
} from './shared/types.ts';
import {
  generateAssistantReply,
  getAiConfigStatus,
  synthesizeSpeechAudio,
  transcribeAudioClip,
} from './server/ai.ts';
import {
  getSmtpStatus,
  sendPasswordResetEmail,
  sendPersonnelLoginEmail,
} from './server/mailer.ts';
import {
  type AuthenticatedRequest,
  createId,
  hashPassword,
  parseDeviceSignature,
  requireAuth,
  requireRole,
  signSessionToken,
  verifyPassword,
} from './server/security.ts';
import {
  addAuditLog,
  addNotification,
  computeOfficeStatus,
  DEFAULT_ACCESSIBILITY,
  DEFAULT_QUESTS,
  getDb,
  initStore,
  isPostgresEnabled,
  sanitizeLanguage,
  saveDb,
  type StoredUser,
  toPublicUser,
} from './server/store.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getEnvAdminPasscode(): string | null {
  const code = process.env.ADMIN_PASSCODE?.trim();
  return code && code.length > 0 ? code : null;
}

function getPublicPortalSnapshot(): PublicPortalData {
  const db = getDb();
  return {
    officeStatus: computeOfficeStatus(db),
    officeConfig: db.officeConfig,
    employees: db.employees.filter((e) => e.publicVisible),
    schedule: db.schedule,
    announcements: db.announcements,
    faqs: db.faqs,
    documentGuides: db.documentGuides,
    calendarEvents: db.calendarEvents,
    aiStatus: getAiConfigStatus(),
    emailStatus: getSmtpStatus(),
  };
}

async function startServer(): Promise<void> {
  await initStore();
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '6mb' }));

  // ==========================================
  // HEALTH & PUBLIC PORTAL DATA
  // ==========================================
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      ai: getAiConfigStatus(),
      email: getSmtpStatus(),
      persistence: isPostgresEnabled() ? 'postgresql' : 'local-json',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/portal/public', (_req: Request, res: Response) => {
    res.json(getPublicPortalSnapshot());
  });

  // ==========================================
  // AUTHENTICATION & BOOTSTRAP
  // ==========================================
  app.get('/api/auth/bootstrap-status', (_req: Request, res: Response) => {
    const db = getDb();
    const adminClaimed = db.users.some((u) => u.role === 'admin');
    const envPasscodeConfigured = Boolean(getEnvAdminPasscode());
    res.json({
      adminClaimed,
      envPasscodeConfigured,
      canClaimInitialAdmin: !adminClaimed && !envPasscodeConfigured,
    });
  });

  app.post('/api/auth/personnel/claim-admin', async (req: Request, res: Response) => {
    const db = getDb();
    const adminExists = db.users.some((u) => u.role === 'admin');
    if (adminExists || getEnvAdminPasscode()) {
      res.status(403).json({
        error: 'Initial administrator account has already been configured. Please sign in normally.',
      });
      return;
    }

    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const identifier = String(req.body?.identifier || '').trim() || 'REG-ADMIN-01';
    const password = String(req.body?.password || '');
    const department = String(req.body?.department || 'Administration').trim();

    if (name.length < 2 || !isValidEmail(email) || password.length < 6) {
      res.status(400).json({
        error: 'Provide a valid full name, official email address, and a password of at least 6 characters.',
      });
      return;
    }

    if (db.users.some((u) => u.email.toLowerCase() === email || u.identifier.toLowerCase() === identifier.toLowerCase())) {
      res.status(409).json({ error: 'An account with that email or personnel ID already exists.' });
      return;
    }

    const device = parseDeviceSignature(req);
    const now = new Date().toISOString();
    const newAdmin: StoredUser = {
      id: createId('usr'),
      identifier,
      email,
      name,
      role: 'admin',
      department,
      language: 'en',
      accessibility: { ...DEFAULT_ACCESSIBILITY },
      quests: { ...DEFAULT_QUESTS, completedProfile: true },
      passwordHash: hashPassword(password),
      knownDevices: [device.fingerprint],
      lastLoginAt: now,
      createdAt: now,
    };

    db.users.push(newAdmin);

    if (!db.employees.some((e) => e.email.toLowerCase() === newAdmin.email)) {
      const validDept: EmployeeRecord['department'] = ['Records', 'Enrollment', 'Evaluation', 'Administration'].includes(department)
        ? (department as EmployeeRecord['department'])
        : 'Administration';
      db.employees.push({
        id: createId('emp'),
        name: newAdmin.name,
        department: validDept,
        position: 'University Registrar Administrator',
        status: 'Available',
        hours: '8:00 AM - 5:00 PM',
        windowNumber: 'Admin Office',
        email: newAdmin.email,
        publicVisible: true,
      });
    }

    db.loginHistory.unshift({
      id: createId('lgn'),
      userId: newAdmin.id,
      userName: newAdmin.name,
      email: newAdmin.email,
      role: newAdmin.role,
      portal: 'personnel',
      deviceLabel: device.label,
      ipAddress: device.ipAddress,
      unfamiliarDevice: false,
      timestamp: now,
    });
    saveDb();

    addAuditLog({
      actorId: newAdmin.id,
      actorName: newAdmin.name,
      actorRole: newAdmin.role,
      action: 'ADMIN_INITIALIZED',
      details: `Initial Registrar Administrator account claimed (${newAdmin.email}).`,
    });

    const emailRecord = await sendPersonnelLoginEmail({
      recipientEmail: newAdmin.email,
      recipientName: newAdmin.name,
      role: newAdmin.role,
      deviceLabel: device.label,
      ipAddress: device.ipAddress,
      unfamiliarDevice: false,
      loginTimestamp: now,
    });

    addNotification({
      targetRole: 'personnel',
      targetUserId: newAdmin.id,
      category: 'security',
      title: 'Personnel Login Confirmation Sent',
      message: `Confirmation email dispatched to ${newAdmin.email} (${emailRecord.transportMode}).`,
    });

    const token = signSessionToken(newAdmin);
    res.status(201).json({
      token,
      user: toPublicUser(newAdmin),
      emailConfirmation: {
        sentTo: emailRecord.recipientEmail,
        subject: emailRecord.subject,
        transportMode: emailRecord.transportMode,
        previewUrl: emailRecord.previewUrl,
        unfamiliarDevice: false,
      },
    });
  });

  app.post('/api/auth/student/register', (req: Request, res: Response) => {
    const db = getDb();
    const name = String(req.body?.name || '').trim();
    const identifier = String(req.body?.studentId || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const program = String(req.body?.program || 'Bachelor of Science').trim();
    const yearLevel = String(req.body?.yearLevel || '1st Year').trim();

    if (name.length < 2 || identifier.length < 3 || !isValidEmail(email) || password.length < 6) {
      res.status(400).json({
        error: 'Please fill in your full name, valid Student ID, valid email, and a password (min 6 characters).',
      });
      return;
    }

    const duplicate = db.users.find(
      (u) => u.email.toLowerCase() === email || u.identifier.toLowerCase() === identifier.toLowerCase()
    );
    if (duplicate) {
      res.status(409).json({
        error: 'A student or user account with this Student ID or email already exists. Please sign in instead.',
      });
      return;
    }

    const device = parseDeviceSignature(req);
    const now = new Date().toISOString();
    const student: StoredUser = {
      id: createId('usr'),
      identifier,
      email,
      name,
      role: 'student',
      program,
      yearLevel,
      language: 'en',
      accessibility: { ...DEFAULT_ACCESSIBILITY },
      quests: { ...DEFAULT_QUESTS },
      passwordHash: hashPassword(password),
      knownDevices: [device.fingerprint],
      lastLoginAt: now,
      createdAt: now,
    };

    db.users.push(student);
    db.loginHistory.unshift({
      id: createId('lgn'),
      userId: student.id,
      userName: student.name,
      email: student.email,
      role: student.role,
      portal: 'student',
      deviceLabel: device.label,
      ipAddress: device.ipAddress,
      unfamiliarDevice: false,
      timestamp: now,
    });
    saveDb();

    addNotification({
      targetRole: 'student',
      targetUserId: student.id,
      category: 'announcement',
      title: `Welcome aboard, ${student.name}!`,
      message: 'Your Student Portal account is active. Complete your profile quest to unlock your first badge.',
    });

    const token = signSessionToken(student);
    res.status(201).json({
      token,
      user: toPublicUser(student),
    });
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    const db = getDb();
    const portal = (req.body?.portal === 'personnel' ? 'personnel' : 'student') as PortalType;
    const loginId = String(req.body?.identifierOrEmail || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const rememberMe = Boolean(req.body?.rememberMe);

    if (!loginId || !password) {
      res.status(400).json({ error: 'Please enter both your ID/email and password.' });
      return;
    }

    const device = parseDeviceSignature(req);
    const now = new Date().toISOString();
    const envPasscode = getEnvAdminPasscode();

    // Support ADMIN_PASSCODE override on personnel login when configured
    if (portal === 'personnel' && envPasscode && password === envPasscode) {
      let adminUser = db.users.find(
        (u) =>
          u.role === 'admin' &&
          (u.email.toLowerCase() === loginId || u.identifier.toLowerCase() === loginId)
      );
      if (!adminUser && isValidEmail(loginId)) {
        adminUser = {
          id: createId('usr'),
          identifier: 'REG-ADMIN-ENV',
          email: loginId,
          name: 'Registrar Administrator',
          role: 'admin',
          department: 'Administration',
          language: 'en',
          accessibility: { ...DEFAULT_ACCESSIBILITY },
          quests: { ...DEFAULT_QUESTS, completedProfile: true },
          passwordHash: hashPassword(envPasscode),
          knownDevices: [],
          createdAt: now,
        };
        db.users.push(adminUser);
      }
      if (adminUser) {
        const unfamiliar = !adminUser.knownDevices.includes(device.fingerprint);
        if (unfamiliar) adminUser.knownDevices.push(device.fingerprint);
        adminUser.lastLoginAt = now;
        db.loginHistory.unshift({
          id: createId('lgn'),
          userId: adminUser.id,
          userName: adminUser.name,
          email: adminUser.email,
          role: adminUser.role,
          portal: 'personnel',
          deviceLabel: device.label,
          ipAddress: device.ipAddress,
          unfamiliarDevice: unfamiliar,
          timestamp: now,
        });
        saveDb();

        const emailRecord = await sendPersonnelLoginEmail({
          recipientEmail: adminUser.email,
          recipientName: adminUser.name,
          role: adminUser.role,
          deviceLabel: device.label,
          ipAddress: device.ipAddress,
          unfamiliarDevice: unfamiliar,
          loginTimestamp: now,
        });

        const ttl = rememberMe ? 60 * 60 * 24 * 7 : 60 * 60 * 8;
        const token = signSessionToken(adminUser, ttl);
        res.json({
          token,
          user: toPublicUser(adminUser),
          emailConfirmation: {
            sentTo: emailRecord.recipientEmail,
            subject: emailRecord.subject,
            transportMode: emailRecord.transportMode,
            previewUrl: emailRecord.previewUrl,
            unfamiliarDevice: unfamiliar,
          },
        });
        return;
      }
    }

    const user = db.users.find(
      (u) => u.email.toLowerCase() === loginId || u.identifier.toLowerCase() === loginId
    );

    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({
        error: 'Invalid credentials. Double-check your ID/email and password.',
      });
      return;
    }

    // Enforce strict separation between Student Portal and Personnel Portal
    if (portal === 'student' && user.role !== 'student') {
      res.status(403).json({
        error: 'This account belongs to University Personnel. Please switch to the Personnel Portal to sign in.',
      });
      return;
    }

    if (portal === 'personnel' && user.role === 'student') {
      res.status(403).json({
        error: 'Student accounts cannot access the Personnel Portal. Please use the Student Portal.',
      });
      return;
    }

    const unfamiliarDevice = !user.knownDevices.includes(device.fingerprint);
    if (unfamiliarDevice) {
      user.knownDevices.push(device.fingerprint);
    }
    user.lastLoginAt = now;

    db.loginHistory.unshift({
      id: createId('lgn'),
      userId: user.id,
      userName: user.name,
      email: user.email,
      role: user.role,
      portal,
      deviceLabel: device.label,
      ipAddress: device.ipAddress,
      unfamiliarDevice,
      timestamp: now,
    });
    if (db.loginHistory.length > 200) {
      db.loginHistory = db.loginHistory.slice(0, 200);
    }
    saveDb();

    let emailConfirmation: {
      sentTo: string;
      subject: string;
      transportMode: string;
      previewUrl?: string;
      unfamiliarDevice: boolean;
    } | null = null;

    if (portal === 'personnel') {
      addAuditLog({
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: 'PERSONNEL_LOGIN',
        details: `Signed in from ${device.label}${unfamiliarDevice ? ' (NEW DEVICE)' : ''}.`,
      });

      const emailRecord = await sendPersonnelLoginEmail({
        recipientEmail: user.email,
        recipientName: user.name,
        role: user.role,
        deviceLabel: device.label,
        ipAddress: device.ipAddress,
        unfamiliarDevice,
        loginTimestamp: now,
      });

      addNotification({
        targetRole: 'personnel',
        targetUserId: user.id,
        category: 'security',
        title: unfamiliarDevice
          ? 'New Device Login Detected'
          : 'Personnel Login Confirmation Sent',
        message: `Security notification sent to ${user.email} for sign-in from ${device.label}.`,
      });

      emailConfirmation = {
        sentTo: emailRecord.recipientEmail,
        subject: emailRecord.subject,
        transportMode: emailRecord.transportMode,
        previewUrl: emailRecord.previewUrl,
        unfamiliarDevice,
      };
    }

    const ttl = rememberMe ? 60 * 60 * 24 * 7 : 60 * 60 * 8;
    const token = signSessionToken(user, ttl);
    res.json({
      token,
      user: toPublicUser(user),
      emailConfirmation,
    });
  });

  app.post('/api/auth/password-reset/request', async (req: Request, res: Response) => {
    const db = getDb();
    const loginId = String(req.body?.identifierOrEmail || '').trim().toLowerCase();
    const portal = (req.body?.portal === 'personnel' ? 'personnel' : 'student') as PortalType;
    if (!loginId) {
      res.status(400).json({ error: 'Please provide your ID or registered email address.' });
      return;
    }

    const user = db.users.find(
      (u) => u.email.toLowerCase() === loginId || u.identifier.toLowerCase() === loginId
    );

    if (!user || (portal === 'student' && user.role !== 'student') || (portal === 'personnel' && user.role === 'student')) {
      // Avoid enumerating accounts
      res.json({
        ok: true,
        message: 'If an account matches that identifier, a password reset verification code has been dispatched.',
      });
      return;
    }

    const resetCode = String(crypto.randomInt(100000, 999999));
    user.resetTokenHash = hashPassword(resetCode);
    user.resetTokenExpiresAt = Date.now() + 15 * 60 * 1000;
    saveDb();

    const dispatch = await sendPasswordResetEmail({
      recipientEmail: user.email,
      recipientName: user.name,
      resetCode,
    });

    res.json({
      ok: true,
      message: `A 6-digit password reset code was sent to ${user.email}.`,
      previewUrl: dispatch.previewUrl,
      transportMode: dispatch.transportMode,
      // When no external SMTP server is configured, expose demo verification hint cleanly for testing
      demoResetHint: dispatch.transportMode !== 'smtp' ? resetCode : undefined,
    });
  });

  app.post('/api/auth/password-reset/confirm', (req: Request, res: Response) => {
    const db = getDb();
    const loginId = String(req.body?.identifierOrEmail || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!loginId || !code || newPassword.length < 6) {
      res.status(400).json({ error: 'Provide your identifier, 6-digit code, and a new password (min 6 characters).' });
      return;
    }

    const user = db.users.find(
      (u) => u.email.toLowerCase() === loginId || u.identifier.toLowerCase() === loginId
    );
    if (
      !user ||
      !user.resetTokenHash ||
      !user.resetTokenExpiresAt ||
      user.resetTokenExpiresAt < Date.now() ||
      !verifyPassword(code, user.resetTokenHash)
    ) {
      res.status(400).json({ error: 'Invalid or expired reset verification code.' });
      return;
    }

    user.passwordHash = hashPassword(newPassword);
    delete user.resetTokenHash;
    delete user.resetTokenExpiresAt;
    saveDb();

    if (user.role !== 'student') {
      addAuditLog({
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: 'PASSWORD_RESET',
        details: 'Personnel password updated via verification code.',
      });
    }

    res.json({ ok: true, message: 'Password reset successful. You may now sign in with your new password.' });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.auth!.sub);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.json({ user: toPublicUser(user) });
  });

  // ==========================================
  // PROFILE, NOTIFICATIONS, REQUESTS, FEEDBACK
  // ==========================================
  app.patch('/api/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.auth!.sub);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    if (typeof req.body?.name === 'string' && req.body.name.trim().length >= 2) {
      user.name = req.body.name.trim();
    }
    if (typeof req.body?.program === 'string') {
      user.program = req.body.program.trim();
    }
    if (typeof req.body?.yearLevel === 'string') {
      user.yearLevel = req.body.yearLevel.trim();
    }
    if (req.body?.language) {
      user.language = sanitizeLanguage(req.body.language);
    }
    if (req.body?.accessibility && typeof req.body.accessibility === 'object') {
      const acc = req.body.accessibility;
      user.accessibility = {
        theme: acc.theme === 'dark' ? 'dark' : 'light',
        textScale: acc.textScale === 'sm' || acc.textScale === 'lg' ? acc.textScale : 'md',
        readableFont: Boolean(acc.readableFont),
        highContrast: Boolean(acc.highContrast),
      };
    }
    if (req.body?.quests && typeof req.body.quests === 'object') {
      const q = req.body.quests;
      user.quests = {
        completedProfile: Boolean(q.completedProfile ?? user.quests.completedProfile),
        readAnnouncements: Boolean(q.readAnnouncements ?? user.quests.readAnnouncements),
        usedVoiceAssistant: Boolean(q.usedVoiceAssistant ?? user.quests.usedVoiceAssistant),
        checkedOfficeStatus: Boolean(q.checkedOfficeStatus ?? user.quests.checkedOfficeStatus),
        exploredDocumentGuide: Boolean(q.exploredDocumentGuide ?? user.quests.exploredDocumentGuide),
        submittedFeedback: Boolean(q.submittedFeedback ?? user.quests.submittedFeedback),
      };
    }

    saveDb();
    res.json({ user: toPublicUser(user) });
  });

  app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const userId = req.auth!.sub;
    const isPersonnel = req.auth!.role !== 'student';

    const items = db.notifications
      .filter((n) => {
        if (n.targetUserId) return n.targetUserId === userId;
        if (n.targetRole === 'all') return true;
        return isPersonnel ? n.targetRole === 'personnel' : n.targetRole === 'student';
      })
      .map((n) => ({
        ...n,
        read: n.readBy.includes(userId),
      }));

    res.json({ notifications: items });
  });

  app.post('/api/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const userId = req.auth!.sub;
    db.notifications.forEach((n) => {
      if (!n.readBy.includes(userId)) n.readBy.push(userId);
    });
    saveDb();
    res.json({ ok: true });
  });

  app.patch('/api/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const userId = req.auth!.sub;
    const item = db.notifications.find((n) => n.id === req.params.id);
    if (item && !item.readBy.includes(userId)) {
      item.readBy.push(userId);
      saveDb();
    }
    res.json({ ok: true });
  });

  app.delete('/api/notifications', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const userId = req.auth!.sub;
    // Mark all personal/role notifications cleared for this user by removing personal ones and marking global read
    db.notifications = db.notifications.filter((n) => {
      if (n.targetUserId === userId) return false;
      if (!n.readBy.includes(userId)) n.readBy.push(userId);
      return true;
    });
    saveDb();
    res.json({ ok: true });
  });

  app.get('/api/requests', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    if (req.auth!.role === 'student') {
      const own = db.documentRequests.filter(
        (r) => r.studentId === req.auth!.identifier || r.studentEmail === req.auth!.email
      );
      res.json({ requests: own });
      return;
    }
    res.json({ requests: db.documentRequests });
  });

  app.post('/api/requests', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const documentType = String(req.body?.documentType || '').trim();
    const purpose = String(req.body?.purpose || '').trim();
    const copies = Math.max(1, Math.min(10, Number(req.body?.copies || 1)));

    if (!documentType || purpose.length < 3) {
      res.status(400).json({ error: 'Select a document type and provide the purpose of your request.' });
      return;
    }

    const now = new Date().toISOString();
    const newReq: DocumentRequest = {
      id: createId('req'),
      studentId: req.auth!.identifier,
      studentName: req.auth!.name,
      studentEmail: req.auth!.email,
      documentType,
      purpose,
      copies,
      status: 'Pending',
      remarks: 'Received by Registrar queue. Awaiting officer verification.',
      createdAt: now,
      updatedAt: now,
    };

    db.documentRequests.unshift(newReq);
    saveDb();

    addNotification({
      targetRole: 'personnel',
      category: 'document',
      title: `New Document Request: ${documentType}`,
      message: `${req.auth!.name} (${req.auth!.identifier}) requested ${copies}x ${documentType}.`,
    });

    addNotification({
      targetRole: 'student',
      targetUserId: req.auth!.sub,
      category: 'document',
      title: 'Document Request Submitted',
      message: `Your request for ${documentType} is now Pending review.`,
    });

    res.status(201).json({ request: newReq });
  });

  app.post('/api/feedback', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const rating = Math.max(1, Math.min(5, Number(req.body?.rating || 5)));
    const category = String(req.body?.category || 'General Experience').trim();
    const comment = String(req.body?.comment || '').trim();

    if (comment.length < 3) {
      res.status(400).json({ error: 'Please share a brief comment with your rating.' });
      return;
    }

    const item = {
      id: createId('fb'),
      userId: req.auth!.sub,
      userName: req.auth!.name,
      rating,
      category,
      comment,
      createdAt: new Date().toISOString(),
    };
    db.feedback.unshift(item);

    const user = db.users.find((u) => u.id === req.auth!.sub);
    if (user) {
      user.quests.submittedFeedback = true;
    }
    saveDb();

    res.status(201).json({ feedback: item });
  });

  // ==========================================
  // AI VOICE & CHATBOT ENDPOINTS
  // ==========================================
  app.post('/api/ai/chat', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const message = String(req.body?.message || '').trim();
    const mode = req.body?.mode === 'voice' ? 'voice' : 'text';
    const language = sanitizeLanguage(req.body?.language);
    const history = Array.isArray(req.body?.history) ? req.body.history : [];

    if (!message) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }

    const result = await generateAssistantReply({ message, history, language });

    // Persist transcript so authorized personnel can review student inquiries
    const now = new Date().toISOString();
    let transcript = db.chatTranscripts.find((t) => t.userId === req.auth!.sub);
    if (!transcript) {
      transcript = {
        id: createId('chat'),
        userId: req.auth!.sub,
        userName: req.auth!.name,
        userRole: req.auth!.role,
        lastMessage: message,
        messageCount: 0,
        updatedAt: now,
        messages: [],
      };
      db.chatTranscripts.unshift(transcript);
    }

    const userMsg: ChatMessageEntry = {
      id: createId('msg'),
      role: 'user',
      text: message,
      timestamp: now,
      mode,
    };
    const botMsg: ChatMessageEntry = {
      id: createId('msg'),
      role: 'assistant',
      text: result.reply,
      timestamp: new Date().toISOString(),
      mode,
      demoMode: result.demoMode,
    };

    transcript.messages.push(userMsg, botMsg);
    if (transcript.messages.length > 40) {
      transcript.messages = transcript.messages.slice(-40);
    }
    transcript.lastMessage = message;
    transcript.messageCount = transcript.messages.length;
    transcript.updatedAt = botMsg.timestamp;

    const user = db.users.find((u) => u.id === req.auth!.sub);
    if (user && mode === 'voice') {
      user.quests.usedVoiceAssistant = true;
    }
    saveDb();

    res.json(result);
  });

  app.post('/api/ai/tts', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const text = String(req.body?.text || '').trim();
    const language = sanitizeLanguage(req.body?.language);
    if (!text) {
      res.status(400).json({ error: 'Text is required for speech synthesis.' });
      return;
    }
    const tts = await synthesizeSpeechAudio({ text, language });
    res.json(tts);
  });

  app.post('/api/ai/transcribe', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const base64Audio = String(req.body?.audioBase64 || '');
    const mimeType = String(req.body?.mimeType || 'audio/webm');
    const language = sanitizeLanguage(req.body?.language);
    if (!base64Audio) {
      res.status(400).json({ error: 'Audio data is required.' });
      return;
    }
    const result = await transcribeAudioClip({ base64Audio, mimeType, language });
    res.json(result);
  });

  // ==========================================
  // PERSONNEL PROTECTED DASHBOARD ROUTES
  // ==========================================
  const personnelOnly = [requireAuth, requireRole(['admin', 'supervisor', 'staff'])];
  const adminOrSupervisor = [requireAuth, requireRole(['admin', 'supervisor'])];
  const adminOnly = [requireAuth, requireRole(['admin'])];

  app.get('/api/personnel/overview', ...personnelOnly, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const role = req.auth!.role;
    const canViewTranscripts = role === 'admin' || role === 'supervisor';
    const canViewAuditAndEmails = role === 'admin' || role === 'supervisor';

    res.json({
      officeStatus: computeOfficeStatus(db),
      officeConfig: db.officeConfig,
      employees: db.employees,
      schedule: db.schedule,
      announcements: db.announcements,
      faqs: db.faqs,
      calendarEvents: db.calendarEvents,
      documentRequests: db.documentRequests,
      feedback: db.feedback,
      chatTranscripts: canViewTranscripts ? db.chatTranscripts : [],
      auditLogs: canViewAuditAndEmails ? db.auditLogs : [],
      loginHistory: canViewAuditAndEmails
        ? db.loginHistory
        : db.loginHistory.filter((l) => l.userId === req.auth!.sub),
      emailLogs: canViewAuditAndEmails
        ? db.emailLogs
        : db.emailLogs.filter((e) => e.recipientEmail === req.auth!.email),
      personnelAccounts:
        role === 'admin'
          ? db.users.filter((u) => u.role !== 'student').map(toPublicUser)
          : [],
      permissions: {
        canManageStaffAccounts: role === 'admin',
        canManageDirectory: role === 'admin' || role === 'supervisor',
        canViewInquiries: canViewTranscripts,
        canViewSecurityLogs: canViewAuditAndEmails,
      },
    });
  });

  app.patch('/api/personnel/office-status', ...personnelOnly, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const mode = req.body?.mode === 'manual' ? 'manual' : 'auto';
    const validStatuses: OfficeStatusType[] = ['OPEN', 'BUSY', 'ON BREAK', 'CLOSED'];
    const manualStatus = validStatuses.includes(req.body?.manualStatus)
      ? (req.body.manualStatus as OfficeStatusType)
      : 'OPEN';
    const manualReason = String(req.body?.manualReason || '').trim();

    db.officeConfig = {
      mode,
      manualStatus,
      manualReason: manualReason || (mode === 'auto' ? 'Following posted schedule' : `Office marked ${manualStatus}`),
      updatedAt: new Date().toISOString(),
      updatedBy: req.auth!.name,
    };
    saveDb();

    const computed = computeOfficeStatus(db);
    addAuditLog({
      actorId: req.auth!.sub,
      actorName: req.auth!.name,
      actorRole: req.auth!.role,
      action: 'OFFICE_STATUS_UPDATED',
      details: `Mode: ${mode.toUpperCase()} (${computed.status}) — ${db.officeConfig.manualReason}`,
    });

    if (mode === 'manual' && (manualStatus === 'CLOSED' || manualStatus === 'ON BREAK')) {
      addNotification({
        targetRole: 'all',
        category: 'schedule',
        title: `Registrar Office Status: ${manualStatus}`,
        message: db.officeConfig.manualReason,
      });
    }

    res.json({ officeStatus: computed, officeConfig: db.officeConfig });
  });

  app.put('/api/personnel/employees/:id', ...personnelOnly, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const emp = db.employees.find((e) => e.id === req.params.id);
    if (!emp) {
      res.status(404).json({ error: 'Employee record not found.' });
      return;
    }

    const canEditInfo = req.auth!.role === 'admin' || req.auth!.role === 'supervisor';
    if (req.body?.status && ['Available', 'Busy', 'On Break', 'Offline'].includes(req.body.status)) {
      emp.status = req.body.status;
    }
    if (canEditInfo) {
      if (typeof req.body?.name === 'string' && req.body.name.trim()) emp.name = req.body.name.trim();
      if (typeof req.body?.position === 'string' && req.body.position.trim()) emp.position = req.body.position.trim();
      if (
        req.body?.department &&
        ['Records', 'Enrollment', 'Evaluation', 'Administration'].includes(req.body.department)
      ) {
        emp.department = req.body.department;
      }
      if (typeof req.body?.hours === 'string' && req.body.hours.trim()) emp.hours = req.body.hours.trim();
      if (typeof req.body?.windowNumber === 'string' && req.body.windowNumber.trim()) {
        emp.windowNumber = req.body.windowNumber.trim();
      }
      if (typeof req.body?.email === 'string' && isValidEmail(req.body.email.trim())) {
        emp.email = req.body.email.trim();
      }
      if (typeof req.body?.publicVisible === 'boolean') {
        emp.publicVisible = req.body.publicVisible;
      }
    }

    saveDb();
    addAuditLog({
      actorId: req.auth!.sub,
      actorName: req.auth!.name,
      actorRole: req.auth!.role,
      action: 'EMPLOYEE_UPDATED',
      details: `Updated ${emp.name} (${emp.status}, ${emp.windowNumber}).`,
    });

    res.json({ employee: emp });
  });

  app.post('/api/personnel/employees', ...adminOrSupervisor, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const name = String(req.body?.name || '').trim();
    const position = String(req.body?.position || '').trim();
    const department = ['Records', 'Enrollment', 'Evaluation', 'Administration'].includes(req.body?.department)
      ? (req.body.department as EmployeeRecord['department'])
      : 'Records';
    const windowNumber = String(req.body?.windowNumber || 'Window 6').trim();
    const hours = String(req.body?.hours || '8:00 AM - 5:00 PM').trim();
    const email = String(req.body?.email || '').trim();

    if (name.length < 2 || position.length < 2 || !isValidEmail(email)) {
      res.status(400).json({ error: 'Provide valid employee name, position, and email.' });
      return;
    }

    const emp: EmployeeRecord = {
      id: createId('emp'),
      name,
      department,
      position,
      status: 'Available',
      hours,
      windowNumber,
      email,
      publicVisible: true,
    };
    db.employees.push(emp);
    saveDb();

    addAuditLog({
      actorId: req.auth!.sub,
      actorName: req.auth!.name,
      actorRole: req.auth!.role,
      action: 'EMPLOYEE_ADDED',
      details: `Added ${emp.name} (${emp.position}, ${emp.department}).`,
    });

    res.status(201).json({ employee: emp });
  });

  app.delete('/api/personnel/employees/:id', ...adminOrSupervisor, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const idx = db.employees.findIndex((e) => e.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    const [removed] = db.employees.splice(idx, 1);
    saveDb();

    addAuditLog({
      actorId: req.auth!.sub,
      actorName: req.auth!.name,
      actorRole: req.auth!.role,
      action: 'EMPLOYEE_REMOVED',
      details: `Removed ${removed.name} from directory.`,
    });
    res.json({ ok: true });
  });

  app.put('/api/personnel/schedule', ...personnelOnly, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const incoming = req.body?.schedule;
    if (!Array.isArray(incoming) || incoming.length === 0) {
      res.status(400).json({ error: 'Provide at least one schedule slot.' });
      return;
    }

    const sanitized: ScheduleSlot[] = incoming.map((slot: ScheduleSlot, idx: number) => ({
      id: typeof slot.id === 'string' && slot.id ? slot.id : `sch_${idx + 1}`,
      title: String(slot.title || 'Office Hours').trim(),
      titleFil: String(slot.titleFil || slot.title || 'Oras ng Opisina').trim(),
      days: String(slot.days || 'Monday - Friday').trim(),
      timeRange: String(slot.timeRange || '8:00 AM - 5:00 PM').trim(),
      startHour: Number(slot.startHour ?? 8),
      endHour: Number(slot.endHour ?? 17),
      status: ['OPEN', 'BUSY', 'ON BREAK', 'CLOSED'].includes(slot.status) ? slot.status : 'OPEN',
      notes: String(slot.notes || '').trim(),
    }));

    db.schedule = sanitized;
    saveDb();

    addAuditLog({
      actorId: req.auth!.sub,
      actorName: req.auth!.name,
      actorRole: req.auth!.role,
      action: 'SCHEDULE_UPDATED',
      details: `Updated ${sanitized.length} office schedule slots.`,
    });

    addNotification({
      targetRole: 'all',
      category: 'schedule',
      title: 'Office Schedule Updated',
      message: `Registrar operating schedule was updated by ${req.auth!.name}.`,
    });

    res.json({ schedule: db.schedule, officeStatus: computeOfficeStatus(db) });
  });

  app.post('/api/personnel/announcements', ...personnelOnly, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const title = String(req.body?.title || '').trim();
    const content = String(req.body?.content || '').trim();
    const tag = ['Important', 'Reminder', 'Information', 'Schedule Alert'].includes(req.body?.tag)
      ? (req.body.tag as Announcement['tag'])
      : 'Important';

    if (title.length < 3 || content.length < 5) {
      res.status(400).json({ error: 'Announcement title and content are required.' });
      return;
    }

    const item: Announcement = {
      id: createId('ann'),
      tag,
      title,
      titleFil: String(req.body?.titleFil || title).trim(),
      content,
      contentFil: String(req.body?.contentFil || content).trim(),
      author: req.auth!.name,
      createdAt: new Date().toISOString(),
    };

    db.announcements.unshift(item);
    saveDb();

    addAuditLog({
      actorId: req.auth!.sub,
      actorName: req.auth!.name,
      actorRole: req.auth!.role,
      action: 'ANNOUNCEMENT_PUBLISHED',
      details: `[${tag}] ${title}`,
    });

    addNotification({
      targetRole: 'all',
      category: 'announcement',
      title: `New Announcement: ${title}`,
      message: content.slice(0, 140),
    });

    res.status(201).json({ announcement: item });
  });

  app.delete('/api/personnel/announcements/:id', ...personnelOnly, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const idx = db.announcements.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Announcement not found.' });
      return;
    }
    const [removed] = db.announcements.splice(idx, 1);
    saveDb();
    addAuditLog({
      actorId: req.auth!.sub,
      actorName: req.auth!.name,
      actorRole: req.auth!.role,
      action: 'ANNOUNCEMENT_DELETED',
      details: `Removed announcement "${removed.title}".`,
    });
    res.json({ ok: true });
  });

  app.post('/api/personnel/faqs', ...personnelOnly, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const question = String(req.body?.question || '').trim();
    const answer = String(req.body?.answer || '').trim();
    const category = ['Office Hours', 'Documents', 'Enrollment', 'General'].includes(req.body?.category)
      ? (req.body.category as FaqItem['category'])
      : 'General';

    if (question.length < 5 || answer.length < 5) {
      res.status(400).json({ error: 'Provide both FAQ question and answer.' });
      return;
    }

    const faq: FaqItem = {
      id: createId('faq'),
      category,
      question,
      questionFil: String(req.body?.questionFil || question).trim(),
      answer,
      answerFil: String(req.body?.answerFil || answer).trim(),
    };
    db.faqs.unshift(faq);
    saveDb();

    addAuditLog({
      actorId: req.auth!.sub,
      actorName: req.auth!.name,
      actorRole: req.auth!.role,
      action: 'FAQ_ADDED',
      details: question,
    });
    res.status(201).json({ faq });
  });

  app.delete('/api/personnel/faqs/:id', ...personnelOnly, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const idx = db.faqs.findIndex((f) => f.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'FAQ not found.' });
      return;
    }
    db.faqs.splice(idx, 1);
    saveDb();
    res.json({ ok: true });
  });

  app.patch('/api/personnel/requests/:id', ...personnelOnly, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const docReq = db.documentRequests.find((r) => r.id === req.params.id);
    if (!docReq) {
      res.status(404).json({ error: 'Document request not found.' });
      return;
    }

    const validStatuses: DocumentRequestStatus[] = [
      'Pending',
      'Processing',
      'Ready for Pickup',
      'Completed',
      'Action Required',
    ];
    if (req.body?.status && validStatuses.includes(req.body.status)) {
      docReq.status = req.body.status;
    }
    if (typeof req.body?.remarks === 'string') {
      docReq.remarks = req.body.remarks.trim();
    }
    docReq.updatedAt = new Date().toISOString();
    saveDb();

    addAuditLog({
      actorId: req.auth!.sub,
      actorName: req.auth!.name,
      actorRole: req.auth!.role,
      action: 'DOCUMENT_REQUEST_UPDATED',
      details: `${docReq.id} (${docReq.documentType} for ${docReq.studentName}) → ${docReq.status}`,
    });

    const studentUser = db.users.find(
      (u) => u.identifier === docReq.studentId || u.email === docReq.studentEmail
    );
    addNotification({
      targetRole: 'student',
      targetUserId: studentUser?.id,
      category: 'document',
      title: `Request Update: ${docReq.documentType}`,
      message: `Status changed to ${docReq.status}. ${docReq.remarks}`,
    });

    res.json({ request: docReq });
  });

  app.post('/api/personnel/calendar', ...personnelOnly, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const date = String(req.body?.date || '').trim();
    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim();
    const type = ['holiday', 'deadline', 'enrollment', 'office'].includes(req.body?.type)
      ? (req.body.type as CalendarEvent['type'])
      : 'office';

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || title.length < 3) {
      res.status(400).json({ error: 'Valid YYYY-MM-DD date and title are required.' });
      return;
    }

    const ev: CalendarEvent = {
      id: createId('cal'),
      date,
      title,
      titleFil: String(req.body?.titleFil || title).trim(),
      type,
      description,
    };
    db.calendarEvents.push(ev);
    saveDb();

    addAuditLog({
      actorId: req.auth!.sub,
      actorName: req.auth!.name,
      actorRole: req.auth!.role,
      action: 'CALENDAR_EVENT_ADDED',
      details: `${date}: ${title} (${type})`,
    });

    if (type === 'holiday') {
      addNotification({
        targetRole: 'all',
        category: 'schedule',
        title: `Upcoming Closure: ${title}`,
        message: `Scheduled on ${date}. ${description}`,
      });
    }

    res.status(201).json({ event: ev });
  });

  app.delete('/api/personnel/calendar/:id', ...personnelOnly, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const idx = db.calendarEvents.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Calendar event not found.' });
      return;
    }
    db.calendarEvents.splice(idx, 1);
    saveDb();
    res.json({ ok: true });
  });

  app.post('/api/personnel/accounts', ...adminOnly, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const identifier = String(req.body?.identifier || '').trim();
    const password = String(req.body?.password || '');
    const role: UserRole =
      req.body?.role === 'admin' || req.body?.role === 'supervisor' ? req.body.role : 'staff';
    const rawDept = String(req.body?.department || 'Records').trim();
    const department: EmployeeRecord['department'] = ['Records', 'Enrollment', 'Evaluation', 'Administration'].includes(rawDept)
      ? (rawDept as EmployeeRecord['department'])
      : 'Records';
    const positionInput = String(req.body?.position || '').trim();
    const defaultPosition =
      role === 'admin' ? 'Registrar Administrator' : role === 'supervisor' ? 'Registrar Supervisor' : 'Registrar Staff';
    const position = positionInput || defaultPosition;
    const windowInput = String(req.body?.windowNumber || '').trim();
    const windowNumber = windowInput || `Window ${db.employees.length + 1}`;
    const hours = String(req.body?.hours || '8:00 AM - 5:00 PM').trim();

    if (name.length < 2 || !isValidEmail(email) || identifier.length < 3 || password.length < 6) {
      res.status(400).json({ error: 'Valid name, personnel ID, official email, and password (min 6 chars) required.' });
      return;
    }

    if (db.users.some((u) => u.email.toLowerCase() === email || u.identifier.toLowerCase() === identifier.toLowerCase())) {
      res.status(409).json({ error: 'Personnel ID or email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const staffUser: StoredUser = {
      id: createId('usr'),
      identifier,
      email,
      name,
      role,
      department,
      language: 'en',
      accessibility: { ...DEFAULT_ACCESSIBILITY },
      quests: { ...DEFAULT_QUESTS, completedProfile: true },
      passwordHash: hashPassword(password),
      knownDevices: [],
      createdAt: now,
    };
    db.users.push(staffUser);

    let syncedEmployee: EmployeeRecord | undefined = db.employees.find(
      (e) => e.email.toLowerCase() === email
    );
    if (!syncedEmployee) {
      syncedEmployee = {
        id: createId('emp'),
        name,
        department,
        position,
        status: 'Available',
        hours,
        windowNumber,
        email,
        publicVisible: true,
      };
      db.employees.push(syncedEmployee);
    } else {
      syncedEmployee.publicVisible = true;
    }

    saveDb();

    addAuditLog({
      actorId: req.auth!.sub,
      actorName: req.auth!.name,
      actorRole: req.auth!.role,
      action: 'PERSONNEL_ACCOUNT_CREATED',
      details: `Provisioned ${role} account for ${name} (${email}) and added to public directory (${windowNumber}).`,
    });

    res.status(201).json({ account: toPublicUser(staffUser), employee: syncedEmployee });
  });

  // ==========================================
  // SYSTEM DOCUMENTATION DOWNLOADS (PDF / DOCX)
  // ==========================================
  app.get('/Queuely_System_Guide_and_Features.pdf', (_req: Request, res: Response) => {
    const filePath = path.resolve(process.cwd(), 'public', 'Queuely_System_Guide_and_Features.pdf');
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Guide PDF not found.');
      return;
    }
    res.type('application/pdf');
    res.sendFile(filePath);
  });

  app.get('/Queuely_System_Guide_and_Features.docx', (_req: Request, res: Response) => {
    const filePath = path.resolve(process.cwd(), 'public', 'Queuely_System_Guide_and_Features.docx');
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Guide DOCX not found.');
      return;
    }
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="Queuely_System_Guide_and_Features.docx"'
    );
    res.sendFile(filePath);
  });

  app.get('/Queuely_Users_and_Where_Used.docx', (_req: Request, res: Response) => {
    const filePath = path.resolve(process.cwd(), 'public', 'Queuely_Users_and_Where_Used.docx');
    if (!fs.existsSync(filePath)) {
      res.status(404).send('Document not found.');
      return;
    }
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="Queuely_Users_and_Where_Used.docx"'
    );
    res.sendFile(filePath);
  });

  // ==========================================
  // VITE / STATIC SERVING
  // ==========================================
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Queuely Registrar Buddy server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Queuely server:', err);
  process.exit(1);
});
