import { CANDIDATE_FIELDS, EXAM_CONFIG } from '../config.js';

/**
 * Formats a Date into dd/MM/yyyy HH:mm:ss in Vietnam timezone (UTC+7).
 */
export function formatVietnamTimestamp(date = new Date()) {
  const parts = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const get = (type) => parts.find((p) => p.type === type)?.value || '';
  return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')}:${get('second')}`;
}

/**
 * Formats elapsed seconds into MM:SS.
 */
export function formatDuration(seconds) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Normalizes a Vietnamese phone number to local 0-prefixed digits (e.g. +84912345678 -> 0912345678).
 */
export function normalizePhone(value) {
  const stripped = String(value || '')
    .replace(/[\s.()-]/g, '')
    .trim();

  if (stripped.startsWith('+84')) {
    return `0${stripped.slice(3)}`;
  }
  if (stripped.startsWith('84') && stripped.length >= 10) {
    return `0${stripped.slice(2)}`;
  }
  return stripped;
}

/**
 * Validates a Vietnamese phone number and returns { valid, normalized, error }.
 */
export function validateVietnamesePhone(rawValue) {
  const trimmed = String(rawValue || '').trim();
  if (!trimmed) {
    return { valid: false, normalized: '', error: 'Vui lòng nhập số điện thoại' };
  }

  // Only digits, optional leading +, spaces, dots, hyphens, and parentheses are allowed
  if (!/^[+\d\s.()-]+$/.test(trimmed) || (trimmed.includes('+') && !trimmed.startsWith('+'))) {
    return {
      valid: false,
      normalized: '',
      error: 'Số điện thoại chỉ được chứa chữ số (không nhập chữ cái hoặc ký tự lạ).',
    };
  }

  const normalized = normalizePhone(trimmed);

  if (!/^\d+$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Số điện thoại không đúng định dạng.',
    };
  }

  // Reject trivially fake repeated digits (e.g., 0999999999, 0333333333)
  if (/^0(\d)\1{8,9}$/.test(normalized) || normalized === '0123456789') {
    return {
      valid: false,
      normalized,
      error: 'Số điện thoại không hợp lệ, vui lòng nhập số điện thoại thật.',
    };
  }

  // Mobile (10 digits starting with 03, 05, 07, 08, 09) or landline (11 digits starting with 02)
  const isValidMobile = /^0[35789]\d{8}$/.test(normalized);
  const isValidLandline = /^02\d{9}$/.test(normalized);

  if (!isValidMobile && !isValidLandline) {
    if (normalized.startsWith('01') && normalized.length === 11) {
      return {
        valid: false,
        normalized,
        error:
          'Đầu số 11 số cũ đã chuyển sang 10 số; vui lòng nhập số di động 10 số (03, 05, 07, 08, 09).',
      };
    }

    return {
      valid: false,
      normalized,
      error:
        'Số điện thoại Việt Nam hợp lệ gồm 10 số (đầu 03, 05, 07, 08, 09) hoặc máy bàn 11 số (đầu 02).',
    };
  }

  return { valid: true, normalized, error: '' };
}

/**
 * Validates candidate fields. Returns an object mapping fieldKey -> errorMessage.
 */
export function validateCandidate(candidate) {
  const errors = {};

  for (const field of CANDIDATE_FIELDS) {
    const rawValue = String(candidate[field.key] || '').trim();
    if (field.required && !rawValue) {
      errors[field.key] = `Vui lòng nhập ${field.label.toLowerCase()}`;
      continue;
    }

    if (field.key === 'phone') {
      const phoneCheck = validateVietnamesePhone(rawValue);
      if (!phoneCheck.valid) {
        errors.phone = phoneCheck.error;
      }
    }
  }

  return errors;
}

/**
 * Fisher-Yates shuffle returning a new array.
 */
