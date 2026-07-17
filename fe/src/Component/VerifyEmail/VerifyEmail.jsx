import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { useToast } from "../../contexts/ToastContext";
import { ROUTES } from "../../constants";
import authService from "../../services/auth.service";
import "./VerifyEmail.css";

// Possible verification states
const STATUS = {
  LOADING: "loading",
  SUCCESS: "success",
  ERROR: "error",
};

export default function VerifyEmail() {
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const token = searchParams.get("token") || "";
  const [status, setStatus] = useState(STATUS.LOADING);
  const [errorMessage, setErrorMessage] = useState("");
  // Form gửi lại link xác minh (khi link hết hạn / đã bị thay thế).
  const [resendEmail, setResendEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [resendDone, setResendDone] = useState(false);
  // Đếm ngược tự chuyển về trang đăng nhập sau khi xác minh thành công.
  const REDIRECT_SECONDS = 10;
  const [countdown, setCountdown] = useState(REDIRECT_SECONDS);
  // Token xác minh chỉ dùng được MỘT lần (BE xóa token sau khi xác minh).
  // Guard này đảm bảo gọi API đúng một lần, tránh effect chạy lại (do StrictMode
  // hoặc do `toast` đổi identity mỗi khi danh sách toast thay đổi) khiến lần gọi
  // thứ hai thất bại và đè lên kết quả thành công.
  const verifiedRef = useRef(false);

  // Server (Render free-tier) có thể "ngủ" khi rảnh; khi bấm link, HTTP server
  // thức dậy vài giây TRƯỚC khi MongoDB kết nối lại → guard trả 503 "Database is
  // temporarily unavailable". Token CHƯA bị tiêu thụ trong trường hợp này, nên
  // ta tự động thử lại vài lần thay vì báo "Xác minh thất bại" ngay.
  const MAX_ATTEMPTS = 5;
  const RETRY_DELAY_MS = 3000;

  useEffect(() => {
    if (verifiedRef.current) return;
    verifiedRef.current = true;

    if (!token) {
      setStatus(STATUS.ERROR);
      setErrorMessage("Link xác minh không hợp lệ. Vui lòng thử lại.");
      return;
    }

    let cancelled = false;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    const verify = async () => {
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
          await authService.verifyEmail(token);
          if (cancelled) return;
          setStatus(STATUS.SUCCESS);
          toast.success("Email đã được xác minh thành công!");
          return;
        } catch (err) {
          if (cancelled) return;
          // Chỉ retry với lỗi tạm thời (server đang thức dậy / DB chưa sẵn sàng).
          // Lỗi vĩnh viễn (token sai/hết hạn) thì dừng ngay.
          if (err?.isTransient && attempt < MAX_ATTEMPTS) {
            setErrorMessage("");
            await sleep(RETRY_DELAY_MS);
            continue;
          }
          setStatus(STATUS.ERROR);
          setErrorMessage(
            err?.isTransient
              ? "Máy chủ đang khởi động lại. Vui lòng bấm lại link xác minh trong ít phút."
              : err?.message || "Link đã hết hạn hoặc không hợp lệ."
          );
          return;
        }
      }
    };

    verify();
    return () => {
      cancelled = true;
    };
    // Chỉ phụ thuộc `token`: KHÔNG đưa `toast` vào deps vì object toast đổi
    // identity mỗi lần thêm/bớt toast, sẽ làm effect chạy lại và verify trùng.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Sau khi xác minh thành công: đếm ngược và tự chuyển về trang đăng nhập sau 10s.
  useEffect(() => {
    if (status !== STATUS.SUCCESS) return;

    const interval = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    const timeout = setTimeout(() => {
      navigate(ROUTES.AUTH);
    }, REDIRECT_SECONDS * 1000);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [status, navigate]);

  const handleResend = async (e) => {
    e.preventDefault();
    if (resending || !resendEmail.trim()) return;
    setResending(true);
    try {
      const res = await authService.resendVerificationPublic(resendEmail.trim());
      setResendDone(true);
      toast.success(res?.message || "Đã gửi lại link xác minh. Vui lòng kiểm tra hộp thư.");
    } catch (err) {
      toast.error(err?.message || "Gửi lại email thất bại. Vui lòng thử lại.");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="verify-page">
      <motion.div
        className="verify-card"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="verify-brand">
          <div className="verify-brand-icon" />
          <h2>PreOnic</h2>
        </div>

        {status === STATUS.LOADING && (
          <div className="verify-loading">
            <div className="verify-spinner" />
            <p>Đang xác minh email của bạn...</p>
          </div>
        )}

        {status === STATUS.SUCCESS && (
          <div className="verify-result success">
            <div className="verify-result-icon success-icon">✓</div>
            <h3>Email đã được xác minh!</h3>
            <p>Tài khoản của bạn đã được kích hoạt. Bạn có thể đăng nhập ngay bây giờ.</p>
            <button className="btn-verify-action" onClick={() => navigate(ROUTES.AUTH)}>
              Đăng nhập ngay
            </button>
            <p className="verify-redirect-hint">
              Tự động chuyển về trang đăng nhập sau {countdown}s...
            </p>
          </div>
        )}

        {status === STATUS.ERROR && (
          <div className="verify-result error">
            <div className="verify-result-icon error-icon">✕</div>
            <h3>Xác minh thất bại</h3>
            <p>{errorMessage}</p>

            {resendDone ? (
              <p className="verify-resend-done">
                Đã gửi lại link xác minh. Vui lòng kiểm tra hộp thư (kể cả mục Spam).
              </p>
            ) : (
              <form className="verify-resend" onSubmit={handleResend}>
                <p className="verify-resend-hint">
                  Link đã hết hạn hoặc đã được thay thế? Nhập email để nhận link mới:
                </p>
                <input
                  type="email"
                  className="verify-resend-input"
                  placeholder="Email đăng ký"
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  required
                />
                <button type="submit" className="btn-verify-action" disabled={resending}>
                  {resending ? "Đang gửi..." : "Gửi lại link xác minh"}
                </button>
              </form>
            )}

            <div className="verify-actions">
              <button className="btn-verify-secondary" onClick={() => navigate(ROUTES.AUTH)}>
                Quay lại đăng nhập
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
