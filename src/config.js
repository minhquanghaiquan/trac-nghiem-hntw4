export const EXAM_CONFIG = {
  schoolName: 'TRƯỜNG CAO ĐẲNG KỸ THUẬT HẢI QUÂN',
  schoolSubtitle: 'NAVAL TECHNICAL COLLEGE • QUÂN CHỦNG HẢI QUÂN',
  establishedDate: '12-02-1979',
  portalBadge: 'CỔNG KIỂM TRA NHẬN THỨC CHÍNH TRỊ TRỰC TUYẾN',
  title: 'BỘ CÂU HỎI TỔNG HỢP (50 CÂU)',
  subtitle:
    'Các Nghị quyết, Quy định, Kết luận của Hội nghị lần thứ tư Ban Chấp hành Trung ương Đảng khóa XIV',
  part1Title: 'PHẦN I: THÔNG TIN THÍ SINH',
  part1Description:
    'Vui lòng điền đầy đủ, chính xác thông tin (đặc biệt là Số điện thoại dùng để tổng hợp điểm qua các lượt thi).',
  part2Title: 'PHẦN II: BÀI THI TRẮC NGHIỆM',
  part2Description:
    'Đọc kỹ câu hỏi và lựa chọn một phương án trả lời đúng nhất (A, B hoặc C) cho tất cả 50 câu hỏi.',

  /**
   * Dán đường dẫn Web App Google Apps Script vào đây (hoặc cấu hình trong file .env với VITE_APPS_SCRIPT_URL).
   * Ví dụ: 'https://script.google.com/macros/s/AKfycb.../exec'
   */
  appsScriptUrl:
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_APPS_SCRIPT_URL) || '',

  /**
   * Đặt thành true nếu muốn hiển thị đáp án đúng/sai chi tiết cho thí sinh ngay sau khi nộp bài.
   * Mặc định false theo ghi chú bộ đề: "(Dùng cho người chấm, không phát kèm phiếu làm bài)".
   */
  showAnswerKeyAfterSubmit: false,
};

export const CANDIDATE_FIELDS = [
  {
    key: 'fullName',
    label: 'Họ và tên',
    placeholder: 'Nhập họ và tên đầy đủ (VD: Nguyễn Văn An)',
    type: 'text',
    autoComplete: 'name',
    required: true,
    fullWidth: true,
  },
  {
    key: 'rank',
    label: 'Cấp bậc',
    placeholder: 'VD: Thiếu úy, Đại úy, QNCN, Học viên...',
    type: 'text',
    autoComplete: 'off',
    required: true,
    fullWidth: false,
  },
  {
    key: 'position',
    label: 'Chức vụ',
    placeholder: 'VD: Giảng viên, Cán bộ quản lý, Học viên...',
    type: 'text',
    autoComplete: 'organization-title',
    required: true,
    fullWidth: false,
  },
  {
    key: 'unit',
    label: 'Đơn vị',
    placeholder: 'VD: Khoa Cơ điện, Phòng Chính trị, Tiểu đoàn 1...',
    type: 'text',
    autoComplete: 'organization',
    required: true,
    fullWidth: false,
  },
  {
    key: 'phone',
    label: 'Số điện thoại',
    placeholder: 'Nhập SĐT 10 số (VD: 0912345678)',
    type: 'tel',
    autoComplete: 'tel',
    required: true,
    fullWidth: false,
  },
];
