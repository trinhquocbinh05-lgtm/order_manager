import React, { useEffect, useState } from 'react';
import { Form, Input, Select, Button, Card, Typography, message, Row, Col, AutoComplete, Steps, Divider, Alert, Space } from 'antd';
import { SendOutlined, ArrowLeftOutlined, QrcodeOutlined, ThunderboltOutlined, EnvironmentOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;
const { Option } = Select;


const CreateMaintenanceRequest: React.FC = () => {
    const [form] = Form.useForm();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [searchParams] = useSearchParams();
    const preselectedAsset = searchParams.get('asset');

    // State for assets
    const [assets, setAssets] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [selectedAssetInfo, setSelectedAssetInfo] = useState<any>(null);

    useEffect(() => {
        fetchAssets();
    }, []);

    const fetchAssets = async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('assets')
                .select('*');

            if (error) throw error;
            if (data) setAssets(data);
        } catch (error) {
            console.error('Error fetching assets:', error);
            message.warning('Không thể tải danh sách thiết bị. Vui lòng kiểm tra lại kết nối.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (preselectedAsset && assets.length > 0) {
            const asset = assets.find(a => a.code === preselectedAsset);
            if (asset) {
                form.setFieldValue('asset_number', asset.code);
                setSelectedAssetInfo(asset);
                message.info(`Đã chọn thiết bị: ${asset.name}`);
            }
        }
    }, [preselectedAsset, form, assets]);

    const handleAssetChange = (value: string) => {
        const asset = assets.find(a => a.code === value);
        setSelectedAssetInfo(asset || null);
    };

    const onFinish = async (values: any) => {
        try {
            setSubmitting(true);

            // Validate Asset
            const selectedAsset = assets.find(a => a.code === values.asset_number);
            if (!selectedAsset) {
                message.error('Vui lòng chọn thiết bị hợp lệ từ danh sách!');
                return;
            }

            // Generate request code: MR-YYYYMMDD-XXX
            const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
            const randomCode = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
            const requestCode = `MR-${dateStr}-${randomCode}`;

            const payload = {
                request_code: requestCode,
                asset_id: selectedAsset.id,
                issue_description: values.issue_description,
                priority: values.priority,
                status: 'pending', // Default to pending/open
                requested_by: user?.id,
                created_at: new Date().toISOString()
            };

            const { error } = await supabase
                .from('maintenance_requests')
                .insert(payload);

            if (error) throw error;

            message.success('Đã gửi yêu cầu sửa chữa thành công!');
            navigate('/maintenance/requests');
        } catch (error: any) {
            console.error('Error creating request:', error);
            message.error('Lỗi: ' + (error.message || 'Không thể gửi yêu cầu'));
        } finally {
            setSubmitting(false);
        }
    };

    const assetOptions = assets.map((asset) => ({
        value: asset.code,
        label: (
            <div className="flex flex-col py-1">
                <span className="font-semibold">{asset.code} - {asset.name}</span>
                <span className="text-xs text-gray-400">{asset.location || 'Chưa cập nhật vị trí'}</span>
            </div>
        ),
    }));

    const issueCategories = [
        'Hư hỏng cơ khí',
        'Lỗi điện / điện tử',
        'Rò rỉ (dầu, khí, nước)',
        'Tiếng ồn bất thường',
        'Không hoạt động',
        'Giảm hiệu suất',
        'Lỗi phần mềm / điều khiển',
        'Bảo dưỡng định kỳ',
        'Khác',
    ];

    return (
        <div className="fade-in max-w-5xl mx-auto p-4 md:p-6 pb-20">
            {/* Header */}
            <div className="mb-6">
                <Button
                    icon={<ArrowLeftOutlined />}
                    type="link"
                    className="pl-0 mb-2 text-gray-500 hover:text-blue-600"
                    onClick={() => navigate('/maintenance/requests')}
                >
                    Quay lại danh sách
                </Button>
                <div className="bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-600 rounded-b-2xl -mx-4 -mt-4 p-6 md:-mx-6 md:-mt-6 text-white shadow-lg shadow-blue-600/15 sticky top-0 z-30">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <Title level={2} className="!mb-1 !text-white">Tạo yêu cầu sửa chữa</Title>
                            <Text className="text-blue-100">Báo cáo sự cố thiết bị để bộ phận bảo trì xử lý kịp thời</Text>
                        </div>
                        <div className="hidden md:block">
                            <Steps size="small" current={1} className="custom-steps-white" items={[
                                { title: 'Phát hiện lỗi', status: 'finish' },
                                { title: 'Điền thông tin', status: 'process' },
                                { title: 'Xử lý', status: 'wait' },
                            ]} />
                        </div>
                    </div>
                </div>
            </div>

            <Row gutter={24}>
                <Col xs={24} lg={16}>
                    <Card className="shadow-md rounded-lg border-0 overflow-hidden" bodyStyle={{ padding: 0 }}>
                        <div className="bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-600 p-4 text-white">
                            <h3 className="text-lg font-semibold m-0 flex items-center gap-2">
                                <ThunderboltOutlined /> Thông tin sự cố
                            </h3>
                        </div>
                        <div className="p-6">
                            <Form
                                form={form}
                                layout="vertical"
                                onFinish={onFinish}
                                initialValues={{
                                    priority: 'medium',
                                    machine_running: 'yes',
                                    safety_risk: 'no'
                                }}
                                size="large"
                            >
                                <Alert
                                    message="Mẹo: Quét mã QR dán trên máy để điền nhanh thông tin thiết bị và tránh sai sót."
                                    type="info"
                                    showIcon
                                    className="mb-6"
                                    action={
                                        <Button
                                            size="small"
                                            type="primary"
                                            ghost
                                            icon={<QrcodeOutlined />}
                                            onClick={() => navigate('/maintenance/scan?returnTo=create')}
                                        >
                                            Quét ngay
                                        </Button>
                                    }
                                />

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
                                    <Form.Item
                                        name="asset_number"
                                        label="Thiết bị gặp sự cố"
                                        rules={[{ required: true, message: 'Vui lòng chọn thiết bị!' }]}
                                    >
                                        <AutoComplete
                                            options={assetOptions}
                                            placeholder="Nhập mã hoặc tên máy..."
                                            filterOption={(inputValue, option) =>
                                                option?.value?.toLowerCase().includes(inputValue.toLowerCase()) ||
                                                (option?.label as any)?.props?.children?.[0]?.props?.children?.[2]?.toLowerCase().includes(inputValue.toLowerCase()) || false
                                            }
                                            onChange={handleAssetChange}
                                            disabled={loading}
                                            allowClear
                                        >
                                            <Input suffix={<QrcodeOutlined className="text-gray-400" />} />
                                        </AutoComplete>
                                    </Form.Item>

                                    <Form.Item
                                        name="issue_category"
                                        label="Loại sự cố"
                                        rules={[{ required: true, message: 'Ví dụ: Lỗi điện, Hư hỏng cơ khí...' }]}
                                    >
                                        <Select placeholder="Chọn phân loại">
                                            {issueCategories.map((cat) => (
                                                <Option key={cat} value={cat}>{cat}</Option>
                                            ))}
                                        </Select>
                                    </Form.Item>
                                </div>

                                {selectedAssetInfo && (
                                    <div className="mb-6 p-4 bg-gray-50 rounded-md border border-gray-100 flex items-start gap-4 animate-fade-in">
                                        <div className="h-12 w-12 rounded bg-blue-100 flex items-center justify-center text-blue-600 text-xl font-bold">
                                            {selectedAssetInfo.code.slice(0, 2)}
                                        </div>
                                        <div>
                                            <div className="font-bold text-gray-700">{selectedAssetInfo.name}</div>
                                            <div className="text-gray-500 text-sm flex items-center gap-1">
                                                <EnvironmentOutlined /> {selectedAssetInfo.location || 'Chưa có vị trí'}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <Form.Item
                                    name="issue_description"
                                    label="Mô tả chi tiết"
                                    rules={[{ required: true, message: 'Vui lòng mô tả chi tiết sự cố!' }]}
                                >
                                    <TextArea
                                        rows={4}
                                        placeholder="Ví dụ: Máy báo lỗi E-105 khi khởi động, có tiếng kêu lạ ở bộ phận kẹp..."
                                    />
                                </Form.Item>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
                                    <Form.Item
                                        name="priority"
                                        label="Mức độ ưu tiên"
                                    >
                                        <Select>
                                            <Option value="high">
                                                <Space><div className="w-2 h-2 rounded-full bg-red-500" /> Cao (Cần ngay lập tức)</Space>
                                            </Option>
                                            <Option value="medium">
                                                <Space><div className="w-2 h-2 rounded-full bg-orange-500" /> Trung bình (Trong ngày)</Space>
                                            </Option>
                                            <Option value="low">
                                                <Space><div className="w-2 h-2 rounded-full bg-green-500" /> Thấp (Khi có thể)</Space>
                                            </Option>
                                        </Select>
                                    </Form.Item>

                                    <Form.Item
                                        name="machine_running"
                                        label="Tình trạng máy hiện tại"
                                    >
                                        <Select>
                                            <Option value="yes">Vẫn hoạt động bình thường</Option>
                                            <Option value="limited">Hoạt động hạn chế/cầm chừng</Option>
                                            <Option value="no">Đã dừng hoạt động hẳn</Option>
                                        </Select>
                                    </Form.Item>
                                </div>

                                <Form.Item
                                    name="safety_risk"
                                    label="Đánh giá an toàn"
                                    className="mb-2"
                                >
                                    <Select>
                                        <Option value="no"><SafetyCertificateOutlined className="text-green-500 mr-2" />Không có nguy cơ an toàn</Option>
                                        <Option value="potential"><SafetyCertificateOutlined className="text-orange-500 mr-2" />Có thể gây nguy hiểm</Option>
                                        <Option value="yes"><SafetyCertificateOutlined className="text-red-500 mr-2" />Nguy hiểm cao - Đã rào chắn</Option>
                                    </Select>
                                </Form.Item>

                                <Divider dashed />

                                <div className="flex justify-end gap-3 mt-6">
                                    <Button size="large" onClick={() => navigate('/maintenance/requests')}>
                                        Hủy bỏ
                                    </Button>
                                    <Button
                                        type="primary"
                                        size="large"
                                        icon={<SendOutlined />}
                                        htmlType="submit"
                                        loading={submitting}
                                        className="bg-blue-600 hover:bg-blue-500 px-8"
                                    >
                                        Gửi yêu cầu
                                    </Button>
                                </div>
                            </Form>
                        </div>
                    </Card>
                </Col>

                <Col xs={24} lg={8}>
                    <div className="flex flex-col gap-4">
                        <Card className="shadow-sm rounded-lg border-0" size="small" title="Thông tin người báo">
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center text-gray-500 font-bold">
                                    {user?.full_name?.charAt(0) || 'U'}
                                </div>
                                <div>
                                    <div className="font-semibold">{user?.full_name}</div>
                                    <div className="text-xs text-gray-500">{user?.department || 'N/A'}</div>
                                    <div className="text-xs text-gray-400">{user?.email}</div>
                                </div>
                            </div>
                            <Paragraph type="secondary" className="text-xs">
                                Thông tin liên hệ của bạn sẽ được đính kèm vào phiếu yêu cầu này để bộ phận bảo trì liên lạc khi cần thiết.
                            </Paragraph>
                        </Card>

                        <Card className="shadow-sm rounded-lg border-0" size="small" title="Hướng dẫn nhanh">
                            <ul className="list-disc pl-4 text-gray-600 space-y-2 text-sm">
                                <li>Chọn đúng mã thiết bị để lịch sử bảo trì được ghi nhận chính xác.</li>
                                <li>Mô tả càng chi tiết càng tốt giúp kỹ thuật viên chuẩn bị dụng cụ phù hợp.</li>
                                <li>Nếu máy có nguy cơ gây tai nạn, vui lòng chọn mức ưu tiên <strong>Cao</strong> và cảnh báo khu vực xung quanh.</li>
                            </ul>
                        </Card>
                    </div>
                </Col>
            </Row>
        </div>
    );
};

export default CreateMaintenanceRequest;
