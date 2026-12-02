/**
 * Google Apps Script - Webhook nhận dữ liệu bài thi trắc nghiệm từ ReactJS
 * Gắn script này với Google Sheets (Tiện ích mở rộng -> Apps Script)
 * và triển khai (Deploy) dưới dạng Web App:
 *   - Execute as (Thực thi dưới tên): Me (Tôi)
 *   - Who has access (Ai có quyền truy cập): Anyone (Bất kỳ ai)
 */

const SHEET_NAME = 'KetQuaThi';
const TOTAL_QUESTIONS = 50;
// Nếu gặp lỗi không truy cập được ActiveSpreadsheet, dán ID Google Sheet vào đây
// (ID là đoạn chuỗi nằm giữa /d/ và /edit trên thanh địa chỉ của Google Sheet).
const SPREADSHEET_ID = '1ggmFKkSPGAwWP0lT253laEhxmE-HHbf1UanjdwPxDmo';

/**
 * Lấy Google Spreadsheet đích (ưu tiên SPREADSHEET_ID nếu đã điền, ngược lại dùng file đang gắn script).
 */
function getTargetSpreadsheet_() {
  const ss = SPREADSHEET_ID
    ? SpreadsheetApp.openById(SPREADSHEET_ID.trim())
    : SpreadsheetApp.getActiveSpreadsheet();

  if (!ss) {
    throw new Error(
      'Không tìm thấy file Google Sheets liên kết. Hãy điền SPREADSHEET_ID trong Code.gs hoặc mở Apps Script từ Tiện ích mở rộng -> Apps Script trong Google Sheets.'
    );
  }
  return ss;
}

/**
 * Kiểm tra trạng thái Web App & quyền truy cập Google Sheets khi mở bằng trình duyệt (HTTP GET).
 */
function doGet() {
  try {
    const ss = getTargetSpreadsheet_();
    return createJsonResponse_({
      status: 'ok',
      message: 'Google Apps Script Quiz Webhook đang hoạt động bình thường.',
      spreadsheetName: ss.getName(),
      sheetName: SHEET_NAME,
      timestamp: Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm:ss'),
    });
  } catch (err) {
    return createJsonResponse_({
      status: 'error',
      message:
        'Web App đã chạy nhưng chưa có quyền truy cập Google Sheets: ' +
        (err && err.message ? err.message : String(err)),
    });
  }
}

/**
 * Nhận payload JSON qua HTTP POST từ ứng dụng ReactJS và thêm 1 dòng vào Google Sheets.
 */
