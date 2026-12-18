'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { Calculator, CheckCircle, Headset, Info, ShieldCheck, Clock, FileText } from 'lucide-react';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import s from '../../pod-owner/pod-owner.module.css';
import m from '../models/models.module.css';
import { FEES, rupee, marketplaceMonth } from '../models/_calc';

export default function MarketplaceModelPage() {
  const [pods, setPods] = useState(10);
  const [hours, setHours] = useState(5);
  const [rate, setRate] = useState(150);
  const [sourced, setSourced] = useState(30);

  const input = { pods, hoursPerDay: hours, rate, sourcedPct: sourced };
  const inTerm = useMemo(() => marketplaceMonth(input, false), [pods, hours, rate, sourced]); // eslint-disable-line react-hooks/exhaustive-deps
  const after = useMemo(() => marketplaceMonth(input, true), [pods, hours, rate, sourced]); // eslint-disable-line react-hooks/exhaustive-deps
  const lowHours = Math.max(1, Math.round(hours / 2));
  const low = useMemo(() => marketplaceMonth({ pods, hoursPerDay: lowHours, rate, sourcedPct: sourced }, false), [pods, lowHours, rate, sourced]);
  const pct = (n: number) => `${Math.round(n * 10) / 10}%`;

  return (
    <div>
      <PageHero
        title="Own your pods and list them on Naploo"
        subtitle="Buy pods with your own money, run them at your property and keep your booking revenue. Naploo lists the pods, brings bookings and charges a platform fee that depends on where each booking came from."
        image="/images/space-pod.webp"
      >
        <div className={s.heroBtns}>
          <a className={ui.btn} href="#calculator">Try the calculator</a>
          <Link className={ui.btnOutline} href="/contact"><Headset size={18} aria-hidden="true" /> Talk to our team</Link>
        </div>
      </PageHero>

      <div className={ui.wrap}>
        <section aria-labelledby="fee">
          <h2 id="fee" className={ui.h2}>The platform fee</h2>
          <p className={ui.lead}>The fee is a share of the booking amount before GST. You keep the rest. GST on the fee is charged on top where it applies.</p>
          <div className={m.tableWrap}>
            <table className={m.table}>
              <thead><tr><th>Booking came from</th><th className={m.num}>Years 1 to {FEES.termYears}</th><th className={m.num}>After year {FEES.termYears}</th></tr></thead>
              <tbody>
                <tr><td>Naploo website, Naploo app or Naploo&apos;s partner channels</td><td className={m.num}>{FEES.naplooSourced}%</td><td className={m.num}>{FEES.naplooSourcedAfter}%</td></tr>
                <tr><td>Walk-in, phone or your own booking</td><td className={m.num}>{FEES.direct}%</td><td className={m.num}>{FEES.directAfter}%</td></tr>
              </tbody>
            </table>
          </div>
          <p className={ui.lead} style={{ marginTop: 12 }}>The {FEES.termYears} years run from the install date of each pod set. The fee for every booking is worked out from the date of the stay.</p>
        </section>

        <section aria-labelledby="example">
          <h2 id="example" className={ui.h2}>One Rs.1,000 booking</h2>
          <div className={m.two}>
            <div className={m.model}>
              <span className={m.tag}>Naploo booking, years 1 to 5</span>
              <div className={m.formula}>Fee = 1,000 x 15% = Rs.150<br />You keep = 1,000 - 150 = Rs.850</div>
            </div>
            <div className={m.model}>
              <span className={m.tag}>Your own booking, years 1 to 5</span>
              <div className={m.formula}>Fee = 1,000 x 10% = Rs.100<br />You keep = 1,000 - 100 = Rs.900</div>
            </div>
            <div className={m.model}>
              <span className={m.tag}>Naploo booking, after year 5</span>
              <div className={m.formula}>Fee = 1,000 x 18% = Rs.180<br />You keep = 1,000 - 180 = Rs.820</div>
            </div>
            <div className={m.model}>
              <span className={m.tag}>Your own booking, after year 5</span>
              <div className={m.formula}>Fee = 1,000 x 0% = Rs.0<br />You keep = Rs.1,000</div>
            </div>
          </div>
        </section>

        <section id="calculator" className={s.anchor} aria-labelledby="calc">
          <h2 id="calc" className={ui.h2}>Fee calculator</h2>
          <p className={ui.lead}>Enter your own assumptions to see one month of bookings and the platform fee. Booking value is before GST. It is an example calculation, not a forecast of your bookings.</p>
          <div className={s.calc}>
            <div className={s.card}>
              <h3 className={s.cardTitle}><Calculator size={20} aria-hidden="true" /> Your assumptions</h3>
              <div className={s.field}>
                <div className={s.fieldHead}><label htmlFor="mk-pods">Number of pods</label><output htmlFor="mk-pods">{pods}</output></div>
                <input id="mk-pods" type="range" min="2" max="60" step="2" value={pods} onChange={(e) => setPods(parseInt(e.target.value))} />
              </div>
              <div className={s.field}>
                <div className={s.fieldHead}><label htmlFor="mk-hours">Hours booked per pod per day</label><output htmlFor="mk-hours">{hours}h</output></div>
                <input id="mk-hours" type="range" min="1" max="22" value={hours} onChange={(e) => setHours(parseInt(e.target.value))} />
              </div>
              <div className={s.field}>
                <div className={s.fieldHead}><label htmlFor="mk-rate">Average rate per hour</label><output htmlFor="mk-rate">{rupee(rate)}</output></div>
                <input id="mk-rate" type="range" min="99" max="400" step="10" value={rate} onChange={(e) => setRate(parseInt(e.target.value))} />
              </div>
              <div className={s.field}>
                <div className={s.fieldHead}><label htmlFor="mk-src">Share of bookings that come from Naploo</label><output htmlFor="mk-src">{sourced}%</output></div>
                <input id="mk-src" type="range" min="0" max="100" step="5" value={sourced} onChange={(e) => setSourced(parseInt(e.target.value))} />
                <div className={s.scale}><span>0%</span><span>50%</span><span>100%</span></div>
              </div>
              <div className={m.formula}>Month value = pods x hours x rate x 30<br />= {pods} x {hours} x {rate} x 30 = {rupee(inTerm.value)}</div>
            </div>

            <div className={s.card}>
              <h3 className={s.cardTitle}>One month of bookings</h3>
              <div className={m.tableWrap}>
                <table className={m.table} style={{ minWidth: 0 }}>
                  <thead><tr><th>Line</th><th className={m.num}>Years 1 to {FEES.termYears}</th><th className={m.num}>After year {FEES.termYears}</th></tr></thead>
                  <tbody>
                    <tr><td>Naploo bookings ({sourced}%)</td><td className={m.num}>{rupee(inTerm.sourced)}</td><td className={m.num}>{rupee(after.sourced)}</td></tr>
                    <tr><td>Fee on these</td><td className={m.num}>{pct(inTerm.webPct)} = {rupee(inTerm.feeWeb)}</td><td className={m.num}>{pct(after.webPct)} = {rupee(after.feeWeb)}</td></tr>
                    <tr><td>Your own bookings ({100 - sourced}%)</td><td className={m.num}>{rupee(inTerm.direct)}</td><td className={m.num}>{rupee(after.direct)}</td></tr>
                    <tr><td>Fee on these</td><td className={m.num}>{pct(inTerm.directPct)} = {rupee(inTerm.feeDirect)}</td><td className={m.num}>{pct(after.directPct)} = {rupee(after.feeDirect)}</td></tr>
                    <tr className={m.total}><td>Platform fee</td><td className={m.num}>{rupee(inTerm.fee)}</td><td className={m.num}>{rupee(after.fee)}</td></tr>
                    <tr className={m.total}><td>You keep</td><td className={m.num}>{rupee(inTerm.keep)}</td><td className={m.num}>{rupee(after.keep)}</td></tr>
                    <tr><td>Fee as share of bookings</td><td className={m.num}>{pct(inTerm.effective)}</td><td className={m.num}>{pct(after.effective)}</td></tr>
                  </tbody>
                </table>
              </div>
              <p className={s.note}><Info size={18} aria-hidden="true" /><span>Low case: if bookings are half as busy ({lowHours} hours a pod a day), the month is worth {rupee(low.value)}, the platform fee in years 1 to {FEES.termYears} is {rupee(low.fee)} and you keep {rupee(low.keep)}. Your own costs do not fall with bookings, so plan for a slow month as well.</span></p>
              <p className={s.note}><Info size={18} aria-hidden="true" /><span>You keep this before your own costs such as staff, power, cleaning and payment gateway charges. GST on the fee is extra. Bookings depend on demand, location and pricing, so this is not a promise of any income.</span></p>
            </div>
          </div>
        </section>

        <section aria-labelledby="rules">
          <h2 id="rules" className={ui.h2}>The terms in short</h2>
          <div className={`${ui.grid} ${ui.grid3}`}>
            <div className={ui.tile}><Clock size={26} aria-hidden="true" /><h3>{FEES.termYears}-year fee term</h3><p>The fee rates above apply for {FEES.termYears} years from each pod set&apos;s install date. After that the after-term rates apply.</p></div>
            <div className={ui.tile}><ShieldCheck size={26} aria-hidden="true" /><h3>Booked through Naploo</h3><p>Online bookings of your Naploo pods are taken only through Naploo, and not through other booking apps or marketplaces. Your normal rooms are not affected.</p></div>
            <div className={ui.tile}><FileText size={26} aria-hidden="true" /><h3>Every booking recorded</h3><p>Walk-in and phone bookings of the pods are recorded in Naploo&apos;s property system so the fee can be worked out correctly. The agreement covers record checks.</p></div>
          </div>
          <ul className={`${s.points} ${ui.panel}`}>
            <li><CheckCircle size={20} aria-hidden="true" /> You buy the pods from a BIDUA distributor on your own invoice. They are your property.</li>
            <li><CheckCircle size={20} aria-hidden="true" /> The fee is invoiced to you monthly with the booking details behind it.</li>
            <li><CheckCircle size={20} aria-hidden="true" /> The final fee schedule and conditions are written in your agreement, which you read and sign before you buy.</li>
          </ul>
        </section>
      </div>

      <PortalCta title="Want to run your own pods?" text="Tell us about your property and we will walk you through the numbers." href="/apply" label="Apply as a partner" />
    </div>
  );
}
