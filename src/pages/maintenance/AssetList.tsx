import React, { useState } from 'react';
import { Table, Card, Tag, Button, Input, Select, Space, Typography, Tooltip, Modal, Badge, message } from 'antd';
import {
    SearchOutlined,
    PlusOutlined,
    EyeOutlined,
    QrcodeOutlined,
    ToolOutlined,
    PrinterOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import type { ColumnsType } from 'antd/es/table';
import { QRCodeSVG } from 'qrcode.react';

const { Title, Text } = Typography;
const { Option } = Select;

interface AssetData {
    id: string;
    asset_number: string;
    name: string;
    category: string;
    location: string;
    status: 'active' | 'maintenance' | 'broken' | 'retired';
    purchase_date: string;
    last_maintenance?: string;
}

// Demo data
const demoAssets: AssetData[] = [
    {
        id: '1',
        asset_number: 'CNC-001',
        name: 'Máy CNC 5 trục',
        category: 'Máy gia công',
        location: 'Xưởng A - Khu 1',
        status: 'active',
        purchase_date: '2022-03-15',
        last_maintenance: '2024-01-10',
    },
    {
        id: '2',
        asset_number: 'TIG-003',
        name: 'Máy hàn TIG Lincoln',
        category: 'Máy hàn',
        location: 'Xưởng B - Khu 2',
        status: 'maintenance',
        purchase_date: '2021-06-20',
        last_maintenance: '2023-12-05',
    },
    {
        id: '3',
        asset_number: 'BC-002',
        name: 'Băng tải công nghiệp',
        category: 'Thiết bị vận chuyển',
        location: 'Xưởng A - Khu 3',
        status: 'broken',
        purchase_date: '2020-11-10',
        last_maintenance: '2023-10-15',
    },
    {
        id: '4',
        asset_number: 'NK-001',
        name: 'Máy nén khí Ingersoll',
        category: 'Thiết bị phụ trợ',
        location: 'Phòng máy nén',
        status: 'active',
        purchase_date: '2019-08-25',
        last_maintenance: '2024-01-05',
    },
    {
        id: '5',
        asset_number: 'LASER-001',
        name: 'Máy cắt Laser Fiber',
        category: 'Máy gia công',
        location: 'Xưởng A - Khu 1',
        status: 'active',
        purchase_date: '2023-02-14',
        last_maintenance: '2024-01-08',
    },
];

const AssetList: React.FC = () => {
    const navigate = useNavigate();
    const { role } = useAuth();
    const [searchText, setSearchText] = useState('');
    const [statusFilter, setStatusFilter] = useState<string | null>(null);
    const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
    const [qrModalVisible, setQrModalVisible] = useState(false);
    const [selectedAsset, setSelectedAsset] = useState<AssetData | null>(null);
    const [printSize, setPrintSize] = useState<string>('medium');

    // Print size presets: width x height in mm (portrait)
    const printSizes: Record<string, { label: string; width: number; height: number; qr: number }> = {
        small: { label: 'Nhỏ (50×80mm)', width: 50, height: 80, qr: 120 },
        medium: { label: 'Vừa (70×100mm)', width: 70, height: 100, qr: 160 },
        large: { label: 'Lớn (A6 - 105×148mm)', width: 105, height: 148, qr: 200 },
    };

    // Data state
    const [assets, setAssets] = useState<AssetData[]>([]);
    const [loading, setLoading] = useState(false);

    React.useEffect(() => {
        fetchAssets();
    }, []);

    const fetchAssets = async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('assets')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;

            if (data) {
                const mappedAssets: AssetData[] = data.map((item: any) => ({
                    id: item.id,
                    asset_number: item.asset_number || item.code,
                    name: item.name,
                    category: item.category || 'Chưa phân loại',
                    location: item.location || 'Chưa cập nhật',
                    status: mapStatus(item.status),
                    purchase_date: item.purchase_date,
                    last_maintenance: item.last_maintenance,
                }));
                setAssets(mappedAssets);
            }
        } catch (error) {
            console.error('Error fetching assets:', error);
            message.error('Không thể tải danh sách thiết bị');
        } finally {
            setLoading(false);
        }
    };

    const mapStatus = (dbStatus: string): any => {
        // Map DB status to UI status if needed, or just return if they match
        // UI: 'active' | 'maintenance' | 'broken' | 'retired'
        // DB seed might have: 'operational', 'repairing'
        if (dbStatus === 'operational') return 'active';
        if (dbStatus === 'repairing') return 'maintenance';
        return dbStatus as any;
    };

    const getStatusTag = (status: string) => {
        const statusConfig: Record<string, { color: string; label: string }> = {
            active: { color: 'green', label: 'Hoạt động' },
            operational: { color: 'green', label: 'Hoạt động' }, // Handle legacy DB value
            maintenance: { color: 'orange', label: 'Đang bảo trì' },
            repairing: { color: 'orange', label: 'Đang sửa chữa' },
            broken: { color: 'red', label: 'Hư hỏng' },
            retired: { color: 'default', label: 'Đã thanh lý' },
        };
        const config = statusConfig[status] || { color: 'default', label: status };
        return <Tag color={config.color}>{config.label}</Tag>;
    };

    const showQRCode = (asset: AssetData) => {
        setSelectedAsset(asset);
        setQrModalVisible(true);
    };

    const handlePrintQR = () => {
        const printArea = document.getElementById('qr-print-area');
        if (!printArea) return;

        const size = printSizes[printSize];

        // Create a hidden iframe for isolated printing
        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);

        const doc = iframe.contentWindow?.document;
        if (!doc) return;

        // The label is designed at ~360px width. Calculate zoom to fit page width.
        // 1mm ≈ 3.78px, subtract 4mm margin (2mm each side)
        const pageWidthPx = (size.width - 4) * 3.78;
        const zoomFactor = Math.min(pageWidthPx / 360, 1.5); // cap at 1.5x for large

        doc.open();
        doc.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>In QR Code</title>
                <style>
                    @page {
                        size: ${size.width}mm ${size.height}mm;
                        margin: 2mm;
                    }
                    * { box-sizing: border-box; }
                    html, body {
                        margin: 0;
                        padding: 0;
                        width: 100%;
                        font-family: 'Inter', 'Segoe UI', sans-serif;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                        color-adjust: exact !important;
                    }
                    body > div {
                        zoom: ${zoomFactor.toFixed(3)};
                        width: 100% !important;
                        max-width: none !important;
                        margin: 0 !important;
                    }
                    body > div > div {
                        width: 100% !important;
                        max-width: none !important;
                        margin: 0 !important;
                        border-radius: 0 !important;
                    }
                </style>
            </head>
            <body>${printArea.innerHTML}</body>
            </html>
        `);
        doc.close();

        iframe.contentWindow?.addEventListener('afterprint', () => {
            document.body.removeChild(iframe);
        });

        setTimeout(() => {
            iframe.contentWindow?.print();
            setTimeout(() => {
                if (document.body.contains(iframe)) {
                    document.body.removeChild(iframe);
                }
            }, 5000);
        }, 300);
    };

    const columns: ColumnsType<AssetData> = [
        {
            title: 'Mã thiết bị',
            dataIndex: 'asset_number',
            key: 'asset_number',
            width: 120,
            render: (text, record) => (
                <div className="flex items-center gap-2">
                    <Badge status={['active', 'operational'].includes(record.status) ? 'success' : record.status === 'broken' ? 'error' : 'warning'} />
                    <Text strong className="text-blue-600">{text}</Text>
                </div>
            ),
        },
        {
            title: 'Tên thiết bị',
            dataIndex: 'name',
            key: 'name',
            ellipsis: true,
        },
        {
            title: 'Danh mục',
            dataIndex: 'category',
            key: 'category',
            width: 150,
        },
        {
            title: 'Vị trí',
            dataIndex: 'location',
            key: 'location',
            width: 150,
        },
        {
            title: 'Trạng thái',
            dataIndex: 'status',
            key: 'status',
            width: 120,
            render: (status) => getStatusTag(status),
        },
        {
            title: 'Bảo trì gần nhất',
            dataIndex: 'last_maintenance',
            key: 'last_maintenance',
            width: 140,
            render: (date) => date ? new Date(date).toLocaleDateString('vi-VN') : '-',
        },
        {
            title: 'Thao tác',
            key: 'actions',
            width: 180,
            render: (_, record) => (
                <Space size="small">
                    <Tooltip title="Xem chi tiết">
                        <Button
                            type="text"
                            icon={<EyeOutlined />}
                            onClick={() => navigate(`/maintenance/asset/${record.id}`)}
                        />
                    </Tooltip>
                    <Tooltip title="Xem QR Code">
                        <Button
                            type="text"
                            icon={<QrcodeOutlined />}
                            onClick={() => showQRCode(record)}
                        />
                    </Tooltip>
                    {(role === 'operator' || role === 'admin' || role === 'manager') && record.status !== 'retired' && (
                        <Tooltip title="Báo hỏng">
                            <Button
                                type="text"
                                icon={<ToolOutlined />}
                                className="text-orange-500"
                                onClick={() => navigate(`/maintenance/create?asset=${record.asset_number}`)}
                            />
                        </Tooltip>
                    )}
                </Space>
            ),
        },
    ];

    // Filter data
    const filteredData = assets.filter((asset) => {
        const matchSearch = !searchText ||
            asset.asset_number.toLowerCase().includes(searchText.toLowerCase()) ||
            asset.name.toLowerCase().includes(searchText.toLowerCase()) ||
            asset.location.toLowerCase().includes(searchText.toLowerCase());
        const matchStatus = !statusFilter || asset.status === statusFilter;
        const matchCategory = !categoryFilter || asset.category === categoryFilter;
        return matchSearch && matchStatus && matchCategory;
    });

    const categories = [...new Set(assets.map(a => a.category))].filter(Boolean);

    return (
        <div className="p-4 md:p-6 fade-in min-h-screen bg-gray-50/50">
            <div className="max-w-[1400px] mx-auto">
                {/* Header */}
                <div className="bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-600 rounded-b-2xl -mx-4 -mt-4 p-6 md:-mx-6 md:-mt-6 text-white shadow-lg shadow-blue-600/15 mb-6 sticky top-0 z-30">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                        <div>
                            <Title level={3} className="!mb-1 !text-white">Danh sách thiết bị</Title>
                            <Text className="text-blue-100">Quản lý và theo dõi tất cả tài sản thiết bị</Text>
                        </div>
                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => navigate('/maintenance/scan')}
                                className="flex items-center gap-2 px-4 py-2.5 bg-white/20 backdrop-blur border border-white/40 rounded-lg text-white font-semibold text-sm hover:bg-white/30 hover:border-white/60 transition-all duration-200"
                            >
                                <QrcodeOutlined />
                                Quét QR
                            </button>
                            {(role === 'admin') && (
                                <button
                                    onClick={() => navigate('/admin/assets/create')}
                                    className="flex items-center gap-2 px-5 py-2.5 bg-white rounded-lg text-blue-700 font-bold text-sm shadow-lg shadow-blue-900/20 hover:shadow-xl hover:shadow-blue-900/30 hover:scale-105 hover:bg-blue-50 transition-all duration-200"
                                >
                                    <PlusOutlined />
                                    Thêm thiết bị
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Statistics */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    <Card size="small" className="text-center bg-green-50 border-green-200 card-hover">
                        <Text type="secondary">Đang hoạt động</Text>
                        <Title level={3} className="!mb-0 text-green-600">{demoAssets.filter(a => a.status === 'active').length}</Title>
                    </Card>
                    <Card size="small" className="text-center bg-orange-50 border-orange-200 card-hover">
                        <Text type="secondary">Đang bảo trì</Text>
                        <Title level={3} className="!mb-0 text-orange-600">{demoAssets.filter(a => a.status === 'maintenance').length}</Title>
                    </Card>
                    <Card size="small" className="text-center bg-red-50 border-red-200 card-hover">
                        <Text type="secondary">Hư hỏng</Text>
                        <Title level={3} className="!mb-0 text-red-600">{demoAssets.filter(a => a.status === 'broken').length}</Title>
                    </Card>
                    <Card size="small" className="text-center bg-gray-50 border-gray-200 card-hover">
                        <Text type="secondary">Tổng số</Text>
                        <Title level={3} className="!mb-0 text-gray-600">{demoAssets.length}</Title>
                    </Card>
                </div>

                <Card className="shadow-sm vinamilk-table">
                    {/* Filters */}
                    <div className="flex flex-col lg:flex-row gap-4 mb-6">
                        <Input
                            placeholder="Tìm kiếm theo mã, tên, vị trí..."
                            prefix={<SearchOutlined className="text-gray-400" />}
                            value={searchText}
                            onChange={(e) => setSearchText(e.target.value)}
                            className="lg:w-80"
                            allowClear
                        />
                        <Space wrap>
                            <Select
                                placeholder="Trạng thái"
                                allowClear
                                value={statusFilter}
                                onChange={setStatusFilter}
                                style={{ width: 140 }}
                            >
                                <Option value="active">Hoạt động</Option>
                                <Option value="maintenance">Đang bảo trì</Option>
                                <Option value="broken">Hư hỏng</Option>
                                <Option value="retired">Đã thanh lý</Option>
                            </Select>
                            <Select
                                placeholder="Danh mục"
                                allowClear
                                value={categoryFilter}
                                onChange={setCategoryFilter}
                                style={{ width: 180 }}
                            >
                                {categories.map((cat) => (
                                    <Option key={cat} value={cat}>{cat}</Option>
                                ))}
                            </Select>
                        </Space>
                    </div>

                    {/* Table */}
                    <Table
                        columns={columns}
                        dataSource={filteredData}
                        rowKey="id"
                        loading={loading}
                        pagination={{
                            total: filteredData.length,
                            pageSize: 10,
                            showSizeChanger: true,
                            showTotal: (total: number) => `Tổng ${total} thiết bị`,
                        }}
                        scroll={{ x: 1000 }}
                    />
                </Card>

                {/* QR Code Modal */}
                <Modal
                    title={null}
                    open={qrModalVisible}
                    onCancel={() => setQrModalVisible(false)}
                    width={480}
                    centered
                    footer={
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <span style={{ fontSize: 13, color: '#64748b' }}>Cỡ in:</span>
                                <Select
                                    value={printSize}
                                    onChange={setPrintSize}
                                    style={{ width: 180 }}
                                    size="small"
                                    options={Object.entries(printSizes).map(([key, val]) => ({ value: key, label: val.label }))}
                                />
                            </div>
                            <div style={{ display: 'flex', gap: 8 }}>
                                <Button onClick={() => setQrModalVisible(false)}>Đóng</Button>
                                <Button type="primary" icon={<PrinterOutlined />} onClick={handlePrintQR}>In QR Code</Button>
                            </div>
                        </div>
                    }
                >
                    {selectedAsset && (
                        <>
                            {/* Print-optimized QR Label */}
                            <div id="qr-print-area">
                                <div style={{
                                    border: '2px solid #1e3a5f',
                                    borderRadius: 12,
                                    padding: '24px 20px 20px',
                                    maxWidth: 360,
                                    width: '100%',
                                    margin: '0 auto',
                                    background: '#fff',
                                    fontFamily: "'Inter', 'Segoe UI', sans-serif",
                                }}>
                                    {/* Header bar */}
                                    <div style={{
                                        background: 'linear-gradient(135deg, #0056b3, #1e40af)',
                                        borderRadius: 8,
                                        padding: '10px 16px',
                                        marginBottom: 20,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                    }}>
                                        <span style={{ color: '#fff', fontWeight: 800, fontSize: 14, letterSpacing: '0.05em' }}>
                                            HỆ THỐNG QUẢN LÝ NHÀ MÁY
                                        </span>
                                        <span style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11 }}>
                                            ASSET TAG
                                        </span>
                                    </div>

                                    {/* QR Code centered */}
                                    <div style={{ textAlign: 'center', marginBottom: 16 }}>
                                        <div style={{
                                            display: 'inline-block',
                                            padding: 12,
                                            background: '#f8fafc',
                                            borderRadius: 8,
                                            border: '1px solid #e2e8f0',
                                        }}>
                                            <QRCodeSVG
                                                value={`${window.location.origin}/maintenance/asset/${selectedAsset.asset_number}`}
                                                size={180}
                                                level="H"
                                                includeMargin={false}
                                            />
                                        </div>
                                    </div>

                                    {/* Asset info */}
                                    <div style={{
                                        background: '#f1f5f9',
                                        borderRadius: 8,
                                        padding: '14px 16px',
                                        textAlign: 'center',
                                    }}>
                                        <div style={{
                                            fontSize: 16,
                                            fontWeight: 700,
                                            color: '#0f172a',
                                            marginBottom: 8,
                                            lineHeight: 1.3,
                                        }}>
                                            {selectedAsset.name}
                                        </div>
                                        <div style={{
                                            display: 'flex',
                                            justifyContent: 'center',
                                            gap: 24,
                                            fontSize: 12,
                                            color: '#475569',
                                        }}>
                                            <div>
                                                <span style={{ fontWeight: 600, color: '#0056b3' }}>MÃ: </span>
                                                <span style={{ fontWeight: 700 }}>{selectedAsset.asset_number}</span>
                                            </div>
                                            <div>
                                                <span style={{ fontWeight: 600, color: '#0056b3' }}>VỊ TRÍ: </span>
                                                <span style={{ fontWeight: 700 }}>{selectedAsset.location}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Footer */}
                                    <div style={{
                                        marginTop: 12,
                                        textAlign: 'center',
                                        fontSize: 10,
                                        color: '#94a3b8',
                                        letterSpacing: '0.03em',
                                    }}>
                                        Quét mã QR để xem thông tin chi tiết thiết bị
                                    </div>
                                </div>
                            </div>

                        </>
                    )}
                </Modal>
            </div>
        </div>
    );
};

export default AssetList;

