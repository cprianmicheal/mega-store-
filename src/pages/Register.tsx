import React, { useEffect, useState } from 'react';
import {
  User,
  Store,
  Truck,
  Briefcase,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Building2,
} from 'lucide-react';
import { useLocation, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useStore } from '../store';
import { PolicyAcceptanceGate } from '../components/PolicyAcceptanceGate';
import { evaluatePasswordSecurity, isValidEmail, isValidPhone } from '../lib/security';

type AccountActivityRole = 'customer' | 'seller' | 'logistics_provider' | 'service_provider';

const ROLE_OPTIONS: Array<{
  role: AccountActivityRole;
  title: string;
  desc: string;
  dashboardPath: string;
  heroKey: 'customer' | 'seller' | 'logistics' | 'services';
  Icon: React.FC<{ className?: string }>;
}> = [
  {
    role: 'customer',
    title: 'Buyer / Customer',
    desc: 'Shop verified stores with Pay After Delivery',
    dashboardPath: '/account',
    heroKey: 'customer',
    Icon: User,
  },
  {
    role: 'seller',
    title: 'Seller / Merchant',
    desc: 'Create store & auto-generate Selar product links',
    dashboardPath: '/sell',
    heroKey: 'seller',
    Icon: Store,
  },
  {
    role: 'logistics_provider',
    title: 'Logistics Partner',
    desc: 'Deliver parcels across 36 states + FCT Abuja',
    dashboardPath: '/logistics',
    heroKey: 'logistics',
    Icon: Truck,
  },
  {
    role: 'service_provider',
    title: 'Service Provider',
    desc: 'Offer vetted installation & tech services',
    dashboardPath: '/services',
    heroKey: 'services',
    Icon: Briefcase,
  },
];

