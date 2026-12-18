import Link from 'next/link';
import { Headset } from 'lucide-react';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import m from './models.module.css';

// Defaults mirror services/_shared/models.ts. Percentages are Naploo's share of the booking amount before GST.
const MODELS = [
  { name: 'Marketplace (you own and run)', who: 'You buy the pods with your own money and run the property. Naploo lists the pods and brings bookings.', fee: '15% on Naploo bookings, 10% on your own', note: 'Rate by booking source for 5 years from install, then 18% and 0%. See the full page.', href: '/partner/marketplace' },
  { name: 'Listing partner (you already have pods)', who: 'You already own pods, or bought them elsewhere. You run them and list them on Naploo. No fixed term.', fee: '18% on Naploo bookings, 0% on your own', note: 'Naploo charges only on the bookings it brings you. Agreement renews every year.', href: '/partner/listing' },
  { name: 'Naploo managed', who: 'The pods belong to you or a pod owner. Naploo runs the pods day to day.', fee: 'Agreed for each property', note: 'The share is set in a written agreement for your property. Talk to our partner team.' },
  { name: 'Pod owner lease', who: 'A pod owner leases pods to BIDUA Industries for up to 5 years. Naploo runs them and shares revenue with the owner.', fee: '40% to 65%', note: 'The owner share depends on the location and is written in the agreement.', href: '/pod-owner' },
  { name: 'Naploo pods, hotel runs', who: 'Naploo owns the pods. Your hotel runs them and handles guests.', fee: 'Agreed for each property', note: 'The share is set in a written agreement for your property. Talk to our partner team.' },
  { name: 'Naploo owned and run', who: 'Naploo owns and runs the pods at your property. You provide the space.', fee: 'Agreed for each property', note: 'The share is set in a written agreement for your property. Talk to our partner team.' },
];

const example = (fee: number) => ({ naploo: 1000 * fee / 100, you: 1000 - (1000 * fee / 100) });
const rows = [
  ['Marketplace, Naploo booking (years 1 to 5)', 15],
  ['Marketplace, your own booking (years 1 to 5)', 10],
  ['Listing partner, Naploo booking', 18],
  ['Listing partner, your own booking', 0],
] as const;

export default function PartnerModelsPage() {
  return (
    <div>
      <PageHero
        title="Ways to run pods on Naploo"
        subtitle="Six partnership models, from owning the pods yourself to letting Naploo run everything. Each one sets who owns the pods, who runs the property and how every booking is shared."
        image="/images/space-pod.webp"
      >
        <Link className={ui.btn} href="/contact"><Headset size={18} aria-hidden="true" /> Talk to our partner team</Link>
      </PageHero>

      <div className={ui.wrap}>
        <section aria-labelledby="who">
          <h2 id="who" className={ui.h2}>Who can join</h2>
          <p className={ui.lead}>Naploo lists properties with pods, or pods plus private rooms. Properties with only standard rooms are not accepted yet.</p>
        </section>

        <section aria-labelledby="models">
          <h2 id="models" className={ui.h2}>The six models</h2>
          <p className={ui.lead}>The platform fee is Naploo&apos;s share of the booking amount before GST. You keep the rest. GST on the fee is charged on top where it applies.</p>
          <div className={m.five}>
            {MODELS.map((x) => (
              <div key={x.name} className={m.model}>
                <h3>{x.name}</h3>
                <p>{x.who}</p>
                <div className={m.split}><span>Naploo fee</span><strong>{x.fee}</strong></div>
                <p>{x.note}</p>
                {x.href && <Link href={x.href} className={ui.btnOutline}>See details</Link>}
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="calc">
          <h2 id="calc" className={ui.h2}>One Rs.1,000 booking, shared</h2>
          <p className={ui.lead}>The booking amount before GST is Rs.1,000. Naploo&apos;s fee comes out of it and the rest is yours.</p>
          <div className={m.tableWrap}>
            <table className={m.table}>
              <thead><tr><th>Model</th><th className={m.num}>Naploo fee</th><th className={m.num}>Naploo gets</th><th className={m.num}>You keep</th></tr></thead>
              <tbody>
                {rows.map(([label, fee]) => {
                  const e = example(fee);
                  return (
                    <tr key={label}>
                      <td>{label}</td>
                      <td className={m.num}>{fee}%</td>
                      <td className={m.num}>Rs.{e.naploo.toLocaleString('en-IN')}</td>
                      <td className={m.num}>Rs.{e.you.toLocaleString('en-IN')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className={ui.lead} style={{ marginTop: 12 }}>Fees are the usual starting rates. The rate for your property is written in your agreement and can fall inside the range shown for the model. Payment gateway charges and GST are not shown here.</p>
        </section>
      </div>

      <PortalCta title="Not sure which model fits?" text="Tell us about your property and the partner team will walk you through the options." href="/apply" label="Apply as a partner" />
    </div>
  );
}
