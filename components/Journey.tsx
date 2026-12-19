import { journey, stack, stats } from "@/lib/content";

export default function Journey() {
  return (
    <section id="journey" className="section" aria-labelledby="journey-title">
      <div className="wrap">
        <div className="section-head" data-reveal data-num="04">
          <span className="idx">
            <i>04</i> Journey &amp; toolkit
          </span>
          <span className="tag">Five years, four chapters, one direction</span>
        </div>

        <div className="journey-grid">
          <div className="journey-intro" data-reveal="left">
            <span className="eyebrow">How I got here</span>
            <h2 id="journey-title" className="display">
              From support desk to
              <br />
              <em>shipping AI.</em>
            </h2>
            <p>
              Every role taught me something the next one needed. The thread through all of it: I like making
              things work better for the people who use them.
            </p>

            <div className="stats">
              {stats.map((stat) => (
                <div className="stat" key={stat.label} data-tilt>
                  <b>
                    {stat.value.includes("+") ? (
                      <>
                        <span className="count" data-count={stat.value.replace("+", "")}>
                          {stat.value.replace("+", "")}
                        </span>
                        <span>+</span>
                      </>
                    ) : (
                      <span className="count" data-count={stat.value}>
                        {stat.value}
                      </span>
                    )}
                  </b>
                  <small>{stat.label}</small>
                </div>
              ))}
            </div>
          </div>

          <ol className="timeline">
            {journey.map((step, i) => (
              <li
                className="timeline-item"
                key={step.index}
                data-tilt
                data-reveal="right" style={{ ["--d" as string]: `${i * 70}ms` }}>
                <span className="n">{step.index}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="toolkit" data-reveal>
          <div className="toolkit-head">
            <h3>The toolkit</h3>
            <span>Tools &amp; disciplines I work in daily</span>
          </div>
          <div className="toolkit-grid">
            {stack.map((group) => (
              <div className="toolkit-col" key={group.index} data-tilt>
                <span className="n">{group.index}</span>
                <h4>{group.title}</h4>
                <ul>
                  {group.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
