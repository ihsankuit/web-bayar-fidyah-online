import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  HandHeart,
  MessageCircle,
  Scale,
  ShieldAlert,
} from "lucide-react";

import { Navbar } from "@/components/site/navbar";
import { Footer } from "@/components/site/footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { KaffarahForm } from "@/components/site/kaffarah-form";
import { KAFFARAH_KINDS, KAFFARAH_RATE_SEN } from "@/lib/kaffarah";
import { getLandingContent } from "@/lib/settings";
import { SITE_URL } from "@/lib/site-url";
import { DEFAULT_OG_IMAGE, openGraphFor } from "@/lib/og";
import { formatMYR } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Kaffarah: Jenis, Susunan dan Cara Menunaikannya",
  description:
    "Kaffarah bersetubuh pada siang Ramadan, zihar, nazar dan sumpah: apa yang wajib, susunan pilihannya, bilangan orang miskin dan jumlah. Tunaikan terus secara dalam talian.",
  alternates: { canonical: "/kaffarah" },
  openGraph: {
    ...openGraphFor("/kaffarah"),
    title: "Kaffarah: Jenis, Susunan dan Cara Menunaikannya",
    description:
      "Fahami jenis kaffarah, susunan pilihannya dan bilangan orang miskin yang perlu diberi makan.",
    images: [DEFAULT_OG_IMAGE],
  },
};

export const revalidate = 300;

/** Poor people to feed, by kind (the feeding option of each kaffarah). */
const FEED_JIMAK_ZIHAR = KAFFARAH_KINDS[0].persons;
const FEED_NAZAR_SUMPAH = KAFFARAH_KINDS[2].persons;

interface KaffarahKind {
  id: string;
  title: string;
  when: string;
  /** "Ikut susunan" kinds must be tried in order; nazar lets you choose. */
  ordered: boolean;
  options: string[];
  feed: number;
  note?: string;
  /** Where the rule comes from, shown under the options. */
  source?: string;
  whatsappTopic: string;
}

const NAZAR_SUMPAH_OPTIONS = [
  "Memberi makan 10 orang miskin, atau",
  "memberi pakaian kepada 10 orang miskin, atau",
  "memerdekakan seorang hamba.",
  "Jika tidak mampu ketiga-tiganya, berpuasa tiga hari (tidak disyaratkan berturut-turut).",
];

const NAZAR_SUMPAH_SOURCE =
  "Rujukan: Fiqh Manhaji, Jilid 2, Bab Kaffarah. Di halaman ini kami hanya menerima bayaran bagi pilihan memberi makan.";

const KINDS: KaffarahKind[] = [
  {
    id: "jimak",
    title: "Bersetubuh pada siang Ramadan",
    when: "Bersetubuh dengan sengaja pada siang hari bulan Ramadan ketika sedang berpuasa.",
    ordered: true,
    options: [
      "Memerdekakan seorang hamba.",
      "Jika tidak mampu, berpuasa dua bulan berturut-turut.",
      "Jika tidak mampu berpuasa juga, memberi makan 60 orang miskin.",
    ],
    feed: FEED_JIMAK_ZIHAR,
    note: "Puasa pada hari itu tetap perlu diqada'.",
    whatsappTopic: "bersetubuh pada siang Ramadan",
  },
  {
    id: "zihar",
    title: "Zihar",
    when: "Suami menyamakan isterinya dengan mahramnya (contohnya ibunya) dan kemudian mahu kembali kepadanya.",
    ordered: true,
    options: [
      "Memerdekakan seorang hamba.",
      "Jika tidak mampu, berpuasa dua bulan berturut-turut.",
      "Jika tidak mampu berpuasa juga, memberi makan 60 orang miskin.",
    ],
    feed: FEED_JIMAK_ZIHAR,
    whatsappTopic: "zihar",
  },
  {
    id: "nazar",
    title: "Nazar",
    when: "Tidak menunaikan nazar yang telah diniatkan. Kaffarahnya sama dengan kaffarah sumpah.",
    ordered: false,
    options: NAZAR_SUMPAH_OPTIONS,
    feed: FEED_NAZAR_SUMPAH,
    source: NAZAR_SUMPAH_SOURCE,
    whatsappTopic: "nazar",
  },
  {
    id: "sumpah",
    title: "Sumpah",
    when: "Melanggar sumpah, sama ada sumpah palsu atau sumpah yang benar, yang disebut dengan nama Allah.",
    ordered: false,
    options: NAZAR_SUMPAH_OPTIONS,
    feed: FEED_NAZAR_SUMPAH,
    source: NAZAR_SUMPAH_SOURCE,
    whatsappTopic: "sumpah",
  },
];

