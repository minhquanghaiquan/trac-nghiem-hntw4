import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { QUESTIONS } from '../src/data/questions.js';
import {
  buildSubmissionPayload,
  createShuffledQuestionOrder,
  formatDuration,
  isValidAppsScriptUrl,
  normalizePhone,
  orderQuestionsByIds,
  submitQuizToAppsScript,
  validateCandidate,
  validateVietnamesePhone,
} from '../src/utils/quizHelpers.js';

const EXPECTED_ANSWER_KEY = {
  1: 'A', 2: 'C', 3: 'B', 4: 'A', 5: 'C', 6: 'B', 7: 'A', 8: 'B', 9: 'C', 10: 'A',
  11: 'B', 12: 'A', 13: 'C', 14: 'A', 15: 'B', 16: 'B', 17: 'C', 18: 'B', 19: 'A', 20: 'C',
  21: 'C', 22: 'B', 23: 'A', 24: 'C', 25: 'C', 26: 'A', 27: 'B', 28: 'A', 29: 'C', 30: 'B',
  31: 'C', 32: 'A', 33: 'A', 34: 'C', 35: 'A', 36: 'C', 37: 'A', 38: 'B', 39: 'B', 40: 'C',
  41: 'B', 42: 'C', 43: 'B', 44: 'C', 45: 'B', 46: 'C', 47: 'C', 48: 'B', 49: 'A', 50: 'A',
};

test('QUESTIONS dataset contains 50 complete questions matching the official answer key', () => {
  assert.equal(QUESTIONS.length, 50);

  for (let i = 0; i < 50; i += 1) {
    const q = QUESTIONS[i];
    const expectedId = i + 1;
    assert.equal(q.id, expectedId);
    assert.ok(q.question.length > 10, `Question ${expectedId} text missing`);
    assert.deepEqual(Object.keys(q.options).sort(), ['A', 'B', 'C']);
    assert.equal(
      q.correctAnswer,
      EXPECTED_ANSWER_KEY[expectedId],
      `Answer mismatch at question ${expectedId}`
    );
  }
});

test('validateVietnamesePhone strictly checks valid and invalid Vietnamese phone numbers', () => {
  // Valid mobile & landline formats
  assert.deepEqual(validateVietnamesePhone('0912345678'), {
    valid: true,
    normalized: '0912345678',
    error: '',
  });
  assert.equal(validateVietnamesePhone('+84 987 654 321').normalized, '0987654321');
  assert.equal(validateVietnamesePhone('84381234567').valid, true);
  assert.equal(validateVietnamesePhone('02438123456').valid, true);

  // Invalid formats
  assert.equal(validateVietnamesePhone('').valid, false);
  assert.equal(validateVietnamesePhone('0912abc678').valid, false);
  assert.equal(validateVietnamesePhone('09123456').valid, false);
  assert.equal(validateVietnamesePhone('01681234567').valid, false);
  assert.equal(validateVietnamesePhone('0999999999').valid, false);
  assert.equal(validateVietnamesePhone('0123456789').valid, false);
});

test('validateCandidate validates all 5 required fields and normalizes phone', () => {
  const emptyErrors = validateCandidate({
    fullName: '',
    rank: '',
    position: '',
    unit: '',
    phone: '',
  });
  assert.deepEqual(Object.keys(emptyErrors).sort(), [
    'fullName',
    'phone',
    'position',
    'rank',
    'unit',
  ]);

  const badPhoneErrors = validateCandidate({
    fullName: 'Nguyễn Văn A',
    rank: 'Đại úy',
    position: 'Đại đội trưởng',
    unit: 'Tiểu đoàn 1',
    phone: '0999999999',
  });
  assert.ok(badPhoneErrors.phone);
  assert.equal(Object.keys(badPhoneErrors).length, 1);

  const validErrors = validateCandidate({
    fullName: 'Nguyễn Văn A',
    rank: 'Đại úy',
    position: 'Đại đội trưởng',
    unit: 'Tiểu đoàn 1',
    phone: '0912.345.678',
  });
  assert.deepEqual(validErrors, {});
  assert.equal(normalizePhone('+84 912.345.678'), '0912345678');
});

