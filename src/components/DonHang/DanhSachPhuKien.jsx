import React, { useState } from 'react';
import PhuKienModal from './PhuKienModal';

const DanhSachPhuKien = ({
    phuKienDaChon = [], setPhuKienDaChon, implantEnabled = false,
    implant = [], reservedImplant = [], readOnly = false, applyCatalogOrder = false, compactCreate = false,
}) => {
    const showImplant = implantEnabled || reservedImplant.length > 0;
    const implantShown = implantEnabled ? implant : reservedImplant;
    const [isModalOpen, setIsModalOpen] = useState(false);

    return (
        <div className="w-full h-full border border-gray-200 rounded bg-white p-3 text-base flex flex-col relative">
            <div className="flex justify-between items-center border-b border-gray-200 pb-2 mb-2 font-semibold text-gray-600">
                <div className="flex gap-4">
                    <span className="w-8 text-center">S.L</span>
                    <span>{showImplant ? "Phụ kiện đơn hàng" : "Phụ kiện"} <span className="bg-[#00a8ff] text-white rounded-full px-1.5 text-base">{phuKienDaChon.length}</span></span>
                </div>

                {!readOnly && <button
                    type="button"
                    onClick={() => setIsModalOpen(true)}
                    className="text-blue-500 hover:text-blue-700 font-medium flex items-center gap-1"
                >
                    Sở hữu <span className="text-lg leading-none">✓=</span>
                </button>}
            </div>

            <div className={showImplant ? "grid flex-1 grid-cols-2 gap-2 overflow-y-auto" : "flex-1 overflow-y-auto"}>
                <div className="min-w-0">
                {phuKienDaChon.map((pk, idx) => (
                    <div key={idx} className="flex justify-between items-center gap-1 mb-2">
                        <div className="flex min-w-0 grow gap-2 items-center">
                            <span className="w-8 shrink-0 text-center text-gray-700 font-medium">{pk.soLuong}</span>
                            <span className="min-w-0 break-words text-gray-800">{pk.tenPhuKien}</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[11px] font-medium text-white ${pk.soHuu === 'Nha khoa' ? 'bg-green-500' : 'bg-[#00a8ff]'}`}>
                            {pk.soHuu}
                        </span>
                    </div>
                ))}
                </div>
                {showImplant && (
                    <div className="min-w-0 border-l pl-2">
                        <div className="mb-2 font-semibold text-gray-600">Phụ kiện implant</div>
                        {implantShown.map((item) => (
                            <div key={item.vatLieu} className="mb-2 flex items-center gap-2 text-gray-800">
                                <span className="shrink-0">{item.soLuong}</span>
                                <span className="min-w-0 grow break-words">{item.tenVatLieu}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {isModalOpen && (
                <PhuKienModal
                    compactCreate={compactCreate}
                    onClose={() => setIsModalOpen(false)}
                    initialSelected={phuKienDaChon}
                    onSave={setPhuKienDaChon}
                    implantEnabled={implantEnabled}
                    initialImplant={implant}
                    reservedImplant={reservedImplant}
                    applyCatalogOrder={applyCatalogOrder}
                />
            )}
        </div>
    );
};

export default DanhSachPhuKien;
