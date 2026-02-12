import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User as SupabaseUser, Session, AuthChangeEvent } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { User, UserRole } from '@/types';
import { App } from 'antd';

/**
 * [ARCHITECTURE] Auth Context Strategy
 * This context serves as the single source of truth for user authentication.
 * 
 * Key Design Decisions:
 * 1. Hybrid Mode: Supports both Supabase (Production) and Local Mock (Demo/Dev).
 *    This allows the UI to be developed/demoed without a live backend connection.
 * 2. Session Persistence: Automatically restores session from Supabase client or
 *    simulates persistence for demo users via LocalStorage.
 * 3. Role-Based Access Control (RBAC): Decodes user metadata to provide 'role' 
 *    directly to components, simplifying permission checks.
 */

interface AuthContextType {
    user: User | null;
    supabaseUser: SupabaseUser | null;
    session: Session | null;
    role: UserRole | null;
    loading: boolean;
    signIn: (email: string, password: string, remember?: boolean) => Promise<void>;
    signOut: () => Promise<void>;
    isConfigured: boolean;
    // [DEMO FEATURE] Helper to update passwords in local storage
    updateDemoPassword: (email: string, newPassword: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// [CONFIGURATION] Hardcoded demo credentials for dev/testing environment.
export const demoUsers: Record<string, { user: User; role: UserRole; password: string }> = {
    'admin@factory.vn': {
        password: 'admin123',
        role: 'admin',
        user: {
            id: '1',
            email: 'admin@factory.vn',
            full_name: 'Quản trị viên',
            employee_id: 'EMP001',
            role_id: '1',
            department: 'IT',
            created_at: new Date().toISOString(),
        } as any,
    },
    'manager@factory.vn': {
        password: 'manager123',
        role: 'manager',
        user: {
            id: '2',
            email: 'manager@factory.vn',
            full_name: 'Nguyễn Văn Quản Lý',
            employee_id: 'EMP002',
            role_id: '2',
            department: 'Sản xuất',
            created_at: new Date().toISOString(),
        } as any,
    },
    'operator@factory.vn': {
        password: 'operator123',
        role: 'operator',
        user: {
            id: '3',
            email: 'operator@factory.vn',
            full_name: 'Trần Thị Vận Hành',
            employee_id: 'EMP003',
            role_id: '3',
            department: 'Sản xuất',
            created_at: new Date().toISOString(),
        } as any,
    },
    'purchaser@factory.vn': {
        password: 'purchaser123',
        role: 'purchaser',
        user: {
            id: '4',
            email: 'purchaser@factory.vn',
            full_name: 'Lê Văn Mua Hàng',
            employee_id: 'EMP004',
            role_id: '4',
            department: 'Mua hàng',
            created_at: new Date().toISOString(),
        } as any,
    },
    'maintenance@factory.vn': {
        password: 'maintenance123',
        role: 'maintenance',
        user: {
            id: '5',
            email: 'maintenance@factory.vn',
            full_name: 'Phạm Văn Bảo Trì',
            employee_id: 'EMP005',
            role_id: '5',
            department: 'Bảo trì',
            created_at: new Date().toISOString(),
        } as any,
    },
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { message } = App.useApp(); // Use context-aware message
    const [user, setUser] = useState<User | null>(null);
    const [supabaseUser, setSupabaseUser] = useState<SupabaseUser | null>(null);
    const [session, setSession] = useState<Session | null>(null);
    const [role, setRole] = useState<UserRole | null>(null);
    const [loading, setLoading] = useState(true);
    const isConfigured = isSupabaseConfigured();

    // Helper to get custom passwords from localStorage
    const getCustomPasswords = () => {
        try {
            return JSON.parse(localStorage.getItem('custom_demo_passwords') || '{}');
        } catch {
            return {};
        }
    };

    const updateDemoPassword = (email: string, newPassword: string) => {
        const current = getCustomPasswords();
        current[email.toLowerCase()] = newPassword;
        localStorage.setItem('custom_demo_passwords', JSON.stringify(current));
    };

    useEffect(() => {
        // [INIT] Bootstrap authentication state
        // Check for demo user in localStorage or sessionStorage
        const storedUser = localStorage.getItem('demo_user') || sessionStorage.getItem('demo_user');
        const storedRole = localStorage.getItem('demo_role') || sessionStorage.getItem('demo_role');

        if (storedUser && storedRole) {
            setUser(JSON.parse(storedUser));
            setRole(storedRole as UserRole);
            setLoading(false);
            return;
        }

        if (isConfigured) {
            // Get initial session
            supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
                setSession(currentSession);
                setSupabaseUser(currentSession?.user ?? null);
                if (currentSession?.user) {
                    fetchUserProfile(currentSession.user.id);
                } else {
                    setLoading(false);
                }
            });

            // Listen for auth changes
            const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, newSession: Session | null) => {
                setSession(newSession);
                setSupabaseUser(newSession?.user ?? null);
                if (newSession?.user) {
                    fetchUserProfile(newSession.user.id);
                } else {
                    setUser(null);
                    setRole(null);
                    setLoading(false);
                }
            });

            return () => subscription.unsubscribe();
        } else {
            setLoading(false);
        }
    }, [isConfigured]);



    // REFACTORED fetchUserProfile to handle loading state correctly with retries
    const fetchUserProfile = async (userId: string) => {
        if (!userId) {
            setLoading(false);
            return;
        }

        let attempts = 0;
        const maxAttempts = 3;

        while (attempts < maxAttempts) {
            try {
                const { data, error } = await supabase
                    .from('users')
                    .select('*, roles(name)')
                    .eq('id', userId)
                    .single();

                if (error) throw error;

                setUser(data);
                setRole(data.roles?.name as UserRole);
                setLoading(false);
                return; // Success
            } catch (error) {
                attempts++;
                console.error(`Fetch profile attempt ${attempts} failed:`, error);

                if (attempts === maxAttempts) {
                    message.error('Lỗi kết nối: Không thể tải thông tin người dùng.');
                    setLoading(false); // Give up
                } else {
                    await new Promise(resolve => setTimeout(resolve, 1000 * attempts)); // Wait
                }
            }
        }
    };

    const signIn = async (email: string, password: string, remember: boolean = true) => {
        setLoading(true);
        const normalizedEmail = email.toLowerCase();

        // 1. Check Custom Passwords (Reset by Admin)
        const customPasswords = getCustomPasswords();
        const customPassword = customPasswords[normalizedEmail];

        // 2. Check Standard Demo Users
        const demoUser = demoUsers[normalizedEmail];

        let isValidDemoParams = false;
        let targetUser = null;
        let targetRole = null;

        if (demoUser) {
            // Standard demo user
            if ((customPassword && customPassword === password) || (!customPassword && demoUser.password === password)) {
                isValidDemoParams = true;
                targetUser = demoUser.user;
                targetRole = demoUser.role;
            }
        } else {
            // Handle dynamic user with custom password in demo mode
            if (customPassword && customPassword === password) {
                try {
                    // Optimized to check for dynamic user existence
                    const { data, error } = await supabase.from('users').select('*, roles(name)').eq('email', normalizedEmail).single();
                    if (data && !error) {
                        isValidDemoParams = true;
                        targetUser = data;
                        targetRole = data.roles?.name || 'operator';
                    }
                } catch (e) {
                    console.error("Failed to fetch dynamic user", e);
                }
            }
        }

        if (isValidDemoParams && targetUser && targetRole) {
            setUser(targetUser);
            setRole(targetRole);

            if (remember) {
                localStorage.setItem('demo_user', JSON.stringify(targetUser));
                localStorage.setItem('demo_role', targetRole);
                sessionStorage.removeItem('demo_user');
                sessionStorage.removeItem('demo_role');
            } else {
                sessionStorage.setItem('demo_user', JSON.stringify(targetUser));
                sessionStorage.setItem('demo_role', targetRole);
                localStorage.removeItem('demo_user');
                localStorage.removeItem('demo_role');
            }

            message.success(`Chào mừng ${targetUser.full_name} (Mode: Demo)!`);
            setLoading(false);
            return;
        }

        // 3. Try Supabase Login if NOT a demo user
        if (isConfigured) {
            try {
                const { data, error } = await supabase.auth.signInWithPassword({
                    email,
                    password,
                });

                if (!error) {
                    if (data.session?.user) {
                        await fetchUserProfile(data.session.user.id);
                    }
                    message.success('Đăng nhập thành công!');
                    setLoading(false);
                    return;
                }

                if (error.status !== 400) {
                    message.error(error.message || 'Đăng nhập thất bại');
                } else {
                    message.error('Thông tin đăng nhập không chính xác');
                }
                setLoading(false);
                throw error;

            } catch (error: any) {
                setLoading(false);
                throw error;
            }
        } else {
            // Not configured and not a demo user
            message.error('Thông tin đăng nhập không chính xác');
            setLoading(false);
            throw new Error('Invalid credentials');
        }
    };

    const signOut = async () => {
        // Clear demo user
        localStorage.removeItem('demo_user');
        localStorage.removeItem('demo_role');
        sessionStorage.removeItem('demo_user');
        sessionStorage.removeItem('demo_role');
        setUser(null);
        setRole(null);

        if (isConfigured) {
            await supabase.auth.signOut();
        }

        message.success('Đã đăng xuất');
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                supabaseUser,
                session,
                role,
                loading,
                signIn,
                signOut,
                isConfigured,
                updateDemoPassword,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
