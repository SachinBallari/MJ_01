import { PublicNav, Footer } from "@/components/marketing/public";
import "./marketing.css";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="marketing">
      <PublicNav />
      {children}
      <Footer />
    </div>
  );
}
