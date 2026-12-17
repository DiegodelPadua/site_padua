import type { Metadata } from "next";
import Home from "./Home";

export const metadata: Metadata = {
  alternates: { canonical: "https://paduaculture.com.br/" },
};

const site = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Pádua.Culture",
  url: "https://paduaculture.com.br/",
};

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(site).replace(/</g, "\\u003c"),
        }}
      />
      <Home />
    </>
  );
}
