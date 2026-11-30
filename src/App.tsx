import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  CheckCheck,
  Clock,
  ExternalLink,
  FileCheck2,
  FileText,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  MailCheck,
  Menu,
  MessageSquareHeart,
  Mic,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Sun,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  AccessibilityPrefs,
  DocumentRequest,
  LanguageCode,
  PublicPortalData,
  PublicUser,
  QuestProgress,
} from '../shared/types';
import {
  api,
  setAuthToken,
  type AuthResponse,
  type ClientNotification,
  type EmailConfirmationSummary,
  type PersonnelOverviewData,
} from './api';
import { AuthPortal } from './components/AuthPortal';
import { IntroScreen } from './components/IntroScreen';
import { PersonnelDashboard, type PersonnelTab } from './components/PersonnelDashboard';
import { QueuelyLogo } from './components/QueuelyLogo';
import { SettingsView } from './components/SettingsView';
import { StudentDashboard, type StudentTab } from './components/StudentDashboard';
import { t } from './i18n';

type ScreenStage = 'intro' | 'auth' | 'portal';

const DEFAULT_PREFS: AccessibilityPrefs = {
  theme: 'light',
  textScale: 'md',
  readableFont: false,
  highContrast: false,
};

const IDLE_TIMEOUT_MS = 15 * 60 * 1000;
const IDLE_WARNING_MS = 14 * 60 * 1000;

