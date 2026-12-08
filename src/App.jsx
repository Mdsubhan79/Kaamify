import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Link, Route, Routes, useLocation, useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { api } from "./api.js";
import "./styles.css";

const inr = (n) => "₹" + Number(n).toLocaleString("en-IN");
const SLOTS = [["9 AM – 11 AM", 9], ["11 AM – 1 PM", 11], ["1 PM – 3 PM", 13], ["3 PM – 5 PM", 15], ["5 PM – 7 PM", 17]];
const Cfg = createContext({});
const STATUSES = ["Confirmed", "Assigned", "Completed", "Cancelled"];
const pad = (n) => String(n).padStart(2, "0");
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

function Modal({ title, onClose, children }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="ov" onClick={onClose}>
      <div className="md" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="mh"><h2>{title}</h2><button className="x" aria-label="Close" onClick={onClose}>×</button></div>
        {children}
      </div>
    </div>
  );
}

function Auth({ onDone, onClose }) {
  const [mode, setMode] = useState("login");
  const [f, setF] = useState({ name: "", phone: "", password: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr("");
    try { const d = await api("/auth/" + mode, { method: "POST", body: f }); localStorage.setItem("kg_token", d.token); onDone(d.user); }
    catch (x) { setErr(x.message); }
    setBusy(false);
  }
  return (
    <Modal title={mode === "login" ? "Log in" : "Create account"} onClose={onClose}>
      <form onSubmit={submit}>
        {mode === "register" && <div className="f"><label>Your name</label><input value={f.name} onChange={set("name")} autoComplete="name" /></div>}
        <div className="f"><label>Mobile number</label><input value={f.phone} onChange={set("phone")} inputMode="numeric" maxLength={10} autoComplete="tel" /></div>
        <div className="f"><label>Password (8+ characters)</label><input type="password" value={f.password} onChange={set("password")} autoComplete={mode === "login" ? "current-password" : "new-password"} /></div>
        <p className="err" role="alert">{err}</p>
        <button className="btn full" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}</button>
        <p className="switch">{mode === "login" ? "New here? " : "Already registered? "}
          <button type="button" className="link" onClick={() => { setMode(mode === "login" ? "register" : "login"); setErr(""); }}>{mode === "login" ? "Create an account" : "Log in"}</button></p>
      </form>
    </Modal>
  );
}


const SITE = (import.meta.env.VITE_SITE_URL || window.location.origin).replace(/\/$/, "");
const useCfg = () => useContext(Cfg);

function Seo({ title, desc, path = "/", jsonLd, noindex }) {
  const url = SITE + path, { siteName = "Kaamify" } = useCfg();
  return (
    <Helmet>
      <title>{title}</title><meta name="description" content={desc} /><link rel="canonical" href={url} />
      {noindex && <meta name="robots" content="noindex" />}
      <meta property="og:site_name" content={siteName} /><meta property="og:type" content="website" />
      <meta property="og:title" content={title} /><meta property="og:description" content={desc} />
      <meta property="og:url" content={url} /><meta property="og:image" content={SITE + "/og-image.jpg"} />
      <meta name="twitter:card" content="summary_large_image" />
      {jsonLd && <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>}
    </Helmet>
  );
}
function ScrollTop() { const { pathname } = useLocation(); useEffect(() => window.scrollTo(0, 0), [pathname]); return null; }
const minPrice = (s) => (s.tasks.length ? Math.min(...s.tasks.map((t) => t.price)) : 0);
const STEPS = ["Confirmed", "Assigned", "Accepted", "On the way", "In progress", "Completed"];
const LABEL = { Confirmed: "Booked", Assigned: "Captain assigned", Accepted: "Captain accepted", "On the way": "On the way", "In progress": "Work started", Completed: "Completed", Cancelled: "Cancelled" };

