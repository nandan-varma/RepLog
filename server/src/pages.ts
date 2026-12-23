import { pageStyles } from './page-styles.js';

const layout = (title: string, body: string, metadata = '', navLinks = '') => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#060607">
  <title>${title}</title>
  <link rel="icon" href="/media/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/media/app-icon.png">
  ${metadata}
  <style>${pageStyles}</style>
</head>
<body>
  <a class="skip" href="#content">Skip to content</a>
  <header class="site-header">
    <nav class="wrap nav" aria-label="Main">
      <a class="wordmark" href="/">RepLog</a>
      ${navLinks}
    </nav>
  </header>
  ${body}
</body>
</html>`;

const siteUrl = 'https://replog.nandan.fyi';
const appStore = 'https://apps.apple.com/app/id6795766755';
const playStore = 'https://play.google.com/store/apps/details?id=com.nandanvarma.replog';
const pageTitle = 'RepLog — Free Strength Training Log &amp; AI Coach';
const tagline = 'A free strength training log with an AI coach.';
const description = `${tagline} Log sets in a tap, follow proven programs, and see yourself get stronger. No account required.`;
const socialImage = `${siteUrl}/media/og.png`;
const pageMeta = (path: string, title: string, description: string) => `
  <meta name="description" content="${description}">
  <link rel="canonical" href="${siteUrl}${path}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="RepLog">
  <meta property="og:url" content="${siteUrl}${path}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="${socialImage}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="RepLog. ${tagline}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="${socialImage}">
  <meta name="twitter:image:alt" content="RepLog. ${tagline}">
  <script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    description,
    url: `${siteUrl}${path}`,
    isPartOf: { '@type': 'WebSite', name: 'RepLog', url: `${siteUrl}/` },
    author: { '@type': 'Person', name: 'Nandan Varma', url: 'https://www.nandan.fyi' },
  })}</script>`;
const appSchema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'RepLog',
  url: siteUrl,
  description,
  image: socialImage,
  operatingSystem: 'iOS, Android',
  applicationCategory: 'HealthApplication',
  downloadUrl: appStore,
  offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
};

const arrow = '<span aria-hidden="true">↗</span>';
const icon = (size: number) => `<img class="app-icon" src="/media/app-icon.png" width="${size}" height="${size}" alt="">`;

const stores = `
  <div class="stores">
    <a class="store-link" href="${appStore}">
      <img src="/media/app-store-badge.svg" width="132" height="44" alt="Download on the App Store">
    </a>
    <a class="store-link" href="/beta">
      <img src="/media/google-play-badge.svg" width="148" height="44" alt="Get it on Google Play">
      <small>Android: join the beta</small>
    </a>
  </div>`;

const phone = (image: string, alt: string, className = '', priority = false) => `
  <div class="phone ${className}">
    <img src="/media/${image}.webp" width="600" height="1304" alt="${alt}" decoding="async" ${priority ? 'fetchpriority="high"' : 'loading="lazy"'}>
  </div>`;

const features = [
  {
    label: '01 / Programs',
    title: 'Start with a plan.',
    text: 'Pick a proven strength program or build your own routine. Your next workout is ready when you are.',
    screen: '06-programs',
    alt: 'RepLog’s program library with strength programs organized by training experience',
  },
  {
    label: '02 / Progress',
    title: 'See yourself get stronger.',
    text: 'See what’s improving with lift history, personal records, and a view of which muscles are recovering.',
    screen: '03-progress',
    alt: 'RepLog’s progress tab showing workout totals and a consistency calendar',
  },
  {
    label: '03 / AI coach',
    title: 'Get unstuck between sets.',
    text: 'Ask a question about your training or get help adjusting a routine. The coach asks you before making destructive changes.',
    screen: '05-coach',
    alt: 'The RepLog AI coach answering a question about training',
  },
  {
    label: '04 / Exercise library',
    title: 'Know how the lift goes.',
    text: 'Look up movements and check line-art demos for a quick form reference, even between sets.',
    screen: '04-exercise',
    alt: 'RepLog exercise details with line-art illustrations of the movement',
  },
];

export const homePage = () => layout(
  pageTitle,
  `
  <main id="content">
    <section class="hero wrap" aria-labelledby="hero-title">
      <div class="hero-copy">
        ${icon(72)}
        <h1 id="hero-title">RepLog</h1>
        <p class="pitch">${tagline}</p>
        <p class="hero-detail">Log sets in a tap. Your last weight and reps are right there when you need them.</p>
        ${stores}
      </div>
      <div class="hero-stage">
        <div class="devices">
          ${phone('01-today-dark', 'Today in RepLog, with the next workout, weekly activity, and muscle recovery', 'phone-today', true)}
          ${phone('02-workout', 'An active workout with previous weights and reps alongside the current sets', 'phone-workout')}
        </div>
        <div class="stage-caption" aria-hidden="true"><span>01 / Today</span><span>02 / Workout</span></div>
      </div>
    </section>

    <section id="features" class="features wrap" aria-labelledby="features-title">
      <div class="section-intro">
        <p class="eyebrow">Inside RepLog</p>
        <h2 id="features-title">Built for the way you lift.</h2>
      </div>
      <div class="feature-grid">
        ${features.map(({ label, title, text, screen, alt }) => `
          <article class="feature">
            <div class="feature-copy">
              <p class="eyebrow">${label}</p>
              <h3>${title}</h3>
              <p>${text}</p>
            </div>
            <div class="feature-visual">${phone(screen, alt)}</div>
          </article>
        `).join('')}
      </div>
    </section>

    <section class="privacy wrap" aria-labelledby="privacy-title">
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="7" y="14" width="18" height="14" rx="3"/><path d="M11 14v-4a5 5 0 0 1 10 0v4m-5 5v4"/></svg>
      <div>
        <p class="eyebrow">Privacy by design</p>
        <h2 id="privacy-title">Your training stays yours.</h2>
        <p>No account. Your log and Apple Health data stay on your device. If you use the AI coach, it sends the context it needs to answer.</p>
        <a href="/privacy">Read our privacy policy ${arrow}</a>
      </div>
    </section>

    <section id="download" class="download wrap" aria-labelledby="download-title">
      ${icon(62)}
      <h2 id="download-title">Ready for your next set?</h2>
      ${stores}
    </section>
  </main>

  <footer class="wrap footer">
    <div class="footer-links">
      <a class="wordmark" href="/">RepLog</a>
      <a href="/privacy">Privacy policy</a>
      <a href="mailto:contact@nandan.fyi">contact@nandan.fyi</a>
      <a href="https://github.com/nandan-varma/replog">Open source under AGPL-3.0 ${arrow}</a>
      <a href="https://www.nandan.fyi/projects/fitness">by Nandan Varma</a>
    </div>
    <p>Exercise art adapted from <a href="https://github.com/bryllim/workout-guide">Bryl Lim’s Workout Guide</a> and <a href="https://github.com/everkinetic/data">Everkinetic</a>, licensed <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p>
  </footer>`,
  `
  <meta name="description" content="${description}">
  <link rel="canonical" href="${siteUrl}/">
  <meta name="apple-itunes-app" content="app-id=6795766755">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="RepLog">
  <meta property="og:url" content="${siteUrl}/">
  <meta property="og:title" content="${pageTitle}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="${socialImage}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="RepLog. ${tagline}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${pageTitle}">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="${socialImage}">
  <meta name="twitter:image:alt" content="RepLog. ${tagline}">
  <script type="application/ld+json">${JSON.stringify(appSchema)}</script>`,
  '<a href="#features">Features</a><a href="#download">Download</a>',
);

const betaGroup = 'https://groups.google.com/g/replog-beta';
const betaOptIn = 'https://play.google.com/apps/testing/com.nandanvarma.replog';

export const betaPage = () =>
  layout(
    'Android beta - RepLog',
    `
    <main id="content" class="policy beta wrap">
    <h1>RepLog for Android</h1>
    <p>RepLog is in a closed beta on Google Play before its public Android release. Joining takes a minute and you get the full app, free.</p>
    <ol class="steps">
      <li><strong>Join the beta group</strong> with the Google account you use on your Android phone. No emails are sent to the group.<a class="button" href="${betaGroup}">Join the group</a></li>
      <li><strong>Become a tester</strong> on Google Play with the same account.<a class="button" href="${betaOptIn}">Become a tester</a></li>
      <li><strong>Install RepLog</strong> from Google Play. Please keep it installed for at least two weeks; that's what unlocks the public release.<a class="button" href="${playStore}">Open in Google Play</a></li>
    </ol>
    <p>The tester page can take a few minutes to recognise you after you join the group. Found a bug or have an idea? Email contact@nandan.fyi.</p>
    <p>On iPhone? <a href="${appStore}">RepLog is on the App Store</a>.</p>
    </main>
  `,
    pageMeta('/beta', 'Android beta - RepLog', 'Join the RepLog Android beta on Google Play.'),
  );

export const privacyPage = () =>
  layout(
    'Privacy Policy - RepLog',
    `
    <main id="content" class="policy wrap">
    <h1>Privacy Policy</h1>
    <p>RepLog does not require an account and does not store your workout data on any server. Your workouts, sets and history live on your device. The only data that leaves it is what is sent when you use the AI coach, described below.</p>
    <h2>AI coach</h2>
    <p>When you send a message to the coach, the following is sent to our server, which runs on Cloudflare: your messages and the recent conversation, your name (if you set one), your units, goal and today&rsquo;s date, and the workout details the coach looks up on your phone to answer you (for example your recent workouts, routines or one exercise&rsquo;s history). Cloudflare Workers AI processes this to generate the reply. We do not store it after the request is complete, and we do not use it for advertising or tracking. Cloudflare states that it does not use content processed by Workers AI to train AI models. Your conversations are saved only on your device, and you can delete them there.</p>
    <p>If you report a coach reply (long-press it in the Coach tab), that reply and the reason you choose are sent to our server and kept for up to 90 days so we can review it and improve the coach. The report does not include your name, other messages or any identifier.</p>
    <p>The first time you use the coach, the app tells you this before anything is sent. If you never use the coach, none of this is sent.</p>
    <h2>Apple Health</h2>
    <p>If you turn on Apple Health, RepLog saves your workouts to Health and shows your body weight from Health. Apple Health data stays on your device. It is never sent to our server or to the AI coach.</p>
    <h2>Contact</h2>
    <p>Questions: contact@nandan.fyi</p>
    </main>
  `,
    pageMeta(
      '/privacy',
      'Privacy Policy - RepLog',
      'How RepLog handles your training data, Apple Health, the AI coach and reported replies. No account required.',
    ),
  );
