import React, { useEffect, useState } from 'react';
import { Tabs, Button, Modal, Input, message } from 'antd';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import type { Order } from '@/types';
import dayjs from 'dayjs';



const Approvals: React.FC = () => {
    const { user } = useAuth();
    const [activeTab, setActiveTab] = useState('1');
    const [pendingOrders, setPendingOrders] = useState<Order[]>([]);
    const [myRequests, setMyRequests] = useState<Order[]>([]);
    const [loading, setLoading] = useState(true);

    // Approval Modal Logic
    const [modalVisible, setModalVisible] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
    const [actionType, setActionType] = useState<'approve' | 'reject'>('approve');
    const [note, setNote] = useState('');

    // Workflow Visualization Modal
    const [workflowModalVisible, setWorkflowModalVisible] = useState(false);
    const [workflowOrder, setWorkflowOrder] = useState<Order | null>(null);

    const openWorkflowModal = (order: Order) => {
        setWorkflowOrder(order);
        setWorkflowModalVisible(true);
    };

    useEffect(() => {
        if (user) {
            fetchData();
        }
    }, [user, activeTab]);

    const fetchData = async () => {
        if (!user?.id) {
            console.log('No user ID available');
            setLoading(false);
            return;
        }

        setLoading(true);
        try {
            const selectQuery = `
                id, request_code, item_name, quantity, unit, estimated_price, priority,
                status, approval_status, delivery_status, created_at, requester_id,
                approver_level1_id, approver_level2_id,
                approval_level1_status, approval_level2_status,
                approval_level1_at, approval_level2_at,
                approval_level1_note, approval_level2_note,
                users:requester_id ( full_name, avatar_url, department ),
                approver1:approver_level1_id ( full_name ),
                approver2:approver_level2_id ( full_name )
            `;

            // 1. Fetch "To Approve" (Cần duyệt)
            if (activeTab === '1') {
                // Fetch all requests with pending approval status and filter client-side
                const { data, error } = await supabase
                    .from('purchase_requests')
                    .select(selectQuery)
                    .or(`approval_level1_status.eq.pending,approval_level2_status.eq.pending`)
                    .order('created_at', { ascending: false });

                if (error) {
                    console.error('Supabase error:', error);
                    throw error;
                }

                console.log('Fetched pending orders:', data);

                // Filter to show only orders where current user is an approver
                const filtered = (data || []).filter((item: any) => {
                    const isL1 = item.approver_level1_id === user.id;
                    const isL2 = item.approver_level2_id === user.id;
                    const l1Status = item.approval_level1_status || 'pending';
                    const l2Status = item.approval_level2_status || 'pending';

                    // Show if:
                    // 1. I am L1 AND L1 is pending
                    // 2. I am L2 AND L2 is pending AND L1 is approved
                    if (isL1 && l1Status === 'pending') return true;
                    if (isL2 && l2Status === 'pending' && l1Status === 'approved') return true;
                    return false;
                });

                console.log('Filtered orders for user:', filtered);
                setPendingOrders(mapOrders(filtered));
            }
            // 2. Fetch "My Requests" (Theo dõi)
            else {
                const { data, error } = await supabase
                    .from('purchase_requests')
                    .select(selectQuery)
                    .eq('requester_id', user.id)
                    .order('created_at', { ascending: false });

                if (error) {
                    console.error('Supabase error:', error);
                    throw error;
                }

                console.log('Fetched my requests:', data);
                setMyRequests(mapOrders(data || []));
            }

        } catch (error) {
            console.error('Error fetching approvals:', error);
            message.error('Không thể tải dữ liệu');
        } finally {
            setLoading(false);
        }
    };

    const mapOrders = (data: any[]): Order[] => {
        return data.map(item => ({
            id: item.request_code,
            dbId: item.id,
            requesterId: item.requester_id,
            requester: {
                name: item.users?.full_name || 'Unknown',
                avatar: item.users?.avatar_url || '',
                department: item.users?.department || ''
            },
            items: [{
                name: item.item_name,
                quantity: item.quantity,
                unit: item.unit,
                unit_price: item.estimated_price
            }],
            totalAmount: (item.quantity || 1) * (item.estimated_price || 0),
            approvalStatus: item.approval_status || item.status || 'pending',
            deliveryStatus: item.delivery_status || 'processing',
            action: '',
            rawDate: item.created_at,
            priority: item.priority || 'medium',
            approverLevel1Id: item.approver_level1_id,
            approverLevel2Id: item.approver_level2_id,
            approvalLevel1Status: item.approval_level1_status,
            approvalLevel2Status: item.approval_level2_status,
            // New fields for visualization
            approverLevel1Name: item.approver1?.full_name,
            approverLevel2Name: item.approver2?.full_name,
            approvalLevel1Note: item.approval_level1_note,
            approvalLevel2Note: item.approval_level2_note
        }));
    };

    const handleAction = (order: Order, type: 'approve' | 'reject') => {
        setSelectedOrder(order);
        setActionType(type);
        setNote('');
        setModalVisible(true);
    };

    const confirmAction = async () => {
        if (!selectedOrder || !selectedOrder.dbId || !user) return;

        try {
            // Check for demo order
            if (selectedOrder.dbId.startsWith('demo-')) {
                await new Promise(r => setTimeout(r, 500));
                message.success(actionType === 'approve' ? 'Đã phê duyệt (Demo)' : 'Đã từ chối (Demo)');
                setModalVisible(false);

                // Refresh mock list by removing or updating
                if (activeTab === '1') {
                    setPendingOrders(prev => prev.filter(o => o.id !== selectedOrder.id));
                }
                return;
            }

            const updates: any = {};
            const timestamp = new Date().toISOString();

            // Determine level
            const isL1 = selectedOrder.approverLevel1Id === user.id;

            if (isL1) {
                updates.approval_level1_status = actionType === 'approve' ? 'approved' : 'rejected';
                updates.approval_level1_at = timestamp;
                updates.approval_level1_note = note;
                if (actionType === 'reject') updates.approval_status = 'rejected';
            } else {
                updates.approval_level2_status = actionType === 'approve' ? 'approved' : 'rejected';
                updates.approval_level2_at = timestamp;
                updates.approval_level2_note = note;
                updates.approval_status = actionType === 'approve' ? 'approved' : 'rejected';
            }

            const { error } = await supabase
                .from('purchase_requests')
                .update(updates)
                .eq('id', selectedOrder.dbId);

            if (error) throw error;

            message.success(actionType === 'approve' ? 'Đã phê duyệt' : 'Đã từ chối');
            setModalVisible(false);
            fetchData(); // Refresh list

        } catch (error) {
            console.error('Error updating approval:', error);
            message.error('Có lỗi xảy ra');
        }
    };

    const renderEmpty = () => (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
            <span className="material-symbols-outlined text-6xl text-slate-200 mb-4">
                {activeTab === '1' ? 'check_circle' : 'inbox'}
            </span>
            <p className="text-slate-500 font-medium">
                {activeTab === '1' ? 'Bạn không có đơn hàng nào cần duyệt' : 'Bạn chưa tạo đơn hàng nào'}
            </p>
        </div>
    );

    const renderCard = (order: Order, isPendingTab: boolean) => (
        <div key={order.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 mb-4 card-hover">
            <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 font-bold border border-slate-200">
                        {order.requester.avatar ? (
                            <img src={order.requester.avatar} className="w-full h-full rounded-full object-cover" />
                        ) : order.requester.name.charAt(0)}
                    </div>
                    <div>
                        <h3 className="font-bold text-slate-800">{order.items[0].name}</h3>
                        <p className="text-xs text-slate-500">{order.requester.name} • {dayjs(order.rawDate).fromNow()}</p>
                    </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                    <span className="text-sm font-bold text-primary">{new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(order.totalAmount)}</span>
                    <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase
                        ${order.priority === 'high' ? 'bg-red-100 text-red-700' :
                            order.priority === 'low' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`
                    }>
                        {order.priority === 'high' ? 'Cao' : order.priority === 'medium' ? 'Trung bình' : 'Thấp'}
                    </span>
                </div>
            </div>

            <div className="text-sm text-slate-600 mb-4 pl-13 border-l-2 border-slate-100 ml-5 pl-4">
                <p>Số lượng: <span className="font-medium text-slate-900">{order.items[0].quantity} {order.items[0].unit}</span></p>
                <p className="mt-1">Mã đơn: <span className="font-mono text-slate-500">{order.id}</span></p>
            </div>

            {/* Progress Bar for My Requests - CLICKABLE */}
            {!isPendingTab && (
                <div
                    className="mb-4 bg-slate-50 p-3 rounded-lg cursor-pointer hover:bg-slate-100 transition-colors group"
                    onClick={() => openWorkflowModal(order)}
                    title="Bấm để xem chi tiết quy trình duyệt"
                >
                    <div className="flex items-center justify-between text-xs font-bold text-slate-400 mb-2">
                        <span className="text-emerald-600">Đã gửi</span>
                        <span className={order.approvalLevel1Status === 'approved' ? 'text-emerald-600' : 'text-slate-400'}>Cấp 1</span>
                        <span className={order.approvalLevel2Status === 'approved' ? 'text-emerald-600' : 'text-slate-400'}>Cấp 2</span>
                        <span className={order.approvalStatus === 'approved' ? 'text-emerald-600' : order.approvalStatus === 'rejected' ? 'text-red-500' : 'text-slate-400'}>
                            {order.approvalStatus === 'rejected' ? 'Từ chối' : 'Hoàn tất'}
                        </span>
                    </div>
                    <div className="h-2 bg-slate-200 rounded-full overflow-hidden flex relative">
                        <div className="h-full bg-emerald-500 w-1/4"></div>
                        <div className={`h-full w-1/4 border-l border-white ${order.approvalLevel1Status === 'approved' ? 'bg-emerald-500' : order.approvalLevel1Status === 'rejected' ? 'bg-red-500' : 'bg-slate-200'}`}></div>
                        <div className={`h-full w-1/4 border-l border-white ${order.approvalLevel2Status === 'approved' ? 'bg-emerald-500' : order.approvalLevel2Status === 'rejected' ? 'bg-red-500' : 'bg-slate-200'}`}></div>
                        <div className={`h-full w-1/4 border-l border-white ${order.approvalStatus === 'approved' ? 'bg-emerald-500' : 'bg-slate-200'}`}></div>

                        {/* Hover hint */}
                        <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <span className="text-[10px] text-slate-600 font-bold">Xem chi tiết</span>
                        </div>
                    </div>
                </div>
            )}

            {/* Actions for To Approve Tab */}
            {isPendingTab && (
                <div className="flex gap-2 pt-4 border-t border-slate-100">
                    <Button
                        type="primary"
                        className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                        icon={<span className="material-symbols-outlined text-lg align-middle mr-1">check_circle</span>}
                        onClick={() => handleAction(order, 'approve')}
                    >
                        Phê duyệt
                    </Button>
                    <Button
                        danger
                        className="flex-1"
                        icon={<span className="material-symbols-outlined text-lg align-middle mr-1">block</span>}
                        onClick={() => handleAction(order, 'reject')}
                    >
                        Từ chối
                    </Button>
                </div>
            )}
        </div>
    );

    return (
        <div className="flex-1 flex flex-col h-full overflow-hidden bg-background-light p-4 md:p-6">
            <div className="bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-600 rounded-b-2xl -mx-4 -mt-4 p-6 md:-mx-6 md:-mt-6 text-white shadow-lg shadow-blue-600/15 mb-6 sticky top-0 z-30">
                <h1 className="text-2xl font-bold text-white mb-1">Phê duyệt đơn hàng</h1>
                <p className="text-blue-100 opacity-90">Quản lý và phê duyệt các yêu cầu mua sắm từ các bộ phận</p>
            </div>

            <Tabs defaultActiveKey="1" activeKey={activeTab} onChange={setActiveTab}
                className="bg-white p-6 rounded-2xl border border-border-light shadow-sm flex-1 overflow-hidden flex flex-col"
                items={[
                    {
                        key: '1',
                        label: (
                            <span className="flex items-center gap-2">
                                <span className="material-symbols-outlined">gavel</span>
                                Cần duyệt ({pendingOrders.length})
                            </span>
                        ),
                        children: (
                            <div className="h-full overflow-y-auto custom-scrollbar pr-2 pb-20">
                                {loading ? <div className="text-center py-10">Đang tải...</div> :
                                    pendingOrders.length > 0 ? pendingOrders.map(o => renderCard(o, true)) : renderEmpty()}
                            </div>
                        )
                    },
                    {
                        key: '2',
                        label: (
                            <span className="flex items-center gap-2">
                                <span className="material-symbols-outlined">history</span>
                                Đề xuất của tôi ({myRequests.length})
                            </span>
                        ),
                        children: (
                            <div className="h-full overflow-y-auto custom-scrollbar pr-2 pb-20">
                                {loading ? <div className="text-center py-10">Đang tải...</div> :
                                    myRequests.length > 0 ? myRequests.map(o => renderCard(o, false)) : renderEmpty()}
                            </div>
                        )
                    }
                ]}
            />

            <Modal
                title={actionType === 'approve' ? 'Phê duyệt đơn hàng' : 'Từ chối đơn hàng'}
                open={modalVisible}
                onCancel={() => setModalVisible(false)}
                onOk={confirmAction}
                okText={actionType === 'approve' ? 'Xác nhận' : 'Từ chối'}
                okButtonProps={{ danger: actionType === 'reject', className: actionType === 'approve' ? 'bg-emerald-600' : '' }}
            >
                <div className="pt-4">
                    <label className="block text-sm font-medium mb-2">
                        Ghi chú {actionType === 'reject' && <span className="text-red-500">*</span>}
                    </label>
                    <Input.TextArea
                        rows={4}
                        placeholder={actionType === 'approve' ? 'Nhập ghi chú tùy chọn...' : 'Vui lòng nhập lý do từ chối...'}
                        value={note}
                        onChange={e => setNote(e.target.value)}
                    />
                </div>
            </Modal>

            {/* Workflow Visualization Modal */}
            <Modal
                title={
                    <div className="flex items-center gap-2 text-primary">
                        <span className="material-symbols-outlined">account_tree</span>
                        <span className="font-bold">Quy trình phê duyệt</span>
                    </div>
                }
                open={workflowModalVisible}
                onCancel={() => setWorkflowModalVisible(false)}
                footer={null}
                width={500}
            >
                {workflowOrder && (
                    <div className="py-6 px-4">
                        <div className="relative pl-8 space-y-8 before:absolute before:left-[19px] before:top-2 before:bottom-2 before:w-[2px] before:bg-slate-100">

                            {/* Step 1: Request Created */}
                            <div className="relative">
                                <div className="absolute -left-[43px] top-0 w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center z-10 border border-primary/20">
                                    <span className="material-symbols-outlined text-lg">edit_document</span>
                                </div>
                                <div>
                                    <h4 className="font-bold text-slate-800">Đã gửi yêu cầu</h4>
                                    <div className="text-sm text-slate-500 mt-1 flex items-center gap-2">
                                        <span className="material-symbols-outlined text-base">person</span>
                                        {workflowOrder.requester.name}
                                    </div>
                                    <p className="text-xs text-slate-400 mt-1">{dayjs(workflowOrder.rawDate).format('HH:mm DD/MM/YYYY')}</p>
                                </div>
                            </div>

                            {/* Step 2: Level 1 */}
                            <div className="relative">
                                <div className={`absolute -left-[43px] top-0 w-10 h-10 rounded-full flex items-center justify-center z-10 border 
                                    ${workflowOrder.approvalLevel1Status === 'approved' ? 'bg-emerald-100 text-emerald-600 border-emerald-200' :
                                        workflowOrder.approvalLevel1Status === 'rejected' ? 'bg-red-100 text-red-600 border-red-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                                    <span className="material-symbols-outlined text-lg">
                                        {workflowOrder.approvalLevel1Status === 'approved' ? 'check' :
                                            workflowOrder.approvalLevel1Status === 'rejected' ? 'close' : 'hourglass_empty'}
                                    </span>
                                </div>
                                <div>
                                    <h4 className={`font-bold ${workflowOrder.approvalLevel1Status === 'approved' ? 'text-emerald-700' : workflowOrder.approvalLevel1Status === 'rejected' ? 'text-red-700' : 'text-slate-500'}`}>
                                        Phê duyệt Cấp 1
                                    </h4>
                                    <div className="text-sm text-slate-600 mt-1 flex items-center gap-2">
                                        <span className="material-symbols-outlined text-base">supervisor_account</span>
                                        {workflowOrder.approverLevel1Name || 'Quản lý trực tiếp'}
                                    </div>
                                    {workflowOrder.approvalLevel1Note && (
                                        <div className="mt-2 bg-slate-50 p-2 rounded text-xs text-slate-600 italic border border-slate-100">
                                            "{workflowOrder.approvalLevel1Note}"
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Step 3: Level 2 */}
                            <div className="relative">
                                <div className={`absolute -left-[43px] top-0 w-10 h-10 rounded-full flex items-center justify-center z-10 border 
                                    ${workflowOrder.approvalLevel2Status === 'approved' ? 'bg-emerald-100 text-emerald-600 border-emerald-200' :
                                        workflowOrder.approvalLevel2Status === 'rejected' ? 'bg-red-100 text-red-600 border-red-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                                    <span className="material-symbols-outlined text-lg">
                                        {workflowOrder.approvalLevel2Status === 'approved' ? 'check' :
                                            workflowOrder.approvalLevel2Status === 'rejected' ? 'close' : 'hourglass_empty'}
                                    </span>
                                </div>
                                <div>
                                    <h4 className={`font-bold ${workflowOrder.approvalLevel2Status === 'approved' ? 'text-emerald-700' : workflowOrder.approvalLevel2Status === 'rejected' ? 'text-red-700' : 'text-slate-500'}`}>
                                        Phê duyệt Cấp 2
                                    </h4>
                                    <div className="text-sm text-slate-600 mt-1 flex items-center gap-2">
                                        <span className="material-symbols-outlined text-base">verified_user</span>
                                        {workflowOrder.approverLevel2Name || 'Ban Giám đốc'}
                                    </div>
                                    {workflowOrder.approvalLevel2Status === 'pending' && workflowOrder.approvalLevel1Status === 'approved' && (
                                        <span className="inline-block mt-1 px-2 py-0.5 bg-amber-100 text-amber-700 text-[10px] font-bold rounded">Đang chờ xử lý</span>
                                    )}
                                    {workflowOrder.approvalLevel2Note && (
                                        <div className="mt-2 bg-slate-50 p-2 rounded text-xs text-slate-600 italic border border-slate-100">
                                            "{workflowOrder.approvalLevel2Note}"
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Step 4: Final */}
                            <div className="relative">
                                <div className={`absolute -left-[43px] top-0 w-10 h-10 rounded-full flex items-center justify-center z-10 border 
                                    ${workflowOrder.approvalStatus === 'approved' ? 'bg-primary text-white border-primary shadow-lg shadow-primary/30' :
                                        workflowOrder.approvalStatus === 'rejected' ? 'bg-red-500 text-white border-red-500' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                                    <span className="material-symbols-outlined text-lg ml-0.5">
                                        {workflowOrder.approvalStatus === 'approved' ? 'shopping_cart_checkout' :
                                            workflowOrder.approvalStatus === 'rejected' ? 'block' : 'inventory_2'}
                                    </span>
                                </div>
                                <div>
                                    <h4 className={`font-bold ${workflowOrder.approvalStatus === 'approved' ? 'text-primary' : workflowOrder.approvalStatus === 'rejected' ? 'text-red-600' : 'text-slate-500'}`}>
                                        Hoàn tất (Mua hàng)
                                    </h4>
                                    <p className="text-xs text-slate-400 mt-1">
                                        {workflowOrder.approvalStatus === 'approved' ? 'Đã được duyệt và chuyển sang bộ phận mua hàng.'
                                            : workflowOrder.approvalStatus === 'rejected' ? 'Yêu cầu bị từ chối.'
                                                : 'Chờ phê duyệt hoàn tất...'}
                                    </p>
                                </div>
                            </div>

                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
};

export default Approvals;
