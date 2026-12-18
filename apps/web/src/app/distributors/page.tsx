'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { Calculator, CheckCircle, Headset, Info, AlertTriangle } from 'lucide-react';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import s from '../pod-owner/pod-owner.module.css';
import m from '../partner/models/models.module.css';
import { FEES, rupee, rupee2, marketplaceMonth } from '../partner/models/_calc';

export default function DistributorsPage() {
  const [pods, setPods] = useState(10);
  const [hours, setHours] = useState(5);
  const [rate, setRate] = useState(150);
  const [sourced, setSourced] = useState(30);
  const [gold, setGold] = useState(false);

  const share = gold ? FEES.distributorGold : FEES.distributor;
  const calc = useMemo(() => {
    const t = marketplaceMonth({ pods, hoursPerDay: hours, rate, sourcedPct: sourced }, false);
    const monthly = (t.fee * share) / 100;
    return { ...t, monthly, yearly: monthly * 12 };
  }, [pods, hours, rate, sourced, share]);

  const lowHours = Math.max(1, Math.round(hours / 2));
  const lowMonthly = (marketplaceMonth({ pods, hoursPerDay: lowHours, rate, sourcedPct: sourced }, false).fee * share) / 100;

  const web = (FEES.naplooSourced / 100) * 1000;
  const direct = (FEES.direct / 100) * 1000;

  return (
    <div>
      <PageHero
        title="Become a BIDUA pod distributor"
        subtitle="Introduce BIDUA pods to hotels in your city. When a hotel you supplied takes bookings through Naploo, you receive a share of Naploo's platform fee on those bookings, for 5 years from the install date of each pod set."
        image="/images/space-pod.webp"
      >
        <div className={s.heroBtns}>
          <a className={ui.btn} href="#calculator">See how the share is worked out</a>
          <Link className={ui.btnOutline} href="/contact"><Headset size={18} aria-hidden="true" /> Talk to our team</Link>
        </div>
      </PageHero>

      <div className={ui.wrap}>
        <section aria-labelledby="how">
          <h2 id="how" className={ui.h2}>How it works</h2>
          <ol className={s.steps}>
            <li><h3>You supply pods</h3><p>A hotel in your area buys BIDUA pods with its own money. BIDUA invoices the hotel and records you as the distributor of those pods.</p></li>
            <li><h3>The hotel lists on Naploo</h3><p>The hotel runs the pods and takes bookings through Naploo. Naploo charges the hotel a platform fee on each booking.</p></li>
            <li><h3>You receive a share</h3><p>You receive {FEES.distributor}% of Naploo&apos;s fee on bookings of the pod sets you supplied. Gold distributors receive {FEES.distributorGold}%.</p></li>
            <li><h3>For 5 years</h3><p>The share runs for {FEES.termYears} years from each pod set&apos;s install date, and then ends.</p></li>
          </ol>
        </section>

        <section aria-labelledby="ex">
          <h2 id="ex" className={ui.h2}>One Rs.1,000 booking</h2>
          <p className={ui.lead}>The booking amount is before GST. The hotel pays Naploo a fee and Naploo shares a part of that fee with you. You do not take anything from the hotel&apos;s share.</p>
          <div className={m.tableWrap}>
            <table className={m.table}>
              <thead><tr><th>Booking came from</th><th className={m.num}>Naploo fee</th><th className={m.num}>You ({FEES.distributor}%)</th><th className={m.num}>Gold ({FEES.distributorGold}%)</th></tr></thead>
              <tbody>
                <tr><td>Naploo website, app or partner channels</td><td className={m.num}>{rupee2(web)} ({FEES.naplooSourced}%)</td><td className={m.num}>{rupee2(web * FEES.distributor / 100)}</td><td className={m.num}>{rupee2(web * FEES.distributorGold / 100)}</td></tr>
                <tr><td>Walk-in, phone or the hotel&apos;s own booking</td><td className={m.num}>{rupee2(direct)} ({FEES.direct}%)</td><td className={m.num}>{rupee2(direct * FEES.distributor / 100)}</td><td className={m.num}>{rupee2(direct * FEES.distributorGold / 100)}</td></tr>
              </tbody>
            </table>
          </div>
          <div className={m.formula} style={{ marginTop: 12 }}>
            Naploo booking: 1,000 x 15% = Rs.150 fee, and 150 x 20% = Rs.30 for you<br />
            Own booking: 1,000 x 10% = Rs.100 fee, and 100 x 20% = Rs.20 for you
          </div>
        </section>

        <section id="calculator" className={s.anchor} aria-labelledby="calc">
          <h2 id="calc" className={ui.h2}>Share calculator</h2>
          <p className={ui.lead}>Enter the pods and booking pattern of the hotels you supplied. This is an example calculation of the formula, not a forecast of bookings or of what you will receive.</p>
          <div className={s.calc}>
            <div className={s.card}>
              <h3 className={s.cardTitle}><Calculator size={20} aria-hidden="true" /> Assumptions</h3>
              <div className={s.field}>
                <div className={s.fieldHead}><label htmlFor="d-pods">Pods supplied</label><output htmlFor="d-pods">{pods}</output></div>
                <input id="d-pods" type="range" min="2" max="100" step="2" value={pods} onChange={(e) => setPods(parseInt(e.target.value))} />
              </div>
              <div className={s.field}>
                <div className={s.fieldHead}><label htmlFor="d-h">Hours booked per pod per day</label><output htmlFor="d-h">{hours}h</output></div>
                <input id="d-h" type="range" min="1" max="22" value={hours} onChange={(e) => setHours(parseInt(e.target.value))} />
              </div>
              <div className={s.field}>
                <div className={s.fieldHead}><label htmlFor="d-r">Average rate per hour</label><output htmlFor="d-r">{rupee(rate)}</output></div>
                <input id="d-r" type="range" min="99" max="400" step="10" value={rate} onChange={(e) => setRate(parseInt(e.target.value))} />
              </div>
              <div className={s.field}>
                <div className={s.fieldHead}><label htmlFor="d-s">Share of bookings that come from Naploo</label><output htmlFor="d-s">{sourced}%</output></div>
                <input id="d-s" type="range" min="0" max="100" step="5" value={sourced} onChange={(e) => setSourced(parseInt(e.target.value))} />
              </div>
              <label className={m.split} style={{ cursor: 'pointer' }}>
                <input type="checkbox" checked={gold} onChange={(e) => setGold(e.target.checked)} /> Show the Gold share ({FEES.distributorGold}%)
              </label>
            </div>

            <div className={s.card}>
              <h3 className={s.cardTitle}>Example, one month</h3>
              <div className={m.tableWrap}>
                <table className={m.table} style={{ minWidth: 0 }}>
                  <tbody>
                    <tr><td>Bookings of these pods</td><td className={m.num}>{pods} x {hours} x {rate} x 30 = {rupee(calc.value)}</td></tr>
                    <tr><td>Fee on Naploo bookings ({sourced}%)</td><td className={m.num}>{rupee(calc.sourced)} x {FEES.naplooSourced}% = {rupee(calc.feeWeb)}</td></tr>
                    <tr><td>Fee on own bookings ({100 - sourced}%)</td><td className={m.num}>{rupee(calc.direct)} x {FEES.direct}% = {rupee(calc.feeDirect)}</td></tr>
                    <tr className={m.total}><td>Naploo fee</td><td className={m.num}>{rupee(calc.fee)}</td></tr>
                    <tr className={m.total}><td>Your share ({share}%)</td><td className={m.num}>{rupee(calc.monthly)} a month</td></tr>
                    <tr><td>Same level for 12 months</td><td className={m.num}>{rupee(calc.yearly)}</td></tr>
                  </tbody>
                </table>
              </div>
              <p className={s.note}><Info size={18} aria-hidden="true" /><span>Low case: if the hotels are half as busy ({lowHours} hours a pod a day), your share is {rupee(lowMonthly)} a month.</span></p>
              <p className={s.note}><Info size={18} aria-hidden="true" /><span>Your share is worked out only from bookings the hotels actually receive and Naploo is paid for. Tax deducted at source and GST, where they apply to you, are handled as the law requires and set out in your agreement.</span></p>
            </div>
          </div>
        </section>

        <section aria-labelledby="notice">
          <h2 id="notice" className={ui.h2}>Please read</h2>
          <div className={m.notice}>
            <AlertTriangle size={18} aria-hidden="true" />
            <ul>
              <li>The numbers on this page are examples of how the share is calculated. They are not a promise or guarantee of any income.</li>
              <li>You receive a share only on bookings that are made, paid and not cancelled or refunded. If a booking is cancelled, the share on it is cancelled too.</li>
              <li>The share applies to pod sets you supplied and ends {FEES.termYears} years after each pod set&apos;s install date.</li>
              <li>Gold status, territories, targets, payout dates and the full terms are set in the distributor agreement, which you read and sign before you start.</li>
              <li>Naploo does not guarantee bookings at any hotel.</li>
            </ul>
          </div>
        </section>

        <section aria-labelledby="tick">
          <h2 id="tick" className={ui.h2}>What you get</h2>
          <ul className={`${s.points} ${ui.panel}`}>
            <li><CheckCircle size={20} aria-hidden="true" /> A record of each pod set you supplied and the bookings behind your share</li>
            <li><CheckCircle size={20} aria-hidden="true" /> A statement of your share for each period</li>
            <li><CheckCircle size={20} aria-hidden="true" /> Payout to your bank account</li>
          </ul>
        </section>
      </div>

      <PortalCta title="Interested in becoming a distributor?" text="Share your city and background and our team will get in touch." href="/contact" label="Talk to our team" />
    </div>
  );
}
