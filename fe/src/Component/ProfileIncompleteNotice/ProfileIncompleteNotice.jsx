// Chặn trước khi người dùng nhập form dài: hồ sơ thiếu thì BE trả 403 PROFILE_INCOMPLETE
// lúc submit và toàn bộ dữ liệu đã nhập bị mất. Hiện thông báo này thay cho form.
import { useNavigate } from "react-router-dom";
import { PROFILE_INCOMPLETE_PATH, rememberReturnPath } from "../../utils/profile";

const MISSING_HINT = {
  farmer: "số điện thoại, tỉnh/thành và tên nông trại",
  enterprise: "số điện thoại, tỉnh/thành, tên công ty và mã số thuế",
};

export default function ProfileIncompleteNotice({ role, action = "thực hiện thao tác này" }) {
  const navigate = useNavigate();
  const goProfile = () => {
    rememberReturnPath();
    navigate(PROFILE_INCOMPLETE_PATH);
  };
  return (
    <div
      role="alert"
      style={{
        margin: "16px 0", padding: "20px 24px", borderRadius: 12,
        background: "#fffbeb", border: "1px solid #fcd34d", color: "#78350f",
      }}
    >
      <strong style={{ display: "block", marginBottom: 6 }}>Hồ sơ chưa hoàn thiện</strong>
      <p style={{ margin: "0 0 14px" }}>
        Bạn cần bổ sung {MISSING_HINT[role] || "thông tin hồ sơ"} trước khi {action}.
      </p>
      <button
        type="button"
        onClick={goProfile}
        style={{
          background: "#16a34a", color: "#fff", border: 0, borderRadius: 8,
          padding: "9px 18px", fontWeight: 600, cursor: "pointer",
        }}
      >
        Cập nhật hồ sơ
      </button>
    </div>
  );
}
