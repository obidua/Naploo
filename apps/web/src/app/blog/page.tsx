'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { PageHero } from '@/components/portal/PortalChrome';
import ui from '@/components/portal/Portal.module.css';
import s from './blog.module.css';
import { Calendar, Clock, ArrowRight, Search, TrendingUp, BookOpen, Lightbulb, Building2, Gamepad2 } from 'lucide-react';

const categories = [
  { id: 'all', name: 'All Articles', icon: BookOpen },
  { id: 'industry', name: 'Industry Insights', icon: TrendingUp },
  { id: 'guides', name: 'Buyer Guides', icon: Lightbulb },
  { id: 'case-studies', name: 'Case Studies', icon: Building2 },
  { id: 'technology', name: 'Technology', icon: Gamepad2 },
];

const blogPosts = [
  {
    id: 'economic-growth-job-creation-sleeping-pod-industry',
    title: 'Economic Growth & Job Creation: Building India\'s Sleeping Pod Industry',
    excerpt: 'How the sleeping pod industry creates 100,000+ jobs, ₹5,000+ Crores economic opportunity, and drives economic growth across hospitality, manufacturing, technology, and service sectors nationwide.',
    category: 'industry',
    date: 'Feb 16, 2025',
    readTime: '14 min read',
    author: 'Economic Development Team',
    image: '/Pods_Images/For Website main images/Pods Hall looks.jpg',
    featured: true,
    tags: ['economics', 'job creation', 'industry growth'],
  },
  {
    id: 'corporate-office-nap-rooms-productivity',
    title: '🏢 Corporate Office Nap Rooms: Boost Productivity, Reduce Burnout',
    excerpt: 'How sleeping pods in corporate offices are revolutionizing workplace wellness, increasing productivity by 30%, reducing burnout-related turnover, and delivering 400% ROI through healthier, more energized employees.',
    category: 'case-studies',
    date: 'Feb 9, 2025',
    readTime: '18 min read',
    author: 'Corporate Wellness Expert',
    image: '/Pods_Images/For Website main images/interior looks.png',
    featured: true,
    tags: ['corporate wellness', 'productivity', 'employee wellness'],
  },
  {
    id: 'railway-stations-sleeping-pods',
    title: '🚂 Railway Stations with Sleeping Pods: 24/7 Traveler Comfort',
    excerpt: 'How sleeping pods at railway stations are revolutionizing train travel in India, providing comfortable rest between journeys, reducing exhaustion from overnight trains, and generating significant revenue for Indian Railways.',
    category: 'industry',
    date: 'Feb 7, 2025',
    readTime: '21 min read',
    author: 'Railway Solutions Expert',
    image: '/Pods_Images/For Website main images/Pods hall looks 2.png',
    featured: true,
    tags: ['railways', 'trains', 'rest facilities'],
  },
  {
    id: 'smart-technology-iot-sleeping-pods',
    title: '🤖 Smart Technology: IoT & Innovation in Modern Sleeping Pods',
    excerpt: 'How AI, IoT, and smart technologies are transforming sleeping pods with health monitoring, personalized climate control, intelligent booking systems, and data-driven optimization for premium guest experiences.',
    category: 'technology',
    date: 'Feb 15, 2025',
    readTime: '10 min read',
    author: 'Technology Innovation Team',
    image: '/Pods_Images/Space Series/"SPACE"series -Horizontal single:double bed.png',
    featured: false,
    tags: ['technology', 'IoT', 'AI'],
  },
  {
    id: 'environmental-impact-sustainable-hospitality',
    title: '♻️ Environmental Impact: How Sleeping Pods Support Sustainable Hospitality',
    excerpt: 'How sleeping pods represent the future of sustainable hospitality by optimizing space efficiency, reducing resource consumption, supporting eco-tourism, and creating environmentally conscious travel.',
    category: 'industry',
    date: 'Feb 14, 2025',
    readTime: '11 min read',
    author: 'Sustainability Expert',
    image: '/Pods_Images/Galaxy Series/Galaxy Series Horizontal single:double bed.png',
    featured: false,
    tags: ['sustainability', 'environment', 'eco-friendly'],
  },
  {
    id: 'gaming-esports-rest-facilities',
    title: '🎮 Gaming & E-Sports Centers: Professional Rest Facilities',
    excerpt: 'How sleeping pods at gaming centers and e-sports tournaments improve player focus, enhance performance during marathon sessions, prevent tournament fatigue, and create professional-grade competition environments.',
    category: 'case-studies',
    date: 'Feb 12, 2025',
    readTime: '12 min read',
    author: 'E-Sports Industry Expert',
    image: '/Pods_Images/E-sports series/"E-sports"series -Horizontal single bed main.png',
    featured: false,
    tags: ['gaming', 'esports', 'tournaments'],
  },
  {
    id: 'airport-sleeping-pods-jet-lag',
    title: '✈️ Airport Sleeping Pods: Beat Jet Lag & Maximize Travel Productivity',
    excerpt: 'How sleeping pods at international airports transform traveler experience, enabling jet lag recovery, improving safety on connecting flights, and generating premium airport revenue.',
    category: 'case-studies',
    date: 'Feb 8, 2025',
    readTime: '16 min read',
    author: 'Global Travel Expert',
    image: '/Pods_Images/COSMOS series/"COSMOS"series -Horizontal:Verticalsingle bed main.png',
    featured: false,
    tags: ['airport', 'travel', 'jet lag'],
  },
  {
    id: 'hospital-attendant-rest-facilities',
    title: '🏥 Hospital Attendant Rest Facilities: 24/7 Patient Care Without Burnout',
    excerpt: 'How sleeping pods for hospital attendants are revolutionizing patient care by reducing burnout, enabling 24/7 facility availability, and creating a sustainable healthcare model.',
    category: 'case-studies',
    date: 'Feb 6, 2025',
    readTime: '22 min read',
    author: 'Healthcare Management Expert',
    image: '/Pods_Images/ABS Flagship Series/showcase.png',
    featured: false,
    tags: ['hospital', 'healthcare', 'burnout prevention'],
  },
  {
    id: 'highway-rest-stops-preventing-accidents',
    title: '🛣️ Highway Rest Stops: Preventing Fatal Accidents in India',
    excerpt: 'How hourly sleeping pods at highway rest stops are revolutionizing road safety in India, preventing drowsy driving accidents, and offering 5-star facilities at budget prices.',
    category: 'industry',
    date: 'Feb 5, 2025',
    readTime: '18 min read',
    author: 'Highway Safety Expert',
    image: '/Pods_Images/For Website main images/space series with loacker room .jpg',
    featured: false,
    tags: ['highway safety', 'road accidents', 'rest stops'],
  },
  {
    id: 'university-student-housing',
    title: '🎓 University Student Housing: Affordable Rest Spaces for Academic Success',
    excerpt: 'How sleeping pods on university campuses transform student wellness and academic performance by providing affordable rest facilities, reducing exam stress, and improving sleep quality.',
    category: 'case-studies',
    date: 'Feb 10, 2025',
    readTime: '14 min read',
    author: 'Education Specialist',
    image: '/Pods_Images/wooden series/"wooden"series -Horizontal single bed:Vertical single bed main.png',
    featured: false,
    tags: ['university', 'student wellness', 'academic success'],
  },
  {
    id: 'buy-sleeping-pods-india-guide',
    title: 'How to Buy Sleeping Pods in India: Complete 2025 Buyer\'s Guide',
    excerpt: 'Everything you need to know before buying sleeping pods in India - pricing, specifications, suppliers, installation, ROI calculations, and expert tips.',
    category: 'guides',
    date: 'Jan 28, 2025',
    readTime: '14 min read',
    author: 'Priya Desai',
    image: '/Pods_Images/Made in India T1/Main.jpg',
    featured: false,
    tags: ['buying guide', 'pricing', 'ROI'],
  },
  {
    id: 'sleeping-pods-changing-world',
    title: 'How Sleeping Pods are Changing the World: The Future of Accommodation',
    excerpt: 'Explore how sleeping pods are revolutionizing global accommodation, from highways to hospitals, airports to offices, saving lives and transforming urban living.',
    category: 'industry',
    date: 'Jan 25, 2025',
    readTime: '15 min read',
    author: 'Dr. Anita Sharma',
    image: '/Pods_Images/For Website main images/Main Pods Image.png',
    featured: false,
    tags: ['global trends', 'innovation', 'future'],
  },
  {
    id: 'capsule-beds-hotel-industry-india',
    title: 'How Capsule Beds are Revolutionizing the Hotel Industry in India',
    excerpt: 'Discover how capsule beds and sleeping pods are transforming the Indian hospitality sector, offering space-efficient, profitable, and modern accommodation solutions.',
    category: 'industry',
    date: 'Jan 20, 2025',
    readTime: '12 min read',
    author: 'Rajesh Kumar',
    image: '/Pods_Images/BACK TO FUTURE 2047 series/"BACK TO FUTURE 2047"series -Horizontal:Verticalsingle bed main.png',
    featured: false,
    tags: ['hotel industry', 'capsule beds', 'hospitality'],
  },
  {
    id: 'nap-rooms-it-companies',
    title: 'Nap Rooms in IT Companies: Boosting Productivity with Sleeping Pods',
    excerpt: 'How leading IT companies are using sleeping pods for nap rooms to increase employee productivity by 30%, reduce burnout, and attract top talent.',
    category: 'case-studies',
    date: 'Feb 1, 2025',
    readTime: '16 min read',
    author: 'Vikram Malhotra',
    image: '/Pods_Images/EXPLORETHE WORLD series/"EXPLORETHE WORLD"series -Horizontal single:double bed main.png',
    featured: false,
    tags: ['nap rooms', 'IT companies', 'productivity'],
  },
  {
    id: 'tourism-budget-travel-hostels',
    title: '🌍 Tourism Budget Travel: Hourly Sleeping Pods for Backpackers',
    excerpt: 'How hourly sleeping pods are revolutionizing budget tourism and backpacking in India by offering ultra-affordable rest facilities at ₹50-150/hour.',
    category: 'guides',
    date: 'Feb 11, 2025',
    readTime: '15 min read',
    author: 'Tourism & Travel Expert',
    image: '/Pods_Images/Online Red Studio : Small Room Lounge/Online Red Studio : Small Room Lounge main.png',
    featured: false,
    tags: ['tourism', 'budget travel', 'backpacking'],
  },
  {
    id: 'construction-site-worker-rest-facilities',
    title: '🏗️ Construction Site Rest Facilities: Worker Safety & Wellness On-Site',
    excerpt: 'How on-site sleeping pods for construction workers prevent fatigue-related accidents, improve safety compliance, enhance productivity, and create dignified rest spaces.',
    category: 'case-studies',
    date: 'Feb 13, 2025',
    readTime: '13 min read',
    author: 'Construction Safety Expert',
    image: '/Pods_Images/ABS Flagship Series/inner view.png',
    featured: false,
    tags: ['construction', 'worker safety', 'on-site facilities'],
  },
];

