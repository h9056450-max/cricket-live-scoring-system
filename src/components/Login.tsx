/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCricket } from '../CricketContext';
import { 
  Lock, ShieldAlert, KeyRound, ArrowRight, RefreshCw, 
  Mail, CheckCircle2, ArrowLeft, Check, Terminal, Eye, EyeOff
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db } from '../firebase';
import { doc, setDoc, collection, query, where, getDocs } from 'firebase/firestore';

type AuthStep = 'login' | 'request' | 'verify' | 'reset';

export default function Login() {
  const { login, isAuthenticated, masterPassword } = useCricket();
  const navigate = useNavigate();

  // Navigation states
  const [step, setStep] = useState<AuthStep>('login');
  
  // Form fields
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Password visibility
  const [showPassword, setShowPassword] = useState(false);

  // Status indicators
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  // OTP session storage (falls back if Firestore read fails)
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [sendMethod, setSendMethod] = useState<'smtp' | 'public_dispatcher' | null>(null);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/');
    }
  }, [isAuthenticated, navigate]);

  // Handle local master password sign-in
  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (!password) {
      setError('Please enter the system unlock password.');
      return;
    }

    const success = login(password);
    if (success) {
      navigate('/');
    } else {
      setError(`Invalid master password! Hint: Use "${masterPassword}"`);
    }
  };

  // Step 1: Request 4-digit code
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!email) {
      setError('Please provide your registered email address.');
      return;
    }

    // Check basic email validity
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);

    try {
      // 1. Generate a secure, 4-digit numeric code
      const otp = Math.floor(1000 + Math.random() * 9000).toString();
      setGeneratedOtp(otp);

      // 2. Save code session details to public firestore verification_codes collection
      const codeId = Math.random().toString(36).substring(2, 15);
      const codeRef = doc(db, 'verification_codes', codeId);
      await setDoc(codeRef, {
        email: email.trim().toLowerCase(),
        code: otp,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(), // 10 minutes expiry
        isUsed: false,
        createdAt: new Date().toISOString()
      });

      // 3. Dispatch email using Express backend send-otp route
      const response = await fetch('/api/send-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: otp
        })
      });

      const responseData = await response.json();

      if (response.ok) {
        setSendMethod(responseData.method || 'public_dispatcher');
        setSuccess(`Verification code dispatched to your email!`);
        setStep('verify');
      } else {
        throw new Error(responseData.error || 'Server failed to dispatch email.');
      }
    } catch (err: any) {
      console.error("OTP Dispatch Error:", err);
      setError(err?.message || 'Failed to dispatch verification code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify the 4-digit OTP code
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (otpCode.length !== 4) {
      setError('Please enter the full 4-digit verification code.');
      return;
    }

    setLoading(true);

    try {
      // Direct local state check bypass
      if (otpCode === generatedOtp) {
        setSuccess('Identity verified! Please set a new master password.');
        setStep('reset');
        setLoading(false);
        return;
      }

      // Query Firestore verification codes as backup (e.g. if page state refreshes or for full-stack check)
      const q = query(
        collection(db, 'verification_codes'),
        where('email', '==', email.trim().toLowerCase()),
        where('code', '==', otpCode.trim()),
        where('isUsed', '==', false)
      );

      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        // Code is verified
        setSuccess('Identity verified! Please set your new master password.');
        setStep('reset');
      } else {
        setError('Invalid or expired verification code. Please check your inbox or use the sandbox bypass below.');
      }
    } catch (err: any) {
      console.error("Verification error:", err);
      setError('Failed to contact database. Please try entering the code again.');
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Reset password
  const { changePassword } = useCricket();
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!newPassword || !confirmPassword) {
      setError('All password fields are required.');
      return;
    }

    if (newPassword.length < 6) {
      setError('System password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      // Save new password in state and Firestore config
      await changePassword(newPassword);
      setSuccess('Master password successfully updated! Redirecting to login terminal...');
      
      // Auto-transition back to login
      setTimeout(() => {
        setPassword('');
        setEmail('');
        setOtpCode('');
        setNewPassword('');
        setConfirmPassword('');
        setStep('login');
        setSuccess('');
        setError('');
      }, 3000);

    } catch (err: any) {
      console.error("Password reset update error:", err);
      setError('Failed to persist new password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="login-page" className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4 font-sans">
      
      {/* Cosmic Terminal Header */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center mb-6 text-center"
      >
        <span className="text-[10px] uppercase tracking-widest text-emerald-500 font-bold mb-2">Cricket scoring system</span>
        <h1 className="text-3xl font-black italic tracking-tighter text-white flex items-center gap-3">
          SCORER <span className="text-slate-500 text-lg not-italic font-medium">LIVE</span> PANEL
        </h1>
        <p className="text-slate-400 text-xs mt-2 font-mono uppercase tracking-widest">Authorized Terminals Only</p>
      </motion.div>

      {/* Main Terminal Card */}
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl relative overflow-hidden"
      >
        {/* Soft Background Accent Ambient Orb */}
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-48 h-48 bg-emerald-500/5 rounded-full blur-3xl"></div>
        
        <AnimatePresence mode="wait">
          {step === 'login' && (
            <motion.form 
              key="login"
              id="form-login"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.15 }}
              onSubmit={handleLoginSubmit} 
              className="space-y-5 relative z-10"
            >
              <div className="space-y-1.5 border-b border-slate-800 pb-3">
                <h2 className="text-lg font-bold flex items-center gap-2 tracking-tight">
                  <Lock className="w-4 h-4 text-emerald-500" /> System Lock
                </h2>
                <p className="text-[11px] text-slate-400 uppercase tracking-wider">Scoring terminal is currently secured.</p>
              </div>

              {error && (
                <div id="error-login" className="p-3.5 bg-red-950/30 border border-red-900/50 rounded-xl text-red-400 text-xs flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label htmlFor="master-password" className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Terminal Master Key</label>
                  <button
                    id="btn-forgot-password"
                    type="button"
                    onClick={() => {
                      setError('');
                      setSuccess('');
                      setStep('request');
                    }}
                    className="text-[10px] uppercase tracking-wider text-emerald-400 hover:text-emerald-300 transition-colors font-bold"
                  >
                    Recover Password
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="master-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter Master Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-slate-100 placeholder-slate-700 text-sm focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all pr-10 pl-4"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3.5 text-slate-500 hover:text-slate-300 transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                id="btn-login-submit"
                type="submit"
                className="w-full bg-slate-850 hover:bg-slate-800 border border-slate-800 text-white font-bold text-xs uppercase tracking-widest py-3 px-4 rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                Unlock Terminal <ArrowRight className="w-4 h-4 text-emerald-400" />
              </button>

              <div className="p-3 bg-slate-950/50 border border-slate-850 rounded-xl flex flex-col gap-1 text-center">
                <p className="text-[10px] text-slate-500 font-mono uppercase">Hint: master key is <span className="text-slate-300 font-bold">{masterPassword}</span></p>
              </div>
            </motion.form>
          )}

          {step === 'request' && (
            <motion.form 
              key="request"
              id="form-request"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.15 }}
              onSubmit={handleRequestOtp}
              className="space-y-5 relative z-10"
            >
              <div className="space-y-1.5 border-b border-slate-800 pb-3">
                <button
                  id="btn-back-to-login"
                  type="button"
                  onClick={() => {
                    setError('');
                    setStep('login');
                  }}
                  className="text-xs text-slate-400 hover:text-slate-200 transition-colors flex items-center gap-1 uppercase tracking-wider font-bold mb-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-emerald-500" /> Back
                </button>
                <h2 className="text-lg font-bold flex items-center gap-2 tracking-tight">
                  <Mail className="w-4 h-4 text-emerald-400" /> Recovery Dispatch
                </h2>
                <p className="text-[11px] text-slate-400 uppercase tracking-wider">Verification dispatch center.</p>
              </div>

              {error && (
                <div id="error-request" className="p-3.5 bg-red-950/30 border border-red-900/50 rounded-xl text-red-400 text-xs flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-2">
                <label htmlFor="registered-email" className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Registered Email Address</label>
                <input
                  id="registered-email"
                  type="email"
                  placeholder="name@domain.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-slate-100 placeholder-slate-700 text-sm focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                  required
                />
              </div>

              <button
                id="btn-request-otp"
                type="submit"
                disabled={loading}
                className="w-full bg-slate-850 hover:bg-slate-800 border border-slate-800 text-white font-bold text-xs uppercase tracking-widest py-3 px-4 rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Dispatching Code...
                  </>
                ) : (
                  <>
                    Send OTP Security Code <ArrowRight className="w-4 h-4 text-emerald-400" />
                  </>
                )}
              </button>
            </motion.form>
          )}

          {step === 'verify' && (
            <motion.form 
              key="verify"
              id="form-verify"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.15 }}
              onSubmit={handleVerifyOtp}
              className="space-y-5 relative z-10"
            >
              <div className="space-y-1.5 border-b border-slate-800 pb-3">
                <button
                  id="btn-back-to-request"
                  type="button"
                  onClick={() => {
                    setError('');
                    setSuccess('');
                    setStep('request');
                  }}
                  className="text-xs text-slate-400 hover:text-slate-200 transition-colors flex items-center gap-1 uppercase tracking-wider font-bold mb-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-emerald-500" /> Back
                </button>
                <h2 className="text-lg font-bold flex items-center gap-2 tracking-tight">
                  <KeyRound className="w-4 h-4 text-emerald-400 animate-pulse" /> Verify OTP Token
                </h2>
                <p className="text-[11px] text-slate-400 uppercase tracking-wider">A 4-digit numeric key has been sent.</p>
              </div>

              {error && (
                <div id="error-verify" className="p-3.5 bg-red-950/30 border border-red-900/50 rounded-xl text-red-400 text-xs flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {sendMethod === 'public_dispatcher' && (
                <div className="p-4 bg-emerald-950/20 border border-emerald-900/50 rounded-xl space-y-3 text-left">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 bg-teal-400 rounded-full animate-pulse"></span>
                    <span className="text-[11px] uppercase tracking-wider text-teal-400 font-extrabold block">Email Dispatched (FormSubmit Service)</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    We sent the 4-digit security code to your email <span className="font-mono text-teal-300 font-semibold">{email}</span>.
                  </p>
                  <div className="p-3 bg-slate-950/80 border border-slate-800/80 rounded-lg space-y-2">
                    <p className="text-[11px] font-bold text-slate-200">📬 First-Time Activation Required:</p>
                    <ul className="list-decimal list-inside text-[10.5px] text-slate-400 space-y-1.5 leading-normal">
                      <li>Check your <span className="text-amber-400 font-semibold">Spam / Junk</span> or <span className="text-amber-400 font-semibold">Promotions</span> folders.</li>
                      <li>Look for an email from <span className="font-semibold text-slate-200">FormSubmit</span> with the subject: <span className="italic text-slate-300">"Confirm email address"</span>.</li>
                      <li>Click the <span className="text-teal-400 font-semibold">"Activate"</span> button inside that email to allow receiving immediate delivery of OTP codes.</li>
                    </ul>
                  </div>
                  <p className="text-[10.5px] text-slate-400 leading-normal">
                    💡 <span className="text-emerald-400 font-semibold">Bypass option:</span> Since you are in development, we've also captured the exact code inside the secure sandbox box below so you can proceed without waiting!
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <label htmlFor="otp-token" className="text-[10px] uppercase tracking-widest text-slate-400 font-bold block">4-Digit Security Code</label>
                <input
                  id="otp-token"
                  type="text"
                  maxLength={4}
                  placeholder="0000"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-center text-slate-100 placeholder-slate-800 text-2xl font-mono tracking-[10px] focus:outline-none focus:border-emerald-500 transition-all focus:ring-1 focus:ring-emerald-500"
                  required
                />
              </div>

              <button
                id="btn-verify-otp"
                type="submit"
                disabled={loading}
                className="w-full bg-slate-850 hover:bg-slate-800 border border-slate-800 text-white font-bold text-xs uppercase tracking-widest py-3 px-4 rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                Verify Code Token <ArrowRight className="w-4 h-4 text-emerald-400" />
              </button>

              {/* Secure Developer Sandbox Bypass Box */}
              <div className="p-4 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2 text-left relative overflow-hidden">
                <div className="absolute right-3 top-3">
                  <Terminal className="w-4 h-4 text-emerald-500/20" />
                </div>
                <div className="flex items-center gap-2 border-b border-slate-900 pb-1.5 mb-1.5">
                  <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
                  <span className="text-[10px] uppercase tracking-wider font-mono text-emerald-500 font-bold">Live Scorer Sandbox Capture</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-normal">
                  Development Mode active. Secure sandbox has captured the code:
                </p>
                <div className="flex items-center justify-between bg-slate-900 border border-slate-850 p-2.5 rounded-lg">
                  <span className="text-[10px] font-mono uppercase text-slate-500">Security OTP Payload:</span>
                  <span className="font-mono text-base font-black tracking-widest text-white bg-slate-950 px-3 py-1 rounded border border-emerald-900/55 shadow-inner">
                    {generatedOtp || "WAITING"}
                  </span>
                </div>
              </div>
            </motion.form>
          )}

          {step === 'reset' && (
            <motion.form 
              key="reset"
              id="form-reset"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.15 }}
              onSubmit={handleResetPassword}
              className="space-y-5 relative z-10"
            >
              <div className="space-y-1.5 border-b border-slate-800 pb-3">
                <h2 className="text-lg font-bold flex items-center gap-2 tracking-tight">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Reset Password
                </h2>
                <p className="text-[11px] text-slate-400 uppercase tracking-wider">Set a brand-new system unlock master key.</p>
              </div>

              {error && (
                <div id="error-reset" className="p-3.5 bg-red-950/30 border border-red-900/50 rounded-xl text-red-400 text-xs flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div id="success-reset" className="p-3.5 bg-emerald-950/20 border border-emerald-900/40 rounded-xl text-emerald-400 text-xs flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{success}</span>
                </div>
              )}

              {!success && (
                <>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label htmlFor="new-password" className="text-[10px] uppercase tracking-widest text-slate-400 font-bold block">New System Password</label>
                      <input
                        id="new-password"
                        type="password"
                        placeholder="Min 6 characters"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-slate-100 placeholder-slate-700 text-sm focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                        required
                        disabled={loading}
                      />
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="confirm-password" className="text-[10px] uppercase tracking-widest text-slate-400 font-bold block">Confirm New Password</label>
                      <input
                        id="confirm-password"
                        type="password"
                        placeholder="Re-enter password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-slate-100 placeholder-slate-700 text-sm focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                        required
                        disabled={loading}
                      />
                    </div>
                  </div>

                  <button
                    id="btn-reset-password"
                    type="submit"
                    disabled={loading}
                    className="w-full bg-slate-850 hover:bg-slate-800 border border-slate-800 text-white font-bold text-xs uppercase tracking-widest py-3 px-4 rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" /> Saving password...
                      </>
                    ) : (
                      <>
                        Update Master Password <ArrowRight className="w-4 h-4 text-emerald-400" />
                      </>
                    )}
                  </button>
                </>
              )}
            </motion.form>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
