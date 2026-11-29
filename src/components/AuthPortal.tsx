import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { ComputedOfficeStatus, PortalType } from '../../shared/types';
import { api, type AuthResponse } from '../api';
import { QueuelyLogo } from './QueuelyLogo';
import { QueuelyMascot } from './QueuelyMascot';

interface AuthPortalProps {
  officeStatus: ComputedOfficeStatus | null;
  onAuthenticated: (auth: AuthResponse) => void;
  onBackToIntro: () => void;
}

type AuthSubMode = 'login' | 'register' | 'forgot' | 'claim-admin';

const REMEMBERED_STUDENT_KEY = 'queuely_remembered_student_id';

export const AuthPortal: React.FC<AuthPortalProps> = ({
  officeStatus,
  onAuthenticated,
  onBackToIntro,
}) => {
  const [portal, setPortal] = useState<PortalType>('student');
  const [subMode, setSubMode] = useState<AuthSubMode>('login');
  const [canClaimAdmin, setCanClaimAdmin] = useState(false);

  // Login fields
  const [identifierOrEmail, setIdentifierOrEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  // Student Registration fields
  const [regName, setRegName] = useState('');
  const [regStudentId, setRegStudentId] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regProgram, setRegProgram] = useState('BS Information Technology');
  const [regYear, setRegYear] = useState('2nd Year');
  const [regPassword, setRegPassword] = useState('');

  // Claim Initial Admin fields
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminId, setAdminId] = useState('REG-ADMIN-01');
  const [adminDept, setAdminDept] = useState('Administration');
  const [adminPassword, setAdminPassword] = useState('');

  // Forgot Password fields
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [resetCode, setResetCode] = useState('');
  const [resetNewPass, setResetNewPass] = useState('');
  const [resetInfoMsg, setResetInfoMsg] = useState('');
  const [resetDemoHint, setResetDemoHint] = useState<string | undefined>();

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const savedId = window.localStorage.getItem(REMEMBERED_STUDENT_KEY);
    if (savedId) {
      setIdentifierOrEmail(savedId);
      setRememberMe(true);
    }

    api
      .getBootstrapStatus()
      .then((res) => {
        setCanClaimAdmin(res.canClaimInitialAdmin);
      })
      .catch(() => {});
  }, []);

  const switchPortal = (target: PortalType) => {
    setPortal(target);
    setErrorMsg('');
    setPassword('');
    setShowPassword(false);
    if (target === 'personnel' && canClaimAdmin) {
      setSubMode('claim-admin');
    } else {
      setSubMode('login');
      if (target === 'student') {
        const savedId = window.localStorage.getItem(REMEMBERED_STUDENT_KEY);
        setIdentifierOrEmail(savedId || '');
      } else {
        setIdentifierOrEmail('');
      }
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!identifierOrEmail.trim() || !password) {
      setErrorMsg('Please enter your ID or email and password.');
      return;
    }

    setLoading(true);
    try {
      const auth = await api.login({
        portal,
        identifierOrEmail: identifierOrEmail.trim(),
        password,
        rememberMe,
      });

      if (portal === 'student') {
        if (rememberMe) {
          window.localStorage.setItem(REMEMBERED_STUDENT_KEY, identifierOrEmail.trim());
        } else {
          window.localStorage.removeItem(REMEMBERED_STUDENT_KEY);
        }
      }

      onAuthenticated(auth);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleStudentRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (regPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    setLoading(true);
    try {
      const auth = await api.registerStudent({
        name: regName.trim(),
        studentId: regStudentId.trim(),
        email: regEmail.trim(),
        password: regPassword,
        program: regProgram.trim(),
        yearLevel: regYear,
      });
      onAuthenticated(auth);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (adminPassword.length < 6) {
      setErrorMsg('Administrator password must be at least 6 characters long.');
      return;
    }
    setLoading(true);
    try {
      const auth = await api.claimInitialAdmin({
        name: adminName.trim(),
        email: adminEmail.trim(),
        identifier: adminId.trim(),
        password: adminPassword,
        department: adminDept,
      });
      setCanClaimAdmin(false);
      onAuthenticated(auth);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not set up administrator account.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setResetInfoMsg('');
    setLoading(true);
    try {
      const res = await api.requestPasswordReset({
        portal,
        identifierOrEmail: resetIdentifier.trim(),
      });
      setResetInfoMsg(res.message);
      setResetDemoHint(res.demoResetHint);
      setResetStep('confirm');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to request reset code.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await api.confirmPasswordReset({
        identifierOrEmail: resetIdentifier.trim(),
        code: resetCode.trim(),
        newPassword: resetNewPass,
      });
      setResetInfoMsg(res.message);
      setSubMode('login');
      setIdentifierOrEmail(resetIdentifier.trim());
      setResetStep('request');
      setResetCode('');
      setResetNewPass('');
      setResetDemoHint(undefined);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Reset confirmation failed.');
    } finally {
      setLoading(false);
    }
  };

  const statusColor =
    officeStatus?.status === 'OPEN'
      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
      : officeStatus?.status === 'BUSY'
        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
        : officeStatus?.status === 'ON BREAK'
          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
          : 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30';

  return (
    <div className="min-h-screen game-grid-bg flex items-center justify-center p-4 sm:p-8">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-5xl grid lg:grid-cols-12 rounded-3xl overflow-hidden bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 shadow-2xl"
      >
        {/* Left Game-Inspired Showcase Panel */}
        <div className="lg:col-span-5 bg-gradient-to-br from-[#102e68] via-[#1746a2] to-[#1e56c5] text-white p-8 flex flex-col justify-between relative overflow-hidden">
          <div>
            <button
              type="button"
              onClick={onBackToIntro}
              className="inline-flex items-center gap-2 text-xs font-medium text-blue-100 hover:text-white mb-6 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Intro</span>
            </button>

            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl grid place-items-center bg-[#f47721] shadow-md">
                <svg viewBox="0 0 100 100" className="w-8 h-8" aria-hidden="true">
                  <circle cx="44" cy="43" r="26" fill="none" stroke="white" strokeWidth="10" />
                  <path d="M63 62 L83 82" stroke="#102e68" strokeWidth="12" strokeLinecap="round" />
                  <circle cx="44" cy="43" r="7" fill="white" />
                </svg>
              </div>
              <div>
                <div className="text-2xl font-display font-extrabold">
                  Queue<span className="text-[#ffb16f]">ly</span>
                </div>
                <div className="text-xs text-blue-100/80">University Registrar Buddy</div>
              </div>
            </div>

            <div className="mt-8 flex justify-center">
              <QueuelyMascot
                mood={portal === 'personnel' ? 'idle' : 'waving'}
                size="lg"
                speechBubble={
                  portal === 'student'
                    ? 'Students: Sign in or create your campus account!'
                    : 'Personnel: Secure staff login with email alerts.'
                }
              />
            </div>
          </div>

          <div className="mt-6 space-y-3">
            {officeStatus && (
              <div className="rounded-2xl bg-white/10 border border-white/15 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-blue-100">Live Registrar Office</span>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg border bg-white/95 ${statusColor}`}
                  >
                    {officeStatus.status}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-blue-100/90 leading-relaxed">{officeStatus.reason}</p>
              </div>
            )}

            <div className="rounded-2xl bg-black/15 border border-white/10 p-4 text-xs text-blue-100 space-y-1.5">
              <div className="font-semibold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#ffb16f]" />
                <span>Role-Separated Security</span>
              </div>
              <p className="text-blue-100/85 leading-relaxed">
                Student and Personnel portals are strictly isolated with hashed credentials, session timeouts, and automated personnel login security emails.
              </p>
            </div>
          </div>
        </div>

        {/* Right Auth Portal Forms */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
          {/* Top Portal Selector: Student Portal | Personnel Portal */}
          <div
            role="tablist"
            aria-label="Select login portal"
            className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-100 dark:bg-[#172647] border border-slate-200 dark:border-slate-700 mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={portal === 'student'}
              onClick={() => switchPortal('student')}
              className={`py-2.5 px-4 rounded-xl text-sm font-display font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                portal === 'student'
                  ? 'bg-[#1746a2] text-white shadow-md'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              <span>Student Portal</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={portal === 'personnel'}
              onClick={() => switchPortal('personnel')}
              className={`py-2.5 px-4 rounded-xl text-sm font-display font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                portal === 'personnel'
                  ? 'bg-[#f47721] text-white shadow-md'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Building2 className="w-4 h-4" />
              <span>Personnel Portal</span>
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-200 flex items-start gap-2.5"
            >
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {resetInfoMsg && (
            <div
              role="status"
              className="mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-200"
            >
              <p>{resetInfoMsg}</p>
              {resetDemoHint && (
                <p className="mt-1 font-mono-num font-bold">
                  Verification Code (Test Transport): {resetDemoHint}
                </p>
              )}
            </div>
          )}

          {/* STUDENT PORTAL */}
          {portal === 'student' && subMode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <h2 className="text-2xl font-display font-bold text-[#1746a2] dark:text-white">
                  Student Sign In
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Enter your Student ID or registered university email to access your dashboard.
                </p>
              </div>

              <div>
                <label htmlFor="studentLoginId" className="block text-xs font-semibold mb-1.5">
                  Student ID or Registered Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="studentLoginId"
                    type="text"
                    value={identifierOrEmail}
                    onChange={(e) => setIdentifierOrEmail(e.target.value)}
                    placeholder="e.g. 2024-00182 or student@university.edu"
                    required
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm focus:border-[#1746a2] outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="studentPassword" className="block text-xs font-semibold mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="studentPassword"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    className="w-full pl-10 pr-11 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm focus:border-[#1746a2] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 text-[#1746a2]"
                  />
                  <span>Remember my Student ID</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setResetIdentifier(identifierOrEmail);
                    setSubMode('forgot');
                  }}
                  className="text-[#1746a2] dark:text-sky-300 font-semibold hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-5 rounded-xl bg-[#1746a2] hover:bg-[#133a87] disabled:opacity-60 text-white font-display font-bold text-sm shadow-lg shadow-[#1746a2]/20 transition-colors cursor-pointer"
              >
                {loading ? 'Signing In...' : 'Enter Student Portal →'}
              </button>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">New student at Queuely?</span>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setSubMode('register');
                  }}
                  className="inline-flex items-center gap-1.5 font-bold text-[#f47721] hover:underline cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Create Student Account</span>
                </button>
              </div>
            </form>
          )}

          {/* STUDENT REGISTRATION */}
          {portal === 'student' && subMode === 'register' && (
            <form onSubmit={handleStudentRegister} className="space-y-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-display font-bold text-[#1746a2] dark:text-white">
                    Student Registration
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Register your student profile to track document requests & badges.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setSubMode('login');
                  }}
                  className="text-xs font-semibold text-[#1746a2] dark:text-sky-300 hover:underline cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="e.g. Alex Rivera"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm outline-none focus:border-[#1746a2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Student ID</label>
                  <input
                    type="text"
                    required
                    value={regStudentId}
                    onChange={(e) => setRegStudentId(e.target.value)}
                    placeholder="e.g. 2026-00412"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm font-mono-num outline-none focus:border-[#1746a2]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">University Email</label>
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="alex.rivera@university.edu"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm outline-none focus:border-[#1746a2]"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Degree Program</label>
                  <input
                    type="text"
                    value={regProgram}
                    onChange={(e) => setRegProgram(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm outline-none focus:border-[#1746a2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Year Level</label>
                  <select
                    value={regYear}
                    onChange={(e) => setRegYear(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm outline-none focus:border-[#1746a2]"
                  >
                    <option>1st Year</option>
                    <option>2nd Year</option>
                    <option>3rd Year</option>
                    <option>4th Year</option>
                    <option>Graduate</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Password (min 6 characters)</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Create a secure password"
                    className="w-full px-3.5 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm outline-none focus:border-[#1746a2]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-5 rounded-xl bg-[#f47721] hover:bg-[#e16715] text-white font-display font-bold text-sm shadow-lg shadow-[#f47721]/20 cursor-pointer"
              >
                {loading ? 'Creating Account...' : 'Complete Registration & Sign In'}
              </button>
            </form>
          )}

          {/* PERSONNEL FIRST-TIME ADMIN SETUP */}
          {portal === 'personnel' && subMode === 'claim-admin' && (
            <form onSubmit={handleClaimAdmin} className="space-y-3.5">
              <div className="rounded-xl bg-[#f47721]/10 border border-[#f47721]/30 p-3.5 text-xs text-slate-700 dark:text-slate-200">
                <strong className="text-[#d45d0d] dark:text-[#ffb16f] block mb-1">
                  First-Time Registrar Administrator Setup
                </strong>
                Claim the initial Administrator account using your official email address. Upon completion, a real login confirmation email will be dispatched.
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Administrator Name</label>
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="e.g. Maria Santos"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm outline-none focus:border-[#f47721]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Personnel ID</label>
                  <input
                    type="text"
                    required
                    value={adminId}
                    onChange={(e) => setAdminId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm font-mono-num outline-none focus:border-[#f47721]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Official School Email</label>
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="registrar.admin@university.edu"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm outline-none focus:border-[#f47721]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Department</label>
                  <select
                    value={adminDept}
                    onChange={(e) => setAdminDept(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm outline-none focus:border-[#f47721]"
                  >
                    <option>Administration</option>
                    <option>Records</option>
                    <option>Enrollment</option>
                    <option>Evaluation</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Administrator Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3.5 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm outline-none focus:border-[#f47721]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-5 rounded-xl bg-[#f47721] hover:bg-[#e06514] text-white font-display font-bold text-sm shadow-lg shadow-[#f47721]/25 cursor-pointer"
              >
                {loading ? 'Setting Up Administrator...' : 'Claim Admin Account & Sign In →'}
              </button>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setSubMode('login')}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                >
                  Already have a personnel account? Sign in instead
                </button>
              </div>
            </form>
          )}

          {/* PERSONNEL LOGIN */}
          {portal === 'personnel' && subMode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#f47721] mb-1">
                  <BadgeCheck className="w-4 h-4" />
                  <span>Registrar Staff &amp; Authorized Administrators</span>
                </div>
                <h2 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
                  Personnel Sign In
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Every personnel sign-in triggers an official security confirmation email and audit entry.
                </p>
              </div>

              <div>
                <label htmlFor="personnelLoginId" className="block text-xs font-semibold mb-1.5">
                  Personnel ID or Official School Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="personnelLoginId"
                    type="text"
                    value={identifierOrEmail}
                    onChange={(e) => setIdentifierOrEmail(e.target.value)}
                    placeholder="e.g. REG-ADMIN-01 or staff@university.edu"
                    required
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm focus:border-[#f47721] outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="personnelPassword" className="block text-xs font-semibold mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="personnelPassword"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your personnel password"
                    required
                    className="w-full pl-10 pr-11 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm focus:border-[#f47721] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  Roles: Admin · Supervisor · Staff
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setResetIdentifier(identifierOrEmail);
                    setSubMode('forgot');
                  }}
                  className="text-[#f47721] font-semibold hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-5 rounded-xl bg-[#f47721] hover:bg-[#df6412] disabled:opacity-60 text-white font-display font-bold text-sm shadow-lg shadow-[#f47721]/20 transition-colors cursor-pointer"
              >
                {loading ? 'Verifying & Sending Email Alert...' : 'Sign In to Personnel Dashboard →'}
              </button>

              {canClaimAdmin && (
                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={() => setSubMode('claim-admin')}
                    className="text-xs font-bold text-[#1746a2] dark:text-sky-300 hover:underline cursor-pointer"
                  >
                    Need to initialize the first Administrator account?
                  </button>
                </div>
              )}
            </form>
          )}

          {/* FORGOT PASSWORD FLOW */}
          {subMode === 'forgot' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-[#f47721]" />
                  <h2 className="text-xl font-display font-bold text-slate-900 dark:text-white">
                    Reset {portal === 'student' ? 'Student' : 'Personnel'} Password
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setSubMode('login');
                    setResetStep('request');
                  }}
                  className="text-xs font-semibold text-[#1746a2] dark:text-sky-300 hover:underline cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>

              {resetStep === 'request' ? (
                <form onSubmit={handleForgotRequest} className="space-y-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Enter your ID or registered email address. We will dispatch a 6-digit verification code.
                  </p>
                  <input
                    type="text"
                    required
                    value={resetIdentifier}
                    onChange={(e) => setResetIdentifier(e.target.value)}
                    placeholder="ID or registered email"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm outline-none focus:border-[#1746a2]"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-[#1746a2] text-white font-display font-bold text-sm cursor-pointer"
                  >
                    {loading ? 'Sending Reset Code...' : 'Send Verification Code'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleForgotConfirm} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">6-Digit Verification Code</label>
                    <input
                      type="text"
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder="123456"
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm font-mono-num outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">New Password</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={resetNewPass}
                      onChange={(e) => setResetNewPass(e.target.value)}
                      placeholder="Enter new password"
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-[#f47721] text-white font-display font-bold text-sm cursor-pointer"
                  >
                    {loading ? 'Updating Password...' : 'Confirm Password Reset'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </motion.div>

      <div className="hidden">
        <QueuelyLogo />
      </div>
    </div>
  );
};
