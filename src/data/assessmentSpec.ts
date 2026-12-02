import { AssessmentQuestion, GenderCode, ResultCriteria, ScoreOption } from '../types/health';

export const ASSESSMENT_QUESTIONS: AssessmentQuestion[] = [
  {
    question_id: 1,
    category: 'upper',
    categoryLabel: 'ทางเดินอาหารส่วนบน (Upper GI)',
    title: 'อาการปวดท้องหรือปวดมวนบริเวณลิ้นปี่',
    question_text: 'คุณมีอาการปวดแสบหรือปวดมวนท้องช่วงบนบ่อยเพียงใด?',
    clinicalNote: 'ประเมินภาวะระคายเคืองกระเพาะอาหารหรือแผลในกระเพาะอาหารช่วงบน',
  },
  {
    question_id: 2,
    category: 'upper',
    categoryLabel: 'ทางเดินอาหารส่วนบน (Upper GI)',
    title: 'อาการแสบร้อนกลางอก (กรดไหลย้อน)',
    question_text: 'คุณมีอาการแสบร้อนบริเวณหน้าอกหรือมีน้ำรสเปรี้ยว/ขมไหลย้อนขึ้นมาในลำคอหรือไม่?',
    clinicalNote: 'ประเมินอาการกรดไหลย้อน (GERD) และการปิดตัวของหูรูดหลอดอาหาร',
  },
  {
    question_id: 3,
    category: 'upper',
    categoryLabel: 'ทางเดินอาหารส่วนบน (Upper GI)',
    title: 'อาการท้องอืดและมีแก๊สในกระเพาะ',
    question_text: 'คุณรู้สึกแน่นท้อง ท้องอืด มีลมในท้อง หรือเรอบ่อยหลังรับประทานอาหารหรือไม่?',
    clinicalNote: 'ประเมินการทำงานของการย่อยอาหารและการเกิดแก๊สสะสมหลังมื้ออาหาร',
  },
  {
    question_id: 4,
    category: 'lower',
    categoryLabel: 'ทางเดินอาหารส่วนล่าง (Lower GI)',
    title: 'อาการคลื่นไส้หรือพะอืดพะอม',
    question_text: 'คุณรู้สึกคลื่นไส้ อยากอาเจียน หรือเบื่ออาหารโดยไม่ทราบสาเหตุหรือไม่?',
    clinicalNote: 'ประเมินความผิดปกติของการเคลื่อนตัวในระบบทางเดินอาหาร',
  },
  {
    question_id: 5,
    category: 'lower',
    categoryLabel: 'ทางเดินอาหารส่วนล่าง (Lower GI)',
    title: 'อาการท้องผูก (ขับถ่ายยาก)',
    question_text: 'คุณถ่ายอุจจาระน้อยกว่า 3 ครั้งต่อสัปดาห์ อุจจาระแข็ง หรือต้องออกแรงเบ่งมากหรือไม่?',
    clinicalNote: 'ประเมินการทำงานของลำไส้ใหญ่ ปริมาณใยอาหาร และความสม่ำเสมอในการขับถ่าย',
  },
  {
    question_id: 6,
    category: 'lower',
    categoryLabel: 'ทางเดินอาหารส่วนล่าง (Lower GI)',
    title: 'อาการท้องเสียหรือถ่ายเหลว',
    question_text: 'คุณมีอาการถ่ายอุจจาระเหลวเป็นน้ำ หรือปวดถ่ายกะทันหันบ่อยครั้งหรือไม่?',
    clinicalNote: 'ประเมินความไวต่อการกระตุ้นของลำไส้ การติดเชื้อ หรือภาวะลำไส้แปรปรวน',
  },
];

export const SCORE_OPTIONS: ScoreOption[] = [
  {
    score: 0,
    label: 'ไม่เคยมีอาการเลย',
    frequency: '0 วัน / เดือน',
  },
  {
    score: 1,
    label: 'มีอาการเล็กน้อย / นานๆ ครั้ง',
    frequency: '1–3 วัน / เดือน',
  },
  {
    score: 2,
    label: 'มีอาการปานกลาง / บ่อยครั้ง',
    frequency: '1–2 วัน / สัปดาห์',
  },
  {
    score: 3,
    label: 'มีอาการรุนแรง / เกือบทุกวัน',
    frequency: 'มากกว่า 3 วัน / สัปดาห์',
  },
];

