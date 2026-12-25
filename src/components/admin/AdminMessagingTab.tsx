import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCheck,
  CheckCircle2,
  MessageSquare,
  Plus,
  Search,
  Send,
  ShoppingBag,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { useStore } from '../../store';
import { formatCurrency } from '../../lib/utils';

interface AdminMessagingTabProps {
  initialConversationId?: string | null;
  onJumpToOrder?: (orderNumber: string) => void;
}

const QUICK_MESSAGE_TEMPLATES = [
  {
    key: 'order_received',
    label: 'Order Received',
    body: 'Your order has been received and confirmed.',
  },
  {
    key: 'processing',
    label: 'Processing',
    body: 'Your order is currently being processed and packed.',
  },
  {
    key: 'dispatched',
    label: 'Dispatched',
    body: 'Your order has been dispatched to our courier.',
  },
  {
    key: 'on_the_way',
    label: 'On Its Way',
    body: 'Good news! Your order is on its way to your delivery address.',
  },
  {
    key: 'delivered',
    label: 'Delivered',
    body: 'Your order has been delivered. Thank you for shopping with Mega Store!',
  },
  {
    key: 'pod_reminder',
    label: 'POD Payment Reminder',
    body: 'Please complete your Pay on Delivery payment upon arrival.',
  },
];

