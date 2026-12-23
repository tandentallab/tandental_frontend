import { useEffect, useState } from 'react';
import DeleteIcon from '@mui/icons-material/Delete';
import { Check, ChevronRight, Search } from 'lucide-react';
import PhuKienImplantColumn from './PhuKienImplantColumn';
import { api } from '../../config/api';

const catalogUrl = '/donhang/phu-kien';
const normalizeName = (name) => name.trim().normalize('NFC').toLocaleLowerCase('vi');

function QuantityStepper({ item, onChange }) {
    const quantity = Number(item.soLuong);
    const valid = Number.isSafeInteger(quantity) && quantity >= 1;
    return (
        <div className="accessory-stepper">
            <button type="button" aria-label={`Giảm số lượng ${item.tenPhuKien}`}
                disabled={!valid || quantity <= 1} onClick={() => onChange(quantity - 1)}>−</button>
            <span>{item.soLuong}</span>
            <button type="button" aria-label={`Tăng số lượng ${item.tenPhuKien}`}
                disabled={!valid || quantity === Number.MAX_SAFE_INTEGER} onClick={() => onChange(quantity + 1)}>+</button>
        </div>
    );
}

const PhuKienModal = ({ onClose, initialSelected, onSave, implantEnabled, initialImplant, reservedImplant, applyCatalogOrder, compactCreate = false }) => {
    const [implant, setImplant] = useState(initialImplant);
    const [lastAddedImplant, setLastAddedImplant] = useState(null);
    const implantShown = implantEnabled ? implant : reservedImplant;
    const showImplant = implantEnabled || reservedImplant.length > 0;
    const [catalog, setCatalog] = useState([]);
    const [selectedList, setSelectedList] = useState(initialSelected);
    const [searchTerm, setSearchTerm] = useState('');
    const [managing, setManaging] = useState(false);
    const [editing, setEditing] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [reload, setReload] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        api.get(catalogUrl, { signal: controller.signal })
            .then(({ data }) => setCatalog(data.data))
            .catch((err) => {
                if (!controller.signal.aborted) {
                    setError(err.response?.data?.message || 'Không tải được danh mục phụ kiện.');
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [reload]);

    const updateCatalog = async (method, item) => {
        setSaving(true);
        setError('');
        const url = item._id ? `${catalogUrl}/${item._id}` : catalogUrl;
        try {
            const { data } = await api.request({ method, url, data: { tenPhuKien: item.tenPhuKien } });
            setCatalog(data.data);
            setEditing(null);
            setSearchTerm('');
        } catch (err) {
            setError(err.response?.data?.message || 'Không cập nhật được danh mục phụ kiện.');
        } finally {
            setSaving(false);
        }
    };

    const moveCatalogItem = async (index, offset) => {
        const previousIds = catalog.map(({ _id }) => _id);
        const ids = [...previousIds];
        const [id] = ids.splice(index, 1);
        ids.splice(index + offset, 0, id);
        setSaving(true);
        setError('');
        try {
            const { data } = await api.patch(`${catalogUrl}/thu-tu`, { ids, previousIds });
            setCatalog(data.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Không lưu được thứ tự phụ kiện.');
        } finally {
            setSaving(false);
        }
    };

    const orderSelected = (items) => {
        if (!applyCatalogOrder) return items;
        const ranks = new Map(catalog.map(({ tenPhuKien }, index) => [normalizeName(tenPhuKien), index]));
        const rank = ({ tenPhuKien }) => ranks.get(normalizeName(tenPhuKien)) ?? catalog.length;
        return [...items].sort((a, b) => rank(a) - rank(b));
    };

    const updateSelected = (index, updates) => {
        setSelectedList((items) => items.map((item, i) => i === index ? { ...item, ...updates } : item));
    };

    const addImplant = ({ _id, tenVatLieu, donViTinh }) => {
        setImplant((items) => [...items, { vatLieu: _id, tenVatLieu, donViTinh, soLuong: 1 }]);
        setLastAddedImplant(_id);
    };

    const filteredCatalog = catalog.filter(({ tenPhuKien }) =>
        normalizeName(tenPhuKien).includes(normalizeName(searchTerm))
    );
    const invalidQuantity = [...selectedList, ...(implantEnabled ? implant : [])].some(({ soLuong }) =>
        !Number.isSafeInteger(Number(soLuong)) || Number(soLuong) < 1
    );

    return (
        <div className="fixed inset-0 bg-black bg-opacity-40 z-[10000] flex justify-center items-center">
            <div role="dialog" aria-modal="true" aria-label="Phụ kiện" className={compactCreate ? "order-modal order-accessory-modal" : `bg-white ${showImplant ? "w-[1112px]" : "w-[800px]"} max-w-full h-[500px] max-h-[95vh] rounded-lg shadow-2xl flex flex-col overflow-hidden`}>
                <div className={compactCreate ? "order-modal-header" : "bg-[#00a8ff] text-white px-4 py-3 flex justify-between items-center shrink-0"}>
                    <h3 className="font-semibold text-lg">Phụ kiện</h3>
                    <button type="button" aria-label="Đóng" disabled={saving} onClick={onClose} className="text-2xl font-bold hover:text-gray-200 leading-none">&times;</button>
                </div>

                <div className={compactCreate ? "accessory-columns" : showImplant ? "flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row" : "flex flex-1 overflow-hidden"}>
                    {/* Cột trái */}
                    <div className={compactCreate ? "accessory-catalog" : showImplant
                        ? "flex flex-col border-r bg-gray-50 lg:w-56 lg:shrink-0"
                        : "w-[300px] border-r flex flex-col bg-gray-50"}>
                        <div className={compactCreate ? "accessory-search" : "p-3 border-b"}>
                            {compactCreate && <Search size={16} aria-hidden="true" />}
                            <input
                                type="text" placeholder="Tìm kiếm phụ kiện"
                                aria-label="Tìm kiếm phụ kiện"
                                value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full px-3 py-1.5 border rounded outline-none text-base"
                            />
                        </div>
                        <div className="flex-1 overflow-y-auto">
                            {loading && <p role="status" className="px-4 py-3 text-gray-500">Đang tải danh mục…</p>}
                            {!loading && !error && filteredCatalog.length === 0 && (
                                <p className="px-4 py-3 text-gray-500">Không có phụ kiện phù hợp.</p>
                            )}
                            {filteredCatalog.map((item) => {
                                const { _id, tenPhuKien } = item;
                                const catalogIndex = managing ? catalog.indexOf(item) : -1;
                                const selectedIndex = selectedList.findIndex((entry) =>
                                    normalizeName(entry.tenPhuKien) === normalizeName(tenPhuKien)
                                );
                                const selected = selectedIndex !== -1;
                                return managing ? (
                                    <div key={_id} className={compactCreate ? "accessory-manage" : "flex items-center justify-between gap-2 border-b px-4 py-3"}>
                                        <span className="min-w-0 break-words font-medium text-gray-700">{tenPhuKien}</span>
                                        <div className="flex shrink-0 gap-2">
                                            <button type="button" disabled={saving || loading || Boolean(searchTerm.trim()) || catalogIndex === 0}
                                                aria-label={`Đưa ${tenPhuKien} lên trong danh mục`}
                                                className="text-gray-600 disabled:opacity-30"
                                                onClick={() => moveCatalogItem(catalogIndex, -1)}>↑</button>
                                            <button type="button" disabled={saving || loading || Boolean(searchTerm.trim()) || catalogIndex === catalog.length - 1}
                                                aria-label={`Đưa ${tenPhuKien} xuống trong danh mục`}
                                                className="text-gray-600 disabled:opacity-30"
                                                onClick={() => moveCatalogItem(catalogIndex, 1)}>↓</button>
                                            <button type="button" disabled={saving || loading} className="text-blue-600 hover:underline"
                                                aria-label={`Sửa ${tenPhuKien}`} onClick={() => setEditing(item)}>Sửa</button>
                                            <button type="button" disabled={saving || loading} className="text-red-600 hover:underline"
                                                aria-label={`Xóa ${tenPhuKien} khỏi danh mục`} onClick={() => {
                                                    if (window.confirm(`Xóa “${tenPhuKien}” khỏi danh mục phụ kiện?`)) {
                                                        updateCatalog('delete', item);
                                                    }
                                                }}>Xóa</button>
                                        </div>
                                    </div>
                                ) : (
                                    <div key={_id} className={compactCreate ? "accessory-choice" : "contents"}>
                                        <button type="button" disabled={selected} aria-label={`Chọn ${tenPhuKien}`}
                                            onClick={() => setSelectedList((items) => orderSelected([
                                                ...items, { tenPhuKien, soLuong: 1, soHuu: 'Nha khoa' },
                                            ]))}
                                            className={compactCreate ? "accessory-pick" : "flex w-full justify-between items-center gap-2 px-4 py-3 border-b text-left hover:bg-gray-100 disabled:cursor-default"}>
                                            {compactCreate && (
                                                <span className="accessory-mark" aria-hidden="true">
                                                    {selected && <Check size={13} strokeWidth={3} />}
                                                </span>
                                            )}
                                            <span className="min-w-0 break-words text-base font-medium text-gray-700">{tenPhuKien}</span>
                                            {compactCreate ? (
                                                !selected && <ChevronRight size={16} aria-hidden="true" />
                                            ) : (
                                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gray-200 text-gray-600">
                                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" /></svg>
                                                </span>
                                            )}
                                        </button>
                                        {compactCreate && selected && (
                                            <QuantityStepper item={selectedList[selectedIndex]}
                                                onChange={(soLuong) => updateSelected(selectedIndex, { soLuong })} />
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                        {error && (
                            <div role="alert" className="border-t px-3 py-2 text-sm text-red-700">
                                {error}{' '}
                                <button type="button" disabled={saving || loading} className="underline" onClick={() => {
                                    setLoading(true);
                                    setError('');
                                    setReload((value) => value + 1);
                                }}>Tải lại danh mục</button>
                            </div>
                        )}
                        {managing && (
                            <div className="shrink-0 border-t p-3 text-sm">
                                {editing ? (
                                    <>
                                        <input autoFocus aria-label="Tên phụ kiện" placeholder="Tên phụ kiện"
                                            maxLength={120} disabled={saving} value={editing.tenPhuKien}
                                            onChange={(e) => setEditing({ ...editing, tenPhuKien: e.target.value })}
                                            className="w-full rounded border px-2 py-1.5" />
                                        <div className="mt-2 flex gap-3">
                                            <button type="button" disabled={saving || loading || !editing.tenPhuKien.trim()}
                                                className="font-medium text-blue-600 disabled:opacity-50"
                                                onClick={() => updateCatalog(editing._id ? 'put' : 'post', editing)}>Lưu phụ kiện</button>
                                            <button type="button" disabled={saving} onClick={() => setEditing(null)}>Hủy</button>
                                        </div>
                                    </>
                                ) : (
                                    <button type="button" disabled={saving || loading} className="font-medium text-blue-600"
                                        onClick={() => setEditing({ tenPhuKien: '' })}>+ Thêm phụ kiện</button>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Cột phụ kiện đã chọn */}
                    <div className={compactCreate ? "accessory-selected" : `min-w-0 flex-1 flex flex-col p-4 bg-white ${showImplant ? "lg:w-[416px] lg:flex-none" : ""}`}>
                        {compactCreate ? (
                            <div className="accessory-heading">
                                <strong>Đã chọn</strong>
                                <span>S.Lượng</span>
                                <span>Sở hữu / Lab</span>
                            </div>
                        ) : (
                            <div className="flex text-base font-semibold text-gray-600 border-b pb-2 mb-2">
                                <div className="w-12 text-center">S.L</div>
                                <div className="flex-1">{showImplant ? "Phụ kiện đã chọn" : "Phụ kiện"}</div>
                                <div className="w-40 text-center">Sở hữu</div>
                                <div className="w-8"></div>
                            </div>
                        )}
                        <div className="flex-1 overflow-y-auto">
                            {selectedList.length === 0 && implantShown.length === 0 && (
                                <div className="text-center text-gray-400 mt-10 text-base">Vui lòng chọn</div>
                            )}
                            {selectedList.map((item, idx) => (
                                    <div key={idx} className={compactCreate ? "accessory-item" : "flex items-center text-base py-3 border-b border-gray-50 hover:bg-gray-50"}>
                                        <div className={compactCreate ? "accessory-count" : "w-12 flex justify-center"}>
                                            <input
                                                type="number"
                                                min={1}
                                                step={1}
                                                aria-label={`Số lượng ${item.tenPhuKien}`}
                                                value={item.soLuong ?? ''}
                                                onChange={(e) => updateSelected(idx, { soLuong: e.target.value })}
                                                className="w-10 text-center border-b border-gray-300 focus:border-blue-500 outline-none font-medium bg-transparent"
                                            />
                                        </div>
                                        <div className="accessory-name min-w-0 flex-1 break-words text-gray-800 font-medium">{item.tenPhuKien}</div>

                                        <div className={compactCreate ? "accessory-owner" : "w-40 flex justify-center gap-4"}>
                                            <label className="flex items-center gap-1.5 cursor-pointer text-gray-700">
                                                <input
                                                    type="radio"
                                                    name={`sohuu-${idx}`}
                                                    checked={item.soHuu === 'Lab'}
                                                    onChange={() => updateSelected(idx, { soHuu: 'Lab' })}
                                                    className="w-4 h-4 text-blue-600 cursor-pointer accent-green-600"
                                                /> Lab
                                            </label>
                                            <label className="flex items-center gap-1.5 cursor-pointer text-gray-700">
                                                <input
                                                    type="radio"
                                                    name={`sohuu-${idx}`}
                                                    checked={item.soHuu === 'Nha khoa'}
                                                    onChange={() => updateSelected(idx, { soHuu: 'Nha khoa' })}
                                                    className="w-4 h-4 text-blue-600 cursor-pointer accent-green-600"
                                                /> Nha khoa
                                            </label>
                                        </div>

                                        <button type="button" aria-label={`Bỏ ${item.tenPhuKien} khỏi đơn hàng`}
                                            className="w-8 text-center text-gray-400 hover:text-red-500"
                                            onClick={() => setSelectedList((items) => items.filter((_, i) => i !== idx))}>
                                            <DeleteIcon />
                                        </button>
                                    </div>
                            ))}
                            {implantShown.map((item) => (
                                <div key={item.vatLieu} className={compactCreate ? "accessory-item" : "flex items-center border-b border-gray-50 py-3 text-base hover:bg-gray-50"}>
                                    <div className={compactCreate ? "accessory-count" : "flex w-12 shrink-0 justify-center"}>
                                        {implantEnabled ? (
                                            <input type="number" min={1} step={1} value={item.soLuong}
                                                autoFocus={lastAddedImplant === item.vatLieu}
                                                aria-label={`Số lượng implant ${item.tenVatLieu}`}
                                                onFocus={(event) => event.currentTarget.select()}
                                                onChange={(event) => setImplant((items) => items.map((entry) =>
                                                    entry.vatLieu === item.vatLieu ? { ...entry, soLuong: event.target.value } : entry
                                                ))}
                                                className="w-10 border-b border-gray-300 bg-transparent text-center font-medium outline-none focus:border-blue-500" />
                                        ) : item.soLuong}
                                    </div>
                                    <div className="accessory-name min-w-0 flex-1 break-words font-medium text-gray-800">{item.tenVatLieu}</div>
                                    <div className={compactCreate ? "text-center text-xs text-blue-700" : "w-40 shrink-0 text-center text-sm text-blue-700"}>
                                        {implantEnabled ? "Implant · Lab" : "Implant · Đang cho mượn"}
                                    </div>
                                    <div className={compactCreate ? "accessory-remove" : "w-8 shrink-0 text-center"}>
                                        {implantEnabled && (
                                            <button type="button" className="text-gray-400 hover:text-red-500"
                                                aria-label={`Bỏ phụ kiện implant ${item.tenVatLieu}`}
                                                onClick={() => setImplant((items) => items.filter((entry) => entry.vatLieu !== item.vatLieu))}>
                                                <DeleteIcon />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    {showImplant && (
                        <div className={compactCreate ? "accessory-implants" : "shrink-0 lg:min-w-0 lg:flex-1 lg:overflow-y-auto"}>
                            <PhuKienImplantColumn enabled={implantEnabled}
                                selected={implantShown}
                                reserved={reservedImplant} onSelect={addImplant} />
                        </div>
                    )}
                </div>

                <div className={compactCreate ? "order-modal-footer justify-between" : "p-4 border-t flex items-center justify-between gap-3 bg-gray-50 shrink-0"}>
                    <button type="button" disabled={saving} className="text-blue-600 hover:underline"
                        onClick={() => {
                            setManaging(!managing);
                            setEditing(null);
                        }}>
                        {managing ? 'Xong quản lý danh mục' : 'Quản lý danh mục'}
                    </button>
                    {invalidQuantity && <span role="alert" className="text-sm text-red-700">Số lượng phải là số nguyên từ 1 trở lên.</span>}
                    <button type="button" disabled={invalidQuantity || saving}
                        onClick={() => {
                            onSave(
                                orderSelected(selectedList).map((item) => ({ ...item, soLuong: Number(item.soLuong) })),
                                implantEnabled ? implant.map((item) => ({ ...item, soLuong: Number(item.soLuong) })) : initialImplant
                            );
                            onClose();
                        }}
                        className={compactCreate ? "order-modal-confirm disabled:opacity-50" : "bg-[#00a8ff] hover:bg-blue-500 text-white px-8 py-2 rounded-full shadow-sm text-base font-bold transition disabled:opacity-50"}>
                        Đồng ý
                    </button>
                </div>
            </div>
        </div>
    );
};

export default PhuKienModal;
