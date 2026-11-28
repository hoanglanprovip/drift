# JDM Drift Rush

Game đua xe drift 3D chạy trực tiếp trên trình duyệt web với vật lý drift kiểu **ZingSpeed** (`Shift` drift tích N2O, Tiểu Phun / Song Phun, Đại Phun `Space`, combo **CW / CWW MAX**), 4 mẫu xe JDM nguyên bản dựng khối cong thực tế độ được trong Showroom 3D, 6 đường đua phong cách Nhật Bản (10–13 góc cua mỗi map), hệ thống Time Attack và Ghost Car lưu kỷ lục cá nhân.

## Chạy game trên máy (Local)

Yêu cầu: **Node.js 20+**

```powershell
# Mở PowerShell trong thư mục drift
npm.cmd install
npm.cmd run dev
```

Mở trình duyệt vào địa chỉ `http://localhost:5173`.

### Các lệnh khác
- Chạy test tự động: `npm.cmd test`
- Build bản production (xuất ra thư mục `dist/`): `npm.cmd run build`
- Xem thử bản build production: `npm.cmd run preview`

## Phím điều khiển

| Phím | Chức năng |
|---|---|
| `W A S D` hoặc `↑ ← ↓ →` | Ga, Phanh/Lùi, Đánh lái |
| `Shift` + Rẽ | Drift vào cua & nạp khí N2O |
| Nhấp `W` / `↑` (hoặc `E` / `X`) | **Tiểu Phun** / **Song Phun** sau khi thoát drift |
| `Space` (hoặc `Ctrl` / `N`) | **Đại Phun N2O** (kết hợp Tiểu Phun ra **CW / CWW MAX**) |
| `R` | Chạy lại nhanh từ vạch xuất phát |
| `C` | Đổi góc Camera (Chuẩn / Gần) |
| `G` | Bật/tắt Ghost kỷ lục cá nhân |
| `M` | Bật/tắt âm thanh |
| `Esc` | Tạm dừng |

## Cách đăng lên GitHub Pages (Miễn phí)

Dự án đã cấu hình sẵn `base: './'` trong `vite.config.ts` và workflow tự động tại `.github/workflows/deploy.yml`.

1. Tạo một repository mới trên GitHub (ví dụ `jdm-drift-rush`, để chế độ **Public**).
2. Mở PowerShell trong thư mục `Desktop\drift` và đẩy code lên:
   ```powershell
   git remote add origin https://github.com/<TEN_GITHUB_CUA_BAN>/jdm-drift-rush.git
   git push -u origin main
   ```
3. Trên trang repo GitHub, vào **Settings → Pages → Build and deployment → Source**, chọn **GitHub Actions**.
4. Vào tab **Actions**, đợi workflow *Deploy JDM Drift Rush to GitHub Pages* chạy xanh (~1 phút) là game sẽ online tại:
   `https://<TEN_GITHUB_CUA_BAN>.github.io/jdm-drift-rush/`
