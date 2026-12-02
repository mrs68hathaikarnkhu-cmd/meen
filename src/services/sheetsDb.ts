import { ASSESSMENT_QUESTIONS, RESULT_CRITERIA, calculateAssessmentScores } from '../data/assessmentSpec';
import {
  AssessmentLogRecord,
  GenderCode,
  MemberRecord,
  PublicMember,
  SheetConnectionInfo,
} from '../types/health';
import { hashPassword, verifyPassword } from '../utils/crypto';

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE_FILES_BASE = 'https://www.googleapis.com/drive/v3/files';
export const DEFAULT_DB_SHEET_TITLE = 'แบบประเมินสุขภาพระบบย่อยอาหาร_DB';
export const DEFAULT_SPREADSHEET_ID = '1lcyq2BRzYte5F9C3bjGh7X6OaIVXJW64M8kJrqvNF80';

export const SHEET_TABS = {
  MEMBER: 'MEMBER',
  ASSESSMENT_LOG: 'ASSESSMENT_LOG',
  QUESTIONS: 'QUESTIONS',
  RESULT_CRITERIA: 'RESULT_CRITERIA',
} as const;

const MEMBER_HEADERS = [
  'member_id',
  'username',
  'password',
  'full_name',
  'gender',
  'age',
  'created_at',
];

const ASSESSMENT_LOG_HEADERS = [
  'log_id',
  'member_id',
  'criteria_id',
  'q1_to_q6_detail',
  'upper_gi_score',
  'lower_gi_score',
  'total_score',
  'risk_status',
  'assessed_at',
];

const QUESTIONS_HEADERS = ['question_id', 'category', 'title', 'question_text'];

const RESULT_CRITERIA_HEADERS = [
  'criteria_id',
  'min_score',
  'max_score',
  'color_label',
  'risk_level',
  'emoji',
  'summary',
];

export class SheetsApiError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
  }
}

