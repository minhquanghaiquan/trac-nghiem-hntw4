import React, { useState } from 'react';
import { EXAM_CONFIG } from '../config';
import { getEvaluationInfo } from '../utils/quizHelpers';

export default function ResultView({
  payload,
  syncState,
  activeUrl,
  onRetrySync,
  onSaveUrlAndRetry,
  onRetakeKeepInfo,
  onStartFresh,
}) {
  const [showReview, setShowReview] = useState(false);
  const [inlineUrl, setInlineUrl] = useState(activeUrl || '');

  const evalInfo = getEvaluationInfo(payload.percentage);
  const { candidate } = payload;

  const handleDownloadBackup = () => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ket-qua-${candidate.phone || 'thi-sinh'}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="result-container">
      {/* Main Score Report Card */}
      <div className="card result-hero-card">
        <div className="result-hero-content">
          <div className="result-badge-row">
            <span className={`eval-badge eval-${evalInfo.variant}`}>
              Xếp loại: {evalInfo.label}
            </span>
          </div>

          <h2 className="result-title">Hoàn thành bài kiểm tra!</h2>
          <p className="result-subtitle">
            Thí sinh <strong>{candidate.fullName}</strong> ({candidate.rank}) đã hoàn tất bài thi trắc nghiệm.
          </p>

          <div className="score-showcase">
            <div className="score-box score-box-primary">
              <span className="score-box-label">Số câu đúng</span>
              <span className="score-box-value">
                {payload.score}
                <small>/{payload.totalQuestions}</small>
              </span>
            </div>

            <div className="score-box">
              <span className="score-box-label">Điểm thang 10</span>
              <span className="score-box-value">
                {payload.scoreScale10}
                <small>/10</small>
              </span>
            </div>

            <div className="score-box">
              <span className="score-box-label">Tỷ lệ chính xác</span>
              <span className="score-box-value">
                {payload.percentage}
                <small>%</small>
              </span>
            </div>

            <div className="score-box">
              <span className="score-box-label">Thời gian làm bài</span>
              <span className="score-box-value score-box-time">
                {payload.durationFormatted || '00:00'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Google Sheets Sync Status Card */}
      <div
        className={`card sync-card sync-${syncState.status}`}
        role="status"
        aria-live="polite"
      >
        {syncState.status === 'syncing' && (
          <div className="sync-row">
            <span className="spinner" aria-hidden="true" />
            <div>
              <strong>Đang gửi kết quả lên Google Sheets...</strong>
              <p className="sync-desc">Vui lòng giữ nguyên cửa sổ trình duyệt trong giây lát.</p>
            </div>
          </div>
        )}

        {syncState.status === 'success' && (
          <div className="sync-row">
            <div className="sync-icon success" aria-hidden="true">
              ✓
            </div>
            <div>
              <strong>Đã gửi và lưu kết quả lên Google Sheets thành công!</strong>
              <p className="sync-desc">
                Thời gian ghi nhận: {payload.submittedAtLocal}
                {syncState.serverResponse?.row
                  ? ` • Dòng số ${syncState.serverResponse.row}`
                  : ''}
              </p>
            </div>
          </div>
        )}

        {(syncState.status === 'error' || syncState.status === 'unconfigured') && (
          <div className="sync-error-block">
            <div className="sync-row">
              <div className="sync-icon warning" aria-hidden="true">
                !
              </div>
              <div>
                <strong>
                  {syncState.status === 'unconfigured'
                    ? 'Chưa cấu hình đường dẫn Web App Google Apps Script'
                    : 'Chưa thể đồng bộ kết quả lên Google Sheets'}
                </strong>
                <p className="sync-desc">{syncState.message}</p>
              </div>
            </div>

            {syncState.status === 'unconfigured' && (
              <div className="inline-gas-setup">
                <label htmlFor="inline-gas-url" className="settings-label">
                  Dán URL Web App Google Apps Script để gửi ngay kết quả này:
                </label>
                <div className="inline-gas-row">
                  <input
                    id="inline-gas-url"
                    type="url"
                    className="settings-input"
                    placeholder="https://script.google.com/macros/s/.../exec"
                    value={inlineUrl}
                    onChange={(e) => setInlineUrl(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => onSaveUrlAndRetry(inlineUrl)}
                  >
                    Lưu &amp; Gửi ngay
                  </button>
                </div>
              </div>
            )}

            <div className="sync-action-row">
              {syncState.status === 'error' && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={onRetrySync}
                >
                  Gửi lại lên Google Sheets
                </button>
              )}
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleDownloadBackup}
              >
                Tải file JSON dự phòng
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Candidate Summary Card */}
      <div className="card summary-card">
        <h3 className="card-subheading">Thông tin thí sinh đã ghi nhận</h3>
        <div className="candidate-summary-grid">
          <div className="summary-item">
            <span className="summary-label">Họ và tên</span>
            <span className="summary-value">{candidate.fullName}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Cấp bậc</span>
            <span className="summary-value">{candidate.rank}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Chức vụ</span>
            <span className="summary-value">{candidate.position}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Đơn vị</span>
            <span className="summary-value">{candidate.unit}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Số điện thoại</span>
            <span className="summary-value">{candidate.phone}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Thời điểm nộp bài</span>
            <span className="summary-value">{payload.submittedAtLocal}</span>
          </div>
        </div>
      </div>

      {/* Collapsible Answer Summary */}
      <div className="card review-toggle-card">
        <div className="review-toggle-header">
          <div>
            <h3 className="card-subheading">Chi tiết bài làm ({payload.answers.length} câu)</h3>
            <p className="review-note">
              {EXAM_CONFIG.showAnswerKeyAfterSubmit
                ? 'Hiển thị phương án đã chọn kèm đáp án đối chiếu.'
                : 'Hiển thị các phương án bạn đã chọn khi nộp bài.'}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setShowReview((prev) => !prev)}
            aria-expanded={showReview}
          >
            {showReview ? 'Thu gọn' : 'Xem chi tiết'}
          </button>
        </div>

        {showReview && (
          <div className="review-list">
            {payload.answers.map((item) => {
              const showKey = EXAM_CONFIG.showAnswerKeyAfterSubmit;
              const statusClass = showKey
                ? item.isCorrect
                  ? 'review-correct'
                  : 'review-wrong'
                : '';

              return (
                <div key={item.questionNumber} className={`review-item ${statusClass}`}>
                  <div className="review-q-title">
                    <strong>Câu {item.displayOrder || item.questionNumber}.</strong> {item.questionText}
                  </div>
                  <div className="review-q-answer">
                    <span>
                      Đã chọn:{' '}
                      <strong>
                        {item.selectedOption
                          ? `${item.selectedOption}. ${item.selectedOptionText}`
                          : 'Chưa chọn'}
                      </strong>
                    </span>
                    {showKey && (
                      <span className="review-key-badge">
                        {item.isCorrect
                          ? '✓ Chính xác'
                          : `✗ Đáp án đúng: ${item.correctOption}`}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Actions */}
      <div className="result-actions-bar">
        <button type="button" className="btn btn-outline" onClick={onRetakeKeepInfo}>
          Làm lại bài thi (giữ thông tin thí sinh)
        </button>
        <button type="button" className="btn btn-primary" onClick={onStartFresh}>
          Lượt thi mới (thí sinh khác)
        </button>
      </div>
    </div>
  );
}
