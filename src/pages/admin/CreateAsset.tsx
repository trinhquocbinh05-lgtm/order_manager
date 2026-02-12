import React, { useState } from 'react';
import { Form, Input, Button, Card, Select, DatePicker, message } from 'antd';
import { ArrowLeftOutlined, SaveOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';

const { Option } = Select;

const CreateAsset: React.FC = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [form] = Form.useForm();

    const onFinish = async (values: any) => {
        setLoading(true);
        try {
            const { error } = await supabase
                .from('assets')
                .insert([
                    {
                        asset_number: values.asset_number,
                        name: values.name,
                        category: values.category,
                        location: values.location,
                        status: values.status,
                        purchase_date: values.purchase_date?.format('YYYY-MM-DD'),
                        description: values.description,
                        specification: values.specification
                    }
                ]);

            if (error) throw error;

            message.success('Thêm thiết bị mới thành công!');
            navigate('/maintenance/assets');
        } catch (error: any) {
            console.error('Error creating asset:', error);
            message.error(`Lỗi: ${error.message || 'Không thể thêm thiết bị'}`);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="p-4 md:p-6 fade-in min-h-screen bg-gray-50/50">
            <div className="max-w-3xl mx-auto">
                <div className="bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-600 rounded-b-2xl -mx-4 -mt-4 p-6 md:-mx-6 md:-mt-6 text-white shadow-lg shadow-blue-600/15 mb-6 sticky top-0 z-30">
                    <div className="flex items-center gap-4">
                        <Button
                            type="text"
                            icon={<ArrowLeftOutlined />}
                            className="text-white hover:text-blue-100 hover:bg-white/10"
                            onClick={() => navigate('/maintenance/assets')}
                        />
                        <div>
                            <h1 className="text-2xl font-bold text-white mb-1">Thêm thiết bị mới</h1>
                            <p className="text-blue-100 opacity-90">Khai báo thông tin tài sản vào hệ thống</p>
                        </div>
                    </div>
                </div>

                <Card className="shadow-sm border-gray-100">
                    <Form
                        form={form}
                        layout="vertical"
                        onFinish={onFinish}
                        initialValues={{ status: 'active' }}
                    >
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <Form.Item
                                name="asset_number"
                                label="Mã thiết bị"
                                rules={[{ required: true, message: 'Vui lòng nhập mã thiết bị' }]}
                            >
                                <Input placeholder="Ví dụ: CNC-005" />
                            </Form.Item>

                            <Form.Item
                                name="name"
                                label="Tên thiết bị"
                                rules={[{ required: true, message: 'Vui lòng nhập tên thiết bị' }]}
                            >
                                <Input placeholder="Ví dụ: Máy tiện CNC" />
                            </Form.Item>

                            <Form.Item
                                name="category"
                                label="Danh mục"
                                rules={[{ required: true, message: 'Vui lòng chọn danh mục' }]}
                            >
                                <Select placeholder="Chọn danh mục">
                                    <Option value="Máy gia công">Máy gia công</Option>
                                    <Option value="Máy hàn">Máy hàn</Option>
                                    <Option value="Thiết bị nâng hạ">Thiết bị nâng hạ</Option>
                                    <Option value="Thiết bị vận chuyển">Thiết bị vận chuyển</Option>
                                    <Option value="Thiết bị phụ trợ">Thiết bị phụ trợ</Option>
                                    <Option value="Khác">Khác</Option>
                                </Select>
                            </Form.Item>

                            <Form.Item
                                name="location"
                                label="Vị trí lắp đặt"
                                rules={[{ required: true, message: 'Vui lòng nhập vị trí' }]}
                            >
                                <Input placeholder="Ví dụ: Xưởng A - Khu 2" />
                            </Form.Item>

                            <Form.Item
                                name="status"
                                label="Trạng thái ban đầu"
                                rules={[{ required: true, message: 'Vui lòng chọn trạng thái' }]}
                            >
                                <Select>
                                    <Option value="active">Hoạt động</Option>
                                    <Option value="maintenance">Đang bảo trì</Option>
                                    <Option value="broken">Hư hỏng</Option>
                                </Select>
                            </Form.Item>

                            <Form.Item
                                name="purchase_date"
                                label="Ngày mua sắm"
                            >
                                <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" placeholder="Chọn ngày" />
                            </Form.Item>
                        </div>

                        <Form.Item
                            name="specification"
                            label="Thông số kỹ thuật"
                        >
                            <Input.TextArea rows={4} placeholder="Mô tả thông số kỹ thuật, công suất, model..." />
                        </Form.Item>

                        <Form.Item
                            name="description"
                            label="Ghi chú thêm"
                        >
                            <Input.TextArea rows={2} placeholder="Ghi chú khác..." />
                        </Form.Item>

                        <div className="flex justify-end gap-3 mt-6 pt-6 border-t border-gray-100">
                            <Button onClick={() => navigate('/maintenance/assets')}>Hủy bỏ</Button>
                            <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={loading}>
                                Lưu thiết bị
                            </Button>
                        </div>
                    </Form>
                </Card>
            </div>
        </div>
    );
};

export default CreateAsset;