// Strip decorative emoji from legacy titles.
const plain = (title: string) => title.replace(/^[^A-Za-z0-9]+/u, '');

export default function BlogPage() {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const featuredPosts = blogPosts.filter(post => post.featured);
  
  const filteredPosts = blogPosts.filter(post => {
    const matchesCategory = selectedCategory === 'all' || post.category === selectedCategory;
    const matchesSearch = post.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         post.excerpt.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <>
      <PageHero
        title="Industry insights and expert advice"
        subtitle="Trends in sleeping pod technology, hospitality innovation and business opportunities."
      >
        <div className={s.search}>
          <Search size={18} />
          <input
            type="text"
            placeholder="Search articles..."
            aria-label="Search articles"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={s.input}
          />
        </div>
      </PageHero>
      <div className={ui.wrap}>
        <div className={s.cats}>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`${s.cat} ${selectedCategory === cat.id ? s.catOn : ''}`}
            >
              <cat.icon size={16} />
              {cat.name}
            </button>
          ))}
        </div>

        {selectedCategory === 'all' && searchTerm === '' && (
          <section>
            <h2 className={ui.h2}>Featured articles</h2>
            <p className={ui.lead}>Start with these reads.</p>
            <div className={`${ui.grid} ${ui.grid3}`}>
              {featuredPosts.map((post) => (
                <Link key={post.id} href={`/blog/${post.id}`} className={s.card}>
                  <img src={post.image} alt={plain(post.title)} />
                  <div className={s.body}>
                    <span className={s.tag}>Featured</span>
                    <h3>{plain(post.title)}</h3>
                    <div className={s.meta}>
                      <span><Calendar size={14} />{post.date}</span>
                      <span><Clock size={14} />{post.readTime}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 className={ui.h2}>
            {selectedCategory === 'all' ? 'Latest articles' : categories.find(c => c.id === selectedCategory)?.name}
            <span className={s.count}>({filteredPosts.length})</span>
          </h2>
          <p className={ui.lead}>Guides and stories from the pod hospitality world.</p>

          {filteredPosts.length === 0 ? (
            <div className={s.empty}>No articles found matching your criteria.</div>
          ) : (
            <div className={`${ui.grid} ${ui.grid3}`}>
              {filteredPosts.map((post) => (
                <Link key={post.id} href={`/blog/${post.id}`} className={s.card}>
                  <img src={post.image} alt={plain(post.title)} />
                  <div className={s.body}>
                    <span className={s.tag}>{categories.find(c => c.id === post.category)?.name}</span>
                    <h3>{plain(post.title)}</h3>
                    <p>{post.excerpt}</p>
                    <div className={s.meta}>
                      <span><Calendar size={14} />{post.date}</span>
                      <span><Clock size={14} />{post.readTime}</span>
                      <span><ArrowRight size={14} /></span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className={ui.panel}>
          <h2 className={ui.h2}>Stay updated</h2>
          <p className={ui.lead}>
            Subscribe to our newsletter for the latest industry insights, product updates, and exclusive content.
          </p>
          <form className={s.news}>
            <input type="email" placeholder="Enter your email" aria-label="Email address" className={s.input} />
            <button type="submit" className={ui.btn}>Subscribe</button>
          </form>
        </section>
      </div>
    </>
  );
}
