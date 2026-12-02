import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ClipboardList,
  ExternalLink,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {
  ASSESSMENT_QUESTIONS,
  RESULT_CRITERIA,
  SCORE_OPTIONS,
  formatThaiDateTime,
  getCriteriaByIdOrScore,
} from '../data/assessmentSpec';
import {
  AssessmentLogRecord,
  PublicMember,
  RiskColorKey,
  SheetConnectionInfo,
} from '../types/health';

interface HistoryViewProps {
  member: PublicMember;
  logs: AssessmentLogRecord[];
  loading: boolean;
  error: string | null;
  sheetInfo: SheetConnectionInfo;
  onRefresh: () => Promise<void>;
  onStartAssessment: () => void;
}

const RISK_TEXT_COLORS: Record<RiskColorKey, string> = {
  emerald: 'text-emerald-700',
  amber: 'text-amber-700',
  orange: 'text-orange-700',
  red: 'text-red-700',
};

export function HistoryView({
  member,
  logs,
  loading,
  error,
  sheetInfo,
  onRefresh,
  onStartAssessment,
}: HistoryViewProps) {
  const [criteriaFilter, setCriteriaFilter] = useState<number | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLog, setSelectedLog] = useState<AssessmentLogRecord | null>(null);

  const personalLogs = useMemo(() => {
    return logs
      .filter((log) => log.member_id === member.member_id)
      .slice()
      .sort((a, b) => new Date(b.assessed_at).getTime() - new Date(a.assessed_at).getTime());
  }, [logs, member.member_id]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return personalLogs.filter((log) => {
      if (criteriaFilter !== 'all' && log.criteria_id !== criteriaFilter) {
        return false;
      }
      if (!q) return true;
      return (
        log.log_id.toLowerCase().includes(q) ||
        log.risk_status.toLowerCase().includes(q) ||
        formatThaiDateTime(log.assessed_at).toLowerCase().includes(q)
      );
    });
  }, [personalLogs, criteriaFilter, searchQuery]);

  const personalStats = useMemo(() => {
    if (personalLogs.length === 0) {
      return { count: 0, latestScore: null as number | null, avgScore: null as number | null };
    }
    const sum = personalLogs.reduce((acc, item) => acc + item.total_score, 0);
    return {
      count: personalLogs.length,
      latestScore: personalLogs[0].total_score,
      avgScore: Number((sum / personalLogs.length).toFixed(1)),
    };
  }, [personalLogs]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-xs text-slate-500">
              รหัสสมาชิก {member.member_id} · {member.full_name}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              ประวัติการประเมินสุขภาพรายบุคคล
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>ซิงค์ข้อมูลล่าสุด</span>
            </button>
            <a
              href={sheetInfo.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <span>เปิด Google Sheet</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Personal Summary Strip */}
        <div className="mt-6 grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-slate-50/50 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <p className="text-xs text-slate-500">จำนวนครั้งที่ประเมิน</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {personalStats.count} ครั้ง
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">คะแนนครั้งล่าสุด</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {personalStats.latestScore !== null ? `${personalStats.latestScore} / 18` : '—'}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">คะแนนเฉลี่ยส่วนตัว</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {personalStats.avgScore !== null ? `${personalStats.avgScore} / 18` : '—'}
            </p>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setCriteriaFilter('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                criteriaFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ทั้งหมด
            </button>
            {RESULT_CRITERIA.map((c) => (
              <button
                key={c.criteria_id}
                type="button"
                onClick={() => setCriteriaFilter(c.criteria_id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  criteriaFilter === c.criteria_id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {c.emoji} {c.color_label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหารหัสประเมิน หรือวันที่..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20"
            />
          </div>
        </div>

        {error && (
          <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && personalLogs.length === 0 ? (
          <div className="mt-6 space-y-2">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-12 w-full animate-pulse rounded-lg border border-slate-200 bg-slate-100"
              />
            ))}
          </div>
        ) : personalLogs.length === 0 ? (
          /* Empty State */
          <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/50 px-6 py-12 text-center">
            <ClipboardList className="h-10 w-10 text-slate-400" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">
              ยังไม่มีประวัติการทำแบบประเมิน
            </h2>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
              เมื่อคุณทำแบบประเมินสุขภาพระบบย่อยอาหาร 6 ข้อเสร็จสิ้น ระบบจะบันทึกคะแนนและผลวิเคราะห์ลงใน
              Google Sheets เพื่อแสดงประวัติย้อนหลังที่นี่
            </p>
            <button
              type="button"
              onClick={onStartAssessment}
              className="shinchan-cta mt-5 inline-flex min-h-[44px] items-center rounded-lg px-5 py-2 text-sm font-semibold text-white"
            >
              เริ่มทำแบบประเมินครั้งแรก
            </button>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="mt-8 rounded-lg border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-600">
            ไม่พบรายการที่ตรงกับตัวกรองหรือคำค้นหา
          </div>
        ) : (
          /* Populated Data Table */
          <div className="mt-6 overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">รหัสประวัติ</th>
                  <th className="px-4 py-3 font-medium">วัน-เวลาที่ประเมิน</th>
                  <th className="px-4 py-3 text-right font-medium">ส่วนบน (Q1–Q3)</th>
                  <th className="px-4 py-3 text-right font-medium">ส่วนล่าง (Q4–Q6)</th>
                  <th className="px-4 py-3 text-right font-medium">คะแนนรวม</th>
                  <th className="px-4 py-3 font-medium">ผลการแปรผล</th>
                  <th className="px-4 py-3 text-right font-medium">รายละเอียด</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filteredLogs.map((log) => {
                  const criteria = getCriteriaByIdOrScore(log.criteria_id, log.total_score);
                  return (
                    <tr key={log.log_id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-mono font-medium tabular-nums text-slate-900">
                        {log.log_id}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-600">
                        {formatThaiDateTime(log.assessed_at)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {log.upper_gi_score} / 9
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {log.lower_gi_score} / 9
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {log.total_score} / 18
                      </td>
                      <td className={`px-4 py-3 font-medium ${RISK_TEXT_COLORS[criteria.color_key]}`}>
                        <span className="mr-1.5" aria-hidden="true">
                          {criteria.emoji}
                        </span>
                        <span>{criteria.risk_level}</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedLog(log)}
                          className="font-medium text-red-700 hover:text-red-900 hover:underline whitespace-nowrap shrink-0"
                        >
                          ดูรายละเอียด
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Detail View for a Selected Assessment Log */}
      {selectedLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="history-detail-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            {(() => {
              const criteria = getCriteriaByIdOrScore(
                selectedLog.criteria_id,
                selectedLog.total_score
              );
              const scores = selectedLog.q1_to_q6_detail
                .split(',')
                .map((s) => Number(s.trim()) || 0);
              return (
                <>
                  <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                    <div>
                      <p className="font-mono text-xs text-slate-500">
                        {selectedLog.log_id} · {formatThaiDateTime(selectedLog.assessed_at)}
                      </p>
                      <h2 id="history-detail-title" className="mt-1 text-lg font-bold text-slate-900">
                        <span className="mr-2">{criteria.emoji}</span>
                        {criteria.risk_level} ({selectedLog.total_score} / 18 คะแนน)
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedLog(null)}
                      aria-label="ปิดหน้าต่างรายละเอียด"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <p className="mt-4 text-sm text-slate-700">{criteria.summary}</p>

                  <div className="mt-5 overflow-hidden rounded-lg border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3.5 py-2.5 font-medium">ข้อคำถาม</th>
                          <th className="px-3.5 py-2.5 text-right font-medium">คะแนน</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white">
                        {ASSESSMENT_QUESTIONS.map((q, idx) => {
                          const s = scores[idx] ?? 0;
                          const opt = SCORE_OPTIONS.find((o) => o.score === s);
                          return (
                            <tr key={q.question_id}>
                              <td className="px-3.5 py-2.5">
                                <p className="font-medium text-slate-900">
                                  {q.question_id}. {q.title}
                                </p>
                                <p className="text-slate-500">{opt?.label}</p>
                              </td>
                              <td className="px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                                {s} / 3
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-5">
                    <h3 className="text-sm font-semibold text-slate-900">คำแนะนำตามเกณฑ์คะแนน</h3>
                    <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-700">
                      {criteria.advice.map((tip, i) => (
                        <li key={i}>• {tip}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
                    <button
                      type="button"
                      onClick={() => setSelectedLog(null)}
                      className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
                    >
                      ปิดหน้าต่าง
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