async function googleFetch<T>(url: string, accessToken: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let errorMessage = `เกิดข้อผิดพลาดในการเชื่อมต่อ Google Sheets (รหัส ${res.status})`;
    try {
      const payload = await res.json();
      if (payload?.error?.message) {
        if (res.status === 401) {
          errorMessage = 'สิทธิ์การเชื่อมต่อ Google หมดอายุ กรุณาเข้าสู่ระบบ Google ใหม่อีกครั้ง';
        } else if (res.status === 403) {
          errorMessage = 'ไม่มีสิทธิ์เข้าถึงไฟล์ Google Sheet นี้ กรุณาตรวจสอบสิทธิ์การอนุญาต';
        } else if (res.status === 404) {
          errorMessage = 'ไม่พบ Google Sheet ที่ระบุ กรุณาตรวจสอบลิงก์หรือรหัสไฟล์';
        } else {
          errorMessage = `Google API: ${payload.error.message}`;
        }
      }
    } catch {
      // keep default Thai message
    }
    throw new SheetsApiError(errorMessage, res.status);
  }

  return res.json() as Promise<T>;
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }

  if (/^[a-zA-Z0-9-_]{15,}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

interface SpreadsheetMetadataResponse {
  spreadsheetId: string;
  properties: { title: string };
  sheets: Array<{ properties: { sheetId: number; title: string } }>;
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SheetConnectionInfo> {
  const meta = await googleFetch<SpreadsheetMetadataResponse>(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,properties.title,sheets.properties(sheetId,title)`,
    accessToken
  );

  return {
    spreadsheetId: meta.spreadsheetId,
    title: meta.properties.title,
    url: `https://docs.google.com/spreadsheets/d/${meta.spreadsheetId}/edit`,
    tabs: (meta.sheets ?? []).map((s) => s.properties.title),
  };
}

async function isTabHeaderEmpty(
  accessToken: string,
  spreadsheetId: string,
  tabName: string
): Promise<boolean> {
  const res = await googleFetch<ValuesGetResponse>(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${tabName}!A1:I1`
    )}`,
    accessToken
  );
  const firstRow = res.values?.[0] ?? [];
  return firstRow.every((cell) => !String(cell ?? '').trim());
}

export interface SchemaInspectionResult {
  info: SheetConnectionInfo;
  missingTabs: string[];
  emptyTabsNeedingSetup: string[];
}

export async function inspectDatabaseSchema(
  accessToken: string,
  spreadsheetId: string
): Promise<SchemaInspectionResult> {
  const info = await getSpreadsheetMetadata(accessToken, spreadsheetId);
  const existingTabs = new Set(info.tabs);

  const requiredTabs = [
    SHEET_TABS.MEMBER,
    SHEET_TABS.ASSESSMENT_LOG,
    SHEET_TABS.QUESTIONS,
    SHEET_TABS.RESULT_CRITERIA,
  ];

  const missingTabs = requiredTabs.filter((tab) => !existingTabs.has(tab));
  const presentRequiredTabs = requiredTabs.filter((tab) => existingTabs.has(tab));

  const emptyChecks = await Promise.all(
    presentRequiredTabs.map(async (tab) => ({
      tab,
      isEmpty: await isTabHeaderEmpty(accessToken, spreadsheetId, tab),
    }))
  );

  const emptyTabsNeedingSetup = emptyChecks
    .filter((c) => c.isEmpty)
    .map((c) => c.tab);

  return {
    info,
    missingTabs,
    emptyTabsNeedingSetup,
  };
}

async function seedQuestionsAndCriteria(
  accessToken: string,
  spreadsheetId: string,
  tabsToSeed: { questions: boolean; criteria: boolean }
) {
  const data: Array<{ range: string; values: (string | number)[][] }> = [];

  if (tabsToSeed.questions) {
    data.push({
      range: `${SHEET_TABS.QUESTIONS}!A1:D${ASSESSMENT_QUESTIONS.length + 1}`,
      values: [
        QUESTIONS_HEADERS,
        ...ASSESSMENT_QUESTIONS.map((q) => [
          q.question_id,
          q.categoryLabel,
          q.title,
          q.question_text,
        ]),
      ],
    });
  }

  if (tabsToSeed.criteria) {
    data.push({
      range: `${SHEET_TABS.RESULT_CRITERIA}!A1:G${RESULT_CRITERIA.length + 1}`,
      values: [
        RESULT_CRITERIA_HEADERS,
        ...RESULT_CRITERIA.map((c) => [
          c.criteria_id,
          c.min_score,
          c.max_score,
          c.color_label,
          c.risk_level,
          c.emoji,
          c.summary,
        ]),
      ],
    });
  }

  if (data.length > 0) {
    await googleFetch(
      `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          valueInputOption: 'USER_ENTERED',
          data,
        }),
      }
    );
  }
}

export async function ensureDatabaseSchema(
  accessToken: string,
  spreadsheetId: string
): Promise<SheetConnectionInfo> {
  const { missingTabs, emptyTabsNeedingSetup } = await inspectDatabaseSchema(
    accessToken,
    spreadsheetId
  );

  if (missingTabs.length > 0) {
    await googleFetch(
      `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: missingTabs.map((title) => ({
            addSheet: {
              properties: {
                title,
                gridProperties: { frozenRowCount: 1 },
              },
            },
          })),
        }),
      }
    );
  }

  const tabsNeedingHeaders = new Set([...missingTabs, ...emptyTabsNeedingSetup]);

  const headerWrites: Array<{ range: string; values: string[][] }> = [];
  if (tabsNeedingHeaders.has(SHEET_TABS.MEMBER)) {
    headerWrites.push({
      range: `${SHEET_TABS.MEMBER}!A1:G1`,
      values: [MEMBER_HEADERS],
    });
  }
  if (tabsNeedingHeaders.has(SHEET_TABS.ASSESSMENT_LOG)) {
    headerWrites.push({
      range: `${SHEET_TABS.ASSESSMENT_LOG}!A1:I1`,
      values: [ASSESSMENT_LOG_HEADERS],
    });
  }

  if (headerWrites.length > 0) {
    await googleFetch(
      `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          valueInputOption: 'USER_ENTERED',
          data: headerWrites,
        }),
      }
    );
  }

  await seedQuestionsAndCriteria(accessToken, spreadsheetId, {
    questions: tabsNeedingHeaders.has(SHEET_TABS.QUESTIONS),
    criteria: tabsNeedingHeaders.has(SHEET_TABS.RESULT_CRITERIA),
  });

  return getSpreadsheetMetadata(accessToken, spreadsheetId);
}

export async function findOrCreateDatabaseSpreadsheet(
  accessToken: string
): Promise<SheetConnectionInfo> {
  const q = encodeURIComponent(
    `name='${DEFAULT_DB_SHEET_TITLE}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`
  );
  const driveRes = await googleFetch<{
    files?: Array<{ id: string; name: string }>;
  }>(`${DRIVE_FILES_BASE}?q=${q}&fields=files(id,name)&pageSize=5`, accessToken);

  if (driveRes.files && driveRes.files.length > 0) {
    const info = await ensureDatabaseSchema(accessToken, driveRes.files[0].id);
    return { ...info, isNewlyCreated: false };
  }

  const created = await googleFetch<SpreadsheetMetadataResponse>(SHEETS_BASE, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title: DEFAULT_DB_SHEET_TITLE,
        locale: 'th_TH',
      },
      sheets: [
        { properties: { title: SHEET_TABS.MEMBER, gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: SHEET_TABS.ASSESSMENT_LOG, gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: SHEET_TABS.QUESTIONS, gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: SHEET_TABS.RESULT_CRITERIA, gridProperties: { frozenRowCount: 1 } } },
      ],
    }),
  });

  await googleFetch(
    `${SHEETS_BASE}/${encodeURIComponent(created.spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: `${SHEET_TABS.MEMBER}!A1:G1`, values: [MEMBER_HEADERS] },
          { range: `${SHEET_TABS.ASSESSMENT_LOG}!A1:I1`, values: [ASSESSMENT_LOG_HEADERS] },
        ],
      }),
    }
  );

  await seedQuestionsAndCriteria(accessToken, created.spreadsheetId, {
    questions: true,
    criteria: true,
  });

  const info = await getSpreadsheetMetadata(accessToken, created.spreadsheetId);
  return { ...info, isNewlyCreated: true };
}

interface ValuesGetResponse {
  range: string;
  values?: string[][];
}

export async function fetchAllMembers(
  accessToken: string,
  spreadsheetId: string
): Promise<MemberRecord[]> {
  const res = await googleFetch<ValuesGetResponse>(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${SHEET_TABS.MEMBER}!A2:G`
    )}`,
    accessToken
  );

  const rows = res.values ?? [];
  return rows
    .filter((row) => row.length >= 2 && Boolean(row[0]))
    .map((row) => ({
      member_id: String(row[0] ?? '').trim(),
      username: String(row[1] ?? '').trim(),
      password: String(row[2] ?? '').trim(),
      full_name: String(row[3] ?? '').trim(),
      gender: (['M', 'F', 'O'].includes(String(row[4] ?? '').trim())
        ? String(row[4]).trim()
        : 'O') as GenderCode,
      age: Number(row[5] ?? 0),
      created_at: String(row[6] ?? '').trim(),
    }));
}

export async function fetchPublicMembers(
  accessToken: string,
  spreadsheetId: string
): Promise<PublicMember[]> {
  const members = await fetchAllMembers(accessToken, spreadsheetId);
  return members.map(({ password: _pwd, ...rest }) => rest);
}

export interface RegisterMemberInput {
  username: string;
  password: string;
  full_name: string;
  gender: GenderCode;
  age: number;
}

export async function registerMemberInSheet(
  accessToken: string,
  spreadsheetId: string,
  input: RegisterMemberInput
): Promise<PublicMember> {
  const username = input.username.trim();
  const fullName = input.full_name.trim();

  if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username)) {
    throw new Error('ชื่อผู้ใช้งานต้องยาว 3–30 ตัวอักษร (ใช้ตัวอักษรภาษาอังกฤษ ตัวเลข หรือ _ . - เท่านั้น)');
  }
  if (input.password.length < 6) {
    throw new Error('รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
  }
  if (fullName.length < 2) {
    throw new Error('กรุณากรอกชื่อ-นามสกุลให้ถูกต้อง');
  }
  if (!Number.isInteger(input.age) || input.age < 1 || input.age > 120) {
    throw new Error('กรุณากรอกอายุเป็นตัวเลขระหว่าง 1 ถึง 120 ปี');
  }

  const existing = await fetchAllMembers(accessToken, spreadsheetId);
  const duplicate = existing.some(
    (m) => m.username.toLowerCase() === username.toLowerCase()
  );
  if (duplicate) {
    throw new Error(`ชื่อบัญชีผู้ใช้งาน "${username}" ถูกใช้งานแล้ว กรุณาใช้ชื่ออื่น`);
  }

  const nextIndex = existing.length + 1;
  const memberId = `MEM-${String(nextIndex).padStart(4, '0')}`;
  const passwordHash = await hashPassword(input.password);
  const createdAt = new Date().toISOString();

  await googleFetch(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${SHEET_TABS.MEMBER}!A:G`
    )}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [
          [
            memberId,
            username,
            passwordHash,
            fullName,
            input.gender,
            input.age,
            createdAt,
          ],
        ],
      }),
    }
  );

  return {
    member_id: memberId,
    username,
    full_name: fullName,
    gender: input.gender,
    age: input.age,
    created_at: createdAt,
  };
}

