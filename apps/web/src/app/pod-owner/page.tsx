'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  BarChart3, CheckCircle, Clock, ExternalLink, FileText, Info, MapPin, Minus, Plus,
  ShieldCheck, ShoppingBag, Users, Calculator, Headset,
} from 'lucide-react';
import { AlertTriangle } from 'lucide-react';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import s from './pod-owner.module.css';

const faqs = [
  { q: 'Is any income or return guaranteed?', a: 'No. Naploo and BIDUA do not promise any fixed amount. A pod earns a revenue share only when travellers book it, so what you receive depends on bookings, location and pricing.' },
  { q: 'What if the business makes a loss or something unexpected happens?', a: 'Business loss and events such as natural calamities are risks that you carry as the owner of the pods. Naploo and BIDUA Industries are not liable for them. Once pods are leased, the company does not return them before the term ends. If the company is in loss and decides to return pods on its own, that is its separate decision.' },
  { q: 'What do I actually buy?', a: 'You buy BIDUA sleeping pods, which are physical equipment. The purchase is a normal product sale with a GST invoice.' },
  { q: 'What does the lease and sublease agreement cover?', a: 'You lease your pods to BIDUA Industries for a term of up to 5 years. BIDUA may sublease them for use at partner locations, and Naploo takes the bookings. The agreement sets out the term, the revenue share percentage and the take-back terms.' },
  { q: 'Why does the revenue share vary from 35% to 60%?', a: 'It depends on location type, city tier, property rental costs and operating expenses. Airport locations in metro cities have higher costs and a lower share, while tech parks in Tier-2 cities may offer a higher share. The percentage for your location is written in your agreement.' },
  { q: 'What happens at the end of the term?', a: 'Pods have a limited working life. When the agreement ends, BIDUA Industries takes the pods back and retires or scraps them, as set out in the agreement and scrap policy. While the pods are in service you receive the agreed percentage of their booking revenue.' },
  { q: 'What if my pods are not booked much?', a: 'Your revenue share will be lower. There is no top-up and no minimum amount. Naploo helps by choosing locations, listing the pods and handling bookings.' },
  { q: 'How are payouts processed?', a: 'Revenue share is paid to your registered bank account. You can track pending and completed payouts in your dashboard.' },
];

