import React, { useState } from 'react';
import {
  Activity,
  BellPlus,
  CalendarPlus,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  HelpCircle,
  Lock,
  MailCheck,
  MessageSquare,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  DocumentRequestStatus,
  EmployeeAvailability,
  EmployeeRecord,
  OfficeStatusType,
  PublicUser,
  ScheduleSlot,
  UserRole,
} from '../../shared/types';
import { api, type PersonnelOverviewData } from '../api';
import { QueuelyMascot } from './QueuelyMascot';

export type PersonnelTab = 'ops' | 'requests' | 'content' | 'security';

interface PersonnelDashboardProps {
  activeTab: PersonnelTab;
  user: PublicUser;
  overview: PersonnelOverviewData;
  onRefresh: () => Promise<void>;
  onNotifyToast: (msg: string) => void;
}

export const PersonnelDashboard: React.FC<PersonnelDashboardProps> = ({
  activeTab,
  user,
  overview,
  onRefresh,
  onNotifyToast,
}) => {
  // Office status controls
  const [statusMode, setStatusMode] = useState<'auto' | 'manual'>(overview.officeConfig.mode);
  const [manualStatus, setManualStatus] = useState<OfficeStatusType>(overview.officeConfig.manualStatus);
  const [manualReason, setManualReason] = useState(overview.officeConfig.manualReason);
  const [savingStatus, setSavingStatus] = useState(false);

  // Add Employee form (Admin/Supervisor)
  const [newEmpName, setNewEmpName] = useState('');
  const [newEmpPos, setNewEmpPos] = useState('');
  const [newEmpDept, setNewEmpDept] = useState<EmployeeRecord['department']>('Records');
  const [newEmpWindow, setNewEmpWindow] = useState('Window 6');
  const [newEmpEmail, setNewEmpEmail] = useState('');

  // Announcement form
  const [annTag, setAnnTag] = useState<'Important' | 'Reminder' | 'Information' | 'Schedule Alert'>('Important');
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');

  // FAQ form
  const [faqCat, setFaqCat] = useState<'Office Hours' | 'Documents' | 'Enrollment' | 'General'>('General');
  const [faqQ, setFaqQ] = useState('');
  const [faqA, setFaqA] = useState('');

  // Calendar event form
  const [calDate, setCalDate] = useState(new Date().toISOString().slice(0, 10));
  const [calTitle, setCalTitle] = useState('');
  const [calType, setCalType] = useState<'holiday' | 'deadline' | 'enrollment' | 'office'>('deadline');
  const [calDesc, setCalDesc] = useState('');

  // Schedule editor local state
  const [scheduleDraft, setScheduleDraft] = useState<ScheduleSlot[]>(overview.schedule);

  // Provision Personnel Account (Admin only)
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffId, setStaffId] = useState('');
  const [staffRole, setStaffRole] = useState<UserRole>('staff');
  const [staffDept, setStaffDept] = useState<EmployeeRecord['department']>('Records');
  const [staffPos, setStaffPos] = useState('');
  const [staffWindow, setStaffWindow] = useState('');
  const [staffPass, setStaffPass] = useState('');

  // Email HTML preview modal
  const [previewHtml, setPreviewHtml] = useState<{ subject: string; html: string } | null>(null);

  // Request remarks drafts
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});

  const pendingCount = overview.documentRequests.filter(
    (r) => r.status === 'Pending' || r.status === 'Processing'
  ).length;
  const availEmpCount = overview.employees.filter((e) => e.status === 'Available').length;

  const handleSaveOfficeStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStatus(true);
    try {
      await api.updateOfficeStatus({
        mode: statusMode,
        manualStatus,
        manualReason,
      });
      await onRefresh();
      onNotifyToast('Office availability status updated.');
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setSavingStatus(false);
    }
  };

  const handleUpdateEmpStatus = async (empId: string, status: EmployeeAvailability) => {
    try {
      await api.updateEmployee(empId, { status });
      await onRefresh();
      onNotifyToast('Employee availability updated.');
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed to update employee.');
    }
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.addEmployee({
        name: newEmpName,
        position: newEmpPos,
        department: newEmpDept,
        windowNumber: newEmpWindow,
        hours: '8:00 AM - 5:00 PM',
        email: newEmpEmail,
      });
      setNewEmpName('');
      setNewEmpPos('');
      setNewEmpEmail('');
      await onRefresh();
      onNotifyToast('Employee added to Registrar Directory.');
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed to add employee.');
    }
  };

  const handleDeleteEmployee = async (id: string) => {
    try {
      await api.deleteEmployee(id);
      await onRefresh();
      onNotifyToast('Employee removed from directory.');
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Could not remove employee.');
    }
  };

  const handleUpdateRequest = async (id: string, status: DocumentRequestStatus, fallbackRemarks: string) => {
    try {
      const remarks = remarksMap[id] ?? fallbackRemarks;
      await api.updateDocumentRequest(id, { status, remarks });
      await onRefresh();
      onNotifyToast(`Request ${id} updated to ${status}. Student notified.`);
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed to update request.');
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.publishAnnouncement({
        tag: annTag,
        title: annTitle,
        content: annContent,
      });
      setAnnTitle('');
      setAnnContent('');
      await onRefresh();
      onNotifyToast('Announcement published and pushed to notifications.');
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed to publish announcement.');
    }
  };

  const handleAddFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.addFaq({
        category: faqCat,
        question: faqQ,
        answer: faqA,
      });
      setFaqQ('');
      setFaqA('');
      await onRefresh();
      onNotifyToast('FAQ added.');
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed to add FAQ.');
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.updateSchedule(scheduleDraft);
      await onRefresh();
      onNotifyToast('Office schedule updated.');
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed to save schedule.');
    }
  };

  const handleAddCalendarEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.addCalendarEvent({
        date: calDate,
        title: calTitle,
        titleFil: calTitle,
        type: calType,
        description: calDesc,
      });
      setCalTitle('');
      setCalDesc('');
      await onRefresh();
      onNotifyToast('Calendar event added.');
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed to add event.');
    }
  };

  const handleCreateStaffAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createPersonnelAccount({
        name: staffName,
        email: staffEmail,
        identifier: staffId,
        password: staffPass,
        role: staffRole,
        department: staffDept,
        position: staffPos.trim() || undefined,
        windowNumber: staffWindow.trim() || undefined,
      });
      setStaffName('');
      setStaffEmail('');
      setStaffId('');
      setStaffPos('');
      setStaffWindow('');
      setStaffPass('');
      await onRefresh();
      onNotifyToast('Personnel account created and added to Student Employee Directory.');
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed to create personnel account.');
    }
  };

  return (
    <div className="space-y-6">
      {/* PERSONNEL OPERATIONS OVERVIEW */}
      {activeTab === 'ops' && (
        <>
          <div className="rounded-3xl bg-gradient-to-br from-[#0e2454] via-[#1746a2] to-[#f47721]/90 text-white p-6 sm:p-8 shadow-xl">
            <div className="grid md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-8 space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#ffb16f]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {user.role.toUpperCase()} PORTAL · {user.department || 'Registrar Office'}
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-display font-extrabold">
                  Registrar Command Center — {user.name}
                </h2>
                <p className="text-sm text-blue-100/90 max-w-xl">
                  Manage real-time office availability, counter staff assignments, schedules, student document requests, and security notifications.
                </p>
              </div>
              <div className="md:col-span-4 flex justify-center md:justify-end">
                <QueuelyMascot
                  mood="happy"
                  size="md"
                  speechBubble={`Role: ${user.role.toUpperCase()}`}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-5 hc-surface">
              <div className="text-xs font-semibold text-slate-500">Live Office Status</div>
              <div className="mt-2 text-2xl font-display font-extrabold text-[#1746a2] dark:text-[#ffb16f]">
                {overview.officeStatus.status}
              </div>
              <p className="mt-1 text-xs text-slate-500">{overview.officeStatus.mode.toUpperCase()} mode</p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-5 hc-surface">
              <div className="text-xs font-semibold text-slate-500">Available Staff</div>
              <div className="mt-2 text-2xl font-display font-extrabold font-mono-num">
                {availEmpCount} / {overview.employees.length}
              </div>
              <p className="mt-1 text-xs text-slate-500">Counters staffed</p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-5 hc-surface">
              <div className="text-xs font-semibold text-slate-500">Active Document Queue</div>
              <div className="mt-2 text-2xl font-display font-extrabold font-mono-num text-[#f47721]">
                {pendingCount}
              </div>
              <p className="mt-1 text-xs text-slate-500">Pending or processing</p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-5 hc-surface">
              <div className="text-xs font-semibold text-slate-500">Security Emails Sent</div>
              <div className="mt-2 text-2xl font-display font-extrabold font-mono-num">
                {overview.emailLogs.length}
              </div>
              <p className="mt-1 text-xs text-slate-500">Login alerts dispatched</p>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* Office Availability Control */}
            <form
              onSubmit={handleSaveOfficeStatus}
              className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 space-y-4 hc-surface"
            >
              <h3 className="font-display font-bold text-lg text-[#1746a2] dark:text-white">
                Manage Office Availability
              </h3>

              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-[#132141]">
                <button
                  type="button"
                  onClick={() => setStatusMode('auto')}
                  className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                    statusMode === 'auto' ? 'bg-[#1746a2] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Auto Schedule
                </button>
                <button
                  type="button"
                  onClick={() => setStatusMode('manual')}
                  className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                    statusMode === 'manual' ? 'bg-[#f47721] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Manual Override
                </button>
              </div>

              {statusMode === 'manual' && (
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Override Status</label>
                  <select
                    value={manualStatus}
                    onChange={(e) => setManualStatus(e.target.value as OfficeStatusType)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm"
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="BUSY">BUSY</option>
                    <option value="ON BREAK">ON BREAK</option>
                    <option value="CLOSED">CLOSED</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1.5">Public Status Note / Reason</label>
                <input
                  type="text"
                  value={manualReason}
                  onChange={(e) => setManualReason(e.target.value)}
                  placeholder="e.g. Faculty meeting until 2:00 PM"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={savingStatus}
                className="w-full py-3 rounded-xl bg-[#1746a2] hover:bg-[#123882] text-white font-display font-bold text-sm cursor-pointer"
              >
                {savingStatus ? 'Saving...' : 'Apply Office Status'}
              </button>
            </form>

            {/* Employee Availability & Directory Management */}
            <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 hc-surface">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-display font-bold text-lg text-[#1746a2] dark:text-white">
                    Registrar Staff Status &amp; Directory
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Update live staff availability{overview.permissions.canManageDirectory ? ' or add/remove staff' : ''}.
                  </p>
                </div>
                <Users className="w-5 h-5 text-[#f47721]" />
              </div>

              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {overview.employees.map((emp) => (
                  <div
                    key={emp.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#13203d] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-display font-bold text-sm text-slate-900 dark:text-white">
                        {emp.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {emp.position} · {emp.department} · {emp.windowNumber}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Availability for ${emp.name}`}
                        value={emp.status}
                        onChange={(e) =>
                          handleUpdateEmpStatus(emp.id, e.target.value as EmployeeAvailability)
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0f1a33] text-xs font-semibold"
                      >
                        <option value="Available">Available</option>
                        <option value="Busy">Busy</option>
                        <option value="On Break">On Break</option>
                        <option value="Offline">Offline</option>
                      </select>

                      {overview.permissions.canManageDirectory && (
                        <button
                          type="button"
                          onClick={() => handleDeleteEmployee(emp.id)}
                          aria-label={`Remove ${emp.name}`}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {overview.permissions.canManageDirectory && (
                <form
                  onSubmit={handleAddEmployee}
                  className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 grid sm:grid-cols-3 gap-2.5"
                >
                  <input
                    type="text"
                    required
                    value={newEmpName}
                    onChange={(e) => setNewEmpName(e.target.value)}
                    placeholder="Full Name"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={newEmpPos}
                    onChange={(e) => setNewEmpPos(e.target.value)}
                    placeholder="Position"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs"
                  />
                  <input
                    type="email"
                    required
                    value={newEmpEmail}
                    onChange={(e) => setNewEmpEmail(e.target.value)}
                    placeholder="Official Email"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs"
                  />
                  <select
                    value={newEmpDept}
                    onChange={(e) => setNewEmpDept(e.target.value as EmployeeRecord['department'])}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs"
                  >
                    <option value="Records">Records</option>
                    <option value="Enrollment">Enrollment</option>
                    <option value="Evaluation">Evaluation</option>
                    <option value="Administration">Administration</option>
                  </select>
                  <input
                    type="text"
                    value={newEmpWindow}
                    onChange={(e) => setNewEmpWindow(e.target.value)}
                    placeholder="Window #"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-xl bg-[#f47721] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Staff</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </>
      )}

      {/* DOCUMENT REQUESTS QUEUE */}
      {activeTab === 'requests' && (
        <div className="rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 hc-surface">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-display font-bold text-xl text-[#1746a2] dark:text-white">
                Incoming Student Document Requests
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Updating a request status automatically dispatches a notification to the student.
              </p>
            </div>
            <FileCheck2 className="w-6 h-6 text-[#f47721]" />
          </div>

          <div className="space-y-3">
            {overview.documentRequests.map((req) => (
              <div
                key={req.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#13203d] grid md:grid-cols-12 gap-4 items-center"
              >
                <div className="md:col-span-5">
                  <div className="text-[11px] font-mono-num text-slate-400">
                    {req.id} · {req.studentId}
                  </div>
                  <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                    {req.documentType} ({req.copies}x)
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    {req.studentName} ({req.studentEmail}) — Purpose: {req.purpose}
                  </p>
                </div>

                <div className="md:col-span-4">
                  <input
                    type="text"
                    value={remarksMap[req.id] ?? req.remarks}
                    onChange={(e) => setRemarksMap((prev) => ({ ...prev, [req.id]: e.target.value }))}
                    placeholder="Officer remarks / window pickup note"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0f1a33] text-xs"
                  />
                </div>

                <div className="md:col-span-3 flex items-center gap-2 justify-end">
                  <select
                    aria-label={`Status for ${req.id}`}
                    value={req.status}
                    onChange={(e) =>
                      handleUpdateRequest(req.id, e.target.value as DocumentRequestStatus, req.remarks)
                    }
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0f1a33] text-xs font-bold"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Processing">Processing</option>
                    <option value="Ready for Pickup">Ready for Pickup</option>
                    <option value="Completed">Completed</option>
                    <option value="Action Required">Action Required</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CONTENT, SCHEDULE, FAQS, CALENDAR */}
      {activeTab === 'content' && (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Publish Announcements */}
          <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 space-y-4 hc-surface">
            <div className="flex items-center gap-2">
              <BellPlus className="w-5 h-5 text-[#f47721]" />
              <h3 className="font-display font-bold text-lg text-[#1746a2] dark:text-white">
                Manage Announcements
              </h3>
            </div>

            <form onSubmit={handlePublishAnnouncement} className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={annTag}
                  onChange={(e) => setAnnTag(e.target.value as typeof annTag)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs font-semibold"
                >
                  <option>Important</option>
                  <option>Reminder</option>
                  <option>Information</option>
                  <option>Schedule Alert</option>
                </select>
                <input
                  type="text"
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement title"
                  className="col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs"
                />
              </div>
              <textarea
                required
                rows={2}
                value={annContent}
                onChange={(e) => setAnnContent(e.target.value)}
                placeholder="Write announcement details..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#f47721] text-white text-xs font-bold cursor-pointer"
              >
                Publish Announcement
              </button>
            </form>

            <div className="space-y-2 max-h-56 overflow-y-auto pt-2 border-t border-slate-200 dark:border-slate-800">
              {overview.announcements.map((a) => (
                <div
                  key={a.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#13203d] flex items-start justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-[#f47721]">{a.tag}</span> ·{' '}
                    <strong className="text-slate-900 dark:text-white">{a.title}</strong>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">{a.content}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteAnnouncement(a.id);
                      await onRefresh();
                      onNotifyToast('Announcement deleted.');
                    }}
                    aria-label="Delete announcement"
                    className="p-1 text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Manage FAQs */}
          <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 space-y-4 hc-surface">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-[#1746a2] dark:text-sky-300" />
              <h3 className="font-display font-bold text-lg text-[#1746a2] dark:text-white">
                Manage Smart FAQs
              </h3>
            </div>

            <form onSubmit={handleAddFaq} className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={faqCat}
                  onChange={(e) => setFaqCat(e.target.value as typeof faqCat)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs font-semibold"
                >
                  <option>General</option>
                  <option>Office Hours</option>
                  <option>Documents</option>
                  <option>Enrollment</option>
                </select>
                <input
                  type="text"
                  required
                  value={faqQ}
                  onChange={(e) => setFaqQ(e.target.value)}
                  placeholder="Question"
                  className="col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs"
                />
              </div>
              <textarea
                required
                rows={2}
                value={faqA}
                onChange={(e) => setFaqA(e.target.value)}
                placeholder="Official registrar answer..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#1746a2] text-white text-xs font-bold cursor-pointer"
              >
                Add FAQ Entry
              </button>
            </form>

            <div className="space-y-2 max-h-56 overflow-y-auto pt-2 border-t border-slate-200 dark:border-slate-800">
              {overview.faqs.map((f) => (
                <div
                  key={f.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#13203d] flex items-start justify-between gap-2 text-xs"
                >
                  <div>
                    <strong className="text-slate-900 dark:text-white">{f.question}</strong>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">{f.answer}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteFaq(f.id);
                      await onRefresh();
                      onNotifyToast('FAQ removed.');
                    }}
                    aria-label="Delete FAQ"
                    className="p-1 text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Office Schedule Editor */}
          <form
            onSubmit={handleSaveSchedule}
            className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 space-y-4 hc-surface"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#1746a2] dark:text-white">
                Update Office Schedules
              </h3>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#1746a2] text-white text-xs font-bold cursor-pointer"
              >
                Save Schedule
              </button>
            </div>
            <div className="space-y-3">
              {scheduleDraft.map((slot, index) => (
                <div
                  key={slot.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#13203d] grid sm:grid-cols-4 gap-2"
                >
                  <input
                    type="text"
                    value={slot.title}
                    onChange={(e) => {
                      const next = [...scheduleDraft];
                      next[index] = { ...slot, title: e.target.value };
                      setScheduleDraft(next);
                    }}
                    className="sm:col-span-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0f1a33] text-xs font-semibold"
                  />
                  <input
                    type="text"
                    value={slot.timeRange}
                    onChange={(e) => {
                      const next = [...scheduleDraft];
                      next[index] = { ...slot, timeRange: e.target.value };
                      setScheduleDraft(next);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0f1a33] text-xs font-mono-num"
                  />
                  <select
                    value={slot.status}
                    onChange={(e) => {
                      const next = [...scheduleDraft];
                      next[index] = { ...slot, status: e.target.value as OfficeStatusType };
                      setScheduleDraft(next);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0f1a33] text-xs font-bold"
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="ON BREAK">ON BREAK</option>
                    <option value="BUSY">BUSY</option>
                    <option value="CLOSED">CLOSED</option>
                  </select>
                </div>
              ))}
            </div>
          </form>

          {/* Calendar Event Manager */}
          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 space-y-4 hc-surface">
            <div className="flex items-center gap-2">
              <CalendarPlus className="w-5 h-5 text-[#f47721]" />
              <h3 className="font-display font-bold text-lg text-[#1746a2] dark:text-white">
                Calendar Holidays &amp; Deadlines
              </h3>
            </div>

            <form onSubmit={handleAddCalendarEvent} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  required
                  value={calDate}
                  onChange={(e) => setCalDate(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs font-mono-num"
                />
                <select
                  value={calType}
                  onChange={(e) => setCalType(e.target.value as typeof calType)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs"
                >
                  <option value="deadline">Deadline</option>
                  <option value="holiday">Holiday (Closes Office)</option>
                  <option value="enrollment">Enrollment</option>
                  <option value="office">Office Event</option>
                </select>
              </div>
              <input
                type="text"
                required
                value={calTitle}
                onChange={(e) => setCalTitle(e.target.value)}
                placeholder="Event title"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs"
              />
              <input
                type="text"
                value={calDesc}
                onChange={(e) => setCalDesc(e.target.value)}
                placeholder="Short description"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-[#f47721] text-white text-xs font-bold cursor-pointer"
              >
                Add to Calendar
              </button>
            </form>

            <div className="space-y-2 max-h-44 overflow-y-auto pt-2 border-t border-slate-200 dark:border-slate-800">
              {overview.calendarEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#13203d] flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-mono-num font-bold text-[#1746a2] dark:text-sky-300">
                      {ev.date}
                    </span>{' '}
                    — <span>{ev.title}</span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteCalendarEvent(ev.id);
                      await onRefresh();
                      onNotifyToast('Calendar event removed.');
                    }}
                    aria-label="Remove event"
                    className="p-1 text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECURITY, EMAIL CONFIRMATIONS, AI TRANSCRIPTS & RBAC */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Dispatched Security Emails */}
            <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 hc-surface">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-display font-bold text-lg text-[#1746a2] dark:text-white flex items-center gap-2">
                    <MailCheck className="w-5 h-5 text-[#f47721]" />
                    <span>Personnel Login Security Emails</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Real Nodemailer dispatches triggered automatically on every personnel login.
                  </p>
                </div>
              </div>

              <div className="space-y-3 max-h-80 overflow-y-auto">
                {overview.emailLogs.length === 0 ? (
                  <p className="text-xs text-slate-500">No security emails recorded yet.</p>
                ) : (
                  overview.emailLogs.map((mail) => (
                    <div
                      key={mail.id}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#13203d] flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-bold text-slate-900 dark:text-white">{mail.recipientName}</span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-500 dark:text-slate-400 truncate">{mail.recipientEmail}</span>
                        </div>
                        <div className="text-xs font-medium text-[#1746a2] dark:text-sky-300 mt-0.5">
                          {mail.subject}
                        </div>
                        <div className="text-[11px] font-mono-num text-slate-400 mt-1">
                          {new Date(mail.sentAt).toLocaleString()} · Transport: {mail.transportMode}
                          {mail.unfamiliarDevice ? ' · NEW DEVICE ALERT' : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewHtml({ subject: mail.subject, html: mail.htmlBody })}
                          className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#172647] border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                        >
                          View Email
                        </button>
                        {mail.previewUrl && (
                          <a
                            href={mail.previewUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-[#f47721] text-white text-xs font-bold inline-flex items-center gap-1"
                          >
                            <span>Ethereal</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Login History */}
            <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 hc-surface">
              <div className="flex items-center gap-2 mb-4">
                <Lock className="w-5 h-5 text-[#1746a2] dark:text-sky-300" />
                <h3 className="font-display font-bold text-lg text-[#1746a2] dark:text-white">
                  Recent Login History
                </h3>
              </div>

              <div className="space-y-2.5 max-h-80 overflow-y-auto">
                {overview.loginHistory.slice(0, 15).map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#13203d] text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-slate-900 dark:text-white">{item.userName}</strong>
                      <span
                        className={`font-bold ${
                          item.unfamiliarDevice ? 'text-[#f47721]' : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {item.unfamiliarDevice ? 'New Device' : 'Verified'}
                      </span>
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.portal.toUpperCase()} ({item.role}) · {item.deviceLabel}
                    </div>
                    <div className="text-[11px] font-mono-num text-slate-400 mt-0.5">
                      {new Date(item.timestamp).toLocaleString()} · IP {item.ipAddress}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* Student Chatbot Transcripts (Admin / Supervisor only) */}
            <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 hc-surface">
              <div className="flex items-center gap-2 mb-4">
                <MessageSquare className="w-5 h-5 text-[#f47721]" />
                <h3 className="font-display font-bold text-lg text-[#1746a2] dark:text-white">
                  AI Student Inquiries
                </h3>
              </div>

              {!overview.permissions.canViewInquiries ? (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>Viewing student AI conversations requires Supervisor or Administrator permissions.</span>
                </div>
              ) : overview.chatTranscripts.length === 0 ? (
                <p className="text-xs text-slate-500">No student AI chatbot sessions recorded yet.</p>
              ) : (
                <div className="space-y-3 max-h-72 overflow-y-auto">
                  {overview.chatTranscripts.map((t) => (
                    <div
                      key={t.id}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#13203d] text-xs"
                    >
                      <div className="flex justify-between font-bold text-slate-900 dark:text-white">
                        <span>{t.userName}</span>
                        <span className="font-mono-num text-slate-400">{t.messageCount} msgs</span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 mt-1">Latest: "{t.lastMessage}"</p>
                      <div className="text-[11px] font-mono-num text-slate-400 mt-1">
                        {new Date(t.updatedAt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Activity Audit Logs */}
            <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 hc-surface">
              <div className="flex items-center gap-2 mb-4">
                <Activity className="w-5 h-5 text-[#1746a2] dark:text-sky-300" />
                <h3 className="font-display font-bold text-lg text-[#1746a2] dark:text-white">
                  System Activity Audit Logs
                </h3>
              </div>

              {!overview.permissions.canViewSecurityLogs ? (
                <p className="text-xs text-slate-500">Audit logs are restricted to Supervisors and Admins.</p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {overview.auditLogs.slice(0, 20).map((log) => (
                    <div
                      key={log.id}
                      className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#13203d] text-xs"
                    >
                      <div className="flex justify-between gap-2">
                        <span className="font-bold text-[#1746a2] dark:text-sky-300">{log.action}</span>
                        <span className="font-mono-num text-[11px] text-slate-400">
                          {new Date(log.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                        {log.actorName} ({log.actorRole}): {log.details}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Admin-only: Provision Personnel Staff Account */}
          {overview.permissions.canManageStaffAccounts && (
            <div className="rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 hc-surface">
              <div className="flex items-center gap-2 mb-4">
                <UserPlus className="w-5 h-5 text-[#f47721]" />
                <div>
                  <h3 className="font-display font-bold text-lg text-[#1746a2] dark:text-white">
                    Admin: Provision Registrar Personnel Account
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Create role-scoped accounts for Registrar Staff, Supervisors, or Administrators. Automatically adds them to the Student Employee Directory.
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreateStaffAccount} className="grid sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="Full Name"
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm"
                />
                <input
                  type="text"
                  required
                  value={staffId}
                  onChange={(e) => setStaffId(e.target.value)}
                  placeholder="Personnel ID (e.g. REG-STAFF-02)"
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm font-mono-num"
                />
                <input
                  type="email"
                  required
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="Official School Email"
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm"
                />
                <select
                  value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value as UserRole)}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm"
                >
                  <option value="staff">Registrar Staff</option>
                  <option value="supervisor">Supervisor</option>
                  <option value="admin">Administrator</option>
                </select>
                <select
                  value={staffDept}
                  onChange={(e) => setStaffDept(e.target.value as EmployeeRecord['department'])}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm"
                >
                  <option value="Records">Records</option>
                  <option value="Enrollment">Enrollment</option>
                  <option value="Evaluation">Evaluation</option>
                  <option value="Administration">Administration</option>
                </select>
                <input
                  type="text"
                  value={staffPos}
                  onChange={(e) => setStaffPos(e.target.value)}
                  placeholder="Position (optional, e.g. Records Clerk)"
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm"
                />
                <input
                  type="text"
                  value={staffWindow}
                  onChange={(e) => setStaffWindow(e.target.value)}
                  placeholder="Window # (optional, e.g. Window 7)"
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={staffPass}
                  onChange={(e) => setStaffPass(e.target.value)}
                  placeholder="Initial Password (min 6 chars)"
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm"
                />
                <button
                  type="submit"
                  className="py-2.5 px-4 rounded-xl bg-[#f47721] hover:bg-[#e16714] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Create Personnel Account</span>
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* Email HTML Preview Modal (safe sandboxed iframe srcDoc) */}
      {previewHtml && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Security email preview"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                {previewHtml.subject}
              </div>
              <button
                type="button"
                onClick={() => setPreviewHtml(null)}
                className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
            <iframe
              title="Email Preview"
              sandbox=""
              srcDoc={previewHtml.html}
              className="w-full h-[440px] bg-slate-100 border-0"
            />
          </div>
        </div>
      )}
    </div>
  );
};
