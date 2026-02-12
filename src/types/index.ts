// User types
export interface User {
    id: string;
    email: string;
    full_name: string;
    employee_id: string;
    role_id: string;
    department: string;
    avatar_url?: string;
    created_at: string;
}

export interface Role {
    id: string;
    name: string;
    permissions: string[];
}

export type UserRole = 'admin' | 'manager' | 'operator' | 'purchaser' | 'maintenance';

// Purchase Request types
export type PurchaseRequestStatus =
    | 'draft'
    | 'pending_approval'
    | 'approved'
    | 'rejected'
    | 'ordered'
    | 'arrived'
    | 'completed';

export type Priority = 'high' | 'medium' | 'low';

export interface PurchaseRequest {
    id: string;
    request_code: string;
    requester_id: string;
    requester?: User;
    item_name: string;
    quantity: number;
    unit: string;
    description?: string;
    priority: Priority;
    status: PurchaseRequestStatus;
    estimated_price?: number;
    actual_price?: number;
    supplier?: string;
    created_at: string;
    updated_at: string;
}

// Asset types
export type AssetStatus = 'active' | 'maintenance' | 'broken' | 'retired';

export interface Asset {
    id: string;
    asset_number: string;
    qr_code_url?: string;
    name: string;
    category: string;
    location: string;
    status: AssetStatus;
    purchase_date?: string;
    last_maintenance?: string;
    next_scheduled_maintenance?: string;
    specification?: string;
    created_at: string;
}

// Maintenance Request types
export type MaintenanceRequestStatus =
    | 'pending'
    | 'in_progress'
    | 'completed'
    | 'verified'
    | 'closed';

export interface MaintenanceRequest {
    id: string;
    request_code: string;
    asset_id: string;
    asset?: Asset;
    requester_id: string;
    requester?: User;
    issue_description: string;
    priority: Priority;
    status: MaintenanceRequestStatus;
    assigned_to?: string;
    assigned_user?: User;
    resolution_notes?: string;
    created_at: string;
    completed_at?: string;
}

// Approval types
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface Approval {
    id: string;
    request_type: 'purchase' | 'maintenance';
    request_id: string;
    approver_id: string;
    approver?: User;
    approval_level: number;
    status: ApprovalStatus;
    comments?: string;
    created_at: string;
}

// Notification types
export type NotificationType = 'info' | 'success' | 'warning' | 'error';

export interface Notification {
    id: string;
    user_id: string;
    title: string;
    message: string;
    type: NotificationType;
    is_read: boolean;
    link?: string;
    created_at: string;
}

// Dashboard statistics types
export interface DashboardStats {
    totalOrders: number;
    pendingOrders: number;
    approvedOrders: number;
    totalAssets: number;
    assetsNeedMaintenance: number;
    pendingMaintenanceRequests: number;
}

// Form data types
export interface CreatePurchaseRequestData {
    item_name: string;
    quantity: number;
    unit: string;
    description?: string;
    priority: Priority;
    estimated_price?: number;
}

export interface CreateMaintenanceRequestData {
    asset_id: string;
    issue_description: string;
    priority: Priority;
}

export interface CreateAssetData {
    asset_number: string;
    name: string;
    category: string;
    location: string;
    purchase_date?: string;
    specification?: string;
}

// Table filter and pagination
export interface TableParams {
    page: number;
    pageSize: number;
    search?: string;
    status?: string;
    priority?: string;
    sortField?: string;
    sortOrder?: 'ascend' | 'descend';
}

export interface OrderItem {
    id?: string;
    name: string;
    quantity: number;
    unit: string;
    unit_price: number;
}

export interface Order {
    id: string; // This is the request_code (PO-...)
    dbId?: string; // actual database ID for updates
    title?: string; // Title
    requesterId?: string;
    requester: {
        name: string;
        avatar: string;
        department?: string;
    };
    items: OrderItem[];
    totalAmount: number;
    approvalStatus: string;
    deliveryStatus: string;
    action: string;
    rawDate: string; // for sorting/filtering
    // Additional fields from database
    category?: string;
    description?: string;
    priority?: string;
    estimatedPrice?: number;
    actualPrice?: number;
    supplier?: string;
    expectedDate?: string;
    arrivalDate?: string;
    attachments?: { name: string; url: string; type: string }[];
    // Multi-level approval fields
    approverLevel1Id?: string;
    approverLevel2Id?: string;
    approverLevel1Name?: string;
    approverLevel2Name?: string;
    approvalLevel1Status?: string;
    approvalLevel2Status?: string;
    approvalLevel1Note?: string;
    approvalLevel2Note?: string;
}
