import React, { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../../config/api";
import { getTenSanPhamDong } from "../../data/sanPhamConfig";

const DonHangDeliveryNotePrintPreview = () => {
  const { id } = useParams();
  const [params] = useSearchParams();
  const inDialog = params.get("dialog") === "1";
  const [loading, setLoading] = useState(true);
  const [donHang, setDonHang] = useState(null);
  const [company, setCompany] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [resDonHang, resCompany] = await Promise.all([
          api.get(`/donhang/${id}`, { params: { view: "print" } }),
          api.get('/cong-ty')
        ]);

        const donHangData = resDonHang.data?.data || resDonHang.data;
        if (donHangData) {
          setDonHang(donHangData);
        } else {
          console.error("Không có dữ liệu:", resDonHang.data);
        }

        if (resCompany.data && resCompany.data.data) {
          setCompany(resCompany.data.data);
        }
      } catch (err) {
        console.error("Lỗi fetch:", err.response?.status, err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  if (loading) return <div className="p-4">Đang tải...</div>;
  if (!donHang) return <div className="p-4">Không tìm thấy đơn hàng</div>;

  return <DonHangDeliveryNoteSheet donHang={donHang} company={company} inDialog={inDialog} />;
};

export function DonHangDeliveryNoteSheet({ donHang, company, inDialog }) {
  const navigate = useNavigate();

  const nhaKhoaTen =
    donHang.nhaKhoa?.tenGiaoDich || donHang.nhaKhoa?.hoVaTen || "";
  const bacSi = donHang.bacSi?.hoVaTen || "";
  const benhNhan = donHang.benhNhan?.hoVaTen || "";

  const buildTeethTextWithR = (viTri = []) => {
    if (!Array.isArray(viTri)) return "";
    const parts = viTri
      .map((v) => {
        if (!Array.isArray(v.soRang) || v.soRang.length === 0) return "";
        if (v.soRang.length === 1) return `R${v.soRang[0]}`;
        return `R${v.soRang[0]}->${v.soRang[v.soRang.length - 1]}`;
      })
      .filter(Boolean);
    return parts.join("; ");
  };

  const sanPhamList = donHang.danhSachSanPham || [];
  const sanPhamText = sanPhamList
    .map((sp) => {
      // 1. Xác định Loại đơn hàng (Mới, Sửa, Làm lại, Bảo hành)
      let loaiPrefix = "";
      const loai = sp.loaiDon || "";
      if (loai === "Hàng sửa" || loai === "Sửa") {
        loaiPrefix = "Sửa ";
      } else if (loai === "Hàng làm lại" || loai === "Làm lại") {
        loaiPrefix = "Làm lại ";
      } else if (loai === "Hàng bảo hành" || loai === "Bảo hành" || loai === "Bảo hảnh") {
        loaiPrefix = "Bảo hành ";
      }

      // 2. Số lượng
      const soLuong = sp.soLuong || 1;

      // 3. Tên sản phẩm
      const ten = getTenSanPhamDong(sp);

      // 4. Vị trí răng (thêm chữ R vào trước)
      const viTriText = sp.viTriText || buildTeethTextWithR(sp.viTri || sp.viTriRang);

      // 5. Màu sắc (đặt trong dấu ngoặc tròn)
      const mau = sp.mau ? `(${sp.mau})` : "";

      const parts = [
        loaiPrefix ? loaiPrefix.trim() : "",
        soLuong,
        ten,
        viTriText,
        mau
      ].filter(Boolean);

      return parts.join(" ");
    })
    .filter(Boolean)
    .join("\n");

  return (
    <div className={inDialog ? "bg-white" : "min-h-screen bg-gray-200"}>
      {!inDialog && (
        <div className="h-10 bg-[#00a8ff] flex justify-between items-center px-4">
          <span className="text-white font-medium text-base">Phiếu giao hàng</span>
          <button
            onClick={() => navigate(-1)}
            className="text-white text-2xl font-bold leading-none hover:text-gray-200 transition"
          >
            &times;
          </button>
        </div>
      )}

      <div className={`flex flex-col items-center print:items-start print:p-0 ${inDialog ? "" : "px-4 py-6"}`}>
        <div
          className={`print-area delivery-sheet ${inDialog ? "" : "max-w-[300px] border border-gray-400 shadow-lg"}`}
        >
          <div className="delivery-heading">
            <div className="delivery-emphasis">{company?.Ten || ""}</div>
            <div>{company?.DienThoai ? `Điện thoại: ${company.DienThoai}` : ""}</div>
            <div className="delivery-title delivery-emphasis">PHIẾU GIAO HÀNG</div>
            <div className="delivery-rule delivery-rule-dashed" />
          </div>

          <div className="delivery-fields">
            <span>Nha khoa:</span>
            <span className="delivery-emphasis">{nhaKhoaTen || "---"}</span>
            <span>Bác sĩ:</span>
            <span className="delivery-emphasis">{bacSi || "---"}</span>
            <span>Bệnh nhân:</span>
            <span className="delivery-emphasis">{benhNhan || "---"}</span>
            <span>Sản phẩm:</span>
            <span className="delivery-emphasis" style={{ whiteSpace: "pre-line" }}>{sanPhamText || "---"}</span>
          </div>

          <div className="delivery-rule" />
          <div className="delivery-note">
            <span>Ghi chú SX: </span>
            <span className="delivery-emphasis">{donHang.ghiChuSanXuat || "---"}</span>
          </div>

          <div className="delivery-rule" />
          <div className="delivery-note delivery-thanks">Xin cảm ơn quý Nha khoa!</div>
        </div>

        {!inDialog && (
          <div className="mt-4 flex gap-2">
            <button
              onClick={() => window.print()}
              className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition"
            >
              In trang này (Ctrl+P)
            </button>
            <button
              onClick={() => navigate(-1)}
              className="px-4 py-2 bg-gray-400 text-white rounded hover:bg-gray-500 transition"
            >
              Quay lại
            </button>
          </div>
        )}
      </div>

      <style>{`
        .delivery-sheet {
          box-sizing: border-box;
          width: 100%;
          padding: 24px;
          background: white;
          font: 13px/1.5 "Roboto", Arial, sans-serif;
        }
        .delivery-heading { text-align: center; font-size: 16px; line-height: 24px; }
        .delivery-emphasis { font-weight: 700; }
        .delivery-title, .delivery-note { margin-top: 8px; }
        .delivery-thanks { text-align: center; }
        .delivery-rule { margin-top: 12px; border-bottom: 1px solid #d1d5db; }
        .delivery-rule-dashed { margin-top: 8px; border-bottom: 1px dashed #6b7280; }
        .delivery-fields {
          display: grid;
          grid-template-columns: 78px minmax(0, 1fr);
          row-gap: 4px;
          margin-top: 12px;
        }

        @media print {
          html, body {
            background: white !important;
          }
          .print-area {
            box-shadow: none !important;
            border: none !important;
            width: 72mm !important;
            max-width: 100% !important;
            margin-left: 0 !important;
            margin-right: auto !important;
            padding: 4mm 0 !important;
            box-sizing: border-box !important;
          }
          button {
            display: none !important;
          }
          .h-10, .mt-4 {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}

export default DonHangDeliveryNotePrintPreview;
