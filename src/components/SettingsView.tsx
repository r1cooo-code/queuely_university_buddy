import React, { useState } from 'react';
import { Accessibility, Check, Globe, Moon, Sun, Type, User } from 'lucide-react';
import type { AccessibilityPrefs, LanguageCode, PublicUser } from '../../shared/types';
import { t } from '../i18n';

interface SettingsViewProps {
  user: PublicUser;
  language: LanguageCode;
  accessibility: AccessibilityPrefs;
  onSaveProfile: (patch: {
    name: string;
    program?: string;
    yearLevel?: string;
    language: LanguageCode;
    accessibility: AccessibilityPrefs;
    completedProfile: boolean;
  }) => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  language,
  accessibility,
  onSaveProfile,
}) => {
  const [name, setName] = useState(user.name);
  const [program, setProgram] = useState(user.program || '');
  const [yearLevel, setYearLevel] = useState(user.yearLevel || '1st Year');
  const [lang, setLang] = useState<LanguageCode>(language);
  const [prefs, setPrefs] = useState<AccessibilityPrefs>(accessibility);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSaveProfile({
        name: name.trim(),
        program: program.trim(),
        yearLevel,
        language: lang,
        accessibility: prefs,
        completedProfile: true,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6 hc-surface"
      >
        <div className="flex items-center gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="w-10 h-10 rounded-xl bg-[#1746a2]/10 text-[#1746a2] dark:text-sky-300 grid place-items-center">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-[#1746a2] dark:text-white">
              Account Profile
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage your display details and portal language.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Display Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {user.role === 'student' ? 'Student ID' : 'Personnel ID'}
            </label>
            <input
              type="text"
              readOnly
              value={user.identifier}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-[#0b152c] text-sm font-mono-num text-slate-500"
            />
          </div>
          {user.role === 'student' && (
            <>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Degree Program</label>
                <input
                  type="text"
                  value={program}
                  onChange={(e) => setProgram(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Year Level</label>
                <select
                  value={yearLevel}
                  onChange={(e) => setYearLevel(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm"
                >
                  <option>1st Year</option>
                  <option>2nd Year</option>
                  <option>3rd Year</option>
                  <option>4th Year</option>
                  <option>Graduate</option>
                </select>
              </div>
            </>
          )}
        </div>

        {/* Language & Accessibility Controls */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#f47721]/10 text-[#f47721] grid place-items-center">
              <Accessibility className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-lg text-[#1746a2] dark:text-white">
                Accessibility &amp; Display Preferences
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Customize contrast, font legibility, text scaling, theme, and language.
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#13203d] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                {prefs.theme === 'dark' ? <Moon className="w-4 h-4 text-[#ffb16f]" /> : <Sun className="w-4 h-4 text-[#f47721]" />}
                <div>
                  <div className="text-sm font-bold">{t(lang, 'darkMode')}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Light / Dark theme</div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefs.theme === 'dark'}
                onClick={() =>
                  setPrefs((p) => ({ ...p, theme: p.theme === 'dark' ? 'light' : 'dark' }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  prefs.theme === 'dark'
                    ? 'bg-[#1746a2] text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
                }`}
              >
                {prefs.theme === 'dark' ? 'Dark On' : 'Light On'}
              </button>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#13203d] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 text-[#1746a2] dark:text-sky-300" />
                <div>
                  <div className="text-sm font-bold">Language</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">English / Filipino</div>
                </div>
              </div>
              <div className="flex gap-1 p-1 rounded-lg bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-700">
                {(['en', 'fil'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      lang === code ? 'bg-[#f47721] text-white' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {code.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#13203d] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Type className="w-4 h-4 text-[#1746a2] dark:text-sky-300" />
                <div>
                  <div className="text-sm font-bold">{t(lang, 'textSize')}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Adjustable scale</div>
                </div>
              </div>
              <div className="flex gap-1 p-1 rounded-lg bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-700">
                {(['sm', 'md', 'lg'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setPrefs((p) => ({ ...p, textScale: sz }))}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      prefs.textScale === sz
                        ? 'bg-[#1746a2] text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {sz === 'sm' ? 'A-' : sz === 'md' ? 'A' : 'A+'}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#13203d] flex items-center justify-between">
              <div>
                <div className="text-sm font-bold">{t(lang, 'readableFont')}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Atkinson Hyperlegible</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefs.readableFont}
                onClick={() => setPrefs((p) => ({ ...p, readableFont: !p.readableFont }))}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  prefs.readableFont
                    ? 'bg-[#1746a2] text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
                }`}
              >
                {prefs.readableFont ? 'Enabled' : 'Standard'}
              </button>
            </div>

            <div className="sm:col-span-2 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#13203d] flex items-center justify-between">
              <div>
                <div className="text-sm font-bold">{t(lang, 'highContrast')}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Strengthens borders and foreground/background contrast
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefs.highContrast}
                onClick={() => setPrefs((p) => ({ ...p, highContrast: !p.highContrast }))}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  prefs.highContrast
                    ? 'bg-[#f47721] text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
                }`}
              >
                {prefs.highContrast ? 'High Contrast On' : 'Normal'}
              </button>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-3 rounded-xl bg-[#f47721] hover:bg-[#e16714] text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
        >
          <Check className="w-4 h-4" />
          <span>{saving ? 'Saving Preferences...' : 'Save Profile & Accessibility Settings'}</span>
        </button>
      </form>

      <div className="rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm hc-surface">
        <h3 className="font-display font-bold text-lg text-[#1746a2] dark:text-white mb-2">
          About Queuely | University Registrar Buddy
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Queuely is a University Registrar Assistant System designed to help students check live registrar office status, view employee availability and windows, browse document requirements, track requests, and receive real-time assistance through an interactive AI voice and text buddy.
        </p>
        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>System documentation and standalone VS Code Live Server HTML edition are included in your project assets.</span>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="/Queuely_System_Guide_and_Features.pdf"
              download="Queuely_System_Guide_and_Features.pdf"
              className="font-bold text-[#1746a2] dark:text-sky-300 hover:underline"
            >
              Download System Guide (PDF) →
            </a>
            <a
              href="/assets/aistudio/Queuely_Complete_Frontend__1__fb4270f7.html"
              target="_blank"
              rel="noreferrer"
              className="font-bold text-[#f47721] hover:underline"
            >
              Open Standalone HTML Edition →
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
