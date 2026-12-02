import { useCallback, useEffect, useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import { AssessmentView } from './components/AssessmentView';
import { AuthGatePanel } from './components/AuthGatePanel';
import { DashboardView } from './components/DashboardView';
import { HistoryView } from './components/HistoryView';
import { SheetsInfoView } from './components/SheetsInfoView';
import {
  fetchDashboardDataApi,
  fetchHealthStatusApi,
  loginMemberApi,
  registerMemberApi,
  setSessionToken,
  submitAssessmentApi,
} from './services/api';
import {
  AppSection,
  AssessmentLogRecord,
  GenderCode,
  PublicMember,
  SheetConnectionInfo,
} from './types/health';

const DEFAULT_SPREADSHEET_ID = '1lcyq2BRzYte5F9C3bjGh7X6OaIVXJW64M8kJrqvNF80';

export default function App() {
  const [spreadsheetId, setSpreadsheetId] = useState(DEFAULT_SPREADSHEET_ID);
  const [syncMode, setSyncMode] = useState<'service_account' | 'apps_script' | 'local_store'>(
    'local_store'
  );
  const [sheetInfo, setSheetInfo] = useState<SheetConnectionInfo>({
    spreadsheetId: DEFAULT_SPREADSHEET_ID,
    title: 'แบบประเมินสุขภาพระบบย่อยอาหาร (Google Sheet)',
    url: `https://docs.google.com/spreadsheets/d/${DEFAULT_SPREADSHEET_ID}/edit`,
    tabs: ['MEMBER', 'ASSESSMENT_LOG', 'QUESTIONS', 'RESULT_CRITERIA'],
    syncMode: 'local_store',
  });

  const [currentMember, setCurrentMember] = useState<PublicMember | null>(null);
  const [activeSection, setActiveSection] = useState<AppSection>('assess');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [members, setMembers] = useState<PublicMember[]>([]);
  const [logs, setLogs] = useState<AssessmentLogRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  useEffect(() => {
    fetchHealthStatusApi()
      .then((status) => {
        setSpreadsheetId(status.spreadsheetId);
        setSyncMode(status.syncMode);
        setSheetInfo({
          spreadsheetId: status.spreadsheetId,
          title: 'แบบประเมินสุขภาพระบบย่อยอาหาร (Google Sheet)',
          url: `https://docs.google.com/spreadsheets/d/${status.spreadsheetId}/edit`,
          tabs: ['MEMBER', 'ASSESSMENT_LOG', 'QUESTIONS', 'RESULT_CRITERIA'],
          syncMode: status.syncMode,
        });
      })
      .catch(() => {
        // Keep defaults if health endpoint is temporarily unreachable
      });
  }, []);

  const syncData = useCallback(async () => {
    setDataLoading(true);
    setDataError(null);
    try {
      const res = await fetchDashboardDataApi();
      setMembers(res.members);
      setLogs(res.logs);
      setSheetInfo(res.sheetInfo);
      if (res.sheetInfo.syncMode) {
        setSyncMode(res.sheetInfo.syncMode);
      }
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลจากเซิร์ฟเวอร์ได้'
      );
    } finally {
      setDataLoading(false);
    }
  }, []);

  const handleMemberRegister = async (data: {
    username: string;
    password: string;
    full_name: string;
    gender: GenderCode;
    age: number;
  }) => {
    const res = await registerMemberApi(data);
    setCurrentMember(res.member);
    setActiveSection('assess');
    await syncData();
    return res.member;
  };

  const handleMemberLogin = async (username: string, password: string) => {
    const res = await loginMemberApi(username, password);
    setCurrentMember(res.member);
    setActiveSection('assess');
    await syncData();
    return res.member;
  };

  const handleMemberLogout = () => {
    setSessionToken(null);
    setCurrentMember(null);
    setMembers([]);
    setLogs([]);
    setActiveSection('assess');
    setMobileMenuOpen(false);
  };

  const handleSubmitAssessment = async (answers: number[]) => {
    const res = await submitAssessmentApi(answers);
    setLogs((prev) => [...prev, res.log]);
    return res.log;
  };

  const navItems: Array<{ id: AppSection; label: string }> = [
    { id: 'assess', label: 'ประเมินสุขภาพ' },
    { id: 'history', label: 'ประวัติของฉัน' },
    { id: 'dashboard', label: 'สถิติภาพรวม' },
    { id: 'sheets', label: 'ฐานข้อมูล Sheet' },
  ];

  const isLoggedIn = Boolean(currentMember);

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-yellow-50/90 via-white to-red-50/55 text-slate-900">
      {/* Top Bar: 3-Zone Contract with Shin-chan Red & Yellow Accent Hairline */}
      <header className="sticky top-0 z-40 border-b border-amber-200/80 bg-white/95 backdrop-blur-sm">
        <div className="shinchan-accent-bar h-[3px] w-full" aria-hidden="true" />
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Brand Wordmark (single line) */}
          <button
            type="button"
            onClick={() => setActiveSection('assess')}
            className="text-left text-base font-bold tracking-tight text-red-800 whitespace-nowrap shrink-0 sm:text-lg"
          >
            แบบประเมินสุขภาพระบบย่อยอาหาร
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          {isLoggedIn && (
            <nav
              aria-label="เมนูหลัก"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
            >
              {navItems.map((item) => {
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveSection(item.id)}
                    className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'border-red-600 text-red-700'
                        : 'border-transparent hover:text-red-800'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Zone 3: Primary Action (no Sign in with Google button) */}
          <div className="flex items-center gap-2 shrink-0">
            {isLoggedIn ? (
              <>
                <button
                  type="button"
                  onClick={handleMemberLogout}
                  className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>ออกจากระบบ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen((v) => !v)}
                  aria-label="เปิดเมนูนำทาง"
                  aria-expanded={mobileMenuOpen}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 md:hidden"
                >
                  {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </button>
              </>
            ) : (
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
                เชื่อมต่ออัตโนมัติ
              </span>
            )}
          </div>
        </div>

        {/* Mobile Drawer Menu (only rendered when toggled) */}
        {isLoggedIn && mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-1" aria-label="เมนูมือถือ">
              {navItems.map((item) => {
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`min-h-[44px] rounded-lg px-3 py-2 text-left text-sm font-medium ${
                      isActive
                        ? 'bg-yellow-100 text-red-800'
                        : 'text-slate-700 hover:bg-yellow-50'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleMemberLogout}
                className="mt-1 flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50"
              >
                <LogOut className="h-4 w-4" />
                <span>ออกจากระบบ ({currentMember?.full_name})</span>
              </button>
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {!isLoggedIn || !currentMember ? (
          <AuthGatePanel
            spreadsheetId={spreadsheetId}
            syncMode={syncMode}
            onMemberLogin={handleMemberLogin}
            onMemberRegister={handleMemberRegister}
          />
        ) : activeSection === 'assess' ? (
          <AssessmentView
            member={currentMember}
            sheetInfo={sheetInfo}
            onSubmitAssessment={handleSubmitAssessment}
            onNavigateHistory={() => setActiveSection('history')}
          />
        ) : activeSection === 'history' ? (
          <HistoryView
            member={currentMember}
            logs={logs}
            loading={dataLoading}
            error={dataError}
            sheetInfo={sheetInfo}
            onRefresh={syncData}
            onStartAssessment={() => setActiveSection('assess')}
          />
        ) : activeSection === 'dashboard' ? (
          <DashboardView
            logs={logs}
            members={members}
            loading={dataLoading}
            error={dataError}
            sheetInfo={sheetInfo}
            onRefresh={syncData}
            onStartAssessment={() => setActiveSection('assess')}
          />
        ) : (
          <SheetsInfoView
            sheetInfo={sheetInfo}
            memberCount={members.length}
            logCount={logs.length}
            onRefresh={syncData}
          />
        )}
      </main>

      {/* Required Academic Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-center text-xs text-slate-600 sm:flex-row sm:px-6 sm:text-left">
          <p className="font-medium text-slate-800">
            พัฒนาโดย นางสาว หทัยกาญจน์ ขันกสิกรณ์ (รหัสนักศึกษา{' '}
            <span className="font-mono tabular-nums">68208103042</span>) และ นางสาว ปุณยาพร หลงเด็น (รหัสนักศึกษา{' '}
            <span className="font-mono tabular-nums">68208103025</span>)
          </p>
          <p className="text-slate-500">
            ระบบประเมินสุขภาพระบบย่อยอาหาร · ฐานข้อมูล Google Sheets
          </p>
        </div>
      </footer>
    </div>
  );
}
