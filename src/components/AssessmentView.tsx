import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  History,
  RotateCcw,
} from 'lucide-react';
import {
  ASSESSMENT_QUESTIONS,
  SCORE_OPTIONS,
  formatThaiDateTime,
  getCriteriaByIdOrScore,
  getGenderLabel,
  getSymptomSpecificTips,
} from '../data/assessmentSpec';
import {
  AssessmentLogRecord,
  PublicMember,
  RiskColorKey,
  SheetConnectionInfo,
} from '../types/health';

interface AssessmentViewProps {
  member: PublicMember;
  sheetInfo: SheetConnectionInfo;
  onSubmitAssessment: (answers: number[]) => Promise<AssessmentLogRecord>;
  onNavigateHistory: () => void;
}

const COLOR_STYLES: Record<
  RiskColorKey,
  {
    surface: string;
    border: string;
    text: string;
    stroke: string;
    barBg: string;
  }
> = {
  emerald: {
    surface: 'bg-emerald-50',
    border: 'border-emerald-200',
    text: 'text-emerald-800',
    stroke: '#16A34A',
    barBg: 'bg-emerald-600',
  },
  amber: {
    surface: 'bg-amber-50',
    border: 'border-amber-200',
    text: 'text-amber-800',
    stroke: '#D97706',
    barBg: 'bg-amber-500',
  },
  orange: {
    surface: 'bg-orange-50',
    border: 'border-orange-200',
    text: 'text-orange-800',
    stroke: '#EA580C',
    barBg: 'bg-orange-600',
  },
  red: {
    surface: 'bg-red-50',
    border: 'border-red-200',
    text: 'text-red-800',
    stroke: '#DC2626',
    barBg: 'bg-red-600',
  },
};

