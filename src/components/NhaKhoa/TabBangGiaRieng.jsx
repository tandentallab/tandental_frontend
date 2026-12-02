import { useState } from "react";
import { useSelector } from "react-redux";
import {
  Box,
  Typography,
  Paper,
  TextField,
  CircularProgress,
  InputAdornment,
} from "@mui/material";
import { Search } from "lucide-react";

const formatCurrency = (value) => {
  if (value === undefined || value === null || isNaN(value)) return "0";
  return Number(value).toLocaleString("vi-VN");
};

export default function TabBangGiaRieng() {
  const { data, loading } = useSelector((state) => state.bangGia);
  const sanPham = useSelector((state) => state.sanPham);
  const [searchTerm, setSearchTerm] = useState("");

  const filteredData = data
    ? data.filter((item) =>
        item.tenSanPham?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : [];

  return (
    <Paper
      sx={{
        borderRadius: "16px",
        border: "1px solid #e2e8f0",
        overflow: "hidden",
      }}
    >
      <Box sx={{ p: 2, borderTop: "1px solid #e2e8f0" }}>
        <TextField
          fullWidth
          size="small"
          placeholder="Tìm kiếm sản phẩm theo tên..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search size={18} style={{ color: "#94a3b8" }} />
              </InputAdornment>
            ),
          }}
          sx={{
            "& .MuiOutlinedInput-root": {
              borderRadius: "8px",
            },
          }}
        />
      </Box>

      {loading ? (
        <Box sx={{ textAlign: "center", py: 4 }}>
          <CircularProgress />
        </Box>
      ) : (
        <Box>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "2fr 1fr 1fr",
              p: 2,
              bgcolor: "#f1f5f9",
              fontWeight: 700,
              alignItems: "center",
            }}
          >
            <Box>Sản phẩm</Box>
            <Box textAlign="right" sx={{ pr: 2 }}>
              Giá chung
            </Box>
            <Box textAlign="right">Giá áp dụng (VNĐ)</Box>
          </Box>

          {filteredData.length === 0 && (
            <Box sx={{ textAlign: "center", py: 4 }}>
              <Typography color="text.secondary">
                {data && data.length > 0
                  ? "Không tìm thấy sản phẩm phù hợp"
                  : "Chưa có bảng giá"}
              </Typography>
            </Box>
          )}

          {filteredData.map((item) => {
            const productCommon = Array.isArray(sanPham?.data)
              ? sanPham.data.find((sp) => sp._id === item.sanPhamId)
              : null;
            const giaChungHienThi = productCommon
              ? `${formatCurrency(productCommon.donGiaChung)} đ`
              : "—";

            return (
              <Box
                key={item.sanPhamId}
                sx={{
                  display: "grid",
                  gridTemplateColumns: "2fr 1fr 1fr",
                  alignItems: "center",
                  p: 2,
                  borderTop: "1px solid #e2e8f0",
                  "&:hover": { bgcolor: "#f8fafc" },
                }}
              >
                <Box>
                  <Typography sx={{ fontWeight: 600 }}>
                    {item.tenSanPham}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {item.nhomSanPham}
                  </Typography>
                </Box>

                <Box
                  textAlign="right"
                  sx={{ pr: 2, fontWeight: 500, color: "text.primary" }}
                >
                  {giaChungHienThi}
                </Box>

                <Box
                  textAlign="right"
                  sx={{
                    color: item.laGiaRieng ? "#dc2626" : "#111827",
                    fontWeight: item.laGiaRieng ? 700 : 500,
                  }}
                >
                  {formatCurrency(item.donGia)} đ
                </Box>
              </Box>
            );
          })}
        </Box>
      )}

      <Box sx={{ p: 2, borderTop: "1px solid #e2e8f0" }}>
        <Typography variant="caption" color="text.secondary">
          <span style={{ color: "#dc2626", fontWeight: 600 }}>
            ■ Giá màu đỏ
          </span>{" "}
          là đơn giá riêng &nbsp;|&nbsp;
          <span style={{ color: "#111827", fontWeight: 600 }}>
            ■ Giá màu đen
          </span>{" "}
          là đơn giá chung
        </Typography>
      </Box>
    </Paper>
  );
}
