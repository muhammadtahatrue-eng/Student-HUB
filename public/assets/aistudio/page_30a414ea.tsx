import Sprite from "@/components/Sprite";
import Icon from "@/components/Icon";
import Library from "@/components/Library";

const TOOLS = [
  { i: "eye", h: "PDF viewer", p: "Read any material full screen, with sharp rendering on phones and large monitors." },
  { i: "edit", h: "PDF editor", p: "Edit text, merge files, rotate pages and sign documents without uploading anything." },
  { i: "users", h: "Peer sharing", p: "Upload your own notes, like useful materials and help the next batch of students." },
];
const STATS = [["5", "Registered students"], ["3", "Study materials"], ["0", "Downloads"]];

function Logo() {
  return (
    <a className="logo" href="#"><i><Icon n="cap" /></i>Xeusar</a>
  );
}

export default function Home() {
  return (
    <>
      <Sprite />
      <header>
        <div className="wrap bar">
          <Logo />
          <nav aria-label="Main">
            <a href="#" aria-current="page">Overview</a><a href="#library">Study Library</a><a href="#tools">Apps</a><a href="#about">About</a>
          </nav>
          <a className="btn sm" href="#">Sign in</a><a className="btn sm pri" href="#">Get started</a>
        </div>
      </header>
      <main>
        <div className="wrap hero">
          <div>
            <h1>Connect. Learn. Share.</h1>
            <p className="lead">Peer-shared notes, past papers and free PDF tools, built for university students.</p>
            <div className="row"><a className="btn pri" href="#library">Explore materials</a><a className="btn" href="#">Watch demo</a></div>
          </div>
          <div className="stack" aria-hidden="true">
            <div className="doc back"><div className="dh"><span>Hec CS guide.pdf</span><span className="num">1 / 28</span></div></div>
            <div className="doc front">
              <div className="dh"><span>Practice Sheet Parabola.pdf</span><span className="num">1 / 5</span></div>
              <div className="page">
                <b>Parabola practice sheet</b><s style={{ width: "80%" }} /><s style={{ width: "62%" }} />
                <svg viewBox="0 0 200 90" width="100%" style={{ marginTop: 14 }}>
                  <path d="M10 80H190M100 6V84" stroke="#94A0B8" fill="none" />
                  <path d="M45 8Q100 152 155 8" stroke="#0A9DB0" strokeWidth="3" fill="none" />
                  <circle cx="100" cy="80" r="3.5" fill="#0A1019" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        <Library />

        <section id="tools"><div className="wrap">
          <div className="sh"><h2>Free tools, no account needed</h2><p>Everything runs in your browser, so your files stay on your device.</p></div>
          <div className="feat">
            {TOOLS.map((t) => (
              <div key={t.h}><i><Icon n={t.i} /></i><h3>{t.h}</h3><p>{t.p}</p></div>
            ))}
          </div>
        </div></section>

        <section id="about"><div className="wrap">
          <div className="sh"><h2>Platform activity</h2><p>Live totals across all registered accounts and uploaded materials.</p></div>
          <div className="stats">
            {STATS.map(([n, l]) => (<div key={l}><span className="num">{n}</span><span>{l}</span></div>))}
          </div>
        </div></section>
      </main>

      <footer><div className="wrap fg">
        <div><a className="logo" href="#" style={{ color: "var(--tx)" }}><i><Icon n="cap" /></i>Xeusar</a>
          <p style={{ margin: "12px 0 4px" }}>Academic learning and collaboration platform.</p>
          <a href="mailto:team@xeusar.online" style={{ color: "var(--ac)" }}>team@xeusar.online</a></div>
        <div><h4>Platform</h4><a href="#library">Study Library</a><a href="#">Share notes</a><a href="#tools">PDF editor</a></div>
        <div><h4>Company</h4><a href="#about">About us</a><a href="#">FAQs</a></div>
        <div><h4>Legal</h4><a href="#">Terms and conditions</a><a href="#">Copyright policy</a><a href="#">Privacy policy</a></div>
      </div></footer>
      <nav className="dock" aria-label="Mobile">
        <a href="#" aria-current="page"><Icon n="home" />Home</a><a href="#library"><Icon n="search" />Library</a>
        <a href="#tools"><Icon n="apps" />Apps</a><a href="#about"><Icon n="users" />About</a>
      </nav>
    </>
  );
}
