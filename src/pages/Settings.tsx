import React, { useState, useEffect } from 'react';
import { Tabs, Switch, Form, Input, Button, message, Spin, Avatar, Tag, Divider } from 'antd';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { UserOutlined, SafetyCertificateOutlined, FormatPainterOutlined, CameraOutlined } from '@ant-design/icons';

const Settings: React.FC = () => {
    const [darkMode, setDarkMode] = useState(false);
    const [loading, setLoading] = useState(false);
    const [profileLoading, setProfileLoading] = useState(true);
    const { user } = useAuth();
    const [form] = Form.useForm();
    const [profileForm] = Form.useForm();

    // Check current theme state on mount
    useEffect(() => {
        // Just check classList or localStorage, don't re-run logic that might overwrite
        const isDark = document.documentElement.classList.contains('dark');
        setDarkMode(isDark);

        // Listen for external changes (like from other tabs) to keep switch in sync
        const handleThemeChange = () => {
            setDarkMode(document.documentElement.classList.contains('dark'));
        };
        window.addEventListener('theme-changed', handleThemeChange);
        return () => window.removeEventListener('theme-changed', handleThemeChange);
    }, []);

    // Load User Profile
    useEffect(() => {
        const fetchProfile = async () => {
            if (!user) return;

            // Check if user is a demo user (ID is not a UUID)
            const isDemoUser = user.id.length < 10;

            // Role mapping
            const getRoleName = (r: string) => {
                const roles: Record<string, string> = {
                    admin: 'Quản trị viên',
                    manager: 'Quản lý',
                    operator: 'Nhân viên vận hành',
                    purchaser: 'Nhân viên mua hàng',
                    maintenance: 'Nhân viên bảo trì',
                    '1': 'Quản trị viên', // specific for demo
                    '2': 'Quản lý',
                    '3': 'Vận hành'
                };
                return roles[r] || r;
            };

            if (isDemoUser) {
                // For demo users, use the local user object
                profileForm.setFieldsValue({
                    full_name: user?.full_name,
                    phone: '0123456789', // Default mock phone
                    department: user?.department,
                    employee_id: user?.employee_id,
                    email: user?.email,
                    role_name: getRoleName(user?.role_id || 'operator'),
                    created_at: new Date().toLocaleDateString('vi-VN')
                });
                setProfileLoading(false);
                return;
            }

            try {
                setProfileLoading(true);
                const { data, error } = await supabase
                    .from('users')
                    .select('*, roles(name)')
                    .eq('id', user.id)
                    .single();

                if (error) {
                    console.error('Error fetching profile:', error);
                    return;
                }

                if (data) {
                    // Use DB role name if available, otherwise fallback to map or ID
                    const dbRoleName = data.roles?.name;
                    let displayRole = dbRoleName || data.role_id;

                    // Map common technical names to Vietnamese if needed (optional)
                    if (dbRoleName && ['admin', 'manager', 'operator', 'purchaser', 'maintenance'].includes(dbRoleName)) {
                        displayRole = getRoleName(dbRoleName);
                    }

                    profileForm.setFieldsValue({
                        full_name: data.full_name,
                        phone: data.phone,
                        department: data.department,
                        employee_id: data.employee_id,
                        email: data.email || user?.email,
                        role_name: displayRole,
                        created_at: new Date(data.created_at).toLocaleDateString('vi-VN')
                    });
                }
            } catch (err) {
                console.error(err);
            } finally {
                setProfileLoading(false);
            }
        };

        fetchProfile();
    }, [user, profileForm]);

    const toggleTheme = (checked: boolean) => {
        setDarkMode(checked);
        if (checked) {
            document.documentElement.classList.add('dark');
            localStorage.setItem('theme', 'dark');
        } else {
            document.documentElement.classList.remove('dark');
            localStorage.setItem('theme', 'light');
        }
        window.dispatchEvent(new Event('theme-changed'));
    };

    const handleUpdateProfile = async (values: any) => {
        try {
            setLoading(true);

            // Check if user is a demo user
            if (user?.id && user.id.length < 10) {
                // Simulate network delay
                await new Promise(resolve => setTimeout(resolve, 800));
                message.success('Cập nhật thông tin (Demo) thành công!');
                return;
            }

            const { error } = await supabase
                .from('users')
                .update({
                    full_name: values.full_name,
                    phone: values.phone,
                })
                .eq('id', user?.id);

            if (error) throw error;
            message.success('Cập nhật thông tin thành công!');
        } catch (error: any) {
            console.error('Update profile error:', error);
            message.error('Lỗi: ' + (error.message || 'Không thể cập nhật'));
        } finally {
            setLoading(false);
        }
    };

    const handleChangePassword = async (values: any) => {
        try {
            setLoading(true);
            const { oldPassword, newPassword, confirmPassword } = values;

            if (newPassword !== confirmPassword) {
                message.error('Mật khẩu xác nhận không khớp!');
                return;
            }

            if (!user?.email) {
                message.error('Không tìm thấy thông tin người dùng!');
                return;
            }

            // Check if user is a demo user
            if (user?.id && user.id.length < 10) {
                await new Promise(resolve => setTimeout(resolve, 800));
                // Mock check for demo - accept any "old" password for demo simplicity or check hardcoded
                // valid demo password is usually '123456'
                if (oldPassword !== '123456') {
                    message.error('Mật khẩu cũ không đúng (Demo: 123456)!');
                    setLoading(false);
                    return;
                }
                message.success('Đổi mật khẩu (Demo) thành công!');
                form.resetFields();
                return;
            }

            // Verify old password by attempting to sign in
            const { error: signInError } = await supabase.auth.signInWithPassword({
                email: user.email,
                password: oldPassword
            });

            if (signInError) {
                message.error('Mật khẩu cũ không đúng!');
                setLoading(false);
                return;
            }

            // If old password is correct, update to new password
            const { error } = await supabase.auth.updateUser({
                password: newPassword
            });

            if (error) throw error;

            message.success('Đổi mật khẩu thành công!');
            form.resetFields();
        } catch (error: any) {
            console.error('Change password error:', error);
            message.error('Lỗi: ' + (error.message || 'Không thể đổi mật khẩu'));
        } finally {
            setLoading(false);
        }
    };

    const items = [
        {
            key: '1',
            label: (
                <span className="flex items-center gap-2">
                    <UserOutlined />
                    Thông tin cá nhân
                </span>
            ),
            children: (
                <div className="max-w-3xl">
                    <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm card-hover">
                        <div className="flex flex-col md:flex-row gap-8 items-start mb-8">
                            <div className="flex flex-col items-center gap-3">
                                <div className="relative group cursor-pointer">
                                    <Avatar size={100} icon={<UserOutlined />} className="bg-slate-200 text-slate-500" />
                                    <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                        <CameraOutlined className="text-white text-2xl" />
                                    </div>
                                </div>
                                <Tag color="blue" className="m-0">
                                    {profileForm.getFieldValue('department') || 'Nhân viên'}
                                </Tag>
                            </div>
                            <div className="flex-1">
                                <h3 className="text-xl font-bold text-slate-800 mb-2">Hồ sơ người dùng</h3>
                                <p className="text-slate-500 mb-6">
                                    Quản lý thông tin cá nhân và thông tin liên hệ của bạn.
                                </p>
                            </div>
                        </div>

                        <Divider className="my-6" />

                        {profileLoading ? (
                            <div className="flex justify-center p-8"><Spin /></div>
                        ) : (
                            <Form
                                form={profileForm}
                                layout="vertical"
                                onFinish={handleUpdateProfile}
                                className="max-w-xl"
                            >
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <Form.Item
                                        label={<span className="font-medium text-slate-700">Mã nhân viên</span>}
                                        name="employee_id"
                                    >
                                        <Input disabled className="h-10 bg-slate-50 border-slate-200 text-slate-500" />
                                    </Form.Item>
                                    <Form.Item
                                        label={<span className="font-medium text-slate-700">Vai trò</span>}
                                        name="role_name"
                                    >
                                        <Input disabled className="h-10 bg-slate-50 border-slate-200 text-slate-500" />
                                    </Form.Item>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <Form.Item
                                        label={<span className="font-medium text-slate-700">Phòng ban</span>}
                                        name="department"
                                    >
                                        <Input disabled className="h-10 bg-slate-50 border-slate-200 text-slate-500" />
                                    </Form.Item>
                                    <Form.Item
                                        label={<span className="font-medium text-slate-700">Ngày tham gia</span>}
                                        name="created_at"
                                    >
                                        <Input disabled className="h-10 bg-slate-50 border-slate-200 text-slate-500" />
                                    </Form.Item>
                                </div>

                                <Form.Item
                                    label={<span className="font-medium text-slate-700">Email</span>}
                                    name="email"
                                >
                                    <Input disabled className="h-10 bg-slate-50 border-slate-200 text-slate-500" />
                                </Form.Item>

                                <Form.Item
                                    label={<span className="font-medium text-slate-700">Họ và tên</span>}
                                    name="full_name"
                                    rules={[{ required: true, message: 'Vui lòng nhập họ tên' }]}
                                >
                                    <Input className="h-10 border-slate-300 focus:border-[#0033A0] hover:border-[#0033A0]" placeholder="Nhập họ tên..." />
                                </Form.Item>

                                <Form.Item
                                    label={<span className="font-medium text-slate-700">Số điện thoại</span>}
                                    name="phone"
                                >
                                    <Input className="h-10 border-slate-300 focus:border-[#0033A0] hover:border-[#0033A0]" placeholder="Nhập số điện thoại..." />
                                </Form.Item>

                                <Form.Item className="mt-8 mb-0">
                                    <Button
                                        type="primary"
                                        htmlType="submit"
                                        loading={loading}
                                        className="h-10 px-6 font-semibold bg-[#0033A0] hover:bg-[#002270] shadow-md shadow-blue-900/10 border-none"
                                    >
                                        Lưu thay đổi
                                    </Button>
                                </Form.Item>
                            </Form>
                        )}
                    </div>
                </div>
            )
        },
        {
            key: '2',
            label: (
                <span className="flex items-center gap-2">
                    <FormatPainterOutlined />
                    Giao diện
                </span>
            ),
            children: (
                <div className="max-w-3xl">
                    <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm card-hover">
                        <h3 className="text-xl font-bold text-slate-800 mb-6">Cài đặt giao diện</h3>

                        <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200">
                            <div className="flex items-center gap-4">
                                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${darkMode ? 'bg-indigo-100 text-indigo-600' : 'bg-orange-100 text-orange-600'}`}>
                                    <span className="material-symbols-outlined">{darkMode ? 'dark_mode' : 'light_mode'}</span>
                                </div>
                                <div>
                                    <h4 className="font-bold text-slate-800">Chế độ tối (Dark Mode)</h4>
                                    <p className="text-sm text-slate-500">Giao diện tối giúp bảo vệ mắt khi làm việc trong điều kiện thiếu sáng.</p>
                                </div>
                            </div>
                            <Switch
                                checked={darkMode}
                                onChange={toggleTheme}
                                className={darkMode ? '!bg-[#0033A0]' : ''}
                            />
                        </div>
                    </div>
                </div>
            ),
        },
        {
            key: '3',
            label: (
                <span className="flex items-center gap-2">
                    <SafetyCertificateOutlined />
                    Bảo mật
                </span>
            ),
            children: (
                <div className="max-w-3xl">
                    <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm card-hover">
                        <h3 className="text-xl font-bold text-slate-800 mb-6">Đổi mật khẩu</h3>

                        <div className="bg-blue-50 border border-blue-100 p-4 rounded-lg mb-8 flex gap-3">
                            <span className="material-symbols-outlined text-[#0033A0]">info</span>
                            <div className="text-sm text-slate-700">
                                <p className="mb-1">Bạn đang đăng nhập với tài khoản: <strong className="text-[#0033A0]">{user?.email}</strong></p>
                                <p>Để bảo mật, vui lòng không chia sẻ mật khẩu của bạn với bất kỳ ai.</p>
                            </div>
                        </div>

                        <Form
                            form={form}
                            layout="vertical"
                            onFinish={handleChangePassword}
                            className="max-w-xl"
                        >
                            <Form.Item
                                label={<span className="font-medium text-slate-700">Mật khẩu hiện tại</span>}
                                name="oldPassword"
                                rules={[{ required: true, message: 'Vui lòng nhập mật khẩu hiện tại' }]}
                            >
                                <Input.Password
                                    placeholder="Nhập mật khẩu hiện tại..."
                                    className="h-10 border-slate-300 focus:border-[#0033A0] hover:border-[#0033A0]"
                                />
                            </Form.Item>
                            <Form.Item
                                label={<span className="font-medium text-slate-700">Mật khẩu mới</span>}
                                name="newPassword"
                                rules={[{ required: true, message: 'Vui lòng nhập mật khẩu mới', min: 6 }]}
                            >
                                <Input.Password
                                    placeholder="Nhập mật khẩu mới..."
                                    className="h-10 border-slate-300 focus:border-[#0033A0] hover:border-[#0033A0]"
                                />
                            </Form.Item>

                            <Form.Item
                                label={<span className="font-medium text-slate-700">Xác nhận mật khẩu mới</span>}
                                name="confirmPassword"
                                rules={[{ required: true, message: 'Vui lòng xác nhận mật khẩu' }]}
                            >
                                <Input.Password
                                    placeholder="Nhập lại mật khẩu mới..."
                                    className="h-10 border-slate-300 focus:border-[#0033A0] hover:border-[#0033A0]"
                                />
                            </Form.Item>

                            <Form.Item className="mt-8 mb-0">
                                <Button
                                    type="primary"
                                    htmlType="submit"
                                    loading={loading}
                                    className="h-10 px-6 font-semibold bg-[#0033A0] hover:bg-[#002270] shadow-md shadow-blue-900/10 border-none"
                                >
                                    Cập nhật mật khẩu
                                </Button>
                            </Form.Item>
                        </Form>
                    </div>
                </div>
            ),
        },
    ];

    return (
        <div className="flex-1 h-full overflow-y-auto bg-[#F0F2F5] p-6 md:p-10 custom-scrollbar">
            <div className="max-w-6xl mx-auto">
                <div className="bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-600 rounded-b-2xl -mx-6 -mt-6 md:-mx-10 md:-mt-10 p-6 md:p-10 text-white shadow-lg shadow-blue-600/15 mb-8 sticky top-0 z-30">
                    <h1 className="text-3xl font-bold text-white tracking-tight">Cài đặt hệ thống</h1>
                    <p className="text-blue-100 mt-2 text-base opacity-90">Quản lý hồ sơ cá nhân, tuỳ chỉnh giao diện và bảo mật tài khoản</p>
                </div>

                <div className="settings-tabs">
                    <Tabs
                        defaultActiveKey="1"
                        items={items}
                        className="custom-tabs"
                        tabBarStyle={{ marginBottom: 24 }}
                    />
                </div>
            </div>

            <style>{`
                .settings-tabs .ant-tabs-nav::before {
                    border-bottom: 2px solid #e2e8f0;
                }
                .settings-tabs .ant-tabs-tab {
                    padding: 12px 16px;
                    margin: 0 8px 0 0;
                    font-size: 15px;
                    color: #64748b;
                    font-weight: 500;
                    background: transparent;
                    transition: all 0.3s;
                    border-radius: 8px 8px 0 0;
                }
                .settings-tabs .ant-tabs-tab:hover {
                    color: #0033A0;
                    background: #eef2ff;
                }
                .settings-tabs .ant-tabs-tab-active .ant-tabs-tab-btn {
                    color: #0033A0 !important;
                    font-weight: 700;
                }
                .settings-tabs .ant-tabs-ink-bar {
                    background: #0033A0 !important;
                    height: 3px;
                }
                
                /* Dark mode specific overrides - Only applied if user explicitly enables it */
                :global(.dark) .settings-tabs .ant-tabs-nav::before {
                    border-color: #334155;
                }
                :global(.dark) .settings-tabs .ant-tabs-tab {
                    color: #94a3b8;
                }
                :global(.dark) .settings-tabs .ant-tabs-tab:hover {
                    color: #60a5fa;
                    background: #1e293b;
                }
                :global(.dark) .settings-tabs .ant-tabs-tab-active .ant-tabs-tab-btn {
                    color: #60a5fa !important;
                }
                :global(.dark) .settings-tabs .ant-tabs-ink-bar {
                    background: #60a5fa !important;
                }
            `}</style>
        </div>
    );
};

export default Settings;