export const AdminMessagingTab: React.FC<AdminMessagingTabProps> = ({
  initialConversationId,
  onJumpToOrder,
}) => {
  const {
    conversations,
    conversationMessages,
    orders,
    registeredUsers,
    currency,
    sendConversationMessage,
    markConversationRead,
    startAdminConversation,
    confirmPodOrderPayment,
    addToast,
  } = useStore();

  const [query, setQuery] = useState('');
  const [filterUnread, setFilterUnread] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(initialConversationId || '');
  const [draft, setDraft] = useState('');
  const [showNewChatPicker, setShowNewChatPicker] = useState(false);

  useEffect(() => {
    if (initialConversationId) {
      setSelectedId(initialConversationId);
    }
  }, [initialConversationId]);

  const sortedConversations = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...conversations]
      .filter((c) => {
        if (filterUnread && (c.unread_admin_count || 0) === 0) return false;
        if (!q) return true;
        return (
          c.customer_name.toLowerCase().includes(q) ||
          c.customer_email.toLowerCase().includes(q) ||
          c.customer_phone.toLowerCase().includes(q) ||
          (c.order_number || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime());
  }, [conversations, query, filterUnread]);

  const activeConversation = useMemo(
    () =>
      conversations.find((c) => c.id === selectedId) ||
      sortedConversations[0] ||
      null,
    [conversations, selectedId, sortedConversations]
  );

  useEffect(() => {
    if (activeConversation && activeConversation.unread_admin_count > 0) {
      markConversationRead(activeConversation.id, 'admin');
    }
  }, [activeConversation, markConversationRead]);

  const activeMessages = useMemo(() => {
    if (!activeConversation) return [];
    return conversationMessages
      .filter((m) => m.conversation_id === activeConversation.id)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  }, [conversationMessages, activeConversation]);

  const linkedOrder = useMemo(() => {
    if (!activeConversation) return null;
    return (
      orders.find(
        (o) =>
          (activeConversation.order_id && o.id === activeConversation.order_id) ||
          (activeConversation.order_number && o.order_number === activeConversation.order_number)
      ) || null
    );
  }, [orders, activeConversation]);

  const totalUnreadAdmin = useMemo(
    () => conversations.reduce((sum, c) => sum + (c.unread_admin_count || 0), 0),
    [conversations]
  );

  const handleSendCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConversation || !draft.trim()) return;
    sendConversationMessage(activeConversation.id, 'admin', draft.trim(), 'custom', 'Mega Store Admin');
    setDraft('');
    addToast('Message delivered to customer.', 'success');
  };

  const handleSendTemplate = (tpl: typeof QUICK_MESSAGE_TEMPLATES[number]) => {
    if (!activeConversation) return;
    const prefix = activeConversation.order_number ? `[${activeConversation.order_number}] ` : '';
    sendConversationMessage(
      activeConversation.id,
      'admin',
      `${prefix}${tpl.body}`,
      tpl.key,
      'Mega Store Admin'
    );
    addToast(`"${tpl.label}" update sent to ${activeConversation.customer_name}.`, 'success');
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Header Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-[#142B4A] flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#F47B20]" />
            <span>Real-Time Customer Messaging Inbox</span>
            {totalUnreadAdmin > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[#F47B20] text-white text-[10px] font-bold">
                {totalUnreadAdmin} Unread
              </span>
            )}
          </h2>
          <p className="text-[11px] text-slate-500">
            Bidirectional buyer-admin chat with one-click order status alerts and instant Pay on Delivery reminders.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewChatPicker((v) => !v)}
          className="px-3.5 py-2 rounded-xl bg-[#142B4A] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Start New Customer Chat</span>
        </button>
      </div>

      {/* Start New Chat Picker */}
      {showNewChatPicker && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <div className="font-bold text-[#142B4A] flex items-center gap-1.5">
            <UserPlus className="w-4 h-4 text-[#F47B20]" />
            <span>Pick an Order Buyer or Customer Account to Message</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto">
            {orders.slice(0, 9).map((ord) => (
              <button
                key={ord.id}
                type="button"
                onClick={() => {
                  const conv = startAdminConversation({
                    customerId: ord.customer_id,
                    customerName: ord.customer_name,
                    customerPhone: ord.customer_phone,
                    customerEmail: ord.customer_email,
                    orderId: ord.id,
                    orderNumber: ord.order_number,
                  });
                  setSelectedId(conv.id);
                  setShowNewChatPicker(false);
                }}
                className="p-3 rounded-xl border border-slate-200 hover:border-[#142B4A] text-left bg-slate-50 cursor-pointer"
              >
                <div className="font-mono font-bold text-[#142B4A]">{ord.order_number}</div>
                <div className="font-semibold text-slate-800">{ord.customer_name}</div>
                <div className="text-[11px] text-slate-500 truncate">{ord.customer_email}</div>
              </button>
            ))}
            {registeredUsers
              .filter((u) => u.role === 'customer')
              .slice(0, 6)
              .map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    const conv = startAdminConversation({
                      customerId: u.id,
                      customerName: u.full_name,
                      customerPhone: u.phone,
                      customerEmail: u.email,
                    });
                    setSelectedId(conv.id);
                    setShowNewChatPicker(false);
                  }}
                  className="p-3 rounded-xl border border-slate-200 hover:border-[#142B4A] text-left bg-white cursor-pointer"
                >
                  <div className="font-bold text-[#142B4A]">{u.full_name}</div>
                  <div className="text-[11px] text-slate-500 truncate">{u.email}</div>
                </button>
              ))}
          </div>
        </div>
      )}

      {/* Split Business Inbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Conversation List */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search buyer, phone, email, order #"
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#142B4A]"
              />
            </div>
            <button
              type="button"
              onClick={() => setFilterUnread((v) => !v)}
              className={`px-3 py-2 rounded-xl font-bold border cursor-pointer ${
                filterUnread
                  ? 'bg-[#F47B20] text-white border-[#F47B20]'
                  : 'bg-slate-50 text-slate-600 border-slate-200'
              }`}
            >
              Unread
            </button>
          </div>

          {sortedConversations.length === 0 ? (
            <div className="p-6 text-center text-slate-500 bg-slate-50 rounded-xl">
              No matching conversations yet. New orders automatically open a conversation thread here.
            </div>
          ) : (
            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {sortedConversations.map((conv) => {
                const isActive = activeConversation?.id === conv.id;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(conv.id);
                      if (conv.unread_admin_count > 0) markConversationRead(conv.id, 'admin');
                    }}
                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                      isActive
                        ? 'border-[#142B4A] bg-slate-50 ring-1 ring-[#142B4A]/15'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#142B4A] truncate">{conv.customer_name}</span>
                      {conv.unread_admin_count > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#F47B20] text-white text-[10px] font-bold">
                          {conv.unread_admin_count}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5 text-[11px] text-slate-500">
                      <span className="font-mono font-semibold text-[#F47B20]">
                        {conv.order_number || 'General Chat'}
                      </span>
                      <span>
                        {new Date(conv.last_message_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-slate-600 line-clamp-1 mt-1">{conv.last_message}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Conversation & Quick Templates */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 flex flex-col min-h-[580px]">
          {!activeConversation ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center text-slate-500">
              <MessageSquare className="w-10 h-10 text-slate-300 mb-3" />
              <p className="font-bold text-[#142B4A]">Select a customer conversation</p>
              <p className="mt-1">Or click &ldquo;Start New Customer Chat&rdquo; above to message any buyer.</p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-extrabold text-sm text-[#142B4A]">{activeConversation.customer_name}</div>
                  <div className="text-[11px] text-slate-500">
                    {activeConversation.customer_phone || 'No phone'} • {activeConversation.customer_email}
                  </div>
                </div>
                {linkedOrder && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-mono font-bold text-[#142B4A]">
                      {linkedOrder.order_number} • {formatCurrency(linkedOrder.total_amount, currency)}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-lg font-bold text-[10px] uppercase ${
                        linkedOrder.payment_status === 'paid'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {linkedOrder.payment_status === 'paid' ? 'PAID' : 'UNPAID POD'}
                    </span>
                    {linkedOrder.payment_status !== 'paid' && (
                      <button
                        type="button"
                        onClick={() => confirmPodOrderPayment(linkedOrder.id)}
                        className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Paid</span>
                      </button>
                    )}
                    {onJumpToOrder && (
                      <button
                        type="button"
                        onClick={() => onJumpToOrder(linkedOrder.order_number)}
                        className="px-3 py-1 rounded-lg border border-slate-300 text-[#142B4A] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ShoppingBag className="w-3 h-3" />
                        <span>View Order</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Message Timeline */}
              <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[340px] bg-[#F3F5F8]/70">
                {activeMessages.map((msg) => {
                  const isAdminSide = msg.sender_role === 'admin' || msg.sender_role === 'system';
                  return (
                    <div key={msg.id} className={`flex ${isAdminSide ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-2.5 space-y-1 shadow-xs ${
                          msg.sender_role === 'admin'
                            ? 'bg-[#142B4A] text-white'
                            : msg.sender_role === 'system'
                            ? 'bg-amber-50 border border-amber-200 text-amber-950'
                            : 'bg-white border border-slate-200 text-[#17202B]'
                        }`}
                      >
                        <div className={`text-[10px] font-bold ${msg.sender_role === 'admin' ? 'text-orange-300' : 'text-[#F47B20]'}`}>
                          {msg.sender_name}
                        </div>
                        <p className="leading-relaxed whitespace-pre-wrap">{msg.body}</p>
                        <div
                          className={`flex items-center justify-end gap-1 text-[10px] ${
                            msg.sender_role === 'admin' ? 'text-slate-300' : 'text-slate-400'
                          }`}
                        >
                          <span>
                            {new Date(msg.created_at).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {isAdminSide &&
                            (msg.delivery_status === 'read' ? (
                              <CheckCheck className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Check className="w-3 h-3" />
                            ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 6 One-Click Quick Templates */}
              <div className="px-4 py-3 border-t border-slate-100 bg-slate-50 space-y-2">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#F47B20]" />
                  <span>One-Click Customer Status Updates</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_MESSAGE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.key}
                      type="button"
                      onClick={() => handleSendTemplate(tpl)}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#F47B20] hover:text-[#F47B20] font-bold text-[11px] transition-colors cursor-pointer"
                    >
                      + {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Composer */}
              <form onSubmit={handleSendCustom} className="p-4 border-t border-slate-100 flex items-center gap-2">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`Message ${activeConversation.customer_name}...`}
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#142B4A]"
                />
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="px-4 py-2.5 rounded-xl bg-[#F47B20] disabled:opacity-50 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Message</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
