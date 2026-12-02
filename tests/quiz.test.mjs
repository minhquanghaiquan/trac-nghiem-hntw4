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
  resolveCorrectOption,
  submitQuizToAppsScript,
  validateCandidate,
  validateVietnamesePhone,
} from '../src/utils/quizHelpers.js';

test('QUESTIONS dataset contains 50 complete questions with valid encoded answer digests', () => {
  assert.equal(QUESTIONS.length, 50);

  for (let i = 0; i < 50; i += 1) {
    const q = QUESTIONS[i];
    const expectedId = i + 1;
    assert.equal(q.id, expectedId);
    assert.ok(q.question.length > 10, `Question ${expectedId} text missing`);
    assert.deepEqual(Object.keys(q.options).sort(), ['A', 'B', 'C']);
    assert.equal(q.correctAnswer, undefined, 'Plaintext answer should not be exposed');
    const resolved = resolveCorrectOption(q);
    assert.ok(['A', 'B', 'C'].includes(resolved), `Invalid digest at question ${expectedId}`);
  }
});

test('validateVietnamesePhone strictly checks valid and invalid Vietnamese phone numbers', () => {
  assert.deepEqual(validateVietnamesePhone('0912345678'), {
    valid: true,
    normalized: '0912345678',
    error: '',
  });
  assert.equal(validateVietnamesePhone('+84 987 654 321').normalized, '0987654321');
  assert.equal(validateVietnamesePhone('84381234567').valid, true);
  assert.equal(validateVietnamesePhone('02438123456').valid, true);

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
  assert.deepEqual(orderQuestionsByIds(QUESTIONS, [1, 2, 3]), QUESTIONS);
});

test('buildSubmissionPayload computes exact score, scale-10, timestamp, and preserves canonical IDs when shuffled', () => {
  const reversedQuestions = [...QUESTIONS].reverse();
  const answersMap = {};
  for (const q of QUESTIONS) {
    const correct = resolveCorrectOption(q);
    if (q.id <= 5) {
      answersMap[q.id] = correct === 'A' ? 'B' : 'A';
    } else {
      answersMap[q.id] = correct;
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
  assert.equal(payload.answers[0].displayOrder, 1);
  assert.equal(payload.answers[0].questionNumber, 50);
  assert.equal(payload.answers[0].isCorrect, true);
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
      answersMap: Object.fromEntries(
        QUESTIONS.map((q) => [q.id, resolveCorrectOption(q)])
      ),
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
      openById: () => ({
        getName: () => 'Mock Sheet',
        getSheetByName: () => mockSheet,
        insertSheet: () => mockSheet,
      }),
      getActiveSpreadsheet: () => ({
        getName: () => 'Mock Sheet',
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
  const answersMap = Object.fromEntries(
    QUESTIONS.map((q) => [q.id, resolveCorrectOption(q)])
  );
  const q1Correct = resolveCorrectOption(QUESTIONS[0]);
  answersMap[1] = q1Correct === 'A' ? 'B' : 'A';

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
  assert.ok(rows[1][10].includes('(Sai'));
  assert.ok(rows[1][59].includes('(Đúng)'));
});
