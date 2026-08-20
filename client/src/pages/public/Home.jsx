import { useEffect } from 'react';
import Hero from '@/components/home/Hero';
import Categories from '@/components/home/Categories';
import EventsSection from '@/components/home/EventsSection';
import WhyChooseUs from '@/components/home/WhyChooseUs';
import Testimonials from '@/components/home/Testimonials';
import FAQ from '@/components/home/FAQ';
import Newsletter from '@/components/home/Newsletter';
import Marquee from '@/components/Marquee';

export default function Home() {
  useEffect(() => {
    document.title = 'EventHub — Discover & Book Events';
  }, []);

  return (
    <>
      <Hero />
      <Marquee />

      <EventsSection
        eyebrow="Happening soon"
        title="Upcoming events"
        subtitle="The next events on sale, soonest first."
        params={{ upcoming: true, sort: 'date' }}
        linkTo="/events?upcoming=true"
        emptyMessage="No upcoming events right now — check back shortly."
      />

      <Categories />

      <EventsSection
        eyebrow="Hand-picked"
        title="Featured events"
        subtitle="Events our team thinks are worth clearing your calendar for."
        params={{ featured: true }}
        linkTo="/events?featured=true"
        emptyMessage="No featured events at the moment."
        className="border-y border-slate-200 dark:border-white/10"
      />

      <WhyChooseUs />
      <Testimonials />
      <FAQ />
      <Marquee reverse items={['Book it', 'Scan it', 'Live it', 'EventHub', 'Zero queue at the door']} />
      <Newsletter />
    </>
  );
}