export function shuffleArray(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Generates a shuffled list of question IDs.
 */
export function createShuffledQuestionOrder(questions) {
  return shuffleArray(questions.map((q) => q.id));
}

/**
 * Orders questions according to the given array of question IDs.
 * Falls back safely if stored order is missing or mismatched.
 */
export function orderQuestionsByIds(questions, orderIds) {
  if (!Array.isArray(orderIds) || orderIds.length !== questions.length) {
    return questions;
  }

  const byId = new Map(questions.map((q) => [q.id, q]));
  const ordered = [];
  const seen = new Set();

  for (const id of orderIds) {
    const q = byId.get(id);
    if (!q || seen.has(id)) {
      return questions;
    }
    seen.add(id);
    ordered.push(q);
  }

  return ordered;
}

/**
 * Computes FNV-1a 32-bit hex digest for a question option.
 */
export function hashAnswerOption(questionId, optionKey) {
  const input = `ntc-hntw4-${questionId}-${optionKey}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Resolves the correct option ('A' | 'B' | 'C') for a question.
 */
export function resolveCorrectOption(question) {
  if (!question) return '';
  if (question.ak) {
    return (
      ['A', 'B', 'C'].find(
        (opt) => hashAnswerOption(question.id, opt) === question.ak
      ) || ''
    );
  }
  return question.correctAnswer || '';
}

/**
 * Computes score and builds the full JSON payload sent to Google Apps Script.
 */
export function buildSubmissionPayload({
  candidate,
  answersMap,
  questions,
  submittedAt = new Date(),
  durationSeconds = 0,
}) {
  let correctCount = 0;

  const detailedAnswers = questions.map((q, index) => {
    const selectedOption = answersMap[q.id] || '';
    const correctOption = resolveCorrectOption(q);
    const isCorrect = Boolean(selectedOption && selectedOption === correctOption);
    if (isCorrect) {
      correctCount += 1;
    }

    return {
      displayOrder: index + 1,
      questionNumber: q.id,
      questionText: q.question,
      selectedOption,
      selectedOptionText: selectedOption ? q.options[selectedOption] || '' : '',
      correctOption,
      isCorrect,
    };
  });

  const totalQuestions = questions.length;
  const scoreScale10 =
    totalQuestions > 0
      ? Math.round((correctCount / totalQuestions) * 1000) / 100
      : 0;
  const percentage =
    totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  return {
    submittedAt: submittedAt.toISOString(),
    submittedAtLocal: formatVietnamTimestamp(submittedAt),
    durationSeconds: Math.max(0, Math.floor(durationSeconds || 0)),
    durationFormatted: formatDuration(durationSeconds),
    examTitle: EXAM_CONFIG.title,
    candidate: {
      fullName: String(candidate.fullName || '').trim(),
      rank: String(candidate.rank || '').trim(),
      position: String(candidate.position || '').trim(),
      unit: String(candidate.unit || '').trim(),
      phone: normalizePhone(candidate.phone),
    },
    score: correctCount,
    totalQuestions,
    scoreScale10,
    percentage,
    answers: detailedAnswers,
  };
}

/**
 * Checks whether a given Google Apps Script Web App URL looks valid.
 */
export function isValidAppsScriptUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.includes('YOUR_DEPLOYMENT_ID')) return false;
  return (
    /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec/.test(trimmed) ||
    /^https?:\/\/.+/.test(trimmed)
  );
}

/**
 * Sends the submission payload via HTTP POST to the Google Apps Script Web App.
 * Uses text/plain;charset=utf-8 to avoid browser CORS preflight (OPTIONS) requests,
 * which Google Apps Script Web Apps do not natively answer, while still delivering
 * raw JSON string in e.postData.contents on the server side.
 */
export async function submitQuizToAppsScript(url, payload) {
  if (!isValidAppsScriptUrl(url)) {
    throw new Error(
      'Chưa cấu hình đường dẫn Web App Google Apps Script hợp lệ.'
    );
  }

  const response = await fetch(url.trim(), {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    redirect: 'follow',
    body: JSON.stringify(payload),
  });

  const rawText = await response.text();

  if (!response.ok) {
    throw new Error(`Máy chủ phản hồi lỗi HTTP ${response.status}`);
  }

  let parsed = null;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    if (
      rawText.includes('accounts.google.com') ||
      rawText.includes('<!DOCTYPE html>')
    ) {
      throw new Error(
        'Web App chưa bật quyền truy cập công khai ("Anyone" / "Bất kỳ ai") hoặc URL chưa đúng dạng /exec.'
      );
    }
    throw new Error(
      'Phản hồi từ Google Apps Script không phải định dạng JSON hợp lệ.'
    );
  }

  if (parsed && parsed.status === 'error') {
    throw new Error(parsed.message || 'Google Apps Script trả về lỗi xử lý.');
  }

  return parsed || { status: 'success' };
}

/**
 * Returns evaluation label & badge variant based on percentage.
 */
export function getEvaluationInfo(percentage) {
  if (percentage >= 90) {
    return { label: 'Xuất sắc', variant: 'excellent' };
  }
  if (percentage >= 80) {
    return { label: 'Khá giỏi', variant: 'good' };
  }
  if (percentage >= 50) {
    return { label: 'Đạt yêu cầu', variant: 'pass' };
  }
  return { label: 'Cần ôn tập thêm', variant: 'retry' };
}
