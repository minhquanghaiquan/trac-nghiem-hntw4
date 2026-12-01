# Cổng Kiểm Tra Nhận Thức Trực Tuyến — Trường Cao đẳng Kỹ thuật Hải quân

Ứng dụng web trắc nghiệm tĩnh bằng **ReactJS** được thiết kế riêng cho **Trường Cao đẳng Kỹ thuật Hải quân** với **Bộ 50 câu hỏi tổng hợp** (*Các Nghị quyết, Quy định, Kết luận của Hội nghị lần thứ tư Ban Chấp hành Trung ương Đảng khóa XIV*), tích hợp xác thực thông tin thí sinh (kiểm tra chuẩn số điện thoại Việt Nam), tự động xáo trộn thứ tự câu hỏi, chấm điểm và gửi kết quả qua HTTP POST tới Google Apps Script để lưu vào Google Sheets.

---

## 1. Cấu trúc thư mục

- `src/data/questions.js`: Bộ 50 câu hỏi trắc nghiệm và bảng đáp án chuẩn.
- `src/config.js`: Cấu hình tiêu đề bài thi, danh sách trường thông tin thí sinh, URL Web App Google Apps Script và tùy chọn hiển thị đáp án sau khi nộp.
- `src/components/`: Các thành phần giao diện:
  - `PortalHeader.jsx`: Banner tiêu đề và thanh tiến trình 3 bước (`Thông tin thí sinh` → `Làm bài trắc nghiệm` → `Kết quả & Nộp bài`).
  - `CandidateInfoSection.jsx`: Màn hình Bước 1 — Form nhập 5 thông tin thí sinh (bắt buộc nhập đúng trước khi vào làm bài).
  - `QuizWorkspace.jsx`, `QuestionCard.jsx`, `ProgressBar.jsx`, `QuestionNavModal.jsx`: Màn hình Bước 2 — Giao diện **Flashcard vuốt trái/phải** tối ưu cho điện thoại di động, hiển thị từng câu hỏi radio, nút điều hướng ngón tay, đồng hồ thời gian làm bài và bảng điều hướng 1–50.
  - `ResultView.jsx`: Màn hình Bước 3 — Thông báo điểm số, xếp loại, trạng thái đồng bộ Google Sheets và nút gửi lại / tải JSON dự phòng.
- `src/utils/quizHelpers.js`: Logic kiểm tra hợp lệ, tính điểm, tạo JSON payload và gửi `fetch` HTTP POST.
- `google-apps-script/Code.gs`: Mã Google Apps Script (`doPost(e)`, `doGet()`) ghi dữ liệu vào Google Sheets.

---

## 2. Cấu trúc JSON Payload gửi tới Google Apps Script

Khi thí sinh nhấn **Nộp bài**, ứng dụng tổng hợp dữ liệu theo định dạng JSON:

```json
{
  "submittedAt": "2026-12-01T13:05:00.000Z",
  "submittedAtLocal": "01/12/2026 20:05:00",
  "examTitle": "BỘ CÂU HỎI TỔNG HỢP (50 CÂU)",
  "candidate": {
    "fullName": "Nguyễn Văn A",
    "rank": "Đại úy",
    "position": "Đại đội trưởng",
    "unit": "Tiểu đoàn 1",
    "phone": "0912345678"
  },
  "score": 46,
  "totalQuestions": 50,
  "scoreScale10": 9.2,
  "percentage": 92,
  "answers": [
    {
      "questionNumber": 1,
      "questionText": "...",
      "selectedOption": "A",
      "selectedOptionText": "...",
      "correctOption": "A",
      "isCorrect": true
    }
  ]
}
```

> **Lưu ý kỹ thuật CORS với Google Apps Script:**  
> Hàm `fetch` sử dụng `Content-Type: text/plain;charset=utf-8` cùng `body: JSON.stringify(payload)` để trình duyệt gửi trực tiếp yêu cầu POST mà không bị chặn CORS preflight `OPTIONS` (do Google Apps Script Web App không xử lý `OPTIONS`). Ở phía server, `doPost(e)` vẫn đọc chuỗi JSON nguyên vẹn qua `e.postData.contents` và gọi `JSON.parse(...)`.

---

## 3. Hướng dẫn triển khai Google Apps Script & Google Sheets

1. Tạo một bảng tính **Google Sheets** mới.
2. Trên thanh menu chọn **Tiện ích mở rộng (Extensions) → Apps Script**.
3. Xóa code mặc định trong `Code.gs`, sao chép toàn bộ nội dung file [`google-apps-script/Code.gs`](./google-apps-script/Code.gs) dán vào và nhấn **Lưu (Ctrl+S)**.
4. (Khuyên dùng) Chọn hàm `testSetupAndSamplePost` trên thanh công cụ và nhấn **Chạy (Run)** để cấp quyền truy cập Google Sheets và kiểm tra tạo sheet `KetQuaThi` thành công.
5. Nhấn **Triển khai (Deploy) → Tùy chọn triển khai mới (New deployment)**:
   - Chọn loại: **Ứng dụng web (Web app)**.
   - **Thực thi dưới tên (Execute as)**: `Tôi (Me)`.
   - **Ai có quyền truy cập (Who has access)**: `Bất kỳ ai (Anyone)`.
6. Nhấn **Triển khai (Deploy)** và sao chép đường dẫn **Web App URL** (có dạng `https://script.google.com/macros/s/.../exec`).

---

## 4. Cài đặt và chạy ứng dụng ReactJS

### Chạy môi trường phát triển (Dev)
```bash
npm install
cp .env.example .env
# Mở file .env và dán URL Web App vào VITE_APPS_SCRIPT_URL
npm run dev
```

### Build thành web tĩnh để xuất bản (`dist/`)
Bạn có thể dán trực tiếp URL Web App vào file `.env` (`VITE_APPS_SCRIPT_URL=...`) hoặc trong `src/config.js` (`appsScriptUrl`), sau đó chạy:

```bash
npm run build
```

Thư mục `dist/` sau khi build là **ứng dụng web tĩnh hoàn chỉnh**, có thể triển khai miễn phí lên **GitHub Pages, Netlify, Vercel, Cloudflare Pages** hoặc bất kỳ máy chủ web tĩnh nào (Nginx, Apache, IIS).
