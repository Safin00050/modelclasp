import { StudioBackdrop } from "@/components/StudioBackdrop";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Workbench } from "@/components/Workbench";

export default function HomePage() {
  return (
    <div className="relative min-h-screen flex flex-col">
      <StudioBackdrop />
      <Navbar mode="preview" />
      <Workbench />
      <Footer />
    </div>
  );
}
