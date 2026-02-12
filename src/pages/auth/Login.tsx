import React, { useState } from 'react';
import { Form, Input, Button, Checkbox, message, Tabs } from 'antd';
import {
    UserOutlined,
    LockOutlined,
    QrcodeOutlined,
    SafetyCertificateOutlined,
    EyeInvisibleOutlined,
    EyeOutlined
} from '@ant-design/icons';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate, useLocation } from 'react-router-dom';

interface LoginFormData {
    email: string;
    password: string;
    remember: boolean;
}

const Login: React.FC = () => {
    const { signIn, loading } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [error, setError] = useState<string | null>(null);
    const [form] = Form.useForm();
    const [activeTab, setActiveTab] = useState<string>('password');

    const onFinish = async (values: LoginFormData) => {
        setError(null);
        try {
            await signIn(values.email, values.password, values.remember);
            // Redirect back to the page they were trying to access, or dashboard
            const from = location.state?.from?.pathname || '/dashboard';
            navigate(from, { replace: true });
        } catch {
            setError('Email hoặc mật khẩu không đúng');
            message.error('Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.');
        }
    };

    const items = [
        {
            key: 'password',
            label: (
                <span className="flex items-center gap-2 px-1">
                    <LockOutlined />
                    Mật khẩu
                </span>
            ),
            children: (
                <>
                    {/* Error Message */}
                    {error && (
                        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                            {error}
                        </div>
                    )}

                    <Form
                        form={form}
                        name="login"
                        onFinish={onFinish}
                        layout="vertical"
                        requiredMark={false}
                        size="large"
                        className="mt-2"
                    >
                        <Form.Item
                            name="email"
                            label={<span className="text-sm font-semibold text-[#0a1628]">Email hoặc Mã nhân viên</span>}
                            rules={[
                                { required: true, message: 'Vui lòng nhập email!' },
                                { type: 'email', message: 'Email không hợp lệ!' },
                            ]}
                            className="mb-5"
                        >
                            <Input
                                prefix={<UserOutlined className="text-[#64748b] text-lg mr-2" />}
                                placeholder="ví dụ: nv12345@nhamay.com"
                                className="rounded-lg border-[#e2e8f0] hover:border-[#0033A0] focus:border-[#0033A0] hover:bg-white focus:bg-white transition-all text-slate-900 placeholder:text-slate-400"
                                style={{ height: '48px', backgroundColor: '#f1f5f9', color: '#0f172a' }}
                            />
                        </Form.Item>

                        <Form.Item
                            name="password"
                            label={<span className="text-sm font-semibold text-[#0a1628]">Mật khẩu</span>}
                            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu!' }]}
                            className="mb-5"
                        >
                            <Input.Password
                                prefix={<LockOutlined className="text-[#64748b] text-lg mr-2" />}
                                placeholder="••••••••"
                                iconRender={(visible) => (
                                    visible
                                        ? <EyeOutlined style={{ color: '#64748b' }} />
                                        : <EyeInvisibleOutlined style={{ color: '#64748b' }} />
                                )}
                                className="rounded-lg border-[#e2e8f0] hover:border-[#0033A0] focus:border-[#0033A0] hover:bg-white focus:bg-white transition-all text-slate-900 placeholder:text-slate-400"
                                style={{ height: '48px', backgroundColor: '#f1f5f9', color: '#0f172a' }}
                            />
                        </Form.Item>

                        <div className="flex justify-between items-center mb-6">
                            <Form.Item name="remember" valuePropName="checked" noStyle>
                                <Checkbox className="font-medium login-checkbox">
                                    <span className="text-sm text-slate-700 font-medium" style={{ color: '#334155' }}>Ghi nhớ đăng nhập</span>
                                </Checkbox>
                            </Form.Item>
                            <a
                                className="text-sm font-bold hover:underline transition-colors cursor-pointer"
                                onClick={() => navigate('/forgot-password')}
                                style={{ color: '#0033A0' }}
                            >
                                Quên mật khẩu?
                            </a>
                        </div>

                        <Form.Item className="mb-0">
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
                                Đăng nhập
                            </Button>
                        </Form.Item>
                    </Form>
                </>
            ),
        },
        {
            key: 'qr',
            label: (
                <span className="flex items-center gap-2 px-1">
                    <QrcodeOutlined />
                    Mã QR
                </span>
            ),
            children: (
                <div className="flex flex-col items-center py-6 animate-fade-in">
                    <div className="w-56 h-56 bg-white border-2 border-dashed border-[#c8d8e8] rounded-xl flex items-center justify-center mb-5 relative overflow-hidden group hover:border-[#0033A0] transition-colors">
                        <div className="absolute inset-0 bg-gradient-to-tr from-[#0033A0]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                        <QrcodeOutlined className="text-7xl text-[#94a3b8] group-hover:text-[#0033A0] transition-colors duration-300" />
                        <div className="absolute inset-0 border-2 border-[#0033A0] rounded-xl opacity-0 group-hover:opacity-100 scale-110 group-hover:scale-100 transition-all duration-300" />
                    </div>
                    <p className="text-sm text-[#4a6280] text-center leading-relaxed max-w-[260px]">
                        Mở ứng dụng <span className="font-bold text-[#0a1628]">Factory OS</span> trên điện thoại và quét mã này
                    </p>
                </div>
            ),
        },
    ];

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

                <div className="relative z-10 flex flex-col justify-end p-8 lg:p-12 h-full w-full overflow-y-auto">
                    <div className="mb-6 mt-auto">
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/10 text-white text-[10px] font-bold tracking-wider uppercase mb-4 shadow-lg">
                            <span className="w-2 h-2 rounded-full bg-[#00A651] animate-pulse" />
                            Hệ thống hoạt động ổn định
                        </div>

                        <h2 className="text-3xl lg:text-4xl font-extrabold text-white leading-tight mb-4 tracking-tight">
                            Quản lý vận hành<br />
                            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-200 to-white">
                                thông minh & hiệu quả
                            </span>
                        </h2>
                        <p className="text-gray-300 text-base leading-relaxed max-w-lg">
                            Nền tảng tập trung giúp tối ưu hóa quy trình mua sắm và quản lý tài sản toàn diện cho nhà máy của bạn.
                        </p>
                    </div>

                    <div className="flex items-center gap-4 mt-6 pt-6 border-t border-white/10">
                        <div className="flex -space-x-3">
                            {[
                                "https://images.pexels.com/photos/2379004/pexels-photo-2379004.jpeg?auto=compress&cs=tinysrgb&w=100",
                                "https://images.pexels.com/photos/1181690/pexels-photo-1181690.jpeg?auto=compress&cs=tinysrgb&w=100",
                                "https://images.pexels.com/photos/3778603/pexels-photo-3778603.jpeg?auto=compress&cs=tinysrgb&w=100"
                            ].map((url, i) => (
                                <img
                                    key={i}
                                    src={url}
                                    alt={`User ${i + 1}`}
                                    className="w-10 h-10 rounded-full border-2 border-[#121920] object-cover ring-2 ring-white/10"
                                />
                            ))}
                        </div>
                        <div className="flex flex-col">
                            <span className="text-xl font-bold text-white">2.5k+</span>
                            <span className="text-xs text-gray-400 font-medium">Nhân sự đang sử dụng</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Right Panel */}
            <div className="flex flex-1 flex-col bg-[#f8fafc] relative overflow-y-auto">
                <div className="absolute top-4 right-4 md:top-6 md:right-6 z-10">
                    <Button type="link" className="text-[#4a6280] hover:text-[#0033A0] font-medium">
                        Trợ giúp
                    </Button>
                </div>

                <div className="flex-1 flex items-center justify-center p-4">
                    <div className="w-full max-w-[360px] bg-white rounded-3xl shadow-xl shadow-gray-200/40 p-6">
                        <div className="flex flex-col items-center text-center mb-6">
                            <div
                                className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-[#0033A0]/20"
                                style={{ background: '#0033A0' }}
                            >
                                <SafetyCertificateOutlined className="text-2xl text-white" />
                            </div>
                            <h1 className="text-2xl font-bold text-[#0a1628] mb-1 tracking-tight">
                                Đăng nhập hệ thống
                            </h1>
                            <p className="text-[#4a6280] text-sm">
                                Quản lý Tài sản và Mua sắm
                            </p>
                        </div>

                        <Tabs
                            activeKey={activeTab}
                            onChange={setActiveTab}
                            items={items}
                            centered
                            className="custom-tabs mb-4"
                            tabBarStyle={{
                                marginBottom: '1.25rem',
                                borderBottom: '1px solid #e2e8f0'
                            }}
                        />

                        <div className="mt-4 pt-4 border-t border-[#f1f5f9] flex flex-col items-center gap-3">
                            <p className="text-xs text-[#94a3b8] text-center leading-relaxed">
                                Bằng việc đăng nhập, bạn đồng ý với <a className="text-[#0033A0] hover:underline" href="#">Điều khoản sử dụng</a> và <a className="text-[#0033A0] hover:underline" href="#">Chính sách bảo mật</a>
                            </p>
                        </div>
                    </div>
                </div>

                <div className="py-4 text-center w-full relative z-10">
                    <p className="text-xs font-medium text-[#94a3b8] opacity-80">
                        © 2024 Hệ thống Quản lý Công nghiệp v2.4.0
                    </p>
                </div>
            </div>

            <style>{`
                .custom-tabs .ant-tabs-nav::before {
                    border-bottom: none;
                }
                .custom-tabs .ant-tabs-tab {
                    padding: 12px 16px;
                    margin: 0;
                    color: #64748b;
                    font-weight: 600;
                    transition: all 0.3s;
                    font-size: 14px;
                }
                .custom-tabs .ant-tabs-tab:hover {
                    color: #0033A0;
                }
                .custom-tabs .ant-tabs-tab-active .ant-tabs-tab-btn {
                    color: #0033A0 !important;
                }
                .custom-tabs .ant-tabs-ink-bar {
                    background: #0033A0 !important;
                    height: 2px;
                }
            `}</style>
        </div>
    );
};

export default Login;
