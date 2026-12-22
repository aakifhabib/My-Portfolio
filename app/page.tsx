import Header from "@/components/Header";
import Hero from "@/components/Hero";
import Marquee from "@/components/Marquee";
import Work from "@/components/Work";
import About from "@/components/About";
import Services from "@/components/Services";
import Journey from "@/components/Journey";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";
import FlowRail from "@/components/FlowRail";
import GlassScene from "@/components/GlassScene";

export default function HomePage() {
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header />
      <main id="main" tabIndex={-1}>
        <Hero />
        <Marquee />
        <Work />
        <About />
        <Services />
        <Journey />
        <Contact />
        <FlowRail />
      </main>
      <GlassScene />
      <Footer />
    </>
  );
}
