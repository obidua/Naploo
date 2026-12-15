'use client';

import React, { useState } from 'react';
import {
  Building2, CheckCircle, ArrowRight, Clock, FileText, Send, ArrowLeft,
  Globe, Shield, TrendingUp, AlertCircle, Eye, Handshake,
} from 'lucide-react';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import Link from 'next/link';
import { submitEnquiry } from '@/lib/naploo';
import s from './apply.module.css';

type AppType = 'partner' | 'investor' | 'franchise';
type AppStatus = 'draft' | 'submitted' | 'under-review' | 'approved' | 'rejected';

interface Application {
  id: string;
  type: AppType;
  businessName: string;
  status: AppStatus;
  submittedAt: string;
  updatedAt: string;
  step: string;
}

const appTypes = [
  {
    type: 'partner' as AppType,
    icon: Building2,
    title: 'Become a partner',
    desc: 'Host Naploo pods at your venue. Hotels, airports, railway stations, malls and more.',
    benefits: ['Revenue sharing model', 'Technical support', 'Marketing partnership', 'Listed alongside verified pod properties'],
  },
  {
    type: 'investor' as AppType,
    icon: TrendingUp,
    title: 'Own pods',
    desc: 'Buy BIDUA pods and use them yourself, or lease them for use at Naploo locations. You receive an agreed share of bookings while they are in service.',
    benefits: ['Use at your own property or lease out', 'Lease and sublease agreement of up to 5 years', 'Booking and revenue reports', 'Revenue share depends on bookings and is not guaranteed'],
  },
  {
    type: 'franchise' as AppType,
    icon: Globe,
    title: 'Franchise partner',
    desc: 'Operate a Naploo franchise in your city, with support from our team.',
    benefits: ['City-level opportunity', 'Training program', 'Brand and marketing kit', 'Ongoing operational support'],
  },
];

const statusConfig: Record<AppStatus, { cls: string; label: string }> = {
  draft: { cls: 'stDraft', label: 'Draft' },
  submitted: { cls: 'stSubmitted', label: 'Submitted' },
  'under-review': { cls: 'stReview', label: 'Under review' },
  approved: { cls: 'stApproved', label: 'Approved' },
  rejected: { cls: 'stRejected', label: 'Rejected' },
};

// Applications are not loaded from an API yet; the list view shows its empty state.
const myApplications: Application[] = [];

const formSteps = ['Type', 'Business details', 'Location', 'Documents', 'Review'];

const processSteps = [
  { title: 'Apply online', desc: 'Fill out the application form with your details.', icon: FileText },
  { title: 'Review', desc: 'Our team reviews your application within 3-5 days.', icon: Clock },
  { title: 'Verification', desc: 'Document verification and site inspection.', icon: Shield },
  { title: 'Onboarding', desc: 'Setup and training begin.', icon: Handshake },
];

