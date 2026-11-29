import { useEffect, useId, useRef, useState } from "react";
import "./ContactBrain.css";

type Point = readonly [number, number];

const silhouette = "M152 215 C133 207 127 184 135 165 C127 146 137 124 154 113 C158 94 178 80 198 83 C207 66 230 60 249 66 C266 49 290 46 312 55 C333 49 359 53 376 65 C403 61 429 73 445 92 C470 97 484 114 488 135 C505 146 510 166 502 186 C508 205 498 223 484 233 C491 252 481 269 464 283 C449 296 429 299 406 289 C394 301 386 308 381 323 L370 350 Q364 367 350 361 L335 351 C341 333 343 313 332 298 C326 282 315 270 302 262 C281 271 255 269 238 257 C211 262 192 252 181 239 C166 237 157 229 152 215Z";

// Bundles of parallel PCB routes. Angled corners and staggered endpoints give
// each lobe its own direction without filling the brain with arbitrary noise.
const buses: { points: Point[]; lanes: number; pitch: number }[] = [
  { points: [[302,177],[277,152],[245,152],[204,111],[204,69]], lanes: 5, pitch: 5 },
  { points: [[310,175],[286,151],[286,114],[264,92],[264,53]], lanes: 4, pitch: 5 },
  { points: [[316,177],[316,136],[301,121],[301,51]], lanes: 4, pitch: 4.6 },
  { points: [[327,179],[327,124],[354,97],[354,58]], lanes: 5, pitch: 5 },
  { points: [[338,182],[364,156],[364,130],[396,98],[431,98],[449,80]], lanes: 5, pitch: 5 },
  { points: [[339,191],[380,191],[408,163],[450,163],[473,140],[503,140]], lanes: 5, pitch: 5 },
  { points: [[335,204],[384,204],[406,226],[452,226],[474,204],[510,204]], lanes: 4, pitch: 5 },
  { points: [[330,210],[356,236],[386,236],[412,262],[489,262]], lanes: 5, pitch: 5 },
  { points: [[320,212],[320,244],[347,271],[347,299],[363,315],[363,362]], lanes: 4, pitch: 4.6 },
  { points: [[306,205],[278,233],[253,233],[231,255]], lanes: 5, pitch: 5 },
  { points: [[305,197],[263,197],[239,221],[210,221],[189,242],[151,242]], lanes: 4, pitch: 5 },
  { points: [[301,187],[268,174],[234,174],[210,150],[166,150],[145,129],[132,129]], lanes: 5, pitch: 5 },
];

const CORE_X = 315;
const CORE_Y = 197;
const randomBetween = (min: number, max: number) => min + Math.random() * (max - min);

function newSignals() {
  return [false, true].flatMap((warm) => {
    const approach = randomBetween(-56, 56);
    const x = (leftX: number) => Math.round(warm ? 2 * CORE_X - leftX : leftX);

    return Array.from({ length: 4 }, (_, lane) => {
      const fan = lane - 1.5;
      const startX = randomBetween(-30, 75);
      const startY = Math.round(CORE_Y + approach + fan * 58 + randomBetween(-27, 27));
      const entryY = Math.round(CORE_Y + approach * .46 + fan * 18 + randomBetween(-8, 8));
      const bendY = Math.round(CORE_Y + (entryY - CORE_Y) * .5 + randomBetween(-5, 5));
      const corner = Math.round(randomBetween(175, 208));
      const turn = corner + Math.abs(entryY - bendY);
      const inner = Math.max(turn + 13, Math.round(randomBetween(231, 255)));
      const join = inner + Math.abs(bendY - CORE_Y);
      const path = `M${x(startX)} ${startY} C${x(startX + 38)} ${startY} ${x(99)} ${entryY} ${x(145)} ${entryY} H${x(corner)} L${x(turn)} ${bendY} H${x(inner)} L${x(join)} ${CORE_Y} H${CORE_X}`;
      return { id: `${warm ? "right" : "left"}-${lane}`, path, warm };
    });
  });
}

const pads: Point[] = [
  [163,135],[166,164],[180,203],[186,116],[199,221],[214,185],[221,111],[230,245],[244,97],[251,215],
  [260,127],[277,86],[285,244],[294,106],[300,265],[315,77],[335,94],[344,144],[353,238],[358,284],
  [368,318],[378,109],[382,213],[389,168],[400,260],[408,122],[423,190],[434,143],[444,229],[452,262],
  [470,165],[478,210],
];

