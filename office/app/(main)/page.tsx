import type { Metadata } from "next";
import { OpenView } from "@/components/main/open-view";
import { getRecommendedTemplates } from "@/utils/templates";

export const metadata: Metadata = {
  title:
    "Free Online Office Editor — Open & Edit Word, Excel, PowerPoint | A-RMS",
  description:
    "Open, view, and edit DOCX, XLSX, PPTX files directly in your browser for free. No upload, no login — your documents stay private. Drag & drop with the browser extension.",
  keywords: [
    "online office editor",
    "free Word editor online",
    "free Excel editor online",
    "free PowerPoint editor online",
    "open docx online",
    "edit xlsx in browser",
    "edit pptx in browser",
    "no upload document editor",
    "privacy first office",
    "A-RMS Office",
  ],
  alternates: {
    canonical: "https://a-rms.net/office",
  },
  openGraph: {
    title: "Free Online Office Editor — Word, Excel, PowerPoint | A-RMS",
    description:
      "Edit Office documents in your browser for free. No upload, no login — fully private.",
    url: "https://a-rms.net/office",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Online Office Editor — Word, Excel, PowerPoint | A-RMS",
    description:
      "Edit Office documents in your browser for free. No upload, no login — fully private.",
  },
};

export default function HomePage() {
  const templates = getRecommendedTemplates();
  return <OpenView recommendedTemplates={templates} />;
}
