import React from 'react';

export default function SubmittingOverlay({ isVisible }) {
  if (!isVisible) return null;

  return (
    <div
      className="submitting-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-busy="true"
      aria-labelledby="submitting-overlay-title"
    >
      <div className="submitting-dialog">
        <div className="submitting-spinner-ring" aria-hidden="true" />
        <h2 id="submitting-overlay-title" className="submitting-title">
          Đang nộp bài và lưu kết quả...
        </h2>
        <p className="submitting-desc">
          Hệ thống đang gửi dữ liệu lên Google Sheets. Vui lòng chờ trong giây lát và{' '}
          <strong>không đóng trình duyệt hoặc thoát trang</strong>.
        </p>
      </div>
    </div>
  );
}
