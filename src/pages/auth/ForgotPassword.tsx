import React, { useState } from 'react';
import { Form, Input, Button, message, Result } from 'antd';
import { UserOutlined, ArrowLeftOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { supabase } from '@/lib/supabase';
import { useNavigate } from 'react-router-dom';

const ForgotPassword: React.FC = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [form] = Form.useForm();

    const onFinish = async (values: { identifier: string }) => {
        setLoading(true);
        try {
            // Insert request into database
            // Call RPC function to handle "Insert or Increment" logic
            const { error } = await supabase.rpc('submit_password_reset_request', {
                identifier: values.identifier
            });

            if (error) throw error;

            setSuccess(true);
        } catch (error: any) {
            console.error('Error requesting password reset:', error);
            message.error('Có lỗi xảy ra: ' + (error.message || 'Không thể gửi yêu cầu'));
        } finally {
            setLoading(false);
        }
    };

    if (success) {
        return (
            <div className="flex min-h-screen w-full font-display bg-[#f8fafc] items-center justify-center p-4">
                <div className="w-full max-w-[480px] bg-white rounded-3xl shadow-xl shadow-gray-200/40 p-8 text-center animate-fade-in">
                    <Result
                        status="success"
                        title="Yêu cầu thành công!"
                        subTitle="Yêu cầu cấp lại mật khẩu của bạn đã được gửi đến quản trị viên. Vui lòng liên hệ bộ phận IT hoặc chờ phản hồi qua email."
                        extra={[
                            <Button type="primary" key="login" onClick={() => navigate('/login')} className="bg-[#0033A0] h-10 px-8 rounded-lg">
                                Quay lại đăng nhập
                            </Button>
                        ]}
                    />
                </div>
            </div>
        );
    }

    return (
        <div className="flex min-h-screen w-full font-display">
            {/* Left Panel */}
            <div className="hidden lg:flex lg:w-1/2 relative bg-gray-900 overflow-hidden">
                <div
                    className="absolute inset-0 w-full h-full bg-cover bg-center"
                    style={{
                        backgroundImage: "url('https://images.pexels.com/photos/1108101/pexels-photo-1108101.jpeg?auto=compress&cs=tinysrgb&w=1920&h=1280&dpr=1')"
                    }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/20" />

                <div className="relative z-10 flex flex-col justify-end p-12 lg:p-16 h-full w-full">
                    <div className="mb-8">
                        <h2 className="text-4xl lg:text-5xl font-extrabold text-white leading-tight mb-6 tracking-tight">
                            Quên mật khẩu?
                        </h2>
                        <p className="text-gray-300 text-lg leading-relaxed max-w-lg">
                            Đừng lo lắng, hãy gửi yêu cầu cấp lại mật khẩu và chúng tôi sẽ hỗ trợ bạn khôi phục quyền truy cập nhanh chóng.
                        </p>
                    </div>
                </div>
            </div>

            {/* Right Panel */}
            <div className="flex flex-1 flex-col bg-[#f8fafc] relative">
                <div className="absolute top-6 left-6">
                    <Button
                        type="text"
                        icon={<ArrowLeftOutlined />}
                        onClick={() => navigate('/login')}
                        className="text-slate-500 hover:text-[#0033A0]"
                    >
                        Quay lại
                    </Button>
                </div>

                <div className="flex-1 flex items-center justify-center p-4">
                    <div className="w-full max-w-[420px] bg-white rounded-3xl shadow-xl shadow-gray-200/40 p-8">
                        <div className="flex flex-col items-center text-center mb-8">
                            <div
                                className="w-14 h-14 rounded-2xl flex items-center justify-center mb-5 shadow-lg shadow-[#0033A0]/20"
                                style={{ background: '#0033A0' }}
                            >
                                <SafetyCertificateOutlined className="text-3xl text-white" />
                            </div>
                            <h1 className="text-2xl sm:text-3xl font-bold text-[#0a1628] mb-1 tracking-tight">
                                Yêu cầu cấp lại mật khẩu
                            </h1>
                            <p className="text-[#4a6280] text-sm">
                                Nhập Email hoặc Mã nhân viên của bạn
                            </p>
                        </div>

                        <Form
                            form={form}
                            name="forgot-password"
                            onFinish={onFinish}
                            layout="vertical"
                            requiredMark={false}
                            size="large"
                            className="mt-2"
                        >
                            <Form.Item
                                name="identifier"
                                label={<span className="text-sm font-semibold text-[#0a1628]">Email hoặc Mã nhân viên</span>}
                                rules={[
                                    { required: true, message: 'Vui lòng nhập thông tin!' },
                                ]}
                                className="mb-5"
                            >
                                <Input
                                    prefix={<UserOutlined className="text-[#64748b] text-lg mr-2" />}
                                    placeholder="ví dụ: admin@factory.vn hoặc NV001"
                                    className="rounded-lg border-[#e2e8f0] hover:border-[#0033A0] focus:border-[#0033A0] hover:bg-white focus:bg-white transition-all text-slate-900 placeholder:text-slate-400"
                                    style={{ height: '48px', backgroundColor: '#f1f5f9', color: '#0f172a' }}
                                />
                            </Form.Item>

                            <Form.Item className="mb-0 mt-8">
                                <Button
                                    type="primary"
                                    htmlType="submit"
                                    loading={loading}
                                    block
                                    className="h-12 rounded-lg text-base font-bold shadow-md shadow-[#0033A0]/20 hover:shadow-[#0033A0]/30 border-none"
                                    style={{
                                        background: '#0033A0',
                                    }}
                                >
                                    Gửi yêu cầu
                                </Button>
                            </Form.Item>
                        </Form>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ForgotPassword;
