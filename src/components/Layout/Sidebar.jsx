import React, { useState, useEffect } from "react";
import {
  Toolbar,
  Drawer,
  List,
  ListItemButton,
  ListItemText,
  ListItemIcon,
  Collapse,
  Tooltip,
  useMediaQuery,
  useTheme,
  IconButton,
  Box,
} from "@mui/material";

import {
  ExpandLess,
  ExpandMore,
  Dashboard,
  ShoppingCart,
  LocalHospital,
  Contacts,
  People,
  Assignment,
  Receipt,
  BarChart,
  Settings,
  Category,
  AccountTree,
  ReceiptLong,
  CreditCard,
  Menu as MenuIcon,
  Close as CloseIcon,
} from "@mui/icons-material";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";

import RequestQuoteIcon from "@mui/icons-material/RequestQuote";
import PaymentsIcon from "@mui/icons-material/Payments";
import BadgeIcon from "@mui/icons-material/Badge";

import { useNavigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { hasRouteAccess } from "../../config/permissions";
import {
  MAIN_MENU,
  CUSTOMER_MENU,
  OTHER_MENU,
  SETTING_MENU,
} from "../../config/menuConfig";

// 🎨 BẢNG MÀU CHO ICON — mỗi mục một màu riêng để dễ phân biệt khi nhìn lướt qua
const ICON_COLOR_PALETTE = [
  "#2563eb", // blue
  "#f59e0b", // amber
  "#ef4444", // red
  "#8b5cf6", // violet
  "#10b981", // emerald
  "#ec4899", // pink
  "#06b6d4", // cyan
  "#f97316", // orange
  "#6366f1", // indigo
  "#14b8a6", // teal
  "#84cc16", // lime
  "#a855f7", // purple
  "#0ea5e9", // sky
  "#22c55e", // green
  "#eab308", // yellow
];

// Màu cố định cho icon của 2 nhóm menu xổ (không đổi theo index)
const CUSTOMER_GROUP_COLOR = "#8b5cf6"; // violet — nhóm "Quản lý khách hàng"
const SETTING_GROUP_COLOR = "#64748b"; // slate — nhóm "Thiết lập"

const Sidebar = ({ company, collapsed }) => {
  const navigate = useNavigate();
  const location = useLocation();
  // 1. LOGIC LẤY THÔNG TIN USER TỪ FILE 1
  const auth = useSelector((state) => state.auth);
  const currentUser = auth?.user;

  // 2. LOGIC RESPONSIVE VÀ LAYOUT TỪ FILE 2
  const theme = useTheme();
  const isMobileSize = useMediaQuery(theme.breakpoints.down("md"));
  const [mobileOpen, setMobileOpen] = useState(false);

  // Kích thước & Trạng thái Drawer
  const drawerWidth = isMobileSize ? 250 : collapsed ? 68 : 250;
  const isOpen = isMobileSize || !collapsed;

  const menu = MAIN_MENU;
  const customerMenu = CUSTOMER_MENU;
  const otherMenu = OTHER_MENU;
  const settingMenu = SETTING_MENU;

  /* ===== LỌC MENU DỰA TRÊN QUYỀN (SỬ DỤNG currentUser) ===== */
  const filteredMainMenu = menu.filter((item) =>
    hasRouteAccess(currentUser, item.router)
  );
  const filteredCustomerMenu = customerMenu.filter((item) =>
    hasRouteAccess(currentUser, item.router)
  );
  const filteredOtherMenu = otherMenu.filter((item) =>
    hasRouteAccess(currentUser, item.router)
  );
  const filteredSettingMenu = settingMenu.filter((item) =>
    hasRouteAccess(currentUser, item.router)
  );

  const hasCustomerGroup = filteredCustomerMenu.length > 0;
  const hasSettingGroup = filteredSettingMenu.length > 0;

  /* ===== ACTIVE STATE & ĐIỀU HƯỚNG ===== */
  const checkActive = (path) => {
    if (path === "/") return location.pathname === "/";
    if (
      path === "/bao-cao" &&
      location.pathname.startsWith("/bao-cao/doanh-thu")
    ) {
      return false;
    }
    return location.pathname.startsWith(path);
  };

  const [openCustomer, setOpenCustomer] = useState(false);
  const [openSetting, setOpenSetting] = useState(false);

  useEffect(() => {
    if (customerMenu.some((item) => location.pathname.startsWith(item.router)))
      setOpenCustomer(true);
    if (settingMenu.some((item) => location.pathname.startsWith(item.router)))
      setOpenSetting(true);
  }, [location.pathname]);

  const handleNavigate = (router) => {
    // 🔥 FIX: Truyền thêm state báo hiệu click từ Sidebar chính
    navigate(router, { state: { isFromMainSidebar: true } });
    if (isMobileSize) setMobileOpen(false);
  };

  /* ===== ĐỒNG BỘ STYLES CHUẨN PIXEL ===== */
  const getListItemSx = (paddingLeft, active = false) => ({
    justifyContent: "flex-start",
    width: "calc(100% - 16px)", // Chiếm full trừ đi 16px (margin 2 bên)
    margin: "4px 8px", // Ép margin 8px cố định để bg luôn nằm giữa
    pl: paddingLeft,
    pr: 1.5,
    borderRadius: 2,
    backgroundColor: active ? "#bfdbfe" : "transparent",
    "&:hover": { backgroundColor: active ? "#93c5fd" : "rgba(0, 0, 0, 0.04)" },
    overflow: "hidden",
    transition: "padding-left 0.2s", // Hiệu ứng đẩy lùi text khi thụt lề
  });

  const iconSx = {
    minWidth: 24,
    width: 24,
    mr: 2, // Đẩy chữ cách icon đúng 16px
    justifyContent: "center",
    flexShrink: 0,
    color: "inherit",
  };

  /* ===== MÀU ICON THEO ROUTER (ổn định, không đổi khi list thay đổi thứ tự lọc) ===== */
  const getIconColor = (router) => {
    // Hash đơn giản từ router để mỗi mục luôn nhận đúng 1 màu cố định
    let hash = 0;
    for (let i = 0; i < router.length; i++) {
      hash = router.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash) % ICON_COLOR_PALETTE.length;
    return ICON_COLOR_PALETTE[index];
  };

  /* ===== RENDER MENU ITEM ===== */
  const renderMenuItem = (item, nested = false) => {
    const active = checkActive(item.router);
    // 🚨 FIX QUAN TRỌNG: Nếu là menu con, chỉ thụt lề khi sidebar MỞ. Nếu ĐÓNG, lùi về 1.5 bằng hàng với cha.
    const paddingLeft = nested && isOpen ? 3.5 : 1.5;
    const iconColor = getIconColor(item.router);

    return (
      <Tooltip
        key={item.router}
        title={!isOpen ? item.name : ""}
        placement="right"
        disableHoverListener={isOpen}
      >
        <ListItemButton
          onClick={() => handleNavigate(item.router)}
          sx={getListItemSx(paddingLeft, active)}
        >
          <ListItemIcon sx={iconSx}>
            {React.cloneElement(item.icon, {
              style: { color: iconColor, ...(item.icon.props?.style || {}) },
            })}
          </ListItemIcon>
          <ListItemText primary={item.name} sx={{ whiteSpace: "nowrap" }} />
        </ListItemButton>
      </Tooltip>
    );
  };

  const drawerContent = (
    <>
      <Toolbar sx={{ px: 2, overflow: "hidden" }}>
        <Box
          sx={{
            fontWeight: 700,
            fontSize: 18,
            color: "#2563eb",
            whiteSpace: "nowrap",
          }}
        >
          {company?.Ten ? company.Ten.toUpperCase() : ""}
        </Box>
        {isMobileSize && (
          <IconButton onClick={() => setMobileOpen(false)} sx={{ ml: "auto" }}>
            <CloseIcon />
          </IconButton>
        )}
      </Toolbar>

      <List>
        {filteredMainMenu.map((item) => renderMenuItem(item))}

        {hasCustomerGroup && (
          <>
            <ListItemButton
              onClick={() => setOpenCustomer(!openCustomer)}
              // Luôn là 1.5, không truyền active để không bao giờ bị tô màu
              sx={getListItemSx(1.5, false)}
            >
              <ListItemIcon sx={iconSx}>
                <People style={{ color: CUSTOMER_GROUP_COLOR }} />
              </ListItemIcon>
              <ListItemText
                primary="Quản lý khách hàng"
                sx={{ whiteSpace: "nowrap" }}
              />
              {/* Chỉ hiện mũi tên khi mở rộng, tránh bị dồn ép layout khi thu nhỏ */}
              {isOpen &&
                (openCustomer ? (
                  <ExpandLess sx={{ flexShrink: 0 }} />
                ) : (
                  <ExpandMore sx={{ flexShrink: 0 }} />
                ))}
            </ListItemButton>
            {/* Vẫn cho xổ xuống ngay cả khi sidebar chỉ có icon */}
            <Collapse in={openCustomer} timeout="auto" unmountOnExit>
              <List component="div" disablePadding>
                {filteredCustomerMenu.map((item) => renderMenuItem(item, true))}
              </List>
            </Collapse>
          </>
        )}

        {filteredOtherMenu.map((item) => renderMenuItem(item))}

        {hasSettingGroup && (
          <>
            <ListItemButton
              onClick={() => setOpenSetting(!openSetting)}
              sx={getListItemSx(1.5, false)}
            >
              <ListItemIcon sx={iconSx}>
                <Settings style={{ color: SETTING_GROUP_COLOR }} />
              </ListItemIcon>
              <ListItemText primary="Thiết lập" sx={{ whiteSpace: "nowrap" }} />
              {isOpen &&
                (openSetting ? (
                  <ExpandLess sx={{ flexShrink: 0 }} />
                ) : (
                  <ExpandMore sx={{ flexShrink: 0 }} />
                ))}
            </ListItemButton>
            <Collapse in={openSetting} timeout="auto" unmountOnExit>
              <List component="div" disablePadding>
                {filteredSettingMenu.map((item) => renderMenuItem(item, true))}
              </List>
            </Collapse>
          </>
        )}
      </List>
    </>
  );

  return (
    <>
      {isMobileSize && (
        <IconButton
          onClick={() => setMobileOpen(!mobileOpen)}
          sx={{
            position: "fixed",
            top: 12,
            left: 12,
            zIndex: 1201,
            bgcolor: "#fff",
            boxShadow: 2,
            "&:hover": { bgcolor: "#f3f4f6" },
          }}
        >
          <MenuIcon />
        </IconButton>
      )}

      <Drawer
        variant={isMobileSize ? "temporary" : "permanent"}
        open={isMobileSize ? mobileOpen : true}
        onClose={() => setMobileOpen(false)}
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          whiteSpace: "nowrap",
          transition: theme.transitions.create("width", {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.enteringScreen,
          }),
          "& .MuiDrawer-paper": {
            width: drawerWidth,
            boxSizing: "border-box",
            overflowY: "auto",
            overflowX: "hidden",
            transition: theme.transitions.create("width", {
              easing: theme.transitions.easing.sharp,
              duration: theme.transitions.duration.enteringScreen,
            }),
            "&::-webkit-scrollbar": { width: "6px" },
            "&::-webkit-scrollbar-thumb": {
              background: "#d1d5db",
              borderRadius: "10px",
            },
          },
        }}
      >
        {drawerContent}
      </Drawer>
    </>
  );
};

export default Sidebar;
