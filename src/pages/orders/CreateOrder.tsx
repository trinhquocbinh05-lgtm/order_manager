import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { DatePicker, Select, message, Upload, Modal, InputNumber } from 'antd';
import type { UploadFile } from 'antd/es/upload/interface';
import locale from 'antd/es/date-picker/locale/vi_VN';
import { supabase } from '@/lib/supabase';
import dayjs from 'dayjs';

interface OrderItem {
    id: number | string;
    name: string;
    quantity: number;
    unit: string;
    purpose: string;
    estimatedPrice?: number;
    supplier?: string;
    manufacturer?: string;
}

const CreateOrder: React.FC = () => {
    const navigate = useNavigate();
    const { id: orderId } = useParams(); // Get ID from URL if editing
    const [submitting, setSubmitting] = useState(false);
    const [, setLoading] = useState(false);


    // Form States
    const [title, setTitle] = useState('');
    const [department, setDepartment] = useState<string | null>(null);
    const [dueDate, setDueDate] = useState<dayjs.Dayjs | null>(null);
    const [priority, setPriority] = useState<string>('medium');

    const [items, setItems] = useState<OrderItem[]>([
        { id: 1, name: 'Cảm biến tiệm cận E2E', quantity: 10, unit: 'Cái', purpose: 'Sửa chữa máy CNC-01', estimatedPrice: 1000000, supplier: '', manufacturer: '' },
    ]);
    const [fileList, setFileList] = useState<UploadFile[]>([]);
    const [note, setNote] = useState('');

    // Fetch data if Editing
    useEffect(() => {
        if (orderId) {
            fetchOrderData(orderId);
        }
    }, [orderId]);

    // Approver States
    const [approverLevel1, setApproverLevel1] = useState<string | null>(null);
    const [approverLevel2, setApproverLevel2] = useState<string | null>(null);
    const [usersList, setUsersList] = useState<{ id: string, name: string, role: string }[]>([]);

    // Fetch Users for approver dropdowns
    useEffect(() => {
        fetchUsers();
    }, []);

    const fetchUsers = async () => {
        try {
            const { data, error } = await supabase
                .from('users')
                .select('id, full_name, roles(name)')
                .order('full_name');

            if (error) throw error;

            if (data) {
                const mapped = data.map((u: any) => ({
                    id: u.id,
                    name: u.full_name || 'Unknown',
                    role: u.roles?.name || 'operator'
                }));
                setUsersList(mapped);

                // Auto-assign defaults
                const defaultLevel1 = mapped.find(u => u.role === 'manager');
                const defaultLevel2 = mapped.find(u => u.role === 'admin');

                if (defaultLevel1 && !approverLevel1) setApproverLevel1(defaultLevel1.id);
                if (defaultLevel2 && !approverLevel2) setApproverLevel2(defaultLevel2.id);
            }
        } catch (error) {
            console.error('Error fetching users:', error);
        }
    };


    const fetchOrderData = async (id: string) => {
        try {
            setLoading(true);
            // Determine if we are querying by UUID (DB ID) or Request Code (PO-...)

            const isPOCode = id.startsWith('PO-');

            let query = supabase.from('purchase_requests').select('*');

            if (isPOCode) {
                query = query.eq('request_code', id);
            } else {
                query = query.eq('id', id);
            }

            const { data, error } = await query.single();

            if (error) throw error;
            if (!data) throw new Error('Không tìm thấy đơn hàng');

            // Populate form
            setTitle(data.title || '');
            setDepartment(data.department);
            setDueDate(data.expected_date ? dayjs(data.expected_date) : null);
            setPriority(data.priority || 'medium');
            setNote(data.notes || '');

            // Populate Items - Currently the DB structure is flat (1 row per item), 
            // but the UI is designed for 1 order = Many items.
            // If we are editing a single row from the list, we just show that 1 item.
            // In a real relational DB (Order -> OrderItems), we would fetch all items with same request_code.
            // HEURISTIC: Check if there are other items with same request_code
            const { data: relatedItems } = await supabase
                .from('purchase_requests')
                .select('*')
                .eq('request_code', data.request_code);

            if (relatedItems && relatedItems.length > 0) {
                const mappedItems = relatedItems.map((item: any) => ({
                    id: item.id, // Use DB ID to identify existing items
                    name: item.item_name,
                    quantity: item.quantity,
                    unit: item.unit,
                    purpose: item.purpose,
                    estimatedPrice: item.estimated_price,
                    supplier: item.supplier || '',
                    manufacturer: item.manufacturer || ''
                }));
                setItems(mappedItems);
            } else {
                setItems([{
                    id: data.id,
                    name: data.item_name,
                    quantity: data.quantity,
                    unit: data.unit,
                    purpose: data.purpose,
                    estimatedPrice: data.estimated_price,
                    supplier: data.supplier || '',
                    manufacturer: data.manufacturer || ''
                }]);
            }

            // Populate Attachments
            if (data.attachments && Array.isArray(data.attachments)) {
                const mappedFiles: UploadFile[] = data.attachments.map((att: any, index: number) => ({
                    uid: `-${index}`,
                    name: att.name,
                    status: 'done',
                    url: att.url,
                    type: att.type
                }));
                setFileList(mappedFiles);
            }

        } catch (error) {
            console.error('Error fetching order:', error);
            message.error('Không thể tải thông tin đơn hàng');
            navigate('/orders/list');
        } finally {
            setLoading(false);
        }
    };


    const handleAddItem = () => {
        const newItem: OrderItem = {
            id: Date.now(), // Temp ID for new items
            name: '',
            quantity: 1,
            unit: 'Cái',
            purpose: '',
            estimatedPrice: 0,
            supplier: '',
            manufacturer: ''
        };
        setItems([...items, newItem]);
    };

    const handleDeleteItem = (id: number | string) => {
        setItems(items.filter(item => item.id !== id));
    };

    const handleItemChange = (id: number | string, field: keyof OrderItem, value: any) => {
        setItems(items.map(item => item.id === id ? { ...item, [field]: value } : item));
    };

    const showSuccessModal = () => {
        Modal.success({
            title: orderId ? 'Cập nhật đơn hàng thành công! 🎉' : 'Tạo phiếu yêu cầu thành công! 🎉',
            content: (
                <div className="py-2">
                    <p>Yêu cầu mua sắm của bạn đã được {orderId ? 'cập nhật' : 'gửi'} lên hệ thống.</p>
                    <p className="text-slate-500 text-xs mt-1">Bạn có thể theo dõi tiến độ tại trang Danh sách đơn hàng.</p>
                </div>
            ),
            okText: 'Về danh sách PO',
            cancelText: 'Tạo thêm phiếu khác',
            okButtonProps: { className: 'bg-teal-600 hover:bg-teal-700' },
            onOk: () => navigate('/orders/list'),
            maskClosable: false,
            centered: true,
            width: 450,
        });
    };

    // File Upload Handler
    const handleUploadChange = ({ fileList: newFileList }: any) => {
        setFileList(newFileList); // Keep status sync
    };

    const beforeUpload = () => {
        return false; // Prevent auto upload
    };

    const saveOrder = async (status: 'pending' | 'draft') => {

        if (status === 'pending') {
            if (!title || !department || !dueDate) {
                message.error('Vui lòng điền đầy đủ thông tin chung!');
                return;
            }
            if (items.length === 0) {
                message.error('Vui lòng thêm ít nhất một vật tư!');
                return;
            }
            const invalidItems = items.some(i => !i.name || i.quantity <= 0);
            if (invalidItems) {
                message.error('Vui lòng kiểm tra lại thông tin vật tư (Tên, Số lượng)!');
                return;
            }
        } else {
            if (!title) {
                message.error('Vui lòng nhập Tiêu đề để lưu nháp!');
                return;
            }
        }

        try {
            setSubmitting(true);

            // 0. Process Attachments
            // Separate existing (already uploaded) vs new files
            const currentAttachments: { name: string; url: string; type: string }[] = [];

            for (const file of fileList) {
                // If it has a url, it's already uploaded
                if (file.url) {
                    currentAttachments.push({
                        name: file.name,
                        url: file.url,
                        type: file.type || 'application/octet-stream' // fallback
                    });
                } else {
                    // New file needs upload
                    const originFileObj = file.originFileObj as File;
                    if (!originFileObj) continue;

                    const fileExt = originFileObj.name.split('.').pop();
                    const fileName = `${dayjs().valueOf()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
                    const filePath = `orders/${fileName}`;

                    const { error: uploadError } = await supabase.storage
                        .from('attachments')
                        .upload(filePath, originFileObj);

                    if (uploadError) {
                        console.error('Upload error:', uploadError);
                        message.warning(`Không thể tải lên file ${originFileObj.name}`);
                        continue;
                    }
                    const { data: { publicUrl } } = supabase.storage
                        .from('attachments')
                        .getPublicUrl(filePath);

                    currentAttachments.push({
                        name: originFileObj.name,
                        url: publicUrl,
                        type: originFileObj.type
                    });
                }
            }

            // 1. Get user ID
            const { data: userData } = await supabase.from('users').select('id').limit(1).single();
            const requesterId = userData?.id;

            // 2. Upsert Items
            // If editing (orderId exists), we need to update existing rows and insert new ones.
            // Since our DB is flat rows, an "Order" is conceptually a group of rows sharing a request_code.
            // Simplification: If editing, DELETE OLD rows for this PO group and RE-INSERT everything? 
            // - Pros: Cleanest for sync.
            // - Cons: Changes IDs.
            // Better: If orderId passed, we assume we are updating THAT specific row (flat). 
            // BUT wait, UI allows multiple items. 
            // Let's assume for this "Draft -> Submit" flow, users might have 1 or more items.
            // Strategy: 
            // If Editing: We need the request_code to find all siblings.
            // To keep it simple for this Milestone: 
            // We will Iterate items. If item.id is a real DB ID, update it. If not, insert it.
            // Any items removed from UI need to be deleted from DB (missing from this list).

            // NOTE: This flat-table architecture makes multi-item editing tricky. 
            // Let's assume we grabbed all related items by `request_code` in fetchOrderData.
            // We'll reuse the `request_code` from the first item found or generate new.

            let poCode = '';
            if (orderId) {
                // Get existing code
                const { data: existing } = await supabase.from('purchase_requests').select('request_code').eq('id', orderId).single();
                poCode = existing?.request_code;
            }

            if (!poCode) {
                // Generate unique request code using timestamp + random suffix to avoid collisions
                const timestamp = dayjs().format('YYMMDDHHmmss');
                const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
                poCode = `PO-${timestamp}-${randomSuffix}`;
            }

            // Prepare upsert payload
            const upsertPromises = items.map((item) => {
                const payload = {
                    request_code: poCode,
                    requester_id: requesterId,
                    item_name: item.name || '(Chưa nhập tên)',
                    quantity: item.quantity || 0,
                    unit: item.unit || 'Cái',
                    approval_status: status,
                    delivery_status: 'processing',
                    title: title,
                    department: department || '',
                    expected_date: dueDate ? dueDate.toISOString() : null, // Mapped from due_date
                    purpose: item.purpose || '',
                    notes: note,
                    priority: priority,
                    estimated_price: item.estimatedPrice || 0,
                    supplier: item.supplier || '',
                    manufacturer: item.manufacturer || '',
                    attachments: currentAttachments,
                    // Multi-level approval fields
                    approver_level1_id: approverLevel1,
                    approver_level2_id: approverLevel2,
                    approval_level1_status: 'pending',
                    approval_level2_status: 'pending'
                };

                // If item.id is a big number > 10000000 it's likely Date.now() temp ID. 
                // DB IDs act as serial 1,2,3... 
                // Heuristic: If ID < 2000000000 (postgres integer max) and looks "small", treat as DB ID?
                // Better: Store a separate 'isNew' flag or just attempt UPSERT with ID if it exists?
                // Supabase upsert: needs ID to match.

                // Debug payload
                console.log('Submitting payload:', payload);

                // Check if ID is a valid UUID (string with hyphens)
                // New items use numeric timestamp IDs (e.g. 1700...), existing items use UUID strings
                const isUUID = typeof item.id === 'string' && item.id.length > 20 && item.id.includes('-');

                if (isUUID) {
                    // Update existing item
                    return supabase.from('purchase_requests').update(payload).eq('id', item.id);
                } else {
                    // Insert new item (remove temporary ID)
                    return supabase.from('purchase_requests').insert(payload);
                }
            });

            const results = await Promise.all(upsertPromises);

            // Check for errors in results
            const errors = results.filter(r => r.error).map(r => r.error);
            if (errors.length > 0) {
                console.error('Supabase errors:', errors);
                throw new Error('Lỗi khi lưu dữ liệu: ' + errors[0]?.message + ' (' + errors[0]?.details + ')');
            }

            if (status === 'pending') {
                showSuccessModal();
            } else {
                message.success('Đã lưu nháp thành công!');
                navigate('/orders/list');
            }

        } catch (error: any) {
            console.error('Submit Error:', error);
            message.error('Có lỗi xảy ra: ' + (error.message || 'Không thể lưu'));
        } finally {
            setSubmitting(false);
        }
    };

    const handleSubmit = () => saveOrder('pending');
    const handleDraft = () => saveOrder('draft');

    return (
        <div className="flex-1 overflow-y-auto bg-slate-50 p-4 md:p-8 custom-scrollbar">
            <div className="max-w-5xl mx-auto space-y-6">

                {/* Header */}
                <div className="bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-600 rounded-b-2xl -mx-4 -mt-4 p-6 md:-mx-6 md:-mt-6 text-white shadow-lg shadow-blue-600/15 mb-6 sticky top-0 z-30">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-start gap-4">
                            <button
                                onClick={() => navigate('/orders/list')}
                                className="bg-white/20 backdrop-blur p-2 rounded-lg text-white hover:bg-white/30 transition-all"
                            >
                                <span className="material-symbols-outlined">arrow_back</span>
                            </button>
                            <div>
                                <div className="flex items-center gap-2 text-blue-100 text-sm mb-1">
                                    <span className="material-symbols-outlined text-sm">home</span>
                                    <span>/</span>
                                    <span>Mua sắm</span>
                                    <span>/</span>
                                    <span className="text-white font-medium">Tạo phiếu yêu cầu</span>
                                </div>
                                <h1 className="text-2xl font-bold text-white">Tạo Phiếu Yêu cầu Mua sắm Mới</h1>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <button
                                onClick={handleDraft}
                                disabled={submitting}
                                className="px-4 py-2 rounded-lg border border-white/30 bg-white/10 backdrop-blur text-white font-bold text-sm hover:bg-white/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                Lưu nháp
                            </button>
                            <button
                                onClick={handleSubmit}
                                disabled={submitting}
                                className={`px-6 py-2 rounded-lg bg-white text-blue-600 font-bold text-sm shadow-md hover:bg-blue-50 transition-all ${submitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                            >
                                {submitting ? 'Đang gửi...' : 'Gửi yêu cầu'}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Section 01: General Info */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                        <h2 className="text-lg font-bold text-primary flex items-center gap-2">
                            <span className="text-2xl font-display opacity-50">01</span> Thông tin chung
                        </h2>
                    </div>
                    <div className="p-6 grid grid-cols-1 md:grid-cols-4 gap-6">
                        <div className="col-span-1 md:col-span-2 space-y-2">
                            <label className="text-sm font-bold text-slate-700">Tiêu đề yêu cầu <span className="text-red-500">*</span></label>
                            <input
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="Ví dụ: Mua linh kiện thay thế máy CNC"
                                className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all placeholder:text-slate-400 text-sm"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-slate-700">Mã phòng ban <span className="text-red-500">*</span></label>
                            <Select
                                className="w-full h-[42px]"
                                placeholder="Chọn phòng ban"
                                options={[
                                    { value: 'PROD', label: 'Phòng Sản xuất' },
                                    { value: 'MAINT', label: 'Phòng Bảo trì' },
                                    { value: 'PURCH', label: 'Phỏng Mua hàng' },
                                ]}
                                onChange={setDepartment}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-slate-700">Ngày cần hàng <span className="text-red-500">*</span></label>
                            <DatePicker
                                className="w-full h-[42px]"
                                placeholder="mm/dd/yyyy"
                                locale={locale}
                                format="DD/MM/YYYY"
                                onChange={setDueDate}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-slate-700">Mức độ ưu tiên</label>
                            <Select
                                className="w-full h-[42px]"
                                value={priority}
                                onChange={setPriority}
                                options={[
                                    { value: 'low', label: '🟢 Thấp' },
                                    { value: 'medium', label: '🟡 Trung bình' },
                                    { value: 'high', label: '🔴 Cao' },
                                ]}
                            />
                        </div>
                    </div>
                </div>

                {/* Section 02: Approver Selection - NEW */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                        <h2 className="text-lg font-bold text-primary flex items-center gap-2">
                            <span className="text-2xl font-display opacity-50">02</span> Người phê duyệt
                        </h2>
                    </div>
                    <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                                <span className="material-symbols-outlined text-amber-500">verified</span>
                                Người duyệt Cấp 1 <span className="text-red-500">*</span>
                                <span className="text-xs text-slate-400 font-normal">(VD: Trưởng phòng)</span>
                            </label>
                            <Select
                                showSearch
                                className="w-full h-[42px]"
                                placeholder="Tìm và chọn người duyệt Cấp 1"
                                value={approverLevel1}
                                onChange={setApproverLevel1}
                                optionFilterProp="label"
                                filterOption={(input, option) =>
                                    (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                                }
                                options={usersList.map(u => ({
                                    value: u.id,
                                    label: `${u.name} (${u.role === 'admin' ? 'Quản trị' : u.role === 'manager' ? 'Quản lý' : u.role === 'purchaser' ? 'Mua hàng' : 'Nhân viên'})`
                                }))}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                                <span className="material-symbols-outlined text-green-500">workspace_premium</span>
                                Người duyệt Cấp 2 <span className="text-red-500">*</span>
                                <span className="text-xs text-slate-400 font-normal">(VD: Giám đốc)</span>
                            </label>
                            <Select
                                showSearch
                                className="w-full h-[42px]"
                                placeholder="Tìm và chọn người duyệt Cấp 2"
                                value={approverLevel2}
                                onChange={setApproverLevel2}
                                optionFilterProp="label"
                                filterOption={(input, option) =>
                                    (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                                }
                                options={usersList.map(u => ({
                                    value: u.id,
                                    label: `${u.name} (${u.role === 'admin' ? 'Quản trị' : u.role === 'manager' ? 'Quản lý' : u.role === 'purchaser' ? 'Mua hàng' : 'Nhân viên'})`
                                }))}
                            />
                        </div>
                    </div>
                </div>

                {/* Section 02: Item List */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                        <h2 className="text-lg font-bold text-primary flex items-center gap-2">
                            <span className="text-2xl font-display opacity-50">02</span> Danh sách vật tư/linh kiện
                        </h2>
                        <button
                            onClick={handleAddItem}
                            className="flex items-center gap-1 text-primary hover:text-primary-dark font-bold text-sm"
                        >
                            <span className="material-symbols-outlined text-lg">add_circle</span>
                            Thêm dòng mới
                        </button>
                    </div>
                    <div className="p-0 overflow-x-auto">
                        <table className="w-full text-left min-w-[900px]">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-100 text-xs font-bold text-primary uppercase tracking-wider">
                                    <th className="px-4 py-3 w-[20%]">Tên vật tư/Linh kiện</th>
                                    <th className="px-4 py-3 w-[8%] text-center">SL</th>
                                    <th className="px-4 py-3 w-[8%]">ĐV</th>
                                    <th className="px-4 py-3 w-[12%] text-right">Giá dự kiến</th>
                                    <th className="px-4 py-3 w-[15%]">Nhà cung cấp</th>
                                    <th className="px-4 py-3 w-[15%]">Nhà sản xuất</th>
                                    <th className="px-4 py-3 w-[17%]">Mục đích sử dụng</th>
                                    <th className="px-4 py-3 w-[5%]"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {items.map((item) => (
                                    <tr key={item.id} className="group hover:bg-slate-50 transition-colors">
                                        <td className="px-4 py-3">
                                            <input
                                                type="text"
                                                value={item.name}
                                                onChange={(e) => handleItemChange(item.id, 'name', e.target.value)}
                                                className="w-full bg-transparent border-none focus:ring-0 p-0 font-medium text-slate-700 placeholder:text-slate-400 text-sm"
                                                placeholder="Nhập tên vật tư..."
                                            />
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            <input
                                                type="number"
                                                value={item.quantity}
                                                onChange={(e) => handleItemChange(item.id, 'quantity', parseInt(e.target.value))}
                                                className="w-16 text-center bg-slate-50 border border-slate-200 rounded px-2 py-1 focus:ring-2 focus:ring-primary outline-none font-bold text-slate-700 text-sm"
                                            />
                                        </td>
                                        <td className="px-4 py-3">
                                            <input
                                                type="text"
                                                value={item.unit}
                                                onChange={(e) => handleItemChange(item.id, 'unit', e.target.value)}
                                                className="w-full bg-transparent border-none focus:ring-0 p-0 text-slate-600 text-sm"
                                            />
                                        </td>
                                        <td className="px-4 py-3">
                                            <InputNumber
                                                value={item.estimatedPrice}
                                                onChange={(value) => handleItemChange(item.id, 'estimatedPrice', value)}
                                                className="w-full"
                                                size="small"
                                                formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                                                parser={(value) => value?.replace(/,/g, '') as unknown as number}
                                                placeholder="0"
                                            />
                                        </td>
                                        <td className="px-4 py-3">
                                            <input
                                                type="text"
                                                value={item.supplier || ''}
                                                onChange={(e) => handleItemChange(item.id, 'supplier', e.target.value)}
                                                className="w-full bg-transparent border-none focus:ring-0 p-0 text-slate-600 text-sm"
                                                placeholder="Nhà cung cấp..."
                                            />
                                        </td>
                                        <td className="px-4 py-3">
                                            <input
                                                type="text"
                                                value={item.manufacturer || ''}
                                                onChange={(e) => handleItemChange(item.id, 'manufacturer', e.target.value)}
                                                className="w-full bg-transparent border-none focus:ring-0 p-0 text-slate-600 text-sm"
                                                placeholder="Nhà sản xuất..."
                                            />
                                        </td>
                                        <td className="px-4 py-3">
                                            <input
                                                type="text"
                                                value={item.purpose}
                                                onChange={(e) => handleItemChange(item.id, 'purpose', e.target.value)}
                                                className="w-full bg-transparent border-none focus:ring-0 p-0 text-slate-600 text-sm"
                                                placeholder="Mục đích..."
                                            />
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <button
                                                onClick={() => handleDeleteItem(item.id)}
                                                className="p-1 text-red-400 hover:text-red-500 hover:bg-red-50 rounded transition-all opacity-0 group-hover:opacity-100"
                                            >
                                                <span className="material-symbols-outlined text-lg">delete</span>
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {items.length === 0 && (
                            <div className="p-8 text-center text-slate-400 italic">
                                Chưa có vật tư nào. Nhấn "Thêm dòng mới" để bắt đầu.
                            </div>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Section 03: Attachments */}
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col h-full">
                        <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                            <h2 className="text-lg font-bold text-primary flex items-center gap-2">
                                <span className="text-2xl font-display opacity-50">03</span> Đính kèm & Ghi chú
                            </h2>
                        </div>
                        <div className="p-6 flex-1 flex flex-col gap-6">

                            <Upload.Dragger
                                name="files"
                                multiple
                                fileList={fileList}
                                onChange={handleUploadChange}
                                beforeUpload={beforeUpload}
                                onRemove={(file) => {
                                    setFileList(fileList.filter(f => f.uid !== file.uid));
                                }}
                                className="group"
                            >
                                <div className="p-4">
                                    <div className="w-12 h-12 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
                                        <span className="material-symbols-outlined">cloud_upload</span>
                                    </div>
                                    <h3 className="font-bold text-slate-700">Tải lên báo giá hoặc hình ảnh</h3>
                                    <p className="text-xs text-slate-400 mt-1">Kéo thả file vào đây hoặc nhấp để chọn</p>
                                </div>
                            </Upload.Dragger>

                            <div className="space-y-2 flex-1 flex flex-col">
                                <label className="text-sm font-bold text-slate-700">Ghi chú bổ sung</label>
                                <textarea
                                    value={note}
                                    onChange={(e) => setNote(e.target.value)}
                                    className="w-full flex-1 min-h-[100px] px-4 py-3 rounded-lg border border-slate-300 focus:ring-2 focus:ring-primary outline-none resize-none text-sm placeholder:text-slate-400"
                                    placeholder="Nhập thêm các yêu cầu kỹ thuật đặc biệt hoặc lưu ý khác..."
                                ></textarea>
                            </div>
                        </div>
                    </div>

                    {/* Section 04: Approval Process */}
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col h-full">
                        <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                            <h2 className="text-lg font-bold text-primary flex items-center gap-2">
                                <span className="text-2xl font-display opacity-50">04</span> Quy trình phê duyệt
                            </h2>
                        </div>
                        <div className="p-8 flex-1">
                            <div className="relative pl-8 space-y-8 before:absolute before:left-[19px] before:top-2 before:bottom-2 before:w-[2px] before:bg-slate-100">
                                {/* Step 1: Active */}
                                <div className="relative">
                                    <div className="absolute -left-[43px] top-0 w-10 h-10 rounded-full bg-primary shadow-lg shadow-primary/30 flex items-center justify-center text-white z-10">
                                        <span className="material-symbols-outlined">person</span>
                                    </div>
                                    <div className="bg-primary/5 rounded-lg p-3 ml-4 border border-primary/10">
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <h4 className="font-bold text-slate-900">Quản lý trực tiếp</h4>
                                                <p className="text-xs text-primary mt-0.5 font-medium">Phê duyệt cấp 1</p>
                                            </div>
                                            <span className="text-[10px] font-bold bg-slate-200 text-slate-600 px-2 py-1 rounded uppercase">Tiếp theo</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Step 2: Inactive */}
                                <div className="relative opacity-50">
                                    <div className="absolute -left-[43px] top-0 w-10 h-10 rounded-full bg-slate-100 border-2 border-slate-200 flex items-center justify-center text-slate-400 z-10">
                                        <span className="material-symbols-outlined">verified_user</span>
                                    </div>
                                    <div className="ml-4 pt-1">
                                        <h4 className="font-bold text-slate-900">Giám đốc sản xuất</h4>
                                        <p className="text-xs text-slate-500 mt-0.5">Phê duyệt cấp 2</p>
                                    </div>
                                </div>

                                {/* Step 3: Inactive */}
                                <div className="relative opacity-50">
                                    <div className="absolute -left-[43px] top-0 w-10 h-10 rounded-full bg-slate-100 border-2 border-slate-200 flex items-center justify-center text-slate-400 z-10">
                                        <span className="material-symbols-outlined">shopping_basket</span>
                                    </div>
                                    <div className="ml-4 pt-1">
                                        <h4 className="font-bold text-slate-900">Bộ phận Mua hàng</h4>
                                        <p className="text-xs text-slate-500 mt-0.5">Thực hiện đặt hàng</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
};

export default CreateOrder;
