import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiMapPin, FiCalendar, FiPackage, FiPlus, FiTrash2, FiX, FiArrowLeft,
  FiFileText, FiTag,
} from "react-icons/fi";
import Navbar from "../Navbar/Navbar";
import Footer from "../Footer/Footer";
import { ROUTES, FILE_SIZE_LIMIT } from "../../constants";
import productService, { resolveImageUrl } from "../../services/product.service";
import campaignService from "../../services/campaign.service";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import "./CampaignDetail.css";

const CATEGORY_LABELS = {
  fruit: "Trái cây", vegetable: "Rau củ", coffee: "Cà phê", rice: "Lúa gạo",
  spice: "Gia vị", tea: "Chè", grain: "Ngũ cốc", other: "Khác",
};
const CATEGORIES = Object.keys(CATEGORY_LABELS);

const PRODUCT_STATUS = {
  open: { label: "Đang cần bao tiêu", cls: "ps-open" },
  fully_contracted: { label: "Đã bao tiêu đủ", cls: "ps-full" },
  closed: { label: "Đã đóng", cls: "ps-closed" },
};

const fmtVND = (n) => new Intl.NumberFormat("vi-VN").format(n || 0);

export default function CampaignDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isLoggedIn } = useAuth();
  const toast = useToast();

  const [campaign, setCampaign] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [myProducts, setMyProducts] = useState([]);
  const [form, setForm] = useState({
    sourceProductId: "", productName: "", category: "other",
    expectedQuantity: "", expectedPrice: "", unit: "kg", description: "",
  });
  const [imageFile, setImageFile] = useState(null);

  const currentUserId = user?._id || user?.id;
  const isOwner =
    isLoggedIn && user?.role === "farmer" && campaign &&
    String(campaign.farmerId) === String(currentUserId);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await campaignService.getById(id);
      setCampaign(res?.data?.campaign || null);
      setProducts(res?.data?.products || []);
    } catch (err) {
      toast.error(err.response?.data?.message || "Không tải được chiến dịch");
      setCampaign(null);
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => { load(); }, [load]);

  // Nạp sản phẩm đã đăng bán của nông dân để chọn nhanh khi thêm vào chiến dịch.
  const openAddModal = async () => {
    setShowModal(true);
    try {
      const res = await productService.getMyProducts();
      setMyProducts(res?.data?.products || []);
    } catch { /* không bắt buộc */ }
  };

  const onPickSource = (pid) => {
    if (!pid) { setForm((f) => ({ ...f, sourceProductId: "" })); return; }
    const p = myProducts.find((x) => (x._id || x.id) === pid);
    setForm((f) => ({
      ...f,
      sourceProductId: pid,
      productName: p?.name || "",
      category: p?.category || "other",
      unit: p?.unit || "kg",
      description: p?.description || "",
    }));
  };

  const handleImage = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > FILE_SIZE_LIMIT) { toast.warning("Ảnh quá lớn (tối đa 5MB)."); return; }
    setImageFile(file);
  };

  const resetForm = () => {
    setForm({ sourceProductId: "", productName: "", category: "other", expectedQuantity: "", expectedPrice: "", unit: "kg", description: "" });
    setImageFile(null);
  };

  const handleAdd = async () => {
    if (!form.sourceProductId && !form.productName.trim()) {
      toast.warning("Vui lòng nhập tên sản phẩm hoặc chọn từ sản phẩm đã đăng bán."); return;
    }
    if (!form.expectedQuantity || Number(form.expectedQuantity) < 1) {
      toast.warning("Sản lượng dự kiến phải lớn hơn 0."); return;
    }
    setSubmitting(true);
    try {
      let image;
      if (imageFile) {
        try { image = await productService.uploadImage(imageFile); }
        catch (err) { toast.error(`Lỗi upload ảnh: ${err.message}`); setSubmitting(false); return; }
      }
      const payload = {
        expectedQuantity: Number(form.expectedQuantity),
        expectedPrice: Number(form.expectedPrice) || 0,
      };
      if (form.sourceProductId) {
        payload.sourceProductId = form.sourceProductId;
      } else {
        payload.productName = form.productName.trim();
        payload.category = form.category;
        payload.unit = form.unit;
        payload.description = form.description;
      }
      if (image) payload.image = image;

      await campaignService.addProduct(id, payload);
      toast.success("Đã thêm sản phẩm vào chiến dịch!");
      setShowModal(false);
      resetForm();
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Không thêm được sản phẩm");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProduct = async (p) => {
    if (!window.confirm(`Xóa "${p.productName}" khỏi chiến dịch?`)) return;
    try {
      await campaignService.deleteProduct(p._id || p.id);
      toast.success("Đã xóa sản phẩm");
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Không xóa được sản phẩm");
    }
  };

  // Doanh nghiệp đăng ký bao tiêu → mở luồng tạo hợp đồng bao tiêu (ContractFlow),
  // dữ liệu sản phẩm chiến dịch được điền sẵn. Hợp đồng ký xong sẽ tự tạo escrow.
  const handleRegister = (p) => {
    if (!isLoggedIn) {
      toast.info("Vui lòng đăng nhập bằng tài khoản doanh nghiệp để đăng ký bao tiêu.");
      navigate(ROUTES.AUTH);
      return;
    }
    if (user?.role !== "enterprise") {
      toast.warning("Chỉ tài khoản doanh nghiệp mới có thể đăng ký bao tiêu.");
      return;
    }
    const remaining = p.remainingQuantity ?? p.expectedQuantity ?? 1;
    const params = new URLSearchParams({
      farmerId: String(campaign?.farmerId || ""),
      farmerName: campaign?.farmName || "",
      cpName: p.productName || "",
      cpPrice: String(p.expectedPrice || ""),
      cpUnit: p.unit || "kg",
      cpQty: String(remaining > 0 ? remaining : 1),
    });
    navigate(`${ROUTES.CONTRACT_FLOW}?${params.toString()}`);
  };

  if (loading) {
    return (<><Navbar /><div className="cd-state"><div className="cd-spinner" /><p>Đang tải chiến dịch...</p></div></>);
  }
  if (!campaign) {
    return (
      <><Navbar />
        <div className="cd-state">
          <p>Không tìm thấy chiến dịch.</p>
          <button className="cd-btn-primary" onClick={() => navigate(ROUTES.CAMPAIGNS)}>Quay lại danh sách</button>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="cd-page">
        <div className="cd-hero" style={{ backgroundImage: `linear-gradient(rgba(15,45,25,0.72), rgba(15,45,25,0.82)), url(${resolveImageUrl(campaign.banner)})` }}>
          <div className="cd-hero-inner">
            <button className="cd-back" onClick={() => navigate(ROUTES.CAMPAIGNS)}><FiArrowLeft size={16} /> Tất cả chiến dịch</button>
            <p className="cd-hero-farm"><FiMapPin size={14} /> {campaign.farmName} · {campaign.province}</p>
            <h1>{campaign.title}</h1>
            <div className="cd-hero-meta">
              <span><FiCalendar size={15} /> Thu hoạch tháng {campaign.harvestMonth}/{campaign.harvestYear}</span>
              <span><FiPackage size={15} /> {products.length} sản phẩm cần bao tiêu</span>
            </div>
            {campaign.description && <p className="cd-hero-desc">{campaign.description}</p>}
          </div>
        </div>

        <div className="cd-container">
          <div className="cd-toolbar">
            <h2>Sản phẩm cần bao tiêu</h2>
            {isOwner && (
              <button className="cd-btn-primary" onClick={openAddModal}>
                <FiPlus size={17} /> Thêm sản phẩm
              </button>
            )}
          </div>

          {products.length === 0 ? (
            <div className="cd-empty">
              <p>{isOwner ? "Chiến dịch chưa có sản phẩm nào. Hãy thêm sản phẩm cần bao tiêu." : "Chiến dịch này chưa đăng sản phẩm nào."}</p>
              {isOwner && <button className="cd-btn-primary" onClick={openAddModal}><FiPlus size={17} /> Thêm sản phẩm đầu tiên</button>}
            </div>
          ) : (
            <div className="cd-grid">
              {products.map((p) => {
                const st = PRODUCT_STATUS[p.status] || PRODUCT_STATUS.open;
                const contracted = (p.expectedQuantity || 0) - (p.remainingQuantity ?? p.expectedQuantity);
                const pct = p.expectedQuantity ? Math.min(100, Math.round((contracted / p.expectedQuantity) * 100)) : 0;
                return (
                  <div className="cd-card" key={p._id || p.id}>
                    <div className="cd-card-img">
                      <img src={resolveImageUrl(p.image)} alt={p.productName} onError={(e) => { e.target.src = "/images/products/ca-phe.jpg"; }} />
                      <span className={`cd-pstatus ${st.cls}`}>{st.label}</span>
                      {isOwner && (
                        <button className="cd-card-del" title="Xóa" onClick={() => handleDeleteProduct(p)}><FiTrash2 size={14} /></button>
                      )}
                    </div>
                    <div className="cd-card-body">
                      <span className="cd-cat"><FiTag size={12} /> {CATEGORY_LABELS[p.category] || "Khác"}</span>
                      <h3>{p.productName}</h3>
                      <div className="cd-price">{fmtVND(p.expectedPrice)}₫<span>/{p.unit}</span></div>
                      <div className="cd-qty-row">
                        <span>Sản lượng dự kiến</span>
                        <strong>{fmtVND(p.expectedQuantity)} {p.unit}</strong>
                      </div>
                      <div className="cd-progress">
                        <div className="cd-progress-head">
                          <span>Đã bao tiêu</span><span>{pct}%</span>
                        </div>
                        <div className="cd-progress-bar"><div className="cd-progress-fill" style={{ width: `${pct}%` }} /></div>
                        <p className="cd-remain">Còn lại: {fmtVND(p.remainingQuantity ?? p.expectedQuantity)} {p.unit}</p>
                      </div>
                      {p.description && <p className="cd-desc">{p.description}</p>}
                      {!isOwner && p.status !== "closed" && (
                        <button className="cd-contact-btn" onClick={() => handleRegister(p)}>
                          <FiFileText size={15} /> Đăng ký bao tiêu
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      <Footer />

      <AnimatePresence>
        {showModal && (
          <motion.div className="cd-modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => !submitting && setShowModal(false)}>
            <motion.div className="cd-modal" initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.92, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}>
              <div className="cd-modal-head">
                <h3>Thêm sản phẩm cần bao tiêu</h3>
                <button onClick={() => setShowModal(false)} disabled={submitting}><FiX size={20} /></button>
              </div>
              <div className="cd-modal-body">
                {myProducts.length > 0 && (
                  <div className="cd-field">
                    <label>Chọn từ sản phẩm đã đăng bán (tùy chọn)</label>
                    <select value={form.sourceProductId} onChange={(e) => onPickSource(e.target.value)}>
                      <option value="">— Nhập thủ công —</option>
                      {myProducts.map((p) => <option key={p._id || p.id} value={p._id || p.id}>{p.name}</option>)}
                    </select>
                  </div>
                )}
                <div className="cd-field">
                  <label>Tên sản phẩm *</label>
                  <input type="text" value={form.productName} disabled={!!form.sourceProductId}
                    placeholder="VD: Xoài cát Hòa Lộc"
                    onChange={(e) => setForm({ ...form, productName: e.target.value })} />
                </div>
                <div className="cd-field-row">
                  <div className="cd-field">
                    <label>Loại</label>
                    <select value={form.category} disabled={!!form.sourceProductId}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}>
                      {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
                    </select>
                  </div>
                  <div className="cd-field">
                    <label>Đơn vị</label>
                    <input type="text" value={form.unit} disabled={!!form.sourceProductId}
                      onChange={(e) => setForm({ ...form, unit: e.target.value })} />
                  </div>
                </div>
                <div className="cd-field-row">
                  <div className="cd-field">
                    <label>Sản lượng dự kiến *</label>
                    <input type="number" min={1} value={form.expectedQuantity} placeholder="VD: 5000"
                      onChange={(e) => setForm({ ...form, expectedQuantity: e.target.value })} />
                  </div>
                  <div className="cd-field">
                    <label>Giá dự kiến (₫)</label>
                    <input type="number" min={0} value={form.expectedPrice} placeholder="VD: 35000"
                      onChange={(e) => setForm({ ...form, expectedPrice: e.target.value })} />
                  </div>
                </div>
                <div className="cd-field">
                  <label>Mô tả (tùy chọn)</label>
                  <textarea rows={2} value={form.description} disabled={!!form.sourceProductId}
                    onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
                {!form.sourceProductId && (
                  <div className="cd-field">
                    <label>Ảnh sản phẩm (tùy chọn)</label>
                    <input type="file" accept="image/*" onChange={handleImage} />
                    {imageFile && <span className="cd-file-name">{imageFile.name}</span>}
                  </div>
                )}
              </div>
              <div className="cd-modal-foot">
                <button className="cd-btn-ghost" onClick={() => setShowModal(false)} disabled={submitting}>Hủy</button>
                <button className="cd-btn-primary" onClick={handleAdd} disabled={submitting}>
                  {submitting ? "Đang thêm..." : "Thêm vào chiến dịch"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
