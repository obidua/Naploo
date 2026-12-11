'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  BarChart3, CheckCircle, Clock, ExternalLink, FileText, Info, MapPin, Minus, Plus,
  ShieldCheck, ShoppingBag, Users, Calculator, Headset,
} from 'lucide-react';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import s from './investor.module.css';

const faqs = [
  { q: 'Why does revenue share vary from 35% to 60%?', a: 'It depends on location type, city tier, property rental costs and operating expenses. Airport locations in metro cities have higher costs and a lower share, while tech parks in Tier-2 cities may offer a higher share.' },
  { q: 'What happens if my pods do not generate enough revenue?', a: 'Returns depend on occupancy and are not guaranteed. Under the lease, if the 3x return target is not reached within the standard 3-year tenure, the tenure extends until it is reached, as set out in the lease agreement.' },
  { q: 'Can I choose which location my pods go to?', a: 'Yes, you can take part in specific pool opportunities. Each announcement shows the location details and revenue share percentage before you commit.' },
  { q: 'What is the scrap policy?', a: 'After the lease tenure ends (3 years or when 3x is reached), the physical pods become property of BIDUA Industries, as agreed in the lease and scrap policy.' },
  { q: 'How are payouts processed?', a: 'Payouts are made to your registered bank account, and you can track pending and completed payouts in your dashboard.' },
];

