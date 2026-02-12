import React, { useState, useEffect } from 'react';
import { Table, Card, Tag, Button, Input, Select, Space, Typography, Tooltip, Modal, message, Avatar, Row, Col } from 'antd';
import {
    SearchOutlined,
    PlusOutlined,
    EyeOutlined,
    CheckCircleOutlined,
    UserOutlined,
    ToolOutlined,
    FilterOutlined,
    ClockCircleOutlined,
    SyncOutlined,
    WarningOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { Option } = Select;

interface MaintenanceRequestData {
    id: string;
    request_code: string;
    asset_number: string;
    asset_name: string;
    issue_description: string;
    priority: 'high' | 'medium' | 'low';
    status: string;
    requester: string;
    assigned_to?: string;
    created_at: string;
    completed_at?: string;
    due_date?: string;
}

const MaintenanceRequestList: React.FC = () => {
    const navigate = useNavigate();
    const { role, user } = useAuth();
    const [searchText, setSearchText] = useState('');
    const [statusFilter, setStatusFilter] = useState<string | null>(null);
    const [priorityFilter, setPriorityFilter] = useState<string | null>(null);

    // Data state
    const [requests, setRequests] = useState<MaintenanceRequestData[]>([]);
    const [loading, setLoading] = useState(false);
    const [stats, setStats] = useState({
        pending: 0,
        in_progress: 0,
        completed: 0,
        verified: 0
    });

    useEffect(() => {
        fetchRequests();
    }, []);

    useEffect(() => {
        // Calculate stats whenever requests change
        setStats({
            pending: requests.filter(r => r.status === 'pending' || r.status === 'open').length,
            in_progress: requests.filter(r => r.status === 'in_progress').length,
            completed: requests.filter(r => r.status === 'completed').length,
            verified: requests.filter(r => r.status === 'verified' || r.status === 'closed').length
        });
    }, [requests]);

    const fetchRequests = async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('maintenance_requests')
                .select(`
                    *,
                    assets ( code, name ),
                    requester:requested_by ( full_name ),
                    assignee:assigned_to ( full_name )
                `)
                .order('created_at', { ascending: false });

            if (error) throw error;

            if (data) {
                const mappedRequests: MaintenanceRequestData[] = data.map((item: any) => ({
                    id: item.id,
                    request_code: item.request_code,
                    asset_number: item.assets?.code || 'N/A',
                    asset_name: item.assets?.name || 'Unknown',
                    issue_description: item.issue_description,
                    priority: item.priority as any,
                    status: item.status,
                    requester: item.requester?.full_name || 'Unknown',
                    assigned_to: item.assignee?.full_name,
                    created_at: item.created_at,
                    completed_at: item.completed_at,
                    due_date: item.due_date
                }));
                setRequests(mappedRequests);
            }
        } catch (error) {
            console.error('Error fetching requests:', error);
            message.error('Không thể tải danh sách yêu cầu');
        } finally {
            setLoading(false);
        }
    };

    const getStatusTag = (status: string) => {
        const statusConfig: Record<string, { color: string; label: string; icon?: React.ReactNode }> = {
            pending: { color: 'gold', label: 'Chờ xử lý', icon: <ClockCircleOutlined /> },
            open: { color: 'gold', label: 'Mới tạo', icon: <ClockCircleOutlined /> },
            in_progress: { color: 'processing', label: 'Đang xử lý', icon: <SyncOutlined spin /> },
            completed: { color: 'success', label: 'Đã hoàn thành', icon: <CheckCircleOutlined /> },
            verified: { color: 'purple', label: 'Đã xác nhận', icon: <CheckCircleOutlined /> },
            closed: { color: 'default', label: 'Đã đóng' },
        };
        const config = statusConfig[status] || { color: 'default', label: status };
        return <Tag icon={config.icon} color={config.color}>{config.label}</Tag>;
    };

    const getPriorityTag = (priority: string) => {
        const priorityConfig: Record<string, { color: string; label: string; icon?: React.ReactNode }> = {
            high: { color: 'red', label: 'Cao', icon: <WarningOutlined /> },
            critical: { color: 'magenta', label: 'Khẩn cấp', icon: <WarningOutlined /> },
            medium: { color: 'orange', label: 'Trung bình' },
            low: { color: 'green', label: 'Thấp' },
        };
        const config = priorityConfig[priority] || { color: 'default', label: priority };
        return <Tag icon={config.icon} color={config.color}>{config.label}</Tag>;
    };

    const handleTakeTask = (record: MaintenanceRequestData) => {
        Modal.confirm({
            title: 'Nhận xử lý yêu cầu',
            content: `Bạn có muốn nhận xử lý yêu cầu ${record.request_code}?`,
            okText: 'Nhận việc',
            cancelText: 'Hủy',
            onOk: async () => {
                try {
                    const { error } = await supabase
                        .from('maintenance_requests')
                        .update({
                            status: 'in_progress',
                            assigned_to: user?.id
                        })
                        .eq('id', record.id);

                    if (error) throw error;
                    message.success(`Đã nhận yêu cầu ${record.request_code}`);
                    fetchRequests(); // Refresh data
                } catch (err) {
                    message.error('Lỗi khi nhận việc');
                    console.error(err);
                }
            },
        });
    };

    const handleComplete = (record: MaintenanceRequestData) => {
        Modal.confirm({
            title: 'Hoàn thành sửa chữa',
            content: `Xác nhận đã hoàn thành sửa chữa cho ${record.request_code}?`,
            okText: 'Hoàn thành',
            cancelText: 'Hủy',
            onOk: async () => {
                try {
                    const { error } = await supabase
                        .from('maintenance_requests')
                        .update({
                            status: 'completed',
                            completed_at: new Date().toISOString()
                        })
                        .eq('id', record.id);

                    if (error) throw error;
                    message.success(`Đã đánh dấu hoàn thành ${record.request_code}`);
                    fetchRequests();
                } catch (err) {
                    message.error('Lỗi khi cập nhật trạng thái');
                    console.error(err);
                }
            },
        });
    };

    const columns: ColumnsType<MaintenanceRequestData> = [
        {
            title: 'Mã yêu cầu',
            dataIndex: 'request_code',
            key: 'request_code',
            width: 140,
            render: (text) => <Text strong className="text-blue-600 cursor-pointer hover:underline">{text}</Text>,
            onCell: (record) => ({
                onClick: () => navigate(`/maintenance/request/${record.id}`),
            }),
        },
        {
            title: 'Thiết bị',
            key: 'asset',
            width: 200,
            render: (_, record) => (
                <div className="flex flex-col">
                    <Text strong>{record.asset_number}</Text>
                    <Text type="secondary" className="text-xs">{record.asset_name}</Text>
                </div>
            ),
        },
        {
            title: 'Mô tả & Thời gian',
            key: 'details',
            render: (_, record) => (
                <div className="flex flex-col gap-1">
                    <Text className="line-clamp-2" title={record.issue_description}>{record.issue_description}</Text>
                    <div className="text-xs text-gray-400">
                        <Space split="|">
                            <span>Tạo: {dayjs(record.created_at).format('DD/MM/YYYY HH:mm')}</span>
                            <span>Bởi: {record.requester}</span>
                        </Space>
                    </div>
                </div>
            ),
        },
        {
            title: 'Người xử lý',
            dataIndex: 'assigned_to',
            key: 'assigned_to',
            width: 150,
            render: (text) => text ? (
                <Space>
                    <Avatar size="small" style={{ backgroundColor: '#1890ff' }} icon={<UserOutlined />} />
                    <Text className="text-sm">{text}</Text>
                </Space>
            ) : (
                <Tag>Chưa phân công</Tag>
            ),
        },
        {
            title: 'Mức độ',
            dataIndex: 'priority',
            key: 'priority',
            width: 120,
            align: 'center',
            render: (priority) => getPriorityTag(priority),
        },
        {
            title: 'Trạng thái',
            dataIndex: 'status',
            key: 'status',
            width: 140,
            align: 'center',
            render: (status) => getStatusTag(status),
        },
        {
            title: '',
            key: 'actions',
            width: 80,
            fixed: 'right',
            render: (_, record) => (
                <Space size="small">
                    {role === 'maintenance' && (record.status === 'pending' || record.status === 'open') && (
                        <Tooltip title="Nhận xử lý">
                            <Button
                                size="small"
                                type="text"
                                icon={<ToolOutlined />}
                                className="text-blue-500 hover:bg-blue-50"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleTakeTask(record);
                                }}
                            />
                        </Tooltip>
                    )}
                    {role === 'maintenance' && record.status === 'in_progress' && (
                        <Tooltip title="Hoàn thành">
                            <Button
                                size="small"
                                type="text"
                                icon={<CheckCircleOutlined />}
                                className="text-green-500 hover:bg-green-50"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleComplete(record);
                                }}
                            />
                        </Tooltip>
                    )}
                    <Tooltip title="Chi tiết">
                        <Button
                            size="small"
                            type="text"
                            icon={<EyeOutlined />}
                            onClick={() => navigate(`/maintenance/request/${record.id}`)}
                        />
                    </Tooltip>
                </Space>
            ),
        },
    ];

    const filteredData = requests.filter((request) => {
        const matchSearch = !searchText ||
            request.request_code.toLowerCase().includes(searchText.toLowerCase()) ||
            request.asset_number.toLowerCase().includes(searchText.toLowerCase()) ||
            request.asset_name.toLowerCase().includes(searchText.toLowerCase());
        const matchStatus = !statusFilter || request.status === statusFilter;
        const matchPriority = !priorityFilter || request.priority === priorityFilter;
        return matchSearch && matchStatus && matchPriority;
    });

    // Statistic Card Component
    const StatCard = ({ title, count, color, icon, loading }: any) => (
        <Card size="small" bordered={false} className={`shadow-sm hover:shadow-md transition-all duration-300 border-l-4 border-${color}-500 card-hover`}>
            {loading ? (
                <div className="animate-pulse flex space-x-4">
                    <div className="flex-1 space-y-4 py-1">
                        <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                        <div className="h-8 bg-gray-200 rounded"></div>
                    </div>
                </div>
            ) : (
                <div className="flex justify-between items-center">
                    <div>
                        <Text type="secondary" className="text-xs uppercase font-semibold tracking-wider">{title}</Text>
                        <Title level={2} className={`!my-0 !text-${color}-600`}>{count}</Title>
                    </div>
                    <div className={`p-3 rounded-full bg-${color}-50 text-${color}-500 text-xl`}>
                        {icon}
                    </div>
                </div>
            )}
        </Card>
    );

    return (
        <div className="p-4 md:p-6 fade-in min-h-screen bg-gray-50/50">
            <div className="max-w-[1400px] mx-auto">
                {/* Header */}
                <div className="bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-600 rounded-b-2xl -mx-4 -mt-4 p-6 md:-mx-6 md:-mt-6 text-white shadow-lg shadow-blue-600/15 mb-6 sticky top-0 z-30">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <div>
                            <Title level={3} className="!mb-1 !text-white">Quản lý Bảo trì</Title>
                            <Text className="text-blue-100">Theo dõi và xử lý các yêu cầu sửa chữa thiết bị trong nhà máy</Text>
                        </div>
                        <div className="flex items-center gap-3">
                            <button
                                onClick={fetchRequests}
                                disabled={loading}
                                className="flex items-center gap-2 px-4 py-2.5 bg-white/20 backdrop-blur border border-white/40 rounded-lg text-white font-semibold text-sm hover:bg-white/30 hover:border-white/60 transition-all duration-200"
                            >
                                <SyncOutlined spin={loading} />
                                Làm mới
                            </button>
                            {(role === 'operator' || role === 'admin' || role === 'manager') && (
                                <button
                                    onClick={() => navigate('/maintenance/create')}
                                    className="flex items-center gap-2 px-5 py-2.5 bg-white rounded-lg text-blue-700 font-bold text-sm shadow-lg shadow-blue-900/20 hover:shadow-xl hover:shadow-blue-900/30 hover:scale-105 hover:bg-blue-50 transition-all duration-200"
                                >
                                    <PlusOutlined />
                                    Tạo yêu cầu
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Statistics */}
                <Row gutter={[16, 16]} className="mb-6">
                    <Col xs={12} md={6}>
                        <StatCard
                            title="Chờ xử lý"
                            count={stats.pending}
                            color="amber"
                            icon={<ClockCircleOutlined />}
                            loading={loading}
                        />
                    </Col>
                    <Col xs={12} md={6}>
                        <StatCard
                            title="Đang xử lý"
                            count={stats.in_progress}
                            color="blue"
                            icon={<ToolOutlined />}
                            loading={loading}
                        />
                    </Col>
                    <Col xs={12} md={6}>
                        <StatCard
                            title="Hoàn thành"
                            count={stats.completed}
                            color="green"
                            icon={<CheckCircleOutlined />}
                            loading={loading}
                        />
                    </Col>
                    <Col xs={12} md={6}>
                        <StatCard
                            title="Đã xác nhận"
                            count={stats.verified}
                            color="purple"
                            icon={<SafetyCertificateOutlinedCompat />} // Using compatible icon or replacement
                            loading={loading}
                        />
                    </Col>
                </Row>

                {/* Filters & Table */}
                <Card className="shadow-sm border-gray-100 vinamilk-table" bodyStyle={{ padding: '24px' }}>
                    <div className="flex flex-col lg:flex-row gap-4 mb-6 justify-between">
                        <div className="flex flex-col md:flex-row gap-3 flex-1">
                            <Input
                                placeholder="Tìm kiếm mã yêu cầu, thiết bị..."
                                prefix={<SearchOutlined className="text-gray-400" />}
                                value={searchText}
                                onChange={(e) => setSearchText(e.target.value)}
                                className="md:w-80"
                                allowClear
                            />
                            <Select
                                placeholder="Trạng thái"
                                allowClear
                                value={statusFilter}
                                onChange={setStatusFilter}
                                style={{ width: 150 }}
                                suffixIcon={<FilterOutlined />}
                            >
                                <Option value="pending">Chờ xử lý</Option>
                                <Option value="open">Mới tạo</Option>
                                <Option value="in_progress">Đang xử lý</Option>
                                <Option value="completed">Đã hoàn thành</Option>
                                <Option value="verified">Đã xác nhận</Option>
                            </Select>
                            <Select
                                placeholder="Mức độ ưu tiên"
                                allowClear
                                value={priorityFilter}
                                onChange={setPriorityFilter}
                                style={{ width: 150 }}
                            >
                                <Option value="high">Cao</Option>
                                <Option value="medium">Trung bình</Option>
                                <Option value="low">Thấp</Option>
                            </Select>
                        </div>
                    </div>

                    <Table
                        columns={columns}
                        dataSource={filteredData}
                        rowKey="id"
                        loading={loading}
                        pagination={{
                            total: filteredData.length,
                            pageSize: 10,
                            showSizeChanger: true,
                            showTotal: (total: number) => `Tổng ${total} yêu cầu`,
                        }}
                        scroll={{ x: 1000 }}
                        className="stripe-rows"
                    />
                </Card>
            </div>
        </div>
    );
};

// Simple Fallback Icon for safety certificate if needed
const SafetyCertificateOutlinedCompat = () => <CheckCircleOutlined />;

export default MaintenanceRequestList;

