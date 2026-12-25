import React, { useState } from 'react';
import { AlertCircle, Megaphone, Plus, Trash2 } from 'lucide-react';
import { AdminSidebar } from '../../components/AdminSidebar';
import { AdminAdsCampaignManager } from '../../components/admin/AdminAdsCampaignManager';
import { useStore } from '../../store';

export default function AdManagerPanel() {
  const {
    activeStaffRole,
    loginStaffWithPin,
    tickerNews,
    addTickerNews,
    removeTickerNews,
    addToast,
  } = useStore();

  const isAuthorized = activeStaffRole === 'ad_manager' || activeStaffRole === 'super_admin';

  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [newsTitle, setNewsTitle] = useState('');
  const [newsContent, setNewsContent] = useState('');
  const [newsCategory, setNewsCategory] = useState<'announcement' | 'deals' | 'flash_update' | 'financial'>('announcement');

  const handlePinLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    setIsLoggingIn(true);
    const res = await loginStaffWithPin('ad_manager', pinInput);
    if (!res.success) {
      setPinError(res.message || 'Incorrect PIN.');
    }
    setIsLoggingIn(false);
  };

  const handleAddTicker = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsTitle.trim() || !newsContent.trim()) return;
    addTickerNews({
      title: newsTitle.trim(),
      content: newsContent.trim(),
      category: newsCategory,
      is_active: true,
    });
    setNewsTitle('');
    setNewsContent('');
    addToast('Broadcast ticker published.', 'success');
  };

  if (!isAuthorized) {
    return (
      <div className="flex min-h-screen bg-[#142B4A]">
        <AdminSidebar activeRole="ad_manager" />
        <main className="flex-1 p-6 sm:p-12 flex items-center justify-center">
          <div className="w-full max-w-md bg-white rounded-3xl p-8 border border-slate-200 shadow-2xl text-center space-y-6">
            <div className="w-14 h-14 rounded-2xl bg-[#F47B20] text-white flex items-center justify-center mx-auto shadow-lg">
              <Megaphone className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900">Ad & Broadcast Manager (/%admin)</h2>
              <p className="text-xs text-slate-500 mt-1">
                Enter your assigned staff PIN configured by the Super Admin to manage promotional broadcasts and announcement tickers.
              </p>
            </div>

            <form onSubmit={handlePinLogin} className="space-y-4">
              <input
                type="password"
                maxLength={12}
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  setPinError('');
                }}
                placeholder="••••"
                className="w-full text-center text-2xl tracking-[0.4em] font-mono py-3.5 px-4 rounded-2xl border-2 border-slate-200 focus:border-[#F47B20] focus:outline-none bg-slate-50 font-bold"
                autoFocus
              />

              {pinError && (
                <div className="p-3 bg-rose-50 text-rose-700 text-xs rounded-xl flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{pinError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full bg-[#F47B20] hover:bg-[#dc6a14] text-white font-bold py-3.5 rounded-2xl text-xs transition cursor-pointer"
              >
                {isLoggingIn ? 'Verifying...' : 'Unlock Ad & Broadcast Console'}
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F3F5F8]">
      <AdminSidebar activeRole="ad_manager" />
      <main className="flex-1 p-6 sm:p-10 space-y-6 overflow-y-auto">
        <AdminAdsCampaignManager canEditPricing={activeStaffRole === 'super_admin'} />

        <div className="bg-white p-6 rounded-2xl border border-slate-200">
          <h2 className="text-lg sm:text-xl font-extrabold text-[#17202B]">
            Promotions & Announcement Ticker Manager
          </h2>
          <p className="text-xs text-slate-500">
            Publish marketplace-wide announcements, flash deal highlights, and seasonal news banners.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
          <form onSubmit={handleAddTicker} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 h-fit">
            <h2 className="text-sm font-extrabold text-[#17202B] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#F47B20]" />
              <span>Publish Announcement</span>
            </h2>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Headline *</label>
              <input
                type="text"
                required
                value={newsTitle}
                onChange={(e) => setNewsTitle(e.target.value)}
                placeholder="e.g. Weekend Electronics Sale"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Category</label>
              <select
                value={newsCategory}
                onChange={(e) => setNewsCategory(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="announcement">Announcement</option>
                <option value="deals">Deals</option>
                <option value="flash_update">Flash Update</option>
                <option value="financial">Seller Billing</option>
              </select>
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Message *</label>
              <textarea
                rows={3}
                required
                value={newsContent}
                onChange={(e) => setNewsContent(e.target.value)}
                placeholder="Announcement details..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#142B4A] hover:bg-[#1b3a63] text-white font-bold cursor-pointer"
            >
              Publish Broadcast
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-[#17202B]">Active Broadcast Items ({tickerNews.length})</h2>
            {tickerNews.length === 0 ? (
              <p className="text-slate-500 py-4">No active broadcast announcements.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {tickerNews.map((item) => (
                  <div key={item.id} className="py-3 flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{item.title}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-bold uppercase text-slate-600">
                          {item.category}
                        </span>
                      </div>
                      <p className="text-slate-600 mt-1">{item.content}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeTickerNews(item.id)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}