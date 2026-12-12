import LegalTermsView from "./LegalTermsView";
import { disputeTypeLabel, groupsForDispute } from "./legalTerms.config";
import "./LegalTermsEditor.css";

/**
 * Khối "Điều khoản liên quan" ở trang khiếu nại.
 * CHỈ để Admin và hai bên tham chiếu — không tự tính tiền hay xử lý tranh chấp.
 */
export default function DisputeTermsBlock({ terms, type }) {
  if (!terms) {
    return (
      <div className="dtb">
        <div className="dtb-title">Điều khoản liên quan</div>
        <p className="dtb-empty">Hợp đồng này không có điều khoản pháp lý chi tiết (hợp đồng tạo trước khi có tính năng này).</p>
      </div>
    );
  }
  return (
    <div className="dtb">
      <div className="dtb-title">
        Điều khoản liên quan{disputeTypeLabel(type) ? ` — ${disputeTypeLabel(type)}` : ""}
      </div>
      <LegalTermsView terms={terms} only={groupsForDispute(type) || undefined} compact />
      <p className="dtb-note">Chỉ để tham chiếu khi xem xét. Hệ thống không tự động tính phạt hay giải ngân theo các điều khoản này.</p>
    </div>
  );
}