function doPost(e) {
  const lock = LockService.getScriptLock();

  try {
    // Khóa đồng thời tránh xung đột khi nhiều thí sinh nộp bài cùng lúc
    const acquired = lock.tryLock(15000);
    if (!acquired) {
      return createJsonResponse_({
        status: 'error',
        message: 'Hệ thống đang bận xử lý nhiều lượt nộp bài, vui lòng thử lại sau vài giây.',
      });
    }

    if (!e || !e.postData || !e.postData.contents) {
      return createJsonResponse_({
        status: 'error',
        message: 'Không nhận được dữ liệu postData trong yêu cầu POST.',
      });
    }

    const payload = JSON.parse(e.postData.contents);
    const candidate = payload.candidate || {};
    const answers = Array.isArray(payload.answers) ? payload.answers : [];

    const ss = getTargetSpreadsheet_();
    const sheet = ensureSheetWithHeaders_(ss);

    const submittedAtText =
      payload.submittedAtLocal ||
      Utilities.formatDate(
        payload.submittedAt ? new Date(payload.submittedAt) : new Date(),
        'Asia/Ho_Chi_Minh',
        'dd/MM/yyyy HH:mm:ss'
      );

    const phoneText = String(candidate.phone || '').trim();
    const totalQuestions = Number(payload.totalQuestions || TOTAL_QUESTIONS);
    const score = Number(payload.score || 0);
    const scoreScale10 =
      payload.scoreScale10 !== undefined
        ? Number(payload.scoreScale10)
        : Math.round((score / totalQuestions) * 1000) / 100;
    const percentage =
      payload.percentage !== undefined
        ? Number(payload.percentage)
        : Math.round((score / totalQuestions) * 100);

    // Ánh xạ chi tiết lựa chọn của 50 câu theo số thứ tự câu hỏi
    const answerByNumber = {};
    for (let i = 0; i < answers.length; i += 1) {
      const item = answers[i];
      if (item && item.questionNumber !== undefined) {
        answerByNumber[Number(item.questionNumber)] = item;
      }
    }

    const questionCells = [];
    for (let qNum = 1; qNum <= TOTAL_QUESTIONS; qNum += 1) {
      const item = answerByNumber[qNum];
      if (!item || !item.selectedOption) {
        questionCells.push('');
      } else if (item.isCorrect === true) {
        questionCells.push(item.selectedOption + ' (Đúng)');
      } else if (item.isCorrect === false && item.correctOption) {
        questionCells.push(item.selectedOption + ' (Sai - ĐA: ' + item.correctOption + ')');
      } else {
        questionCells.push(String(item.selectedOption));
      }
    }

    // Tạo bản tóm tắt JSON gọn nhẹ lưu ở cột cuối để tiện tra cứu khi cần
    const compactAnswers = answers.map(function (item) {
      return {
        q: item.questionNumber,
        chosen: item.selectedOption,
        correct: item.correctOption,
        ok: item.isCorrect,
      };
    });

    const rowValues = [
      submittedAtText,
      String(candidate.fullName || '').trim(),
      String(candidate.rank || '').trim(),
      String(candidate.position || '').trim(),
      String(candidate.unit || '').trim(),
      phoneText,
      score,
      totalQuestions,
      scoreScale10,
      percentage + '%',
    ]
      .concat(questionCells)
      .concat([JSON.stringify(compactAnswers)]);

    sheet.appendRow(rowValues);
    const insertedRow = sheet.getLastRow();

    // Đảm bảo giữ nguyên số 0 ở đầu cho cột Số điện thoại (cột 6) và Thời gian nộp (cột 1)
    sheet.getRange(insertedRow, 1).setNumberFormat('@').setValue(submittedAtText);
    sheet.getRange(insertedRow, 6).setNumberFormat('@').setValue(phoneText);

    return createJsonResponse_({
      status: 'success',
      message: 'Đã lưu kết quả bài thi vào Google Sheets.',
      row: insertedRow,
      score: score,
      totalQuestions: totalQuestions,
      scoreScale10: scoreScale10,
    });
  } catch (err) {
    return createJsonResponse_({
      status: 'error',
      message: 'Lỗi xử lý dữ liệu: ' + (err && err.message ? err.message : String(err)),
    });
  } finally {
    if (lock.hasLock()) {
      lock.releaseLock();
    }
  }
}

/**
 * Tạo sheet và dòng tiêu đề chuẩn nếu chưa tồn tại.
 */
function ensureSheetWithHeaders_(ss) {
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }

  if (sheet.getLastRow() === 0) {
    const headers = [
      'Thời gian nộp',
      'Họ và tên',
      'Cấp bậc',
      'Chức vụ',
      'Đơn vị',
      'Số điện thoại',
      'Số câu đúng',
      'Tổng số câu',
      'Điểm (Thang 10)',
      'Tỷ lệ (%)',
    ];

    for (let i = 1; i <= TOTAL_QUESTIONS; i += 1) {
      headers.push('Câu ' + i);
    }
    headers.push('Chi tiết JSON');

    sheet.appendRow(headers);

    const headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange
      .setFontWeight('bold')
      .setBackground('#0a2e6d')
      .setFontColor('#ffffff')
      .setHorizontalAlignment('center');

    sheet.setFrozenRows(1);
    sheet.setColumnWidth(1, 165);
    sheet.setColumnWidth(2, 190);
    sheet.setColumnWidth(3, 120);
    sheet.setColumnWidth(4, 150);
    sheet.setColumnWidth(5, 160);
    sheet.setColumnWidth(6, 130);
  }

  return sheet;
}

/**
 * Trả về JSON response chuẩn từ Google Apps Script.
 */
function createJsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

/**
 * Hàm chạy thử trực tiếp trong trình soạn thảo Apps Script (tùy chọn).
 */
function testSetupAndSamplePost() {
  const samplePayload = {
    submittedAt: new Date().toISOString(),
    submittedAtLocal: Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm:ss'),
    candidate: {
      fullName: 'Nguyễn Văn A (Dữ liệu thử)',
      rank: 'Đại úy',
      position: 'Đại đội trưởng',
      unit: 'Tiểu đoàn 1',
      phone: '0912345678',
    },
    score: 48,
    totalQuestions: 50,
    scoreScale10: 9.6,
    percentage: 96,
    answers: [
      { questionNumber: 1, selectedOption: 'A', correctOption: 'A', isCorrect: true },
      { questionNumber: 2, selectedOption: 'C', correctOption: 'C', isCorrect: true },
    ],
  };

  const mockEvent = {
    postData: {
      contents: JSON.stringify(samplePayload),
    },
  };

  const result = doPost(mockEvent);
  Logger.log(result.getContent());
}