test('createShuffledQuestionOrder and orderQuestionsByIds shuffle without losing or duplicating questions', () => {
  const orderA = createShuffledQuestionOrder(QUESTIONS);
  const orderB = createShuffledQuestionOrder(QUESTIONS);

  assert.equal(orderA.length, 50);
  assert.equal(new Set(orderA).size, 50);
  assert.notDeepEqual(orderA, QUESTIONS.map((q) => q.id));
  assert.notDeepEqual(orderA, orderB);

  const ordered = orderQuestionsByIds(QUESTIONS, orderA);
  assert.deepEqual(ordered.map((q) => q.id), orderA);

  // Fallback gracefully if stored order is invalid
  assert.deepEqual(orderQuestionsByIds(QUESTIONS, [1, 2, 3]), QUESTIONS);
});

test('buildSubmissionPayload computes exact score, scale-10, timestamp, and preserves canonical IDs when shuffled', () => {
  const reversedQuestions = [...QUESTIONS].reverse();
  const answersMap = {};
  for (const q of QUESTIONS) {
    // Miss questions 1..5, get 6..50 right (45/50)
    if (q.id <= 5) {
      answersMap[q.id] = q.correctAnswer === 'A' ? 'B' : 'A';
    } else {
      answersMap[q.id] = q.correctAnswer;
    }
  }

  const fixedDate = new Date('2026-12-01T13:00:00.000Z');
  const payload = buildSubmissionPayload({
    candidate: {
      fullName: ' Trần Minh B ',
      rank: ' Thiếu tá ',
      position: ' Chính trị viên ',
      unit: ' Trung đoàn 2 ',
      phone: '+84 987 654 321',
    },
    answersMap,
    questions: reversedQuestions,
    submittedAt: fixedDate,
    durationSeconds: 185,
  });

  assert.equal(payload.submittedAt, '2026-12-01T13:00:00.000Z');
  assert.equal(payload.submittedAtLocal, '01/12/2026 20:00:00');
  assert.equal(payload.durationSeconds, 185);
  assert.equal(payload.durationFormatted, '03:05');
  assert.equal(formatDuration(65), '01:05');
  assert.deepEqual(payload.candidate, {
    fullName: 'Trần Minh B',
    rank: 'Thiếu tá',
    position: 'Chính trị viên',
    unit: 'Trung đoàn 2',
    phone: '0987654321',
  });
  assert.equal(payload.score, 45);
  assert.equal(payload.totalQuestions, 50);
  assert.equal(payload.scoreScale10, 9);
  assert.equal(payload.percentage, 90);
  assert.equal(payload.answers.length, 50);
  // First displayed item is canonical question 50 (correct)
  assert.equal(payload.answers[0].displayOrder, 1);
  assert.equal(payload.answers[0].questionNumber, 50);
  assert.equal(payload.answers[0].isCorrect, true);
  // Last displayed item is canonical question 1 (incorrect)
  assert.equal(payload.answers[49].displayOrder, 50);
  assert.equal(payload.answers[49].questionNumber, 1);
  assert.equal(payload.answers[49].isCorrect, false);
});

