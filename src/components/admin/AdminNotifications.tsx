import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Mail, MessageSquare, Play, Send } from 'lucide-react';
import { useStore } from '../../store';

interface AdminNotificationsProps {
  adminToken: string;
}

interface NotificationTemplate {
  key: string;
  title: string;
  channel: 'whatsapp' | 'email' | 'both';
  subject: string;
  body: string;
  isActive: boolean;
}

interface NotificationLog {
  id: string;
  recipient: string;
  channel: 'whatsapp' | 'email';
  type: string;
  message: string;
  status: string;
  providerResponse?: string;
  createdAt: string;
}

export function AdminNotifications({ adminToken }: AdminNotificationsProps) {
  const { addToast } = useStore();
  const [templates, setTemplates] = useState<NotificationTemplate[]>([]);
  const [logs, setLogs] = useState<NotificationLog[]>([]);
  const [integrations, setIntegrations] = useState({ whatsappConfigured: false, emailConfigured: false });
  const [isRunningSweep, setIsRunningSweep] = useState(false);

  // Direct send state
  const [sendChannel, setSendChannel] = useState<'whatsapp' | 'email'>('whatsapp');
  const [recipient, setRecipient] = useState('');
  const [subject, setSubject] = useState('Mega Store Seller Notice');
  const [message, setMessage] = useState('');

  const loadNotifications = useCallback(async () => {
    try {
      const resp = await fetch('/api/admin/notifications', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        setTemplates(data.templates || []);
        setLogs(data.logs || []);
        setIntegrations(data.integrations || { whatsappConfigured: false, emailConfigured: false });
      }
    } catch {
      addToast('Failed to load notification templates & logs.', 'error');
    }
  }, [adminToken, addToast]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleSaveTemplate = async (tpl: NotificationTemplate) => {
    try {
      const resp = await fetch(`/api/admin/notifications/templates/${tpl.key}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          subject: tpl.subject,
          body: tpl.body,
          channel: tpl.channel,
          isActive: tpl.isActive,
        }),
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        addToast(`Saved template "${tpl.title}".`, 'success');
      } else {
        addToast(data.error || 'Could not update template.', 'error');
      }
    } catch {
      addToast('Server error updating template.', 'error');
    }
  };

  const handleRunReminderSweep = async () => {
    setIsRunningSweep(true);
    try {
      const resp = await fetch('/api/admin/subscriptions/run-reminders', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        addToast(
          `Reminder sweep finished (${data.processedCount || 0} deduplicated dispatches processed).`,
          'success'
        );
        await loadNotifications();
      } else {
        addToast(data.error || 'Reminder sweep failed.', 'error');
      }
    } catch {
      addToast('Unable to run automated reminder sweep.', 'error');
    } finally {
      setIsRunningSweep(false);
    }
  };

  const handleDirectSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipient.trim() || !message.trim()) return;
    try {
      const resp = await fetch('/api/admin/notifications/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          channel: sendChannel,
          recipient: recipient.trim(),
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      const data = await resp.json();
      addToast(data.message || 'Dispatched notification.', data.success ? 'success' : 'info');
      setMessage('');
      await loadNotifications();
    } catch {
      addToast('Failed to dispatch notification.', 'error');
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Header & Provider Status */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-extrabold text-[#17202B] flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#F47B20]" />
            <span>WhatsApp & Email Subscription Reminders</span>
          </h2>
          <p className="text-slate-500 mt-0.5">
            Automatically dispatches deduplicated reminders 3 days before expiry, on expiration day, 3 days after, and 7 days after.
          </p>
          <div className="flex flex-wrap gap-2 mt-2.5">
            <span
              className={`px-2.5 py-1 rounded-lg font-bold ${
                integrations.whatsappConfigured ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
              }`}
            >
              WhatsApp Cloud API: {integrations.whatsappConfigured ? 'Connected' : 'Not configured (WHATSAPP_API_TOKEN)'}
            </span>
            <span
              className={`px-2.5 py-1 rounded-lg font-bold ${
                integrations.emailConfigured ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
              }`}
            >
              Email (Resend API): {integrations.emailConfigured ? 'Connected' : 'Not configured (RESEND_API_KEY)'}
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={isRunningSweep}
          onClick={handleRunReminderSweep}
          className="px-4 py-2.5 rounded-xl bg-[#142B4A] hover:bg-[#1b3a63] text-white font-bold flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <Play className="w-4 h-4 text-[#F47B20]" />
          <span>{isRunningSweep ? 'Running Sweep...' : 'Run Due Reminder Sweep Now'}</span>
        </button>
      </div>

      {/* Reminder Templates */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {templates.map((tpl) => (
          <div key={tpl.key} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-sm text-[#17202B]">{tpl.title}</h3>
                <span className="font-mono text-[10px] text-slate-400">{tpl.key}</span>
              </div>
              <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={tpl.isActive}
                  onChange={(e) =>
                    setTemplates((prev) =>
                      prev.map((item) => (item.key === tpl.key ? { ...item, isActive: e.target.checked } : item))
                    )
                  }
                />
                <span>Active</span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Channel</label>
                <select
                  value={tpl.channel}
                  onChange={(e) =>
                    setTemplates((prev) =>
                      prev.map((item) =>
                        item.key === tpl.key ? { ...item, channel: e.target.value as any } : item
                      )
                    )
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
                >
                  <option value="both">WhatsApp & Email</option>
                  <option value="whatsapp">WhatsApp Only</option>
                  <option value="email">Email Only</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Email Subject</label>
                <input
                  type="text"
                  value={tpl.subject}
                  onChange={(e) =>
                    setTemplates((prev) =>
                      prev.map((item) => (item.key === tpl.key ? { ...item, subject: e.target.value } : item))
                    )
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-slate-600 block mb-1">
                Message Template (supports {'{{seller_name}}'}, {'{{store_name}}'}, {'{{amount}}'}, {'{{expiry_date}}'}, {'{{renewal_link}}'})
              </label>
              <textarea
                rows={3}
                value={tpl.body}
                onChange={(e) =>
                  setTemplates((prev) =>
                    prev.map((item) => (item.key === tpl.key ? { ...item, body: e.target.value } : item))
                  )
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>

            <button
              type="button"
              onClick={() => handleSaveTemplate(tpl)}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer"
            >
              Save Template
            </button>
          </div>
        ))}
      </div>

      {/* Send Manual Notice + Delivery Log */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleDirectSend} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit">
          <h3 className="text-sm font-extrabold text-[#17202B] flex items-center gap-2">
            <Send className="w-4 h-4 text-[#F47B20]" />
            <span>Send Direct Seller Notification</span>
          </h3>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSendChannel('whatsapp')}
              className={`flex-1 py-2 rounded-lg font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                sendChannel === 'whatsapp' ? 'bg-[#142B4A] text-white border-[#142B4A]' : 'border-slate-200'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={() => setSendChannel('email')}
              className={`flex-1 py-2 rounded-lg font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                sendChannel === 'email' ? 'bg-[#142B4A] text-white border-[#142B4A]' : 'border-slate-200'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email</span>
            </button>
          </div>
          <input
            type="text"
            required
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder={sendChannel === 'whatsapp' ? 'WhatsApp phone (e.g. 23480...)' : 'seller@email.com'}
            className="w-full px-3 py-2 rounded-xl border border-slate-300"
          />
          {sendChannel === 'email' && (
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Email subject"
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          )}
          <textarea
            rows={3}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Message body..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#F47B20] hover:bg-[#dc6a14] text-white font-bold cursor-pointer"
          >
            Send Notification
          </button>
        </form>

        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-[#17202B]">Notification Delivery Audit Log ({logs.length})</h3>
          {logs.length === 0 ? (
            <p className="text-slate-500">No reminders or messages logged yet.</p>
          ) : (
            <div className="overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full text-left">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Channel</th>
                    <th className="py-2 pr-3">Recipient</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 pr-3 font-bold uppercase">{log.channel}</td>
                      <td className="py-2.5 pr-3 font-mono">{log.recipient}</td>
                      <td className="py-2.5 pr-3">{log.type}</td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                            log.status === 'sent'
                              ? 'bg-emerald-100 text-emerald-800'
                              : log.status === 'not_configured'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-500">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
