import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiMapPin, FiCalendar, FiPackage, FiPlus, FiTrash2, FiX, FiChevronRight,
} from "react-icons/fi";
import Navbar from "../Navbar/Navbar";
import Footer from "../Footer/Footer";
import { ROUTES, FILE_SIZE_LIMIT } from "../../constants";
import { resolveImageUrl } from "../../services/product.service";
import productService from "../../services/product.service";
import campaignService from "../../services/campaign.service";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import "./CampaignHub.css";

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const CURRENT_YEAR = new Date().getFullYear();

const STATUS_META = {
  draft: { label: "Bản nháp", cls: "chip-draft" },
  active: { label: "Đang mở", cls: "chip-active" },
  completed: { label: "Đã kết thúc", cls: "chip-done" },
};

function CampaignCard({ campaign, onOpen, onDelete, owned }) {
  const meta = STATUS_META[campaign.status] || STATUS_META.draft;
  return (
    <motion.div
      className="ch-card"
      layout
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -6 }}
      transition={{ duration: 0.3 }}
      onClick={() => onOpen(campaign)}
    >
      <div className="ch-card-banner">
        <img
          src={resolveImageUrl(campaign.banner)}
          alt={campaign.title}
          onError={(e) => { e.target.src = "/images/products/ca-phe.jpg"; }}
        />
        <span className={`ch-chip ${meta.cls}`}>{meta.label}</span>
        {owned && (
          <button
            className="ch-card-del"
            title="Xóa chiến dịch"
            onClick={(e) => { e.stopPropagation(); onDelete(campaign); }}
          >
            <FiTrash2 size={15} />
          </button>
        )}
      </div>
      <div className="ch-card-body">
        <p className="ch-card-farm"><FiMapPin size={13} /> {campaign.farmName} · {campaign.province}</p>
        <h3 className="ch-card-title">{campaign.title}</h3>
        <div className="ch-card-meta">
          <span><FiCalendar size={14} /> Tháng {campaign.harvestMonth}/{campaign.harvestYear}</span>
          <span><FiPackage size={14} /> {campaign.totalProducts || 0} sản phẩm</span>
        </div>
        <div className="ch-card-cta">
          Xem sản phẩm bao tiêu <FiChevronRight size={16} />
        </div>
      </div>
    </motion.div>
  );
}