export const RESULT_CRITERIA: ResultCriteria[] = [
  {
    criteria_id: 1,
    min_score: 0,
    max_score: 4,
    color_key: 'emerald',
    color_label: 'สีเขียว (ปกติ)',
    risk_level: 'สุขภาพระบบย่อยอาหารดี (ความเสี่ยงต่ำ)',
    emoji: '😊',
    summary:
      'ระบบทางเดินอาหารของคุณทำงานได้สมดุลดี แทบไม่พบอาการรบกวนที่เป็นสัญญาณอันตราย',
    advice: [
      'รับประทานอาหารให้ตรงเวลาครบ 3 มื้อ และเคี้ยวอาหารให้ละเอียดเพื่อช่วยลดภาระของกระเพาะอาหาร',
      'ดื่มน้ำสะอาดให้เพียงพออย่างน้อยวันละ 1.5–2 ลิตร และรับประทานผักผลไม้ที่มีกากใยเป็นประจำ',
      'ออกกำลังกายสม่ำเสมอสัปดาห์ละ 3–5 วัน เพื่อกระตุ้นการเคลื่อนไหวของลำไส้ตามธรรมชาติ',
      'ทำแบบประเมินซ้ำทุก 1–3 เดือน เพื่อติดตามสุขภาพระบบย่อยอาหารอย่างต่อเนื่อง',
    ],
  },
  {
    criteria_id: 2,
    min_score: 5,
    max_score: 9,
    color_key: 'amber',
    color_label: 'สีเหลือง (เฝ้าระวัง)',
    risk_level: 'มีความเสี่ยงเล็กน้อย (เริ่มมีอาการเบื้องต้น)',
    emoji: '🙂',
    summary:
      'เริ่มพบอาการไม่สบายท้องเป็นครั้งคราว มักสัมพันธ์กับพฤติกรรมการกิน ความเครียด หรือเวลาพักผ่อน',
    advice: [
      'หลีกเลี่ยงการนอนราบหรือเอนตัวทันทีหลังรับประทานอาหาร ควรเว้นระยะอย่างน้อย 2–3 ชั่วโมง',
      'ลดปริมาณอาหารรสจัด อาหารทอดมันจัด ชา กาแฟ และเครื่องดื่มอัดลมที่กระตุ้นกรดในกระเพาะ',
      'แบ่งมื้ออาหารเป็นมื้อย่อยๆ พอดีอิ่ม เพื่อลดอาการแน่นท้องและแก๊สสะสมหลังมื้ออาหาร',
      'สังเกตชนิดอาหารที่กระตุ้นอาการ และจัดการความเครียดด้วยการพักผ่อนให้เพียงพอ',
    ],
  },
  {
    criteria_id: 3,
    min_score: 10,
    max_score: 14,
    color_key: 'orange',
    color_label: 'สีส้ม (เสี่ยงปานกลาง)',
    risk_level: 'มีความเสี่ยงปานกลาง (อาการรบกวนประจำ)',
    emoji: '😟',
    summary:
      'อาการทางเดินอาหารเกิดขึ้นบ่อยจนอาจรบกวนกิจวัตรประจำวัน ควรปรับพฤติกรรมอย่างจริงจังและปรึกษาผู้เชี่ยวชาญ',
    advice: [
      'งดอาหารรสเผ็ดจัด เปรี้ยวจัด ของหมักดอง แอลกอฮอล์ และคาเฟอีนอย่างน้อย 2–4 สัปดาห์',
      'หลีกเลี่ยงการใช้ยาแก้ปวดกลุ่ม NSAIDs โดยไม่จำเป็น และปรึกษาเภสัชกรหรือแพทย์ก่อนรับประทานยาลดกรด',
      'จดบันทึกอาการและมื้ออาหารในแต่ละวัน เพื่อตรวจสอบว่าอาการเกิดจากกระเพาะ กรดไหลย้อน หรือลำไส้',
      'หากปรับพฤติกรรม 2 สัปดาห์แล้วอาการไม่ดีขึ้น ควรเข้ารับการตรวจประเมินจากแพทย์',
    ],
  },
  {
    criteria_id: 4,
    min_score: 15,
    max_score: 18,
    color_key: 'red',
    color_label: 'สีแดง (เสี่ยงสูง)',
    risk_level: 'มีความเสี่ยงสูง (อาการรุนแรง/เรื้อรัง)',
    emoji: '😰',
    summary:
      'คะแนนอยู่ในระดับสูง บ่งชี้ว่ามีอาการทางเดินอาหารหลายด้านหรือรุนแรงต่อเนื่อง ควรพบแพทย์เพื่อตรวจวินิจฉัย',
    advice: [
      'แนะนำให้เข้าพบแพทย์หรืออายุรแพทย์เฉพาะทางโรคระบบทางเดินอาหารเพื่อตรวจหาสาเหตุที่แท้จริง',
      'หากมีอาการเตือนร่วมด้วย เช่น น้ำหนักลดโดยไม่ทราบสาเหตุ กลืนลำบาก อาเจียนเป็นเลือด หรือถ่ายดำ ควรรีบพบแพทย์ทันที',
      'รับประทานอาหารอ่อน ย่อยง่าย หลีกเลี่ยงอาหารกระตุ้นทุกชนิดระหว่างรอพบแพทย์',
      'นำประวัติคะแนนจากระบบนี้ (คะแนนส่วนบนและส่วนล่าง) ไปประกอบการซักประวัติกับแพทย์ได้ทันที',
    ],
  },
];

