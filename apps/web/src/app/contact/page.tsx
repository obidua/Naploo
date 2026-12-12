'use client';

import React, { useState } from 'react';
import { submitEnquiry } from '@/lib/naploo';
import { PageHero } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import s from './contact.module.css';
import {
  Phone, Mail, MapPin, Send, MessageSquare,
  Twitter, Instagram, Facebook, MessageCircle, ArrowRight
} from 'lucide-react';
import { COMPANY, EMAILS, PHONES, ADDRESS, SOCIAL } from '@/data/company';

const contactMethods = [
  {
    icon: Phone,
    title: 'Phone',
    description: 'Mon-Sat, 9am-6pm IST',
    value: PHONES.primary,
    action: `tel:${PHONES.primaryRaw}`
  },
  {
    icon: Mail,
    title: 'Email',
    description: 'We reply within 24 hours',
    value: EMAILS.support,
    action: `mailto:${EMAILS.support}`
  },
  {
    icon: MapPin,
    title: 'Office',
    description: 'Visit us at our headquarters',
    value: `${ADDRESS.city}, ${ADDRESS.state}`,
    action: '/about'
  },
  {
    icon: MessageSquare,
    title: 'Help centre',
    description: 'Answers to common questions',
    value: 'Visit the help centre',
    action: '/help'
  }
];

const offices = [
  {
    city: `${COMPANY.brand} HQ — ${ADDRESS.city}`,
    address: `${ADDRESS.line1}, ${ADDRESS.line2}`,
    phone: PHONES.primary,
    isPrimary: true
  }
];

const faqs = [
  {
    q: 'How do I book a pod?',
    a: 'Download the Naploo app, sign up with your phone number, select a location, choose your pod, and book instantly. Payment can be made via UPI, cards, or wallet.'
  },
  {
    q: 'What is the cancellation policy?',
    a: 'Free cancellation up to 2 hours before check-in. After that, 50% of the booking amount will be charged.'
  },
  {
    q: 'Are the pods safe and hygienic?',
    a: 'Absolutely! All pods are sanitized after each guest. We follow strict hygiene protocols and each pod has individual climate control.'
  },
  {
    q: 'Can I extend my booking?',
    a: 'Yes, you can extend your booking through the app if the pod is available. Extensions are charged at the regular hourly rate.'
  }
];

export default function ContactPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [reference, setReference] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    const r = await submitEnquiry({
      kind: 'contact',
      name: formData.name,
      email: formData.email,
      phone: formData.phone || undefined,
      subject: formData.subject || undefined,
      message: formData.message,
    });
    setIsSubmitting(false);
    if ('error' in r) { setError(r.error); return; }
    setReference(r.reference);
    setIsSubmitted(true);
    setFormData({ name: '', email: '', phone: '', subject: '', message: '' });
  };

  return (
    <>
      <PageHero title="We'd love to hear from you" subtitle="Have a question, feedback, or need support? Our team is here to help." />
      <div className={ui.wrap}>
        <section>
          <div className={s.methods}>
            {contactMethods.map((method, index) => (
              <a key={index} href={method.action} className={s.method}>
                <method.icon size={22} />
                <h3>{method.title}</h3>
                <p>{method.description}</p>
                <strong>{method.value}</strong>
              </a>
            ))}
          </div>
        </section>

        <section className={s.two}>
          <div>
            <h2 className={ui.h2}>Drop us a message</h2>
            <p className={ui.lead}>Fill out the form below and we&apos;ll get back to you within 24 hours.</p>

            {isSubmitted ? (
              <div className={s.done}>
                <Send size={28} />
                <h3>Message sent</h3>
                <p>Thank you for reaching out. Your reference is <strong>{reference}</strong>. We&apos;ll get back to you within 24 hours.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className={s.form}>
                {error && <p role="alert" style={{ color: '#b42318', fontSize: 14 }}>{error}</p>}
                <div className={s.row}>
                  <div>
                    <label>Full name</label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({...formData, name: e.target.value})}
                      className={s.input}
                      placeholder="John Doe"
                      required
                    />
                  </div>
                  <div>
                    <label>Phone number</label>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({...formData, phone: e.target.value})}
                      className={s.input}
                      placeholder="+91 98765 43210"
                    />
                  </div>
                </div>

                <div>
                  <label>Email address</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({...formData, email: e.target.value})}
                    className={s.input}
                    placeholder="john@example.com"
                    required
                  />
                </div>

                <div>
                  <label>Subject</label>
                  <select
                    value={formData.subject}
                    onChange={(e) => setFormData({...formData, subject: e.target.value})}
                    className={s.input}
                    required
                  >
                    <option value="">Select a topic</option>
                    <option value="booking">Booking help</option>
                    <option value="partnership">Partnership inquiry</option>
                    <option value="feedback">Feedback</option>
                    <option value="complaint">Complaint</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label>Message</label>
                  <textarea
                    value={formData.message}
                    onChange={(e) => setFormData({...formData, message: e.target.value})}
                    rows={5}
                    className={s.input}
                    placeholder="How can we help you?"
                    required
                  />
                </div>

                <button type="submit" disabled={isSubmitting} className={`${ui.btn} ${s.submit}`}>
                  {isSubmitting ? 'Sending...' : (<>Send message <Send size={18} /></>)}
                </button>
              </form>
            )}
          </div>

          <div>
            <h2 className={ui.h2}>Visit our office</h2>
            <div className={s.stack} style={{ marginTop: 14 }}>
              {offices.map((office, index) => (
                <div key={index} className={`${ui.tile} ${s.office}`}>
                  <MapPin size={22} />
                  <h3>{office.city}</h3>
                  <p>{office.address}</p>
                  <a href={`tel:${office.phone}`}>{office.phone}</a>
                </div>
              ))}
              <div className={ui.panel}>
                <h3 style={{ margin: 0, fontSize: 16, color: '#17301f' }}>Follow us</h3>
                <div className={s.social}>
                  {[
                    { icon: Twitter, href: SOCIAL.twitter, label: 'X (Twitter)' },
                    { icon: Instagram, href: SOCIAL.instagram, label: 'Instagram' },
                    { icon: Facebook, href: SOCIAL.facebook, label: 'Facebook' },
                    { icon: MessageCircle, href: SOCIAL.whatsapp, label: 'WhatsApp' }
                  ].map((social, index) => (
                    <a key={index} href={social.href} target="_blank" rel="noopener noreferrer" aria-label={social.label}>
                      <social.icon size={20} />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section>
          <h2 className={ui.h2}>Frequently asked questions</h2>
          <p className={ui.lead}>Quick answers to what travellers ask most.</p>
          {faqs.map((faq, index) => (
            <div key={index} className={s.faq}>
              <h3>{faq.q}</h3>
              <p>{faq.a}</p>
            </div>
          ))}
          <a href="/help" className={s.more}>
            Can&apos;t find what you&apos;re looking for? Visit our help centre
            <ArrowRight size={16} />
          </a>
        </section>
      </div>
    </>
  );
}