export default function BuyPodsPage() {
  const [podSets, setPodSets] = useState(1);
  const [occupancyHours, setOccupancyHours] = useState(18);
  const [hourlyRate, setHourlyRate] = useState(150);

  const POD_SET_COST = 600000; // 6 Lakh per pod set

  const calculations = useMemo(() => {
    const totalCost = podSets * POD_SET_COST;
    const dailyBookingValue = podSets * 2 * occupancyHours * hourlyRate; // 2 pods per set
    return {
      totalCost,
      dailyBookingValue,
      monthlyBookingValue: dailyBookingValue * 30,
      yearlyBookingValue: dailyBookingValue * 365,
    };
  }, [podSets, occupancyHours, hourlyRate]);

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
        title="Own BIDUA pods and put them to work"
        subtitle="Buy BIDUA sleeping pods and use them at your own property, or lease them to BIDUA for use at partner locations. Naploo handles bookings, and you receive an agreed share of each booking while your pods are in service."
        image="/images/space-pod.webp"
      >
        <div className={s.heroBtns}>
          <a className={ui.btn} href="#calculator">See booking value</a>
          <Link className={ui.btnOutline} href="/contact"><Headset size={18} aria-hidden="true" /> Talk to our team</Link>
        </div>
      </PageHero>

      <div className={ui.wrap}>
        <section aria-labelledby="how">
          <h2 id="how" className={ui.h2}>How pod ownership works</h2>
          <p className={ui.lead}>Four steps from purchase to bookings. Pod owner onboarding is open.</p>
          <ol className={s.steps}>
            <li>
              <Calculator size={26} aria-hidden="true" />
              <h3>Buy pod sets</h3>
              <p>Purchase pod sets at Rs.6 Lakh each. Each set contains 2 premium sleeping pods.</p>
            </li>
            <li>
              <MapPin size={26} aria-hidden="true" />
              <h3>We find the right use</h3>
              <p>Naploo finds locations such as hotels, airports and malls, and sets your pods up there under the agreement.</p>
            </li>
            <li>
              <Users size={26} aria-hidden="true" />
              <h3>Travellers book them</h3>
              <p>You receive an agreed share of booking revenue (35–60%, set by location) while the pods are in service.</p>
            </li>
            <li>
              <ShieldCheck size={26} aria-hidden="true" />
              <h3>A clear agreement</h3>
              <p>The lease and sublease agreement runs for up to 5 years and spells out the share and the take-back terms.</p>
            </li>
          </ol>
        </section>

        <section id="calculator" className={s.anchor} aria-labelledby="calc">
          <h2 id="calc" className={ui.h2}>Booking value estimator</h2>
          <p className={ui.lead}>Adjust the controls to see what a pod can bill in bookings. This is an example, not a promise of any income.</p>

          <div className={s.calc}>
            <div className={s.card}>
              <h3 className={s.cardTitle}><Calculator size={20} aria-hidden="true" /> Configure your purchase</h3>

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

              <div className={s.field}>
                <div className={s.fieldHead}>
                  <label htmlFor="inv-occ">Hours booked per day</label>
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
                  <span className={s.totalLabel}>Pod purchase price</span>
                  <span className={s.muted}>{podSets} × ₹6,00,000</span>
                </div>
                <strong>{formatCurrency(calculations.totalCost)}</strong>
              </div>
              <a className={`${ui.btn} ${s.fullBtn}`} href="https://biduapods.com/products" target="_blank" rel="noopener noreferrer">
                <ShoppingBag size={18} aria-hidden="true" /> Buy pods on BIDUA Pods <ExternalLink size={16} aria-hidden="true" />
              </a>
            </div>

            <div className={s.card}>
              <h3 className={s.cardTitle}>
                <BarChart3 size={20} aria-hidden="true" /> Example booking value
              </h3>

              <div className={s.metrics}>
                <div><span>Per day</span><strong>{formatCurrency(calculations.dailyBookingValue)}</strong></div>
                <div><span>Per month</span><strong>{formatCurrency(calculations.monthlyBookingValue)}</strong></div>
                <div><span>Per year</span><strong>{formatCurrency(calculations.yearlyBookingValue)}</strong></div>
              </div>

              <p className={s.note}><Info size={18} aria-hidden="true" /><span>This is the total value of bookings if the pods were booked for these hours. It is not your income. Your share is the percentage set in your agreement, and platform and operating costs come out of the rest.</span></p>
              <p className={s.disclaimer}>Bookings depend on occupancy, pricing and location. Nothing here is a promise or guarantee of any income, return or resale value.</p>
            </div>
          </div>
        </section>

        <section aria-labelledby="split">
          <h2 id="split" className={ui.h2}>How booking revenue is shared</h2>
          <p className={ui.lead}>How booking revenue is divided when your pods are leased out through Naploo.</p>
          <div className={s.splitGrid}>
            <div className={s.splitCard}>
              <div className={s.pct}>35–60%</div>
              <div>
                <h3>Pod owner (you)</h3>
                <p className={s.muted}>Your share of each booking</p>
                <ul className={s.checks}>
                  <li><CheckCircle size={18} aria-hidden="true" /> Share of the pod's booking revenue</li>
                  <li><CheckCircle size={18} aria-hidden="true" /> Payouts to your bank account</li>
                  <li><CheckCircle size={18} aria-hidden="true" /> Revenue share dashboard</li>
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
            <h3 className={s.varyTitle}><Info size={20} aria-hidden="true" /> Why the share varies</h3>
            <div className={`${ui.grid} ${ui.grid3}`}>
              <div className={ui.tile}><h3>Location type</h3><p>Airport locations have higher rent and operating costs than hotels or tech parks.</p></div>
              <div className={ui.tile}><h3>City tier</h3><p>Metro cities such as Mumbai and Delhi have higher costs than Tier-2 or Tier-3 cities.</p></div>
              <div className={ui.tile}><h3>Property deal</h3><p>Each property owner has different rent and revenue sharing requirements.</p></div>
            </div>
          </div>
        </section>

        <section aria-labelledby="terms">
          <h2 id="terms" className={ui.h2}>Lease and sublease agreement</h2>
          <p className={ui.lead}>The main terms of leasing your pods to BIDUA Industries.</p>
          <div className={`${ui.grid} ${ui.grid3}`}>
            <div className={ui.tile}>
              <Clock size={26} aria-hidden="true" />
              <h3>Term of up to 5 years</h3>
              <p>The agreement runs for up to 5 years. For as long as your pods are in service you receive the agreed share of their booking revenue.</p>
            </div>
            <div className={ui.tile}>
              <ShieldCheck size={26} aria-hidden="true" />
              <h3>No fixed amount</h3>
              <p>No income or return is guaranteed. The share you receive depends only on how much your pods are booked.</p>
            </div>
            <div className={ui.tile}>
              <FileText size={26} aria-hidden="true" />
              <h3>Take-back and scrap</h3>
              <p>Pods have a limited working life. At the end of the term BIDUA Industries takes the pods back and retires or scraps them, as set out in the agreement and scrap policy.</p>
            </div>
          </div>
          <ul className={`${s.points} ${ui.panel}`}>
            <li><CheckCircle size={20} aria-hidden="true" /> Written agreement signed before the pod purchase</li>
            <li><CheckCircle size={20} aria-hidden="true" /> Pods remain your property during the term</li>
            <li><CheckCircle size={20} aria-hidden="true" /> Insurance coverage for damage and theft</li>
            <li><CheckCircle size={20} aria-hidden="true" /> Exit clause with 90-day notice</li>
            <li><CheckCircle size={20} aria-hidden="true" /> Monthly detailed booking and revenue reports</li>
            <li><CheckCircle size={20} aria-hidden="true" /> Revenue share finalised by deployment location</li>
          </ul>
        </section>

        <section aria-labelledby="pool">
          <h2 id="pool" className={ui.h2}>How we find locations</h2>
          <p className={ui.lead}>
            Naploo scouts and secures locations across India. When a new location is found, it is announced in the Pod Pool for pod owners to take part in, under the lease and sublease agreement.
          </p>
          <ol className={s.steps}>
            <li><h3>Identify</h3><p>Naploo identifies a high-traffic location such as a hotel, airport or mall.</p></li>
            <li><h3>Announce</h3><p>Location details are announced in the Pod Pool with the revenue share percentage.</p></li>
            <li><h3>Participate</h3><p>Pod owners buy pods and lease them for that specific location.</p></li>
            <li><h3>Go live</h3><p>The agreement is signed, pods are set up and bookings begin.</p></li>
          </ol>
        </section>

        <section aria-labelledby="risk">
          <h2 id="risk" className={ui.h2}>Market risk and important notice</h2>
          <p className={ui.lead}>Please read this before you buy pods.</p>
          <ul className={`${s.points} ${ui.panel}`}>
            <li><AlertTriangle size={20} aria-hidden="true" /> The examples and percentages on this page are shown in a positive, illustrative way. They are not a promise, guarantee or assurance of any income, return or resale value.</li>
            <li><AlertTriangle size={20} aria-hidden="true" /> Your revenue share depends on bookings, which depend on market conditions, demand, location, pricing and competition. Bookings can be low, and you may receive little or nothing in some periods.</li>
            <li><AlertTriangle size={20} aria-hidden="true" /> Naploo and BIDUA Industries are not liable for loss caused by natural calamities, fire, flood, pandemics, government action, a fall in demand or any other event outside their control.</li>
            <li><AlertTriangle size={20} aria-hidden="true" /> Business loss is a risk of the business and is not the responsibility of Naploo or BIDUA Industries. Neither company compensates for a lack of bookings.</li>
            <li><AlertTriangle size={20} aria-hidden="true" /> Once you lease your pods to BIDUA Industries, the company does not return them before the term ends. If the company suffers losses or stops operating, it is not bound to return the pods. If it chooses to return them, that is a separate decision made by the company.</li>
            <li><AlertTriangle size={20} aria-hidden="true" /> Pods wear out with use. At the end of the term they are taken back and scrapped, and they may have no resale value.</li>
            <li><AlertTriangle size={20} aria-hidden="true" /> Buy pods only with money you can afford to put into equipment, and read the full agreement before you sign. Consider taking your own legal and tax advice.</li>
          </ul>
        </section>

        <section aria-labelledby="faq">
          <h2 id="faq" className={ui.h2}>Frequently asked questions</h2>
          <p className={ui.lead}>Answers to common pod owner questions.</p>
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
