'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Ticket, Plus, Search, Filter, Clock, CheckCircle, AlertCircle,
  MessageSquare, ChevronRight, ArrowLeft, Send, Paperclip,
  CreditCard, MapPin, Settings, Shield, HelpCircle, Headphones,
  Phone, BookOpen, Mail,
} from 'lucide-react';
import { PageHero } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import s from './tickets.module.css';

type TicketStatus = 'open' | 'in-progress' | 'resolved' | 'closed';
type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';

interface TicketType {
  id: string;
  subject: string;
  category: string;
  status: TicketStatus;
  priority: TicketPriority;
  createdAt: string;
  updatedAt: string;
  messages: number;
  lastMessage: string;
}

const categories = [
  { icon: CreditCard, label: 'Booking and payment', value: 'booking' },
  { icon: MapPin, label: 'Pod issues', value: 'pod' },
  { icon: Settings, label: 'Account and settings', value: 'account' },
  { icon: Shield, label: 'Safety concern', value: 'safety' },
  { icon: HelpCircle, label: 'General enquiry', value: 'general' },
  { icon: Headphones, label: 'Technical issue', value: 'technical' },
];

const priorityClass: Record<TicketPriority, string> = {
  low: 'pLow',
  medium: 'pMedium',
  high: 'pHigh',
  urgent: 'pUrgent',
};

const statusConfig: Record<TicketStatus, { cls: string; icon: React.ElementType; label: string }> = {
  open: { cls: 'sOpen', icon: AlertCircle, label: 'Open' },
  'in-progress': { cls: 'sProg', icon: Clock, label: 'In progress' },
  resolved: { cls: 'sDone', icon: CheckCircle, label: 'Resolved' },
  closed: { cls: 'sClosed', icon: CheckCircle, label: 'Closed' },
};

// Sample tickets
const sampleTickets: TicketType[] = [
  {
    id: 'TK-1001',
    subject: 'Unable to extend booking at Mumbai Airport pod',
    category: 'booking',
    status: 'in-progress',
    priority: 'high',
    createdAt: '2026-03-15T10:30:00',
    updatedAt: '2026-03-16T14:20:00',
    messages: 4,
    lastMessage: 'Our team is looking into this. We\'ll update you shortly.',
  },
  {
    id: 'TK-1002',
    subject: 'Refund not received for cancelled booking BK-2934',
    category: 'booking',
    status: 'open',
    priority: 'medium',
    createdAt: '2026-03-14T08:15:00',
    updatedAt: '2026-03-14T08:15:00',
    messages: 1,
    lastMessage: 'I cancelled my booking 3 days ago but haven\'t received my refund.',
  },
  {
    id: 'TK-1003',
    subject: 'AC not working in Pod #45, Delhi Station',
    category: 'pod',
    status: 'resolved',
    priority: 'urgent',
    createdAt: '2026-03-10T22:00:00',
    updatedAt: '2026-03-11T06:30:00',
    messages: 6,
    lastMessage: 'Issue has been fixed. Thank you for reporting.',
  },
  {
    id: 'TK-1004',
    subject: 'How to change my registered phone number?',
    category: 'account',
    status: 'closed',
    priority: 'low',
    createdAt: '2026-03-08T12:00:00',
    updatedAt: '2026-03-09T09:00:00',
    messages: 3,
    lastMessage: 'Your phone number has been updated successfully.',
  },
];