const FAQS: { question: string; answer: string }[] = [
  {
    question: "Apakah beza kaffarah dengan fidyah?",
    answer:
      "Fidyah ialah bayaran ganti bagi puasa yang tidak dapat diganti, contohnya kerana uzur kekal, hamil atau menyusu, atau lewat mengqada'. Kaffarah ialah tebusan bagi kesalahan tertentu, iaitu bersetubuh pada siang Ramadan, zihar, melanggar sumpah dan tidak menunaikan nazar. Fidyah dikira dan dibayar di kalkulator kami, manakala kaffarah dibayar di halaman ini.",
  },
  {
    question: "Boleh terus memberi makan tanpa mencuba berpuasa?",
    answer:
      "Bagi kaffarah bersetubuh pada siang Ramadan dan zihar, pilihan mengikut susunan: memerdekakan hamba, kemudian berpuasa dua bulan berturut-turut, kemudian memberi makan 60 orang miskin. Pilihan memberi makan hanya digunakan jika benar-benar tidak mampu berpuasa dua bulan berturut-turut, contohnya kerana sakit atau usia lanjut. Bagi nazar dan sumpah, anda boleh memilih antara memberi makan, memberi pakaian atau memerdekakan hamba.",
  },
  {
    question: "Siapa yang menanggung kaffarah bersetubuh pada siang Ramadan?",
    answer:
      "Menurut mazhab Syafie, kaffarah ini ditanggung oleh suami. Sebahagian ulama berpendapat isteri yang melakukannya dengan rela juga menanggungnya. Untuk kes anda, rujuk mufti atau jabatan agama negeri.",
  },
  {
    question: "Bagaimana jika saya tidak tahu perbuatan itu dilarang?",
    answer:
      "Pandangan ulama berbeza dalam perkara ini. Sebahagian menyatakan tiada kaffarah bagi yang benar-benar jahil tentang hukumnya, manakala sebahagian lain menyatakan ia tetap wajib. Sila rujuk mufti negeri untuk kes anda.",
  },
  {
    question: "Boleh seorang miskin diberi makan 60 kali?",
    answer:
      "Tidak. Memberi makan mesti sampai kepada bilangan orang miskin yang berlainan, iaitu 60 orang bagi kaffarah bersetubuh dan zihar, dan 10 orang bagi nazar dan sumpah. Memberi seorang berkali-kali tidak memenuhi bilangan itu.",
  },
  {
    question: "Boleh membayar kaffarah dengan wang?",
    answer:
      "Kaffarah memberi makan pada asalnya dengan makanan asasi, dan ulama berbeza pandangan tentang menggantikannya dengan wang. Semasa membayar di halaman ini, anda mewakilkan pertubuhan kami membeli makanan dan mengagihkannya kepada orang miskin bagi pihak anda, dan anda mengesahkan perwakilan itu. Jika anda mahu kepastian hukum, rujuk mufti atau jabatan agama negeri anda.",
  },
  {
    question: "Berapakah anggaran jumlahnya?",
    answer:
      "Jumlahnya ialah bilangan orang miskin didarab kadar tetap RM4 seorang (60 orang = RM240, 10 orang = RM40 bagi setiap kaffarah). Kadar ini ialah anggaran kami dan ia berasingan daripada kadar fidyah. Kadar rasmi berbeza mengikut negeri. Jika anda mahu mengesahkan kadar yang sesuai untuk anda, tanya pasukan kami atau rujuk jabatan agama negeri.",
  },
];