function parallelRoute(points: Point[], offset: number) {
  const normal = ([ax, ay]: Point, [bx, by]: Point) => {
    const length = Math.hypot(bx - ax, by - ay);
    return [(ay - by) / length, (bx - ax) / length] as const;
  };
  return points.map(([x, y], index) => {
    const before = index > 0 ? normal(points[index - 1], points[index]) : normal(points[0], points[1]);
    const after = index < points.length - 1 ? normal(points[index], points[index + 1]) : before;
    const miter = offset / (1 + before[0] * after[0] + before[1] * after[1]);
    return `${index === 0 ? "M" : "L"}${(x + (before[0] + after[0]) * miter).toFixed(1)} ${(y + (before[1] + after[1]) * miter).toFixed(1)}`;
  }).join(" ");
}

const circuits = buses.flatMap(({ points, lanes, pitch }) =>
  Array.from({ length: lanes }, (_, index) => parallelRoute(points, (index - (lanes - 1) / 2) * pitch))
);

export default function ContactBrain() {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [signals, setSignals] = useState(newSignals);
  const resource = (name: string) => `url(#${id}-${name})`;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      el.dataset.active = "true";
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      el.dataset.active = String(entry.isIntersecting);
    }, { threshold: 0.12 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="contact-brain" ref={ref} aria-hidden="true">
      <svg viewBox="0 0 640 410" focusable="false">
        <defs>
          <clipPath id={`${id}-shape`}><path d={silhouette} /></clipPath>
          <linearGradient id={`${id}-edge`} x1="12%" y1="6%" x2="94%" y2="92%">
            <stop stopColor="#d4eaf9" />
            <stop offset=".48" stopColor="var(--accent2)" />
            <stop offset="1" stopColor="var(--accent)" />
          </linearGradient>
          <radialGradient id={`${id}-field`} cx="49%" cy="47%" r="51%">
            <stop stopColor="var(--accent2)" stopOpacity=".19" />
            <stop offset=".68" stopColor="var(--accent2)" stopOpacity=".045" />
            <stop offset="1" stopColor="var(--accent2)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}-light`}>
            <stop stopColor="#f4fcff" stopOpacity=".98" />
            <stop offset=".16" stopColor="#dcf5ff" stopOpacity=".96" />
            <stop offset=".37" stopColor="var(--accent2)" stopOpacity=".57" />
            <stop offset="1" stopColor="var(--accent2)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}-surface`} cx="46%" cy="45%" r="64%">
            <stop stopColor="#192739" />
            <stop offset="1" stopColor="#10151f" />
          </radialGradient>
          <g id={`${id}-board`} fill="none" strokeLinecap="round" strokeLinejoin="round">
            {circuits.map((path) => <path key={path} d={path} />)}
          </g>
        </defs>

        <ellipse cx="317" cy="200" rx="274" ry="194" fill={resource("field")} />

        <path d={silhouette} fill={resource("surface")} />
        <g clipPath={resource("shape")}>
          <use href={`#${id}-board`} stroke={resource("edge")} strokeWidth="1.12" opacity=".57" />
          <use href={`#${id}-board`} className="brain-charged brain-animated" stroke="#ccf4ff" strokeWidth="1.24" />
          <path d="M349 246 C380 238 414 240 449 229 M375 260 C397 253 420 254 440 249 M402 283 Q433 278 462 261 M175 127 Q195 104 219 107 M265 71 Q284 65 301 75" stroke={resource("edge")} strokeWidth="1.3" fill="none" opacity=".52" />
          <g fill="#10151e" stroke={resource("edge")} strokeWidth="1.3">
            {pads.map(([x, y], index) => <circle key={x + ":" + y} cx={x} cy={y} r={index % 5 === 0 ? 2.6 : 1.6} />)}
          </g>
        </g>
        <path d={silhouette} stroke={resource("edge")} strokeWidth="1.4" fill="none" opacity=".8" />

        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {signals.map((signal) => (
            <path key={signal.id} d={signal.path} pathLength="100" className={`brain-signal brain-animated ${signal.warm ? "brain-signal-warm" : ""}`} />
          ))}
        </g>

        <circle cx="315" cy="197" r="40" fill={resource("light")} opacity=".22" />
        <circle className="brain-halo brain-animated" cx="315" cy="197" r="98" fill={resource("light")} />
        <circle className="brain-wave brain-animated" cx="315" cy="197" r="24" fill="none" stroke="#cbf1ff" strokeWidth="1" />
        <g transform="translate(315 197)">
          <path d="M0-19 15-13 19 0 13 15 0 19-15 13-19 0-13-15Z" fill="#111c28" stroke={resource("edge")} strokeWidth="1.25" />
          <circle r="10.5" fill="none" stroke="#86b3d2" strokeWidth=".85" strokeDasharray="2 2.8" />
          <circle r="4.2" fill="#a0c9e1" />
          <circle
            className="brain-core brain-animated"
            r="8.5"
            fill="#f4fcff"
            onAnimationIteration={() => setSignals(newSignals())}
          />
        </g>
      </svg>
    </div>
  );
}