function BookingModal({ svc, user, onClose, onLogin }) {
  const [sel, setSel] = useState([]);
  const [f, setF] = useState({ name: user?.name || "", phone: user?.phone || "", address: "", pincode: "", date: today(), slot: "", note: "" });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [done, setDone] = useState(null);
  const cfg = useCfg();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const free = SLOTS.filter(([, h]) => f.date !== today() || h > new Date().getHours());
  const slot = free.some(([l]) => l === f.slot) ? f.slot : free[0]?.[0] || "";
  const total = svc.tasks.filter((t) => sel.includes(t.name)).reduce((a, t) => a + t.price, 0);
  const toggle = (n) => setSel(sel.includes(n) ? sel.filter((x) => x !== n) : [...sel, n]);
  async function submit() {
    if (!user) return onLogin(svc);
    if (!sel.length) return setErr("Select at least one job.");
    if (!slot) return setErr("No slots left today. Please choose another date.");
    setBusy(true); setErr("");
    try { setDone(await api("/bookings", { method: "POST", body: { ...f, slot, serviceId: svc._id, jobs: sel } })); } catch (x) { setErr(x.message); }
    setBusy(false);
  }
  if (done) return (
    <Modal title="Booking confirmed" onClose={onClose}>
      <div className="ok"><div className="big">✅</div><h3>{done.code}</h3>
        <p>{svc.name} on {done.date}, {done.slot}. Estimate: {inr(done.total)}.</p>
        <p>We’ll assign a captain shortly. <b>Your start code is {done.startCode}.</b> Tell it to the captain when they arrive. You can see it again in My bookings.</p></div>
      <button className="btn full" onClick={onClose}>Done</button>
    </Modal>
  );
  return (
    <Modal title={`${svc.icon} ${svc.name}`} onClose={onClose}>
      {svc.tasks.map((t) => <label key={t.name} className="task"><input type="checkbox" checked={sel.includes(t.name)} onChange={() => toggle(t.name)} /><span>{t.name}</span><b>{inr(t.price)}</b></label>)}
      <div className="tot"><span>Estimate</span><span>{inr(total)}</span></div>
      <div className="row">
        <div className="f"><label>Your name</label><input value={f.name} onChange={set("name")} autoComplete="name" /></div>
        <div className="f"><label>Mobile number</label><input value={f.phone} onChange={set("phone")} inputMode="numeric" maxLength={10} autoComplete="tel" /></div>
      </div>
      <div className="f"><label>Address</label><textarea rows={2} value={f.address} onChange={set("address")} placeholder="House no., street, landmark" /></div>
      <div className="row">
        <div className="f"><label>Pincode</label><input value={f.pincode} onChange={set("pincode")} inputMode="numeric" maxLength={6} /></div>
        <div className="f"><label>Date</label><input type="date" min={today()} value={f.date} onChange={set("date")} /></div>
      </div>
      <div className="f"><label>Time slot</label><select value={slot} onChange={set("slot")}>{free.map(([l]) => <option key={l}>{l}</option>)}</select></div>
      <div className="f"><label>Anything we should know? (optional)</label><input value={f.note} onChange={set("note")} /></div>
      <p className="err" role="alert">{err}</p>
      <button className="btn full" onClick={submit} disabled={busy}>{busy ? "Booking…" : user ? "Confirm booking" : "Log in to book"}</button>
      <p className="hint">Visit charge {inr(cfg.visitCharge ?? 99)}, waived if you go ahead with the repair. Pay after the work. Free cancellation until work starts.</p>
    </Modal>
  );
}

