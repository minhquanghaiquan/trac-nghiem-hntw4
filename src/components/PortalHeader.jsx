import React from 'react';
import { EXAM_CONFIG } from '../config';
import ntcLogo from '../assets/ntc-logo.png';

const STEPS = [
  { id: 'info', num: 1, label: 'Thông tin thí sinh' },
  { id: 'quiz', num: 2, label: 'Làm bài trắc nghiệm' },
  { id: 'result', num: 3, label: 'Kết quả & Nộp bài' },
];

export default function PortalHeader({ currentStep }) {
  const activeIdx = STEPS.findIndex((s) => s.id === currentStep);
  const isCompact = currentStep === 'quiz';

  return (
    <header className={`portal-hero ${isCompact ? 'portal-hero-compact' : ''}`}>
      <div className="portal-hero-inner">
        <div className="school-brand-bar">
          <img
            src={ntcLogo}
            alt="Biểu trưng Trường Cao đẳng Kỹ thuật Hải quân"
            className="school-emblem"
          />
          <div className="school-brand-text">
            <div className="school-name-line">{EXAM_CONFIG.schoolName}</div>
            <div className="school-sub-line">
              {EXAM_CONFIG.schoolSubtitle} • {EXAM_CONFIG.establishedDate}
            </div>
          </div>
        </div>

        <div className="portal-badge">
          <span className="portal-badge-star" aria-hidden="true">★</span>
          <span>{EXAM_CONFIG.portalBadge}</span>
        </div>

        <h1 className="portal-title">{EXAM_CONFIG.title}</h1>
        <p className="portal-subtitle">{EXAM_CONFIG.subtitle}</p>

        <nav aria-label="Tiến trình bài thi" className="stepper-bar">
          {STEPS.map((step, idx) => {
            const isDone = idx < activeIdx;
            const isActive = idx === activeIdx;
            const statusClass = isDone
              ? 'step-done'
              : isActive
              ? 'step-active'
              : 'step-upcoming';

            return (
              <React.Fragment key={step.id}>
                <div className={`stepper-item ${statusClass}`}>
                  <span className="stepper-circle" aria-hidden="true">
                    {isDone ? '✓' : step.num}
                  </span>
                  <span className="stepper-label">{step.label}</span>
                </div>
                {idx < STEPS.length - 1 && (
                  <div
                    className={`stepper-connector ${isDone ? 'connector-done' : ''}`}
                    aria-hidden="true"
                  />
                )}
              </React.Fragment>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
