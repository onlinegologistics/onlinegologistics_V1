import { useState, useContext, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthContext from '../context/AuthContext';
import toast, { Toaster } from 'react-hot-toast';
import PublicNavbar from '../components/PublicNavbar';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, Lock, LogIn, ArrowLeft, ShieldCheck, Zap, Globe, User, Smartphone, KeyRound, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import axios from 'axios';

const Login = () => {
    // Mode: 'password' | 'otp'
    const [loginMode, setLoginMode] = useState('password');

    // Password login state
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const { login, loginWithOtp } = useContext(AuthContext);
    const navigate = useNavigate();
    const [isLoading, setIsLoading] = useState(false);

    // OTP login state
    const [identifier, setIdentifier] = useState('');
    const [customMobile, setCustomMobile] = useState('');
    const [needsMobileInput, setNeedsMobileInput] = useState(false);
    const [otp, setOtp] = useState('');
    const [otpSent, setOtpSent] = useState(false);
    const [maskedMobile, setMaskedMobile] = useState('');
    const [isSendingOtp, setIsSendingOtp] = useState(false);
    const [isVerifying, setIsVerifying] = useState(false);
    const [countdown, setCountdown] = useState(0);

    // Countdown timer for OTP resend
    useEffect(() => {
        let timer;
        if (countdown > 0) {
            timer = setTimeout(() => setCountdown(countdown - 1), 1000);
        }
        return () => clearTimeout(timer);
    }, [countdown]);

    const toggleMode = () => {
        setLoginMode((prev) => (prev === 'password' ? 'otp' : 'password'));
        setOtpSent(false);
        setOtp('');
        setNeedsMobileInput(false);
    };

    // Standard Password Login
    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        try {
            const result = await login(email, password);
            if (result.success) {
                toast.success('Logged in successfully');
                const userInfo = JSON.parse(localStorage.getItem('userInfo'));
                const redirectPath = userInfo?.role === 'customer' ? '/customer/dashboard' : '/dashboard';
                setTimeout(() => navigate(redirectPath), 500);
            } else {
                toast.error(result.message);
                setIsLoading(false);
            }
        } catch (error) {
            toast.error('An unexpected error occurred');
            setIsLoading(false);
        }
    };

    // Request SMS OTP
    const handleSendOtp = async (e) => {
        if (e) e.preventDefault();
        if (!identifier.trim()) {
            toast.error('Please enter your mobile number, email, or username');
            return;
        }
        if (needsMobileInput && !customMobile.trim()) {
            toast.error('Please enter your 10-digit mobile number');
            return;
        }

        setIsSendingOtp(true);
        try {
            const payload = { identifier: identifier.trim() };
            if (customMobile.trim()) {
                payload.mobile = customMobile.trim();
            }
            const { data } = await axios.post('/api/auth/send-login-otp', payload);
            if (data.success) {
                toast.success(data.message || 'OTP sent successfully');
                setMaskedMobile(data.message.replace('OTP sent successfully to ', ''));
                setOtpSent(true);
                setCountdown(60);
            } else {
                toast.error(data.message || 'Failed to send OTP');
            }
        } catch (err) {
            const errData = err.response?.data;
            if (errData?.needsMobile) {
                setNeedsMobileInput(true);
                toast.error(errData.message || 'Please provide your mobile number to receive the OTP');
            } else {
                toast.error(errData?.message || 'Failed to send OTP. Please check your details.');
            }
        } finally {
            setIsSendingOtp(false);
        }
    };

    // Verify SMS OTP
    const handleVerifyOtp = async (e) => {
        e.preventDefault();
        if (!otp.trim()) {
            toast.error('Please enter the 6-digit OTP');
            return;
        }

        setIsVerifying(true);
        try {
            const result = await loginWithOtp(identifier.trim(), otp.trim(), customMobile.trim() || undefined);
            if (result.success) {
                toast.success('Logged in successfully');
                const userInfo = JSON.parse(localStorage.getItem('userInfo'));
                const redirectPath = userInfo?.role === 'customer' ? '/customer/dashboard' : '/dashboard';
                setTimeout(() => navigate(redirectPath), 500);
            } else {
                toast.error(result.message || 'Invalid OTP');
                setIsVerifying(false);
            }
        } catch (err) {
            toast.error('Verification failed. Please try again.');
            setIsVerifying(false);
        }
    };

    return (
        <div className="h-screen bg-slate-50 flex flex-col font-sans selection:bg-blue-100 selection:text-blue-900 overflow-hidden">
            <Toaster position="top-right" />

            <div className="z-50">
                <PublicNavbar />
            </div>

            <main className="flex-grow flex flex-col items-center justify-center pt-20 px-6 lg:px-12">
                <div className="w-full max-w-7xl mx-auto h-auto min-h-[500px] lg:h-[70vh] flex flex-col lg:flex-row bg-white rounded-[3rem] shadow-[0_40px_100px_-20px_rgba(0,0,0,0.15)] border border-gray-100 overflow-hidden relative">

                    {/* Left Side */}
                    <div className="hidden lg:flex lg:w-5/12 relative bg-slate-950 items-center justify-center p-10 overflow-hidden h-full">
                        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-blue-600/20 rounded-full blur-[120px] -mr-64 -mt-64"></div>
                        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-indigo-600/10 rounded-full blur-[120px] -ml-64 -mb-64"></div>

                        <div className="relative z-10 w-full">
                            <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8 }}>
                                <span className="inline-block px-4 py-1.5 bg-blue-500/10 backdrop-blur-md border border-blue-500/20 rounded-full text-blue-400 text-[10px] font-black tracking-widest uppercase mb-6">
                                    Administrator Access
                                </span>
                                <h1 className="text-4xl xl:text-5xl font-black text-white leading-tight mb-6">
                                    Empowering <br />
                                    <span className="text-blue-600 italic uppercase">Logistics</span> <br />
                                    Excellence.
                                </h1>
                                <p className="text-sm text-slate-400 leading-relaxed mb-10">
                                    Securely access your dashboard to manage billing and track shipments across Maharashtra's premier network.
                                </p>
                            </motion.div>

                            <div className="grid grid-cols-2 gap-4">
                                {[
                                    { icon: ShieldCheck, label: "Secure Data" },
                                    { icon: Zap, label: "Fast Billing" },
                                    { icon: Globe, label: "State-wide" },
                                    { icon: User, label: "Easy Access" }
                                ].map((item, idx) => (
                                    <motion.div
                                        key={idx}
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.4 + (idx * 0.1) }}
                                        className="flex items-center gap-3 text-slate-300"
                                    >
                                        <div className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center">
                                            <item.icon className="w-4 h-4 text-blue-500" />
                                        </div>
                                        <span className="font-bold text-[10px] tracking-wide uppercase">{item.label}</span>
                                    </motion.div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Right Side - Login Form */}
                    <div className="flex-1 flex items-center justify-center p-8 lg:p-12 bg-white relative h-full">
                        <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(#000 1px, transparent 1px)', backgroundSize: '32px 32px' }}></div>

                        {/* Top Right Corner Switch Option (Disabled for now as requested, full functionality retained) */}
                        <div className="absolute top-6 right-6 lg:top-8 lg:right-10 z-20">
                            <button
                                type="button"
                                disabled={true}
                                title="Login with OTP (Coming Soon)"
                                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-100 border border-slate-200 cursor-not-allowed opacity-70 select-none shadow-none"
                            >
                                <Smartphone className="w-3.5 h-3.5 text-slate-400" />
                                <span>Login with OTP</span>
                            </button>
                        </div>

                        <motion.div
                            initial={{ opacity: 0, y: 30 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.6 }}
                            className="w-full max-w-sm"
                        >
                            <div className="text-center lg:text-left mb-8">
                                <h2 className="text-3xl font-black text-slate-900 mb-2 tracking-tighter uppercase tracking-widest">
                                    {loginMode === 'password' ? 'Sign In' : 'Sign In with OTP'}
                                </h2>
                                <p className="text-slate-500 text-xs font-medium">
                                    {loginMode === 'password'
                                        ? 'Enter your details to access your account.'
                                        : 'Authenticate instantly via SMS verification code.'}
                                </p>
                            </div>

                            <AnimatePresence mode="wait">
                                {loginMode === 'password' ? (
                                    /* Password Mode Form */
                                    <motion.form
                                        key="password-form"
                                        initial={{ opacity: 0, x: -20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, x: 20 }}
                                        transition={{ duration: 0.3 }}
                                        onSubmit={handleSubmit}
                                        className="space-y-5"
                                    >
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black text-slate-900 uppercase tracking-[0.2em] ml-1">Email</label>
                                            <div className="relative group">
                                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-600 transition-colors">
                                                    <Mail className="h-5 w-5" />
                                                </div>
                                                <input
                                                    type="email"
                                                    value={email}
                                                    onChange={(e) => setEmail(e.target.value)}
                                                    className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all duration-200 font-medium text-slate-900 placeholder-slate-400 text-sm"
                                                    placeholder="admin@example.com"
                                                    required
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <div className="flex justify-between items-center ml-1">
                                                <label className="text-[10px] font-black text-slate-900 uppercase tracking-[0.2em]">Password</label>
                                                <a href="#" className="text-[10px] font-black text-blue-600 uppercase tracking-widest hover:text-blue-700 transition-colors">Forgot?</a>
                                            </div>
                                            <div className="relative group">
                                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-600 transition-colors">
                                                    <Lock className="h-5 w-5" />
                                                </div>
                                                <input
                                                    type="password"
                                                    value={password}
                                                    onChange={(e) => setPassword(e.target.value)}
                                                    className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all duration-200 font-medium text-slate-900 placeholder-slate-400 text-sm"
                                                    placeholder="••••••••"
                                                    required
                                                />
                                            </div>
                                        </div>

                                        <button
                                            type="submit"
                                            disabled={isLoading}
                                            className="w-full flex justify-center items-center gap-3 py-4 px-4 bg-slate-950 text-white rounded-2xl font-black text-[11px] uppercase tracking-[0.2em] hover:bg-blue-600 transition-all duration-300 shadow-xl shadow-slate-900/10 active:scale-95 disabled:opacity-75 disabled:cursor-not-allowed group"
                                        >
                                            {isLoading ? (
                                                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                            ) : (
                                                <>Sign In Now <LogIn className="w-4 h-4 group-hover:translate-x-1 transition-transform" /></>
                                            )}
                                        </button>
                                    </motion.form>
                                ) : (
                                    /* OTP Mode Form */
                                    <motion.div
                                        key="otp-form"
                                        initial={{ opacity: 0, x: 20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, x: -20 }}
                                        transition={{ duration: 0.3 }}
                                    >
                                        {!otpSent ? (
                                            /* Step 1: Enter mobile / identifier and request OTP */
                                            <form onSubmit={handleSendOtp} className="space-y-4">
                                                <div className="space-y-1.5">
                                                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-[0.2em] ml-1">
                                                        Mobile / Email / Username
                                                    </label>
                                                    <div className="relative group">
                                                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-600 transition-colors">
                                                            <Smartphone className="h-5 w-5" />
                                                        </div>
                                                        <input
                                                            type="text"
                                                            value={identifier}
                                                            onChange={(e) => setIdentifier(e.target.value)}
                                                            className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all duration-200 font-medium text-slate-900 placeholder-slate-400 text-sm"
                                                            placeholder="9923400506 or admin@example.com"
                                                            required
                                                            autoFocus
                                                        />
                                                    </div>
                                                </div>

                                                {needsMobileInput && (
                                                    <motion.div
                                                        initial={{ opacity: 0, height: 0 }}
                                                        animate={{ opacity: 1, height: 'auto' }}
                                                        className="space-y-1.5"
                                                    >
                                                        <label className="text-[10px] font-black text-amber-700 uppercase tracking-[0.2em] ml-1">
                                                            Enter 10-Digit Mobile Number
                                                        </label>
                                                        <div className="relative group">
                                                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-amber-500 group-focus-within:text-blue-600 transition-colors">
                                                                <Smartphone className="h-5 w-5" />
                                                            </div>
                                                            <input
                                                                type="tel"
                                                                maxLength={10}
                                                                value={customMobile}
                                                                onChange={(e) => setCustomMobile(e.target.value.replace(/\D/g, ''))}
                                                                className="w-full pl-12 pr-4 py-3.5 bg-amber-50/50 border border-amber-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all duration-200 font-medium text-slate-900 placeholder-slate-400 text-sm"
                                                                placeholder="e.g. 9923400506"
                                                                required
                                                            />
                                                        </div>
                                                        <p className="text-[11px] text-amber-600 ml-1">
                                                            This account needs a mobile number to receive the SMS OTP.
                                                        </p>
                                                    </motion.div>
                                                )}

                                                <button
                                                    type="submit"
                                                    disabled={isSendingOtp}
                                                    className="w-full flex justify-center items-center gap-3 py-4 px-4 bg-slate-950 text-white rounded-2xl font-black text-[11px] uppercase tracking-[0.2em] hover:bg-blue-600 transition-all duration-300 shadow-xl shadow-slate-900/10 active:scale-95 disabled:opacity-75 disabled:cursor-not-allowed group"
                                                >
                                                    {isSendingOtp ? (
                                                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                                    ) : (
                                                        <>Send OTP <LogIn className="w-4 h-4 group-hover:translate-x-1 transition-transform" /></>
                                                    )}
                                                </button>
                                            </form>
                                        ) : (
                                            /* Step 2: Enter OTP & Verify */
                                            <form onSubmit={handleVerifyOtp} className="space-y-4">
                                                <div className="p-3 bg-blue-50/60 border border-blue-100 rounded-2xl flex items-center justify-between text-xs">
                                                    <span className="text-slate-600 font-medium">
                                                        Sent to: <strong className="text-slate-900">{maskedMobile || identifier}</strong>
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => setOtpSent(false)}
                                                        className="text-blue-600 font-bold hover:underline text-[11px]"
                                                    >
                                                        Change
                                                    </button>
                                                </div>

                                                <div className="space-y-1.5">
                                                    <div className="flex justify-between items-center ml-1">
                                                        <label className="text-[10px] font-black text-slate-900 uppercase tracking-[0.2em]">
                                                            Enter 6-Digit OTP
                                                        </label>
                                                        {countdown > 0 ? (
                                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                                                Resend in {countdown}s
                                                            </span>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                onClick={handleSendOtp}
                                                                disabled={isSendingOtp}
                                                                className="inline-flex items-center gap-1 text-[10px] font-black text-blue-600 uppercase tracking-widest hover:text-blue-700 transition-colors"
                                                            >
                                                                <RefreshCw className={`w-3 h-3 ${isSendingOtp ? 'animate-spin' : ''}`} /> Resend
                                                            </button>
                                                        )}
                                                    </div>
                                                    <div className="relative group">
                                                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-600 transition-colors">
                                                            <KeyRound className="h-5 w-5" />
                                                        </div>
                                                        <input
                                                            type="text"
                                                            maxLength={6}
                                                            value={otp}
                                                            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                                                            className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all duration-200 font-bold text-slate-900 tracking-[0.3em] text-center text-lg placeholder-slate-400"
                                                            placeholder="••••••"
                                                            required
                                                            autoFocus
                                                        />
                                                    </div>
                                                </div>

                                                <button
                                                    type="submit"
                                                    disabled={isVerifying || otp.length < 4}
                                                    className="w-full flex justify-center items-center gap-3 py-4 px-4 bg-slate-950 text-white rounded-2xl font-black text-[11px] uppercase tracking-[0.2em] hover:bg-blue-600 transition-all duration-300 shadow-xl shadow-slate-900/10 active:scale-95 disabled:opacity-75 disabled:cursor-not-allowed group"
                                                >
                                                    {isVerifying ? (
                                                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                                    ) : (
                                                        <>Verify & Sign In <LogIn className="w-4 h-4 group-hover:translate-x-1 transition-transform" /></>
                                                    )}
                                                </button>

                                                <div className="text-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => setOtpSent(false)}
                                                        className="text-xs font-bold text-slate-400 hover:text-slate-600 transition-colors"
                                                    >
                                                        ← Use another mobile / email
                                                    </button>
                                                </div>
                                            </form>
                                        )}
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            <div className="mt-8 pt-6 border-t border-slate-100 text-center">
                                <Link to="/" className="inline-flex items-center gap-2 text-slate-400 hover:text-slate-900 transition-colors font-bold text-xs tracking-tight">
                                    <ArrowLeft className="w-4 h-4" /> Back to Homepage
                                </Link>
                            </div>
                        </motion.div>
                    </div>
                </div>
            </main>

            <div className="py-6 text-center">
                <p className="text-slate-400 text-[9px] font-black uppercase tracking-[0.5em] opacity-50">
                    &copy; {new Date().getFullYear()} ONLINE GO Luggage Billing. All rights reserved.
                </p>
            </div>
        </div>
    );
};

export default Login;