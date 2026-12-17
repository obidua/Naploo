import Link from 'next/link';
import { CheckCircle, Headset } from 'lucide-react';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import s from '../../pod-owner/pod-owner.module.css';
import m from '../models/models.module.css';

export default function ListingPartnerPage() {
  return (
    <div>
      <PageHero
        title="List your existing pods on Naploo"
        subtitle="You already have pods at your property. Naploo brings you bookings and charges a platform fee only on the bookings it brings. Your own bookings are free of fee."
        image="/pods/home/pod-corridor.jpg"
      >
        <div className={s.heroBtns}>
          <Link className={ui.btn} href="/apply">Apply as a partner</Link>
          <Link className={ui.btnOutline} href="/contact"><Headset size={18} aria-hidden="true" /> Talk to our team</Link>
        </div>
      </PageHero>

      <div className={ui.wrap}>
        <section aria-labelledby="fee">
          <h2 id="fee" className={ui.h2}>The platform fee</h2>
          <p className={ui.lead}>The fee is a share of the booking amount before GST. You keep the rest. GST on the fee is charged on top where it applies.</p>
          <div className={m.tableWrap}>
            <table className={m.table}>
              <thead><tr><th>Booking came from</th><th className={m.num}>Naploo fee</th></tr></thead>
              <tbody>
                <tr><td>Naploo website, Naploo app or Naploo&apos;s partner channels</td><td className={m.num}>18%</td></tr>
                <tr><td>Walk-in, phone or your own booking</td><td className={m.num}>0%</td></tr>
              </tbody>
            </table>
          </div>
          <div className={m.two} style={{ marginTop: 16 }}>
            <div className={m.model}>
              <span className={m.tag}>Naploo booking of Rs.1,000</span>
              <div className={m.formula}>Fee = 1,000 x 18% = Rs.180<br />You keep = 1,000 - 180 = Rs.820</div>
            </div>
            <div className={m.model}>
              <span className={m.tag}>Your own booking of Rs.1,000</span>
              <div className={m.formula}>Fee = 1,000 x 0% = Rs.0<br />You keep = Rs.1,000</div>
            </div>
          </div>
          <p className={ui.lead} style={{ marginTop: 12 }}>Example month: your pods take bookings worth Rs.2,00,000 before GST and Rs.60,000 of it comes from Naploo. Fee = 60,000 x 18% = Rs.10,800. You keep Rs.1,89,200 before your own costs. This is a worked example of the formula, not a forecast of bookings.</p>
        </section>

        <section aria-labelledby="terms">
          <h2 id="terms" className={ui.h2}>The terms in short</h2>
          <ul className={`${s.points} ${ui.panel}`}>
            <li><CheckCircle size={20} aria-hidden="true" /> Your property has pods, or pods plus private rooms.</li>
            <li><CheckCircle size={20} aria-hidden="true" /> Naploo checks the property and pods before you go live: safety, cleanliness, photos and working equipment.</li>
            <li><CheckCircle size={20} aria-hidden="true" /> You set your own rates.</li>
            <li><CheckCircle size={20} aria-hidden="true" /> Naploo bookings are paid online through Naploo. The fee is deducted and the rest is paid to your bank account on the cycle written in your agreement.</li>
            <li><CheckCircle size={20} aria-hidden="true" /> Naploo&apos;s cancellation and refund policy applies. If a booking is cancelled, its fee is returned.</li>
            <li><CheckCircle size={20} aria-hidden="true" /> The agreement is for 1 year and renews. You can leave with 30 days&apos; notice.</li>
            <li><CheckCircle size={20} aria-hidden="true" /> You do not need to record your own bookings with Naploo.</li>
            <li><CheckCircle size={20} aria-hidden="true" /> If you later buy BIDUA pods through a distributor, those pods move to the <Link href="/partner/marketplace">Marketplace model</Link>.</li>
          </ul>
          <p className={ui.lead}>The final fee and conditions are written in your agreement, which you read and sign before you list.</p>
        </section>
      </div>

      <PortalCta title="Have pods already?" text="Tell us about your property and we will get you listed." href="/apply" label="Apply as a partner" />
    </div>
  );
}
