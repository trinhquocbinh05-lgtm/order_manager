import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';


interface DashboardStats {
    pendingOrders: number;
    repairingCount: number;
    overdueMaintenance: number;
}

interface IssueLog {
    name: string;
    count: number;
    width: string;
}




interface MaintenanceRequest {
    id: string; // request_code
    asset: string;
    issue: string; // issue_description
    priority: string;
    status: string;
}

const Dashboard: React.FC = () => {
    const [stats, setStats] = useState<DashboardStats>({
        pendingOrders: 0,
        repairingCount: 0,
        overdueMaintenance: 0
    });
    const [topIssues, setTopIssues] = useState<IssueLog[]>([]);
    const [urgentRequests, setUrgentRequests] = useState<MaintenanceRequest[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchDashboardData();
    }, []);

    const fetchDashboardData = async () => {
        try {
            setLoading(true);

            // 1. Fetch Pending Orders Count
            const { count: pendingOrders } = await supabase
                .from('purchase_requests')
                .select('*', { count: 'exact', head: true })
                .eq('approval_status', 'pending');

            // 2. Fetch Repairing Count (Maintenance Requests in progress)
            const { count: repairingCount } = await supabase
                .from('maintenance_requests')
                .select('*', { count: 'exact', head: true })
                .in('status', ['in_progress', 'open']);
            // Assuming 'open' also counts as needing attention, or just 'in_progress'

            // 3. Fetch Overdue Maintenance
            const { count: overdueMaintenance } = await supabase
                .from('maintenance_requests')
                .select('*', { count: 'exact', head: true })
                .eq('status', 'overdue');

            setStats({
                pendingOrders: pendingOrders || 0,
                repairingCount: repairingCount || 0,
                overdueMaintenance: overdueMaintenance || 0
            });

            // 4. Fetch/Calculate Top Issues (From Maintenance Requests)
            // Fetch maintenance requests from last 30 days
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

            const { data: recentRequests } = await supabase
                .from('maintenance_requests')
                .select(`
                    id,
                    assets (
                        name
                    )
                `)
                .gte('created_at', thirtyDaysAgo.toISOString());

            if (recentRequests) {
                // Aggregate counts by asset name
                const issueCounts: Record<string, number> = {};
                recentRequests.forEach((req: any) => {
                    const assetName = req.assets?.name || 'Unknown Asset';
                    issueCounts[assetName] = (issueCounts[assetName] || 0) + 1;
                });

                // Convert to array and sort
                const sortedIssues = Object.entries(issueCounts)
                    .map(([name, count]) => ({ name, count }))
                    .sort((a, b) => b.count - a.count)
                    .slice(0, 5);

                const maxCount = Math.max(...sortedIssues.map(i => i.count), 1); // Avoid div by 0

                const mappedIssues = sortedIssues.map(i => ({
                    name: i.name,
                    count: i.count,
                    width: `${Math.round((i.count / maxCount) * 100)}%`
                }));

                setTopIssues(mappedIssues);
            }

            // 5. Fetch Urgent/Recent Maintenance Requests
            const { data: requestsData } = await supabase
                .from('maintenance_requests')
                .select(`
                    request_code,
                    issue_description,
                    priority,
                    status,
                    assets (
                        name
                    )
                `)
                .order('created_at', { ascending: false })
                .limit(5);

            if (requestsData) {
                const mappedRequests = requestsData.map((item: any) => ({
                    id: item.request_code,
                    asset: item.assets?.name || 'Unknown Asset',
                    issue: item.issue_description,
                    priority: item.priority,
                    status: item.status
                }));
                setUrgentRequests(mappedRequests);
            }

        } catch (error) {
            console.error('Error fetching dashboard data:', error);
        } finally {
            setLoading(false);
        }
    };

    const getPriorityColor = (priority: string) => {
        switch (priority.toLowerCase()) {
            case 'critical':
            case 'nghiêm trọng': return { bg: 'bg-red-100 text-red-700', dot: 'bg-red-600' };
            case 'high':
            case 'cao': return { bg: 'bg-orange-100 text-orange-700', dot: 'bg-orange-600' };
            case 'medium':
            case 'trung bình': return { bg: 'bg-yellow-100 text-yellow-700', dot: 'bg-yellow-600' };
            default: return { bg: 'bg-blue-100 text-blue-700', dot: 'bg-blue-600' };
        }
    };

    const getPriorityLabel = (priority: string) => {
        const map: Record<string, string> = {
            'critical': 'Nghiêm trọng',
            'high': 'Cao',
            'medium': 'Trung bình',
            'low': 'Thấp'
        };
        return map[priority.toLowerCase()] || priority;
    };

    return (
        <div className="p-4 md:p-6 fade-in min-h-screen bg-gray-50/50">
            <div className="max-w-[1400px] mx-auto flex flex-col gap-6">

                {/* Header Section */}
                <div className="bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-600 rounded-b-2xl -mx-4 -mt-4 p-6 md:-mx-6 md:-mt-6 mb-6 text-white shadow-lg shadow-blue-600/15 sticky top-0 z-30">
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                        <div>
                            <h2 className="text-3xl font-extrabold text-white tracking-tight">Tổng quan vận hành</h2>
                            <p className="text-blue-100 mt-1 font-medium">Tổng quan hiệu suất nhà máy & nhiệm vụ khẩn cấp (Realbox)</p>
                        </div>
                        <div className="flex gap-3">
                            <button onClick={fetchDashboardData} disabled={loading} className="flex items-center gap-2 px-4 py-2.5 bg-white/20 backdrop-blur border border-white/40 rounded-lg text-white text-sm font-semibold hover:bg-white/30 hover:border-white/60 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed">
                                <span className={`material-symbols-outlined text-lg ${loading ? 'animate-spin' : ''}`}>refresh</span>
                                <span>{loading ? 'Đang tải...' : 'Làm mới'}</span>
                            </button>
                            <button className="flex items-center gap-2 px-5 py-2.5 bg-white rounded-lg text-blue-700 text-sm font-bold shadow-lg shadow-blue-900/20 hover:shadow-xl hover:shadow-blue-900/30 hover:scale-105 hover:bg-blue-50 transition-all duration-200">
                                <span className="material-symbols-outlined text-lg">download</span>
                                <span>Xuất báo cáo</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 stagger-children">
                    {/* Stat Card 1 */}
                    <div className="bg-surface-light p-5 rounded-2xl border border-border-light shadow-sm flex flex-col justify-between group hover:border-blue-200 transition-all duration-300 card-hover">
                        <div className="flex items-start justify-between">
                            <div>
                                <p className="text-sm font-medium text-text-secondary">Đơn hàng chờ xử lý</p>
                                <h3 className="text-3xl font-bold text-text-primary mt-1">{stats.pendingOrders}</h3>
                            </div>
                            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                                <span className="material-symbols-outlined">pending_actions</span>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 mt-4">
                            <span className="flex items-center text-xs font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                                <span className="material-symbols-outlined text-sm mr-0.5">trending_up</span> 2%
                            </span>
                            <span className="text-xs text-text-secondary font-medium">so với tuần trước</span>
                        </div>
                    </div>

                    {/* Stat Card 2 */}
                    <div className="bg-surface-light p-5 rounded-2xl border border-border-light shadow-sm flex flex-col justify-between group hover:border-blue-200 transition-all duration-300 card-hover">
                        <div className="flex items-start justify-between">
                            <div>
                                <p className="text-sm font-medium text-text-secondary">Đang sửa chữa</p>
                                <h3 className="text-3xl font-bold text-text-primary mt-1">{stats.repairingCount}</h3>
                            </div>
                            <div className="p-2 bg-primary/10 text-primary rounded-lg">
                                <span className="material-symbols-outlined">handyman</span>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 mt-4">
                            <span className="flex items-center text-xs font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                                <span className="material-symbols-outlined text-sm mr-0.5">trending_down</span> 5%
                            </span>
                            <span className="text-xs text-text-secondary font-medium">giảm thời gian ngừng</span>
                        </div>
                    </div>

                    {/* Stat Card 3 */}
                    <div className="bg-surface-light p-5 rounded-2xl border border-border-light shadow-sm flex flex-col justify-between group hover:border-amber-200 transition-all duration-300 card-hover relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-16 h-16 bg-amber-500/10 rounded-bl-full -mr-8 -mt-8"></div>
                        <div className="flex items-start justify-between relative z-10">
                            <div>
                                <p className="text-sm font-medium text-text-secondary">Bảo trì quá hạn</p>
                                <h3 className="text-3xl font-bold text-text-primary mt-1">{stats.overdueMaintenance}</h3>
                            </div>
                            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
                                <span className="material-symbols-outlined">warning</span>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 mt-4 relative z-10">
                            <span className="flex items-center text-xs font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded">
                                <span className="material-symbols-outlined text-sm mr-0.5">priority_high</span> +1
                            </span>
                            <span className="text-xs text-text-secondary font-medium">hạng mục quan trọng</span>
                        </div>
                    </div>
                </div>

                {/* Content Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Top Issues Column */}
                    <div className="lg:col-span-1 bg-surface-light border border-border-light rounded-2xl shadow-sm p-6 flex flex-col card-hover">
                        <div className="mb-6">
                            <h3 className="font-bold text-lg text-text-primary">Thiết bị hay gặp sự cố</h3>
                            <p className="text-sm text-text-secondary font-medium">Sự cố trong 30 ngày qua</p>
                        </div>
                        <div className="flex-1 flex flex-col justify-center gap-5">
                            {topIssues.length > 0 ? topIssues.map((item, idx) => (
                                <div key={idx}>
                                    <div className="flex justify-between items-end mb-1">
                                        <span className="text-xs font-bold text-slate-700">{item.name}</span>
                                        <span className="text-xs font-mono font-bold text-primary">{item.count}</span>
                                    </div>
                                    <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                                        <div
                                            className="bg-gradient-to-r from-blue-500 to-indigo-500 h-2.5 rounded-full transition-all duration-500"
                                            style={{ width: item.width, opacity: 1 - (idx * 0.15) }}
                                        ></div>
                                    </div>
                                </div>
                            )) : (
                                <p className="text-sm text-slate-400 text-center italic">Chưa có dữ liệu sự cố.</p>
                            )}
                        </div>
                        <div className="mt-6 pt-4 border-t border-border-light flex items-center gap-2">
                            <span className="material-symbols-outlined text-slate-400 text-sm">info</span>
                            <span className="text-xs text-text-secondary">Tổng cộng {topIssues.reduce((a, b) => a + b.count, 0)} sự cố được ghi nhận.</span>
                        </div>
                    </div>

                    {/* Urgent Requests Table Column */}
                    <div className="lg:col-span-2 bg-surface-light border border-border-light rounded-2xl shadow-sm flex flex-col overflow-hidden card-hover">
                        <div className="p-6 border-b border-border-light flex flex-wrap justify-between items-center gap-4">
                            <div>
                                <h3 className="font-bold text-lg text-text-primary">Yêu cầu sửa chữa khẩn cấp</h3>
                                <p className="text-sm text-text-secondary font-medium">Nhiệm vụ bảo trì ưu tiên</p>
                            </div>
                            <div className="flex gap-2">
                                <div className="relative">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 material-symbols-outlined text-lg">search</span>
                                    <input
                                        className="pl-9 pr-4 py-1.5 text-sm bg-slate-50 border-none rounded-lg focus:ring-1 focus:ring-primary w-40 text-slate-700 font-medium placeholder:text-slate-400"
                                        placeholder="Tìm mã..."
                                        type="text"
                                    />
                                </div>
                                <button className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors">
                                    <span className="material-symbols-outlined">filter_list</span>
                                </button>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm whitespace-nowrap">
                                <thead className="bg-slate-50 text-text-secondary font-bold text-xs uppercase border-b border-border-light">
                                    <tr>
                                        <th className="px-6 py-4">Mã yêu cầu</th>
                                        <th className="px-6 py-4">Thiết bị</th>
                                        <th className="px-6 py-4">Vấn đề</th>
                                        <th className="px-6 py-4">Mức độ ưu tiên</th>
                                        <th className="px-6 py-4 text-right">Hành động</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border-light">
                                    {urgentRequests.length > 0 ? urgentRequests.map((row, idx) => {
                                        const { bg, dot } = getPriorityColor(row.priority);
                                        return (
                                            <tr key={idx} className="hover:bg-slate-50 transition-colors">
                                                <td className="px-6 py-4 font-mono text-slate-500 text-xs font-medium">{row.id}</td>
                                                <td className="px-6 py-4 font-bold text-text-primary">{row.asset}</td>
                                                <td className="px-6 py-4 text-slate-600 font-medium">{row.issue}</td>
                                                <td className="px-6 py-4">
                                                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${bg}`}>
                                                        <span className={`w-1.5 h-1.5 rounded-full ${dot}`}></span> {getPriorityLabel(row.priority)}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <button className="text-primary hover:text-primary-dark font-bold text-xs uppercase tracking-wide">Xem</button>
                                                </td>
                                            </tr>
                                        );
                                    }) : (
                                        <tr>
                                            <td colSpan={5} className="px-6 py-8 text-center text-slate-400 italic">
                                                Hiện không có yêu cầu sửa chữa nào.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="p-4 border-t border-border-light flex items-center justify-between bg-slate-50">
                            <span className="text-xs text-text-secondary font-medium">Hiển thị {urgentRequests.length} yêu cầu</span>
                            <div className="flex gap-1">
                                <button className="p-1 rounded hover:bg-slate-200 text-slate-500 disabled:opacity-50">
                                    <span className="material-symbols-outlined text-lg">chevron_left</span>
                                </button>
                                <button className="p-1 rounded hover:bg-slate-200 text-slate-500">
                                    <span className="material-symbols-outlined text-lg">chevron_right</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