export const Register: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const {
    experienceSettings,
    hasAcceptedRequiredPolicies,
    registerWithSupabase,
    loginWithSupabase,
    requestSupabasePasswordReset,
    resendSupabaseVerification,
    addToast,
  } = useStore();

  const initialMode =
    location.pathname === '/login'
      ? 'login'
      : searchParams.get('mode') === 'login'
      ? 'login'
      : 'signup';

  const regConfig = experienceSettings.registrationPage;
  const enabledRoles = regConfig.enabledRoles?.length
    ? regConfig.enabledRoles
    : (['customer', 'seller', 'logistics_provider', 'service_provider'] as AccountActivityRole[]);

  const paramRole = searchParams.get('role') as AccountActivityRole | null;
  const [mode, setMode] = useState<'signup' | 'login' | 'reset'>(initialMode);
  const [selectedRole, setSelectedRole] = useState<AccountActivityRole>(
    paramRole && enabledRoles.includes(paramRole) ? paramRole : regConfig.defaultRole || 'customer'
  );

  useEffect(() => {
    setMode(location.pathname === '/login' ? 'login' : 'signup');
  }, [location.pathname]);

  // Registration inputs
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  // Login & Reset inputs
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [resetEmail, setResetEmail] = useState('');

  // Anti-bot challenge
  const [challenge, setChallenge] = useState<{ question: string; challengeToken: string } | null>(null);
  const [challengeAnswer, setChallengeAnswer] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verificationEmailSent, setVerificationEmailSent] = useState<string | null>(null);

  const loadChallenge = async () => {
    try {
      const resp = await fetch('/api/security/challenge');
      const data = await resp.json();
      if (data?.success) {
        setChallenge({ question: data.question, challengeToken: data.challengeToken });
        setChallengeAnswer('');
      }
    } catch {
      // Optional offline fallback
    }
  };

  useEffect(() => {
    loadChallenge();
  }, []);

  const activeRoleMeta = ROLE_OPTIONS.find((r) => r.role === selectedRole) || ROLE_OPTIONS[0];
  const heroEntry =
    experienceSettings.serviceHeroes[mode === 'signup' ? activeRoleMeta.heroKey : 'registration'] ||
    experienceSettings.serviceHeroes.registration;

  const passwordCheck = evaluatePasswordSecurity(password);
  const policiesSatisfied = hasAcceptedRequiredPolicies(['general_terms', 'privacy_policy', 'buyer_policy']);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!isValidEmail(email)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!isValidPhone(phone)) {
      setErrorMsg('Please enter a valid phone number (10 to 14 digits).');
      return;
    }
    if (passwordCheck.level === 'weak') {
      setErrorMsg(passwordCheck.feedback[0] || 'Password must be at least 8 characters with uppercase, number, and symbol.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Password and Confirm Password do not match.');
      return;
    }
    if (!policiesSatisfied) {
      setErrorMsg('Please accept the mandatory Mega Store policies below before creating your account.');
      return;
    }

    // Verify human check server-side when loaded
    if (challenge) {
      try {
        const riskResp = await fetch('/api/security/risk-check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eventType: 'registration',
            userEmail: email.trim().toLowerCase(),
            challengeToken: challenge.challengeToken,
            challengeAnswer,
          }),
        });
        const riskData = await riskResp.json();
        if (!riskResp.ok || !riskData.success) {
          setErrorMsg(riskData.error || 'Human verification answer is incorrect.');
          loadChallenge();
          return;
        }
      } catch {
        // Proceed gracefully if local proxy unavailable
      }
    }

    setSubmitting(true);
    const res = await registerWithSupabase({
      fullName,
      email,
      phone,
      password,
      role: selectedRole,
      businessName: selectedRole !== 'customer' ? businessName : undefined,
      acceptedPolicies: true,
    });
    setSubmitting(false);

    if (!res.success) {
      setErrorMsg(res.message);
      return;
    }

    if (res.needsEmailVerification && regConfig.requireEmailVerification) {
      setVerificationEmailSent(email.trim().toLowerCase());
      return;
    }

    navigate(activeRoleMeta.dashboardPath);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!loginIdentifier.trim() || !loginPassword.trim()) {
      setErrorMsg('Enter your email/phone and password.');
      return;
    }
    setSubmitting(true);
    const res = await loginWithSupabase({
      emailOrPhone: loginIdentifier,
      password: loginPassword,
    });
    setSubmitting(false);
    if (!res.success || !res.user) {
      setErrorMsg(res.message);
      return;
    }
    const target = ROLE_OPTIONS.find((r) => r.role === res.user?.role)?.dashboardPath || '/account';
    navigate(target);
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    const res = await requestSupabasePasswordReset(resetEmail);
    setSubmitting(false);
    if (!res.success) {
      setErrorMsg(res.message);
      return;
    }
    addToast(res.message, 'success');
    setMode('login');
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F3F5F8] py-6 sm:py-10 px-4 pb-24 lg:pb-14">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Service-Specific Admin-Controlled Hero Showcase */}
        <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-slate-200 bg-[#142B4A] text-white flex flex-col">
          <div className="relative h-56 sm:h-64 lg:h-72 overflow-hidden bg-slate-900">
            <img
              src={heroEntry.imageUrl || '/images/hero-customer.jpg'}
              alt={heroEntry.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#142B4A] via-[#142B4A]/40 to-transparent" />
            <div className="absolute top-4 left-4 flex items-center gap-2 bg-white/95 text-[#142B4A] px-3 py-1.5 rounded-lg shadow-sm">
              <img
                src={experienceSettings.loadingScreen.logoUrl || 'https://i.ibb.co/zVdrDn6n/Mega-Store-Shopping-Logo.png'}
                alt="Mega Store"
                className="w-5 h-5 object-contain"
              />
              <span className="text-xs font-extrabold tracking-tight">MEGA STORE</span>
            </div>
          </div>

          <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#F47B20]">
                {activeRoleMeta.title}
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold leading-snug">
                {heroEntry.title}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {heroEntry.subtitle}
              </p>
            </div>

            {regConfig.showBenefitsList && (
              <ul className="space-y-2.5 text-xs text-slate-200 border-t border-white/10 pt-4">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#F47B20] shrink-0 mt-0.5" />
                  <span>100% Free buyer & customer registration with Pay After Delivery protection</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#F47B20] shrink-0 mt-0.5" />
                  <span>Role-dedicated dashboards for Buyers, Sellers, Logistics & Service Pros</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#F47B20] shrink-0 mt-0.5" />
                  <span>Supabase Authentication with email verification & multi-device security</span>
                </li>
              </ul>
            )}

            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Protected by Mega Store Security
              </span>
              <Link to="/protection" className="text-orange-300 hover:underline font-semibold">
                Protection Center
              </Link>
            </div>
          </div>
        </div>

        {/* Right: Clean Selar-Style Registration / Login Card */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-100">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#142B4A]">
                  {mode === 'signup'
                    ? regConfig.headline
                    : mode === 'login'
                    ? 'Sign In to Mega Store'
                    : 'Reset Your Password'}
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  {mode === 'signup'
                    ? regConfig.subheadline
                    : mode === 'login'
                    ? 'Access your personalized dashboard securely'
                    : 'We will send a password reset link to your verified email'}
                </p>
              </div>

              <div className="inline-flex bg-slate-100 p-1 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setErrorMsg(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg transition-colors ${
                    mode === 'signup' ? 'bg-white text-[#142B4A] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Sign Up
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg transition-colors ${
                    mode === 'login' ? 'bg-white text-[#142B4A] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Log In
                </button>
              </div>
            </div>

            {verificationEmailSent ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center space-y-3 my-4">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                <h3 className="text-base font-extrabold text-emerald-950">
                  Verify Your Email Address
                </h3>
                <p className="text-xs sm:text-sm text-emerald-800 max-w-md mx-auto leading-relaxed">
                  We sent a verification link to <strong>{verificationEmailSent}</strong>. Open your inbox to verify your email, or continue directly to your dashboard now.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => resendSupabaseVerification(verificationEmailSent)}
                    className="px-4 py-2 rounded-lg border border-emerald-300 bg-white text-emerald-800 text-xs font-bold hover:bg-emerald-100"
                  >
                    Resend Verification Email
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(activeRoleMeta.dashboardPath)}
                    className="px-5 py-2 rounded-lg bg-[#142B4A] text-white text-xs font-bold hover:bg-slate-800 inline-flex items-center gap-1.5"
                  >
                    <span>Go to My Dashboard</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <>
                {errorMsg && (
                  <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {mode === 'signup' && (
                  <form onSubmit={handleRegister} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-2">
                        Choose Your Account Activity *
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {ROLE_OPTIONS.filter((opt) => enabledRoles.includes(opt.role)).map((opt) => {
                          const Icon = opt.Icon;
                          const active = selectedRole === opt.role;
                          return (
                            <button
                              key={opt.role}
                              type="button"
                              onClick={() => setSelectedRole(opt.role)}
                              className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-colors ${
                                active
                                  ? 'border-[#142B4A] bg-slate-50 ring-1 ring-[#142B4A]'
                                  : 'border-slate-200 hover:border-slate-300 bg-white'
                              }`}
                            >
                              <div
                                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                  active ? 'bg-[#F47B20] text-white' : 'bg-slate-100 text-[#142B4A]'
                                }`}
                              >
                                <Icon className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900">{opt.title}</div>
                                <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">{opt.desc}</div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Chinedu Okafor"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:border-[#142B4A] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number *</label>
                        <div className="relative">
                          <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="tel"
                            required
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="08012345678"
                            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs focus:border-[#142B4A] outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Email Address *</label>
                        <div className="relative">
                          <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@example.com"
                            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs focus:border-[#142B4A] outline-none"
                          />
                        </div>
                      </div>
                      {selectedRole !== 'customer' && (
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Business / Brand Name
                          </label>
                          <div className="relative">
                            <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={businessName}
                              onChange={(e) => setBusinessName(e.target.value)}
                              placeholder="Optional store or brand name"
                              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs focus:border-[#142B4A] outline-none"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Password *</label>
                        <div className="relative">
                          <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type={showPass ? 'text' : 'password'}
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Min 8 chars, upper, number, symbol"
                            className="w-full pl-9 pr-9 py-2.5 rounded-xl border border-slate-300 text-xs focus:border-[#142B4A] outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPass(!showPass)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                          >
                            {showPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Confirm Password *</label>
                        <input
                          type={showPass ? 'text' : 'password'}
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter password"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:border-[#142B4A] outline-none"
                        />
                      </div>
                    </div>

                    {password.length > 0 && (
                      <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-700">
                          Strength: <strong className={passwordCheck.level === 'strong' ? 'text-emerald-700' : 'text-[#F47B20]'}>{passwordCheck.label}</strong>
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {passwordCheck.feedback[0] || 'Ready for registration'}
                        </span>
                      </div>
                    )}

                    {challenge && (
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#142B4A]">{challenge.question}</span>
                          <button
                            type="button"
                            onClick={loadChallenge}
                            className="text-slate-400 hover:text-slate-700"
                            title="Refresh check"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <input
                          type="text"
                          inputMode="numeric"
                          required
                          value={challengeAnswer}
                          onChange={(e) => setChallengeAnswer(e.target.value)}
                          placeholder="Answer"
                          className="w-full sm:w-28 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-center font-bold focus:border-[#142B4A] outline-none"
                        />
                      </div>
                    )}

                    <PolicyAcceptanceGate
                      policyKeys={['general_terms', 'privacy_policy', 'buyer_policy']}
                      userEmail={email}
                      compact
                      title="Accept Terms & Policies to Create Account"
                    />

                    <button
                      type="submit"
                      disabled={submitting || !policiesSatisfied}
                      className="w-full py-3.5 rounded-xl bg-[#F47B20] hover:bg-orange-600 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-colors"
                    >
                      <span>{submitting ? 'Creating Free Account...' : `Create Free ${activeRoleMeta.title} Account`}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                )}

                {mode === 'login' && (
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Email Address or Phone *</label>
                      <input
                        type="text"
                        required
                        value={loginIdentifier}
                        onChange={(e) => setLoginIdentifier(e.target.value)}
                        placeholder="you@example.com or 080..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:border-[#142B4A] outline-none"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-bold text-slate-700">Password *</label>
                        <button
                          type="button"
                          onClick={() => setMode('reset')}
                          className="text-xs font-bold text-[#F47B20] hover:underline"
                        >
                          Forgot Password?
                        </button>
                      </div>
                      <input
                        type="password"
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:border-[#142B4A] outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3.5 rounded-xl bg-[#142B4A] hover:bg-slate-800 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-colors"
                    >
                      <span>{submitting ? 'Signing In...' : 'Sign In Securely'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                )}

                {mode === 'reset' && (
                  <form onSubmit={handleReset} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Registered Email Address *</label>
                      <input
                        type="email"
                        required
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:border-[#142B4A] outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setMode('login')}
                        className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
                      >
                        Back to Login
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="flex-1 py-2.5 rounded-xl bg-[#F47B20] hover:bg-orange-600 text-white text-xs font-extrabold"
                      >
                        {submitting ? 'Sending...' : 'Send Reset Link'}
                      </button>
                    </div>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