export function App() {
  const [stage, setStage] = useState<ScreenStage>('intro');
  const [user, setUser] = useState<PublicUser | null>(null);
  const [portalData, setPortalData] = useState<PublicPortalData | null>(null);
  const [requests, setRequests] = useState<DocumentRequest[]>([]);
  const [personnelOverview, setPersonnelOverview] = useState<PersonnelOverviewData | null>(null);
  const [notifications, setNotifications] = useState<ClientNotification[]>([]);
  const [emailBanner, setEmailBanner] = useState<EmailConfirmationSummary | null>(null);

  const [studentTab, setStudentTab] = useState<StudentTab | 'settings'>('dashboard');
  const [personnelTab, setPersonnelTab] = useState<PersonnelTab | 'settings'>('ops');

  const [language, setLanguage] = useState<LanguageCode>('en');
  const [accessibility, setAccessibility] = useState<AccessibilityPrefs>(DEFAULT_PREFS);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [idleWarning, setIdleWarning] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const lastActivityRef = useRef<number>(Date.now());

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(''), 3200);
  }, []);

  // Apply accessibility classes to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', accessibility.theme === 'dark');
    root.classList.toggle('font-readable', accessibility.readableFont);
    root.classList.toggle('high-contrast', accessibility.highContrast);
    root.classList.remove('text-scale-sm', 'text-scale-md', 'text-scale-lg');
    root.classList.add(`text-scale-${accessibility.textScale}`);
  }, [accessibility]);

  const loadPublicPortal = useCallback(async () => {
    try {
      const data = await api.getPublicPortal();
      setPortalData(data);
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    loadPublicPortal();
  }, [loadPublicPortal]);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await api.getNotifications();
      setNotifications(res.notifications);
    } catch {
      // ignore
    }
  }, []);

  const loadRequests = useCallback(async () => {
    try {
      const res = await api.getDocumentRequests();
      setRequests(res.requests);
    } catch {
      // ignore
    }
  }, []);

  const loadPersonnelOverview = useCallback(async () => {
    try {
      const data = await api.getPersonnelOverview();
      setPersonnelOverview(data);
      await loadPublicPortal();
    } catch {
      // ignore
    }
  }, [loadPublicPortal]);

  // Keep public portal data (employees, office status, schedule, announcements) live across sessions
  useEffect(() => {
    const syncLive = () => {
      if (document.visibilityState !== 'visible') return;
      loadPublicPortal();
      if (stage === 'portal' && user) {
        loadNotifications();
        if (user.role === 'student') {
          loadRequests();
        } else {
          loadPersonnelOverview();
        }
      }
    };

    const interval = window.setInterval(syncLive, 8000);
    window.addEventListener('focus', syncLive);
    document.addEventListener('visibilitychange', syncLive);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', syncLive);
      document.removeEventListener('visibilitychange', syncLive);
    };
  }, [stage, user, loadPublicPortal, loadNotifications, loadRequests, loadPersonnelOverview]);

  // Refresh public portal snapshot whenever student switches views
  useEffect(() => {
    if (stage === 'portal' && user?.role === 'student') {
      loadPublicPortal();
    }
  }, [stage, user?.role, studentTab, loadPublicPortal]);

  const handleLogout = useCallback(
    (reason?: string) => {
      setAuthToken(null);
      setUser(null);
      setPersonnelOverview(null);
      setRequests([]);
      setNotifications([]);
      setEmailBanner(null);
      setIdleWarning(false);
      setStage('auth');
      if (reason) showToast(reason);
    },
    [showToast]
  );

  // Automatic idle session timeout
  useEffect(() => {
    if (stage !== 'portal' || !user) return;
    lastActivityRef.current = Date.now();

    const bump = () => {
      lastActivityRef.current = Date.now();
      setIdleWarning(false);
    };

    const events = ['mousemove', 'keydown', 'click', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, bump, { passive: true }));

    const interval = window.setInterval(() => {
      const idle = Date.now() - lastActivityRef.current;
      if (idle >= IDLE_TIMEOUT_MS) {
        handleLogout('Session automatically signed out due to inactivity.');
      } else if (idle >= IDLE_WARNING_MS) {
        setIdleWarning(true);
      }
    }, 10000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, bump));
      window.clearInterval(interval);
    };
  }, [stage, user, handleLogout]);

  const handleAuthenticated = async (auth: AuthResponse) => {
    setAuthToken(auth.token);
    setUser(auth.user);
    setLanguage(auth.user.language || 'en');
    setAccessibility(auth.user.accessibility || DEFAULT_PREFS);
    setEmailBanner(auth.emailConfirmation || null);
    setStage('portal');

    if (auth.user.role === 'student') {
      setStudentTab('dashboard');
      await Promise.all([loadPublicPortal(), loadNotifications(), loadRequests()]);
    } else {
      setPersonnelTab('ops');
      await Promise.all([loadPublicPortal(), loadNotifications(), loadPersonnelOverview()]);
    }
    showToast(`Welcome to Queuely, ${auth.user.name}!`);
  };

  const handleUpdateQuests = async (patch: Partial<QuestProgress>) => {
    if (!user) return;
    try {
      const res = await api.updateProfile({ quests: patch });
      setUser(res.user);
    } catch {
      // ignore
    }
  };

  const handleSaveSettings = async (patch: {
    name: string;
    program?: string;
    yearLevel?: string;
    language: LanguageCode;
    accessibility: AccessibilityPrefs;
    completedProfile: boolean;
  }) => {
    const res = await api.updateProfile({
      name: patch.name,
      program: patch.program,
      yearLevel: patch.yearLevel,
      language: patch.language,
      accessibility: patch.accessibility,
      quests: { completedProfile: patch.completedProfile },
    });
    setUser(res.user);
    setLanguage(patch.language);
    setAccessibility(patch.accessibility);
    showToast('Profile and accessibility preferences saved!');
  };

  const toggleQuickTheme = async () => {
    const nextTheme: AccessibilityPrefs['theme'] = accessibility.theme === 'dark' ? 'light' : 'dark';
    const next = { ...accessibility, theme: nextTheme };
    setAccessibility(next);
    if (user) {
      api.updateProfile({ accessibility: next }).then((r) => setUser(r.user)).catch(() => {});
    }
  };

  const toggleLanguage = async () => {
    const nextLang: LanguageCode = language === 'en' ? 'fil' : 'en';
    setLanguage(nextLang);
    if (user) {
      api.updateProfile({ language: nextLang }).then((r) => setUser(r.user)).catch(() => {});
    }
  };

  // Global search results across Employees, FAQs, Announcements, Document Guides, Schedule
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !portalData) return [];

    const results: Array<{ type: string; title: string; subtitle: string; tab: StudentTab }> = [];

    portalData.employees.forEach((emp) => {
      if (`${emp.name} ${emp.position} ${emp.department}`.toLowerCase().includes(q)) {
        results.push({
          type: 'Employee',
          title: emp.name,
          subtitle: `${emp.position} · ${emp.windowNumber} (${emp.status})`,
          tab: 'employees',
        });
      }
    });

    portalData.faqs.forEach((f) => {
      if (`${f.question} ${f.answer}`.toLowerCase().includes(q)) {
        results.push({
          type: 'FAQ',
          title: f.question,
          subtitle: f.category,
          tab: 'faqs',
        });
      }
    });

    portalData.documentGuides.forEach((d) => {
      if (`${d.name} ${d.department}`.toLowerCase().includes(q)) {
        results.push({
          type: 'Document',
          title: d.name,
          subtitle: `${d.processingTime} · ${d.fee}`,
          tab: 'documents',
        });
      }
    });

    portalData.announcements.forEach((a) => {
      if (`${a.title} ${a.content}`.toLowerCase().includes(q)) {
        results.push({
          type: 'Announcement',
          title: a.title,
          subtitle: `${a.tag} · ${a.author}`,
          tab: 'announcements',
        });
      }
    });

    portalData.schedule.forEach((s) => {
      if (`${s.title} ${s.timeRange}`.toLowerCase().includes(q)) {
        results.push({
          type: 'Schedule',
          title: s.title,
          subtitle: `${s.days} · ${s.timeRange}`,
          tab: 'schedule',
        });
      }
    });

    return results.slice(0, 8);
  }, [searchQuery, portalData]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  if (stage === 'intro') {
    return <IntroScreen onStartJourney={() => setStage('auth')} />;
  }

  if (stage === 'auth' || !user) {
    return (
      <>
        <AuthPortal
          officeStatus={portalData?.officeStatus || null}
          onAuthenticated={handleAuthenticated}
          onBackToIntro={() => setStage('intro')}
        />
        {toastMsg && (
          <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-[#1746a2] text-white text-xs font-semibold shadow-xl">
            {toastMsg}
          </div>
        )}
      </>
    );
  }

  const isPersonnel = user.role !== 'student';

  const studentNavItems: Array<{ id: StudentTab | 'settings'; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: t(language, 'dashboard'), icon: LayoutDashboard },
    { id: 'voice', label: t(language, 'voiceAssistant'), icon: Mic },
    { id: 'employees', label: t(language, 'employees'), icon: Users },
    { id: 'availability', label: 'Employee Availability', icon: Clock },
    { id: 'schedule', label: t(language, 'schedule'), icon: Calendar },
    { id: 'documents', label: t(language, 'documents'), icon: BookOpen },
    { id: 'faqs', label: t(language, 'faqs'), icon: HelpCircle },
    { id: 'announcements', label: t(language, 'announcements'), icon: Bell },
    { id: 'feedback', label: t(language, 'feedback'), icon: MessageSquareHeart },
    { id: 'settings', label: t(language, 'settings'), icon: Settings },
  ];

  const personnelNavItems: Array<{ id: PersonnelTab | 'settings'; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'ops', label: t(language, 'personnelOps'), icon: Sliders },
    { id: 'requests', label: t(language, 'personnelRequests'), icon: FileCheck2 },
    { id: 'content', label: t(language, 'personnelContent'), icon: FileText },
    { id: 'security', label: t(language, 'personnelSecurity'), icon: ShieldCheck },
    { id: 'settings', label: t(language, 'settings'), icon: Settings },
  ];

  return (
    <div className="min-h-screen game-grid-bg flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/45 lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Primary navigation"
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-[#0f1a33] border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between p-4 transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="px-2 pb-5 mb-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <QueuelyLogo size="sm" subtitle={isPersonnel ? 'Personnel Console' : t(language, 'brandSubtitle')} />
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="space-y-1">
            {!isPersonnel
              ? studentNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = studentTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setStudentTab(item.id);
                        setSidebarOpen(false);
                        if (item.id === 'announcements') handleUpdateQuests({ readAnnouncements: true });
                        if (item.id === 'documents') handleUpdateQuests({ exploredDocumentGuide: true });
                        if (item.id === 'schedule') handleUpdateQuests({ checkedOfficeStatus: true });
                      }}
                      className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#1746a2] text-white shadow-md shadow-[#1746a2]/20'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#172647]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })
              : personnelNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = personnelTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setPersonnelTab(item.id);
                        setSidebarOpen(false);
                      }}
                      className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#f47721] text-white shadow-md shadow-[#f47721]/20'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#172647]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
          </nav>
        </div>

        {/* User Profile Footer Card */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#13203d] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#f47721]/15 text-[#f47721] grid place-items-center font-display font-bold text-sm shrink-0">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{user.name}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate uppercase font-mono-num">
                {user.role} · {user.identifier}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleLogout('You have signed out cleanly.')}
            className="w-full py-2.5 px-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-200 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t(language, 'logout')}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-white/90 dark:bg-[#0f1a33]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>

              {/* Global Search */}
              <div className="relative w-48 sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t(language, 'searchPlaceholder')}
                  aria-label="Global search"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs outline-none focus:border-[#1746a2]"
                />

                {searchQuery.trim() && (
                  <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-700 shadow-2xl p-2 z-50 max-h-80 overflow-y-auto">
                    {searchResults.length === 0 ? (
                      <div className="p-3 text-xs text-slate-500">No matches found for "{searchQuery}".</div>
                    ) : (
                      searchResults.map((res, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            if (!isPersonnel) setStudentTab(res.tab);
                            setSearchQuery('');
                          }}
                          className="w-full text-left p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-[#172647] cursor-pointer"
                        >
                          <div className="text-[10px] font-bold uppercase text-[#f47721]">{res.type}</div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">{res.title}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{res.subtitle}</div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden md:block px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs font-mono-num text-slate-600 dark:text-slate-300 whitespace-nowrap">
                {new Date().toLocaleDateString('en-US', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </div>

              <button
                type="button"
                onClick={toggleLanguage}
                aria-label="Switch language between English and Filipino"
                className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-xs font-bold text-[#1746a2] dark:text-sky-300 cursor-pointer whitespace-nowrap"
              >
                {language === 'en' ? 'EN' : 'FIL'}
              </button>

              <button
                type="button"
                onClick={toggleQuickTheme}
                aria-label="Toggle dark or light mode"
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {accessibility.theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-[#ffb16f]" />
                ) : (
                  <Moon className="w-4 h-4 text-[#1746a2]" />
                )}
              </button>

              {/* Notification Center Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen(!notifOpen)}
                  aria-label="Open notifications"
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-slate-700 dark:text-slate-200 cursor-pointer relative"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#f47721] text-white text-[10px] font-bold font-mono-num grid place-items-center">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div
                    role="region"
                    aria-label="Notification center"
                    className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-700 shadow-2xl z-50 overflow-hidden"
                  >
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="font-display font-bold text-sm text-[#1746a2] dark:text-white">
                        {t(language, 'notifications')}
                      </span>
                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={async () => {
                            await api.markAllNotificationsRead();
                            await loadNotifications();
                          }}
                          className="text-[#1746a2] dark:text-sky-300 font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          <span>{t(language, 'markAllRead')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.clearNotifications();
                            await loadNotifications();
                          }}
                          className="text-rose-600 font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t(language, 'clearAll')}</span>
                        </button>
                      </div>
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-500">
                          No notifications right now.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={async () => {
                              if (!n.read) {
                                await api.markNotificationRead(n.id);
                                await loadNotifications();
                              }
                            }}
                            className={`w-full text-left p-3.5 hover:bg-slate-50 dark:hover:bg-[#13203d] cursor-pointer ${
                              n.read ? 'opacity-70' : 'bg-[#1746a2]/[0.03] dark:bg-sky-900/10'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-bold uppercase text-[#f47721]">{n.category}</span>
                              <span className="font-mono-num text-slate-400">
                                {new Date(n.createdAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                              {n.title}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                              {n.message}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* Idle Session Warning Banner */}
          {idleWarning && (
            <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-100">
              <span>Your session will expire in less than 1 minute due to inactivity.</span>
              <button
                type="button"
                onClick={() => {
                  lastActivityRef.current = Date.now();
                  setIdleWarning(false);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-amber-600 text-white font-bold cursor-pointer"
              >
                Stay Signed In
              </button>
            </div>
          )}

          {/* Personnel Login Email Confirmation Banner */}
          {isPersonnel && emailBanner && (
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-900 dark:text-emerald-100">
              <div className="flex items-start gap-2.5">
                <MailCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-display text-sm">
                    {emailBanner.subject}
                  </strong>
                  <span>
                    Security confirmation sent to <strong>{emailBanner.sentTo}</strong> via{' '}
                    <span className="font-mono-num">{emailBanner.transportMode}</span>.
                    {emailBanner.unfamiliarDevice ? ' New device alert included.' : ''}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {emailBanner.previewUrl && (
                  <a
                    href={emailBanner.previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                  >
                    <span>Open Email Preview</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setEmailBanner(null)}
                  aria-label="Dismiss email notification"
                  className="p-1 rounded-lg hover:bg-emerald-200/50 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Student Portal Views */}
          {!isPersonnel && portalData && studentTab !== 'settings' && (
            <StudentDashboard
              activeTab={studentTab}
              onSelectTab={(tab) => setStudentTab(tab)}
              user={user}
              portalData={portalData}
              requests={requests}
              language={language}
              onRefreshPortal={loadPublicPortal}
              onRefreshRequests={async () => {
                await loadRequests();
                await loadNotifications();
              }}
              onUpdateQuests={handleUpdateQuests}
              onNotifyToast={showToast}
            />
          )}

          {/* Personnel Portal Views */}
          {isPersonnel && personnelOverview && personnelTab !== 'settings' && (
            <PersonnelDashboard
              activeTab={personnelTab}
              user={user}
              overview={personnelOverview}
              onRefresh={async () => {
                await loadPersonnelOverview();
                await loadNotifications();
              }}
              onNotifyToast={showToast}
            />
          )}

          {/* Settings & Accessibility View */}
          {((!isPersonnel && studentTab === 'settings') ||
            (isPersonnel && personnelTab === 'settings')) && (
            <SettingsView
              user={user}
              language={language}
              accessibility={accessibility}
              onSaveProfile={handleSaveSettings}
            />
          )}
        </main>
      </div>

      {/* Floating AI Voice Buddy Shortcut on Student Views */}
      {!isPersonnel && studentTab !== 'voice' && (
        <button
          type="button"
          onClick={() => setStudentTab('voice')}
          aria-label="Open Queuely AI Voice Buddy"
          className="fixed bottom-5 right-5 z-30 w-14 h-14 rounded-full bg-gradient-to-br from-[#f47721] to-[#ff9545] text-white shadow-xl shadow-[#f47721]/35 grid place-items-center hover:scale-105 active:scale-95 transition-transform cursor-pointer"
        >
          <Mic className="w-6 h-6" />
        </button>
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-[#1746a2] text-white text-xs font-bold shadow-2xl border border-white/15"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default App;
