import React, { useMemo, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  HelpCircle,
  Mail,
  MapPin,
  MessageSquareHeart,
  Mic,
  RefreshCw,
  Search,
  Send,
  Star,
  Users,
  X,
} from 'lucide-react';
import type {
  DocumentRequest,
  EmployeeRecord,
  LanguageCode,
  PublicPortalData,
  PublicUser,
  QuestProgress,
} from '../../shared/types';
import { api } from '../api';
import { t } from '../i18n';
import { QueuelyMascot } from './QueuelyMascot';
import { VoiceAssistant } from './VoiceAssistant';

export type StudentTab =
  | 'dashboard'
  | 'voice'
  | 'employees'
  | 'availability'
  | 'schedule'
  | 'documents'
  | 'faqs'
  | 'announcements'
  | 'feedback';

interface StudentDashboardProps {
  activeTab: StudentTab;
  onSelectTab: (tab: StudentTab) => void;
  user: PublicUser;
  portalData: PublicPortalData;
  requests: DocumentRequest[];
  language: LanguageCode;
  onRefreshPortal?: () => Promise<void>;
  onRefreshRequests: () => Promise<void>;
  onUpdateQuests: (patch: Partial<QuestProgress>) => void;
  onNotifyToast: (msg: string) => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  activeTab,
  onSelectTab,
  user,
  portalData,
  requests,
  language,
  onRefreshPortal,
  onRefreshRequests,
  onUpdateQuests,
  onNotifyToast,
}) => {
  // Employee Directory filters
  const [empSearch, setEmpSearch] = useState('');
  const [empDept, setEmpDept] = useState<string>('all');
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeRecord | null>(null);

  // Document Request form
  const [reqDocType, setReqDocType] = useState(
    portalData.documentGuides[0]?.name || 'Transcript of Records (TOR)'
  );
  const [reqCopies, setReqCopies] = useState(1);
  const [reqPurpose, setReqPurpose] = useState('');
  const [submittingReq, setSubmittingReq] = useState(false);

  // FAQ filters
  const [faqQuery, setFaqQuery] = useState('');
  const [faqCat, setFaqCat] = useState<string>('all');
  const [openFaqId, setOpenFaqId] = useState<string | null>(portalData.faqs[0]?.id || null);

  // Calendar month navigation
  const [calCursor, setCalCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedCalDate, setSelectedCalDate] = useState<string>(new Date().toISOString().slice(0, 10));

  // Feedback form
  const [fbRating, setFbRating] = useState(5);
  const [fbCategory, setFbCategory] = useState('AI Voice Assistant');
  const [fbComment, setFbComment] = useState('');
  const [submittingFb, setSubmittingFb] = useState(false);

  const availableStaffCount = portalData.employees.filter((e) => e.status === 'Available').length;

  const questItems = [
    { key: 'completedProfile' as const, label: 'Profile Ready', done: user.quests.completedProfile },
    { key: 'checkedOfficeStatus' as const, label: 'Checked Office Hours', done: user.quests.checkedOfficeStatus },
    { key: 'readAnnouncements' as const, label: 'Read Announcements', done: user.quests.readAnnouncements },
    { key: 'exploredDocumentGuide' as const, label: 'Explored Document Guide', done: user.quests.exploredDocumentGuide },
    { key: 'usedVoiceAssistant' as const, label: 'Tried AI Voice Buddy', done: user.quests.usedVoiceAssistant },
    { key: 'submittedFeedback' as const, label: 'Shared Feedback', done: user.quests.submittedFeedback },
  ];
  const unlockedCount = questItems.filter((q) => q.done).length;

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    return portalData.employees.filter((emp) => {
      const matchDept = empDept === 'all' || emp.department === empDept;
      const matchQ =
        !q ||
        emp.name.toLowerCase().includes(q) ||
        emp.position.toLowerCase().includes(q) ||
        emp.windowNumber.toLowerCase().includes(q);
      return matchDept && matchQ;
    });
  }, [portalData.employees, empSearch, empDept]);

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    return portalData.faqs.filter((f) => {
      const matchCat = faqCat === 'all' || f.category === faqCat;
      const text = `${f.question} ${f.questionFil} ${f.answer} ${f.answerFil}`.toLowerCase();
      return matchCat && (!q || text.includes(q));
    });
  }, [portalData.faqs, faqQuery, faqCat]);

  const calendarCells = useMemo(() => {
    const year = calCursor.getFullYear();
    const month = calCursor.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateStr: string; dayNum: number } | null> = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(month + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ dateStr: `${year}-${mm}-${dd}`, dayNum: d });
    }
    return cells;
  }, [calCursor]);

  const handleSubmitDocRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqPurpose.trim()) return;
    setSubmittingReq(true);
    try {
      await api.createDocumentRequest({
        documentType: reqDocType,
        copies: reqCopies,
        purpose: reqPurpose.trim(),
      });
      setReqPurpose('');
      setReqCopies(1);
      await onRefreshRequests();
      onUpdateQuests({ exploredDocumentGuide: true });
      onNotifyToast('Document request submitted to the Registrar queue!');
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed to submit document request.');
    } finally {
      setSubmittingReq(false);
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbComment.trim()) return;
    setSubmittingFb(true);
    try {
      await api.submitFeedback({
        rating: fbRating,
        category: fbCategory,
        comment: fbComment.trim(),
      });
      setFbComment('');
      onUpdateQuests({ submittedFeedback: true });
      onNotifyToast('Thank you! Your feedback has been recorded.');
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed to submit feedback.');
    } finally {
      setSubmittingFb(false);
    }
  };

  const officeBadgeStyle =
    portalData.officeStatus.status === 'OPEN'
      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
      : portalData.officeStatus.status === 'BUSY'
        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
        : portalData.officeStatus.status === 'ON BREAK'
          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
          : 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30';

  const empStatusBadge = (status: EmployeeRecord['status']) => {
    if (status === 'Available') return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
    if (status === 'Busy') return 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300';
    if (status === 'On Break') return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
    return 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
  };

  return (
    <div className="space-y-6">
      {/* OVERVIEW TAB */}
      {activeTab === 'dashboard' && (
        <>
          {/* Hero Welcome Card + Mascot */}
          <div className="rounded-3xl bg-gradient-to-br from-[#102e68] via-[#1746a2] to-[#2360d4] text-white p-6 sm:p-8 shadow-xl relative overflow-hidden">
            <div className="grid md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-8 space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-100">
                  <span>{user.program || 'University Student'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">{user.identifier}</span>
                </div>
                <h2 className="text-2xl sm:text-4xl font-display font-extrabold tracking-tight text-balance">
                  {language === 'fil' ? `Kumusta, ${user.name}!` : `Welcome back, ${user.name}!`}
                </h2>
                <p className="text-sm text-blue-100/90 max-w-xl leading-relaxed">
                  {language === 'fil'
                    ? 'Handang tumulong si Queuely sa oras ng Registrar, katayuan ng mga kawani, mga dokumento, at gabay sa enrollment.'
                    : 'Queuely is ready to help you check real-time registrar office status, track document requests, and answer your questions by voice or text.'}
                </p>
                <div className="pt-2 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectTab('voice')}
                    className="px-5 py-2.5 rounded-xl bg-[#f47721] hover:bg-[#ff8838] text-white font-display font-bold text-sm inline-flex items-center gap-2 shadow-lg shadow-[#f47721]/30 cursor-pointer transition-transform hover:-translate-y-0.5"
                  >
                    <Mic className="w-4 h-4" />
                    <span>Talk to Queuely AI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateQuests({ exploredDocumentGuide: true });
                      onSelectTab('documents');
                    }}
                    className="px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <FileText className="w-4 h-4" />
                    <span>Request Document</span>
                  </button>
                </div>
              </div>

              <div className="md:col-span-4 flex justify-center md:justify-end">
                <QueuelyMascot
                  mood="waving"
                  size="lg"
                  speechBubble={
                    language === 'fil'
                      ? `Status ng Opisina: ${portalData.officeStatus.status}`
                      : `Office is ${portalData.officeStatus.status}`
                  }
                />
              </div>
            </div>
          </div>

          {/* Live Office Tracker + KPI Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-5 shadow-sm hc-surface">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {t(language, 'officeStatusLabel')}
                </span>
                <span className={`px-2.5 py-0.5 rounded-lg border text-xs font-bold ${officeBadgeStyle}`}>
                  {portalData.officeStatus.status}
                </span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-200 font-medium leading-relaxed">
                {portalData.officeStatus.reason}
              </p>
              <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                {portalData.officeStatus.nextTransition}
              </p>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-5 shadow-sm hc-surface">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Available Staff
                </span>
                <Users className="w-5 h-5 text-[#1746a2] dark:text-sky-400" />
              </div>
              <div className="mt-2 text-3xl font-display font-extrabold font-mono-num text-slate-900 dark:text-white">
                {availableStaffCount} / {portalData.employees.length}
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Registrar counters active
              </p>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-5 shadow-sm hc-surface">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  My Document Requests
                </span>
                <FileText className="w-5 h-5 text-[#f47721]" />
              </div>
              <div className="mt-2 text-3xl font-display font-extrabold font-mono-num text-slate-900 dark:text-white">
                {requests.length}
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {requests.filter((r) => r.status === 'Ready for Pickup').length} ready for pickup
              </p>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-5 shadow-sm hc-surface">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Exploration Badges
                </span>
                <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="mt-2 text-3xl font-display font-extrabold font-mono-num text-slate-900 dark:text-white">
                {unlockedCount} / {questItems.length}
              </div>
              <div className="mt-2 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#1746a2] to-[#f47721] transition-all"
                  style={{ width: `${Math.round((unlockedCount / questItems.length) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Quick Access & Announcements Split */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 shadow-sm hc-surface">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display font-bold text-lg text-[#1746a2] dark:text-white">
                  {t(language, 'quickAccess')}
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">Jump straight in</span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {[
                  {
                    tab: 'voice' as const,
                    icon: Mic,
                    title: 'AI Voice Buddy',
                    desc: 'Speak or chat with Queuely anytime.',
                    accent: 'text-[#f47721] bg-[#f47721]/10',
                  },
                  {
                    tab: 'employees' as const,
                    icon: Users,
                    title: 'Registrar Staff & Windows',
                    desc: 'Check live officer availability & windows.',
                    accent: 'text-[#1746a2] dark:text-sky-300 bg-[#1746a2]/10',
                  },
                  {
                    tab: 'documents' as const,
                    icon: BookOpen,
                    title: 'Document Request Guide',
                    desc: 'TOR, COE, COG requirements & filing.',
                    accent: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10',
                  },
                  {
                    tab: 'schedule' as const,
                    icon: CalendarIcon,
                    title: 'Schedule & Calendar',
                    desc: 'Office hours, holidays & deadlines.',
                    accent: 'text-amber-700 dark:text-amber-300 bg-amber-500/10',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.tab}
                      type="button"
                      onClick={() => {
                        if (item.tab === 'schedule') onUpdateQuests({ checkedOfficeStatus: true });
                        if (item.tab === 'documents') onUpdateQuests({ exploredDocumentGuide: true });
                        onSelectTab(item.tab);
                      }}
                      className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#f47721] hover:-translate-y-0.5 transition-all cursor-pointer bg-slate-50/50 dark:bg-[#13203d]"
                    >
                      <div className={`w-10 h-10 rounded-xl grid place-items-center ${item.accent}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <h4 className="mt-3 font-display font-bold text-sm text-slate-900 dark:text-white">
                        {item.title}
                      </h4>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
                    </button>
                  );
                })}
              </div>

              {/* Optional Exploration Badges */}
              <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                      {t(language, 'journeyQuests')}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t(language, 'questSubtitle')}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {questItems.map((q) => (
                    <div
                      key={q.key}
                      className={`px-3 py-2 rounded-xl border text-xs flex items-center gap-2 ${
                        q.done
                          ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 font-semibold'
                          : 'bg-slate-50 dark:bg-[#13203d] border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${q.done ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-300 dark:text-slate-600'}`}
                      />
                      <span className="truncate">{q.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Latest Announcements + Recent Activity */}
            <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 shadow-sm hc-surface flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-display font-bold text-lg text-[#1746a2] dark:text-white">
                    {t(language, 'latestAnnouncements')}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateQuests({ readAnnouncements: true });
                      onSelectTab('announcements');
                    }}
                    className="text-xs font-bold text-[#f47721] hover:underline cursor-pointer"
                  >
                    View all
                  </button>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {portalData.announcements.slice(0, 3).map((ann) => (
                    <div key={ann.id} className="py-3.5 first:pt-0 last:pb-0">
                      <div className="text-[11px] font-semibold text-[#f47721] mb-1">
                        {ann.tag} · {new Date(ann.createdAt).toLocaleDateString()}
                      </div>
                      <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                        {language === 'fil' ? ann.titleFil : ann.title}
                      </h4>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {language === 'fil' ? ann.contentFil : ann.content}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
                <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">
                  Recent Account Activity
                </h4>
                <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center justify-between">
                    <span>Last Sign-In</span>
                    <span className="font-mono-num">
                      {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : 'Active session'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Document Requests</span>
                    <span className="font-mono-num">{requests.length} total</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* AI VOICE ASSISTANT TAB */}
      {activeTab === 'voice' && (
        <VoiceAssistant
          language={language}
          aiConfigured={portalData.aiStatus.configured}
          onVoiceUsed={() => onUpdateQuests({ usedVoiceAssistant: true })}
        />
      )}

      {/* EMPLOYEE DIRECTORY & AVAILABILITY TAB */}
      {activeTab === 'employees' && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 shadow-sm hc-surface">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
              <div>
                <h3 className="font-display font-bold text-xl text-[#1746a2] dark:text-white">
                  Registrar Employee Directory &amp; Availability
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Find the right registrar officer, counter window, and current live availability.
                </p>
              </div>
              {onRefreshPortal && (
                <button
                  type="button"
                  onClick={async () => {
                    await onRefreshPortal();
                    onNotifyToast('Employee directory synced with latest updates.');
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs font-bold text-[#1746a2] dark:text-sky-300 inline-flex items-center gap-1.5 hover:border-[#1746a2] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh List</span>
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3 mb-6">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={empSearch}
                  onChange={(e) => setEmpSearch(e.target.value)}
                  placeholder="Search by employee name, position, or window..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm outline-none focus:border-[#1746a2]"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#132141]">
                {['all', 'Records', 'Enrollment', 'Evaluation', 'Administration'].map((dept) => (
                  <button
                    key={dept}
                    type="button"
                    onClick={() => setEmpDept(dept)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      empDept === dept
                        ? 'bg-[#1746a2] text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {dept === 'all' ? 'All' : dept}
                  </button>
                ))}
              </div>
            </div>

            {filteredEmployees.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500">
                No registrar staff match your current filter.
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredEmployees.map((emp) => {
                  const initials = emp.name
                    .split(' ')
                    .map((w) => w[0])
                    .slice(0, 2)
                    .join('');
                  return (
                    <div
                      key={emp.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#13203d] p-5 flex flex-col justify-between hover:border-[#f47721] transition-colors"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="w-12 h-12 rounded-2xl bg-[#1746a2]/10 dark:bg-sky-500/15 text-[#1746a2] dark:text-sky-300 grid place-items-center font-display font-bold text-lg">
                            {initials}
                          </div>
                          <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${empStatusBadge(emp.status)}`}>
                            {emp.status}
                          </span>
                        </div>
                        <h4 className="mt-4 font-display font-bold text-base text-slate-900 dark:text-white">
                          {emp.name}
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                          {emp.position} · {emp.department}
                        </p>
                        <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#f47721]" />
                            <span>{emp.windowNumber}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-[#1746a2] dark:text-sky-400" />
                            <span className="font-mono-num">{emp.hours}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedEmployee(emp)}
                        className="mt-4 w-full py-2 rounded-xl bg-white dark:bg-[#172647] border border-slate-200 dark:border-slate-700 hover:border-[#1746a2] text-xs font-bold text-[#1746a2] dark:text-sky-300 cursor-pointer"
                      >
                        View Contact Details
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* EMPLOYEE AVAILABILITY TABLE TAB */}
      {activeTab === 'availability' && (
        <div className="rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 shadow-sm hc-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-display font-bold text-xl text-[#1746a2] dark:text-white">
                Employee Availability &amp; Live Office Tracker
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Real-time registrar office status and individual counter availability.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onRefreshPortal && (
                <button
                  type="button"
                  onClick={async () => {
                    await onRefreshPortal();
                    onNotifyToast('Availability table refreshed.');
                  }}
                  className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs font-bold text-[#1746a2] dark:text-sky-300 inline-flex items-center gap-1.5 hover:border-[#1746a2] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </button>
              )}
              <span className={`px-3 py-1 rounded-lg border text-xs font-bold ${officeBadgeStyle}`}>
                Office: {portalData.officeStatus.status}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[560px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-[#13203d]">
                  <th className="py-3 px-4 font-semibold">Employee Name</th>
                  <th className="py-3 px-4 font-semibold">Department</th>
                  <th className="py-3 px-4 font-semibold">Window</th>
                  <th className="py-3 px-4 font-semibold">Availability</th>
                  <th className="py-3 px-4 font-semibold">Working Hours</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {portalData.employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50/70 dark:hover:bg-[#13203d]/60">
                    <td className="py-3.5 px-4 font-display font-bold text-slate-900 dark:text-white">
                      {emp.name}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {emp.department}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-[#1746a2] dark:text-sky-300">
                      {emp.windowNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${empStatusBadge(emp.status)}`}>
                        {emp.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono-num text-slate-500 dark:text-slate-400">
                      {emp.hours}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SCHEDULE & INTERACTIVE CALENDAR TAB */}
      {activeTab === 'schedule' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 shadow-sm hc-surface">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-lg text-[#1746a2] dark:text-white">
                Operating Schedule
              </h3>
              <span className={`px-2.5 py-0.5 rounded-lg border text-xs font-bold ${officeBadgeStyle}`}>
                {portalData.officeStatus.status}
              </span>
            </div>

            <div className="space-y-3">
              {portalData.schedule.map((slot) => (
                <div
                  key={slot.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#13203d]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold font-mono-num text-[#1746a2] dark:text-sky-300">
                      {slot.timeRange}
                    </span>
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      {slot.status}
                    </span>
                  </div>
                  <h4 className="mt-1 font-display font-bold text-sm text-slate-900 dark:text-white">
                    {language === 'fil' ? slot.titleFil : slot.title}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {slot.days} — {slot.notes}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 shadow-sm hc-surface">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-lg text-[#1746a2] dark:text-white">
                Interactive University Registrar Calendar
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() =>
                    setCalCursor(new Date(calCursor.getFullYear(), calCursor.getMonth() - 1, 1))
                  }
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm font-display font-bold min-w-[130px] text-center">
                  {calCursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                </span>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() =>
                    setCalCursor(new Date(calCursor.getFullYear(), calCursor.getMonth() + 1, 1))
                  }
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-slate-500 mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell, idx) => {
                if (!cell) return <div key={`empty_${idx}`} className="h-12" />;
                const dayEvents = portalData.calendarEvents.filter((ev) => ev.date === cell.dateStr);
                const isSelected = selectedCalDate === cell.dateStr;
                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => setSelectedCalDate(cell.dateStr)}
                    className={`h-12 rounded-xl border text-xs font-mono-num flex flex-col items-center justify-center relative cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#1746a2] text-white border-[#1746a2]'
                        : dayEvents.length > 0
                          ? 'bg-[#f47721]/10 border-[#f47721]/40 text-slate-900 dark:text-white font-bold'
                          : 'bg-slate-50 dark:bg-[#13203d] border-slate-200 dark:border-slate-800 hover:border-[#1746a2]'
                    }`}
                  >
                    <span>{cell.dayNum}</span>
                    {dayEvents.length > 0 && (
                      <span
                        aria-hidden="true"
                        className={`w-1.5 h-1.5 rounded-full mt-0.5 ${isSelected ? 'bg-white' : 'bg-[#f47721]'}`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                Events on <span className="font-mono-num">{selectedCalDate}</span>
              </div>
              {portalData.calendarEvents.filter((ev) => ev.date === selectedCalDate).length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No special events listed for this date. Regular weekday hours apply Monday–Friday.
                </p>
              ) : (
                portalData.calendarEvents
                  .filter((ev) => ev.date === selectedCalDate)
                  .map((ev) => (
                    <div
                      key={ev.id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-[#13203d] border border-slate-200 dark:border-slate-800"
                    >
                      <div className="text-[11px] font-bold uppercase text-[#f47721]">{ev.type}</div>
                      <div className="font-display font-bold text-sm text-slate-900 dark:text-white">
                        {language === 'fil' ? ev.titleFil : ev.title}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{ev.description}</p>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* DOCUMENT REQUEST GUIDE & TRACKER TAB */}
      {activeTab === 'documents' && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 shadow-sm hc-surface">
                <h3 className="font-display font-bold text-xl text-[#1746a2] dark:text-white mb-1">
                  Document Request Guide
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                  Review requirements, fees, processing lead times, and counter steps before requesting.
                </p>

                <div className="space-y-4">
                  {portalData.documentGuides.map((guide) => (
                    <div
                      key={guide.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#13203d]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-display font-bold text-base text-slate-900 dark:text-white">
                          {language === 'fil' ? guide.nameFil : guide.name}
                        </h4>
                        <span className="text-xs font-mono-num font-bold text-[#f47721]">
                          {guide.fee} · {guide.processingTime}
                        </span>
                      </div>
                      <div className="text-xs text-[#1746a2] dark:text-sky-300 font-semibold mt-1">
                        Counter: {guide.department}
                      </div>
                      <div className="mt-3 grid sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <div className="font-bold text-slate-700 dark:text-slate-200 mb-1">Requirements</div>
                          <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                            {guide.requirements.map((r) => (
                              <li key={r}>{r}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <div className="font-bold text-slate-700 dark:text-slate-200 mb-1">Steps</div>
                          <ol className="list-decimal pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                            {guide.steps.map((s) => (
                              <li key={s}>{s}</li>
                            ))}
                          </ol>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Submit New Document Request + Status Table */}
            <div className="lg:col-span-5 space-y-6">
              <form
                onSubmit={handleSubmitDocRequest}
                className="rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4 hc-surface"
              >
                <h3 className="font-display font-bold text-lg text-[#1746a2] dark:text-white">
                  {t(language, 'submitRequest')}
                </h3>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Document Type</label>
                  <select
                    value={reqDocType}
                    onChange={(e) => setReqDocType(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm outline-none"
                  >
                    {portalData.documentGuides.map((g) => (
                      <option key={g.id} value={g.name}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Number of Copies</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={reqCopies}
                    onChange={(e) => setReqCopies(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm font-mono-num outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Purpose</label>
                  <textarea
                    required
                    rows={3}
                    value={reqPurpose}
                    onChange={(e) => setReqPurpose(e.target.value)}
                    placeholder="e.g. Scholarship application, board exam, employment..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm outline-none focus:border-[#1746a2]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingReq}
                  className="w-full py-3 px-4 rounded-xl bg-[#f47721] hover:bg-[#e16714] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{submittingReq ? 'Submitting...' : 'Submit Request'}</span>
                </button>
              </form>

              <div className="rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 shadow-sm hc-surface">
                <h3 className="font-display font-bold text-base text-[#1746a2] dark:text-white mb-3">
                  My Request Tracker
                </h3>
                {requests.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    You have not submitted any document requests yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {requests.map((r) => (
                      <div
                        key={r.id}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#13203d]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-sm text-slate-900 dark:text-white">
                            {r.documentType} ({r.copies}x)
                          </span>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#1746a2]/10 text-[#1746a2] dark:text-sky-300">
                            {r.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{r.remarks}</p>
                        <div className="text-[11px] font-mono-num text-slate-400 mt-1.5">
                          Ref: {r.id} · {new Date(r.updatedAt).toLocaleDateString()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SMART FAQS TAB */}
      {activeTab === 'faqs' && (
        <div className="rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 shadow-sm hc-surface">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="font-display font-bold text-xl text-[#1746a2] dark:text-white">
                Smart Frequently Asked Questions
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Browse quick registrar answers or launch Queuely AI Voice Buddy for follow-up questions.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('voice')}
              className="px-4 py-2 rounded-xl bg-[#f47721] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Ask AI Instead</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 mb-5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                placeholder="Search FAQs (e.g. transcript, office hours, enrollment)..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#132141]">
              {['all', 'Office Hours', 'Documents', 'Enrollment', 'General'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFaqCat(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    faqCat === cat
                      ? 'bg-[#1746a2] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {cat === 'all' ? 'All' : cat}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredFaqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div
                  key={faq.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#13203d] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    aria-expanded={isOpen}
                    className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div>
                      <span className="text-[11px] font-bold text-[#f47721] block">{faq.category}</span>
                      <span className="font-display font-bold text-sm text-slate-900 dark:text-white">
                        {language === 'fil' ? faq.questionFil : faq.question}
                      </span>
                    </div>
                    <HelpCircle className="w-4 h-4 text-[#1746a2] dark:text-sky-300 shrink-0" />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-200/70 dark:border-slate-800 pt-3">
                      {language === 'fil' ? faq.answerFil : faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ANNOUNCEMENTS TAB */}
      {activeTab === 'announcements' && (
        <div className="rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 shadow-sm hc-surface">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-display font-bold text-xl text-[#1746a2] dark:text-white">
                Registrar Announcements &amp; Advisories
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Official announcements published by university registrar staff.
              </p>
            </div>
            <Bell className="w-5 h-5 text-[#f47721]" />
          </div>

          <div className="space-y-4">
            {portalData.announcements.map((ann) => (
              <article
                key={ann.id}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#13203d]"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                  <span className="font-bold text-[#f47721]">{ann.tag}</span>
                  <span aria-hidden="true">·</span>
                  <span>{ann.author}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">{new Date(ann.createdAt).toLocaleString()}</span>
                </div>
                <h4 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  {language === 'fil' ? ann.titleFil : ann.title}
                </h4>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {language === 'fil' ? ann.contentFil : ann.content}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* FEEDBACK TAB */}
      {activeTab === 'feedback' && (
        <div className="max-w-2xl mx-auto rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm hc-surface">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-2xl bg-[#f47721]/15 text-[#f47721] grid place-items-center">
              <MessageSquareHeart className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-display font-bold text-xl text-[#1746a2] dark:text-white">
                Share Feedback on Queuely
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Help the registrar team improve Queuely and campus counter services.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmitFeedback} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-2">Experience Rating</label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setFbRating(star)}
                    aria-label={`Rate ${star} out of 5`}
                    className={`p-2 rounded-xl border cursor-pointer transition-transform hover:scale-105 ${
                      fbRating >= star
                        ? 'bg-[#f47721]/15 border-[#f47721] text-[#f47721]'
                        : 'bg-slate-50 dark:bg-[#13203d] border-slate-200 dark:border-slate-700 text-slate-400'
                    }`}
                  >
                    <Star className="w-5 h-5 fill-current" />
                  </button>
                ))}
                <span className="text-xs font-mono-num font-bold ml-2">{fbRating} / 5</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Category</label>
              <select
                value={fbCategory}
                onChange={(e) => setFbCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm outline-none"
              >
                <option>AI Voice Assistant</option>
                <option>Office Availability &amp; Schedule</option>
                <option>Document Request Guide</option>
                <option>Registrar Counter Service</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Your Comments</label>
              <textarea
                required
                rows={4}
                value={fbComment}
                onChange={(e) => setFbComment(e.target.value)}
                placeholder="Tell us what worked well or what we can improve..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm outline-none focus:border-[#1746a2]"
              />
            </div>

            <button
              type="submit"
              disabled={submittingFb}
              className="w-full py-3 rounded-xl bg-[#1746a2] hover:bg-[#123882] text-white font-display font-bold text-sm cursor-pointer"
            >
              {submittingFb ? 'Submitting Feedback...' : 'Submit Feedback'}
            </button>
          </form>
        </div>
      )}

      {/* Employee Details Modal */}
      {selectedEmployee && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Details for ${selectedEmployee.name}`}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="font-display font-bold text-xl text-[#1746a2] dark:text-white">
                  {selectedEmployee.name}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedEmployee.position} · {selectedEmployee.department}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEmployee(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">Current Status</span>
                <span className="font-bold">{selectedEmployee.status}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">Assigned Window</span>
                <span className="font-semibold">{selectedEmployee.windowNumber}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">Working Hours</span>
                <span className="font-mono-num">{selectedEmployee.hours}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-500">Official Email</span>
                <span className="inline-flex items-center gap-1.5 text-[#1746a2] dark:text-sky-300 font-medium">
                  <Mail className="w-3.5 h-3.5" />
                  {selectedEmployee.email}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedEmployee(null)}
              className="mt-6 w-full py-2.5 rounded-xl bg-[#1746a2] text-white font-display font-bold text-sm cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
