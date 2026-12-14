import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  CheckCircle2,
  Image as ImageIcon,
  Receipt,
  ShieldCheck,
  Sparkles,
  Video,
  Wallet,
  XCircle,
} from "lucide-react";

import { Navbar } from "@/components/site/navbar";
import { Footer } from "@/components/site/footer";
import { FidyahForm } from "@/components/site/fidyah-form";
import { Gallery } from "@/components/site/gallery";
import { AgihanTimeline } from "@/components/site/agihan-timeline";
import { FallbackImage } from "@/components/site/fallback-image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  FIDYAH_CATEGORIES,
  QADA_FIDYAH_SITUATIONS,
  NEGERI,
  DEFAULT_CATEGORY_IMAGES,
} from "@/lib/fidyah";
import { getLandingContent } from "@/lib/settings";
import { getUpsellSettings } from "@/lib/upsell";
import { getGalleryItems } from "@/lib/gallery";
import { getAgihanUpdates } from "@/lib/agihan-updates";
import { getRecentSocialProof } from "@/lib/social-proof";
import { getFeaturedGuides } from "@/lib/guides";
import { parseYouTubeId, youtubeEmbedUrl } from "@/lib/youtube";
import { formatMYR } from "@/lib/utils";
import { ScrollReveal } from "@/components/site/scroll-reveal";
import { RamadanCountdown } from "@/components/site/ramadan-countdown";
import {
  formatCalendarDate,
  latestRamadanHijriYear,
  nextRamadan,
  ramadanStart,
} from "@/lib/ramadan";
import { malaysiaTodayKey } from "@/lib/ramadan-countdown";
import { SocialProofNotification } from "@/components/site/social-proof-notification";
import { SITE_URL } from "@/lib/site-url";
import { ORG, ORG_SAME_AS } from "@/lib/organization";

export const revalidate = 60;

const pad = (n: number) => String(n).padStart(2, "0");
const toKey = (d: { year: number; month: number; day: number }) =>
  `${d.year}-${pad(d.month)}-${pad(d.day)}`;

