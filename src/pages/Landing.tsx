import { motion } from "framer-motion";
import {
  ArrowRight,
  CloudUpload,
  IndianRupee,
  PieChart,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { Link } from "react-router";

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
  transition: { duration: 0.6, ease: "easeOut" as const },
};

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <span className="clay-btn flex h-11 w-11 items-center justify-center bg-primary text-lg font-extrabold text-primary-foreground">
        ₹
      </span>
      <span className="font-display text-2xl font-bold tracking-tight">
        Paisa<span className="text-primary">Track</span>
      </span>
    </Link>
  );
}

function HeroMockup() {
  return (
    <div className="relative mx-auto w-full max-w-sm">
      {/* floating accent blobs */}
      <div className="absolute -left-8 -top-10 h-28 w-28 rounded-full bg-[#FFD9A8] opacity-70 blur-sm" />
      <div className="absolute -bottom-8 -right-6 h-32 w-32 rounded-full bg-[#A9DFC6] opacity-70 blur-sm" />
      <div className="absolute right-8 -top-6 h-16 w-16 rounded-full bg-[#FFC4B8] opacity-80 blur-sm" />

      <motion.div
        initial={{ opacity: 0, y: 40, rotate: -2 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ duration: 0.8, delay: 0.2, ease: "easeOut" }}
        className="clay relative z-10 p-6"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
              Spent this month
            </p>
            <p className="font-display mt-1 text-4xl font-extrabold text-foreground">
              ₹48,250
            </p>
          </div>
          <div className="flex h-20 w-20 items-center justify-center rounded-full"
            style={{
              background: "conic-gradient(#ff8a5c 0 58%, #7fc8a9 58% 78%, #ffc94d 78% 92%, #a78bfa 92% 100%)",
              boxShadow: "var(--clay-shadow-inset)",
            }}
          >
            <div className="flex h-14 w-14 flex-col items-center justify-center rounded-full bg-card">
              <span className="text-[10px] font-bold text-muted-foreground">left</span>
              <span className="text-sm font-extrabold">₹22k</span>
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3">
          {[
            { label: "Income", value: "₹70k", color: "bg-[#D8F0DC]" },
            { label: "Recurring", value: "₹18k", color: "bg-[#FFE9CE]" },
            { label: "Saved", value: "₹21k", color: "bg-[#D8E7FF]" },
          ].map((s) => (
            <div key={s.label} className={`clay-soft rounded-2xl px-3 py-2.5 text-center ${s.color}`}>
              <p className="text-[10px] font-bold uppercase tracking-wide text-foreground/60">{s.label}</p>
              <p className="text-sm font-extrabold">{s.value}</p>
            </div>
          ))}
        </div>

        <div className="clay-inset mt-5 space-y-2 p-3">
          {[
            { emoji: "🍔", name: "Zomato order", amount: "−₹640", color: "#FFC9C9" },
            { emoji: "⛽", name: "Petrol refill", amount: "−₹3,200", color: "#E3DDFF" },
            { emoji: "🛒", name: "BigBasket", amount: "−₹1,850", color: "#FFD9C7" },
            { emoji: "💼", name: "Salary", amount: "+₹58,000", color: "#D3F0D3" },
          ].map((t, i) => (
            <div key={t.name} className="flex items-center gap-3">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-full text-base"
                style={{ background: t.color, boxShadow: "var(--clay-shadow-soft)" }}
              >
                {t.emoji}
              </span>
              <span className="flex-1 text-sm font-semibold">{t.name}</span>
              <span className={`text-sm font-extrabold ${t.amount.startsWith("+") ? "text-[#2b7a4b]" : "text-foreground"}`}>
                {t.amount}
              </span>
              <span className="sr-only">entry {i}</span>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}

export default function Landing() {
  return (
    <div className="min-h-screen overflow-x-hidden">
      {/* Nav */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-6">
        <Logo />
        <nav className="hidden items-center gap-6 text-sm font-bold text-muted-foreground md:flex">
          <a href="#features" className="transition-colors hover:text-foreground">Features</a>
          <a href="#how" className="transition-colors hover:text-foreground">How it works</a>
          <a href="#backup" className="transition-colors hover:text-foreground">Cloud backup</a>
        </nav>
        <Link to="/auth">
          <button type="button" className="clay-btn bg-primary px-5 py-2.5 text-sm font-extrabold text-primary-foreground">
            Get Started
          </button>
        </Link>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-10 lg:grid-cols-2 lg:pt-16">
        <div>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="clay-chip inline-flex items-center gap-2 bg-[#FFE9CE] px-4 py-1.5 text-xs font-extrabold text-[#7a4a21]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Made for Indian money habits — ₹, UPI & more
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="font-display mt-5 text-5xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl"
          >
            Track every rupee,{" "}
            <span className="text-primary">beautifully.</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mt-5 max-w-md text-lg font-medium leading-relaxed text-muted-foreground"
          >
            Know your monthly spend at a glance, set recurring bills like rent &
            SIPs once, and get reports that actually make sense — all with a
            soft, decluttered interface.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="mt-8 flex flex-wrap items-center gap-4"
          >
            <Link to="/auth">
              <button type="button" className="clay-btn flex items-center gap-2 bg-primary px-7 py-3.5 text-base font-extrabold text-primary-foreground">
                Start tracking free
                <ArrowRight className="h-4 w-4" />
              </button>
            </Link>
            <Link to="/auth">
              <button type="button" className="clay-btn bg-card px-7 py-3.5 text-base font-extrabold text-foreground">
                See a live demo
              </button>
            </Link>
          </motion.div>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.45 }}
            className="mt-6 flex items-center gap-2 text-sm font-semibold text-muted-foreground"
          >
            <ShieldCheck className="h-4 w-4 text-[#2b7a4b]" />
            Free forever · No ads · Your data is yours
          </motion.p>
        </div>

        <HeroMockup />
      </section>

      {/* Features */}
      <section id="features" className="bg-[#F6EAD7]/60 py-20">
        <div className="mx-auto max-w-6xl px-5">
          <motion.div {...fadeUp} className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-extrabold uppercase tracking-widest text-primary">Features</p>
            <h2 className="font-display mt-3 text-4xl font-extrabold tracking-tight">
              Everything a desi money manager needs
            </h2>
            <p className="mt-3 font-medium text-muted-foreground">
              From chai runs to yearly insurance — capture it once, understand it forever.
            </p>
          </motion.div>

          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Wallet,
                title: "Monthly total on top",
                desc: "One glance tells you what you spent this month, what's recurring, and what's left.",
                color: "#FFE9CE",
              },
              {
                icon: RefreshCw,
                title: "Recurring entries",
                desc: "Rent, EMI, SIP, recharges — set them once, daily/weekly/monthly/yearly. They just work.",
                color: "#D8F0DC",
              },
              {
                icon: PieChart,
                title: "Reports that make sense",
                desc: "Category splits, monthly trends, UPI vs Cash — filter every way in ₹ and lakhs.",
                color: "#D8E7FF",
              },
              {
                icon: CloudUpload,
                title: "JSONBin cloud backup",
                desc: "Save your JSONBin bin ID & API key once. Every change backs up automatically.",
                color: "#FDE8F0",
              },
              {
                icon: Users,
                title: "Admin panel",
                desc: "The first user is the admin — manage every user's data from one clean panel.",
                color: "#E3DDFF",
              },
              {
                icon: IndianRupee,
                title: "Indian-first by default",
                desc: "₹ formatting, Indian digit grouping, UPI & wallet payments, desi categories.",
                color: "#FFE3C2",
              },
            ].map((f, i) => (
              <motion.div
                key={f.title}
                {...fadeUp}
                transition={{ duration: 0.5, delay: i * 0.06 }}
                className="clay group p-7 transition-transform duration-200 hover:-translate-y-1.5"
              >
                <div
                  className="flex h-14 w-14 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-110"
                  style={{ background: f.color, boxShadow: "var(--clay-shadow-soft)" }}
                >
                  <f.icon className="h-6 w-6 text-foreground" />
                </div>
                <h3 className="font-display mt-5 text-xl font-bold">{f.title}</h3>
                <p className="mt-2 text-sm font-medium leading-relaxed text-muted-foreground">
                  {f.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="py-20">
        <div className="mx-auto max-w-6xl px-5">
          <motion.div {...fadeUp} className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-extrabold uppercase tracking-widest text-primary">How it works</p>
            <h2 className="font-display mt-3 text-4xl font-extrabold tracking-tight">
              Three soft steps
            </h2>
          </motion.div>
          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {[
              { step: "01", title: "Add your spend", desc: "Pick a desi category, enter the amount, choose UPI or Cash. Done in 5 seconds." },
              { step: "02", title: "Set recurring bills", desc: "Mark rent or SIP as monthly and forget it — it shows up in your totals automatically." },
              { step: "03", title: "Watch the reports", desc: "Check your monthly trend, biggest categories and payment habits anytime." },
            ].map((s, i) => (
              <motion.div
                key={s.step}
                {...fadeUp}
                transition={{ duration: 0.5, delay: i * 0.08 }}
                className="clay-inset relative p-7"
              >
                <span className="font-display text-5xl font-extrabold text-primary/30">{s.step}</span>
                <h3 className="font-display mt-3 text-xl font-bold">{s.title}</h3>
                <p className="mt-2 text-sm font-medium leading-relaxed text-muted-foreground">{s.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Backup CTA */}
      <section id="backup" className="px-5 pb-20">
        <motion.div {...fadeUp} className="clay mx-auto max-w-4xl bg-[#FFE9CE] p-10 text-center sm:p-14">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[#FFD9A8]"
            style={{ boxShadow: "var(--clay-shadow-soft)" }}
          >
            <CloudUpload className="h-7 w-7" />
          </div>
          <h2 className="font-display mt-6 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Never lose your money history
          </h2>
          <p className="mx-auto mt-3 max-w-xl font-medium leading-relaxed text-muted-foreground">
            Hook up your free JSONBin account once — we create a private bin for
            you and auto-backup after every change. Switch phones, keep your data.
          </p>
          <Link to="/auth" className="mt-8 inline-block">
            <button type="button" className="clay-btn flex items-center gap-2 bg-primary px-8 py-3.5 text-base font-extrabold text-primary-foreground">
              Get Started — it's free
              <ArrowRight className="h-4 w-4" />
            </button>
          </Link>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/70 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 sm:flex-row">
          <Logo />
          <p className="text-sm font-semibold text-muted-foreground">
            Made with 🧡 for India · PaisaTrack
          </p>
          <Link to="/auth" className="text-sm font-extrabold text-primary hover:underline">
            Sign in
          </Link>
        </div>
      </footer>
    </div>
  );
}
