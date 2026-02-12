import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import {
    Table,
    Card,
    Button,
    Input,
    Select,
    Tag,
    Typography,
    Space,
    Tooltip,
    Modal,
    Form,
    InputNumber,
    DatePicker,
    Tabs,
    Avatar,
    Popconfirm,
    message,
    Row,
    Col,
    Statistic
} from 'antd';
import {
    SearchOutlined,
    PlusOutlined,
    EditOutlined,
    CheckCircleOutlined,
    CloseCircleOutlined,
    SyncOutlined,
    FileTextOutlined,
    PrinterOutlined,
    UserOutlined,
    ShoppingCartOutlined,
    ClockCircleOutlined,
    EyeOutlined,
    DownOutlined,
    RightOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import isBetween from 'dayjs/plugin/isBetween';
import relativeTime from 'dayjs/plugin/relativeTime';
import locale from 'antd/es/date-picker/locale/vi_VN';
import { useAuth } from '@/contexts/AuthContext';
import 'dayjs/locale/vi';
import type { Order } from '@/types';
import type { ColumnsType } from 'antd/es/table';

// Extend dayjs
dayjs.extend(isBetween);
dayjs.extend(relativeTime);
dayjs.locale('vi');

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

type FilterStatus = 'all' | 'pending' | 'approved' | 'delivering' | 'shipping' | 'received' | 'cancelled';

const OrderList: React.FC = () => {
    const navigate = useNavigate();
    const { role, user } = useAuth(); // Get current user
    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(true);

    // Filter States
    const [searchText, setSearchText] = useState('');
    const [activeStatus, setActiveStatus] = useState<FilterStatus>('all');
    const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);
    const [departmentFilter, setDepartmentFilter] = useState<string | null>(null);

    // Approval Modal States
    const [approvalModalVisible, setApprovalModalVisible] = useState(false);
    const [approvalTarget, setApprovalTarget] = useState<Order | null>(null);
    const [approvalAction, setApprovalAction] = useState<'approve' | 'reject'>('approve');
    const [approvalNote, setApprovalNote] = useState('');
    const [approvalLevel, setApprovalLevel] = useState<1 | 2>(1);

    // Edit Modal States
    const [editModalVisible, setEditModalVisible] = useState(false);
    const [editingOrder, setEditingOrder] = useState<Order | null>(null);
    const [editModalItems, setEditModalItems] = useState<Array<{
        id: string;
        name: string;
        quantity: number;
        unit: string;
        unit_price: number;
        supplier: string;
        manufacturer: string
    }>>([]);
    const [form] = Form.useForm();

    // View Modal States
    const [viewModalVisible, setViewModalVisible] = useState(false);
    const [viewingOrder, setViewingOrder] = useState<Order | null>(null);

    // Expanded Row Keys (for accordion behavior - only one row expanded at a time)
    const [expandedRowKeys, setExpandedRowKeys] = useState<React.Key[]>([]);

    // Inline Edit States
    const [inlineEditingId, setInlineEditingId] = useState<string | null>(null);
    const [inlineForm] = Form.useForm();
    const [editingItems, setEditingItems] = useState<Array<{ id?: string; name: string; quantity: number; unit: string; unit_price: number }>>([]);

    // Handler: View Order
    const handleViewOrder = (order: Order) => {
        setViewingOrder(order);
        setViewModalVisible(true);
    };

    // Check if user can edit (admin or purchaser only)
    const canEdit = role === 'admin' || role === 'purchaser';

    // Handler: Start inline editing
    const handleStartInlineEdit = (order: Order) => {
        setInlineEditingId(order.id);
        setEditingItems([...order.items]); // Copy items for editing
        inlineForm.setFieldsValue({
            supplier: order.supplier,
            priority: order.priority,
            expected_date: order.expectedDate ? dayjs(order.expectedDate) : null,
        });
    };

    // Handler: Cancel inline editing
    const handleCancelInlineEdit = () => {
        setInlineEditingId(null);
        setEditingItems([]);
        inlineForm.resetFields();
    };

    // Handler: Update item field
    const handleItemFieldChange = (index: number, field: string, value: string | number) => {
        const newItems = [...editingItems];
        (newItems[index] as any)[field] = value;
        setEditingItems(newItems);
    };

    // Handler: Save inline edit
    const handleSaveInlineEdit = async () => {
        try {
            const values = await inlineForm.validateFields();

            // Update all items individually (since they are separate rows in DB)
            const updatePromises = editingItems.map(item => {
                if (!item.id) return Promise.resolve({ error: null }); // Skip if no ID (should valid items only)

                return supabase
                    .from('purchase_requests')
                    .update({
                        // Shared fields
                        supplier: values.supplier,
                        priority: values.priority,
                        expected_date: values.expected_date ? values.expected_date.format('YYYY-MM-DD') : null,
                        // Item specific fields
                        item_name: item.name,
                        quantity: item.quantity,
                        unit: item.unit,
                        estimated_price: item.unit_price,
                    })
                    .eq('id', item.id);
            });

            const results = await Promise.all(updatePromises);
            const errors = results.filter(r => r.error);

            if (errors.length > 0) throw errors[0].error;

            message.success('Đã cập nhật đơn hàng thành công!');
            setInlineEditingId(null);
            setEditingItems([]);
            fetchOrders(); // Refresh data
        } catch (err) {
            console.error('Error saving inline edit:', err);
            message.error('Không thể lưu thay đổi. Vui lòng thử lại.');
        }
    };



    useEffect(() => {
        fetchOrders();
    }, []);

    const fetchOrders = async () => {
        try {
            setLoading(true);

            // Fetch Purchase Requests joined with Users - all columns
            const { data, error } = await supabase
                .from('purchase_requests')
                .select(`
                    id,
                    request_code,
                    title,
                    item_name,
                    category,
                    description,
                    priority,
                    status,
                    estimated_price,
                    actual_price,
                    supplier,
                    expected_date,
                    arrival_date,
                    approval_status,
                    delivery_status,
                    created_at,
                    attachments,
                    requester_id,
                    approver_level1_id,
                    approver_level2_id,
                    approval_level1_status,
                    approval_level2_status,
                    approval_level1_note,
                    approval_level2_note,
                    quantity,
                    unit,
                    users:requester_id (
                        full_name,
                        avatar_url,
                        department
                    ),
                    approver1:approver_level1_id (
                        full_name
                    ),
                    approver2:approver_level2_id (
                        full_name
                    )
                `)
                .order('created_at', { ascending: false });

            if (error) throw error;

            if (data) {
                // Group items by request_code
                const groupedByCode = new Map<string, any[]>();

                data.forEach((item: any) => {
                    const code = item.request_code || item.id; // Fallback to id if no request_code
                    if (!groupedByCode.has(code)) {
                        groupedByCode.set(code, []);
                    }
                    groupedByCode.get(code)!.push(item);
                });

                // Map each group to an Order object
                const mappedOrders: Order[] = Array.from(groupedByCode.entries()).map(([requestCode, items]) => {
                    // Use the first item for order-level data (they should all be the same)
                    const firstItem = items[0];

                    // Map all items in the group
                    const orderItems = items.map((item: any) => ({
                        id: item.id,
                        name: item.item_name || '',
                        quantity: item.quantity || 1,
                        unit: item.unit || 'Cái',
                        unit_price: item.estimated_price || 0,
                    }));

                    // Calculate total amount from all items
                    const totalAmount = items.reduce((sum: number, item: any) => {
                        return sum + (item.quantity || 1) * (item.actual_price || item.estimated_price || 0);
                    }, 0);

                    return {
                        id: requestCode,
                        dbId: firstItem.id,
                        title: firstItem.title,
                        requesterId: firstItem.requester_id,
                        requester: {
                            name: firstItem.users?.full_name || 'Unknown',
                            avatar: firstItem.users?.avatar_url || 'https://i.pravatar.cc/150?u=default',
                            department: firstItem.users?.department || '',
                        },
                        items: orderItems,
                        totalAmount: totalAmount,
                        approvalStatus: firstItem.approval_status || firstItem.status || 'pending',
                        deliveryStatus: firstItem.delivery_status || 'processing',
                        action: deriveAction(firstItem.approval_status || firstItem.status, firstItem.delivery_status),
                        rawDate: firstItem.created_at,
                        // Additional fields
                        category: firstItem.category,
                        description: firstItem.description,
                        priority: firstItem.priority || 'medium',
                        estimatedPrice: firstItem.estimated_price,
                        actualPrice: firstItem.actual_price,
                        supplier: firstItem.supplier,
                        expectedDate: firstItem.expected_date,
                        arrivalDate: firstItem.arrival_date,
                        attachments: firstItem.attachments || [],
                        // Multi-level approval fields
                        approverLevel1Id: firstItem.approver_level1_id,
                        approverLevel2Id: firstItem.approver_level2_id,
                        approverLevel1Name: firstItem.approver1?.full_name,
                        approverLevel2Name: firstItem.approver2?.full_name,
                        approvalLevel1Status: firstItem.approval_level1_status || 'pending',
                        approvalLevel2Status: firstItem.approval_level2_status || 'pending',
                        approvalLevel1Note: firstItem.approval_level1_note,
                        approvalLevel2Note: firstItem.approval_level2_note
                    };
                });

                // Sort by creation date (newest first)
                mappedOrders.sort((a, b) => new Date(b.rawDate).getTime() - new Date(a.rawDate).getTime());

                setOrders(mappedOrders);
            }
        } catch (error) {
            console.error('Error fetching orders:', error);
            message.error('Không thể tải danh sách đơn hàng');
        } finally {
            setLoading(false);
        }
    };

    const deriveAction = (approvalStatus: string, deliveryStatus: string) => {
        if (deliveryStatus === 'delivered') return 'receipt';
        if (deliveryStatus === 'arrived') return 'confirm';
        if (approvalStatus === 'pending') return 'wait';
        return 'track';
    };

    // Filter Logic
    const filteredOrders = useMemo(() => {
        return orders.filter(order => {
            // 1. Text Search (Case insensitive)
            const searchLower = searchText.toLowerCase();
            const matchesSearch =
                order.id.toLowerCase().includes(searchLower) ||
                order.items.some(item => item.name.toLowerCase().includes(searchLower)) ||
                order.requester.name.toLowerCase().includes(searchLower);

            // 2. Status Filter
            let matchesStatus = true;
            if (activeStatus !== 'all') {
                if (activeStatus === 'pending') {
                    matchesStatus = order.approvalStatus === 'pending';
                } else if (activeStatus === 'approved') {
                    matchesStatus = order.approvalStatus === 'approved';
                } else if (activeStatus === 'delivering' || activeStatus === 'shipping') {
                    matchesStatus = order.deliveryStatus === 'shipping' || order.deliveryStatus === 'delivering' || order.deliveryStatus === 'arrived';
                } else {
                    matchesStatus = order.approvalStatus === activeStatus || order.deliveryStatus === activeStatus;
                }
            }

            // 3. Date Range Filter
            let matchesDate = true;
            if (dateRange && dateRange[0] && dateRange[1]) {
                const orderDate = dayjs(order.rawDate);
                matchesDate = orderDate.isBetween(dateRange[0], dateRange[1], 'day', '[]');
            }

            // 4. Department Filter
            let matchesDepartment = true;
            if (departmentFilter) {
                matchesDepartment = order.requester.department?.toLowerCase().includes(departmentFilter.toLowerCase()) || false;
            }

            return matchesSearch && matchesStatus && matchesDate && matchesDepartment;
        });
    }, [orders, searchText, activeStatus, dateRange, departmentFilter]);

    // Format Currency
    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
    };

    // Get Status Tag
    const getStatusTag = (status: string, deliveryStatus?: string) => {
        if (deliveryStatus === 'delivered' || deliveryStatus === 'received') {
            return <Tag color="green" icon={<CheckCircleOutlined />}>Đã nhận hàng</Tag>;
        }
        if (deliveryStatus === 'delivering' || deliveryStatus === 'shipping') {
            return <Tag color="blue" icon={<SyncOutlined spin />}>Đang giao hàng</Tag>;
        }

        switch (status) {
            case 'approved':
                return <Tag color="cyan" icon={<CheckCircleOutlined />}>Đã duyệt</Tag>;
            case 'pending':
                return <Tag color="gold" icon={<ClockCircleOutlined />}>Chờ duyệt</Tag>;
            case 'rejected':
                return <Tag color="red" icon={<CloseCircleOutlined />}>Từ chối</Tag>;
            case 'draft':
                return <Tag color="default" icon={<EditOutlined />}>Nháp</Tag>;
            default:
                return <Tag>{status}</Tag>;
        }
    };

    // Handler: Cancel Order
    const handleCancelOrder = async (order: Order) => {
        try {
            if (order.dbId) {
                const { error } = await supabase
                    .from('purchase_requests')
                    .update({ approval_status: 'cancelled' })
                    .eq('id', order.dbId);
                if (error) throw error;
            }
            message.success('Đã hủy đơn hàng thành công');
            fetchOrders();
        } catch (error) {
            console.error('Error cancelling order:', error);
            message.error('Không thể hủy đơn hàng');
        }
    };

    // Handler: Confirm Received
    const handleConfirmReceived = async (order: Order) => {
        try {
            if (order.dbId) {
                const { error } = await supabase
                    .from('purchase_requests')
                    .update({ delivery_status: 'delivered' })
                    .eq('id', order.dbId);
                if (error) throw error;
            }
            message.success('Đã xác nhận nhận hàng');
            fetchOrders();
        } catch (error) {
            message.error('Không thể xác nhận nhận hàng');
        }
    };

    // Handler: Open Edit Modal
    const handleEditOrder = async (order: Order) => {
        setEditingOrder(order);
        form.setFieldsValue({
            supplier: order.supplier,
            estimated_price: order.estimatedPrice,
            actual_price: order.actualPrice,
            priority: order.priority,
            expected_date: order.expectedDate ? dayjs(order.expectedDate) : null,
            notes: '' // Reset notes
        });

        // Fetch all items for this order by request_code
        try {
            const { data: items, error } = await supabase
                .from('purchase_requests')
                .select('id, item_name, quantity, unit, estimated_price, supplier, manufacturer')
                .eq('request_code', order.id);

            if (error) throw error;

            if (items && items.length > 0) {
                setEditModalItems(items.map((item: any) => ({
                    id: item.id,
                    name: item.item_name || '',
                    quantity: item.quantity || 1,
                    unit: item.unit || 'Cái',
                    unit_price: item.estimated_price || 0,
                    supplier: item.supplier || '',
                    manufacturer: item.manufacturer || ''
                })));
            } else {
                // Fallback to order.items if no DB items found
                setEditModalItems(order.items.map((item, idx) => ({
                    id: `temp-${idx}`,
                    name: item.name,
                    quantity: item.quantity,
                    unit: item.unit,
                    unit_price: item.unit_price,
                    supplier: '',
                    manufacturer: ''
                })));
            }
        } catch (error) {
            console.error('Error fetching order items:', error);
            // Fallback to order.items
            setEditModalItems(order.items.map((item, idx) => ({
                id: `temp-${idx}`,
                name: item.name,
                quantity: item.quantity,
                unit: item.unit,
                unit_price: item.unit_price,
                supplier: '',
                manufacturer: ''
            })));
        }

        setEditModalVisible(true);
    };

    // Handler: Save Edit
    const handleSaveEdit = async () => {
        if (!editingOrder) return;
        try {
            const values = await form.validateFields();

            // Update each item in the order
            const updatePromises = editModalItems.map(item => {
                const updateData = {
                    item_name: item.name,
                    quantity: item.quantity,
                    unit: item.unit,
                    estimated_price: item.unit_price,
                    supplier: item.supplier,
                    manufacturer: item.manufacturer,
                    priority: values.priority,
                    expected_date: values.expected_date ? values.expected_date.format('YYYY-MM-DD') : null,
                    actual_price: values.actual_price,
                };

                return supabase
                    .from('purchase_requests')
                    .update(updateData)
                    .eq('id', item.id);
            });

            const results = await Promise.all(updatePromises);
            const errors = results.filter(r => r.error);

            if (errors.length > 0) {
                throw new Error('Một số mục không thể cập nhật');
            }

            message.success('Đã cập nhật đơn hàng thành công');
            setEditModalVisible(false);
            fetchOrders();
        } catch (error) {
            console.error('Error updating order:', error);
            message.error('Không thể cập nhật đơn hàng hoặc dữ liệu không hợp lệ');
        }
    };

    // Handler: Update Edit Modal Item
    const handleEditModalItemChange = (id: string, field: string, value: string | number) => {
        setEditModalItems(prev => prev.map(item =>
            item.id === id ? { ...item, [field]: value } : item
        ));
    };

    // Handler: Open Approval Modal
    const handleOpenApprovalModal = (order: Order, action: 'approve' | 'reject') => {
        if (!user) return;

        let level: 1 | 2 = 1;

        if (order.approverLevel1Id === user.id && order.approvalLevel1Status === 'pending') {
            level = 1;
        } else if (order.approverLevel2Id === user.id && order.approvalLevel2Status === 'pending') {
            if (order.approvalLevel1Status !== 'approved' && action === 'approve') {
                message.warning('Cần Cấp 1 phê duyệt trước!');
                return;
            }
            level = 2;
        } else {
            // Fallback for admin or testing
            if (order.approverLevel1Id === user.id) level = 1;
            else if (order.approverLevel2Id === user.id) level = 2;
        }

        setApprovalTarget(order);
        setApprovalAction(action);
        setApprovalLevel(level);
        setApprovalNote('');
        setApprovalModalVisible(true);
    };

    // Handler: Confirm Approval
    const confirmApproval = async () => {
        if (!approvalTarget || !approvalTarget.dbId) return;

        if (approvalAction === 'reject' && !approvalNote.trim()) {
            message.error('Vui lòng nhập lý do từ chối');
            return;
        }

        try {
            const updates: any = {};
            const timestamp = new Date().toISOString();

            if (approvalLevel === 1) {
                updates.approval_level1_status = approvalAction === 'approve' ? 'approved' : 'rejected';
                updates.approval_level1_at = timestamp;
                updates.approval_level1_note = approvalNote;

                if (approvalAction === 'reject') {
                    updates.approval_status = 'rejected';
                }
            } else {
                updates.approval_level2_status = approvalAction === 'approve' ? 'approved' : 'rejected';
                updates.approval_level2_at = timestamp;
                updates.approval_level2_note = approvalNote;

                updates.approval_status = approvalAction === 'approve' ? 'approved' : 'rejected';
            }

            const { error } = await supabase
                .from('purchase_requests')
                .update(updates)
                .eq('id', approvalTarget.dbId);

            if (error) throw error;

            message.success(approvalAction === 'approve' ? 'Đã phê duyệt đơn hàng!' : 'Đã từ chối đơn hàng!');
            setApprovalModalVisible(false);
            fetchOrders();

        } catch (error) {
            console.error('Approval Error:', error);
            message.error('Có lỗi xảy ra khi cập nhật trạng thái');
        }
    };

    // Table Columns
    const columns: ColumnsType<Order> = [
        {
            title: 'Mã PO',
            dataIndex: 'id',
            key: 'id',
            width: 130,
            render: (text) => <Text strong className="text-blue-600">{text}</Text>,
        },
        {
            title: 'Người yêu cầu',
            key: 'requester',
            width: 250,
            render: (_, record) => (
                <Space>
                    <Avatar src={record.requester.avatar} icon={<UserOutlined />} />
                    <div className="flex flex-col">
                        <Text strong>{record.requester.name}</Text>
                        <Text type="secondary" className="text-xs">{record.requester.department}</Text>
                    </div>
                </Space>
            ),
        },
        {
            title: 'Tóm tắt',
            key: 'summary',
            render: (_, record) => (
                <div className="flex flex-col">
                    <Text strong>{record.title || record.items[0]?.name || 'Không có tiêu đề'}</Text>
                    <Text type="secondary" className="text-xs">{record.items.length} mặt hàng - {dayjs(record.rawDate).format('DD/MM/YYYY')}</Text>
                </div>
            ),
        },
        {
            title: 'Tổng tiền',
            dataIndex: 'totalAmount',
            key: 'totalAmount',
            width: 150,
            align: 'right',
            render: (amount) => (
                <Text strong className="text-emerald-600 font-mono">
                    {formatCurrency(amount)}
                </Text>
            ),
        },
        {
            title: 'Trạng thái',
            key: 'status',
            width: 150,
            align: 'center',
            render: (_, record) => getStatusTag(record.approvalStatus, record.deliveryStatus),
        },
        {
            title: '',
            key: 'actions',
            width: 80,
            fixed: 'right',
            render: (_, record) => (
                <Space size="small">
                    <Tooltip title="Xem chi tiết">
                        <Button size="small" type="text" icon={<EyeOutlined className="text-gray-600" />} onClick={() => handleViewOrder(record)} />
                    </Tooltip>
                    {/* Actions dropdown or buttons depending on complexity. Using simple buttons for now. */}
                    {record.deliveryStatus === 'arrived' && (
                        <Tooltip title="Xác nhận nhận hàng">
                            <Button size="small" type="text" icon={<CheckCircleOutlined className="text-green-600" />} onClick={() => handleConfirmReceived(record)} />
                        </Tooltip>
                    )}
                    {canEdit && record.approvalStatus !== 'draft' && (
                        <Tooltip title="Chỉnh sửa">
                            <Button size="small" type="text" icon={<EditOutlined className="text-blue-600" />} onClick={() => handleEditOrder(record)} />
                        </Tooltip>
                    )}
                    {user && record.approverLevel1Id === user.id && record.approvalLevel1Status === 'pending' && (
                        <Tooltip title="Duyệt/Từ chối (Cấp 1)">
                            <Button size="small" type="text" icon={<CheckCircleOutlined className="text-emerald-600" />} onClick={() => handleOpenApprovalModal(record, 'approve')} />
                        </Tooltip>
                    )}
                    {user && record.approverLevel2Id === user.id && record.approvalLevel2Status === 'pending' && record.approvalLevel1Status === 'approved' && (
                        <Tooltip title="Duyệt/Từ chối (Cấp 2)">
                            <Button size="small" type="text" icon={<CheckCircleOutlined className="text-blue-600" />} onClick={() => handleOpenApprovalModal(record, 'approve')} />
                        </Tooltip>
                    )}
                </Space>
            ),
        },
    ];

    // Stats for Dashboard cards (Optional, can be added later)
    const stats = useMemo(() => {
        return {
            pending: orders.filter(o => o.approvalStatus === 'pending').length,
            delivering: orders.filter(o => o.deliveryStatus === 'delivering' || o.deliveryStatus === 'shipping').length,
            completed: orders.filter(o => o.deliveryStatus === 'delivered' || o.deliveryStatus === 'received').length,
            total: orders.length
        }
    }, [orders]);

    return (
        <div className="p-4 md:p-6 fade-in min-h-screen bg-gray-50/50">
            <div className="max-w-[1400px] mx-auto">
                {/* Header */}
                <div className="bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-600 rounded-b-2xl -mx-4 -mt-4 p-6 md:-mx-6 md:-mt-6 text-white shadow-lg shadow-blue-600/15 mb-6 sticky top-0 z-30">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <div>
                            <Title level={3} className="!mb-1 !text-white">Quản lý Đơn Mua Hàng (PO)</Title>
                            <Text className="text-blue-100">Theo dõi và quản lý tất cả đơn hàng mua sắm</Text>
                        </div>
                        <Space>
                            <button
                                onClick={fetchOrders}
                                disabled={loading}
                                className="flex items-center gap-2 px-4 py-2.5 bg-white/20 backdrop-blur border border-white/40 rounded-lg text-white font-semibold text-sm hover:bg-white/30 hover:border-white/60 transition-all duration-200"
                            >
                                <SyncOutlined spin={loading} />
                                Làm mới
                            </button>
                            <button
                                onClick={() => navigate('/orders/create')}
                                className="flex items-center gap-2 px-5 py-2.5 bg-white rounded-lg text-blue-700 font-bold text-sm shadow-lg shadow-blue-900/20 hover:shadow-xl hover:shadow-blue-900/30 hover:scale-105 hover:bg-blue-50 transition-all duration-200"
                            >
                                <PlusOutlined />
                                Tạo PO Mới
                            </button>
                        </Space>
                    </div>
                </div>

                {/* Statistics */}
                <Row gutter={[16, 16]} className="mb-6">
                    <Col xs={24} sm={12} md={6}>
                        <Card bordered={false} size="small" className="shadow-sm border-l-4 border-amber-400 card-hover">
                            <Statistic
                                title="Chờ duyệt"
                                value={stats.pending}
                                prefix={<ClockCircleOutlined />}
                                valueStyle={{ color: '#d48806' }}
                            />
                        </Card>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                        <Card bordered={false} size="small" className="shadow-sm border-l-4 border-blue-500 card-hover">
                            <Statistic
                                title="Đang giao hàng"
                                value={stats.delivering}
                                prefix={<ShoppingCartOutlined />}
                                valueStyle={{ color: '#1890ff' }}
                            />
                        </Card>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                        <Card bordered={false} size="small" className="shadow-sm border-l-4 border-green-500 card-hover">
                            <Statistic
                                title="Hoàn thành"
                                value={stats.completed}
                                prefix={<CheckCircleOutlined />}
                                valueStyle={{ color: '#52c41a' }}
                            />
                        </Card>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                        <Card bordered={false} size="small" className="shadow-sm border-l-4 border-gray-400 card-hover">
                            <Statistic
                                title="Tổng số đơn"
                                value={stats.total}
                                prefix={<FileTextOutlined />}
                            />
                        </Card>
                    </Col>
                </Row>

                {/* Main Content */}
                <Card className="shadow-sm border-gray-100 vinamilk-table" bodyStyle={{ padding: '0' }}>
                    {/* Filters */}
                    <div className="p-6 border-b border-gray-100">
                        <div className="flex flex-col lg:flex-row gap-4 justify-between">
                            <div className="flex flex-col md:flex-row gap-3 flex-1">
                                <Input
                                    placeholder="Tìm kiếm mã PO, vật tư, người yêu cầu..."
                                    prefix={<SearchOutlined className="text-gray-400" />}
                                    value={searchText}
                                    onChange={(e) => setSearchText(e.target.value)}
                                    className="md:w-80"
                                    allowClear
                                />
                                <RangePicker
                                    locale={locale}
                                    format="DD/MM/YYYY"
                                    onChange={(dates) => setDateRange(dates as [dayjs.Dayjs | null, dayjs.Dayjs | null] | null)}
                                    className="w-full md:w-64"
                                />
                                <Select
                                    placeholder="Phòng ban"
                                    allowClear
                                    value={departmentFilter}
                                    onChange={setDepartmentFilter}
                                    style={{ width: 180 }}
                                >
                                    <Option value="IT">Phòng IT</Option>
                                    <Option value="Sản xuất">Phòng Sản xuất</Option>
                                    <Option value="Kho">Phòng Kho vận</Option>
                                    <Option value="Bảo trì">Phòng Bảo trì</Option>
                                    <Option value="Mua hàng">Phòng Mua hàng</Option>
                                    <Option value="Quản lý">Ban Quản lý</Option>
                                </Select>
                            </div>
                        </div>

                        <Tabs
                            activeKey={activeStatus}
                            onChange={(key) => setActiveStatus(key as FilterStatus)}
                            className="mt-4"
                            items={[
                                { label: 'Tất cả', key: 'all' },
                                { label: 'Chờ duyệt', key: 'pending' },
                                { label: 'Đang xử lý', key: 'delivering' },
                                { label: 'Đã hoàn thành', key: 'received' },
                                { label: 'Đã hủy', key: 'cancelled' },
                            ]}
                        />
                    </div>

                    {/* Table */}
                    <Table
                        columns={columns}
                        dataSource={filteredOrders}
                        rowKey="id"
                        loading={loading}
                        pagination={{
                            total: filteredOrders.length,
                            pageSize: 10,
                            showSizeChanger: true,
                            showTotal: (total) => `Tổng ${total} đơn hàng`,
                        }}
                        scroll={{ x: 1000, y: 'calc(100vh - 400px)' }}
                        expandable={{
                            expandedRowRender: (record) => (
                                <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 m-2">
                                    <Row gutter={[16, 16]}>
                                        <Col span={24}>
                                            <h4 className="text-xs font-bold text-gray-500 uppercase mb-2">Chi tiết đơn hàng</h4>
                                            <Table
                                                dataSource={inlineEditingId === record.id ? editingItems : record.items}
                                                rowKey={(_, idx) => idx?.toString() || '0'}
                                                pagination={false}
                                                size="small"
                                                bordered
                                                columns={inlineEditingId === record.id ? [
                                                    {
                                                        title: 'Tên vật tư',
                                                        dataIndex: 'name',
                                                        render: (val: string, _: any, idx: number) => (
                                                            <Input
                                                                value={val}
                                                                onChange={(e) => handleItemFieldChange(idx, 'name', e.target.value)}
                                                                size="small"
                                                            />
                                                        )
                                                    },
                                                    {
                                                        title: 'Số lượng',
                                                        dataIndex: 'quantity',
                                                        width: 100,
                                                        align: 'center',
                                                        render: (val: number, _: any, idx: number) => (
                                                            <InputNumber
                                                                value={val}
                                                                onChange={(v) => handleItemFieldChange(idx, 'quantity', v || 0)}
                                                                size="small"
                                                                min={1}
                                                                style={{ width: '100%' }}
                                                            />
                                                        )
                                                    },
                                                    {
                                                        title: 'Đơn vị',
                                                        dataIndex: 'unit',
                                                        width: 80,
                                                        align: 'center',
                                                        render: (val: string, _: any, idx: number) => (
                                                            <Input
                                                                value={val}
                                                                onChange={(e) => handleItemFieldChange(idx, 'unit', e.target.value)}
                                                                size="small"
                                                            />
                                                        )
                                                    },
                                                    {
                                                        title: 'Đơn giá',
                                                        dataIndex: 'unit_price',
                                                        width: 150,
                                                        align: 'right',
                                                        render: (val: number, _: any, idx: number) => (
                                                            <InputNumber
                                                                value={val}
                                                                onChange={(v) => handleItemFieldChange(idx, 'unit_price', v || 0)}
                                                                size="small"
                                                                min={0}
                                                                formatter={(value) => value ? `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : ''}
                                                                parser={(value) => parseFloat(value?.replace(/,/g, '') || '0')}
                                                                style={{ width: '100%' }}
                                                            />
                                                        )
                                                    },
                                                    {
                                                        title: 'Thành tiền',
                                                        width: 150,
                                                        align: 'right',
                                                        render: (_: any, r: any) => <Text strong>{formatCurrency(r.quantity * r.unit_price)}</Text>
                                                    }
                                                ] : [
                                                    { title: 'Tên vật tư', dataIndex: 'name' },
                                                    { title: 'Số lượng', dataIndex: 'quantity', width: 100, align: 'center', render: (val: number, r: any) => `${val} ${r.unit}` },
                                                    { title: 'Đơn giá', dataIndex: 'unit_price', width: 150, align: 'right', render: (val: number) => formatCurrency(val) },
                                                    { title: 'Thành tiền', width: 150, align: 'right', render: (_: any, r: any) => <Text strong>{formatCurrency(r.quantity * r.unit_price)}</Text> }
                                                ]}
                                            />
                                        </Col>
                                        <Col xs={24} md={12}>
                                            <Card size="small" title={inlineEditingId === record.id ? "Chỉnh sửa thông tin" : "Thông tin bổ sung"} bordered={false} className="bg-white h-full">
                                                {inlineEditingId === record.id ? (
                                                    <Form form={inlineForm} layout="vertical" size="small">
                                                        <Form.Item name="supplier" label="Nhà cung cấp">
                                                            <Input placeholder="Nhập nhà cung cấp" />
                                                        </Form.Item>
                                                        <Form.Item name="priority" label="Mức độ ưu tiên">
                                                            <Select>
                                                                <Option value="high">Cao</Option>
                                                                <Option value="medium">Trung bình</Option>
                                                                <Option value="low">Thấp</Option>
                                                            </Select>
                                                        </Form.Item>
                                                        <Form.Item name="expected_date" label="Ngày kỳ vọng">
                                                            <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
                                                        </Form.Item>
                                                    </Form>
                                                ) : (
                                                    <div className="grid grid-cols-2 gap-2 text-sm">
                                                        <Text type="secondary">Nhà cung cấp:</Text> <Text strong>{record.supplier || 'N/A'}</Text>
                                                        <Text type="secondary">Mức độ ưu tiên:</Text>
                                                        <Tag color={record.priority === 'high' ? 'red' : record.priority === 'low' ? 'green' : 'orange'}>
                                                            {record.priority === 'high' ? 'Cao' : record.priority === 'low' ? 'Thấp' : 'Trung bình'}
                                                        </Tag>
                                                        <Text type="secondary">Ngày kỳ vọng:</Text> <Text>{record.expectedDate ? dayjs(record.expectedDate).format('DD/MM/YYYY') : 'N/A'}</Text>
                                                    </div>
                                                )}
                                            </Card>
                                        </Col>
                                        <Col xs={24} md={12}>
                                            <div className="flex gap-2 justify-end items-end h-full">
                                                {inlineEditingId === record.id ? (
                                                    <>
                                                        <Button onClick={handleCancelInlineEdit}>Hủy</Button>
                                                        <Button type="primary" icon={<CheckCircleOutlined />} onClick={handleSaveInlineEdit}>Lưu</Button>
                                                    </>
                                                ) : (
                                                    <>
                                                        {record.approvalStatus === 'pending' && (
                                                            <Popconfirm
                                                                title="Hủy đơn hàng này?"
                                                                description="Hành động này không thể hoàn tác"
                                                                onConfirm={() => handleCancelOrder(record)}
                                                                okText="Đồng ý"
                                                                cancelText="Không"
                                                                okButtonProps={{ danger: true }}
                                                            >
                                                                <Button danger icon={<CloseCircleOutlined />}>Hủy đơn</Button>
                                                            </Popconfirm>
                                                        )}
                                                        {canEdit && record.approvalStatus !== 'draft' && (
                                                            <Button type="primary" icon={<EditOutlined />} onClick={() => handleStartInlineEdit(record)}>Chỉnh sửa</Button>
                                                        )}
                                                        <Button icon={<PrinterOutlined />}>In phiếu</Button>
                                                    </>
                                                )}
                                            </div>
                                        </Col>
                                    </Row>
                                </div>
                            ),
                            expandIcon: ({ expanded, onExpand, record }) => (
                                <Button
                                    type="primary"
                                    shape="circle"
                                    size="small"
                                    icon={expanded ? <DownOutlined /> : <RightOutlined />}
                                    onClick={(e) => onExpand(record, e)}
                                    className="!bg-blue-500 hover:!bg-blue-600 !border-blue-500"
                                />
                            ),
                            expandedRowKeys: expandedRowKeys,
                            onExpand: (expanded, record) => {
                                // Accordion behavior: only one row expanded at a time
                                setExpandedRowKeys(expanded ? [record.id] : []);
                                // Reset inline edit when collapsing
                                if (!expanded) setInlineEditingId(null);
                            },
                        }}
                    />
                </Card>

                {/* View Details Modal */}
                <Modal
                    title={
                        <Space>
                            <FileTextOutlined className="text-blue-600" />
                            <span className="text-lg font-semibold">Chi tiết Đơn hàng: {viewingOrder?.id}</span>
                            {viewingOrder && getStatusTag(viewingOrder.approvalStatus, viewingOrder.deliveryStatus)}
                        </Space>
                    }
                    open={viewModalVisible}
                    onCancel={() => setViewModalVisible(false)}
                    footer={[
                        <Button key="close" onClick={() => setViewModalVisible(false)}>
                            Đóng
                        </Button>,
                        canEdit && viewingOrder?.approvalStatus !== 'draft' && (
                            <Button key="edit" type="primary" icon={<EditOutlined />} onClick={() => {
                                setViewModalVisible(false); // Close view modal
                                handleEditOrder(viewingOrder!); // Open edit modal
                            }}>
                                Chỉnh sửa
                            </Button>
                        )
                    ]}
                    width={800}
                    centered
                >
                    {viewingOrder && (
                        <div className="space-y-6 py-4">
                            {/* Summary Section */}
                            <div className="bg-gray-50 p-4 rounded-lg border border-gray-100">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="flex items-start gap-3">
                                        <Avatar size="large" src={viewingOrder.requester.avatar} icon={<UserOutlined />} className="bg-blue-100 text-blue-600" />
                                        <div>
                                            <Text type="secondary" className="block text-xs uppercase font-semibold text-gray-500">Người yêu cầu</Text>
                                            <Text strong className="text-base">{viewingOrder.requester.name}</Text>
                                            <div className="text-gray-500 text-sm">{viewingOrder.requester.department}</div>
                                        </div>
                                    </div>
                                    <div className="flex flex-col items-end justify-center">
                                        <Text type="secondary" className="text-xs uppercase font-semibold text-gray-500">Tổng giá trị</Text>
                                        <Text strong className="text-2xl text-emerald-600 font-mono">{formatCurrency(viewingOrder.totalAmount)}</Text>
                                    </div>
                                </div>
                            </div>

                            {/* Items Table */}
                            <div>
                                <h4 className="flex items-center gap-2 text-sm font-bold text-gray-700 uppercase mb-3 border-b pb-2">
                                    <ShoppingCartOutlined /> Danh sách vật tư
                                </h4>
                                <Table
                                    dataSource={viewingOrder.items}
                                    rowKey="name"
                                    pagination={false}
                                    size="small"
                                    bordered
                                    columns={[
                                        { title: 'Tên vật tư', dataIndex: 'name', render: (text: string) => <Text strong>{text}</Text> },
                                        { title: 'Số lượng', dataIndex: 'quantity', width: 120, align: 'center', render: (val: number, r: any) => <Tag color="blue">{val} {r.unit}</Tag> },
                                        { title: 'Đơn giá', dataIndex: 'unit_price', width: 180, align: 'right', render: (val: number) => formatCurrency(val) },
                                        { title: 'Thành tiền', width: 180, align: 'right', render: (_: any, r: any) => <Text strong>{formatCurrency(r.quantity * r.unit_price)}</Text> }
                                    ]}
                                />
                            </div>

                            {/* Additional Info */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <h4 className="text-sm font-bold text-gray-700 uppercase mb-3 border-b pb-2">Thông tin bổ sung</h4>
                                    <div className="space-y-3 pl-2">
                                        <div className="flex justify-between border-b border-dashed border-gray-100 pb-2">
                                            <Text type="secondary">Nhà cung cấp:</Text>
                                            <Text strong>{viewingOrder.supplier || 'N/A'}</Text>
                                        </div>
                                        <div className="flex justify-between border-b border-dashed border-gray-100 pb-2">
                                            <Text type="secondary">Mức độ ưu tiên:</Text>
                                            <Tag color={viewingOrder.priority === 'high' ? 'red' : viewingOrder.priority === 'low' ? 'green' : 'orange'}>
                                                {viewingOrder.priority === 'high' ? 'Cao' : viewingOrder.priority === 'low' ? 'Thấp' : 'Trung bình'}
                                            </Tag>
                                        </div>
                                        <div className="flex justify-between border-b border-dashed border-gray-100 pb-2">
                                            <Text type="secondary">Ngày tạo:</Text>
                                            <Text>{dayjs(viewingOrder.rawDate).format('DD/MM/YYYY HH:mm')}</Text>
                                        </div>
                                        <div className="flex justify-between border-b border-dashed border-gray-100 pb-2">
                                            <Text type="secondary">Ngày giao dự kiến:</Text>
                                            <Text>{viewingOrder.expectedDate ? dayjs(viewingOrder.expectedDate).format('DD/MM/YYYY') : 'N/A'}</Text>
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <h4 className="text-sm font-bold text-gray-700 uppercase mb-3 border-b pb-2">Quy trình phê duyệt</h4>
                                    <div className="space-y-4 pl-2">
                                        {/* Level 1 Approval */}
                                        <div className="flex items-start gap-3">
                                            <div className={`mt-1 w-2 h-2 rounded-full ${viewingOrder.approvalLevel1Status === 'approved' ? 'bg-green-500' : viewingOrder.approvalLevel1Status === 'rejected' ? 'bg-red-500' : 'bg-gray-300'}`}></div>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <Text strong>Cấp 1: {viewingOrder.approverLevel1Name || 'Quản lý trực tiếp'}</Text>
                                                    {viewingOrder.approvalLevel1Status === 'approved' && <Tag color="success">Đã duyệt</Tag>}
                                                    {viewingOrder.approvalLevel1Status === 'rejected' && <Tag color="error">Từ chối</Tag>}
                                                    {viewingOrder.approvalLevel1Status === 'pending' && <Tag color="warning">Chờ duyệt</Tag>}
                                                </div>
                                                {viewingOrder.approvalLevel1Note && <Text type="secondary" className="text-xs italic block mt-1">"{viewingOrder.approvalLevel1Note}"</Text>}
                                            </div>
                                        </div>

                                        {/* Level 2 Approval */}
                                        <div className="flex items-start gap-3">
                                            <div className={`mt-1 w-2 h-2 rounded-full ${viewingOrder.approvalLevel2Status === 'approved' ? 'bg-green-500' : viewingOrder.approvalLevel2Status === 'rejected' ? 'bg-red-500' : 'bg-gray-300'}`}></div>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <Text strong>Cấp 2: {viewingOrder.approverLevel2Name || 'Ban Giám Đốc'}</Text>
                                                    {viewingOrder.approvalLevel2Status === 'approved' && <Tag color="success">Đã duyệt</Tag>}
                                                    {viewingOrder.approvalLevel2Status === 'rejected' && <Tag color="error">Từ chối</Tag>}
                                                    {viewingOrder.approvalLevel2Status === 'pending' && <Tag color="warning">Chờ duyệt</Tag>}
                                                </div>
                                                {viewingOrder.approvalLevel2Note && <Text type="secondary" className="text-xs italic block mt-1">"{viewingOrder.approvalLevel2Note}"</Text>}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </Modal>

                {/* Edit Modal */}
                <Modal
                    title="Chỉnh sửa đơn hàng"
                    open={editModalVisible}
                    onCancel={() => setEditModalVisible(false)}
                    onOk={handleSaveEdit}
                    width={950}
                    okText="Lưu thay đổi"
                    cancelText="Hủy"
                >
                    <Form
                        form={form}
                        layout="vertical"
                        className="mt-4"
                    >
                        <div className="bg-blue-50 p-3 rounded mb-4 border border-blue-100 flex items-center gap-2">
                            <span className="material-symbols-outlined text-blue-600">info</span>
                            <Text className="text-blue-700">Đang chỉnh sửa đơn hàng: <strong className="font-mono">{editingOrder?.id}</strong></Text>
                        </div>

                        {/* Items Table */}
                        <div className="mb-4">
                            <Text strong className="text-sm text-gray-600 mb-2 block">Danh sách vật tư</Text>
                            <div className="border border-gray-200 rounded-lg overflow-hidden">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th className="px-3 py-2 text-left font-medium text-gray-600">Tên vật tư</th>
                                            <th className="px-3 py-2 text-center font-medium text-gray-600 w-16">SL</th>
                                            <th className="px-3 py-2 text-center font-medium text-gray-600 w-16">ĐV</th>
                                            <th className="px-3 py-2 text-right font-medium text-gray-600 w-28">Đơn giá</th>
                                            <th className="px-3 py-2 text-left font-medium text-gray-600">Nhà cung cấp</th>
                                            <th className="px-3 py-2 text-left font-medium text-gray-600">Nhà sản xuất</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {editModalItems.map((item) => (
                                            <tr key={item.id} className="hover:bg-gray-50">
                                                <td className="px-3 py-2">
                                                    <Input
                                                        value={item.name}
                                                        onChange={(e) => handleEditModalItemChange(item.id, 'name', e.target.value)}
                                                        size="small"
                                                        placeholder="Tên vật tư"
                                                    />
                                                </td>
                                                <td className="px-3 py-2">
                                                    <InputNumber
                                                        value={item.quantity}
                                                        onChange={(value) => handleEditModalItemChange(item.id, 'quantity', value || 1)}
                                                        size="small"
                                                        min={1}
                                                        style={{ width: '100%' }}
                                                    />
                                                </td>
                                                <td className="px-3 py-2">
                                                    <Input
                                                        value={item.unit}
                                                        onChange={(e) => handleEditModalItemChange(item.id, 'unit', e.target.value)}
                                                        size="small"
                                                        style={{ width: '100%' }}
                                                    />
                                                </td>
                                                <td className="px-3 py-2">
                                                    <InputNumber
                                                        value={item.unit_price}
                                                        onChange={(value) => handleEditModalItemChange(item.id, 'unit_price', value || 0)}
                                                        size="small"
                                                        min={0}
                                                        formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                                                        parser={(value) => parseFloat(value?.replace(/,/g, '') || '0')}
                                                        style={{ width: '100%' }}
                                                    />
                                                </td>
                                                <td className="px-3 py-2">
                                                    <Input
                                                        value={item.supplier}
                                                        onChange={(e) => handleEditModalItemChange(item.id, 'supplier', e.target.value)}
                                                        size="small"
                                                        placeholder="Nhập nhà cung cấp..."
                                                    />
                                                </td>
                                                <td className="px-3 py-2">
                                                    <Input
                                                        value={item.manufacturer}
                                                        onChange={(e) => handleEditModalItemChange(item.id, 'manufacturer', e.target.value)}
                                                        size="small"
                                                        placeholder="Nhập nhà sản xuất..."
                                                    />
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {editModalItems.length === 0 && (
                                    <div className="p-4 text-center text-gray-400 italic">
                                        Không có vật tư nào
                                    </div>
                                )}
                            </div>
                        </div>

                        <Row gutter={16}>
                            <Col span={8}>
                                <Form.Item name="priority" label="Mức độ ưu tiên">
                                    <Select>
                                        <Option value="high">Cao</Option>
                                        <Option value="medium">Trung bình</Option>
                                        <Option value="low">Thấp</Option>
                                    </Select>
                                </Form.Item>
                            </Col>
                            <Col span={8}>
                                <Form.Item name="actual_price" label="Giá thực tế (VNĐ)">
                                    <InputNumber<number>
                                        style={{ width: '100%' }}
                                        formatter={(value) => value ? `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : ''}
                                        parser={(value) => value ? parseFloat(value.replace(/,/g, '')) : 0}
                                        min={0}
                                    />
                                </Form.Item>
                            </Col>
                            <Col span={8}>
                                <Form.Item name="expected_date" label="Ngày giao dự kiến">
                                    <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" placeholder="Chọn ngày" />
                                </Form.Item>
                            </Col>
                        </Row>
                    </Form>
                </Modal>

                {/* Approval Modal */}
                <Modal
                    title={
                        <Space className={approvalAction === 'approve' ? 'text-green-600' : 'text-red-600'}>
                            {approvalAction === 'approve' ? <CheckCircleOutlined /> : <CloseCircleOutlined />}
                            <span>{approvalAction === 'approve' ? 'Phê duyệt đơn hàng' : 'Từ chối đơn hàng'}</span>
                        </Space>
                    }
                    open={approvalModalVisible}
                    onCancel={() => setApprovalModalVisible(false)}
                    onOk={confirmApproval}
                    okText="Xác nhận"
                    cancelText="Hủy"
                    okButtonProps={{
                        danger: approvalAction === 'reject',
                        className: approvalAction === 'approve' ? 'bg-green-600' : ''
                    }}
                >
                    <div className="pt-2 space-y-4">
                        <Text>
                            Bạn có chắc chắn muốn <strong className={approvalAction === 'approve' ? 'text-green-600' : 'text-red-600'}>{approvalAction === 'approve' ? 'PHÊ DUYỆT' : 'TỪ CHỐI'}</strong> đơn hàng <strong className="font-mono">{approvalTarget?.id}</strong>?
                        </Text>

                        <div>
                            <Text strong className="block mb-1">Ghi chú / Lý do:</Text>
                            <Input.TextArea
                                rows={3}
                                value={approvalNote}
                                onChange={(e) => setApprovalNote(e.target.value)}
                                placeholder={approvalAction === 'reject' ? 'Vui lòng nhập lý do từ chối...' : 'Ghi chú thêm (tùy chọn)...'}
                            />
                        </div>
                    </div>
                </Modal>
            </div>
        </div>
    );
};

export default OrderList;

