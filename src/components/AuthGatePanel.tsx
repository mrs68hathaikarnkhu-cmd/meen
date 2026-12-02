import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { GenderCode, PublicMember, SheetConnectionInfo } from '../types/health';
import { DEFAULT_SPREADSHEET_ID, extractSpreadsheetId } from '../services/sheetsDb';
import { GoogleSignInButton } from './GoogleSignInButton';

interface AuthGatePanelProps {
  googleEmail: string | null;
  hasGoogleToken: boolean;
  sheetInfo: SheetConnectionInfo | null;
  isConnectingGoogle: boolean;
  googleError: string | null;
  onGoogleSignIn: () => Promise<void>;
  onGoogleLogout: () => Promise<void>;
  onConnectCustomSheet: (spreadsheetId: string) => Promise<void>;
  onCreatePersonalSheet: () => Promise<void>;
  onMemberLogin: (username: string, password: string) => Promise<PublicMember>;
  onMemberRegister: (data: {
    username: string;
    password: string;
    full_name: string;
    gender: GenderCode;
    age: number;
  }) => Promise<PublicMember>;
}

export function AuthGatePanel({
  googleEmail,
  hasGoogleToken,
  sheetInfo,
  isConnectingGoogle,
  googleError,
  onGoogleSignIn,
  onGoogleLogout,
  onConnectCustomSheet,
  onCreatePersonalSheet,
  onMemberLogin,
  onMemberRegister,
}: AuthGatePanelProps) {
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);

  // Login form
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regFullName, setRegFullName] = useState('');
  const [regGender, setRegGender] = useState<GenderCode>('F');
  const [regAge, setRegAge] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Custom sheet connection with explicit confirmation dialog
  const [customSheetInput, setCustomSheetInput] = useState('');
  const [pendingConfirmSheetId, setPendingConfirmSheetId] = useState<string | null>(null);
  const [showCustomSheetBox, setShowCustomSheetBox] = useState(false);

  const isSheetReady = hasGoogleToken && Boolean(sheetInfo);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!isSheetReady) {
      setFormError('กรุณาเชื่อมต่อ Google Sheets ก่อนเข้าสู่ระบบสมาชิก');
      return;
    }

    if (!loginUsername.trim() || !loginPassword) {
      setFormError('กรุณากรอกชื่อบัญชีผู้ใช้งานและรหัสผ่านให้ครบถ้วน');
      return;
    }

    setSubmitting(true);
    try {
      await onMemberLogin(loginUsername.trim(), loginPassword);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'เข้าสู่ระบบไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!isSheetReady) {
      setFormError('กรุณาเชื่อมต่อ Google Sheets ก่อนสมัครสมาชิก');
      return;
    }

    const username = regUsername.trim();
    const fullName = regFullName.trim();
    const ageNum = Number(regAge);

    if (!username || !regPassword || !regConfirmPassword || !fullName || !regAge) {
      setFormError('กรุณากรอกข้อมูลสมาชิกให้ครบทุกช่อง');
      return;
    }
    if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username)) {
      setFormError(
        'ชื่อบัญชีผู้ใช้งานต้องยาว 3–30 ตัวอักษร ใช้ได้เฉพาะตัวอักษรภาษาอังกฤษ ตัวเลข หรือ _ . -'
      );
      return;
    }
    if (regPassword.length < 6) {
      setFormError('รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setFormError('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }
    if (!Number.isInteger(ageNum) || ageNum < 1 || ageNum > 120) {
      setFormError('กรุณากรอกอายุเป็นจำนวนเต็มระหว่าง 1 ถึง 120 ปี');
      return;
    }

    setSubmitting(true);
    try {
      await onMemberRegister({
        username,
        password: regPassword,
        full_name: fullName,
        gender: regGender,
        age: ageNum,
      });
      setFormSuccess('สมัครสมาชิกและบันทึกลง Google Sheets สำเร็จ กำลังเข้าสู่ระบบ...');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'สมัครสมาชิกไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestCustomSheet = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const id = extractSpreadsheetId(customSheetInput);
    if (!id) {
      setFormError('ลิงก์หรือรหัส Google Sheet ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
      return;
    }
    setPendingConfirmSheetId(id);
  };

  const handleConfirmCustomSheet = async () => {
    if (!pendingConfirmSheetId) return;
    setSubmitting(true);
    setFormError(null);
    try {
      await onConnectCustomSheet(pendingConfirmSheetId);
      setPendingConfirmSheetId(null);
      setShowCustomSheetBox(false);
      setCustomSheetInput('');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อ Google Sheet ที่ระบุได้'
      );
      setPendingConfirmSheetId(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
      <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        {/* Left Column: Clinical Overview & Google Sheets Connection */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-6">
          <div>
            <p className="text-xs font-medium text-red-700">
              Digestive Health Screening · 6 Questions · 18-Point Scale
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl [text-wrap:balance]">
              ระบบประเมินสุขภาพระบบย่อยอาหารออนไลน์
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              ประเมินความเสี่ยงอาการทางเดินอาหารส่วนบนและส่วนล่าง 6 ข้อ
              คำนวณคะแนนและแปรผลอัตโนมัติ พร้อมบันทึกข้อมูลสมาชิกและประวัติรายบุคคลลงบน
              Google Sheets ของคุณโดยตรง
            </p>

            {/* 4-Step Feature Summary */}
            <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-6 sm:grid-cols-2">
              <div>
                <dt className="text-sm font-semibold text-slate-900">1. ประเมินอาการ 6 ด้าน</dt>
                <dd className="mt-1 text-xs leading-relaxed text-slate-600">
                  ครอบคลุมปวดลิ้นปี่ กรดไหลย้อน ท้องอืด คลื่นไส้ ท้องผูก และท้องเสีย
                </dd>
              </div>
              <div>
                <dt className="text-sm font-semibold text-slate-900">2. คำนวณและแปรผลทันที</dt>
                <dd className="mt-1 text-xs leading-relaxed text-slate-600">
                  แบ่งคะแนนส่วนบน/ส่วนล่าง พร้อมเกณฑ์ความเสี่ยง 4 ระดับ และคำแนะนำสุขภาพ
                </dd>
              </div>
              <div>
                <dt className="text-sm font-semibold text-slate-900">3. บันทึกลง Google Sheets</dt>
                <dd className="mt-1 text-xs leading-relaxed text-slate-600">
                  จัดเก็บข้อมูลในตาราง MEMBER และ ASSESSMENT_LOG ตามโครงสร้างฐานข้อมูล
                </dd>
              </div>
              <div>
                <dt className="text-sm font-semibold text-slate-900">4. ประวัติและสถิติ</dt>
                <dd className="mt-1 text-xs leading-relaxed text-slate-600">
                  เรียกดูประวัติย้อนหลังรายบุคคล พร้อม Dashboard วิเคราะห์สถิติภาพรวม
                </dd>
              </div>
            </dl>
          </div>

          {/* Step 1: Google Sheets Database Connection Box */}
          <div className="mt-8 border-t border-slate-200 pt-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-300 bg-yellow-100 text-red-700">
                  <Database className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    ขั้นตอนที่ 1: เชื่อมต่อฐานข้อมูล Google Sheets
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {isSheetReady
                      ? `เชื่อมต่อบัญชี ${googleEmail ?? ''} แล้ว`
                      : 'ลงชื่อเข้าใช้ Google เพื่อสร้างหรือเชื่อมต่อไฟล์ Google Sheet สำหรับเก็บข้อมูล'}
                  </p>
                </div>
              </div>
            </div>

            {googleError && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{googleError}</span>
              </div>
            )}

            {!isSheetReady ? (
              <div className="mt-4 space-y-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                  <span className="font-medium text-slate-800">Google Sheet เป้าหมาย:</span>{' '}
                  <span className="font-mono break-all text-slate-700">
                    {DEFAULT_SPREADSHEET_ID}
                  </span>
                </div>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <GoogleSignInButton
                    onClick={onGoogleSignIn}
                    loading={isConnectingGoogle}
                    label={
                      hasGoogleToken
                        ? 'เชื่อมต่อ Sheet อีกครั้ง'
                        : 'Sign in with Google (เชื่อมต่อ Sheets)'
                    }
                  />
                  {hasGoogleToken && (
                    <button
                      type="button"
                      onClick={onCreatePersonalSheet}
                      disabled={isConnectingGoogle}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      สร้าง Sheet ใหม่ในบัญชีของฉัน
                    </button>
                  )}
                </div>
                {!hasGoogleToken && (
                  <p className="text-xs text-slate-500">
                    เชื่อมต่อเพื่อบันทึกตาราง MEMBER และ ASSESSMENT_LOG ลงใน Google Sheet ที่กำหนด
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>เชื่อมต่อ Google Sheet สำเร็จ: {sheetInfo?.title}</span>
                  </div>
                  <a
                    href={sheetInfo?.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:text-red-900 hover:underline whitespace-nowrap shrink-0"
                  >
                    <span>เปิดไฟล์ Sheet</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
                <p className="text-xs text-slate-600">
                  ตารางที่พร้อมใช้งาน: {sheetInfo?.tabs.join(' · ')}
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowCustomSheetBox((v) => !v)}
                    className="text-xs font-medium text-slate-700 underline-offset-2 hover:text-slate-900 hover:underline whitespace-nowrap shrink-0"
                  >
                    {showCustomSheetBox ? 'ปิดการเปลี่ยนไฟล์ Sheet' : 'เปลี่ยนไปใช้ Google Sheet อื่น'}
                  </button>
                  <button
                    type="button"
                    onClick={onGoogleLogout}
                    className="text-xs font-medium text-slate-500 underline-offset-2 hover:text-red-700 hover:underline whitespace-nowrap shrink-0"
                  >
                    ออกจากระบบ Google
                  </button>
                </div>

                {showCustomSheetBox && (
                  <form onSubmit={handleRequestCustomSheet} className="mt-3 space-y-2 border-t border-emerald-200 pt-3">
                    <label className="block text-xs font-medium text-slate-700">
                      วางลิงก์หรือรหัส Google Sheet ที่มีอยู่แล้ว
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={customSheetInput}
                        onChange={(e) => setCustomSheetInput(e.target.value)}
                        placeholder="https://docs.google.com/spreadsheets/d/..."
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20"
                      />
                      <button
                        type="submit"
                        disabled={submitting}
                        className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        ตรวจสอบไฟล์
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Step 2 Member Login / Register */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  ขั้นตอนที่ 2: บัญชีสมาชิกผู้ทำแบบประเมิน
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  ข้อมูลสมาชิกจะถูกเข้ารหัสรหัสผ่าน (Hash) และบันทึกในแท็บ MEMBER
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setFormError(null);
                    setFormSuccess(null);
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    authTab === 'login'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  เข้าสู่ระบบ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('register');
                    setFormError(null);
                    setFormSuccess(null);
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    authTab === 'register'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  สมัครสมาชิกใหม่
                </button>
              </div>
            </div>

            {!isSheetReady && (
              <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  กรุณากดปุ่ม <strong>Sign in with Google</strong> ทางด้านซ้ายก่อน
                  เพื่อเชื่อมต่อฐานข้อมูล Google Sheets จากนั้นจึงสมัครสมาชิกหรือเข้าสู่ระบบได้ทันที
                </span>
              </div>
            )}

            {formError && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{formError}</span>
              </div>
            )}

            {formSuccess && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{formSuccess}</span>
              </div>
            )}

            {authTab === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="login-username" className="block text-sm font-medium text-slate-700">
                    ชื่อบัญชีผู้ใช้งาน (Username)
                  </label>
                  <input
                    id="login-username"
                    type="text"
                    autoComplete="username"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    placeholder="กรอกชื่อบัญชีผู้ใช้งาน"
                    disabled={!isSheetReady || submitting}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20 disabled:bg-slate-50 disabled:text-slate-400"
                  />
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
                    รหัสผ่าน (Password)
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="กรอกรหัสผ่าน"
                      disabled={!isSheetReady || submitting}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20 disabled:bg-slate-50 disabled:text-slate-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!isSheetReady || submitting}
                  className="shinchan-cta mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:bg-none"
                >
                  <LogIn className="h-4 w-4" />
                  <span>{submitting ? 'กำลังตรวจสอบข้อมูล...' : 'เข้าสู่ระบบ'}</span>
                </button>

                <p className="pt-2 text-center text-xs text-slate-500">
                  ยังไม่มีบัญชีสมาชิก?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('register');
                      setFormError(null);
                    }}
                    className="font-semibold text-red-700 hover:underline"
                  >
                    สมัครสมาชิกใหม่ที่นี่
                  </button>
                </p>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-3.5">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-fullname" className="block text-xs font-medium text-slate-700">
                      ชื่อ-นามสกุล <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="reg-fullname"
                      type="text"
                      value={regFullName}
                      onChange={(e) => setRegFullName(e.target.value)}
                      placeholder="เช่น นางสาว ใจดี มีสุข"
                      disabled={!isSheetReady || submitting}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20 disabled:bg-slate-50"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-username" className="block text-xs font-medium text-slate-700">
                      ชื่อบัญชีผู้ใช้งาน (Username) <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      placeholder="ภาษาอังกฤษ/ตัวเลข 3+ ตัว"
                      disabled={!isSheetReady || submitting}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20 disabled:bg-slate-50"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="reg-gender" className="block text-xs font-medium text-slate-700">
                      เพศ <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="reg-gender"
                      value={regGender}
                      onChange={(e) => setRegGender(e.target.value as GenderCode)}
                      disabled={!isSheetReady || submitting}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20 disabled:bg-slate-50"
                    >
                      <option value="F">หญิง (F)</option>
                      <option value="M">ชาย (M)</option>
                      <option value="O">อื่นๆ (O)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="reg-age" className="block text-xs font-medium text-slate-700">
                      อายุ (ปี) <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="reg-age"
                      type="number"
                      min={1}
                      max={120}
                      value={regAge}
                      onChange={(e) => setRegAge(e.target.value)}
                      placeholder="เช่น 21"
                      disabled={!isSheetReady || submitting}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20 disabled:bg-slate-50"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-password" className="block text-xs font-medium text-slate-700">
                      รหัสผ่าน (6 ตัวอักษรขึ้นไป) <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="อย่างน้อย 6 ตัวอักษร"
                      disabled={!isSheetReady || submitting}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20 disabled:bg-slate-50"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-confirm" className="block text-xs font-medium text-slate-700">
                      ยืนยันรหัสผ่าน <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="reg-confirm"
                      type={showPassword ? 'text' : 'password'}
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="กรอกรหัสผ่านอีกครั้ง"
                      disabled={!isSheetReady || submitting}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20 disabled:bg-slate-50"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={showPassword}
                      onChange={(e) => setShowPassword(e.target.checked)}
                      className="rounded border-slate-300 text-red-600 focus:ring-red-600"
                    />
                    <span>แสดงรหัสผ่าน</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={!isSheetReady || submitting}
                  className="shinchan-cta inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:bg-none"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>{submitting ? 'กำลังบันทึกข้อมูลสมาชิก...' : 'สมัครสมาชิกและเข้าสู่ระบบ'}</span>
                </button>
              </form>
            )}
          </div>

          <div className="mt-6 flex items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 shrink-0 text-red-700" />
            <span>
              รหัสผ่านถูกเข้ารหัสด้วย PBKDF2-SHA256 ก่อนบันทึกเข้า Google Sheets
            </span>
          </div>
        </div>
      </div>

      {/* Explicit Confirmation Modal for Modifying an Existing Spreadsheet */}
      {pendingConfirmSheetId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-sheet-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
            <h3 id="confirm-sheet-title" className="text-base font-semibold text-slate-900">
              ยืนยันการเชื่อมต่อและปรับโครงสร้าง Google Sheet
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              ระบบจะตรวจสอบไฟล์ Google Sheet รหัส{' '}
              <span className="font-mono text-xs text-slate-900">{pendingConfirmSheetId}</span>{' '}
              และสร้างแท็บฐานข้อมูลที่ยังไม่มี (MEMBER, ASSESSMENT_LOG, QUESTIONS, RESULT_CRITERIA)
              ลงในไฟล์ดังกล่าวโดยอัตโนมัติ
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingConfirmSheetId(null)}
                disabled={submitting}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleConfirmCustomSheet}
                disabled={submitting}
                className="shinchan-cta rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {submitting ? 'กำลังเชื่อมต่อ...' : 'ยืนยันการเชื่อมต่อ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
