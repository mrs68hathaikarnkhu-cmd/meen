import { useCallback, useEffect, useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import { AssessmentView } from './components/AssessmentView';
import { AuthGatePanel } from './components/AuthGatePanel';
import { DashboardView } from './components/DashboardView';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { HistoryView } from './components/HistoryView';
import { SheetsInfoView } from './components/SheetsInfoView';
import {
  getAccessToken,
  initGoogleAuth,
  logoutGoogle,
  signInWithGoogle,
} from './services/googleAuth';
import {
  DEFAULT_SPREADSHEET_ID,
  SchemaInspectionResult,
  authenticateMemberInSheet,
  ensureDatabaseSchema,
  fetchAllAssessments,
  fetchPublicMembers,
  findOrCreateDatabaseSpreadsheet,
  inspectDatabaseSchema,
  registerMemberInSheet,
  saveAssessmentToSheet,
} from './services/sheetsDb';
import {
  AppSection,
  AssessmentLogRecord,
  GenderCode,
  PublicMember,
  SheetConnectionInfo,
} from './types/health';

const SAVED_SHEET_ID_KEY = 'digestive_health_spreadsheet_id_v2';

export default function App() {
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [hasGoogleToken, setHasGoogleToken] = useState(false);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [sheetInfo, setSheetInfo] = useState<SheetConnectionInfo | null>(null);
  const [pendingSchemaSetup, setPendingSchemaSetup] = useState<SchemaInspectionResult | null>(null);
  const [initializingSchema, setInitializingSchema] = useState(false);

  const [currentMember, setCurrentMember] = useState<PublicMember | null>(null);
  const [activeSection, setActiveSection] = useState<AppSection>('assess');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [members, setMembers] = useState<PublicMember[]>([]);
  const [logs, setLogs] = useState<AssessmentLogRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const syncSheetData = useCallback(async (token: string, spreadsheetId: string) => {
    setDataLoading(true);
    setDataError(null);
    try {
      const [fetchedMembers, fetchedLogs] = await Promise.all([
        fetchPublicMembers(token, spreadsheetId),
        fetchAllAssessments(token, spreadsheetId),
      ]);
      setMembers(fetchedMembers);
      setLogs(fetchedLogs);
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลจาก Google Sheets ได้'
      );
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user, _token) => {
        setGoogleEmail(user.email ?? user.displayName ?? null);
        setHasGoogleToken(true);
      },
      () => {
        setGoogleEmail(null);
        setHasGoogleToken(false);
        setSheetInfo(null);
        setPendingSchemaSetup(null);
        setCurrentMember(null);
        setMembers([]);
        setLogs([]);
      }
    );
    return () => unsubscribe();
  }, []);

  const connectOrPromptSchema = useCallback(
    async (accessToken: string, targetSpreadsheetId: string) => {
      const inspection = await inspectDatabaseSchema(accessToken, targetSpreadsheetId);
      if (
        inspection.missingTabs.length > 0 ||
        inspection.emptyTabsNeedingSetup.length > 0
      ) {
        setPendingSchemaSetup(inspection);
        return;
      }
      window.localStorage.setItem(SAVED_SHEET_ID_KEY, inspection.info.spreadsheetId);
      setSheetInfo(inspection.info);
      await syncSheetData(accessToken, inspection.info.spreadsheetId);
    },
    [syncSheetData]
  );

  const handleGoogleSignIn = async () => {
    setIsConnectingGoogle(true);
    setGoogleError(null);
    setPendingSchemaSetup(null);
    try {
      const { user, accessToken } = await signInWithGoogle();
      setGoogleEmail(user.email ?? user.displayName ?? null);
      setHasGoogleToken(true);

      const targetId =
        window.localStorage.getItem(SAVED_SHEET_ID_KEY) || DEFAULT_SPREADSHEET_ID;
      await connectOrPromptSchema(accessToken, targetId);
    } catch (err) {
      setGoogleError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถเชื่อมต่อ Google Sheet รหัส 1lcyq2BRzYte5F9C3bjGh7X6OaIVXJW64M8kJrqvNF80 ได้ กรุณาตรวจสอบสิทธิ์การเข้าถึงไฟล์'
      );
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleConfirmSchemaSetup = async () => {
    if (!pendingSchemaSetup) return;
    const token = getAccessToken();
    if (!token) return;

    setInitializingSchema(true);
    setGoogleError(null);
    try {
      const info = await ensureDatabaseSchema(
        token,
        pendingSchemaSetup.info.spreadsheetId
      );
      window.localStorage.setItem(SAVED_SHEET_ID_KEY, info.spreadsheetId);
      setSheetInfo(info);
      setPendingSchemaSetup(null);
      await syncSheetData(token, info.spreadsheetId);
    } catch (err) {
      setGoogleError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถเตรียมตารางใน Google Sheet ได้ กรุณาตรวจสอบสิทธิ์ Editor ของบัญชี Google'
      );
      setPendingSchemaSetup(null);
    } finally {
      setInitializingSchema(false);
    }
  };

  const handleCreatePersonalSheet = async () => {
    const token = getAccessToken();
    if (!token) return;
    setIsConnectingGoogle(true);
    setGoogleError(null);
    try {
      const info = await findOrCreateDatabaseSpreadsheet(token);
      window.localStorage.setItem(SAVED_SHEET_ID_KEY, info.spreadsheetId);
      setSheetInfo(info);
      setPendingSchemaSetup(null);
      await syncSheetData(token, info.spreadsheetId);
    } catch (err) {
      setGoogleError(
        err instanceof Error ? err.message : 'ไม่สามารถสร้าง Google Sheet ใหม่ได้'
      );
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleConnectCustomSheet = async (spreadsheetId: string) => {
    const token = getAccessToken();
    if (!token) {
      throw new Error('กรุณาเข้าสู่ระบบ Google ก่อนเชื่อมต่อไฟล์ Sheet');
    }
    const info = await ensureDatabaseSchema(token, spreadsheetId);
    window.localStorage.setItem(SAVED_SHEET_ID_KEY, info.spreadsheetId);
    setSheetInfo(info);
    setPendingSchemaSetup(null);
    setCurrentMember(null);
    await syncSheetData(token, info.spreadsheetId);
  };

  const handleGoogleLogout = async () => {
    await logoutGoogle();
    setGoogleEmail(null);
    setHasGoogleToken(false);
    setSheetInfo(null);
    setCurrentMember(null);
    setMembers([]);
    setLogs([]);
    setMobileMenuOpen(false);
  };

  const handleMemberRegister = async (data: {
    username: string;
    password: string;
    full_name: string;
    gender: GenderCode;
    age: number;
  }) => {
    const token = getAccessToken();
    if (!token || !sheetInfo) {
      throw new Error('กรุณาเชื่อมต่อ Google Sheets ก่อนสมัครสมาชิก');
    }
    const createdMember = await registerMemberInSheet(
      token,
      sheetInfo.spreadsheetId,
      data
    );
    setMembers((prev) => [...prev, createdMember]);
    setCurrentMember(createdMember);
    setActiveSection('assess');
    return createdMember;
  };

  const handleMemberLogin = async (username: string, password: string) => {
    const token = getAccessToken();
    if (!token || !sheetInfo) {
      throw new Error('กรุณาเชื่อมต่อ Google Sheets ก่อนเข้าสู่ระบบ');
    }
    const member = await authenticateMemberInSheet(
      token,
      sheetInfo.spreadsheetId,
      username,
      password
    );
    setCurrentMember(member);
    setActiveSection('assess');
    await syncSheetData(token, sheetInfo.spreadsheetId);
    return member;
  };

  const handleMemberLogout = () => {
    setCurrentMember(null);
    setActiveSection('assess');
    setMobileMenuOpen(false);
  };

  const handleSubmitAssessment = async (answers: number[]) => {
    const token = getAccessToken();
    if (!token || !sheetInfo || !currentMember) {
      throw new Error('กรุณาเข้าสู่ระบบสมาชิกและเชื่อมต่อ Google Sheets ให้เรียบร้อย');
    }
    const saved = await saveAssessmentToSheet(
      token,
      sheetInfo.spreadsheetId,
      currentMember.member_id,
      answers
    );
    setLogs((prev) => [...prev, saved]);
    return saved;
  };

  const handleRefreshData = async () => {
    const token = getAccessToken();
    if (!token || !sheetInfo) return;
    await syncSheetData(token, sheetInfo.spreadsheetId);
  };

  const navItems: Array<{ id: AppSection; label: string }> = [
    { id: 'assess', label: 'ประเมินสุขภาพ' },
    { id: 'history', label: 'ประวัติของฉัน' },
    { id: 'dashboard', label: 'สถิติภาพรวม' },
    { id: 'sheets', label: 'ฐานข้อมูล Sheet' },
  ];

  const isLoggedIn = Boolean(hasGoogleToken && sheetInfo && currentMember);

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

          {/* Zone 3: Primary Action */}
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
            ) : !hasGoogleToken ? (
              <div className="hidden sm:block">
                <GoogleSignInButton
                  onClick={handleGoogleSignIn}
                  loading={isConnectingGoogle}
                  label="Sign in with Google"
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={handleGoogleLogout}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                ออกจากระบบ Google
              </button>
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
        {!isLoggedIn ? (
          <AuthGatePanel
            googleEmail={googleEmail}
            hasGoogleToken={hasGoogleToken}
            sheetInfo={sheetInfo}
            isConnectingGoogle={isConnectingGoogle}
            googleError={googleError}
            onGoogleSignIn={handleGoogleSignIn}
            onGoogleLogout={handleGoogleLogout}
            onConnectCustomSheet={handleConnectCustomSheet}
            onCreatePersonalSheet={handleCreatePersonalSheet}
            onMemberLogin={handleMemberLogin}
            onMemberRegister={handleMemberRegister}
          />
        ) : activeSection === 'assess' && sheetInfo && currentMember ? (
          <AssessmentView
            member={currentMember}
            sheetInfo={sheetInfo}
            onSubmitAssessment={handleSubmitAssessment}
            onNavigateHistory={() => setActiveSection('history')}
          />
        ) : activeSection === 'history' && sheetInfo && currentMember ? (
          <HistoryView
            member={currentMember}
            logs={logs}
            loading={dataLoading}
            error={dataError}
            sheetInfo={sheetInfo}
            onRefresh={handleRefreshData}
            onStartAssessment={() => setActiveSection('assess')}
          />
        ) : activeSection === 'dashboard' && sheetInfo ? (
          <DashboardView
            logs={logs}
            members={members}
            loading={dataLoading}
            error={dataError}
            sheetInfo={sheetInfo}
            onRefresh={handleRefreshData}
            onStartAssessment={() => setActiveSection('assess')}
          />
        ) : sheetInfo ? (
          <SheetsInfoView
            googleEmail={googleEmail}
            sheetInfo={sheetInfo}
            memberCount={members.length}
            logCount={logs.length}
            onRefresh={handleRefreshData}
            onConnectCustomSheet={handleConnectCustomSheet}
            onGoogleLogout={handleGoogleLogout}
          />
        ) : null}
      </main>

      {/* Confirmation Dialog before creating/initializing tabs on target Google Sheet */}
      {pendingSchemaSetup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-schema-setup-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 id="confirm-schema-setup-title" className="text-base font-semibold text-slate-900">
              ยืนยันการเตรียมตารางฐานข้อมูลใน Google Sheet
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              เชื่อมต่อไฟล์ <strong>{pendingSchemaSetup.info.title}</strong> (ID:{' '}
              <span className="font-mono text-xs text-slate-900">
                {pendingSchemaSetup.info.spreadsheetId}
              </span>
              ) สำเร็จแล้ว
            </p>
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700 space-y-1.5">
              {pendingSchemaSetup.missingTabs.length > 0 && (
                <p>
                  <span className="font-semibold text-slate-900">แท็บที่จะสร้างเพิ่ม:</span>{' '}
                  <span className="font-mono">{pendingSchemaSetup.missingTabs.join(', ')}</span>
                </p>
              )}
              {pendingSchemaSetup.emptyTabsNeedingSetup.length > 0 && (
                <p>
                  <span className="font-semibold text-slate-900">แท็บที่จะเพิ่มหัวตาราง:</span>{' '}
                  <span className="font-mono">
                    {pendingSchemaSetup.emptyTabsNeedingSetup.join(', ')}
                  </span>
                </p>
              )}
              <p className="text-slate-500">
                ข้อมูลเดิมที่มีอยู่ในแท็บอื่นของไฟล์นี้จะไม่ถูกลบหรือแก้ไข
              </p>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingSchemaSetup(null)}
                disabled={initializingSchema}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleConfirmSchemaSetup}
                disabled={initializingSchema}
                className="shinchan-cta rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {initializingSchema ? 'กำลังสร้างตาราง...' : 'ยืนยันและสร้างตาราง'}
              </button>
            </div>
          </div>
        </div>
      )}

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