export default function BuyPodsPage() {
  const [podSets, setPodSets] = useState(1);
  const [occupancyHours, setOccupancyHours] = useState(18);
  const [hourlyRate, setHourlyRate] = useState(150);
  const [revenueShare, setRevenueShare] = useState(50); // 35% to 60% variable (lease mode)
  // Operator mode: 'self' = user buys pod and operates at own location (100% revenue)
  //                'lease' = lease to Naploo pool (35-60% share) — Coming Soon
  const [mode, setMode] = useState<'self' | 'lease'>('self');

  const POD_SET_COST = 600000; // 6 Lakh per pod set
  const MIN_SHARE = 35;
  const MAX_SHARE = 60;
  const GUARANTEED_MULTIPLIER = 3; // 3x guarantee (lease mode only)
  const TENURE_YEARS = 3;

  const effectiveShare = mode === 'self' ? 100 : revenueShare;

  const calculations = useMemo(() => {
    const buyerShare = effectiveShare / 100;
    const totalInvestment = podSets * POD_SET_COST;
    const dailyGrossRevenue = podSets * 2 * occupancyHours * hourlyRate; // 2 pods per set
    const dailyBuyerEarnings = dailyGrossRevenue * buyerShare;
    const monthlyBuyerEarnings = dailyBuyerEarnings * 30;
    const yearlyBuyerEarnings = dailyBuyerEarnings * 365;
    const threeYearEarnings = yearlyBuyerEarnings * TENURE_YEARS;
    const guaranteedReturn = totalInvestment * GUARANTEED_MULTIPLIER;
    const roi = (threeYearEarnings / totalInvestment) * 100;
    const breakEvenDays = Math.ceil(totalInvestment / dailyBuyerEarnings);
    const breakEvenMonths = (breakEvenDays / 30).toFixed(1);

    return {
      totalInvestment,
      dailyGrossRevenue,
      dailyBuyerEarnings,
      monthlyBuyerEarnings,
      yearlyBuyerEarnings,
      threeYearEarnings,
      guaranteedReturn,
      roi,
      breakEvenDays,
      breakEvenMonths,
      achieves3x: threeYearEarnings >= guaranteedReturn
    };
  }, [podSets, occupancyHours, hourlyRate, effectiveShare]);

  const formatCurrency = (amount: number) => {
    if (amount >= 10000000) {
      return String.fromCharCode(8377) + (amount / 10000000).toFixed(2) + ' Cr';
    } else if (amount >= 100000) {
      return String.fromCharCode(8377) + (amount / 100000).toFixed(2) + ' Lakh';
    }
    return String.fromCharCode(8377) + amount.toLocaleString('en-IN');
  };

  return (
    <div>
      <PageHero
        title="Buy pods and earn from every stay"
        subtitle="Purchase BIDUA sleeping pods and choose your path: operate them yourself at your own location and keep 100% of revenue, or lease them to Naploo for a 35–60% revenue share under the lease and scrap policy."
        image="/images/space-pod.webp"
      >
        <div className={s.heroBtns}>
          <a className={ui.btn} href="#calculator">Try the calculator</a>
          <Link className={ui.btnOutline} href="/contact"><Headset size={18} aria-hidden="true" /> Talk to our team</Link>
        </div>
      </PageHero>

      <div className={ui.wrap}>
        <section aria-labelledby="how">
          <h2 id="how" className={ui.h2}>How pod ownership works</h2>
          <p className={ui.lead}>Four steps from purchase to earning. Investor onboarding is open.</p>
          <ol className={s.steps}>
            <li>
              <Calculator size={26} aria-hidden="true" />
              <h3>Buy pod sets</h3>
              <p>Purchase pod sets at Rs.6 Lakh each. Each set contains 2 premium sleeping pods.</p>
            </li>
            <li>
              <MapPin size={26} aria-hidden="true" />
              <h3>We deploy your pods</h3>
              <p>Naploo finds locations such as hotels, airports and malls, and deploys your pods on your behalf.</p>
            </li>
            <li>
              <Users size={26} aria-hidden="true" />
              <h3>Travellers book them</h3>
              <p>You receive a 35–60% share of booking revenue based on location, or self-operate and keep 100%.</p>
            </li>
            <li>
              <ShieldCheck size={26} aria-hidden="true" />
              <h3>Lease terms protect you</h3>
              <p>The lease includes a 3x return target. If it is not reached in 3 years, the tenure extends, as set out in the lease.</p>
            </li>
          </ol>
        </section>

        <section id="calculator" className={s.anchor} aria-labelledby="calc">
          <h2 id="calc" className={ui.h2}>Calculate your earnings</h2>
          <p className={ui.lead}>Adjust the controls to see projected earnings. These are estimates, not promises.</p>

          <div className={s.calc}>
            <div className={s.card}>
              <h3 className={s.cardTitle}><Calculator size={20} aria-hidden="true" /> Configure your purchase</h3>

              <div className={s.tabs} role="group" aria-label="Operating mode">
                <button type="button" aria-pressed={mode === 'self'} className={mode === 'self' ? s.tabOn : s.tab} onClick={() => setMode('self')}>
                  Self-operate (100%)
                </button>
                <button type="button" aria-pressed={mode === 'lease'} className={mode === 'lease' ? s.tabOn : s.tab} onClick={() => setMode('lease')}>
                  Lease to Naploo
                </button>
              </div>

              <p className={s.note}>
                <CheckCircle size={18} aria-hidden="true" />
                {mode === 'self' ? (
                  <span>You buy pods from BIDUA Pods and run them at your own location, keeping <strong>100% of revenue</strong>.</span>
                ) : (
                  <span>You buy pods and lease them to Naploo for a <strong>35–60% revenue share</strong>, with a 3x return target under the lease and scrap policy.</span>
                )}
              </p>

              <div className={s.field}>
                <div className={s.fieldHead}>
                  <label htmlFor="inv-sets">Pod sets <span className={s.muted}>({podSets * 2} pods)</span></label>
                  <output htmlFor="inv-sets">{podSets}</output>
                </div>
                <div className={s.stepper}>
                  <button type="button" onClick={() => setPodSets(Math.max(1, podSets - 1))} aria-label="Decrease pod sets"><Minus size={18} aria-hidden="true" /></button>
                  <input id="inv-sets" type="range" min="1" max="20" value={podSets} onChange={(e) => setPodSets(parseInt(e.target.value))} />
                  <button type="button" onClick={() => setPodSets(Math.min(20, podSets + 1))} aria-label="Increase pod sets"><Plus size={18} aria-hidden="true" /></button>
                </div>
              </div>

              {mode === 'lease' && (
                <div className={s.field}>
                  <div className={s.fieldHead}>
                    <label htmlFor="inv-share">Revenue share <span className={s.muted}>(varies by location, city and costs)</span></label>
                    <output htmlFor="inv-share">{revenueShare}%</output>
                  </div>
                  <input id="inv-share" type="range" min={MIN_SHARE} max={MAX_SHARE} value={revenueShare} onChange={(e) => setRevenueShare(parseInt(e.target.value))} />
                  <div className={s.scale}><span>35%</span><span>47%</span><span>60%</span></div>
                </div>
              )}

              <div className={s.field}>
                <div className={s.fieldHead}>
                  <label htmlFor="inv-occ">Daily occupancy</label>
                  <output htmlFor="inv-occ">{occupancyHours}h</output>
                </div>
                <input id="inv-occ" type="range" min="8" max="22" value={occupancyHours} onChange={(e) => setOccupancyHours(parseInt(e.target.value))} />
                <div className={s.scale}><span>8h</span><span>15h</span><span>22h</span></div>
              </div>

              <div className={s.field}>
                <div className={s.fieldHead}>
                  <label htmlFor="inv-rate">Hourly rate</label>
                  <output htmlFor="inv-rate">₹{hourlyRate}</output>
                </div>
                <input id="inv-rate" type="range" min="99" max="299" step="10" value={hourlyRate} onChange={(e) => setHourlyRate(parseInt(e.target.value))} />
                <div className={s.scale}><span>₹99</span><span>₹150</span><span>₹299</span></div>
              </div>

              <div className={s.total}>
                <div>
                  <span className={s.totalLabel}>Total purchase cost</span>
                  <span className={s.muted}>{podSets} × ₹6,00,000</span>
                </div>
                <strong>{formatCurrency(calculations.totalInvestment)}</strong>
              </div>
              <a className={`${ui.btn} ${s.fullBtn}`} href="https://biduapods.com/products" target="_blank" rel="noopener noreferrer">
                <ShoppingBag size={18} aria-hidden="true" /> Buy pods on BIDUA Pods <ExternalLink size={16} aria-hidden="true" />
              </a>
            </div>

            <div className={s.card}>
              <h3 className={s.cardTitle}>
                <BarChart3 size={20} aria-hidden="true" /> Your projected earnings
                <span className={s.chip}>{mode === 'self' ? '100% yours' : `${revenueShare}% lease share`}</span>
              </h3>

              <div className={s.metrics}>
                <div><span>Daily gross</span><strong>{formatCurrency(calculations.dailyGrossRevenue)}</strong></div>
                <div className={s.green}><span>Daily ({effectiveShare}%)</span><strong>{formatCurrency(calculations.dailyBuyerEarnings)}</strong></div>
                <div className={s.green}><span>Monthly</span><strong>{formatCurrency(calculations.monthlyBuyerEarnings)}</strong></div>
                <div className={s.green}><span>Yearly</span><strong>{formatCurrency(calculations.yearlyBuyerEarnings)}</strong></div>
              </div>

              <div className={s.threeYear}>
                <span>3-year total</span>
                <strong>{formatCurrency(calculations.threeYearEarnings)}</strong>
              </div>

              <div className={s.metrics}>
                <div><span>Break-even</span><strong>{calculations.breakEvenMonths} months</strong></div>
                <div><span>3-year ROI</span><strong>{calculations.roi.toFixed(0)}%</strong></div>
              </div>

              {mode === 'self' ? (
                <p className={s.note}><CheckCircle size={18} aria-hidden="true" /><span>Self-operated: 100% of revenue, and you own and run the pods at your location.</span></p>
              ) : calculations.achieves3x ? (
                <p className={s.note}><CheckCircle size={18} aria-hidden="true" /><span>At these inputs the 3x target of {formatCurrency(calculations.guaranteedReturn)} is reached within the 3-year tenure.</span></p>
              ) : (
                <p className={`${s.note} ${s.warn}`}><Info size={18} aria-hidden="true" /><span>At these inputs the tenure may extend until the 3x target of {formatCurrency(calculations.guaranteedReturn)} is reached, per the lease terms.</span></p>
              )}
              <p className={s.disclaimer}>Returns depend on occupancy, pricing and location, and are not guaranteed. Figures above are illustrative projections only.</p>
            </div>
          </div>
        </section>

        <section aria-labelledby="split">
          <h2 id="split" className={ui.h2}>Revenue sharing model</h2>
          <p className={ui.lead}>How booking revenue is shared when you lease pods to Naploo.</p>
          <div className={s.splitGrid}>
            <div className={s.splitCard}>
              <div className={s.pct}>35–60%</div>
              <div>
                <h3>Pod owner (you)</h3>
                <p className={s.muted}>Your share of every booking</p>
                <ul className={s.checks}>
                  <li><CheckCircle size={18} aria-hidden="true" /> Direct revenue from pod bookings</li>
                  <li><CheckCircle size={18} aria-hidden="true" /> Payouts to your bank account</li>
                  <li><CheckCircle size={18} aria-hidden="true" /> Earnings dashboard</li>
                  <li><CheckCircle size={18} aria-hidden="true" /> Transparent booking records</li>
                </ul>
              </div>
            </div>
            <div className={s.splitCard}>
              <div className={s.pct}>40–65%</div>
              <div>
                <h3>Naploo operations</h3>
                <p className={s.muted}>Platform and maintenance costs</p>
                <ul className={s.checks}>
                  <li><CheckCircle size={18} aria-hidden="true" /> Location rental and utilities</li>
                  <li><CheckCircle size={18} aria-hidden="true" /> Pod maintenance and cleaning</li>
                  <li><CheckCircle size={18} aria-hidden="true" /> Customer support</li>
                  <li><CheckCircle size={18} aria-hidden="true" /> Marketing and platform technology</li>
                </ul>
              </div>
            </div>
          </div>

          <div className={`${ui.panel} ${s.vary}`}>
            <h3 className={s.varyTitle}><Info size={20} aria-hidden="true" /> Why the revenue share varies</h3>
            <div className={`${ui.grid} ${ui.grid3}`}>
              <div className={ui.tile}><h3>Location type</h3><p>Airport locations have higher rent and operating costs than hotels or tech parks.</p></div>
              <div className={ui.tile}><h3>City tier</h3><p>Metro cities such as Mumbai and Delhi have higher costs than Tier-2 or Tier-3 cities.</p></div>
              <div className={ui.tile}><h3>Property deal</h3><p>Each property owner has different rent and revenue sharing requirements.</p></div>
            </div>
          </div>
        </section>

        <section aria-labelledby="terms">
          <h2 id="terms" className={ui.h2}>Lease agreement terms</h2>
          <p className={ui.lead}>The main terms of leasing your pods to Naploo.</p>
          <div className={`${ui.grid} ${ui.grid3}`}>
            <div className={ui.tile}>
              <Clock size={26} aria-hidden="true" />
              <h3>3-year base tenure</h3>
              <p>The standard lease is for 3 years, during which you earn your agreed revenue share (35–60%).</p>
            </div>
            <div className={ui.tile}>
              <ShieldCheck size={26} aria-hidden="true" />
              <h3>3x return target</h3>
              <p>The lease targets a minimum 3x return. If it is not reached in 3 years, the tenure extends until it is, as set out in the lease.</p>
            </div>
            <div className={ui.tile}>
              <FileText size={26} aria-hidden="true" />
              <h3>Scrap policy</h3>
              <p>After the tenure (3 years or 3x reached), pods become property of BIDUA Industries as per the scrap policy in the lease agreement.</p>
            </div>
          </div>
          <ul className={`${s.points} ${ui.panel}`}>
            <li><CheckCircle size={20} aria-hidden="true" /> Legal lease agreement signed before pod purchase</li>
            <li><CheckCircle size={20} aria-hidden="true" /> Pods remain your asset during the lease tenure</li>
            <li><CheckCircle size={20} aria-hidden="true" /> Insurance coverage for damage and theft</li>
            <li><CheckCircle size={20} aria-hidden="true" /> Exit clause with 90-day notice</li>
            <li><CheckCircle size={20} aria-hidden="true" /> Monthly detailed revenue reports</li>
            <li><CheckCircle size={20} aria-hidden="true" /> Revenue share finalised by deployment location</li>
          </ul>
        </section>

        <section aria-labelledby="pool">
          <h2 id="pool" className={ui.h2}>How we find locations</h2>
          <p className={ui.lead}>
            Naploo scouts and secures locations across India. When a new opportunity is found, it is announced in the Pod Pool for pod owners to take part in, governed by the lease and scrap policy.
          </p>
          <ol className={s.steps}>
            <li><h3>Identify</h3><p>Naploo identifies a high-traffic location such as a hotel, airport or mall.</p></li>
            <li><h3>Announce</h3><p>Location details are announced in the Pod Pool with the revenue share percentage.</p></li>
            <li><h3>Participate</h3><p>Pod owners buy and lease pods for that specific location.</p></li>
            <li><h3>Deploy</h3><p>The lease is signed, pods are deployed and bookings begin.</p></li>
          </ol>
        </section>

        <section aria-labelledby="faq">
          <h2 id="faq" className={ui.h2}>Frequently asked questions</h2>
          <p className={ui.lead}>Answers to common investor questions.</p>
          <div className={s.faq}>
            {faqs.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>

      <PortalCta
        title="Ready to own pods?"
        text="Pod sets start at Rs.6 Lakh. Talk to our team about the right option for you."
        href="/contact"
        label="Talk to our team"
      />
    </div>
  );
}
