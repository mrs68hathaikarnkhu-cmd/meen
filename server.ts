import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const SPREADSHEET_ID =
  (process.env.GOOGLE_SPREADSHEET_ID || '1lcyq2BRzYte5F9C3bjGh7X6OaIVXJW64M8kJrqvNF80').trim();
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'health-db.json');

const SHEET_TABS = {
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

const QUESTIONS_SEED = [
  ['question_id', 'category', 'title', 'question_text'],
  [
    1,
    'ทางเดินอาหารส่วนบน (Upper GI)',
    'อาการปวดท้องหรือปวดมวนบริเวณลิ้นปี่',
    'คุณมีอาการปวดแสบหรือปวดมวนท้องช่วงบนบ่อยเพียงใด?',
  ],
  [
    2,
    'ทางเดินอาหารส่วนบน (Upper GI)',
    'อาการแสบร้อนกลางอก (กรดไหลย้อน)',
    'คุณมีอาการแสบร้อนบริเวณหน้าอกหรือมีน้ำรสเปรี้ยว/ขมไหลย้อนขึ้นมาในลำคอหรือไม่?',
  ],
  [
    3,
    'ทางเดินอาหารส่วนบน (Upper GI)',
    'อาการท้องอืดและมีแก๊สในกระเพาะ',
    'คุณรู้สึกแน่นท้อง ท้องอืด มีลมในท้อง หรือเรอบ่อยหลังรับประทานอาหารหรือไม่?',
  ],
  [
    4,
    'ทางเดินอาหารส่วนล่าง (Lower GI)',
    'อาการคลื่นไส้หรือพะอืดพะอม',
    'คุณรู้สึกคลื่นไส้ อยากอาเจียน หรือเบื่ออาหารโดยไม่ทราบสาเหตุหรือไม่?',
  ],
  [
    5,
    'ทางเดินอาหารส่วนล่าง (Lower GI)',
    'อาการท้องผูก (ขับถ่ายยาก)',
    'คุณถ่ายอุจจาระน้อยกว่า 3 ครั้งต่อสัปดาห์ อุจจาระแข็ง หรือต้องออกแรงเบ่งมากหรือไม่?',
  ],
  [
    6,
    'ทางเดินอาหารส่วนล่าง (Lower GI)',
    'อาการท้องเสียหรือถ่ายเหลว',
    'คุณมีอาการถ่ายอุจจาระเหลวเป็นน้ำ หรือปวดถ่ายกะทันหันบ่อยครั้งหรือไม่?',
  ],
];

const CRITERIA_SEED = [
  ['criteria_id', 'min_score', 'max_score', 'color_label', 'risk_level', 'emoji', 'summary'],
  [
    1,
    0,
    4,
    'สีเขียว (ปกติ)',
    'สุขภาพระบบย่อยอาหารดี (ความเสี่ยงต่ำ)',
    '😊',
    'ระบบทางเดินอาหารของคุณทำงานได้สมดุลดี แทบไม่พบอาการรบกวนที่เป็นสัญญาณอันตราย',
  ],
  [
    2,
    5,
    9,
    'สีเหลือง (เฝ้าระวัง)',
    'มีความเสี่ยงเล็กน้อย (เริ่มมีอาการเบื้องต้น)',
    '🙂',
    'เริ่มพบอาการไม่สบายท้องเป็นครั้งคราว มักสัมพันธ์กับพฤติกรรมการกิน ความเครียด หรือเวลาพักผ่อน',
  ],
  [
    3,
    10,
    14,
    'สีส้ม (เสี่ยงปานกลาง)',
    'มีความเสี่ยงปานกลาง (อาการรบกวนประจำ)',
    '😟',
    'อาการทางเดินอาหารเกิดขึ้นบ่อยจนอาจรบกวนกิจวัตรประจำวัน ควรปรับพฤติกรรมอย่างจริงจังและปรึกษาผู้เชี่ยวชาญ',
  ],
  [
    4,
    15,
    18,
    'สีแดง (เสี่ยงสูง)',
    'มีความเสี่ยงสูง (อาการรุนแรง/เรื้อรัง)',
    '😰',
    'คะแนนอยู่ในระดับสูง บ่งชี้ว่ามีอาการทางเดินอาหารหลายด้านหรือรุนแรงต่อเนื่อง ควรพบแพทย์เพื่อตรวจวินิจฉัย',
  ],
];

interface MemberRecord {
  member_id: string;
  username: string;
  password: string;
  full_name: string;
  gender: 'M' | 'F' | 'O';
  age: number;
  created_at: string;
}

interface PublicMember {
  member_id: string;
  username: string;
  full_name: string;
  gender: 'M' | 'F' | 'O';
  age: number;
  created_at: string;
}

interface AssessmentLogRecord {
  log_id: string;
  member_id: string;
  criteria_id: number;
  q1_to_q6_detail: string;
  upper_gi_score: number;
  lower_gi_score: number;
  total_score: number;
  risk_status: string;
  assessed_at: string;
}

interface LocalDatabase {
  members: MemberRecord[];
  logs: AssessmentLogRecord[];
}

interface ServiceAccountCreds {
  client_email: string;
  private_key: string;
}

// Local File Database Helpers
function ensureLocalDb(): LocalDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial: LocalDatabase = { members: [], logs: [] };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
    return {
      members: Array.isArray(parsed.members) ? parsed.members : [],
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
    };
  } catch {
    return { members: [], logs: [] };
  }
}