export function calculateAssessmentScores(answers: number[]): {
  upperGiScore: number;
  lowerGiScore: number;
  totalScore: number;
  criteria: ResultCriteria;
} {
  if (answers.length !== 6 || answers.some((v) => !Number.isInteger(v) || v < 0 || v > 3)) {
    throw new Error('กรุณาตอบแบบประเมินให้ครบทั้ง 6 ข้อ (0–3 คะแนนต่อข้อ)');
  }
  const upperGiScore = answers[0] + answers[1] + answers[2];
  const lowerGiScore = answers[3] + answers[4] + answers[5];
  const totalScore = upperGiScore + lowerGiScore;

  const criteria =
    RESULT_CRITERIA.find((c) => totalScore >= c.min_score && totalScore <= c.max_score) ??
    RESULT_CRITERIA[RESULT_CRITERIA.length - 1];

  return { upperGiScore, lowerGiScore, totalScore, criteria };
}

export function getCriteriaByIdOrScore(criteriaId: number, totalScore: number): ResultCriteria {
  return (
    RESULT_CRITERIA.find((c) => c.criteria_id === criteriaId) ??
    RESULT_CRITERIA.find((c) => totalScore >= c.min_score && totalScore <= c.max_score) ??
    RESULT_CRITERIA[0]
  );
}

export function getGenderLabel(gender: GenderCode): string {
  switch (gender) {
    case 'M':
      return 'ชาย';
    case 'F':
      return 'หญิง';
    case 'O':
    default:
      return 'อื่นๆ';
  }
}

export function getSymptomSpecificTips(answers: number[]): string[] {
  const tips: string[] = [];
  if (answers[1] >= 2) {
    tips.push('พบอาการกรดไหลย้อนเด่นชัด: ควรหนุนหัวเตียงสูงเล็กน้อยและงดมื้อดึกก่อนนอน 3 ชั่วโมง');
  }
  if (answers[0] >= 2 || answers[2] >= 2) {
    tips.push('พบอาการปวดลิ้นปี่หรือท้องอืด: ควรลดอาหารมัน นมวัว ถั่ว หรือน้ำอัดลมชั่วคราว');
  }
  if (answers[4] >= 2) {
    tips.push('พบอาการท้องผูกบ่อย: ควรเพิ่มอาหารกากใยละลายน้ำได้ (ข้าวโอ๊ต มะละกอ เมล็ดเจีย) และไม่กลั้นอุจจาระ');
  }
  if (answers[5] >= 2) {
    tips.push('พบอาการถ่ายเหลวบ่อย: ควรจิบน้ำเกลือแร่ทดแทน เลือกทานอาหารปรุงสุกใหม่ และสังเกตอาการแพ้อาหาร');
  }
  return tips;
}

export function formatThaiDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat('th-TH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}
