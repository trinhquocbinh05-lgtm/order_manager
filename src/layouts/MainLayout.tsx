import React, { useState, useEffect, useRef } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';

interface MenuItem {
    icon: string;
    label: string;
    path: string;
    badge?: string;
    badgeColor?: string;
}

const MainLayout: React.FC = () => {
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(false);
    const [pendingCount, setPendingCount] = useState(0);
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const userMenuRef = useRef<HTMLDivElement>(null);
    const navigate = useNavigate();
    const location = useLocation();
    const { signOut, role, user } = useAuth();

    // Get initials for avatar
    const getInitials = (name: string) => {
        return name
            .split(' ')
            .map((n) => n[0])
            .join('')
            .slice(0, 2)
            .toUpperCase();
    };

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
                setUserMenuOpen(false);
            }
        };

        if (userMenuOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [userMenuOpen]);

    useEffect(() => {
        const fetchPendingCount = async () => {
            const { count } = await supabase
                .from('purchase_requests')
                .select('*', { count: 'exact', head: true })
                .eq('approval_status', 'pending');

            if (count !== null) setPendingCount(count);
        };

        fetchPendingCount();

        // Optional: Simple polling every 30s to keep it somewhat fresh without full realtime subscription setup overhead
        const interval = setInterval(fetchPendingCount, 30000);
        return () => clearInterval(interval);
    }, []);

    const menuItems: MenuItem[] = [
        { icon: 'dashboard', label: 'Tổng quan', path: '/dashboard' },
        { icon: 'inventory_2', label: 'Tài sản', path: '/maintenance/assets' },
        {
            icon: 'shopping_cart',
            label: 'Đơn hàng',
            path: '/orders',
            badge: pendingCount > 0 ? pendingCount.toString() : undefined,
            badgeColor: 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
        },
        {
            icon: 'gavel',
            label: 'Phê duyệt',
            path: '/approvals',
            badge: 'New',
            badgeColor: 'bg-emerald-100 text-emerald-700'
        },
        { icon: 'build', label: 'Bảo trì', path: '/maintenance', badge: '3', badgeColor: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400' },
        { icon: 'description', label: 'Báo cáo', path: '/reports' },
        // Admin only menu item
        ...(role === 'admin' ? [{ icon: 'group', label: 'Quản lý người dùng', path: '/admin/users' }] : []),
    ];

    const handleLogout = async () => {
        await signOut();
        navigate('/login');
    };

    const toggleMobileMenu = () => setIsMobileMenuOpen(!isMobileMenuOpen);
    const toggleCollapse = () => setCollapsed(!collapsed);

    return (
        <div className="flex h-screen w-full overflow-hidden bg-background-light text-text-primary font-display">
            {/* Sidebar (Desktop) */}
            <aside
                className={`hidden xl:flex shrink-0 flex-col border-r border-border-light bg-surface-light z-20 shadow-sm transition-all duration-300 overflow-x-clip overflow-y-auto ${collapsed ? 'w-20' : 'w-72'
                    }`}
            >
                <div className={`p-6 pb-2 ${collapsed ? 'px-4' : ''}`}>
                    {/* Brand */}
                    <div className={`flex items-center gap-3 mb-8 ${collapsed ? 'justify-center' : ''}`}>
                        <div className="flex items-center justify-center size-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-lg shadow-blue-600/30 shrink-0">
                            <span className="material-symbols-outlined text-2xl">factory</span>
                        </div>
                        {!collapsed && (
                            <div className="overflow-hidden whitespace-nowrap">
                                <h1 className="text-lg font-extrabold leading-tight tracking-tight bg-gradient-to-r from-blue-700 to-indigo-600 bg-clip-text text-transparent">OpsCommand</h1>
                                <p className="text-[10px] font-semibold text-text-secondary uppercase tracking-widest">Doanh nghiệp v2.0</p>
                            </div>
                        )}
                    </div>

                    {/* Facility Card */}
                    {!collapsed && (
                        <div className="flex items-center gap-3 p-3 rounded-xl bg-gradient-to-r from-slate-50 to-blue-50/50 border border-blue-100/60 mb-6 transition-all duration-200 hover:shadow-sm hover:border-blue-200/80 group">
                            <div className="bg-center bg-no-repeat bg-cover rounded-lg size-10 shrink-0 border border-slate-200 overflow-hidden ring-2 ring-blue-100/50">
                                <img
                                    src="https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=100&q=80"
                                    alt="Factory"
                                    className="w-full h-full object-cover"
                                />
                            </div>
                            <div className="flex flex-col overflow-hidden">
                                <span className="text-sm font-bold truncate text-text-primary">Nhà máy Sữa Bột Việt Nam</span>
                                <span className="text-xs text-blue-600 font-semibold truncate">Vận hành TC • Khu A</span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Navigation */}
                <nav className="flex-1 overflow-y-auto overflow-x-clip px-4 custom-scrollbar">
                    <ul className="flex flex-col gap-1">
                        {menuItems.map((item) => {
                            // Find the most specific matching path
                            const activeItem = menuItems
                                .filter(i => location.pathname.startsWith(i.path))
                                .sort((a, b) => b.path.length - a.path.length)[0];
                            const isActive = activeItem?.path === item.path;

                            return (
                                <li key={item.path} className="relative">
                                    <button
                                        onClick={() => navigate(item.path)}
                                        className={`group flex w-full items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 cursor-pointer
                                            ${isActive
                                                ? 'bg-gradient-to-r from-blue-50 to-indigo-50 text-blue-700 font-bold shadow-sm shadow-blue-100/50'
                                                : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800 font-medium'
                                            } ${collapsed ? 'justify-center px-0' : ''}`}
                                    >
                                        {isActive && !collapsed && (
                                            <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-gradient-to-b from-blue-500 to-indigo-600 rounded-full" />
                                        )}
                                        <span
                                            className={`material-symbols-outlined shrink-0 transition-colors ${isActive ? 'text-blue-600' : 'group-hover:text-slate-700'}`}
                                            style={isActive ? { fontVariationSettings: "'FILL' 1" } : {}}
                                        >
                                            {item.icon}
                                        </span>
                                        {!collapsed && <span className="text-sm whitespace-nowrap">{item.label}</span>}
                                        {!collapsed && item.badge && (
                                            <span className={`ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full ${item.badgeColor}`}>
                                                {item.badge}
                                            </span>
                                        )}
                                        {collapsed && item.badge && (
                                            <div className={`absolute top-2 right-2 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white`}></div>
                                        )}
                                    </button>
                                    {/* Tooltip for collapsed state */}
                                    {collapsed && (
                                        <div className="absolute left-full top-1/2 -translate-y-1/2 ml-3 px-3 py-2 bg-slate-800 text-white text-sm font-medium rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 whitespace-nowrap z-50">
                                            {item.label}
                                            <div className="absolute right-full top-1/2 -translate-y-1/2 border-8 border-transparent border-r-slate-800"></div>
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </nav>

                {/* Footer */}
                <div className="p-4 border-t border-border-light">
                    {/* Collapse Toggle */}
                    <button
                        onClick={toggleCollapse}
                        className={`flex items-center gap-3 w-full px-3 py-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-colors mb-4 ${collapsed ? 'justify-center' : ''}`}
                        title={collapsed ? "Expand Sidebar" : "Collapse Sidebar"}
                    >
                        <span className="material-symbols-outlined transform transition-transform duration-300" style={{ transform: collapsed ? 'rotate(180deg)' : 'rotate(0deg)' }}>
                            chevron_left
                        </span>
                        {!collapsed && <span className="text-xs font-bold uppercase tracking-wider">Thu gọn</span>}
                    </button>

                    {/* User Profile with Dropdown */}
                    {user && (
                        <div className="relative" ref={userMenuRef}>
                            <button
                                onClick={() => setUserMenuOpen(!userMenuOpen)}
                                className={`flex items-center gap-3 w-full p-3 rounded-xl bg-gradient-to-r from-slate-50 to-blue-50/30 border border-slate-200/80 hover:bg-blue-50/50 hover:border-blue-200/60 transition-all duration-200 cursor-pointer ${collapsed ? 'justify-center p-2' : ''}`}
                            >
                                <div className="flex items-center justify-center size-10 rounded-full bg-primary text-white font-bold text-sm shrink-0">
                                    {user.avatar_url ? (
                                        <img src={user.avatar_url} alt={user.full_name} className="w-full h-full rounded-full object-cover" />
                                    ) : (
                                        getInitials(user.full_name || 'U')
                                    )}
                                </div>
                                {!collapsed && (
                                    <>
                                        <div className="flex flex-col overflow-hidden text-left flex-1">
                                            <span className="text-sm font-bold truncate text-text-primary">{user.full_name}</span>
                                            <span className="text-xs text-primary font-medium truncate">{user.department || 'Chưa có bộ phận'}</span>
                                        </div>
                                        <span className={`material-symbols-outlined text-slate-400 transition-transform ${userMenuOpen ? 'rotate-180' : ''}`}>
                                            expand_more
                                        </span>
                                    </>
                                )}
                            </button>

                            {/* Dropdown Menu */}
                            {userMenuOpen && (
                                <div className={`absolute bottom-full left-0 right-0 mb-2 bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden z-50 ${collapsed ? 'left-0 right-auto w-48' : ''}`}>
                                    <button
                                        onClick={() => {
                                            navigate('/settings');
                                            setUserMenuOpen(false);
                                        }}
                                        className="flex items-center gap-3 w-full px-4 py-3 text-slate-600 hover:bg-slate-50 transition-colors"
                                    >
                                        <span className="material-symbols-outlined text-lg">settings</span>
                                        <span className="text-sm font-medium">Cài đặt tài khoản</span>
                                    </button>
                                    <div className="border-t border-slate-100" />
                                    <button
                                        onClick={() => {
                                            handleLogout();
                                            setUserMenuOpen(false);
                                        }}
                                        className="flex items-center gap-3 w-full px-4 py-3 text-red-500 hover:bg-red-50 transition-colors"
                                    >
                                        <span className="material-symbols-outlined text-lg">logout</span>
                                        <span className="text-sm font-medium">Đăng xuất</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </aside>

            {/* Main Content Area */}
            <main className="flex-1 flex flex-col h-full overflow-hidden relative bg-background-light">
                {/* Mobile Header */}
                <header className="flex xl:hidden items-center justify-between p-4 bg-surface-light border-b border-border-light z-20">
                    <div className="flex items-center gap-2">
                        <div className="bg-primary p-1.5 rounded-lg text-white">
                            <span className="material-symbols-outlined text-xl">factory</span>
                        </div>
                        <span className="font-bold text-text-primary">OpsCommand</span>
                    </div>
                    <button
                        onClick={toggleMobileMenu}
                        className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
                    >
                        <span className="material-symbols-outlined">menu</span>
                    </button>
                </header>

                {/* Mobile Menu Overlay */}
                {isMobileMenuOpen && (
                    <div className="xl:hidden fixed inset-0 z-50 bg-black/50" onClick={toggleMobileMenu}>
                        <div className="absolute right-0 top-0 bottom-0 w-64 bg-surface-light shadow-xl p-4 flex flex-col h-full" onClick={e => e.stopPropagation()}>
                            <div className="flex justify-between items-center mb-6">
                                <span className="font-bold text-lg text-text-primary">Menu</span>
                                <button onClick={toggleMobileMenu} className="p-1 rounded hover:bg-slate-100">
                                    <span className="material-symbols-outlined">close</span>
                                </button>
                            </div>
                            <nav className="flex-1">
                                <ul className="flex flex-col gap-2">
                                    {menuItems.map((item) => {
                                        const activeItem = menuItems
                                            .filter(i => location.pathname.startsWith(i.path))
                                            .sort((a, b) => b.path.length - a.path.length)[0];
                                        const isActive = activeItem?.path === item.path;

                                        return (
                                            <li key={item.path}>
                                                <button
                                                    onClick={() => {
                                                        navigate(item.path);
                                                        toggleMobileMenu();
                                                    }}
                                                    className={`flex w-full items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium
                                                        ${isActive
                                                            ? 'bg-blue-50 text-primary font-bold'
                                                            : 'text-slate-600'
                                                        }`}
                                                >
                                                    <span className="material-symbols-outlined">{item.icon}</span>
                                                    {item.label}
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </nav>
                            <div className="pt-4 border-t border-border-light mt-auto">
                                <button onClick={handleLogout} className="flex items-center gap-3 w-full px-3 py-2 text-slate-600">
                                    <span className="material-symbols-outlined">logout</span>
                                    <span>Đăng xuất</span>
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Page Content - Dashboard renders here */}
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};

export default MainLayout;