function saveLocalDb(db: LocalDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

// Password Hashing (scrypt + random salt + constant-time verify)
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  try {
    const salt = parts[1];
    const expected = Buffer.from(parts[2], 'hex');
    const derived = crypto.scryptSync(password, salt, 64);
    if (expected.length !== derived.length) return false;
    return crypto.timingSafeEqual(expected, derived);
  } catch {
    return false;
  }
}

// Signed Session Token (HMAC-SHA256)
function createSessionToken(member: PublicMember): string {
  const payloadObj = {
    sub: member.member_id,
    username: member.username,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifySessionToken(token: string): { sub: string; username: string } | null {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payloadB64 = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      sub?: string;
      username?: string;
      exp?: number;
    };
    if (!parsed.sub || !parsed.username || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return { sub: parsed.sub, username: parsed.username };
  } catch {
    return null;
  }
}

function toPublicMember(member: MemberRecord): PublicMember {
  return {
    member_id: member.member_id,
    username: member.username,
    full_name: member.full_name,
    gender: member.gender,
    age: member.age,
    created_at: member.created_at,
  };
}

// Service Account JWT Auth for Automatic Google Sheets Access
let cachedServiceToken: { token: string; expiresAt: number } | null = null;
let lastSyncError: string | null = null;
let schemaInitialized = false;

function getServiceAccountCreds(): ServiceAccountCreds | null {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ServiceAccountCreds>;
    if (parsed.client_email && parsed.private_key) {
      return {
        client_email: parsed.client_email,
        private_key: parsed.private_key.replace(/\\n/g, '\n'),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function getValidatedAppsScriptUrl(): string | null {
  const raw = process.env.GOOGLE_APPS_SCRIPT_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'script.google.com' ||
        parsed.hostname === 'script.googleusercontent.com')
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getSyncMode(): 'service_account' | 'apps_script' | 'local_store' {
  if (getServiceAccountCreds()) return 'service_account';
  if (getValidatedAppsScriptUrl()) return 'apps_script';
  return 'local_store';
}

async function getServiceAccountAccessToken(): Promise<string | null> {
  const creds = getServiceAccountCreds();
  if (!creds) return null;

  if (cachedServiceToken && cachedServiceToken.expiresAt > Date.now() + 60_000) {
    return cachedServiceToken.token;
  }

  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claimSet = Buffer.from(
    JSON.stringify({
      iss: creds.client_email,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  ).toString('base64url');

  const signInput = `${header}.${claimSet}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signInput);
  const signature = signer.sign(creds.private_key, 'base64url');
  const assertion = `${signInput}.${signature}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Service Account token error (${res.status}): ${text}`);
  }

  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedServiceToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
  };
  return cachedServiceToken.token;
}

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

async function ensureSheetSchemaIfServiceAccount(token: string): Promise<void> {
  if (schemaInitialized) return;
  const metaRes = await fetch(
    `${SHEETS_BASE}/${encodeURIComponent(SPREADSHEET_ID)}?fields=sheets.properties.title`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!metaRes.ok) {
    throw new Error(`ไม่สามารถเข้าถึง Google Sheet ${SPREADSHEET_ID} (${metaRes.status})`);
  }
  const meta = (await metaRes.json()) as {
    sheets?: Array<{ properties: { title: string } }>;
  };
  const existing = new Set((meta.sheets ?? []).map((s) => s.properties.title));
  const required = [
    SHEET_TABS.MEMBER,
    SHEET_TABS.ASSESSMENT_LOG,
    SHEET_TABS.QUESTIONS,
    SHEET_TABS.RESULT_CRITERIA,
  ];
  const missing = required.filter((t) => !existing.has(t));

  if (missing.length > 0) {
    await fetch(`${SHEETS_BASE}/${encodeURIComponent(SPREADSHEET_ID)}:batchUpdate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: missing.map((title) => ({
          addSheet: {
            properties: { title, gridProperties: { frozenRowCount: 1 } },
          },
        })),
      }),
    });
  }

  const batchData: Array<{ range: string; values: (string | number)[][] }> = [];
  if (missing.includes(SHEET_TABS.MEMBER)) {
    batchData.push({ range: `${SHEET_TABS.MEMBER}!A1:G1`, values: [MEMBER_HEADERS] });
  }
  if (missing.includes(SHEET_TABS.ASSESSMENT_LOG)) {
    batchData.push({
      range: `${SHEET_TABS.ASSESSMENT_LOG}!A1:I1`,
      values: [ASSESSMENT_LOG_HEADERS],
    });
  }
  if (missing.includes(SHEET_TABS.QUESTIONS)) {
    batchData.push({ range: `${SHEET_TABS.QUESTIONS}!A1:D7`, values: QUESTIONS_SEED });
  }
  if (missing.includes(SHEET_TABS.RESULT_CRITERIA)) {
    batchData.push({ range: `${SHEET_TABS.RESULT_CRITERIA}!A1:G5`, values: CRITERIA_SEED });
  }

  if (batchData.length > 0) {
    await fetch(`${SHEETS_BASE}/${encodeURIComponent(SPREADSHEET_ID)}/values:batchUpdate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data: batchData }),
    });
  }
  schemaInitialized = true;
}

async function syncFromGoogleSheets(): Promise<LocalDatabase> {
  const local = ensureLocalDb();
  const mode = getSyncMode();

  if (mode === 'service_account') {
    try {
      const token = await getServiceAccountAccessToken();
      if (!token) return local;
      await ensureSheetSchemaIfServiceAccount(token);

      const [memberRes, logRes] = await Promise.all([
        fetch(
          `${SHEETS_BASE}/${encodeURIComponent(SPREADSHEET_ID)}/values/${encodeURIComponent(
            `${SHEET_TABS.MEMBER}!A2:G`
          )}`,
          { headers: { Authorization: `Bearer ${token}` } }
        ),
        fetch(
          `${SHEETS_BASE}/${encodeURIComponent(SPREADSHEET_ID)}/values/${encodeURIComponent(
            `${SHEET_TABS.ASSESSMENT_LOG}!A2:I`
          )}`,
          { headers: { Authorization: `Bearer ${token}` } }
        ),
      ]);

      if (memberRes.ok && logRes.ok) {
        const mJson = (await memberRes.json()) as { values?: string[][] };
        const lJson = (await logRes.json()) as { values?: string[][] };

        const members: MemberRecord[] = (mJson.values ?? [])
          .filter((r) => r.length >= 2 && Boolean(r[0]))
          .map((r) => ({
            member_id: String(r[0] ?? '').trim(),
            username: String(r[1] ?? '').trim(),
            password: String(r[2] ?? '').trim(),
            full_name: String(r[3] ?? '').trim(),
            gender: (['M', 'F', 'O'].includes(String(r[4] ?? '').trim())
              ? String(r[4]).trim()
              : 'O') as 'M' | 'F' | 'O',
            age: Number(r[5] ?? 0),
            created_at: String(r[6] ?? '').trim(),
          }));

        const logs: AssessmentLogRecord[] = (lJson.values ?? [])
          .filter((r) => r.length >= 8 && Boolean(r[0]))
          .map((r) => ({
            log_id: String(r[0] ?? '').trim(),
            member_id: String(r[1] ?? '').trim(),
            criteria_id: Number(r[2] ?? 1),
            q1_to_q6_detail: String(r[3] ?? '').trim(),
            upper_gi_score: Number(r[4] ?? 0),
            lower_gi_score: Number(r[5] ?? 0),
            total_score: Number(r[6] ?? 0),
            risk_status: String(r[7] ?? '').trim(),
            assessed_at: String(r[8] ?? '').trim(),
          }));

        const merged: LocalDatabase = { members, logs };
        saveLocalDb(merged);
        lastSyncError = null;
        return merged;
      }
    } catch (err) {
      lastSyncError = err instanceof Error ? err.message : 'Service Account sync failed';
    }
  } else if (mode === 'apps_script') {
    const scriptUrl = getValidatedAppsScriptUrl();
    if (scriptUrl) {
      try {
        const url = new URL(scriptUrl);
        url.searchParams.set('action', 'readAll');
        url.searchParams.set('spreadsheetId', SPREADSHEET_ID);
        const res = await fetch(url.toString());
        if (res.ok) {
          const payload = (await res.json()) as {
            members?: MemberRecord[];
            logs?: AssessmentLogRecord[];
          };
          if (Array.isArray(payload.members) && Array.isArray(payload.logs)) {
            const merged: LocalDatabase = {
              members: payload.members,
              logs: payload.logs,
            };
            saveLocalDb(merged);
            lastSyncError = null;
            return merged;
          }
        }
      } catch (err) {
        lastSyncError = err instanceof Error ? err.message : 'Apps Script sync failed';
      }
    }
  }

  return local;
}

async function appendMemberToGoogleSheet(member: MemberRecord): Promise<boolean> {
  const mode = getSyncMode();
  if (mode === 'service_account') {
    try {
      const token = await getServiceAccountAccessToken();
      if (!token) return false;
      await ensureSheetSchemaIfServiceAccount(token);
      const res = await fetch(
        `${SHEETS_BASE}/${encodeURIComponent(SPREADSHEET_ID)}/values/${encodeURIComponent(
          `${SHEET_TABS.MEMBER}!A:G`
        )}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            values: [
              [
                member.member_id,
                member.username,
                member.password,
                member.full_name,
                member.gender,
                member.age,
                member.created_at,
              ],
            ],
          }),
        }
      );
      if (!res.ok) {
        throw new Error(`Sheets append member failed (${res.status})`);
      }
      lastSyncError = null;
      return true;
    } catch (err) {
      lastSyncError = err instanceof Error ? err.message : 'Failed to append member';
      return false;
    }
  }

  if (mode === 'apps_script') {
    const scriptUrl = getValidatedAppsScriptUrl();
    if (!scriptUrl) return false;
    try {
      const res = await fetch(scriptUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'appendMember',
          spreadsheetId: SPREADSHEET_ID,
          member,
        }),
      });
      if (!res.ok) throw new Error(`Apps Script error (${res.status})`);
      lastSyncError = null;
      return true;
    } catch (err) {
      lastSyncError = err instanceof Error ? err.message : 'Apps Script append failed';
      return false;
    }
  }

  return false;
}