export function AssessmentView({
  member,
  sheetInfo,
  onSubmitAssessment,
  onNavigateHistory,
}: AssessmentViewProps) {
  const [answers, setAnswers] = useState<(number | null)[]>(Array(6).fill(null));
  const [missingIndexes, setMissingIndexes] = useState<number[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [savedResult, setSavedResult] = useState<AssessmentLogRecord | null>(null);

  const answeredCount = useMemo(
    () => answers.filter((v) => v !== null).length,
    [answers]
  );

  const handleSelectOption = (questionIdx: number, score: number) => {
    setAnswers((prev) => {
      const next = [...prev];
      next[questionIdx] = score;
      return next;
    });
    setMissingIndexes((prev) => prev.filter((idx) => idx !== questionIdx));
    setSubmitError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const missing = answers
      .map((val, idx) => (val === null ? idx : -1))
      .filter((idx) => idx !== -1);

    if (missing.length > 0) {
      setMissingIndexes(missing);
      setSubmitError(
        `กรุณาตอบแบบประเมินให้ครบทั้ง 6 ข้อ (ยังไม่ได้ตอบข้อที่ ${missing
          .map((i) => i + 1)
          .join(', ')})`
      );
      const firstEl = document.getElementById(`question-card-${missing[0] + 1}`);
      firstEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setSubmitting(true);
    try {
      const numericAnswers = answers.map((v) => v as number);
      const log = await onSubmitAssessment(numericAnswers);
      setSavedResult(log);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกผลการประเมินได้ กรุณาลองใหม่'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setAnswers(Array(6).fill(null));
    setMissingIndexes([]);
    setSubmitError(null);
    setSavedResult(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Visual Result View after submission
  if (savedResult) {
    const criteria = getCriteriaByIdOrScore(savedResult.criteria_id, savedResult.total_score);
    const styles = COLOR_STYLES[criteria.color_key];
    const parsedAnswers = savedResult.q1_to_q6_detail
      .split(',')
      .map((s) => Number(s.trim()) || 0);
    const specificTips = getSymptomSpecificTips(parsedAnswers);
    const scoreRatio = Math.min(1, Math.max(0, savedResult.total_score / 18));
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference * (1 - scoreRatio);

    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          {/* Header status */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-5">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>บันทึกผลลง Google Sheets เรียบร้อยแล้ว</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{savedResult.log_id}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatThaiDateTime(savedResult.assessed_at)}</span>
              </div>
              <h1 className="mt-1.5 text-xl font-bold text-slate-900 sm:text-2xl">
                ผลการประเมินสุขภาพระบบย่อยอาหาร
              </h1>
            </div>
            <a
              href={sheetInfo.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <span>เปิดดูใน Google Sheet</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Emoji + Gauge + Interpretation Hero */}
          <div
            className={`mt-6 grid grid-cols-1 items-center gap-6 rounded-xl border p-6 md:grid-cols-12 ${styles.surface} ${styles.border}`}
          >
            <div className="flex items-center justify-center gap-6 md:col-span-5">
              {/* Expressive Emoji Visual */}
              <div className="flex flex-col items-center">
                <span
                  className="text-6xl leading-none select-none sm:text-7xl"
                  role="img"
                  aria-label={criteria.risk_level}
                >
                  {criteria.emoji}
                </span>
                <span className={`mt-2 text-xs font-semibold ${styles.text}`}>
                  {criteria.color_label}
                </span>
              </div>

              {/* SVG Radial Score Gauge */}
              <div className="relative flex h-36 w-36 items-center justify-center">
                <svg className="h-36 w-36 -rotate-90" viewBox="0 0 140 140" aria-hidden="true">
                  <circle
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="12"
                  />
                  <circle
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={styles.stroke}
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-3xl font-bold tabular-nums text-slate-900">
                    {savedResult.total_score}
                  </span>
                  <span className="text-xs font-medium text-slate-500">เต็ม 18 คะแนน</span>
                </div>
              </div>
            </div>

            <div className="md:col-span-7">
              <p className="text-xs font-medium text-slate-600">
                ผู้รับการประเมิน: {member.full_name} · {getGenderLabel(member.gender)} · อายุ{' '}
                <span className="tabular-nums">{member.age}</span> ปี
              </p>
              <h2 className={`mt-1 text-xl font-bold sm:text-2xl ${styles.text}`}>
                {criteria.risk_level}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">{criteria.summary}</p>

              {/* Upper GI vs Lower GI Sub-scores */}
              <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-900/10 pt-4 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                    <span>ทางเดินอาหารส่วนบน (ข้อ 1–3)</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {savedResult.upper_gi_score} / 9
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/80">
                    <div
                      className={`h-full rounded-full ${styles.barBg}`}
                      style={{ width: `${(savedResult.upper_gi_score / 9) * 100}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                    <span>ทางเดินอาหารส่วนล่าง (ข้อ 4–6)</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {savedResult.lower_gi_score} / 9
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/80">
                    <div
                      className={`h-full rounded-full ${styles.barBg}`}
                      style={{ width: `${(savedResult.lower_gi_score / 9) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Recommendations + Per-question breakdown */}
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h3 className="text-base font-semibold text-slate-900">
                คำแนะนำในการดูแลสุขภาพเบื้องต้น
              </h3>
              <ul className="mt-3 space-y-2.5">
                {criteria.advice.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              {specificTips.length > 0 && (
                <div className="mt-6 border-t border-slate-200 pt-5">
                  <h4 className="text-sm font-semibold text-slate-900">
                    ข้อสังเกตเฉพาะอาการที่พบคะแนนสูง
                  </h4>
                  <ul className="mt-2.5 space-y-2">
                    {specificTips.map((tip, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-sm leading-relaxed text-slate-700"
                      >
                        <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-amber-600" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="lg:col-span-5">
              <h3 className="text-base font-semibold text-slate-900">รายละเอียดคะแนนรายข้อ</h3>
              <div className="mt-3 overflow-hidden rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3.5 py-2.5 font-medium">ข้อคำถาม</th>
                      <th className="px-3.5 py-2.5 text-right font-medium">คะแนน</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {ASSESSMENT_QUESTIONS.map((q, idx) => {
                      const val = parsedAnswers[idx] ?? 0;
                      const opt = SCORE_OPTIONS.find((o) => o.score === val);
                      return (
                        <tr key={q.question_id}>
                          <td className="px-3.5 py-2.5">
                            <p className="font-medium text-slate-900">
                              {q.question_id}. {q.title}
                            </p>
                            <p className="text-slate-500">{opt?.label}</p>
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                            {val} / 3
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" />
              <span>ทำแบบประเมินใหม่อีกครั้ง</span>
            </button>
            <button
              type="button"
              onClick={onNavigateHistory}
              className="shinchan-cta inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0"
            >
              <History className="h-4 w-4" />
              <span>ดูประวัติการประเมินของฉัน</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Assessment Questionnaire Form
  const upperQuestions = ASSESSMENT_QUESTIONS.filter((q) => q.category === 'upper');
  const lowerQuestions = ASSESSMENT_QUESTIONS.filter((q) => q.category === 'lower');

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>ผู้ประเมิน: {member.full_name}</span>
              <span aria-hidden="true">·</span>
              <span>รหัสสมาชิก {member.member_id}</span>
              <span aria-hidden="true">·</span>
              <span>
                เพศ {getGenderLabel(member.gender)} / อายุ{' '}
                <span className="tabular-nums">{member.age}</span> ปี
              </span>
            </div>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
              แบบประเมินสุขภาพระบบย่อยอาหาร (6 ข้อ)
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              โปรดเลือกความถี่ของอาการที่เกิดขึ้นกับคุณในช่วง 1 เดือนที่ผ่านมา
            </p>
          </div>

          <div className="text-right">
            <p className="text-xs text-slate-500">ความคืบหน้า</p>
            <p className="font-mono text-lg font-bold tabular-nums text-red-700">
              {answeredCount} / 6 ข้อ
            </p>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-yellow-100">
          <div
            className="shinchan-accent-bar h-full rounded-full transition-transform duration-200"
            style={{
              width: '100%',
              transform: `scaleX(${answeredCount / 6})`,
              transformOrigin: 'left',
            }}
          />
        </div>

        {submitError && (
          <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-8 space-y-10">
          {/* Group 1: Upper GI */}
          <section>
            <div className="mb-4 border-b border-slate-100 pb-2">
              <h2 className="text-base font-semibold text-slate-900">
                01. อาการทางเดินอาหารส่วนบน (Upper GI)
              </h2>
              <p className="text-xs text-slate-500">
                ข้อ 1–3 ประเมินอาการปวดลิ้นปี่ กรดไหลย้อน และท้องอืด (คะแนนส่วนบนเต็ม 9 คะแนน)
              </p>
            </div>

            <div className="space-y-6">
              {upperQuestions.map((q) => {
                const idx = q.question_id - 1;
                const isMissing = missingIndexes.includes(idx);
                return (
                  <div
                    key={q.question_id}
                    id={`question-card-${q.question_id}`}
                    className={`rounded-xl border p-5 transition-colors ${
                      isMissing ? 'border-red-300 bg-red-50/40' : 'border-slate-200 bg-slate-50/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-base font-semibold text-slate-900">
                        ข้อที่ {q.question_id}. {q.title}
                      </h3>
                      {isMissing && (
                        <span className="text-xs font-medium text-red-600">
                          กรุณาเลือกคำตอบข้อนี้
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-slate-700">{q.question_text}</p>

                    <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                      {SCORE_OPTIONS.map((opt) => {
                        const selected = answers[idx] === opt.score;
                        return (
                          <button
                            key={opt.score}
                            type="button"
                            onClick={() => handleSelectOption(idx, opt.score)}
                            aria-pressed={selected}
                            className={`flex min-h-[68px] flex-col justify-between rounded-lg border p-3 text-left transition-colors ${
                              selected
                                ? 'border-red-600 bg-yellow-50 text-red-950 ring-1 ring-red-600'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-amber-400 hover:bg-yellow-50/40'
                            }`}
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="text-xs font-semibold leading-snug">
                                {opt.label}
                              </span>
                              <span
                                className={`font-mono text-xs font-bold tabular-nums ${
                                  selected ? 'text-red-700' : 'text-slate-400'
                                }`}
                              >
                                {opt.score}
                              </span>
                            </div>
                            <span className="mt-1.5 text-[11px] text-slate-500">
                              {opt.frequency}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Group 2: Lower GI */}
          <section>
            <div className="mb-4 border-b border-slate-100 pb-2">
              <h2 className="text-base font-semibold text-slate-900">
                02. อาการทางเดินอาหารส่วนล่าง (Lower GI)
              </h2>
              <p className="text-xs text-slate-500">
                ข้อ 4–6 ประเมินอาการคลื่นไส้ ท้องผูก และท้องเสีย (คะแนนส่วนล่างเต็ม 9 คะแนน)
              </p>
            </div>

            <div className="space-y-6">
              {lowerQuestions.map((q) => {
                const idx = q.question_id - 1;
                const isMissing = missingIndexes.includes(idx);
                return (
                  <div
                    key={q.question_id}
                    id={`question-card-${q.question_id}`}
                    className={`rounded-xl border p-5 transition-colors ${
                      isMissing ? 'border-red-300 bg-red-50/40' : 'border-slate-200 bg-slate-50/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-base font-semibold text-slate-900">
                        ข้อที่ {q.question_id}. {q.title}
                      </h3>
                      {isMissing && (
                        <span className="text-xs font-medium text-red-600">
                          กรุณาเลือกคำตอบข้อนี้
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-slate-700">{q.question_text}</p>

                    <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                      {SCORE_OPTIONS.map((opt) => {
                        const selected = answers[idx] === opt.score;
                        return (
                          <button
                            key={opt.score}
                            type="button"
                            onClick={() => handleSelectOption(idx, opt.score)}
                            aria-pressed={selected}
                            className={`flex min-h-[68px] flex-col justify-between rounded-lg border p-3 text-left transition-colors ${
                              selected
                                ? 'border-red-600 bg-yellow-50 text-red-950 ring-1 ring-red-600'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-amber-400 hover:bg-yellow-50/40'
                            }`}
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="text-xs font-semibold leading-snug">
                                {opt.label}
                              </span>
                              <span
                                className={`font-mono text-xs font-bold tabular-nums ${
                                  selected ? 'text-red-700' : 'text-slate-400'
                                }`}
                              >
                                {opt.score}
                              </span>
                            </div>
                            <span className="mt-1.5 text-[11px] text-slate-500">
                              {opt.frequency}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Submit Footer */}
          <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={handleReset}
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" />
              <span>ล้างคำตอบ</span>
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="shinchan-cta inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <ClipboardCheck className="h-4 w-4" />
              <span>{submitting ? 'กำลังประมวลผลและบันทึก...' : 'ส่งคำตอบและแปลผลอัตโนมัติ'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