export default async function HomePage() {
  // 1 Ramadan of this year and next, so the strip flips over on the day even
  // though this page is cached.
  const nowDate = new Date();
  const nextRamadanInfo = nextRamadan(nowDate);
  const ramadanStartKeys = [
    toKey(ramadanStart(latestRamadanHijriYear(nowDate))),
    toKey(nextRamadanInfo.start),
  ];
  const [content, upsell, gallery, socialProof, agihanUpdates, featuredGuides] =
    await Promise.all([
      getLandingContent(),
      getUpsellSettings(),
      getGalleryItems(),
      getRecentSocialProof(),
      getAgihanUpdates(),
      getFeaturedGuides(),
    ]);
  const galleryImages = gallery.filter((g) => g.type === "image");
  const galleryVideos = gallery.filter((g) => g.type === "video");

  // Explainer video. Autoplay is only allowed by browsers while muted, so an
  // autoplaying embed starts silent (the viewer unmutes via the player).
  const videoId = parseYouTubeId(content.video_url);
  const videoSrc = videoId
    ? `${youtubeEmbedUrl(videoId)}?rel=0&modestbranding=1${
        content.video_autoplay ? "&autoplay=1&mute=1&playsinline=1" : ""
      }`
    : "";

  // JSON-LD: WebSite schema
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Bayar Fidyah Online",
    url: SITE_URL,
    description:
      "Platform pembayaran fidyah puasa Ramadan secara dalam talian di Malaysia.",
    inLanguage: "ms",
    publisher: {
      "@type": "Organization",
      name: "Bayar Fidyah Online",
      url: SITE_URL,
    },
  };

  // JSON-LD: FAQPage schema
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: content.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };

  // JSON-LD: Organization schema for the real-world non-profit operating this
  // site. Carries the same NAP as the Google Business Profile so the two
  // reinforce each other, plus the nationwide service area — the office sits
  // in Kajang, but fidyah payment is served across every state.
  //
  // Deliberately no aggregateRating: the 5.0/10 reviews live on the Google
  // Business Profile, and marking up your own organisation's reviews on your
  // own site breaches Google's review-snippet guidelines.
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": ORG.schemaType,
    name: ORG.name,
    alternateName: "Bayar Fidyah Online",
    url: SITE_URL,
    logo: `${SITE_URL}${ORG.logoPath}`,
    description:
      "Platform pembayaran fidyah puasa Ramadan dalam talian yang menyokong semua negeri di Malaysia.",
    address: {
      "@type": "PostalAddress",
      streetAddress: ORG.streetAddress,
      addressLocality: ORG.locality,
      addressRegion: ORG.region,
      postalCode: ORG.postalCode,
      addressCountry: ORG.country,
    },
    telephone: ORG.phoneE164,
    contactPoint: {
      "@type": "ContactPoint",
      telephone: ORG.phoneE164,
      contactType: "customer support",
      areaServed: "MY",
      availableLanguage: ["ms", "en"],
    },
    sameAs: ORG_SAME_AS,
    areaServed: NEGERI,
  };

  // JSON-LD: Service schema — describes what is actually offered here, which
  // Organization alone doesn't convey.
  const serviceJsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "Bayaran Fidyah Puasa Online",
    serviceType: "Pembayaran Fidyah Puasa Ramadan",
    provider: {
      "@type": ORG.schemaType,
      name: ORG.name,
      url: SITE_URL,
    },
    areaServed: "Malaysia",
    url: SITE_URL,
    description:
      "Platform pembayaran fidyah puasa dalam talian di Malaysia dengan kalkulator automatik.",
  };

  // JSON-LD: BreadcrumbList — the blog pages carry a real trail; this single
  // entry just anchors the homepage as the root of that hierarchy.
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Bayar Fidyah Online",
        item: SITE_URL,
      },
    ],
  };

  // JSON-LD: HowTo — mirrors the three steps a payer actually goes through on
  // this page, so the flow is machine-readable.
  const howToJsonLd = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: "Cara Bayar Fidyah Online",
    description:
      "Tiga langkah menunaikan fidyah puasa secara dalam talian di Malaysia.",
    inLanguage: "ms",
    totalTime: "PT3M",
    step: [
      {
        "@type": "HowToStep",
        position: 1,
        name: "Kira jumlah fidyah",
        text: "Masukkan bilangan hari puasa yang ditinggalkan dan pilih kategori anda. Kalkulator mengira jumlah secara automatik mengikut kadar semasa.",
        url: `${SITE_URL}/#kira`,
      },
      {
        "@type": "HowToStep",
        position: 2,
        name: "Isi butiran & bayar",
        text: "Lengkapkan nama, emel dan negeri, kemudian pilih kaedah bayaran — FPX, kad, QR melalui CHIP, atau pindahan bank manual.",
        url: `${SITE_URL}/#kira`,
      },
      {
        "@type": "HowToStep",
        position: 3,
        name: "Terima resit",
        text: "Resit rasmi dihantar automatik ke emel anda sebaik pembayaran disahkan, dan boleh dimuat turun sebagai PDF.",
      },
    ],
  };

  return (
    <div className="flex min-h-screen flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(organizationJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(serviceJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(howToJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <Navbar />
      <SocialProofNotification items={socialProof} />
      <main className="flex-1">
        <RamadanCountdown
          startKeys={ramadanStartKeys}
          serverTodayKey={malaysiaTodayKey()}
          startLabel={formatCalendarDate(nextRamadanInfo.start)}
        />
        {/* Hero */}
        <section className="relative overflow-hidden">
          {content.hero_image_url && (
            <>
              <div className="pointer-events-none absolute inset-0 -z-20">
                <Image
                  src={content.hero_image_url}
                  alt=""
                  fill
                  sizes="100vw"
                  className="object-cover opacity-15"
                />
              </div>
              <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-background/50 via-background/60 to-background" />
            </>
          )}
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_60%_at_50%_0%,color-mix(in_oklab,var(--primary)_18%,transparent),transparent)]" />
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:py-16 lg:grid-cols-2 lg:items-center lg:gap-12 lg:py-24">
            <div className="space-y-6">
              <Badge
                variant="secondary"
                className="gap-1.5 text-primary-strong"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {content.hero_badge}
              </Badge>
              <h1 className="text-balance text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
                {content.hero_title}
              </h1>
              <p className="max-w-lg text-pretty text-lg text-muted-foreground">
                {content.hero_subtitle}
              </p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg" className="w-full sm:w-auto">
                  <Link href="#kira">
                    {content.hero_cta}
                    <ArrowRight />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="w-full sm:w-auto"
                >
                  <Link href="#hukum">Ketahui Lebih Lanjut</Link>
                </Button>
              </div>

              <dl className="grid grid-cols-3 gap-2 pt-4 sm:gap-4">
                {content.stats.map((s) => (
                  <div key={s.label}>
                    <dt className="text-xs text-muted-foreground sm:text-sm">
                      {s.label}
                    </dt>
                    <dd className="text-lg font-bold text-primary sm:text-2xl">
                      {s.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div id="kira" className="scroll-mt-20">
              <FidyahForm
                rateSen={content.fidyah_rate_sen}
                manualTransferAvailable={Boolean(content.bank_account_number)}
                upsell={upsell}
              />
            </div>
          </div>
        </section>

        {/* Trust badges */}
        <section className="border-y border-border/60 bg-muted/30">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:grid-cols-3">
            <Feature
              icon={<ShieldCheck className="h-5 w-5" />}
              title="Selamat & Dipercayai"
              desc="Pembayaran melalui gerbang CHIP yang menyokong FPX & kad."
              as="h2"
            />
            <Feature
              icon={<Receipt className="h-5 w-5" />}
              title="Resit Automatik"
              desc="Resit rasmi dihantar terus ke emel anda selepas pembayaran."
              as="h2"
            />
            <Feature
              icon={<Wallet className="h-5 w-5" />}
              title="Kiraan Tepat"
              desc="Kalkulator automatik mengikut hari & gandaan qada'."
              as="h2"
            />
          </div>
        </section>

        {/* Update Agihan (timeline) */}
        {agihanUpdates.length > 0 && (
          <section
            id="update-agihan"
            className="scroll-mt-20 py-12 sm:py-16 lg:py-24"
          >
            <div className="mx-auto max-w-6xl px-4">
              <div className="mx-auto max-w-2xl text-center">
                <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                  Update Agihan
                </h2>
                <p className="mt-3 text-muted-foreground">
                  Ikuti perjalanan fidyah anda — setiap sumbangan disalurkan
                  kepada golongan asnaf dan fakir miskin melalui projek Dapur
                  Ihsan.
                </p>
              </div>
              <div className="mt-12">
                <AgihanTimeline items={agihanUpdates} />
              </div>
            </div>
          </section>
        )}

        {/* Hukum Fidyah */}
        <section id="hukum" data-reveal className="scroll-mt-20 py-12 sm:py-16 lg:py-24">
          <div className="mx-auto max-w-3xl px-4 text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              {content.hukum_title}
            </h2>
            <div className="mt-8 space-y-5 text-lg text-muted-foreground">
              {content.hukum_body
                .split(/\n\n+/)
                .filter(Boolean)
                .map((para, i) => (
                  <p key={i} className="text-pretty">
                    {renderBold(para)}
                  </p>
                ))}
              <p className="text-pretty">
                Hukum fidyah puasa Ramadan adalah wajib ke atas umat Islam di
                Malaysia yang meninggalkan puasa atas sebab-sebab yang dibenarkan
                syarak. Pembayaran fidyah boleh dibuat secara dalam talian
                melalui platform ini dengan kiraan automatik mengikut kadar
                fidyah Malaysia semasa.
              </p>
            </div>

            <figure className="mt-10 rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
              <p
                dir="rtl"
                lang="ar"
                className="text-2xl leading-[2.4] text-foreground sm:text-3xl"
              >
                {content.hadith_arabic}
              </p>
              <figcaption className="mt-6 text-sm italic text-muted-foreground">
                Yang bermaksud: &ldquo;{content.hadith_meaning}&rdquo; (
                {content.hadith_source})
              </figcaption>
            </figure>
          </div>
        </section>

        {/* Explainer video */}
        {videoId && (
          <section
            id="video"
            className="scroll-mt-20 py-12 sm:py-16 lg:py-24"
          >
            <div className="mx-auto max-w-4xl px-4">
              <div className="mx-auto max-w-2xl text-center">
                <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                  {content.video_title}
                </h2>
              </div>
              <div className="mt-10 overflow-hidden rounded-2xl border bg-card shadow-sm">
                <div className="aspect-video w-full">
                  <iframe
                    src={videoSrc}
                    title={content.video_title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    loading="lazy"
                    className="h-full w-full border-0"
                  />
                </div>
              </div>
              {content.video_autoplay && (
                <p className="mt-3 text-center text-xs text-muted-foreground">
                  Video dimainkan automatik tanpa bunyi — tekan ikon bunyi pada
                  video untuk mendengar.
                </p>
              )}
            </div>
          </section>
        )}

        {/* Categories */}
        <section id="kategori" data-reveal className="scroll-mt-20 bg-muted/30 py-12 sm:py-16 lg:py-24">
          <div className="mx-auto max-w-6xl px-4">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Siapa Yang Wajib Membayar Fidyah?
              </h2>
              <p className="mt-3 text-muted-foreground">
                Fidyah dikenakan ke atas golongan berikut yang meninggalkan
                puasa Ramadan.
              </p>
            </div>
            <div className="mt-12 flex flex-wrap justify-center gap-6">
              {FIDYAH_CATEGORIES.filter((c) => c.id !== "lain").map((c) => {
                const override = content.category_content?.[c.id];
                const images = override?.image_url
                  ? [override.image_url]
                  : (DEFAULT_CATEGORY_IMAGES[c.id] ?? []);
                const title = override?.title || c.title;
                const description = override?.description || c.description;
                return (
                  <Card
                    key={c.id}
                    className="h-full w-full overflow-hidden sm:w-[calc(50%-0.75rem)] lg:w-[calc(33.333%-1rem)]"
                  >
                    {images.length > 0 && (
                      <div className="flex aspect-[4/3] gap-0.5 bg-muted">
                        {images.map((src) => (
                          <div key={src} className="relative flex-1">
                            <FallbackImage
                              src={src}
                              alt={title}
                              className="object-cover"
                              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 384px"
                              // The shipped illustrations are small files in
                              // public/; an admin override lives in Storage.
                              unoptimized={src.startsWith("/")}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="space-y-2 p-6">
                      <h3 className="font-semibold">{title}</h3>
                      <p className="text-sm text-muted-foreground">
                        {description}
                      </p>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Qada' vs Fidyah reference table */}
        <section id="qada-fidyah" data-reveal className="scroll-mt-20 py-12 sm:py-16 lg:py-24">
          <div className="mx-auto max-w-5xl px-4">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Situasi Dikenakan Qada&apos; &amp; Fidyah
              </h2>
              <p className="mt-3 text-muted-foreground">
                Rujuk jadual berikut untuk kenal pasti sama ada anda perlu
                mengqada&apos; puasa, membayar fidyah, atau kedua-duanya.
              </p>
            </div>
            <div className="mt-12 overflow-hidden rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Situasi</TableHead>
                    <TableHead className="text-center">Kena Qada&apos;?</TableHead>
                    <TableHead className="text-center">Kena Fidyah?</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {QADA_FIDYAH_SITUATIONS.map((row) => (
                    <TableRow key={row.situation}>
                      <TableCell className="max-w-md">{row.situation}</TableCell>
                      <TableCell className="text-center">
                        <YesNoIcon value={row.kenaQada} />
                      </TableCell>
                      <TableCell className="text-center">
                        <YesNoIcon value={row.kenaFidyah} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </section>

        {/* Cara Kira Fidyah */}
        <section id="cara-kira" data-reveal className="scroll-mt-20 bg-muted/30 py-12 sm:py-16 lg:py-24">
          <div className="mx-auto max-w-4xl px-4">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Cara Kira Fidyah
              </h2>
              <p className="mt-4 text-lg text-muted-foreground">
                {renderBold(
                  "Kadar bayaran fidyah ialah sebanyak **secupak atau 700 gram makanan asasi** seperti beras, iaitu bayaran untuk 1 hari puasa yang ditinggalkan."
                )}
              </p>
              <p className="mt-3 text-lg text-muted-foreground">
                Nilai semasa ialah{" "}
                <strong className="text-foreground">
                  {formatMYR(content.fidyah_rate_sen)} sehari
                </strong>{" "}
                mengikut kadar piawai kebangsaan. Sila rujuk pihak berkuasa
                agama negeri masing-masing untuk pengesahan rasmi.
              </p>
            </div>

            <div className="mt-12 overflow-hidden rounded-2xl border bg-card shadow-sm">
              <div className="grid md:grid-cols-2">
                {/* Situasi 1 */}
                <div className="p-6 sm:p-8">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary-strong">
                      1
                    </span>
                    <h3 className="text-lg font-bold">Situasi 1</h3>
                  </div>
                  <p className="mt-4 text-muted-foreground">
                    Aisha belum menggantikan puasa sehingga memasuki Ramadan
                    berikutnya pada tahun 1446H (2026).
                  </p>
                  <p className="mt-6 text-sm text-muted-foreground">
                    Formula Kiraan:
                  </p>
                  <p className="mt-1 font-semibold text-primary-strong">
                    [Bilangan Hari Tidak Berpuasa × Kadar Fidyah]
                  </p>
                  <div className="mt-4 inline-flex rounded-lg bg-primary/10 px-4 py-2 font-bold text-primary-strong">
                    7 hari × {formatMYR(content.fidyah_rate_sen)} ={" "}
                    {formatMYR(7 * content.fidyah_rate_sen)}
                  </div>
                </div>

                {/* Situasi 2 */}
                <div className="border-t p-6 sm:p-8 md:border-l md:border-t-0">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary-strong">
                      2
                    </span>
                    <h3 className="text-lg font-bold">Situasi 2</h3>
                  </div>
                  <p className="mt-4 text-muted-foreground">
                    Aisha belum menggantikan puasa sehingga memasuki beberapa
                    Ramadan tahun-tahun berikutnya — beliau tidak berpuasa pada
                    Ramadan 1444H (2023) dan masih belum berganti sehingga 1447H
                    (2026), serta berkemampuan untuk menggandakan bayaran fidyah.
                  </p>
                  <p className="mt-6 text-sm text-muted-foreground">
                    Formula Kiraan:
                  </p>
                  <p className="mt-1 font-semibold text-primary-strong">
                    [(Bilangan Hari Tidak Berpuasa × Kadar Fidyah) × Bilangan
                    Tahun Yang Ditinggalkan]
                  </p>
                  <div className="mt-4 inline-flex rounded-lg bg-primary/10 px-4 py-2 font-bold text-primary-strong">
                    (7 hari × {formatMYR(content.fidyah_rate_sen)}) × 3 Tahun ={" "}
                    {formatMYR(7 * content.fidyah_rate_sen * 3)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="py-12 sm:py-16 lg:py-24">
          <div className="mx-auto max-w-6xl px-4">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Bayar dalam 3 Langkah Mudah
              </h2>
            </div>
            <div className="mt-12 grid gap-8 md:grid-cols-3">
              {[
                {
                  n: "1",
                  t: "Kira jumlah",
                  d: "Masukkan bilangan hari dan gandaan qada' untuk mengira jumlah fidyah.",
                },
                {
                  n: "2",
                  t: "Isi butiran & bayar",
                  d: "Lengkapkan maklumat anda dan buat pembayaran selamat melalui FPX atau kad.",
                },
                {
                  n: "3",
                  t: "Terima resit",
                  d: "Resit rasmi dihantar terus ke emel anda sebagai pengesahan.",
                },
              ].map((step) => (
                <div key={step.n} className="relative space-y-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
                    {step.n}
                  </div>
                  <h3 className="text-lg font-semibold">{step.t}</h3>
                  <p className="text-muted-foreground">{step.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Galeri */}
        {gallery.length > 0 && (
          <section id="galeri" className="scroll-mt-20 bg-muted/30 py-12 sm:py-16 lg:py-24">
            <div className="mx-auto max-w-6xl px-4">
              <div className="mx-auto max-w-2xl text-center">
                <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                  Galeri
                </h2>
                <p className="mt-3 text-muted-foreground">
                  Koleksi gambar dan video aktiviti serta program kami.
                </p>
              </div>

              {galleryImages.length > 0 && (
                <div className="mt-12">
                  <div className="mb-6 flex items-center gap-2">
                    <ImageIcon className="h-5 w-5 text-primary" />
                    <h3 className="text-xl font-semibold">Gambar</h3>
                  </div>
                  <Gallery items={galleryImages} />
                </div>
              )}

              {galleryVideos.length > 0 && (
                <div className="mt-14">
                  <div className="mb-6 flex items-center gap-2">
                    <Video className="h-5 w-5 text-primary" />
                    <h3 className="text-xl font-semibold">Video</h3>
                  </div>
                  <Gallery items={galleryVideos} />
                </div>
              )}
            </div>
          </section>
        )}

        {/* Liputan Negeri */}
        <section id="negeri" data-reveal className="scroll-mt-20 bg-muted/30 py-12 sm:py-16 lg:py-24">
          <div className="mx-auto max-w-4xl px-4 text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Bayar Fidyah Online di Semua Negeri di Malaysia
            </h2>
            <p className="mt-3 text-pretty text-muted-foreground">
              Tidak kira di mana anda berada, anda boleh bayar fidyah terus
              dari telefon atau komputer tanpa perlu hadir ke pejabat agama —
              kiraan automatik, resit rasmi terus ke emel.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-2">
              {NEGERI.map((n) => (
                <span
                  key={n}
                  className="rounded-full border bg-card px-4 py-1.5 text-sm text-muted-foreground"
                >
                  Fidyah {n}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" data-reveal className="scroll-mt-20 py-12 sm:py-16 lg:py-24">
          <div className="mx-auto max-w-3xl px-4">
            <div className="text-center">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Soalan Lazim
              </h2>
            </div>
            <div className="mt-10 space-y-4">
              {content.faqs.map((faq, i) => (
                <details
                  key={i}
                  className="group rounded-xl border bg-card p-5 [&_summary]:cursor-pointer"
                >
                  <summary className="flex items-center justify-between font-semibold marker:content-['']">
                    {faq.question}
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-primary opacity-0 transition-opacity group-open:opacity-100" />
                  </summary>
                  <p className="mt-3 text-muted-foreground">{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Panduan Fidyah — the homepage's only contextual links into the
            blog. Anchor text is the query each article targets, so the link
            passes a topic signal and not just equity. */}
        {featuredGuides.length > 0 && (
          <section
            id="panduan"
            className="scroll-mt-20 bg-muted/30 py-12 sm:py-16 lg:py-24"
          >
            <div className="mx-auto max-w-5xl px-4">
              <div className="mx-auto max-w-2xl text-center">
                <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                  Panduan Fidyah
                </h2>
                <p className="mt-3 text-pretty text-muted-foreground">
                  Belum pasti berapa yang perlu dibayar, atau siapa yang wajib
                  membayarnya? Mulakan di sini.
                </p>
              </div>

              <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {featuredGuides.map((guide) => (
                  <li key={guide.slug}>
                    <Link
                      href={`/blog/${guide.slug}`}
                      className="group flex h-full flex-col rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/40 hover:bg-accent/40"
                    >
                      <span className="font-semibold group-hover:text-primary">
                        {guide.anchor}
                      </span>
                      <span className="mt-2 text-sm text-muted-foreground">
                        {guide.blurb}
                      </span>
                      <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary-strong">
                        Baca panduan
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="mt-10 text-center">
                <Button asChild variant="outline">
                  <Link href="/blog">Lihat semua panduan fidyah</Link>
                </Button>
              </div>
            </div>
          </section>
        )}

        {/* CTA */}
        <section className="py-12 sm:py-16 lg:py-24">
          <div className="mx-auto max-w-5xl px-4">
            <div className="relative overflow-hidden rounded-3xl bg-primary px-6 py-14 text-center text-primary-foreground sm:px-16">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_50%_at_50%_0%,rgba(255,255,255,.15),transparent)]" />
              <h2 className="text-balance text-3xl font-bold sm:text-4xl">
                Tunaikan Tanggungan Fidyah Anda Hari Ini
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-primary-foreground/80">
                Jangan tangguhkan lagi. Selesaikan fidyah anda dengan mudah dan
                selamat dalam beberapa minit sahaja.
              </p>
              <Button asChild size="lg" variant="secondary" className="mt-8">
                <Link href="#kira">
                  {content.hero_cta}
                  <ArrowRight />
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </main>
      <ScrollReveal />
      <Footer />
    </div>
  );
}

function YesNoIcon({ value }: { value: boolean }) {
  return value ? (
    <CheckCircle2 className="mx-auto h-5 w-5 text-emerald-500" />
  ) : (
    <XCircle className="mx-auto h-5 w-5 text-destructive" />
  );
}

/** Renders plain text with `**bold**` segments emphasised. */
function renderBold(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} className="font-bold text-foreground">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

function Feature({
  icon,
  title,
  desc,
  as = "h3",
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  as?: "h2" | "h3" | "h4";
}) {
  const Tag = as;
  return (
    <div className="flex gap-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        {icon}
      </div>
      <div>
        <Tag className="text-base font-semibold">{title}</Tag>
        <p className="text-sm text-muted-foreground">{desc}</p>
      </div>
    </div>
  );
}
