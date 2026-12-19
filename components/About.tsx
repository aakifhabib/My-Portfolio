import { facts, principles } from "@/lib/content";

export default function About() {
  return (
    <section id="about" className="section" aria-labelledby="about-title">
      <div className="wrap">
        <div className="section-head" data-reveal data-num="02">
          <span className="idx">
            <i>02</i> About
          </span>
          <span className="tag">The person behind the pixels</span>
        </div>

        <div className="about-grid">
          <div className="about-intro" data-reveal="left">
            <span className="eyebrow">A little context</span>
            <h2 id="about-title" className="display">
              Curious by default.
              <br />
              <em>Practical by design.</em>
            </h2>

            <div className="urdu-quote">
              <p lang="ur" dir="rtl">
                خیال سے حقیقت تک — خوبصورت ڈیزائن، مضبوط کوڈ اور ہوشیار ٹیکنالوجی۔
              </p>
              <span>“From idea to reality — beautiful design, solid code and smart technology.”</span>
            </div>
          </div>

          <div className="about-body" data-reveal="right" style={{ ["--d" as string]: "120ms" }}>
            <p className="lead">
              I&apos;m 21, born on New Year&apos;s Day — which probably explains the urge to start fresh every
              January. I grew up taking things apart to see how they work.
            </p>
            <p>
              Five years ago I started on a customer support desk, where I learned that good products are mostly
              about listening. That took me into digital marketing, then into design and development, and now into
              artificial intelligence — building agents and automations that quietly do the boring parts.
            </p>
            <p>
              Today I work across the whole arc of a digital product: the look, the code, the data and the
              intelligence inside it. I&apos;m equally at home in Figma or a code editor as I am in Microsoft Excel
              or Google Sheets — and I&apos;m fluent in both English and Urdu, which helps when the brief is half
              English and half اردو.
            </p>

            <dl className="facts" data-tilt>
              {facts.map((fact) => (
                <div key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd className="v" style={{ margin: 0 }}>
                    {fact.live ? <span className="live-dot" aria-hidden="true" /> : null}
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <div className="principles">
          {principles.map((principle, i) => (
            <article
              className="principle"
              key={principle.index}
              data-tilt
              data-reveal
              style={{ ["--d" as string]: `${i * 90}ms` }}
            >
              <span className="n">{principle.index}</span>
              <h3>{principle.title}</h3>
              <p>{principle.text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