export default function CampaignHub() {
  const navigate = useNavigate();
  const { user, isLoggedIn } = useAuth();
  const toast = useToast();
  const isFarmer = isLoggedIn && user?.role === "farmer";

  const [campaigns, setCampaigns] = useState([]);
  const [myCampaigns, setMyCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    harvestMonth: new Date().getMonth() + 1,
    harvestYear: CURRENT_YEAR,
    description: "",
  });
  const [bannerFile, setBannerFile] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await campaignService.getAll();
      setCampaigns(res?.data?.campaigns || []);
      if (isFarmer) {
        const mine = await campaignService.getMyCampaigns();
        setMyCampaigns(mine?.data?.campaigns || []);
      }
    } catch {
      toast.error("Không tải được danh sách chiến dịch");
    } finally {
      setLoading(false);
    }
  }, [isFarmer, toast]);

  useEffect(() => { load(); }, [load]);

  const openDetail = (c) => navigate(`${ROUTES.CAMPAIGNS}/${c._id || c.id}`);

  const handleBanner = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > FILE_SIZE_LIMIT) {
      toast.warning(`Ảnh quá lớn (tối đa 5MB).`);
      return;
    }
    setBannerFile(file);
  };

  const handleCreate = async () => {
    setSubmitting(true);
    try {
      let banner;
      if (bannerFile) {
        try { banner = await productService.uploadImage(bannerFile); }
        catch (err) { toast.error(`Lỗi upload ảnh: ${err.message}`); setSubmitting(false); return; }
      }
      await campaignService.create({
        harvestMonth: Number(form.harvestMonth),
        harvestYear: Number(form.harvestYear),
        description: form.description,
        ...(banner ? { banner } : {}),
      });
      toast.success("Tạo chiến dịch thành công!");
      setShowModal(false);
      setBannerFile(null);
      setForm({ harvestMonth: new Date().getMonth() + 1, harvestYear: CURRENT_YEAR, description: "" });
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Không tạo được chiến dịch");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (c) => {
    if (!window.confirm(`Xóa chiến dịch "${c.title}"?`)) return;
    try {
      await campaignService.delete(c._id || c.id);
      toast.success("Đã xóa chiến dịch");
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Không xóa được chiến dịch");
    }
  };

  const myIds = new Set(myCampaigns.map((c) => c._id || c.id));

  return (
    <>
      <Navbar />
      <div className="ch-page">
        <div
          className="ch-hero"
          style={{
            backgroundImage: `linear-gradient(90deg, rgba(10,40,22,0.88) 0%, rgba(15,80,40,0.6) 45%, rgba(20,100,50,0.32) 100%), url(${process.env.PUBLIC_URL}/images/campaign-hero.jpg)`,
          }}
        >
          <div className="ch-hero-inner">
            <p className="ch-breadcrumb">Trang chủ › Chiến dịch</p>
            <h1>Chiến dịch bao tiêu nông sản</h1>
            <p className="ch-hero-sub">
              Khám phá kế hoạch thu hoạch của từng nông trại. Doanh nghiệp có thể xem
              các sản phẩm cần bao tiêu trong tháng và kết nối trực tiếp với nông dân.
            </p>
            {isFarmer && (
              <button className="ch-create-btn" onClick={() => setShowModal(true)}>
                <FiPlus size={18} /> Tạo chiến dịch cho nông trại
              </button>
            )}
          </div>
        </div>

        <div className="ch-container">
          {isFarmer && myCampaigns.length > 0 && (
            <section className="ch-section">
              <h2 className="ch-section-title">Chiến dịch của tôi</h2>
              <div className="ch-grid">
                {myCampaigns.map((c) => (
                  <CampaignCard key={c._id || c.id} campaign={c} onOpen={openDetail} onDelete={handleDelete} owned />
                ))}
              </div>
            </section>
          )}

          <section className="ch-section">
            <h2 className="ch-section-title">Tất cả chiến dịch</h2>
            {loading ? (
              <div className="ch-loading"><div className="ch-spinner" /><p>Đang tải chiến dịch...</p></div>
            ) : campaigns.length === 0 ? (
              <div className="ch-empty">
                <p>Hiện chưa có chiến dịch nào.</p>
                {isFarmer && (
                  <button className="ch-create-btn" onClick={() => setShowModal(true)}>
                    <FiPlus size={18} /> Tạo chiến dịch đầu tiên
                  </button>
                )}
              </div>
            ) : (
              <div className="ch-grid">
                {campaigns.map((c) => (
                  <CampaignCard
                    key={c._id || c.id}
                    campaign={c}
                    onOpen={openDetail}
                    onDelete={handleDelete}
                    owned={myIds.has(c._id || c.id)}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
      <Footer />

      <AnimatePresence>
        {showModal && (
          <motion.div
            className="ch-modal-overlay"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => !submitting && setShowModal(false)}
          >
            <motion.div
              className="ch-modal"
              initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.92, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="ch-modal-head">
                <h3>Tạo chiến dịch thu hoạch</h3>
                <button onClick={() => setShowModal(false)} disabled={submitting}><FiX size={20} /></button>
              </div>
              <div className="ch-modal-body">
                <p className="ch-modal-hint">
                  Mỗi chiến dịch tương ứng với một tháng thu hoạch của nông trại. Sau khi tạo,
                  bạn sẽ thêm các sản phẩm cần bao tiêu trong chiến dịch.
                </p>
                <div className="ch-field-row">
                  <div className="ch-field">
                    <label>Tháng thu hoạch</label>
                    <select value={form.harvestMonth} onChange={(e) => setForm({ ...form, harvestMonth: e.target.value })}>
                      {MONTHS.map((m) => <option key={m} value={m}>Tháng {m}</option>)}
                    </select>
                  </div>
                  <div className="ch-field">
                    <label>Năm</label>
                    <input type="number" min={CURRENT_YEAR} value={form.harvestYear}
                      onChange={(e) => setForm({ ...form, harvestYear: e.target.value })} />
                  </div>
                </div>
                <div className="ch-field">
                  <label>Mô tả chiến dịch (tùy chọn)</label>
                  <textarea rows={3} placeholder="Giới thiệu ngắn về mùa vụ, chất lượng nông sản..."
                    value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
                <div className="ch-field">
                  <label>Ảnh bìa (tùy chọn)</label>
                  <input type="file" accept="image/*" onChange={handleBanner} />
                  {bannerFile && <span className="ch-file-name">{bannerFile.name}</span>}
                </div>
              </div>
              <div className="ch-modal-foot">
                <button className="ch-btn-ghost" onClick={() => setShowModal(false)} disabled={submitting}>Hủy</button>
                <button className="ch-btn-primary" onClick={handleCreate} disabled={submitting}>
                  {submitting ? "Đang tạo..." : "Tạo chiến dịch"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