test('submitQuizToAppsScript sends HTTP POST JSON payload with CORS-safe text/plain header', async () => {
  const sampleUrl = 'https://script.google.com/macros/s/AKfycbTestDeployment123/exec';
  assert.equal(isValidAppsScriptUrl(sampleUrl), true);
  assert.equal(
    isValidAppsScriptUrl('https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec'),
    false
  );

  let capturedCall = null;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    capturedCall = { url, options };
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ status: 'success', row: 2 }),
    };
  };

  try {
    const payload = buildSubmissionPayload({
      candidate: {
        fullName: 'Lê Văn C',
        rank: 'Trung úy',
        position: 'Trung đội trưởng',
        unit: 'Đại đội 3',
        phone: '0901234567',
      },
      answersMap: Object.fromEntries(QUESTIONS.map((q) => [q.id, q.correctAnswer])),
      questions: QUESTIONS,
    });

    const result = await submitQuizToAppsScript(sampleUrl, payload);
    assert.equal(result.status, 'success');
    assert.equal(result.row, 2);
    assert.equal(capturedCall.url, sampleUrl);
    assert.equal(capturedCall.options.method, 'POST');
    assert.equal(capturedCall.options.headers['Content-Type'], 'text/plain;charset=utf-8');

    const sentPayload = JSON.parse(capturedCall.options.body);
    assert.equal(sentPayload.score, 50);
    assert.equal(sentPayload.answers.length, 50);
    assert.equal(sentPayload.candidate.phone, '0901234567');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Google Apps Script doPost(e) maps shuffled answers into canonical Câu 1..50 columns', () => {
  const gsCode = fs.readFileSync(
    new URL('../google-apps-script/Code.gs', import.meta.url),
    'utf8'
  );

  const rows = [];
  const cellFormats = {};
  const mockSheet = {
    getLastRow: () => rows.length,
    appendRow: (values) => {
      rows.push([...values]);
    },
    getRange: (rowIdx, colIdx) => ({
      setFontWeight: () => mockSheet.getRange(rowIdx, colIdx),
      setBackground: () => mockSheet.getRange(rowIdx, colIdx),
      setFontColor: () => mockSheet.getRange(rowIdx, colIdx),
      setHorizontalAlignment: () => mockSheet.getRange(rowIdx, colIdx),
      setNumberFormat: (fmt) => {
        cellFormats[`${rowIdx}:${colIdx}`] = fmt;
        return {
          setValue: (val) => {
            rows[rowIdx - 1][colIdx - 1] = val;
          },
        };
      },
    }),
    setFrozenRows: () => {},
    setColumnWidth: () => {},
  };

  const sandbox = {
    LockService: {
      getScriptLock: () => ({
        tryLock: () => true,
        hasLock: () => true,
        releaseLock: () => {},
      }),
    },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({
        getSheetByName: () => mockSheet,
        insertSheet: () => mockSheet,
      }),
    },
    Utilities: {
      formatDate: () => '01/12/2026 20:10:00',
    },
    ContentService: {
      MimeType: { JSON: 'JSON' },
      createTextOutput: (txt) => ({
        _txt: txt,
        setMimeType() {
          return this;
        },
        getContent() {
          return this._txt;
        },
      }),
    },
    Logger: { log: () => {} },
  };

  vm.createContext(sandbox);
  vm.runInContext(gsCode, sandbox);

  const shuffledQuestions = orderQuestionsByIds(
    QUESTIONS,
    createShuffledQuestionOrder(QUESTIONS)
  );
  const answersMap = Object.fromEntries(QUESTIONS.map((q) => [q.id, q.correctAnswer]));
  // Make canonical question 1 wrong ('B', since correct is 'A')
  answersMap[1] = 'B';

  const payload = buildSubmissionPayload({
    candidate: {
      fullName: 'Phạm Văn D',
      rank: 'Thượng úy',
      position: 'Phó đại đội trưởng',
      unit: 'Tiểu đoàn 3',
      phone: '0912345678',
    },
    answersMap,
    questions: shuffledQuestions,
    submittedAt: new Date('2026-12-01T13:10:00.000Z'),
  });

  const output = sandbox.doPost({
    postData: { contents: JSON.stringify(payload) },
  });
  const responseJson = JSON.parse(output.getContent());

  assert.equal(responseJson.status, 'success');
  assert.equal(responseJson.row, 2);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].length, 61);
  assert.equal(rows[1][1], 'Phạm Văn D');
  assert.equal(rows[1][5], '0912345678');
  assert.equal(cellFormats['2:6'], '@');
  assert.equal(rows[1][6], 49);
  // Column index 10 = Câu 1, Column index 59 = Câu 50 (even when submitted shuffled!)
  assert.equal(rows[1][10], 'B (Sai - ĐA: A)');
  assert.equal(rows[1][59], 'A (Đúng)');
});