function Stars({ value, onPick }) {
  return <span>{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className="star" aria-label={n + " stars"} onClick={() => onPick?.(n)} disabled={!onPick}>{n <= value ? "★" : "☆"}</button>)}</span>;
}
function MyBookings({ onClose }) {
  const [list, setList] = useState(null); const [rate, setRate] = useState({}); const [msg, setMsg] = useState("");
  const load = useCallback(() => api("/bookings/mine").then(setList).catch((e) => { setMsg(e.message); setList([]); }), []);
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);
  const act = async (p, body) => { try { await api(p, { method: "PATCH", body }); load(); } catch (e) { setMsg(e.message); } };
  return (
    <Modal title="My bookings" onClose={onClose}>
      <p className="err" role="alert">{msg}</p>
      {!list ? <p>Loading…</p> : !list.length ? <p>You haven’t booked anything yet. Pick a service to get started.</p> : list.map((b) => {
        const step = STEPS.indexOf(b.status), r = rate[b._id] || { n: 0, t: "" };
        return (
          <div className="bk" key={b._id}>
            <div className="between"><b>{b.icon} {b.serviceName}</b><span className={"tag " + b.status.replace(/ /g, "")}>{LABEL[b.status]}</span></div>
            <div className="mut">{b.code} · {b.date}, {b.slot}</div><div>{b.jobs.join(", ")}</div>
            {b.status !== "Cancelled" && <div className="prog" aria-hidden="true">{STEPS.map((s, i) => <i key={s} className={i <= step ? "on" : ""} />)}</div>}
            {b.captainName && b.status !== "Cancelled" && <div className="cap">Captain: <b>{b.captainName}</b> · <a href={"tel:" + b.captainPhone}>Call {b.captainPhone}</a></div>}
            {b.startCode && b.status !== "Confirmed" && <div className="code">Start code: <b>{b.startCode}</b> <span className="mut">(tell it to the captain when they arrive)</span></div>}
            <div className="between"><b>{b.status === "Completed" && b.finalAmount != null ? "Paid " + inr(b.finalAmount) : inr(b.total)}</b>
              {["Confirmed", "Assigned", "Accepted", "On the way"].includes(b.status) && <button className="btn ghost sm" onClick={() => act(`/bookings/${b._id}/cancel`)}>Cancel</button>}</div>
            {b.status === "Completed" && (b.rating ? <div>Your rating: <Stars value={b.rating} /></div> : (
              <div><div className="mut">How was the service?</div><Stars value={r.n} onPick={(n) => setRate({ ...rate, [b._id]: { ...r, n } })} />
                <input placeholder="Add a comment (optional)" value={r.t} onChange={(e) => setRate({ ...rate, [b._id]: { ...r, t: e.target.value } })} />
                <button className="btn sm" style={{ marginTop: 8 }} disabled={!r.n} onClick={() => act(`/bookings/${b._id}/rate`, { rating: r.n, review: r.t })}>Submit rating</button></div>))}
          </div>);
      })}
    </Modal>
  );
}

function Home({ services, loadError }) {
  const c = useCfg();
  const faqs = c.faqs || [];
  return (
    <>
      <Seo title={`Book Plumber, Electrician, AC and Bike Mechanic | ${c.siteName || "Kaamify"}`} path="/"
        desc="Book verified plumbers, electricians, AC, car and bike mechanics, welders and labour at fixed prices. Same-day slots, pay after the work, 30-day warranty."
        jsonLd={faqs.length ? { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) } : undefined} />
      <div className="hero"><div className="wrap"><h1>{c.heroTitle}</h1><p>{c.heroSub}</p></div></div>
      <section className="wrap section" aria-labelledby="sv">
        <h2 id="sv" className="h2">Our services</h2>
        <p className="mut" style={{ margin: "6px 0 22px" }}>Visit charge is {inr(c.visitCharge ?? 99)} and it’s waived when you go ahead with the repair.</p>
        {loadError && <p className="err" role="alert">{loadError}</p>}
        <div className="grid">{services.map((s) => (
          <Link className="svc" key={s._id} to={"/services/" + s.slug}>
            {s.image?.url ? <img src={s.image.url} alt={s.name + " service"} className="cover" loading="lazy" width="400" height="120" /> : <span className="ic" aria-hidden="true">{s.icon}</span>}
            <h3>{s.name}</h3><small>{s.desc}</small><b>From {inr(minPrice(s))}</b>
          </Link>))}</div>
      </section>
      <section className="band"><div className="wrap section">
        <h2 className="h2">How it works</h2>
        <div className="steps">{[["Choose the job", "Select what needs doing from our price list."], ["Pick a time slot", "Same-day slots are available in most areas."], ["Captain arrives", "Verified and ID-checked. You get their name and number."], ["Pay after the work", "Cash or UPI once you’re satisfied. 30-day warranty."]].map(([h, p]) => <div className="step" key={h}><h3>{h}</h3><p className="mut">{p}</p></div>)}</div>
      </div></section>
      {faqs.length > 0 && <section className="wrap section" style={{ maxWidth: 760 }}><h2 className="h2">Frequently asked questions</h2>{faqs.map((f) => <details key={f.q}><summary>{f.q}</summary><p className="mut">{f.a}</p></details>)}</section>}
      <section className="wrap" style={{ paddingBottom: 44 }}><div className="join"><div><h3>Are you a skilled professional?</h3><p>Join as a captain and get steady jobs near you.</p></div><Link className="btn" to="/join">Join as a captain</Link></div></section>
    </>
  );
}