function whatsappHref(number: string, text: string): string {
  return `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}

/**
 * Landing page for kaffarah (bersetubuh pada siang Ramadan, zihar, nazar, sumpah).
 *
 * Information first, then a payment form. A kaffarah here is priced as the
 * number of poor people to feed times KAFFARAH_RATE_SEN (a fixed RM4, separate
 * from the fidyah rate), which is not an official rate and is labelled that way.
 * Rulings are stated plainly where scholars agree and flagged where they
 * differ. WhatsApp stays as the place for questions.
 */
export default async function KaffarahPage() {
  const content = await getLandingContent();
  const whatsapp = content.whatsapp_number?.trim() || "";
  const rate = KAFFARAH_RATE_SEN;

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Laman Utama", item: SITE_URL },
      {
        "@type": "ListItem",
        position: 2,
        name: "Kaffarah",
        item: `${SITE_URL}/kaffarah`,
      },
    ],
  };

  const cta = (
    topic?: string,
    className?: string,
    large = false,
    label = "Ada soalan? Tanya di WhatsApp"
  ) =>
    whatsapp ? (
      <Button
        asChild
        size={large ? "lg" : "default"}
        variant="outline"
        className={className}
      >
        <a
          href={whatsappHref(
            whatsapp,
            topic
              ? `Salam, saya ingin bertanya tentang kaffarah (${topic}).`
              : "Salam, saya ingin bertanya tentang kaffarah."
          )}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle /> {label}
        </a>
      </Button>
    ) : (
      <Button
        asChild
        size={large ? "lg" : "default"}
        variant="outline"
        className={className}
      >
        <Link href="/hubungi">
          <MessageCircle /> Ada soalan? Hubungi kami
        </Link>
      </Button>
    );

  return (
    <div className="flex min-h-screen flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <Navbar />
      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_60%_at_50%_0%,color-mix(in_oklab,var(--primary)_18%,transparent),transparent)]" />
          <div className="mx-auto max-w-3xl px-4 py-14 text-center sm:py-20">
            <Badge variant="secondary" className="gap-1.5 text-primary-strong">
              <Scale className="h-3.5 w-3.5" />
              Panduan Kaffarah
            </Badge>
            <h1 className="mt-5 text-balance text-4xl font-extrabold tracking-tight sm:text-5xl">
              Kaffarah: Jenis, Susunan dan Cara Menunaikannya
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-pretty text-lg text-muted-foreground">
              Kaffarah ialah tebusan bagi kesalahan tertentu. Fahami jenis yang
              berkenaan dengan anda, susunan pilihannya, dan bilangan orang
              miskin yang perlu diberi makan, kemudian tunaikan terus di
              sini.
            </p>
            <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <a href="#bayar">
                  Bayar kaffarah <ArrowRight />
                </a>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="w-full sm:w-auto"
              >
                <a href="#jenis">Lihat jenis kaffarah</a>
              </Button>
            </div>
          </div>
        </section>

        {/* Kaffarah vs fidyah */}
        <section className="px-4 pb-4">
          <div className="mx-auto flex max-w-3xl gap-3 rounded-xl border bg-muted/40 p-4 text-sm sm:p-5">
            <Calculator className="mt-0.5 h-5 w-5 shrink-0 text-primary-strong" />
            <p className="text-muted-foreground">
              <strong className="text-foreground">Kaffarah bukan fidyah.</strong>{" "}
              Jika puasa anda tertinggal kerana uzur, hamil, menyusu atau lewat
              mengqada&apos;, anda mungkin mencari fidyah.{" "}
              <Link
                href="/#kira"
                className="font-medium text-primary-strong underline underline-offset-4"
              >
                Kira dan bayar fidyah di sini
              </Link>
              .
            </p>
          </div>
        </section>

        {/* The three kinds */}
        <section id="jenis" className="scroll-mt-20 py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Jenis kaffarah
              </h2>
              <p className="mt-3 text-muted-foreground">
                Setiap jenis ada pilihan dan bilangan orang miskin yang
                berbeza.
              </p>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-2">
              {KINDS.map((k) => (
                <Card key={k.id} className="flex h-full flex-col">
                  <CardContent className="flex flex-1 flex-col gap-4 p-6">
                    <div className="space-y-2">
                      <h3 className="text-xl font-bold">{k.title}</h3>
                      <p className="text-sm text-muted-foreground">{k.when}</p>
                    </div>

                    <div>
                      <p className="text-sm font-semibold">
                        {k.ordered
                          ? "Pilihan, mengikut susunan:"
                          : "Pilihan:"}
                      </p>
                      {k.ordered ? (
                        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground">
                          {k.options.map((o) => (
                            <li key={o}>{o}</li>
                          ))}
                        </ol>
                      ) : (
                        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
                          {k.options.map((o) => (
                            <li key={o}>{o}</li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {k.note && (
                      <p className="text-sm text-muted-foreground">{k.note}</p>
                    )}
                    {k.source && (
                      <p className="text-xs italic text-muted-foreground">
                        {k.source}
                      </p>
                    )}

                    <div className="mt-auto rounded-lg bg-primary/5 p-4">
                      <p className="text-xs text-muted-foreground">
                        Jumlah jika memberi makan {k.feed} orang
                      </p>
                      <p className="text-2xl font-bold text-primary-strong">
                        {formatMYR(rate * k.feed)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {k.feed} orang × {formatMYR(rate)}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Button asChild className="w-full">
                        <a href="#bayar">Bayar kaffarah ini</a>
                      </Button>
                      {cta(k.whatsappTopic, "w-full", false, "Tanya di WhatsApp")}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <p className="mx-auto mt-6 max-w-2xl text-center text-xs text-muted-foreground">
              Jumlah dikira daripada kadar tetap {formatMYR(rate)} seorang yang kami
              gunakan. Ia bukan kadar rasmi: kadar makanan seorang
              dan cara penunaian berbeza mengikut pandangan dan negeri.
            </p>
          </div>
        </section>

        {/* What to know */}
        <section className="bg-muted/30 py-12 sm:py-16">
          <div className="mx-auto max-w-3xl px-4">
            <div className="flex items-center gap-3">
              <HandHeart className="h-6 w-6 text-primary-strong" />
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Perkara penting sebelum menunaikan
              </h2>
            </div>
            <ul className="mt-6 space-y-4 text-muted-foreground">
              <li>
                <strong className="text-foreground">Ikut susunan.</strong>{" "}
                Bagi bersetubuh pada siang Ramadan dan zihar, anda tidak boleh
                terus memilih memberi makan melainkan benar-benar tidak mampu
                memerdekakan hamba atau berpuasa dua bulan berturut-turut.
              </li>
              <li>
                <strong className="text-foreground">
                  Bilangan orang mesti cukup.
                </strong>{" "}
                Memberi makan mesti sampai kepada 60 atau 10 orang miskin yang
                berlainan, bukan seorang berkali-kali.
              </li>
              <li>
                <strong className="text-foreground">
                  Kadar dan cara berbeza.
                </strong>{" "}
                Kadar makanan seorang dan sama ada wang boleh menggantikan
                makanan dinyatakan berbeza oleh ulama dan badan agama. Tanyalah
                kami cara pengurusan yang ditawarkan.
              </li>
            </ul>

            <div className="mt-8 flex items-start gap-3 rounded-xl border border-amber-300/60 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
              <p>
                Maklumat ini bukan fatwa. Untuk kes khusus, rujuk Pejabat Mufti
                atau jabatan agama Islam negeri anda.
              </p>
            </div>
          </div>
        </section>

        {/* Pay */}
        <section id="bayar" className="scroll-mt-20 py-12 sm:py-16">
          <div className="mx-auto max-w-3xl px-4">
            <div className="text-center">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Tunaikan kaffarah anda
              </h2>
              <p className="mt-3 text-muted-foreground">
                Pilih jenis dan bilangan, sahkan pengakuan, dan bayar. Resit
                dihantar ke emel anda.
              </p>
            </div>
            <Card className="mt-8">
              <CardContent className="p-5 sm:p-8">
                <KaffarahForm rateSen={rate} />
              </CardContent>
            </Card>
          </div>
        </section>

        {/* FAQ */}
        <section id="soalan-lazim" className="scroll-mt-20 py-12 sm:py-16">
          <div className="mx-auto max-w-3xl px-4">
            <h2 className="text-center text-3xl font-bold tracking-tight sm:text-4xl">
              Soalan lazim
            </h2>
            <div className="mt-8 divide-y rounded-xl border">
              {FAQS.map((f) => (
                <details key={f.question} className="group p-5">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-medium">
                    {f.question}
                    <span
                      aria-hidden
                      className="text-xl text-muted-foreground transition-transform group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {f.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="px-4 pb-16">
          <div className="mx-auto max-w-3xl rounded-2xl bg-primary/5 p-8 text-center sm:p-10">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Masih ragu? Tanya kami dahulu
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
              Beritahu kami jenis kaffarah yang berkenaan. Pasukan kami akan
              menerangkan pilihan dan jumlah sebelum anda membayar.
            </p>
            <div className="mt-6 flex justify-center">
              {cta(undefined, "w-full sm:w-auto", true)}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
