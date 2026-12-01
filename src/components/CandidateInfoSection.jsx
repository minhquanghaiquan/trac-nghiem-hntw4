import React from 'react';
import { CANDIDATE_FIELDS, EXAM_CONFIG } from '../config';
import { validateVietnamesePhone } from '../utils/quizHelpers';
import ntcCampus from '../assets/ntc-campus.jpg';
import ntcLogo from '../assets/ntc-logo.png';

function FieldIcon({ fieldKey }) {
  switch (fieldKey) {
    case 'fullName':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M20 21a8 8 0 0 0-16 0" strokeLinecap="round" />
          <circle cx="12" cy="8" r="4" />
        </svg>
      );
    case 'rank':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path
            d="M12 3l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8L12 3z"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'position':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <rect x="3" y="7" width="18" height="13" rx="2" />
          <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </svg>
      );
    case 'unit':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M4 21V5l8-2 8 2v16" strokeLinejoin="round" />
          <path d="M9 21v-4h6v4M9 9h.01M15 9h.01M9 13h.01M15 13h.01" strokeLinecap="round" />
        </svg>
      );
    case 'phone':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path
            d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7A2 2 0 0 1 22 16.9z"
            strokeLinejoin="round"
          />
        </svg>
      );
    default:
      return null;
  }
}

export default function CandidateInfoSection({
  candidate,
  errors,
  touched,
  hasStartedQuiz,
  onChange,
  onBlur,
  onStartQuiz,
}) {
  const handleFormSubmit = (e) => {
    e.preventDefault();
    onStartQuiz();
  };

  return (
    <section aria-labelledby="part1-heading" className="onboarding-wrap">
      <form onSubmit={handleFormSubmit} noValidate className="card onboarding-card">
        {/* Campus showcase banner */}
        <div className="campus-showcase">
          <img
            src={ntcCampus}
            alt="Khuôn viên Trường Cao đẳng Kỹ thuật Hải quân"
            className="campus-photo"
          />
          <div className="campus-caption-overlay">
            <img
              src={ntcLogo}
              alt=""
              aria-hidden="true"
              className="campus-mini-crest"
            />
            <div>
              <div className="campus-caption-title">{EXAM_CONFIG.schoolName}</div>
              <div className="campus-caption-sub">
                Đoàn kết • Kỷ luật • Chính quy
              </div>
            </div>
          </div>
        </div>

        <div className="onboarding-body">
          <div className="onboarding-card-header">
            <div className="section-eyebrow">BƯỚC 1 / 2 — XÁC NHẬN THÔNG TIN CÁ NHÂN</div>
            <h2 id="part1-heading" className="onboarding-title">
              {EXAM_CONFIG.part1Title}
            </h2>
            <div className="notice-callout">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M12 16v-4m0-4h.01" strokeLinecap="round" />
              </svg>
              <span>{EXAM_CONFIG.part1Description}</span>
            </div>
          </div>

          <div className="candidate-form-grid">
            {CANDIDATE_FIELDS.map((field) => {
              const value = candidate[field.key] || '';
              const isPhoneField = field.key === 'phone';
              const phoneStatus = isPhoneField ? validateVietnamesePhone(value) : null;
              const livePhoneError =
                isPhoneField &&
                value.trim().length > 0 &&
                (/[a-zA-Z]/.test(value) || value.replace(/[\s.()-]/g, '').length >= 10) &&
                !phoneStatus.valid;
              const showError = Boolean(
                (touched[field.key] || livePhoneError) && errors[field.key]
              );
              const showPhoneValid = Boolean(isPhoneField && phoneStatus?.valid);

              return (
                <div
                  key={field.key}
                  id={`field-card-${field.key}`}
                  className={`form-group ${field.fullWidth ? 'form-group-full' : ''} ${
                    showError ? 'has-error' : showPhoneValid ? 'has-valid' : ''
                  }`}
                >
                  <label htmlFor={`input-${field.key}`} className="modern-label">
                    <span>{field.label}</span>
                    {field.required && (
                      <span className="required-star" aria-label="bắt buộc">
                        *
                      </span>
                    )}
                  </label>

                  <div className="modern-input-box">
                    <span className="input-leading-icon" aria-hidden="true">
                      <FieldIcon fieldKey={field.key} />
                    </span>
                    <input
                      id={`input-${field.key}`}
                      name={field.key}
                      type={field.type}
                      inputMode={isPhoneField ? 'tel' : undefined}
                      autoComplete={field.autoComplete}
                      value={value}
                      placeholder={field.placeholder}
                      onChange={(e) => onChange(field.key, e.target.value)}
                      onBlur={() => onBlur(field.key)}
                      aria-invalid={showError}
                      aria-describedby={showError ? `error-${field.key}` : undefined}
                      className="modern-input"
                    />
                    {showPhoneValid && (
                      <span className="input-valid-badge" aria-label="Số điện thoại hợp lệ">
                        ✓
                      </span>
                    )}
                  </div>

                  {showError && (
                    <div
                      id={`error-${field.key}`}
                      role="alert"
                      className="field-error-msg"
                    >
                      <span>{errors[field.key]}</span>
                    </div>
                  )}

                  {showPhoneValid && (
                    <div className="field-valid-msg">
                      <span>Số điện thoại hợp lệ ({phoneStatus.normalized})</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="onboarding-actions">
            <button type="submit" className="btn btn-primary btn-start-quiz">
              <span>
                {hasStartedQuiz
                  ? 'Tiếp tục làm bài kiểm tra'
                  : 'Bắt đầu làm bài kiểm tra'}
              </span>
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <path d="M5 12h14m-6-6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