function ServicePage({ services, onBook }) {
  const { slug } = useParams(); const c = useCfg();
  const [svc, setSvc] = useState(undefined);
  useEffect(() => { setSvc(undefined); api("/services/slug/" + slug).then(setSvc).catch(() => setSvc(null)); }, [slug]);
  if (svc === undefined) return <div className="wrap section"><p>Loading…</p></div>;
  if (svc === null) return <NotFound />;
  return (
    <div className="wrap section">
      <Seo title={`${svc.name} Near You – Book Online, Fixed Prices | ${c.siteName}`} path={"/services/" + svc.slug}
        desc={`Book a verified ${svc.name.toLowerCase()} from ${inr(minPrice(svc))}. ${svc.desc || ""} Same-day slots, pay after the work, 30-day warranty.`.slice(0, 158)}
        jsonLd={{ "@context": "https://schema.org", "@type": "Service", name: svc.name, description: svc.desc, serviceType: svc.name, provider: { "@type": "LocalBusiness", name: c.siteName }, areaServed: "India",
          offers: svc.tasks.map((t) => ({ "@type": "Offer", name: t.name, price: t.price, priceCurrency: "INR" })) }} />
      <nav aria-label="Breadcrumb" className="mut"><Link to="/">Home</Link> › {svc.name}</nav>
      <h1 className="h2" style={{ margin: "10px 0" }}>{svc.icon} {svc.name}</h1>
      <p>{svc.desc}. Pick the job, choose a time slot and a verified captain will come to you.</p>
      {svc.image?.url && <img src={svc.image.url} alt={svc.name} className="cover" style={{ height: 220, margin: "10px 0" }} />}
      <h2 style={{ fontSize: "1.3rem", margin: "18px 0 8px" }}>{svc.name} prices</h2>
      <table className="prices"><tbody>{svc.tasks.map((t) => <tr key={t.name}><td>{t.name}</td><td>{inr(t.price)}</td></tr>)}</tbody></table>
      <p className="mut">Prices are starting rates. Extra parts are quoted and approved by you first.</p>
      <button className="btn" onClick={() => onBook(svc)}>Book {svc.name}</button>
      <h2 style={{ fontSize: "1.3rem", margin: "28px 0 8px" }}>Other services</h2>
      <p>{services.filter((s) => s._id !== svc._id).map((s, i) => <span key={s._id}>{i > 0 && " · "}<Link to={"/services/" + s.slug}>{s.name}</Link></span>)}</p>
    </div>
  );
}