export default function ApplyPage() {
  const [view, setView] = useState<'home' | 'form' | 'list' | 'detail'>('home');
  const [selectedType, setSelectedType] = useState<AppType | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState('');
  const [reference, setReference] = useState('');

  // Form state
  const [form, setForm] = useState({
    businessName: '',
    ownerName: '',
    email: '',
    phone: '',
    businessType: '',
    gstNumber: '',
    city: '',
    state: '',
    address: '',
    pincode: '',
    venueType: '',
    existingBusiness: '',
    expectedPods: '5-10',
    investmentRange: '',
    message: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedType) return;
    setFormError('');
    setSending(true);
    const details = [
      `Business: ${form.businessName}`,
      form.businessType && `Type: ${form.businessType}`,
      form.gstNumber && `GST: ${form.gstNumber}`,
      `Location: ${[form.address, form.city, form.state, form.pincode].filter(Boolean).join(', ')}`,
      `Expected pods: ${form.expectedPods}`,
    ].filter(Boolean).join('\n');
    const r = await submitEnquiry({
      kind: selectedType,
      name: form.ownerName,
      email: form.email,
      phone: form.phone,
      subject: form.businessName,
      message: form.message || `Application to ${selectedType === 'partner' ? 'become a partner' : selectedType === 'investor' ? 'own pods' : 'become a franchise partner'}.`,
      details,
    });
    setSending(false);
    if ('error' in r) { setFormError(r.error); return; }
    setReference(r.reference);
    setSubmitted(true);
  };

  // === APPLICATION FORM ===
  if (view === 'form' && selectedType) {
    const appConfig = appTypes.find(a => a.type === selectedType)!;

    if (submitted) {
      return (
        <div className={s.page}>
          <div className={s.narrow}>
            <div className={s.card}>
              <div className={s.done}>
                <div className={s.doneIcon}><CheckCircle size={34} aria-hidden="true" /></div>
                <h1>Application submitted</h1>
                <p className={s.ref}>Reference: <strong>{reference}</strong></p>
                <p className={s.muted}>Our partnerships team will review your application and contact you on the email and phone you gave.</p>
                <button type="button" className={ui.btn} onClick={() => { setView('home'); setSubmitted(false); setCurrentStep(0); }}>
                  Back to applications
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
          <button type="button" className={s.back} onClick={() => { setView('home'); setCurrentStep(0); }}>
            <ArrowLeft size={18} aria-hidden="true" /> Back
          </button>

          {/* Step indicator */}
          <ol className={s.stepper} aria-label="Application progress">
            {formSteps.map((step, i) => (
              <li key={step} className={i === currentStep ? s.stepOn : i < currentStep ? s.stepDone : s.step} aria-current={i === currentStep ? 'step' : undefined}>
                {i < currentStep ? <CheckCircle size={16} aria-hidden="true" /> : <span className={s.stepNum}>{i + 1}</span>}
                {step}
              </li>
            ))}
          </ol>

          <div className={s.card}>
            <div className={s.formHead}>
              <div className={s.formIcon}><appConfig.icon size={24} aria-hidden="true" /></div>
              <div>
                <h1>{appConfig.title}</h1>
                <p className={s.muted}>Step {currentStep + 1} of {formSteps.length}</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className={s.form}>
              {/* Step 0: Type confirmed */}
              {currentStep === 0 && (
                <div className={s.stack}>
                  <p>You&apos;re applying as a <strong className={s.cap}>{selectedType}</strong>. Confirm to proceed.</p>
                  {selectedType === 'partner' && (
                    <p className={s.muted}>To list a pod property with full details such as space, power and facilities, use <Link href="/partner">List your property</Link>.</p>
                  )}
                  <div className={ui.panel}>
                    <h2 className={s.panelTitle}>What you get</h2>
                    <ul className={s.checks}>
                      {appConfig.benefits.map(b => (
                        <li key={b}><CheckCircle size={18} aria-hidden="true" /> {b}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* Step 1: Business Details */}
              {currentStep === 1 && (
                <div className={s.stack}>
                  <div className={s.row}>
                    <div className={s.field}>
                      <label htmlFor="ap-business">Business name *</label>
                      <input id="ap-business" type="text" value={form.businessName} onChange={e => setForm({...form, businessName: e.target.value})} placeholder="Your company name" required />
                    </div>
                    <div className={s.field}>
                      <label htmlFor="ap-owner">Owner / contact name *</label>
                      <input id="ap-owner" type="text" value={form.ownerName} onChange={e => setForm({...form, ownerName: e.target.value})} placeholder="Full name" required />
                    </div>
                  </div>
                  <div className={s.row}>
                    <div className={s.field}>
                      <label htmlFor="ap-email">Email *</label>
                      <input id="ap-email" type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} placeholder="business@example.com" required />
                    </div>
                    <div className={s.field}>
                      <label htmlFor="ap-phone">Phone *</label>
                      <input id="ap-phone" type="tel" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} placeholder="+91 98765 43210" required />
                    </div>
                  </div>
                  <div className={s.row}>
                    <div className={s.field}>
                      <label htmlFor="ap-type">Business type</label>
                      <select id="ap-type" value={form.businessType} onChange={e => setForm({...form, businessType: e.target.value})}>
                        <option value="">Select type</option>
                        <option value="hotel">Hotel / Lodge</option>
                        <option value="mall">Shopping Mall</option>
                        <option value="airport">Airport</option>
                        <option value="railway">Railway Station</option>
                        <option value="coworking">Co-working Space</option>
                        <option value="hospital">Hospital</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                    <div className={s.field}>
                      <label htmlFor="ap-gst">GST number <span className={s.opt}>(optional)</span></label>
                      <input id="ap-gst" type="text" value={form.gstNumber} onChange={e => setForm({...form, gstNumber: e.target.value})} placeholder="22AAAAA0000A1Z5" />
                    </div>
                  </div>
                </div>
              )}

              {/* Step 2: Location */}
              {currentStep === 2 && (
                <div className={s.stack}>
                  <div className={s.row}>
                    <div className={s.field}>
                      <label htmlFor="ap-city">City *</label>
                      <input id="ap-city" type="text" value={form.city} onChange={e => setForm({...form, city: e.target.value})} placeholder="Mumbai" required />
                    </div>
                    <div className={s.field}>
                      <label htmlFor="ap-state">State *</label>
                      <input id="ap-state" type="text" value={form.state} onChange={e => setForm({...form, state: e.target.value})} placeholder="Maharashtra" required />
                    </div>
                  </div>
                  <div className={s.field}>
                    <label htmlFor="ap-address">Full address *</label>
                    <textarea id="ap-address" value={form.address} onChange={e => setForm({...form, address: e.target.value})} rows={3} placeholder="Complete venue address" required />
                  </div>
                  <div className={s.row}>
                    <div className={s.field}>
                      <label htmlFor="ap-pin">Pincode</label>
                      <input id="ap-pin" type="text" value={form.pincode} onChange={e => setForm({...form, pincode: e.target.value})} placeholder="400001" />
                    </div>
                    <div className={s.field}>
                      <label htmlFor="ap-pods">Expected number of pods</label>
                      <select id="ap-pods" value={form.expectedPods} onChange={e => setForm({...form, expectedPods: e.target.value})}>
                        <option value="1-5">1 - 5 Pods</option>
                        <option value="5-10">5 - 10 Pods</option>
                        <option value="10-25">10 - 25 Pods</option>
                        <option value="25-50">25 - 50 Pods</option>
                        <option value="50+">50+ Pods</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 3: Documents */}
              {currentStep === 3 && (
                <div className={s.stack}>
                  <p className={s.muted}>You do not need to upload anything now. If we take your application forward, our team will ask for your business registration, PAN and venue photos.</p>
                  <div className={s.field}>
                    <label htmlFor="ap-notes">Additional notes</label>
                    <textarea id="ap-notes" value={form.message} onChange={e => setForm({...form, message: e.target.value})} rows={3} placeholder="Any additional information you'd like to share..." />
                  </div>
                </div>
              )}

              {/* Step 4: Review */}
              {currentStep === 4 && (
                <div className={s.stack}>
                  <h2 className={s.panelTitle}>Review your application</h2>
                  <dl className={s.review}>
                    {[
                      ['Application type', selectedType.charAt(0).toUpperCase() + selectedType.slice(1)],
                      ['Business name', form.businessName || '—'],
                      ['Contact', form.ownerName || '—'],
                      ['Email', form.email || '—'],
                      ['Phone', form.phone || '—'],
                      ['Location', form.city && form.state ? `${form.city}, ${form.state}` : '—'],
                      ['Expected pods', form.expectedPods],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className={s.warn}>
                    <AlertCircle size={20} aria-hidden="true" />
                    <span>Please review all details before submitting. Our team will contact you on the email and phone above.</span>
                  </p>
                </div>
              )}

              {formError && <p role="alert" style={{ color: '#b42318', fontSize: 14 }}>{formError}</p>}

              {/* Navigation */}
              <div className={s.nav}>
                <button
                  type="button"
                  onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
                  className={currentStep === 0 ? s.hidden : ui.btnOutline}
                >
                  Previous
                </button>
                {currentStep < formSteps.length - 1 ? (
                  <button type="button" onClick={() => setCurrentStep(currentStep + 1)} className={ui.btn}>
                    Next <ArrowRight size={18} aria-hidden="true" />
                  </button>
                ) : (
                  <button type="submit" className={ui.btn} disabled={sending}>
                    <Send size={18} aria-hidden="true" /> {sending ? 'Submitting' : 'Submit application'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // === MY APPLICATIONS VIEW ===
  if (view === 'list') {
    return (
      <div className={s.page}>
        <div className={s.narrow}>
          <button type="button" className={s.back} onClick={() => setView('home')}>
            <ArrowLeft size={18} aria-hidden="true" /> Back
          </button>

          <h1 className={s.title}>My applications</h1>
          <p className={s.muted}>Track the status of your submitted applications.</p>

          {myApplications.length === 0 ? (
            <div className={`${s.card} ${s.empty}`}>
              <FileText size={40} aria-hidden="true" />
              <h2 className={s.panelTitle}>No applications yet</h2>
              <p className={s.muted}>Start by choosing an application type.</p>
              <button type="button" className={ui.btn} onClick={() => setView('home')}>Apply now</button>
            </div>
          ) : (
            <div className={s.stack}>
              {myApplications.map(app => {
                const sc = statusConfig[app.status];
                const typeConfig = appTypes.find(t => t.type === app.type)!;
                return (
                  <div key={app.id} className={s.card}>
                    <div className={s.appTop}>
                      <div className={s.formIcon}><typeConfig.icon size={24} aria-hidden="true" /></div>
                      <div className={s.appInfo}>
                        <p className={s.mono}>{app.id}</p>
                        <h2 className={s.panelTitle}>{app.businessName}</h2>
                        <p className={`${s.muted} ${s.cap}`}>{app.type} application</p>
                        <p className={s.muted}>Current step: {app.step}</p>
                      </div>
                      <div className={s.appSide}>
                        <span className={`${s.badge} ${s[sc.cls]}`}>{sc.label}</span>
                        <p className={s.muted}>Updated {new Date(app.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className={s.progress}>
                      {['Submitted', 'Review', 'Verification', 'Decision'].map((step, i) => (
                        <div key={step} className={i < 2 ? s.progOn : s.progOff}>
                          <span />
                          {step}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // === HOME VIEW ===
  return (
    <div>
      <PageHero
        title="Grow with Naploo"
        subtitle="Whether you want to host pods, own them or run a franchise, apply here and our team will guide you through the next steps."
        image="/pods/home/pod-corridor.jpg"
      >
        <div className={s.heroBtns}>
          <a className={ui.btn} href="#paths">Choose your path <ArrowRight size={18} aria-hidden="true" /></a>
          <button type="button" className={ui.btnOutline} onClick={() => setView('list')}>
            <Eye size={18} aria-hidden="true" /> Track my applications
          </button>
        </div>
      </PageHero>

      <div className={ui.wrap}>
        <section id="paths" className={s.anchor} aria-labelledby="paths-title">
          <h2 id="paths-title" className={ui.h2}>Choose your path</h2>
          <p className={ui.lead}>Pick the application that fits how you want to work with Naploo.</p>
          <div className={`${ui.grid} ${ui.grid3} ${s.paths}`}>
            {appTypes.map(app => (
              <article key={app.type} className={s.path}>
                <div className={s.formIcon}><app.icon size={24} aria-hidden="true" /></div>
                <h3>{app.title}</h3>
                <p className={s.pathDesc}>{app.desc}</p>
                <ul className={s.checks}>
                  {app.benefits.map(b => (
                    <li key={b}><CheckCircle size={18} aria-hidden="true" /> {b}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => { setSelectedType(app.type); setView('form'); setCurrentStep(0); }}
                  className={ui.btn}
                >
                  Apply now <ArrowRight size={18} aria-hidden="true" />
                </button>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="process">
          <h2 id="process" className={ui.h2}>Application process</h2>
          <p className={ui.lead}>Four steps from application to onboarding.</p>
          <div className={`${ui.grid} ${ui.grid4} ${s.paths}`}>
            {processSteps.map(item => (
              <div key={item.title} className={ui.tile}>
                <item.icon size={26} aria-hidden="true" />
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <PortalCta title="Have questions first?" text="Talk to our partnerships team before you apply." href="/contact" label="Contact us" />
    </div>
  );
}
