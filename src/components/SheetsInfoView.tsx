import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { extractSpreadsheetId } from '../services/sheetsDb';
import { SheetConnectionInfo } from '../types/health';

interface SheetsInfoViewProps {
  googleEmail: string | null;
  sheetInfo: SheetConnectionInfo;
  memberCount: number;
  logCount: number;
  onRefresh: () => Promise<void>;
  onConnectCustomSheet: (spreadsheetId: string) => Promise<void>;
  onGoogleLogout: () => Promise<void>;
}

export function SheetsInfoView({
  googleEmail,
  sheetInfo,
  memberCount,
  logCount,
  onRefresh,
  onConnectCustomSheet,
  onGoogleLogout,
}: SheetsInfoViewProps) {
  const [customInput, setCustomInput] = useState('');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<string | null>(null);

  const handleRequestConnect = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    setStatusSuccess(null);
    const id = extractSpreadsheetId(customInput);
    if (!id) {
      setStatusError('ลิงก์หรือรหัส Google Sheet ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
      return;
    }
    setPendingId(id);
  };

  const handleConfirmConnect = async () => {
    if (!pendingId) return;
    setSubmitting(true);
    setStatusError(null);
    try {
      await onConnectCustomSheet(pendingId);
      setStatusSuccess('เปลี่ยนไฟล์ Google Sheet และตรวจสอบโครงสร้างฐานข้อมูลสำเร็จ');
      setCustomInput('');
      setPendingId(null);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อ Google Sheet ที่ระบุได้'
      );
      setPendingId(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-300 bg-yellow-100 text-red-700">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500">
                บัญชี Google ที่เชื่อมต่อ: {googleEmail ?? '—'}
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                การเชื่อมต่อฐานข้อมูล Google Sheets
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>ซิงค์ข้อมูล</span>
            </button>
            <a
              href={sheetInfo.url}
              target="_blank"
              rel="noopener noreferrer"
              className="shinchan-cta inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
            >
              <span>เปิด Google Sheet</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Active Sheet Summary */}
        <div className="mt-6 grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50/50 p-5 sm:grid-cols-3">
          <div>
            <p className="text-xs text-slate-500">ชื่อไฟล์ Google Sheet</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">{sheetInfo.title}</p>
            <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
              ID: {sheetInfo.spreadsheetId}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">จำนวนสมาชิกในแท็บ MEMBER</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
              {memberCount} รายการ
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">ประวัติในแท็บ ASSESSMENT_LOG</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
              {logCount} รายการ
            </p>
          </div>
        </div>

        {/* Relational Schema Overview */}
        <div className="mt-8">
          <h2 className="text-base font-semibold text-slate-900">
            โครงสร้างตารางฐานข้อมูลใน Google Sheets (Relational Schema)
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            ออกแบบตามโมเดลฐานข้อมูลความสัมพันธ์แบบ One-to-Many (1:N) จากใบงานวิเคราะห์และออกแบบระบบ
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-4">
              <h3 className="font-mono text-xs font-semibold text-red-700">1. MEMBER</h3>
              <p className="mt-1 text-xs text-slate-600">
                ตารางข้อมูลสมาชิก: <span className="font-mono">member_id (PK)</span>,{' '}
                <span className="font-mono">username</span>,{' '}
                <span className="font-mono">password (PBKDF2 Hash)</span>,{' '}
                <span className="font-mono">full_name</span>,{' '}
                <span className="font-mono">gender</span>,{' '}
                <span className="font-mono">age</span>,{' '}
                <span className="font-mono">created_at</span>
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-4">
              <h3 className="font-mono text-xs font-semibold text-red-700">2. ASSESSMENT_LOG</h3>
              <p className="mt-1 text-xs text-slate-600">
                ตารางประวัติการประเมิน: <span className="font-mono">log_id (PK)</span>,{' '}
                <span className="font-mono">member_id (FK)</span>,{' '}
                <span className="font-mono">criteria_id (FK)</span>,{' '}
                <span className="font-mono">q1_to_q6_detail</span>,{' '}
                <span className="font-mono">upper_gi_score</span>,{' '}
                <span className="font-mono">lower_gi_score</span>,{' '}
                <span className="font-mono">total_score</span>,{' '}
                <span className="font-mono">risk_status</span>,{' '}
                <span className="font-mono">assessed_at</span>
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-4">
              <h3 className="font-mono text-xs font-semibold text-red-700">3. QUESTIONS</h3>
              <p className="mt-1 text-xs text-slate-600">
                คลังข้อความคำถามทั้ง 6 ข้อ (อาการทางเดินอาหารส่วนบน 3 ข้อ และส่วนล่าง 3 ข้อ)
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-4">
              <h3 className="font-mono text-xs font-semibold text-red-700">4. RESULT_CRITERIA</h3>
              <p className="mt-1 text-xs text-slate-600">
                ตารางเกณฑ์การแปรผลมาตรฐาน 4 ระดับ (0–4 เขียว, 5–9 เหลือง, 10–14 ส้ม, 15–18 แดง)
              </p>
            </div>
          </div>
        </div>

        {/* Switch Spreadsheet Form */}
        <div className="mt-8 border-t border-slate-200 pt-6">
          <h2 className="text-sm font-semibold text-slate-900">
            เชื่อมต่อกับไฟล์ Google Sheet อื่น
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            หากต้องการเปลี่ยนไปใช้ Google Sheet เฉพาะที่สร้างไว้ล่วงหน้า สามารถวางลิงก์หรือรหัสไฟล์ได้ที่นี่
          </p>

          {statusError && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{statusError}</span>
            </div>
          )}

          {statusSuccess && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{statusSuccess}</span>
            </div>
          )}

          <form onSubmit={handleRequestConnect} className="mt-3 flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="วางลิงก์ https://docs.google.com/spreadsheets/d/... หรือ Spreadsheet ID"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20"
            />
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              เชื่อมต่อไฟล์ใหม่
            </button>
          </form>

          <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onGoogleLogout}
              className="text-xs font-medium text-red-700 hover:underline"
            >
              ตัดการเชื่อมต่อบัญชี Google Workspace
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation Dialog before mutating an existing spreadsheet */}
      {pendingId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-change-sheet"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
            <h3 id="confirm-change-sheet" className="text-base font-semibold text-slate-900">
              ยืนยันการเชื่อมต่อและปรับโครงสร้าง Google Sheet
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              ระบบจะตรวจสอบไฟล์รหัส{' '}
              <span className="font-mono text-xs text-slate-900">{pendingId}</span>{' '}
              และเพิ่มแท็บที่ยังขาด (MEMBER, ASSESSMENT_LOG, QUESTIONS, RESULT_CRITERIA)
              ลงในไฟล์นี้ ต้องการดำเนินการต่อหรือไม่?
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingId(null)}
                disabled={submitting}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleConfirmConnect}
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