export default function TicketsPage() {
  const [view, setView] = useState<'list' | 'create' | 'detail'>('list');
  const [selectedTicket, setSelectedTicket] = useState<TicketType | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Create ticket form
  const [newTicket, setNewTicket] = useState({
    category: '',
    subject: '',
    description: '',
    priority: 'medium' as TicketPriority,
    bookingId: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const filteredTickets = sampleTickets.filter(t => {
    if (filterStatus !== 'all' && t.status !== filterStatus) return false;
    if (searchQuery && !t.subject.toLowerCase().includes(searchQuery.toLowerCase()) && !t.id.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setSubmitted(true);
    }, 1500);
  };

  const formatDate = (d: string) => {
    const date = new Date(d);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHours < 1) return 'Just now';
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  };

  // === CREATE TICKET VIEW ===
  if (view === 'create') {
    if (submitted) {
      return (
        <div className={s.page}>
          <div className={s.narrow}>
            <div className={s.card}>
              <div className={s.done}>
                <div className={s.doneIcon}><CheckCircle size={34} aria-hidden="true" /></div>
                <h1>Ticket created</h1>
                <p className={s.ref}>Your ticket ID is <strong>TK-1005</strong></p>
                <p className={s.muted}>Our support team will respond within 2-4 hours.</p>
                <button type="button" className={ui.btn} onClick={() => { setSubmitted(false); setView('list'); setNewTicket({ category: '', subject: '', description: '', priority: 'medium', bookingId: '' }); }}>
                  View my tickets
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className={s.page}>
        <div className={s.narrow}>
          <button type="button" className={s.back} onClick={() => setView('list')}>
            <ArrowLeft size={18} aria-hidden="true" /> Back to tickets
          </button>

          <div className={s.card}>
            <h1 className={s.title}>Create a support ticket</h1>
            <p className={s.muted}>Describe your issue and we&apos;ll get back to you as soon as possible.</p>

            <form onSubmit={handleCreateTicket} className={s.form}>
              <fieldset className={s.fieldset}>
                <legend>Category</legend>
                <div className={s.cats}>
                  {categories.map(cat => (
                    <button
                      key={cat.value}
                      type="button"
                      aria-pressed={newTicket.category === cat.value}
                      onClick={() => setNewTicket({ ...newTicket, category: cat.value })}
                      className={newTicket.category === cat.value ? s.catOn : s.cat}
                    >
                      <cat.icon size={20} aria-hidden="true" />
                      <span>{cat.label}</span>
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className={s.field}>
                <label htmlFor="tk-subject">Subject</label>
                <input
                  id="tk-subject"
                  type="text"
                  value={newTicket.subject}
                  onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
                  placeholder="Brief description of your issue"
                  required
                />
              </div>

              <div className={s.field}>
                <label htmlFor="tk-booking">Booking ID <span className={s.opt}>(optional)</span></label>
                <input
                  id="tk-booking"
                  type="text"
                  value={newTicket.bookingId}
                  onChange={(e) => setNewTicket({ ...newTicket, bookingId: e.target.value })}
                  placeholder="e.g. BK-xxxx"
                />
              </div>

              <fieldset className={s.fieldset}>
                <legend>Priority</legend>
                <div className={s.prios}>
                  {(['low', 'medium', 'high', 'urgent'] as TicketPriority[]).map(p => (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={newTicket.priority === p}
                      onClick={() => setNewTicket({ ...newTicket, priority: p })}
                      className={newTicket.priority === p ? s.prioOn : s.prio}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className={s.field}>
                <label htmlFor="tk-desc">Description</label>
                <textarea
                  id="tk-desc"
                  value={newTicket.description}
                  onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
                  rows={5}
                  placeholder="Provide details about your issue. Include any relevant booking IDs, dates, or screenshots information."
                  required
                />
              </div>

              <p className={s.hint}><Paperclip size={18} aria-hidden="true" /> You can attach files after creating the ticket</p>

              <button
                type="submit"
                disabled={isSubmitting || !newTicket.category || !newTicket.subject}
                className={`${ui.btn} ${s.submit}`}
              >
                {isSubmitting ? (
                  <>
                    <span className={s.spin} aria-hidden="true" />
                    Creating ticket...
                  </>
                ) : (
                  <>
                    <Send size={18} aria-hidden="true" />
                    Submit ticket
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // === TICKET DETAIL VIEW ===
  if (view === 'detail' && selectedTicket) {
    const st = statusConfig[selectedTicket.status];
    return (
      <div className={s.page}>
        <div className={s.narrow}>
          <button type="button" className={s.back} onClick={() => { setView('list'); setSelectedTicket(null); }}>
            <ArrowLeft size={18} aria-hidden="true" /> Back to tickets
          </button>

          <div className={`${s.card} ${s.gap}`}>
            <div className={s.detailTop}>
              <div>
                <p className={s.mono}>{selectedTicket.id}</p>
                <h1 className={s.detailTitle}>{selectedTicket.subject}</h1>
              </div>
              <span className={`${s.badge} ${s[st.cls]}`}>
                <st.icon size={16} aria-hidden="true" />
                {st.label}
              </span>
            </div>
            <div className={s.meta}>
              <span>Category: <strong className={s.cap}>{selectedTicket.category}</strong></span>
              <span>Priority: <strong className={`${s.cap} ${s[priorityClass[selectedTicket.priority]]}`}>{selectedTicket.priority}</strong></span>
              <span>Created: {new Date(selectedTicket.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
            </div>
          </div>

          <div className={s.msgs}>
            <div className={s.card}>
              <div className={s.who}>
                <span className={s.avatar}>U</span>
                <div>
                  <p className={s.name}>You</p>
                  <p className={s.when}>{new Date(selectedTicket.createdAt).toLocaleString('en-IN')}</p>
                </div>
              </div>
              <p className={s.msg}>I&apos;m facing an issue with my booking. {selectedTicket.subject.toLowerCase()}. Please help me resolve this as soon as possible.</p>
            </div>

            {selectedTicket.messages > 1 && (
              <div className={`${s.card} ${s.support}`}>
                <div className={s.who}>
                  <span className={s.avatar}>N</span>
                  <div>
                    <p className={s.name}>Naploo Support</p>
                    <p className={s.when}>{new Date(selectedTicket.updatedAt).toLocaleString('en-IN')}</p>
                  </div>
                </div>
                <p className={s.msg}>{selectedTicket.lastMessage}</p>
              </div>
            )}
          </div>

          {selectedTicket.status !== 'closed' && (
            <div className={s.card}>
              <div className={s.field}>
                <label htmlFor="tk-reply">Your reply</label>
                <textarea id="tk-reply" rows={3} placeholder="Type your reply..." />
              </div>
              <div className={s.replyBar}>
                <button type="button" className={s.ghost}>
                  <Paperclip size={18} aria-hidden="true" /> Attach file
                </button>
                <button type="button" className={ui.btn}>
                  <Send size={18} aria-hidden="true" /> Send reply
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // === TICKET LIST VIEW ===
  return (
    <div>
      <PageHero
        title="Support tickets"
        subtitle="Track and manage your support requests, or raise a new one."
        image="/images/naploo-lobby.webp"
      >
        <div className={s.heroBtns}>
          <button type="button" className={ui.btn} onClick={() => setView('create')}>
            <Plus size={18} aria-hidden="true" /> New ticket
          </button>
        </div>
      </PageHero>

      <div className={ui.wrap}>
        <section aria-label="Ticket summary">
          <div className={s.stats}>
            {[
              { label: 'Total', count: sampleTickets.length },
              { label: 'Open', count: sampleTickets.filter(t => t.status === 'open').length },
              { label: 'In progress', count: sampleTickets.filter(t => t.status === 'in-progress').length },
              { label: 'Resolved', count: sampleTickets.filter(t => t.status === 'resolved' || t.status === 'closed').length },
            ].map(stat => (
              <div key={stat.label} className={s.stat}>
                <p>{stat.label}</p>
                <strong>{stat.count}</strong>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="your-tickets">
          <h2 id="your-tickets" className={ui.h2}>Your tickets</h2>
          <p className={ui.lead}>Search by ticket ID or subject, or filter by status.</p>

          <div className={s.searchRow}>
            <div className={s.searchBox}>
              <Search size={18} aria-hidden="true" />
              <label htmlFor="tk-search" className={s.sr}>Search tickets</label>
              <input
                id="tk-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by ticket ID or subject..."
              />
            </div>
            <button type="button" className={s.ghostBox} aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>
              <Filter size={18} aria-hidden="true" /> Filter
            </button>
          </div>

          {showFilters && (
            <div className={s.pills}>
              {['all', 'open', 'in-progress', 'resolved', 'closed'].map(status => (
                <button
                  key={status}
                  type="button"
                  aria-pressed={filterStatus === status}
                  onClick={() => setFilterStatus(status)}
                  className={filterStatus === status ? s.pillOn : s.pill}
                >
                  {status === 'all' ? 'All tickets' : status.replace('-', ' ')}
                </button>
              ))}
            </div>
          )}

          <div className={s.list}>
            {filteredTickets.length === 0 ? (
              <div className={`${s.card} ${s.empty}`}>
                <Ticket size={40} aria-hidden="true" />
                <h3>No tickets found</h3>
                <p className={s.muted}>Try adjusting your search or filters.</p>
              </div>
            ) : (
              filteredTickets.map(ticket => {
                const st = statusConfig[ticket.status];
                return (
                  <button
                    key={ticket.id}
                    type="button"
                    onClick={() => { setSelectedTicket(ticket); setView('detail'); }}
                    className={s.ticket}
                  >
                    <div className={s.tMain}>
                      <div className={s.tTop}>
                        <span className={s.mono}>{ticket.id}</span>
                        <span className={`${s.badge} ${s[priorityClass[ticket.priority]]}`}>{ticket.priority}</span>
                      </div>
                      <h3>{ticket.subject}</h3>
                      <p>{ticket.lastMessage}</p>
                    </div>
                    <div className={s.tSide}>
                      <span className={`${s.badge} ${s[st.cls]}`}>
                        <st.icon size={14} aria-hidden="true" />
                        {st.label}
                      </span>
                      <span className={s.tMeta}><MessageSquare size={14} aria-hidden="true" />{ticket.messages} <span>{formatDate(ticket.updatedAt)}</span></span>
                      <ChevronRight size={18} aria-hidden="true" />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        <section aria-labelledby="help">
          <div className={ui.panel}>
            <h2 id="help" className={s.helpTitle}>Need immediate help?</h2>
            <p className={s.muted}>For urgent issues, reach us directly.</p>
            <div className={s.helpBtns}>
              <a href="tel:+919876543210" className={ui.btnOutline}><Phone size={18} aria-hidden="true" /> Call us</a>
              <Link href="/help" className={ui.btnOutline}><BookOpen size={18} aria-hidden="true" /> Help center</Link>
              <Link href="/contact" className={ui.btnOutline}><Mail size={18} aria-hidden="true" /> Contact us</Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