export async function authenticateMemberInSheet(
  accessToken: string,
  spreadsheetId: string,
  username: string,
  password: string
): Promise<PublicMember> {
  const trimmedUsername = username.trim();
  if (!trimmedUsername || !password) {
    throw new Error('กรุณากรอกชื่อผู้ใช้งานและรหัสผ่านให้ครบถ้วน');
  }

  const members = await fetchAllMembers(accessToken, spreadsheetId);
  const matched = members.find(
    (m) => m.username.toLowerCase() === trimmedUsername.toLowerCase()
  );

  if (!matched) {
    throw new Error('ไม่พบบัญชีผู้ใช้งานนี้ในระบบ หรือรหัสผ่านไม่ถูกต้อง');
  }

  const valid = await verifyPassword(password, matched.password);
  if (!valid) {
    throw new Error('ไม่พบบัญชีผู้ใช้งานนี้ในระบบ หรือรหัสผ่านไม่ถูกต้อง');
  }

  const { password: _pwd, ...publicMember } = matched;
  return publicMember;
}

export async function fetchAllAssessments(
  accessToken: string,
  spreadsheetId: string
): Promise<AssessmentLogRecord[]> {
  const res = await googleFetch<ValuesGetResponse>(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${SHEET_TABS.ASSESSMENT_LOG}!A2:I`
    )}`,
    accessToken
  );

  const rows = res.values ?? [];
  return rows
    .filter((row) => row.length >= 8 && Boolean(row[0]))
    .map((row) => ({
      log_id: String(row[0] ?? '').trim(),
      member_id: String(row[1] ?? '').trim(),
      criteria_id: Number(row[2] ?? 1),
      q1_to_q6_detail: String(row[3] ?? '').trim(),
      upper_gi_score: Number(row[4] ?? 0),
      lower_gi_score: Number(row[5] ?? 0),
      total_score: Number(row[6] ?? 0),
      risk_status: String(row[7] ?? '').trim(),
      assessed_at: String(row[8] ?? '').trim(),
    }));
}

export async function saveAssessmentToSheet(
  accessToken: string,
  spreadsheetId: string,
  memberId: string,
  answers: number[]
): Promise<AssessmentLogRecord> {
  const { upperGiScore, lowerGiScore, totalScore, criteria } =
    calculateAssessmentScores(answers);

  const existingLogs = await fetchAllAssessments(accessToken, spreadsheetId);
  const logId = `LOG-${String(existingLogs.length + 1).padStart(4, '0')}`;
  const detail = answers.join(',');
  const assessedAt = new Date().toISOString();

  await googleFetch(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${SHEET_TABS.ASSESSMENT_LOG}!A:I`
    )}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [
          [
            logId,
            memberId,
            criteria.criteria_id,
            detail,
            upperGiScore,
            lowerGiScore,
            totalScore,
            criteria.risk_level,
            assessedAt,
          ],
        ],
      }),
    }
  );

  return {
    log_id: logId,
    member_id: memberId,
    criteria_id: criteria.criteria_id,
    q1_to_q6_detail: detail,
    upper_gi_score: upperGiScore,
    lower_gi_score: lowerGiScore,
    total_score: totalScore,
    risk_status: criteria.risk_level,
    assessed_at: assessedAt,
  };
}
