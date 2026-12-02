import { useMemo } from 'react';
import {
  AlertCircle,
  BarChart3,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import {
  ASSESSMENT_QUESTIONS,
  RESULT_CRITERIA,
  formatThaiDateTime,
  getCriteriaByIdOrScore,
  getGenderLabel,
} from '../data/assessmentSpec';
import {
  AssessmentLogRecord,
  PublicMember,
  RiskColorKey,
  SheetConnectionInfo,
} from '../types/health';

interface DashboardViewProps {
  logs: AssessmentLogRecord[];
  members: PublicMember[];
  loading: boolean;
  error: string | null;
  sheetInfo: SheetConnectionInfo;
  onRefresh: () => Promise<void>;
  onStartAssessment: () => void;
}

const BAR_COLORS: Record<RiskColorKey, string> = {
  emerald: 'bg-emerald-600',
  amber: 'bg-amber-500',
  orange: 'bg-orange-600',
  red: 'bg-red-600',
};

const TEXT_COLORS: Record<RiskColorKey, string> = {
  emerald: 'text-emerald-700',
  amber: 'text-amber-700',
  orange: 'text-orange-700',
  red: 'text-red-700',
};

export function DashboardView({
  logs,
  members,
  loading,
  error,
  sheetInfo,
  onRefresh,
  onStartAssessment,
}: DashboardViewProps) {
  const memberLookup = useMemo(() => {
    const map = new Map<string, PublicMember>();
    members.forEach((m) => map.set(m.member_id, m));
    return map;
  }, [members]);

  const stats = useMemo(() => {
    const totalAssessments = logs.length;
    const totalMembers = members.length;

    if (totalAssessments === 0) {
      return {
        totalAssessments: 0,
        totalMembers,
        avgTotalScore: 0,
        avgUpperScore: 0,
        avgLowerScore: 0,
        moderateHighCount: 0,
        moderateHighPct: 0,
        distribution: RESULT_CRITERIA.map((c) => ({ criteria: c, count: 0, pct: 0 })),
        questionAverages: ASSESSMENT_QUESTIONS.map((q) => ({ question: q, avg: 0 })),
        chronologicalLogs: [] as AssessmentLogRecord[],
        recentLogs: [] as AssessmentLogRecord[],
      };
    }

    const totalScoreSum = logs.reduce((sum, l) => sum + l.total_score, 0);
    const upperSum = logs.reduce((sum, l) => sum + l.upper_gi_score, 0);
    const lowerSum = logs.reduce((sum, l) => sum + l.lower_gi_score, 0);

    const moderateHighCount = logs.filter((l) => l.total_score >= 10).length;

    const distribution = RESULT_CRITERIA.map((c) => {
      const count = logs.filter(
        (l) => getCriteriaByIdOrScore(l.criteria_id, l.total_score).criteria_id === c.criteria_id
      ).length;
      return {
        criteria: c,
        count,
        pct: Math.round((count / totalAssessments) * 100),
      };
    });

    const questionSums = [0, 0, 0, 0, 0, 0];
    logs.forEach((l) => {
      const parts = l.q1_to_q6_detail.split(',').map((s) => Number(s.trim()) || 0);
      for (let i = 0; i < 6; i++) {
        questionSums[i] += parts[i] ?? 0;
      }
    });

    const questionAverages = ASSESSMENT_QUESTIONS.map((q, idx) => ({
      question: q,
      avg: Number((questionSums[idx] / totalAssessments).toFixed(2)),
    }));

    const chronologicalLogs = logs
      .slice()
      .sort((a, b) => new Date(a.assessed_at).getTime() - new Date(b.assessed_at).getTime())
      .slice(-14);

    const recentLogs = logs
      .slice()
      .sort((a, b) => new Date(b.assessed_at).getTime() - new Date(a.assessed_at).getTime())
      .slice(0, 10);

    return {
      totalAssessments,
      totalMembers,
      avgTotalScore: Number((totalScoreSum / totalAssessments).toFixed(1)),
      avgUpperScore: Number((upperSum / totalAssessments).toFixed(1)),
      avgLowerScore: Number((lowerSum / totalAssessments).toFixed(1)),
      moderateHighCount,
      moderateHighPct: Math.round((moderateHighCount / totalAssessments) * 100),
      distribution,
      questionAverages,
      chronologicalLogs,
      recentLogs,
    };
  }, [logs, members.length]);

  // SVG Trend chart path calculation
  const trendChart = useMemo(() => {
    const items = stats.chronologicalLogs;
    if (items.length === 0) return null;

    const width = 560;
    const height = 180;
    const padX = 28;
    const padY = 20;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;

    const points = items.map((item, index) => {
      const x =
        items.length === 1
          ? padX + innerW / 2
          : padX + (index / (items.length - 1)) * innerW;
      const y = padY + (1 - Math.min(18, Math.max(0, item.total_score)) / 18) * innerH;
      return { x, y, item };
    });

    const linePath = points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');

    return { width, height, padX, padY, innerH, points, linePath };
  }, [stats.chronologicalLogs]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-xs text-slate-500">
              ข้อมูลสถิติแบบเรียลไทม์จาก Google Sheet · {sheetInfo.title}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Dashboard สถิติการเข้าประเมินสุขภาพ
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
              <span>รีเฟรชข้อมูล</span>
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

        {error && (
          <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {/* KPI Strip (Single Row Grid) */}
        <div className="mt-6 grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-slate-50/50 sm:grid-cols-2 lg:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <p className="text-xs text-slate-500">การประเมินทั้งหมด</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {stats.totalAssessments} ครั้ง
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">สมาชิกในระบบ</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {stats.totalMembers} คน
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">คะแนนเฉลี่ยรวม (เต็ม 18)</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-red-700">
              {stats.totalAssessments > 0 ? stats.avgTotalScore : '—'}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">กลุ่มเสี่ยงปานกลาง–สูง (10+)</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {stats.moderateHighCount} ครั้ง{' '}
              <span className="text-sm font-medium text-slate-500">
                ({stats.moderateHighPct}%)
              </span>
            </p>
          </div>
        </div>

        {stats.totalAssessments === 0 && !loading ? (
          <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/50 px-6 py-12 text-center">
            <BarChart3 className="h-10 w-10 text-slate-400" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">
              ยังไม่มีข้อมูลสถิติการประเมินใน Google Sheets
            </h2>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
              เริ่มต้นทำแบบประเมินสุขภาพระบบย่อยอาหารเพื่อให้ Dashboard แสดงกราฟสถิติและแนวโน้มคะแนน
            </p>
            <button
              type="button"
              onClick={onStartAssessment}
              className="shinchan-cta mt-5 inline-flex min-h-[44px] items-center rounded-lg px-5 py-2 text-sm font-semibold text-white"
            >
              ไปหน้าทำแบบประเมิน
            </button>
          </div>
        ) : (
          <>
            {/* Analytics Row: Risk Distribution + Trend Chart */}
            <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Risk Level Distribution */}
              <div className="rounded-xl border border-slate-200 p-5 lg:col-span-5">
                <h2 className="text-base font-semibold text-slate-900">
                  สัดส่วนระดับความเสี่ยงสุขภาพ (4 เกณฑ์)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  จำแนกตามช่วงคะแนนมาตรฐาน 0–18 คะแนน
                </p>

                <div className="mt-5 space-y-4">
                  {stats.distribution.map(({ criteria, count, pct }) => (
                    <div key={criteria.criteria_id}>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-slate-800">
                          <span className="mr-1.5" aria-hidden="true">
                            {criteria.emoji}
                          </span>
                          {criteria.color_label} ({criteria.min_score}–{criteria.max_score})
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-slate-700">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${BAR_COLORS[criteria.color_key]}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Upper vs Lower GI Averages */}
                <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-200 pt-4">
                  <div>
                    <p className="text-xs text-slate-500">เฉลี่ยทางเดินอาหารส่วนบน</p>
                    <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                      {stats.avgUpperScore} / 9
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">เฉลี่ยทางเดินอาหารส่วนล่าง</p>
                    <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                      {stats.avgLowerScore} / 9
                    </p>
                  </div>
                </div>
              </div>

              {/* Trend Chart & Symptom Breakdown */}
              <div className="rounded-xl border border-slate-200 p-5 lg:col-span-7">
                <h2 className="text-base font-semibold text-slate-900">
                  แนวโน้มคะแนนรวมล่าสุด (14 รายการล่าสุด)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  เส้นแสดงคะแนนรวม (0–18 คะแนน) เรียงตามลำดับเวลาที่บันทึก
                </p>

                {trendChart && (
                  <div className="mt-4 overflow-x-auto">
                    <svg
                      viewBox={`0 0 ${trendChart.width} ${trendChart.height}`}
                      className="h-44 w-full min-w-[420px]"
                      role="img"
                      aria-label="กราฟแนวโน้มคะแนนการประเมินสุขภาพระบบย่อยอาหาร"
                    >
                      <defs>
                        <linearGradient id="shinchanRedYellowStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#DC2626" />
                          <stop offset="55%" stopColor="#EA580C" />
                          <stop offset="100%" stopColor="#EAB308" />
                        </linearGradient>
                      </defs>
                      {/* Horizontal grid lines at 0, 6, 12, 18 */}
                      {[0, 6, 12, 18].map((val) => {
                        const y =
                          trendChart.padY + (1 - val / 18) * trendChart.innerH;
                        return (
                          <g key={val}>
                            <line
                              x1={trendChart.padX}
                              y1={y}
                              x2={trendChart.width - trendChart.padX}
                              y2={y}
                              stroke="#E2E8F0"
                              strokeDasharray="3 3"
                            />
                            <text
                              x={6}
                              y={y + 4}
                              fontSize="10"
                              fill="#64748B"
                              fontFamily="JetBrains Mono, monospace"
                            >
                              {val}
                            </text>
                          </g>
                        );
                      })}

                      {/* Trend Path */}
                      {trendChart.points.length > 1 && (
                        <path
                          d={trendChart.linePath}
                          fill="none"
                          stroke="url(#shinchanRedYellowStroke)"
                          strokeWidth="3"
                          strokeLinejoin="round"
                          strokeLinecap="round"
                        />
                      )}

                      {/* Data Points */}
                      {trendChart.points.map(({ x, y, item }) => (
                        <g key={item.log_id}>
                          <circle
                            cx={x}
                            cy={y}
                            r="4.5"
                            fill="#FEF08A"
                            stroke="#DC2626"
                            strokeWidth="2.5"
                          />
                          <title>
                            {`${item.log_id}: ${item.total_score}/18 (${item.risk_status})`}
                          </title>
                        </g>
                      ))}
                    </svg>
                  </div>
                )}

                {/* Per-Question Average Symptom Bars */}
                <div className="mt-5 border-t border-slate-200 pt-4">
                  <h3 className="text-xs font-semibold text-slate-900">
                    คะแนนเฉลี่ยรายอาการ (Q1–Q6, เต็ม 3 คะแนนต่อข้อ)
                  </h3>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {stats.questionAverages.map(({ question, avg }) => (
                      <div key={question.question_id}>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate text-slate-700" title={question.title}>
                            {question.question_id}. {question.title}
                          </span>
                          <span className="font-mono font-semibold tabular-nums text-slate-900 shrink-0">
                            {avg.toFixed(2)}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="shinchan-accent-bar h-full rounded-full"
                            style={{ width: `${Math.min(100, (avg / 3) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Assessments Table */}
            <div className="mt-8">
              <h2 className="text-base font-semibold text-slate-900">
                รายการประเมินล่าสุดในระบบ (10 รายการล่าสุด)
              </h2>
              <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full min-w-[720px] text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-medium">รหัสประวัติ</th>
                      <th className="px-4 py-3 font-medium">ผู้ทำแบบประเมิน</th>
                      <th className="px-4 py-3 font-medium">วัน-เวลาที่ประเมิน</th>
                      <th className="px-4 py-3 text-right font-medium">ส่วนบน</th>
                      <th className="px-4 py-3 text-right font-medium">ส่วนล่าง</th>
                      <th className="px-4 py-3 text-right font-medium">คะแนนรวม</th>
                      <th className="px-4 py-3 font-medium">ระดับความเสี่ยง</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {stats.recentLogs.map((log) => {
                      const m = memberLookup.get(log.member_id);
                      const criteria = getCriteriaByIdOrScore(
                        log.criteria_id,
                        log.total_score
                      );
                      return (
                        <tr key={log.log_id} className="hover:bg-slate-50/80">
                          <td className="px-4 py-3 font-mono font-medium tabular-nums text-slate-900">
                            {log.log_id}
                          </td>
                          <td className="px-4 py-3 text-slate-800">
                            {m ? (
                              <span>
                                {m.full_name}{' '}
                                <span className="text-slate-400">
                                  ({getGenderLabel(m.gender)}, {m.age} ปี)
                                </span>
                              </span>
                            ) : (
                              <span className="font-mono text-slate-500">{log.member_id}</span>
                            )}
                          </td>
                          <td className="px-4 py-3 tabular-nums text-slate-600">
                            {formatThaiDateTime(log.assessed_at)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                            {log.upper_gi_score}/9
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                            {log.lower_gi_score}/9
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                            {log.total_score}/18
                          </td>
                          <td className={`px-4 py-3 font-medium ${TEXT_COLORS[criteria.color_key]}`}>
                            <span className="mr-1.5" aria-hidden="true">
                              {criteria.emoji}
                            </span>
                            <span>{criteria.risk_level}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
