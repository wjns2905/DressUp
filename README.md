# DressUp — Tủ Đồ Điện Tử & Phối Đồ Trực Tuyến

> **Mở tủ đồ, bật cá tính!** — Không cần mua thêm, vẫn có đồ đẹp để mặc mỗi ngày.

🌐 **Live Demo (GitHub Pages):** `https://wjns2905.github.io/DressUp/`  
👤 **Tác giả:** [wjns2905](https://github.com/wjns2905)

## Tính năng nổi bật

- **Tủ đồ điện tử (`Items`):** Quản lý 65+ món trang phục tách nền trong suốt (`Áo`, `Áo khoác`, `Quần`, `Váy`, `Giày dép`, `Phụ kiện`), hỗ trợ tải ảnh cá nhân lưu cục bộ (`localStorage`), tìm kiếm và lọc nhanh.
- **Phối đồ trực tuyến 6 lớp (`Phối đồ ngay`):** Khung ma-nơ-canh thợ may (*Atelier Tailor Dress Form*) và chế độ *Flatlay* thuần quần áo với chuẩn Z-Index 6 lớp, kiểm tra 2 công thức khung trang phục và quy tắc phối 10 màu / ma trận phong cách.
- **Động cơ gợi ý 4 bước (`Outfit dành cho bạn`):** Lọc tự động theo *Giới tính*, *Thời tiết*, *Dịp sử dụng*, *Phong cách*, kèm 15 set Lookbook mẫu và **Gợi ý mua sắm bù đắp** (25 sản phẩm từ Shopee, TikTok Shop, Lazada).
- **Chợ đồ DressUp (`Chợ đồ`):** Kết nối thanh lý giá rẻ, trao đổi đồ và tặng miễn phí `0đ` khu vực Hà Nội với bộ lọc theo vị trí, giá và độ mới.

## Cấu trúc dự án

```text
DressUp/
├── index.html                  # Giao diện chính & các modal Auth / Profile / Thêm đồ
├── css/dressup.css             # Design System 60-30-10 (#FAF8F5, #1E293B, #FF6B5B, #10B981)
├── js/
│   ├── dressup_data.js         # Dữ liệu 65 món đồ, 15 Lookbook, 25 gợi ý & 10 tin chợ đồ
│   ├── dressup_engine.js       # Thuật toán phối đồ 4 bước, 5 luật màu sắc & ma trận phong cách
│   └── dressup_app.js          # Điều khiển UI, khung ma-nơ-canh & lưu trữ cục bộ
├── assets/dressup/
│   ├── favicon.svg
│   ├── wardrobe_cutout/        # 65 ảnh trang phục PNG nền trong suốt
│   ├── shopping_cutout/        # 25 ảnh gợi ý mua sắm PNG nền trong suốt
│   └── market/                 # 10 ảnh thực tế bài đăng Chợ đồ DressUp
├── .nojekyll
└── .github/workflows/pages.yml # Tự động triển khai GitHub Pages miễn phí
```

## Tác giả

Phát triển và phát hành bởi **wjns2905**.