async function appendAssessmentToGoogleSheet(log: AssessmentLogRecord): Promise<boolean> {
  const mode = getSyncMode();
  if (mode === 'service_account') {
    try {
      const token = await getServiceAccountAccessToken();
      if (!token) return false;
      await ensureSheetSchemaIfServiceAccount(token);
      const res = await fetch(
        `${SHEETS_BASE}/${encodeURIComponent(SPREADSHEET_ID)}/values/${encodeURIComponent(
          `${SHEET_TABS.ASSESSMENT_LOG}!A:I`
        )}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            values: [
              [
                log.log_id,
                log.member_id,
                log.criteria_id,
                log.q1_to_q6_detail,
                log.upper_gi_score,
                log.lower_gi_score,
                log.total_score,
                log.risk_status,
                log.assessed_at,
              ],
            ],
          }),
        }
      );
      if (!res.ok) {
        throw new Error(`Sheets append log failed (${res.status})`);
      }
      lastSyncError = null;
      return true;
    } catch (err) {
      lastSyncError = err instanceof Error ? err.message : 'Failed to append assessment';
      return false;
    }
  }

  if (mode === 'apps_script') {
    const scriptUrl = getValidatedAppsScriptUrl();
    if (!scriptUrl) return false;
    try {
      const res = await fetch(scriptUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'appendAssessment',
          spreadsheetId: SPREADSHEET_ID,
          log,
        }),
      });
      if (!res.ok) throw new Error(`Apps Script error (${res.status})`);
      lastSyncError = null;
      return true;
    } catch (err) {
      lastSyncError = err instanceof Error ? err.message : 'Apps Script append failed';
      return false;
    }
  }

  return false;
}

function interpretTotalScore(totalScore: number): {
  criteria_id: number;
  risk_status: string;
} {
  if (totalScore <= 4) {
    return { criteria_id: 1, risk_status: 'สุขภาพระบบย่อยอาหารดี (ความเสี่ยงต่ำ)' };
  }
  if (totalScore <= 9) {
    return { criteria_id: 2, risk_status: 'มีความเสี่ยงเล็กน้อย (เริ่มมีอาการเบื้องต้น)' };
  }
  if (totalScore <= 14) {
    return { criteria_id: 3, risk_status: 'มีความเสี่ยงปานกลาง (อาการรบกวนประจำ)' };
  }
  return { criteria_id: 4, risk_status: 'มีความเสี่ยงสูง (อาการรุนแรง/เรื้อรัง)' };
}

interface AuthenticatedRequest extends Request {
  authMemberId?: string;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบสมาชิกก่อนทำรายการ' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const verified = verifySessionToken(token);
  if (!verified) {
    res.status(401).json({ error: 'เซสชันหมดอายุหรือไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่' });
    return;
  }
  req.authMemberId = verified.sub;
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      spreadsheetId: SPREADSHEET_ID,
      syncMode: getSyncMode(),
    });
  });

  app.post('/api/auth/register', async (req, res) => {
    try {
      const body = req.body as {
        username?: unknown;
        password?: unknown;
        full_name?: unknown;
        gender?: unknown;
        age?: unknown;
      };

      const username = typeof body.username === 'string' ? body.username.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : '';
      const gender = typeof body.gender === 'string' ? body.gender.trim() : '';
      const age = Number(body.age);

      if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username)) {
        res.status(400).json({
          error:
            'ชื่อบัญชีผู้ใช้งานต้องยาว 3–30 ตัวอักษร (ใช้ตัวอักษรภาษาอังกฤษ ตัวเลข หรือ _ . - เท่านั้น)',
        });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร' });
        return;
      }
      if (fullName.length < 2) {
        res.status(400).json({ error: 'กรุณากรอกชื่อ-นามสกุลให้ถูกต้อง' });
        return;
      }
      if (gender !== 'M' && gender !== 'F' && gender !== 'O') {
        res.status(400).json({ error: 'กรุณาเลือกเพศให้ถูกต้อง' });
        return;
      }
      if (!Number.isInteger(age) || age < 1 || age > 120) {
        res.status(400).json({ error: 'กรุณากรอกอายุเป็นจำนวนเต็มระหว่าง 1 ถึง 120 ปี' });
        return;
      }

      const db = await syncFromGoogleSheets();
      const duplicate = db.members.some(
        (m) => m.username.toLowerCase() === username.toLowerCase()
      );
      if (duplicate) {
        res
          .status(409)
          .json({ error: `ชื่อบัญชีผู้ใช้งาน "${username}" ถูกใช้งานแล้ว กรุณาใช้ชื่ออื่น` });
        return;
      }

      const memberId = `MEM-${String(db.members.length + 1).padStart(4, '0')}`;
      const createdAt = new Date().toISOString();
      const record: MemberRecord = {
        member_id: memberId,
        username,
        password: hashPassword(password),
        full_name: fullName,
        gender,
        age,
        created_at: createdAt,
      };

      db.members.push(record);
      saveLocalDb(db);
      const syncedToSheet = await appendMemberToGoogleSheet(record);

      const publicMember = toPublicMember(record);
      const token = createSessionToken(publicMember);
      res.status(201).json({ token, member: publicMember, syncedToSheet });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'ไม่สามารถสมัครสมาชิกได้',
      });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const body = req.body as { username?: unknown; password?: unknown };
      const username = typeof body.username === 'string' ? body.username.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (!username || !password) {
        res.status(400).json({ error: 'กรุณากรอกชื่อบัญชีผู้ใช้งานและรหัสผ่านให้ครบถ้วน' });
        return;
      }

      const db = await syncFromGoogleSheets();
      const matched = db.members.find(
        (m) => m.username.toLowerCase() === username.toLowerCase()
      );
      if (!matched || !verifyPassword(password, matched.password)) {
        res
          .status(401)
          .json({ error: 'ไม่พบบัญชีผู้ใช้งานนี้ในระบบ หรือรหัสผ่านไม่ถูกต้อง' });
        return;
      }

      const publicMember = toPublicMember(matched);
      const token = createSessionToken(publicMember);
      res.json({ token, member: publicMember });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบได้',
      });
    }
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = ensureLocalDb();
    const member = db.members.find((m) => m.member_id === req.authMemberId);
    if (!member) {
      res.status(401).json({ error: 'ไม่พบข้อมูลสมาชิก' });
      return;
    }
    res.json({ member: toPublicMember(member) });
  });

  app.post('/api/assessments', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as { answers?: unknown };
      const answers = body.answers;
      if (
        !Array.isArray(answers) ||
        answers.length !== 6 ||
        answers.some((v) => !Number.isInteger(v) || v < 0 || v > 3)
      ) {
        res.status(400).json({ error: 'กรุณาตอบแบบประเมินให้ครบทั้ง 6 ข้อ (0–3 คะแนน)' });
        return;
      }

      const nums = answers as number[];
      const upperGiScore = nums[0] + nums[1] + nums[2];
      const lowerGiScore = nums[3] + nums[4] + nums[5];
      const totalScore = upperGiScore + lowerGiScore;
      const { criteria_id, risk_status } = interpretTotalScore(totalScore);

      const db = await syncFromGoogleSheets();
      const logId = `LOG-${String(db.logs.length + 1).padStart(4, '0')}`;
      const log: AssessmentLogRecord = {
        log_id: logId,
        member_id: req.authMemberId!,
        criteria_id,
        q1_to_q6_detail: nums.join(','),
        upper_gi_score: upperGiScore,
        lower_gi_score: lowerGiScore,
        total_score: totalScore,
        risk_status,
        assessed_at: new Date().toISOString(),
      };

      db.logs.push(log);
      saveLocalDb(db);
      const syncedToSheet = await appendAssessmentToGoogleSheet(log);

      res.status(201).json({ log, syncedToSheet });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกผลการประเมินได้',
      });
    }
  });

  app.get('/api/dashboard', requireAuth, async (_req, res) => {
    try {
      const db = await syncFromGoogleSheets();
      res.json({
        members: db.members.map(toPublicMember),
        logs: db.logs,
        sheetInfo: {
          spreadsheetId: SPREADSHEET_ID,
          title: 'แบบประเมินสุขภาพระบบย่อยอาหาร (Google Sheet)',
          url: `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/edit`,
          tabs: [
            SHEET_TABS.MEMBER,
            SHEET_TABS.ASSESSMENT_LOG,
            SHEET_TABS.QUESTIONS,
            SHEET_TABS.RESULT_CRITERIA,
          ],
          syncMode: getSyncMode(),
          lastSyncError,
        },
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลสถิติได้',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
