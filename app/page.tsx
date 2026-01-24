import { Navbar } from "@/components/navbar"
import { HeroSection } from "@/components/hero-section"
import { DemoPreview } from "@/components/demo-preview"
import { HowItWorks } from "@/components/how-it-works"
import { FeaturesGrid } from "@/components/features-grid"
import { CTASection } from "@/components/cta-section"
import { Footer } from "@/components/footer"

export default function Home() {
  return (
    <main className="min-h-screen bg-background">
      <Navbar />
      <HeroSection />
      <DemoPreview />
      <HowItWorks />
      <FeaturesGrid />
      <CTASection />
      <Footer />
    </main>
  )
}
