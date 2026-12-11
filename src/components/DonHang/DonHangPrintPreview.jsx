import React, { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../../config/api";
import { QRCodeSVG } from "qrcode.react";
import ViTriRangTheoHam from "./ViTriRangTheoHam";

import LocalPrintshopIcon from '@mui/icons-material/LocalPrintshop';
import ArrowRightAltIcon from '@mui/icons-material/ArrowRightAlt';
import { getTenSanPhamDong } from "../../data/sanPhamConfig";

function AccessoryPrintTable({ title, items, nameField }) {
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", breakInside: "avoid" }}>
      <thead>
        <tr>
          <th style={{ border: "1px solid #000", textAlign: "center", fontWeight: "normal" }}>{title}</th>
          <th style={{ border: "1px solid #000", textAlign: "center", fontWeight: "normal" }}>S.L</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item, index) => (
          <tr key={index}>
            <td style={{ border: "1px solid #000", padding: "0 6px", fontWeight: "bold" }}>{item[nameField]}</td>
            <td style={{ border: "1px solid #000", textAlign: "center", fontWeight: "bold" }}>{item.soLuong}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const DonHangPrintPreview = ({ orderId } = {}) => {
  const { id: routeId } = useParams();
  const id = orderId || routeId;
  const [params] = useSearchParams();
  const inDialog = Boolean(orderId) || params.get("dialog") === "1";
  const [loading, setLoading] = useState(true);
  const [donHang, setDonHang] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const fetchData = async () => {
      try {
        setLoading(true);
        const res = await api.get(`/donhang/${id}`, { params: { view: "print", includeImplant: true }, signal: controller.signal });
        if (controller.signal.aborted) return;
        // Handle both response structures
        const donHangData = res.data?.data || res.data;
        if (donHangData) {
          setDonHang(donHangData);
        } else {
          console.error("Không có dữ liệu trả về:", res.data);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error("Lỗi fetch:", err.response?.status, err.message);
        if (err.response?.status === 404) {
          console.error("Không tìm thấy đơn hàng với ID:", id);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    fetchData();
    return () => controller.abort();
  }, [id]);

  if (loading) return <div className="p-4">Đang tải...</div>;
  if (!donHang) return <div className="p-4">Không tìm thấy đơn hàng</div>;

  return <DonHangPrintSheet donHang={donHang} inDialog={inDialog} />;
};

export function DonHangPrintSheet({ donHang, inDialog }) {
  const navigate = useNavigate();

  const formatDateTime = (date) => {
    if (!date) return "";
    const d = new Date(date);
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${min} - ${dd}/${mm}`;
  };

  const maDonHang = donHang.maDonHang || `TAN${donHang._id.substring(donHang._id.length - 8).toUpperCase()}`;

  const bacSi = donHang.bacSi?.hoVaTen || "";
  const benhNhan = donHang.benhNhan?.hoVaTen || "";
  const nhaKhoa =
    donHang.nhaKhoa?.tenGiaoDich || donHang.nhaKhoa?.hoVaTen || "";
  const accessories = donHang.danhSachPhuKien || [];
  const implantAccessories = donHang.phuKienImplant?.items || [];
  return (
    <div className={`relative ${inDialog ? "bg-white" : "min-h-screen bg-gray-300"}`}>
      {/* Toolbar - chỉ hiện trên màn hình, ẩn khi in */}
      {!inDialog && (
        <div className="no-print h-10 bg-[#00a8ff] flex justify-between items-center px-4">
          <span className="text-white font-medium">PHIẾU CHỈ ĐỊNH</span>
          <button
            onClick={() => navigate(-1)}
            className="text-white text-2xl font-bold leading-none hover:text-gray-200 transition"
          >
            &times;
          </button>
        </div>
      )}

      {!inDialog && (
        <button
          onClick={() => window.print()}
          className="absolute bottom-5 right-5 w-12 h-12 text-white bg-green-600 shadow rounded-full"
          title="In"
        >
          <LocalPrintshopIcon />
        </button>
      )}

      {/* A5 preview wrapper */}
      <div className={`flex justify-center ${inDialog ? "" : "px-4 py-6"}`}>
        <div
          className={`print-area bg-white ${inDialog ? "min-w-0" : "shadow-xl"}`}
          style={{ width: inDialog ? "100%" : "148mm", minHeight: inDialog ? undefined : "210mm", padding: "5mm", paddingTop: "20mm", fontFamily: "Segoe UI, serif", fontSize: "9pt", lineHeight: 1.5, color: "#000", boxSizing: "border-box" }}
        >

          {/* Header: 3 cột */}
          <div style={{ display: "grid", gridTemplateColumns: "auto 50px auto", gap: "8px", marginBottom: "8px" }}>
            {/* Left */}
            <div>
              <div>
                <span style={{ display: "inline-block", minWidth: "80px" }}>Mã số: </span>
                <span style={{ fontWeight: "bold" }}>{maDonHang}</span>
              </div>
              <div>
                <span style={{ display: "inline-block", minWidth: "80px" }}>Nha khoa: </span>
                <span style={{ fontWeight: "bold" }}>{nhaKhoa || "---"}</span>
              </div>
              <div>
                <span style={{ display: "inline-block", minWidth: "80px" }}>Bác sĩ: </span>
                <span style={{ fontWeight: "bold" }}>{bacSi}</span>
              </div>
              <div>
                <span style={{ display: "inline-block", minWidth: "80px" }}>Bệnh nhân: </span>
                <span style={{ fontWeight: "bold" }}>{benhNhan}</span>
              </div>
            </div>

            {/* Center: QR */}
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "center", paddingTop: "2px" }}>
              <QRCodeSVG value={maDonHang} size={56} level="L" />
            </div>

            {/* Right */}
            <div style={{ textAlign: "left", marginLeft: "auto" }}>
              <div>
                <span style={{ display: "inline-block", minWidth: "100px" }}>Nhận: </span>
                <span style={{ fontWeight: "bold" }}>{formatDateTime(donHang.ngayNhan)}</span>
              </div>
              <div>
                <span style={{ display: "inline-block", minWidth: "100px" }}>Giao: </span>
                <span style={{ fontWeight: "bold" }}>{formatDateTime(donHang.henGiao)}</span>
              </div>
              <div>
                <span style={{ display: "inline-block", minWidth: "100px" }}>Chỉ định giao: </span>
                <span style={{ fontWeight: "bold" }}>{(() => {
                  const allYct = (donHang.danhSachSanPham || []).flatMap(sp => sp.yeuCauThu || []);
                  if (donHang.trangThai === "Đang thử" && allYct.length > 0) {
                    const idx = donHang.buocThuHienTai ?? 0;
                    return allYct[idx]?.congDoan || "Hoàn thành";
                  }
                  return "Hoàn thành";
                })()}</span>
              </div>
            </div>
          </div>

          {/* Main product table */}
          <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "8px" }}>
            <thead>
              <tr style={{ borderTop: "1px solid #000", borderBottom: "1px solid #000" }}>
                <th style={{ border: "1px solid #000", padding: "0 6px", textAlign: "center", fontWeight: "normal", minWidth: "150px" }}>Loại phục hình</th>
                <th style={{ border: "1px solid #000", padding: "0 6px", textAlign: "center", fontWeight: "normal", width: "30px" }}>S.L</th>
                <th style={{ border: "1px solid #000", padding: "0 6px", textAlign: "center", fontWeight: "normal" }}>Răng</th>
                <th style={{ border: "1px solid #000", padding: "0 6px", textAlign: "center", fontWeight: "normal" }}>Màu</th>
                <th style={{ border: "1px solid #000", padding: "0 6px", textAlign: "center", fontWeight: "normal" }}>Loại</th>
              </tr>
            </thead>
            <tbody>
              {donHang.danhSachSanPham && donHang.danhSachSanPham.length > 0 ? (
                donHang.danhSachSanPham.map((sp, index) => (
                  <tr key={index}>
                    <td style={{ border: "1px solid #000", padding: "0 6px", fontWeight: "bold" }}>
                      {getTenSanPhamDong(sp) || "---"}
                    </td>
                    <td style={{ border: "1px solid #000", textAlign: "center", fontWeight: "bold" }}>
                      {sp.soLuong || 1}
                    </td>
                    <td style={{ border: "1px solid #000", textAlign: "center", fontWeight: "bold" }}>
                      <ViTriRangTheoHam viTri={sp.viTri} viTriText={sp.viTriText} printOrder />
                    </td>
                    <td style={{ border: "1px solid #000", textAlign: "center", fontWeight: "bold" }}>
                      {sp.mau || ""}
                    </td>
                    <td style={{ border: "1px solid #000", textAlign: "center", fontWeight: "bold" }}>
                      {
                        sp.loaiDon === "Hàng sửa" ? "Sửa" : sp.loaiDon === "Hàng bảo hành" ? "Bảo hành" : sp.loaiDon === "Hàng làm lại" ? "Làm lại" : "Mới"
                      }
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" style={{ border: "1px solid #000", padding: "6px", textAlign: "center" }}>---</td>
                </tr>
              )}
            </tbody>
          </table>

          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)", gap: "12px" }}>
            {/* Chỉ định / ghi chú */}
            <div>
              {donHang.chiDinhBacSi && (
                <div style={{ marginBottom: "6px" }}>
                  <div>Chỉ định:</div>
                  <div style={{ fontWeight: "bold", whiteSpace: "pre-wrap" }}>{donHang.chiDinhBacSi}</div>
                </div>
              )}

              {donHang.nhaKhoa?.moTa && (
                <div style={{ marginBottom: "6px" }}>
                  <div>Yêu cầu kỹ thuật:</div>
                  <div style={{ fontWeight: "bold", whiteSpace: "pre-wrap" }}>{donHang.nhaKhoa.moTa}</div>
                </div>
              )}
            </div>

            {(accessories.length > 0 || implantAccessories.length > 0) && (
              <div data-print-accessories style={{ display: "grid", alignContent: "start", gap: "8px" }}>
                {accessories.length > 0 && (
                  <AccessoryPrintTable title="Phụ kiện" items={accessories} nameField="tenPhuKien" />
                )}
                {implantAccessories.length > 0 && (
                  <AccessoryPrintTable title="Phụ kiện implant" items={implantAccessories} nameField="tenVatLieu" />
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          @page {
            size: A5 portrait;
            margin: 0;
          }
          html, body {
            background: white;
            margin: 0;
            padding: 0;
          }
          .no-print {
            display: none !important;
          }
          .print-area {
            box-shadow: none !important;
            width: 148mm !important;
            min-height: 210mm !important;
            padding: 10mm !important;
          }
          /* Hide everything except print-area */
          body > * { visibility: hidden; }
          .print-area, .print-area * { visibility: visible; }
          .print-area {
            position: fixed;
            top: 2cm;
            left: 0;
          }
        }
      `}</style>
    </div>
  );
}

export default DonHangPrintPreview;
