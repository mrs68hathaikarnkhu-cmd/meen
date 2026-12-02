import { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { SheetConnectionInfo } from '../types/health';

interface SheetsInfoViewProps {
  sheetInfo: SheetConnectionInfo;
  memberCount: number;
  logCount: number;
  onRefresh: () => Promise<void>;
}

const APPS_SCRIPT_CODE = `function doGet(e) {
  var ss = SpreadsheetApp.openById('${'${SPREADSHEET_ID}'}');
  ensureTabs(ss);
  var members = readTabObjects(ss.getSheetByName('MEMBER'), ['member_id','username','password','full_name','gender','age','created_at']);
  var logs = readTabObjects(ss.getSheetByName('ASSESSMENT_LOG'), ['log_id','member_id','criteria_id','q1_to_q6_detail','upper_gi_score','lower_gi_score','total_score','risk_status','assessed_at']);
  return ContentService.createTextOutput(JSON.stringify({ members: members, logs: logs })).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var body = JSON.parse(e.postData.contents);
  var ss = SpreadsheetApp.openById(body.spreadsheetId || '${'${SPREADSHEET_ID}'}');
  ensureTabs(ss);
  if (body.action === 'appendMember') {
    var m = body.member;
    ss.getSheetByName('MEMBER').appendRow([m.member_id, m.username, m.password, m.full_name, m.gender, m.age, m.created_at]);
  } else if (body.action === 'appendAssessment') {
    var l = body.log;
    ss.getSheetByName('ASSESSMENT_LOG').appendRow([l.log_id, l.member_id, l.criteria_id, l.q1_to_q6_detail, l.upper_gi_score, l.lower_gi_score, l.total_score, l.risk_status, l.assessed_at]);
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}

function ensureTabs(ss) {
  if (!ss.getSheetByName('MEMBER')) {
    ss.insertSheet('MEMBER').appendRow(['member_id','username','password','full_name','gender','age','created_at']);
  }
  if (!ss.getSheetByName('ASSESSMENT_LOG')) {
    ss.insertSheet('ASSESSMENT_LOG').appendRow(['log_id','member_id','criteria_id','q1_to_q6_detail','upper_gi_score','lower_gi_score','total_score','risk_status','assessed_at']);
  }
}

function readTabObjects(sheet, headers) {
  var rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) return [];
  return rows.slice(1).map(function(r) {
    var obj = {};
    headers.forEach(function(h, i) { obj[h] = r[i]; });
    return obj;
  });
}`;

export function SheetsInfoView({
  sheetInfo,
  memberCount,
  logCount,
  onRefresh,
}: SheetsInfoViewProps) {
  const [copied, setCopied] = useState(false);

  const scriptSnippet = APPS_SCRIPT_CODE.replace(
    /\$\{SPREADSHEET_ID\}/g,
    sheetInfo.spreadsheetId
  );

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(scriptSnippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const isExternalSyncActive =
    sheetInfo.syncMode === 'service_account' || sheetInfo.syncMode === 'apps_script';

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
                การเชื่อมต่ออัตโนมัติฝั่งเซิร์ฟเวอร์ (ไม่ต้อง Sign in with Google)
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                ฐานข้อมูล Google Sheets อัตโนมัติ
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
            <p className="text-xs text-slate-500">Google Sheet ID ที่เชื่อมต่อ</p>
            <p className="mt-1 font-mono text-xs font-semibold break-all text-slate-900">
              {sheetInfo.spreadsheetId}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">จำนวนสมาชิก (MEMBER)</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
              {memberCount} รายการ
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">ประวัติการประเมิน (ASSESSMENT_LOG)</p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
              {logCount} รายการ
            </p>
          </div>
        </div>

        {/* Sync Status Banner */}
        {isExternalSyncActive ? (
          <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <div>
              <p className="font-semibold">
                ซิงค์ข้อมูลอัตโนมัติสู่ Google Sheet ทำงานอยู่ (
                {sheetInfo.syncMode === 'service_account'
                  ? 'Google Service Account'
                  : 'Google Apps Script Web App'}
                )
              </p>
              {sheetInfo.lastSyncError && (
                <p className="mt-1 text-red-700">ข้อผิดพลาดล่าสุด: {sheetInfo.lastSyncError}</p>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-5 rounded-lg border border-amber-200 bg-yellow-50/80 p-4 text-xs text-slate-800">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div className="space-y-2">
                <p className="font-semibold text-slate-900">
                  ขณะนี้ระบบบันทึกข้อมูลสมาชิกและประวัติประเมินบนเซิร์ฟเวอร์อัตโนมัติแล้ว
                </p>
                <p className="leading-relaxed text-slate-700">
                  หากต้องการให้เซิร์ฟเวอร์เขียนแถวข้อมูลเข้าไฟล์ Google Sheet{' '}
                  <span className="font-mono">{sheetInfo.spreadsheetId}</span>{' '}
                  โดยอัตโนมัติแบบไม่ต้องให้ผู้ใช้งานกด Sign in with Google:
                  ให้นำโค้ด Apps Script ด้านล่างไปวางใน Google Sheet (เมนู{' '}
                  <strong>ส่วนขยาย &gt; Apps Script</strong>) แล้ว Deploy เป็น Web App
                  จากนั้นนำ URL มาใส่ใน <strong>Settings &rarr; Secrets</strong> ชื่อ{' '}
                  <span className="font-mono font-semibold">GOOGLE_APPS_SCRIPT_URL</span>{' '}
                  (หรือใส่ <span className="font-mono font-semibold">GOOGLE_SERVICE_ACCOUNT_JSON</span>)
                </p>
              </div>
            </div>

            <div className="mt-3">
              <div className="flex items-center justify-between gap-2 pb-1.5">
                <span className="font-mono text-[11px] font-semibold text-slate-700">
                  Code.gs สำหรับ Google Apps Script
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      <span>คัดลอกแล้ว</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>คัดลอกโค้ด</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="max-h-52 overflow-auto rounded-lg border border-slate-200 bg-slate-900 p-3 font-mono text-[11px] leading-relaxed text-slate-100">
                {scriptSnippet}
              </pre>
            </div>
          </div>
        )}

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
                <span className="font-mono">password (scrypt Hash)</span>,{' '}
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
      </div>
    </div>
  );
}