function Page({ title, desc, path, children }) {
  const { siteName } = useCfg();
  return <div className="wrap section prose"><Seo title={`${title} | ${siteName}`} desc={desc} path={path} /><h1 className="h2">{title}</h1>{children}</div>;
}
const Biz = () => { const c = useCfg(); return <>{c.siteName}, {c.address || "[address]"}, {c.email || "[email]"}</>; };
function About() {
  const c = useCfg();
  return (<Page title={"About " + c.siteName} path="/about" desc={`${c.siteName} connects households with verified plumbers, electricians, mechanics, welders and labour at fixed, transparent prices.`}>
    <p>{c.siteName} helps you find skilled, background-verified captains for everyday repairs: plumbing, electrical work, AC and fridge repair, car and bike servicing, welding, construction and labour.</p>
    <h2>What we promise</h2><ul><li>Prices shown before you book</li><li>ID-verified captains</li><li>Payment only after the work is done</li><li>30-day warranty on workmanship</li></ul>
    <p>Business details: <Biz />. Phone: {c.phone}.</p></Page>);
}
function ContactForm({ type }) {
  const { services } = useCfg();
  const [f, setF] = useState({ name: "", phone: "", email: "", trade: "", text: "", website: "" });
  const [msg, setMsg] = useState(""); const [ok, setOk] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function send(e) { e.preventDefault(); setMsg(""); try { await api("/contact", { method: "POST", body: { ...f, type } }); setOk(true); } catch (x) { setMsg(x.message); } }
  if (ok) return <p>Thank you. We’ve received your message and will reply soon.</p>;
  return (
    <form onSubmit={send} style={{ maxWidth: 460 }}>
      <div className="f"><label>Your name</label><input value={f.name} onChange={set("name")} /></div>
      <div className="row"><div className="f"><label>Mobile</label><input value={f.phone} onChange={set("phone")} inputMode="numeric" maxLength={10} /></div>
        <div className="f"><label>Email (optional)</label><input type="email" value={f.email} onChange={set("email")} /></div></div>
      {type === "captain" && <div className="f"><label>Your trade</label><select value={f.trade} onChange={set("trade")}><option value="">Select…</option>{(services || []).map((s) => <option key={s._id}>{s.name}</option>)}</select></div>}
      <div className="f"><label>{type === "captain" ? "City and experience" : "Message"}</label><textarea rows={4} value={f.text} onChange={set("text")} /></div>
      <input value={f.website} onChange={set("website")} tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-9999px" }} />
      <p className="err" role="alert">{msg}</p><button className="btn">{type === "captain" ? "Apply now" : "Send message"}</button>
    </form>);
}
function Contact() {
  const c = useCfg();
  return (<Page title="Contact us" path="/contact" desc="Questions about a booking or a service? Send us a message and we’ll reply quickly.">
    <ContactForm type="contact" />
    <p className="mut" style={{ marginTop: 20 }}>Or call {c.phone}{c.whatsapp && <> · <a href={"https://wa.me/91" + c.whatsapp}>WhatsApp</a></>}{c.email && <> · {c.email}</>}.</p></Page>);
}
function Join() {
  return (<Page title="Join as a captain" path="/join" desc="Skilled plumber, electrician, mechanic, welder or labourer? Join as a captain and get steady jobs near you.">
    <p>Set your own availability, get jobs near you on your phone, and collect payment directly from customers. Fill in the form and our team will call you.</p><ContactForm type="captain" /></Page>);
}
function Privacy() {
  return (<Page title="Privacy Policy" path="/privacy-policy" desc="How we collect, use and protect your personal information.">
    <p className="mut">Last updated: [date]. This is a template. Have it reviewed by a legal professional and fill in the brackets before publishing.</p>
    <h2>Information we collect</h2><p>Your name, mobile number, service address, pincode and booking details when you register or book. Messages you send through the contact form. Basic technical data such as browser type.</p>
    <h2>How we use it</h2><p>To confirm and carry out bookings, share your name, number and address with the assigned captain, send service updates, provide support and prevent fraud. We do not sell your personal data.</p>
    <h2>Sharing</h2><p>We share information only with the captain assigned to your job, with service providers that help us run the website (hosting, image storage), and when the law requires it.</p>
    <h2>Security and retention</h2><p>Passwords are stored in hashed form and connections use HTTPS. We keep booking records for as long as needed for service, warranty and legal reasons.</p>
    <h2>Your rights</h2><p>You may ask to access, correct or delete your data by contacting us. We respond in line with applicable Indian law, including the Digital Personal Data Protection Act, 2023.</p>
    <h2>Cookies</h2><p>We use local browser storage to keep you logged in. We do not use it for advertising.</p>
    <h2>Contact</h2><p><Biz />.</p></Page>);
}
function Terms() {
  const c = useCfg();
  return (<Page title="Terms and Conditions" path="/terms-and-conditions" desc="The terms for using our website to book home and vehicle services.">
    <p className="mut">Last updated: [date]. This is a template. Have it reviewed by a legal professional before publishing.</p>
    <h2>Using the service</h2><p>You must give accurate details and be at the address during your booked slot. You are responsible for the account you create.</p>
    <h2>Bookings and prices</h2><p>Listed prices are starting rates for the described job. If extra parts or work are needed, the captain will quote them and begin only after you agree. A visit charge of {inr(c.visitCharge ?? 99)} applies and is waived when you proceed with the repair.</p>
    <h2>Start code</h2><p>Share your 4-digit start code with the captain only when they arrive at your address.</p>
    <h2>Cancellation</h2><p>You may cancel free of charge until the captain starts the work. After that a visit charge may apply.</p>
    <h2>Payment</h2><p>Pay after the work is completed, by cash or UPI, unless stated otherwise at booking.</p>
    <h2>Warranty</h2><p>Workmanship is covered for 30 days from completion. The warranty does not cover damage caused after the visit, misuse, or parts not supplied or approved by us.</p>
    <h2>Liability</h2><p>Captains are independent service providers. To the extent permitted by law, our liability is limited to the amount paid for the affected booking.</p>
    <h2>Changes and governing law</h2><p>We may update these terms and will post the new date here. These terms are governed by the laws of India. Courts at [city] have jurisdiction.</p>
    <h2>Contact</h2><p><Biz />.</p></Page>);
}
function NotFound() {
  return <div className="wrap section"><Helmet><title>Page not found</title><meta name="robots" content="noindex" /></Helmet><h1 className="h2">Page not found</h1><p><Link to="/">Go to the home page</Link></p></div>;
}

