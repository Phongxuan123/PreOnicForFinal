// Kiểm tra hồ sơ đã đủ chưa — phải khớp logic isProfileComplete bên BE (be/src/models/User.model.ts).
export function isProfileComplete(u) {
  if (!u) return false;
  if (!u.fullName || !u.phone || !u.province) return false;
  if (u.role === 'farmer') return !!u.farmName;
  if (u.role === 'enterprise') return !!u.companyName && !!u.taxCode;
  return true;
}

// Lưu trang đang đứng để sau khi bổ sung hồ sơ thì quay lại đúng chỗ.
const RETURN_KEY = 'profileReturnTo';
export const PROFILE_INCOMPLETE_PATH = '/profile?incomplete=1';

export function rememberReturnPath(path = window.location.pathname + window.location.search) {
  if (!path.startsWith('/profile')) sessionStorage.setItem(RETURN_KEY, path);
}

export function popReturnPath() {
  const path = sessionStorage.getItem(RETURN_KEY);
  sessionStorage.removeItem(RETURN_KEY);
  return path;
}
