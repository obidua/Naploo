'use client';

import React from 'react';
import Link from 'next/link';
import { PageHero, PortalCta } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import s from './post.module.css';
import { useParams } from 'next/navigation';
import { Calendar, Clock, User, ArrowLeft } from 'lucide-react';

// Sample blog content - in production, this would come from a CMS or database
const blogContent: Record<string, {
  title: string;
  excerpt: string;
  content: string;
  category: string;
  date: string;
  readTime: string;
  author: string;
  image: string;
  tags: string[];
}> = {
  'economic-growth-job-creation-sleeping-pod-industry': {
    title: 'Economic Growth & Job Creation: Building India\'s Sleeping Pod Industry',
    excerpt: 'How the sleeping pod industry creates 100,000+ jobs and ₹5,000+ Crores economic opportunity.',
    content: `
      <p>The sleeping pod industry in India represents one of the most exciting opportunities for economic growth and job creation in the hospitality sector. As urban India continues to evolve, the demand for flexible, affordable rest solutions has skyrocketed.</p>
      
      <h2>Market Opportunity</h2>
      <p>India's travel and hospitality market is projected to reach $125 billion by 2030. Within this, the micro-hospitality segment - which includes sleeping pods - is expected to grow at a CAGR of 35% over the next five years.</p>
      
      <h2>Job Creation Potential</h2>
      <p>The sleeping pod industry has the potential to create over 100,000 direct and indirect jobs across various sectors:</p>
      <ul>
        <li><strong>Manufacturing:</strong> 15,000+ jobs in pod production, assembly, and quality control</li>
        <li><strong>Installation & Maintenance:</strong> 20,000+ technicians and service professionals</li>
        <li><strong>Operations:</strong> 40,000+ facility managers, cleaning staff, and customer support</li>
        <li><strong>Technology:</strong> 10,000+ developers, designers, and IT professionals</li>
        <li><strong>Sales & Marketing:</strong> 15,000+ business development and marketing roles</li>
      </ul>
      
      <h2>Economic Impact</h2>
      <p>The industry is projected to contribute ₹5,000+ Crores to India's GDP by 2030 through:</p>
      <ul>
        <li>Direct revenue from pod bookings</li>
        <li>Manufacturing and export opportunities</li>
        <li>Technology licensing and platform fees</li>
        <li>Ancillary services (food, beverages, entertainment)</li>
      </ul>
      
      <h2>Investment Opportunities</h2>
      <p>With low entry barriers and high returns, sleeping pods present attractive investment opportunities for individuals and businesses alike. ROI typically ranges from 25-40% annually, making it one of the most lucrative segments in hospitality.</p>
      
      <h2>Conclusion</h2>
      <p>The sleeping pod industry is not just about providing rest - it's about building a new economic ecosystem that creates jobs, drives innovation, and contributes to India's growth story.</p>
    `,
    category: 'Industry Insights',
    date: 'Feb 16, 2025',
    readTime: '14 min read',
    author: 'Economic Development Team',
    image: '/Pods_Images/For Website main images/Pods Hall looks.jpg',
    tags: ['economics', 'job creation', 'industry growth'],
  },
  'corporate-office-nap-rooms-productivity': {
    title: '🏢 Corporate Office Nap Rooms: Boost Productivity, Reduce Burnout',
    excerpt: 'How sleeping pods in corporate offices are revolutionizing workplace wellness.',
    content: `
      <p>In today's fast-paced corporate environment, employee wellness has become a critical factor for organizational success. Leading companies worldwide are discovering that strategic rest breaks can dramatically improve productivity, creativity, and employee satisfaction.</p>
      
      <h2>The Science of Power Naps</h2>
      <p>Research from NASA, Harvard, and Stanford has consistently shown that short naps of 15-20 minutes can boost alertness by 100% and improve performance by 34%. For knowledge workers, this translates directly to better decision-making and reduced errors.</p>
      
      <h2>ROI of Corporate Nap Rooms</h2>
      <p>Companies investing in sleeping pods for their employees are seeing remarkable returns:</p>
      <ul>
        <li><strong>30% increase</strong> in productivity metrics</li>
        <li><strong>25% reduction</strong> in sick days</li>
        <li><strong>40% decrease</strong> in burnout-related turnover</li>
        <li><strong>400% ROI</strong> within the first year</li>
      </ul>
      
      <h2>Implementation Best Practices</h2>
      <p>Successful corporate nap room implementations follow these principles:</p>
      <ul>
        <li>Location near but separate from work areas</li>
        <li>Booking system to ensure availability</li>
        <li>Proper soundproofing and lighting control</li>
        <li>Clear policies encouraging use without stigma</li>
      </ul>
      
      <h2>Case Study: Tech Company Success</h2>
      <p>A leading Bangalore-based IT company installed 12 Naploo pods and tracked results over 6 months. They found that employees who used the pods regularly showed 35% higher engagement scores and 28% better project completion rates.</p>
    `,
    category: 'Case Studies',
    date: 'Feb 9, 2025',
    readTime: '18 min read',
    author: 'Corporate Wellness Expert',
    image: '/Pods_Images/For Website main images/interior looks.png',
    tags: ['corporate wellness', 'productivity', 'employee wellness'],
  },
};

export default function BlogPostPage() {
  const params = useParams();
  const slug = params.id as string;
  const post = blogContent[slug];

  if (!post) {
    return (
      <>
        <PageHero title="Article not found" subtitle="The article you're looking for doesn't exist." />
        <div className={ui.wrap}>
          <div className={s.notfound}>
            <Link href="/blog" className={ui.btn} style={{ minHeight: 48 }}>
              <ArrowLeft size={16} />
              Back to blog
            </Link>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHero title={post.title.replace(/^[^A-Za-z0-9]+/u, '')} subtitle={post.excerpt} />
      <div className={ui.wrap}>
        <div className={s.narrow}>
          <Link href="/blog" className={s.back}>
            <ArrowLeft size={16} />
            Back to blog
          </Link>
          <div className={s.meta}>
            <span className={s.tag}>{post.category}</span>
            <span><User size={15} />{post.author}</span>
            <span><Calendar size={15} />{post.date}</span>
            <span><Clock size={15} />{post.readTime}</span>
          </div>
          <div style={{ height: 20 }} />
          <img className={s.hero} src={post.image} alt={post.title} />

          <article className={s.article} dangerouslySetInnerHTML={{ __html: post.content }} />

          <div className={s.tags}>
            {post.tags.map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
        </div>
      </div>
      <PortalCta
        title="Ready to experience Naploo?"
        text="Book your first pod and discover the future of rest."
        href="/search?mode=pods"
        label="Find pods near you"
      />
    </>
  );
}
