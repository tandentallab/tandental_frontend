import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, List, ListItem, ListItemText, Stack, Tab, Tabs, TextField,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import { api } from "../../config/api";

export function useDanhMucPhanLoai(url, enabled = true) {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [revision, setRevision] = useState(0);
  const mutationVersion = useRef(0);
  const reload = useCallback(() => {
    setLoadError("");
    setRevision((current) => current + 1);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const currentVersion = mutationVersion.current;
    api.get(url, { signal: controller.signal })
      .then(({ data: danhMuc }) => {
        if (!controller.signal.aborted && currentVersion === mutationVersion.current) {
          setData(danhMuc);
          setLoadError("");
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setLoadError(error.response?.data?.message || "Không tải được danh mục.");
        }
      });
    return () => controller.abort();
  }, [enabled, revision, url]);

  const mutate = async (method, field, values) => {
    const { data: result } = await api.request({ method, url: `${url}/${field}`, data: values });
    mutationVersion.current += 1;
    setData((current) => ({ ...current, [field]: result.items }));
    reload();
    return result.ten;
  };

  return { data, loadError, reload, mutate };
}

export default function DanhMucPhanLoaiDialog({ fields, catalog, onClose }) {
  const [field, setField] = useState(Object.keys(fields)[0]);
  const [tenCu, setTenCu] = useState(null);
  const [ten, setTen] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const items = catalog.data?.[field];

  const reset = () => {
    setTenCu(null);
    setTen("");
    setError("");
  };

  const save = async (method, values) => {
    setSaving(true);
    setError("");
    try {
      await catalog.mutate(method, field, values);
      reset();
    } catch (err) {
      setError(err.response?.data?.message || "Không lưu được danh mục.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>Quản lý danh mục</DialogTitle>
      <Tabs
        value={field}
        onChange={(_, nextField) => { setField(nextField); reset(); }}
        variant="scrollable"
        scrollButtons="auto"
        aria-label="Danh mục phân loại"
      >
        {Object.entries(fields).map(([key, label]) => (
          <Tab key={key} value={key} label={label} disabled={saving}
            id={`tab-${key}`} aria-controls={`panel-${key}`}
            sx={{ textTransform: "none", minWidth: 0 }} />
        ))}
      </Tabs>
      <DialogContent dividers>
        <Stack spacing={2} role="tabpanel" id={`panel-${field}`} aria-labelledby={`tab-${field}`}>
          {(error || catalog.loadError) && (
            <Alert severity="error" action={
              <Button color="inherit" size="small" disabled={saving}
                onClick={() => { setError(""); catalog.reload(); }}>Tải lại</Button>
            }>{error || catalog.loadError}</Alert>
          )}
          <Stack direction="row" spacing={1} alignItems="center">
            <TextField size="small" label={tenCu === null ? "Tên mới" : "Sửa tên"} fullWidth
              value={ten} onChange={(event) => setTen(event.target.value)} disabled={saving}
              slotProps={{ htmlInput: { maxLength: 120 } }} />
            <Button variant="contained" disabled={!items || !ten.trim() || saving}
              onClick={() => save(tenCu === null ? "POST" : "PUT", { ten, tenCu })}>
              {tenCu === null ? "Thêm" : "Lưu"}
            </Button>
            {tenCu !== null && <Button onClick={reset} disabled={saving}>Hủy</Button>}
          </Stack>
          <List dense disablePadding sx={{ maxHeight: 280, overflowY: "auto" }}>
            {!items && !catalog.loadError && <ListItemText primary="Đang tải danh mục…" />}
            {items?.length === 0 && <ListItemText primary="Chưa có mục nào." />}
            {items?.map((item) => (
              <ListItem key={item} disableGutters divider
                secondaryAction={
                  <>
                    <IconButton edge="end" size="small" disabled={saving} aria-label={`Sửa ${item}`}
                      onClick={() => { setTenCu(item); setTen(item); setError(""); }}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" color="error" disabled={saving} aria-label={`Xóa ${item}`}
                      onClick={() => {
                        if (window.confirm(`Xóa “${item}” khỏi danh mục? Các bản ghi đã lưu vẫn giữ giá trị này.`)) {
                          save("DELETE", { tenCu: item });
                        }
                      }}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </>
                }>
                <ListItemText primary={item} sx={{ overflowWrap: "anywhere", pr: 6 }} />
              </ListItem>
            ))}
          </List>
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose} disabled={saving}>Đóng</Button></DialogActions>
    </Dialog>
  );
}
