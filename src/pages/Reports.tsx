import React, { useEffect, useState } from 'react';
import { Card, Spin, Row, Col, Tag, Table, Select, Empty } from 'antd';
import {
    PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
    LineChart, Line, ResponsiveContainer
} from 'recharts';
import { supabase } from '@/lib/supabase';
import dayjs from 'dayjs';

// ─── Color Palettes ────────────────────────────────────
const PIE_COLORS = ['#0056b3', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#94a3b8'];
const PRIORITY_COLORS: Record<string, string> = {
    critical: '#ec4899', high: '#ef4444', medium: '#f59e0b', low: '#22c55e',
};

// ─── Formatters ────────────────────────────────────────
const formatCurrency = (value: number) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(value);

const monthLabels: Record<number, string> = {
    1: 'Th1', 2: 'Th2', 3: 'Th3', 4: 'Th4', 5: 'Th5', 6: 'Th6',
    7: 'Th7', 8: 'Th8', 9: 'Th9', 10: 'Th10', 11: 'Th11', 12: 'Th12',
};

// ─── Component ─────────────────────────────────────────
const Reports: React.FC = () => {
    const [loading, setLoading] = useState(true);
    const [year, setYear] = useState(dayjs().year());

    // Stats
    const [totalOrders, setTotalOrders] = useState(0);
    const [totalRequests, setTotalRequests] = useState(0);
    const [totalAssets, setTotalAssets] = useState(0);
    const [totalBudget, setTotalBudget] = useState(0);

    // Chart data
    const [orderByStatus, setOrderByStatus] = useState<{ name: string; value: number }[]>([]);
    const [requestByPriority, setRequestByPriority] = useState<{ name: string; value: number; fill: string }[]>([]);
    const [monthlyTrend, setMonthlyTrend] = useState<{ month: string; orders: number; requests: number }[]>([]);
    const [topAssets, setTopAssets] = useState<any[]>([]);

    useEffect(() => {
        fetchReportData();
    }, [year]);

    const fetchReportData = async () => {
        setLoading(true);
        try {
            // ── 1. Purchase Requests ─────────────────
            const { data: orders } = await supabase
                .from('purchase_requests')
                .select('id, request_code, approval_status, delivery_status, estimated_price, actual_price, created_at, priority');

            const allOrders = orders || [];
            // Deduplicate by request_code for counting "orders"
            const uniqueCodes = new Set(allOrders.map(o => o.request_code));
            setTotalOrders(uniqueCodes.size || allOrders.length);
            setTotalBudget(allOrders.reduce((sum, o) => sum + (o.actual_price || o.estimated_price || 0), 0));

            // Group by approval_status for pie chart
            const statusMap = new Map<string, number>();
            allOrders.forEach(o => {
                const s = o.approval_status || 'unknown';
                statusMap.set(s, (statusMap.get(s) || 0) + 1);
            });
            const statusLabels: Record<string, string> = {
                pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Từ chối', draft: 'Nháp',
            };
            setOrderByStatus(Array.from(statusMap.entries()).map(([k, v]) => ({
                name: statusLabels[k] || k, value: v,
            })));

            // ── 2. Maintenance Requests ──────────────
            const { data: requests } = await supabase
                .from('maintenance_requests')
                .select('id, status, priority, created_at, completed_at');

            const allRequests = requests || [];
            setTotalRequests(allRequests.length);

            // Group by priority for bar chart
            const priorityMap = new Map<string, number>();
            allRequests.forEach(r => {
                const p = r.priority || 'medium';
                priorityMap.set(p, (priorityMap.get(p) || 0) + 1);
            });
            const priorityLabels: Record<string, string> = {
                critical: 'Khẩn cấp', high: 'Cao', medium: 'Trung bình', low: 'Thấp',
            };
            const priorityOrder = ['critical', 'high', 'medium', 'low'];
            setRequestByPriority(
                priorityOrder
                    .filter(p => priorityMap.has(p))
                    .map(p => ({
                        name: priorityLabels[p] || p,
                        value: priorityMap.get(p) || 0,
                        fill: PRIORITY_COLORS[p] || '#94a3b8',
                    }))
            );

            // ── 3. Monthly trend (for selected year) ─
            const trendData: { month: string; orders: number; requests: number }[] = [];
            for (let m = 1; m <= 12; m++) {
                const ordersInMonth = allOrders.filter(o => {
                    const d = dayjs(o.created_at);
                    return d.year() === year && d.month() + 1 === m;
                }).length;
                const requestsInMonth = allRequests.filter(r => {
                    const d = dayjs(r.created_at);
                    return d.year() === year && d.month() + 1 === m;
                }).length;
                trendData.push({
                    month: monthLabels[m],
                    orders: ordersInMonth,
                    requests: requestsInMonth,
                });
            }
            setMonthlyTrend(trendData);

            // ── 4. Assets ────────────────────────────
            const { count: assetCount } = await supabase
                .from('assets')
                .select('*', { count: 'exact', head: true });
            setTotalAssets(assetCount || 0);

            // ── 5. Top failing assets from issue_logs ─
            const { data: issueLogs } = await supabase
                .from('issue_logs')
                .select('*')
                .order('issue_count', { ascending: false })
                .limit(10);
            setTopAssets(issueLogs || []);

        } catch (err) {
            console.error('Error fetching report data:', err);
        } finally {
            setLoading(false);
        }
    };

    // ── Stat Card ────────────────────────────────────
    const StatCard = ({ icon, label, value, color, suffix }: {
        icon: string; label: string; value: string | number; color: string; suffix?: string;
    }) => (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 card-hover">
            <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white`}
                    style={{ background: `linear-gradient(135deg, ${color}, ${color}99)` }}>
                    <span className="material-symbols-outlined text-xl">{icon}</span>
                </div>
                <div>
                    <div className="text-xs text-slate-500 font-medium uppercase tracking-wider">{label}</div>
                    <div className="text-2xl font-extrabold text-slate-800">{value}{suffix && <span className="text-sm font-medium text-slate-400 ml-1">{suffix}</span>}</div>
                </div>
            </div>
        </div>
    );

    // ── Custom Pie Label ─────────────────────────────
    const renderPieLabel = ({ name, percent }: any) => `${name} ${(percent * 100).toFixed(0)}%`;

    // ── Top Assets Table Columns ─────────────────────
    const topAssetsColumns = [
        {
            title: '#',
            dataIndex: 'index',
            key: 'index',
            width: 50,
            render: (_: any, __: any, i: number) => (
                <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${i < 3 ? 'bg-red-100 text-red-600' : 'bg-slate-100 text-slate-500'
                    }`}>{i + 1}</span>
            ),
        },
        {
            title: 'Thiết bị',
            dataIndex: 'asset_name',
            key: 'asset_name',
            render: (text: string) => <span className="font-semibold text-slate-700">{text}</span>,
        },
        {
            title: 'Số lần hư hỏng',
            dataIndex: 'issue_count',
            key: 'issue_count',
            width: 150,
            render: (count: number) => (
                <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-red-500 to-orange-400 rounded-full"
                            style={{ width: `${Math.min((count / (topAssets[0]?.issue_count || 1)) * 100, 100)}%` }} />
                    </div>
                    <Tag color="red" className="!m-0">{count}</Tag>
                </div>
            ),
        },
    ];

    // ── Year options ─────────────────────────────────
    const currentYear = dayjs().year();
    const yearOptions = Array.from({ length: 5 }, (_, i) => ({
        value: currentYear - i,
        label: `Năm ${currentYear - i}`,
    }));

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <Spin size="large" tip="Đang tải báo cáo..." />
            </div>
        );
    }

    return (
        <div className="p-4 md:p-6 fade-in min-h-screen bg-gray-50/50">
            <div className="max-w-[1400px] mx-auto flex flex-col gap-6">

                {/* Header */}
                <div className="bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-600 rounded-b-2xl -mx-4 -mt-4 p-6 md:-mx-6 md:-mt-6 text-white shadow-lg shadow-blue-600/15 sticky top-0 z-30">
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                        <div>
                            <div className="text-blue-200 text-sm mb-1">Trang chủ / Báo cáo</div>
                            <h2 className="text-3xl font-extrabold text-white tracking-tight">Báo cáo & Thống kê</h2>
                            <p className="text-blue-100 mt-1 text-sm">Tổng hợp dữ liệu vận hành nhà máy</p>
                        </div>
                        <div className="flex items-center gap-3">
                            <Select
                                value={year}
                                onChange={setYear}
                                options={yearOptions}
                                className="min-w-[140px]"
                                style={{ minWidth: 140 }}
                            />
                        </div>
                    </div>
                </div>

                {/* Overview Stats */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 stagger-children">
                    <StatCard icon="shopping_cart" label="Tổng đơn hàng" value={totalOrders} color="#0056b3" />
                    <StatCard icon="build" label="Yêu cầu sửa chữa" value={totalRequests} color="#f59e0b" />
                    <StatCard icon="precision_manufacturing" label="Thiết bị" value={totalAssets} color="#10b981" />
                    <StatCard icon="payments" label="Tổng ngân sách" value={formatCurrency(totalBudget)} color="#8b5cf6" />
                </div>

                {/* Charts Row 1: Pie + Bar */}
                <Row gutter={[16, 16]}>
                    <Col xs={24} lg={12}>
                        <Card
                            title={
                                <div className="flex items-center gap-2">
                                    <span className="material-symbols-outlined text-blue-500">donut_large</span>
                                    <span className="font-bold">Đơn hàng theo trạng thái</span>
                                </div>
                            }
                            className="rounded-2xl shadow-sm card-hover"
                            bordered={false}
                        >
                            {orderByStatus.length > 0 ? (
                                <ResponsiveContainer width="100%" height={300}>
                                    <PieChart>
                                        <Pie
                                            data={orderByStatus}
                                            cx="50%"
                                            cy="50%"
                                            labelLine={false}
                                            label={renderPieLabel}
                                            outerRadius={100}
                                            innerRadius={50}
                                            dataKey="value"
                                            strokeWidth={2}
                                        >
                                            {orderByStatus.map((_, index) => (
                                                <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <Tooltip formatter={(val: any) => [`${val} đơn`, '']} />
                                        <Legend />
                                    </PieChart>
                                </ResponsiveContainer>
                            ) : (
                                <Empty description="Chưa có dữ liệu" />
                            )}
                        </Card>
                    </Col>

                    <Col xs={24} lg={12}>
                        <Card
                            title={
                                <div className="flex items-center gap-2">
                                    <span className="material-symbols-outlined text-orange-500">bar_chart</span>
                                    <span className="font-bold">Yêu cầu sửa chữa theo mức ưu tiên</span>
                                </div>
                            }
                            className="rounded-2xl shadow-sm card-hover"
                            bordered={false}
                        >
                            {requestByPriority.length > 0 ? (
                                <ResponsiveContainer width="100%" height={300}>
                                    <BarChart data={requestByPriority} barSize={40}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                        <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                                        <Tooltip formatter={(val: any) => [`${val} yêu cầu`, '']} />
                                        <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                                            {requestByPriority.map((entry, index) => (
                                                <Cell key={`bar-${index}`} fill={entry.fill} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            ) : (
                                <Empty description="Chưa có dữ liệu" />
                            )}
                        </Card>
                    </Col>
                </Row>

                {/* Charts Row 2: Monthly Trend */}
                <Card
                    title={
                        <div className="flex items-center gap-2">
                            <span className="material-symbols-outlined text-indigo-500">trending_up</span>
                            <span className="font-bold">Xu hướng theo tháng — {year}</span>
                        </div>
                    }
                    className="rounded-2xl shadow-sm card-hover"
                    bordered={false}
                >
                    <ResponsiveContainer width="100%" height={320}>
                        <LineChart data={monthlyTrend}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                            <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                            <Tooltip />
                            <Legend />
                            <Line
                                type="monotone"
                                dataKey="orders"
                                name="Đơn mua sắm"
                                stroke="#0056b3"
                                strokeWidth={2.5}
                                dot={{ r: 4, fill: '#0056b3' }}
                                activeDot={{ r: 6 }}
                            />
                            <Line
                                type="monotone"
                                dataKey="requests"
                                name="Yêu cầu sửa chữa"
                                stroke="#f59e0b"
                                strokeWidth={2.5}
                                dot={{ r: 4, fill: '#f59e0b' }}
                                activeDot={{ r: 6 }}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </Card>

                {/* Top Failing Assets */}
                <Card
                    title={
                        <div className="flex items-center gap-2">
                            <span className="material-symbols-outlined text-red-500">warning</span>
                            <span className="font-bold">Thiết bị hư hỏng nhiều nhất</span>
                        </div>
                    }
                    className="rounded-2xl shadow-sm vinamilk-table"
                    bordered={false}
                >
                    {topAssets.length > 0 ? (
                        <Table
                            dataSource={topAssets}
                            columns={topAssetsColumns}
                            pagination={false}
                            rowKey="id"
                            size="middle"
                        />
                    ) : (
                        <Empty description="Chưa có dữ liệu lỗi thiết bị" />
                    )}
                </Card>

            </div>
        </div>
    );
};

export default Reports;