export default function App() {
  const [user, setUser] = useState(null); const [services, setServices] = useState([]); const [cfg, setCfg] = useState({});
  const [modal, setModal] = useState(null); const [pending, setPending] = useState(null); const [loadError, setLoadError] = useState("");
  useEffect(() => {
    api("/services").then(setServices).catch((e) => setLoadError(e.message));
    api("/settings").then(setCfg).catch(() => {});
    if (localStorage.getItem("kg_token")) api("/auth/me").then((d) => d.user.role === "customer" ? setUser(d.user) : localStorage.removeItem("kg_token")).catch(() => localStorage.removeItem("kg_token"));
  }, []);
  const logout = () => { localStorage.removeItem("kg_token"); setUser(null); };
  const value = { ...cfg, services };
  return (
    <Cfg.Provider value={value}>
      <ScrollTop />
      {cfg.bannerOn && cfg.banner && <div className="banner" role="status">{cfg.banner}</div>}
      <header><div className="wrap bar">
        <Link className="logo" to="/">{cfg.siteName || "Kaamify"}</Link>
        <nav aria-label="Main">
          <Link to="/about" className="navl">About</Link><Link to="/contact" className="navl">Contact</Link>
          {user && <button className="link light" onClick={() => setModal({ type: "mine" })}>My bookings</button>}
          {user ? <button className="btn sm" onClick={logout}>Log out</button> : <button className="btn sm" onClick={() => setModal({ type: "auth" })}>Log in</button>}
        </nav>
      </div></header>
      <main>
        <Routes>
          <Route path="/" element={<Home services={services} loadError={loadError} />} />
          <Route path="/services/:slug" element={<ServicePage services={services} onBook={(svc) => setModal({ type: "book", svc })} />} />
          <Route path="/about" element={<About />} /><Route path="/contact" element={<Contact />} /><Route path="/join" element={<Join />} />
          <Route path="/privacy-policy" element={<Privacy />} /><Route path="/terms-and-conditions" element={<Terms />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer><div className="wrap between">
        <div><div className="logo">{cfg.siteName || "Kaamify"}</div><p>Home and vehicle services you can rely on.</p>{cfg.phone && <p>Call {cfg.phone}</p>}{cfg.address && <p>{cfg.address}</p>}</div>
        <nav aria-label="Footer" className="flinks"><Link to="/about">About</Link><Link to="/contact">Contact</Link><Link to="/join">Join as a captain</Link><Link to="/privacy-policy">Privacy Policy</Link><Link to="/terms-and-conditions">Terms and Conditions</Link></nav>
        <p>© {new Date().getFullYear()} {cfg.siteName || "Kaamify"}</p>
      </div></footer>
      {modal?.type === "auth" && <Auth onClose={() => { setModal(null); setPending(null); }} onDone={(u) => { setUser(u); setModal(pending ? { type: "book", svc: pending } : null); setPending(null); }} />}
      {modal?.type === "mine" && <MyBookings onClose={() => setModal(null)} />}
      {modal?.type === "book" && <BookingModal svc={modal.svc} user={user} onClose={() => setModal(null)} onLogin={(svc) => { setPending(svc); setModal({ type: "auth" }); }} />}
    </Cfg.Provider>
  );
}
