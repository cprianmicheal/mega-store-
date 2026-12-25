import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import {
  Shield,
  BookOpen,
  DollarSign,
  Megaphone,
  Lock,
  Key,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { TeamMemberAccount } from '../types';

export function TeamLogin() {
  const navigate = useNavigate();
  const { teamMembers, loginStaffWithPin } = useStore();

  const [selectedMember, setSelectedMember] = useState<TeamMemberAccount | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'super_admin':
        return Shield;
      case 'bookkeeper':
        return BookOpen;
      case 'money_checker':
        return DollarSign;
      case 'ad_manager':
        return Megaphone;
      default:
        return Lock;
    }
  };

  const handleSelectMember = (member: TeamMemberAccount) => {
    setSelectedMember(member);
    setPinInput('');
    setErrorMsg('');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember) return;
    if (!pinInput.trim()) {
      setErrorMsg('Please enter your assigned security PIN.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await loginStaffWithPin(selectedMember.role, pinInput.trim());
      if (res.success) {
        navigate(selectedMember.route);
      } else {
        setErrorMsg(res.message || 'Incorrect staff security PIN.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickKeypad = (digit: string) => {
    if (pinInput.length < 8) {
      setPinInput((prev) => prev + digit);
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#17202B] tracking-tight">
          Staff Role Portal Login
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto">
          Select your authorized operations role and enter the security PIN assigned by the Super Administrator.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {teamMembers.map((member) => {
          const Icon = getRoleIcon(member.role);
          const isSelected = selectedMember?.id === member.id;

          return (
            <button
              type="button"
              key={member.id}
              onClick={() => handleSelectMember(member)}
              className={`p-5 rounded-xl border text-left transition-all relative group ${
                isSelected
                  ? 'border-[#142B4A] bg-slate-50 shadow-md ring-2 ring-[#142B4A]/20'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm'
              }`}
            >
              <div className="flex items-start space-x-4">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                    isSelected
                      ? 'bg-[#142B4A] text-white'
                      : 'bg-slate-100 text-[#142B4A] group-hover:bg-slate-200'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#17202B] truncate">{member.name}</h3>
                    <span className="text-[11px] font-mono font-semibold text-[#142B4A] bg-slate-100 px-2 py-0.5 rounded">
                      {member.route}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{member.description}</p>
                  <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                    <span className="flex items-center space-x-1">
                      <Key className="w-3 h-3 text-[#F47B20]" />
                      <span>Server PIN Protected</span>
                    </span>
                    <span className="text-[#F47B20] font-bold inline-flex items-center">
                      <span>Sign In</span>
                      <ArrowRight className="w-3 h-3 ml-1" />
                    </span>
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {selectedMember && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-lg max-w-md mx-auto space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-[#142B4A] text-white flex items-center justify-center">
                {React.createElement(getRoleIcon(selectedMember.role), { className: 'w-5 h-5' })}
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#17202B]">{selectedMember.name}</h4>
                <span className="text-[11px] font-mono text-slate-500">Portal: {selectedMember.route}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedMember(null)}
              className="text-xs text-slate-400 hover:text-slate-700 font-semibold"
            >
              Cancel
            </button>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Enter Assigned Security PIN
              </label>
              <div className="relative">
                <input
                  type="password"
                  maxLength={12}
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="••••"
                  className="w-full text-center text-2xl tracking-[0.5em] font-mono py-3 px-4 rounded-xl border border-slate-300 focus:border-[#142B4A] focus:outline-none bg-slate-50 font-bold text-[#17202B]"
                  autoFocus
                />
                <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              </div>
              <p className="text-[11px] text-slate-500 mt-2">
                PINs are set by the Super Administrator inside Security & Staff Access.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    if (k === 'C') setPinInput('');
                    else if (k === '⌫') setPinInput((prev) => prev.slice(0, -1));
                    else handleQuickKeypad(k);
                  }}
                  className="py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm transition-colors"
                >
                  {k}
                </button>
              ))}
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#142B4A] hover:bg-[#1e3d66] disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm transition-colors flex items-center justify-center space-x-2"
            >
              <span>{submitting ? 'Verifying...' : `Unlock ${selectedMember.name}`}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
