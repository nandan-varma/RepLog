const layout = (title: string, body: string) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <style>
    * { box-sizing: border-box; border-radius: 0 !important; }
    body {
      margin: 0;
      background: #fff;
      color: #000;
      font-family: -apple-system, system-ui, sans-serif;
      line-height: 1.5;
    }
    main {
      max-width: 640px;
      margin: 0 auto;
      padding: 48px 24px;
    }
    h1 { font-size: 28px; margin: 0 0 24px; }
    h2 { font-size: 18px; margin: 32px 0 8px; }
    a { color: #000; }
    nav {
      border-bottom: 1px solid #000;
      padding: 16px 24px;
      font-weight: 600;
    }
  </style>
</head>
<body>
  <nav>RepLog</nav>
  <main>${body}</main>
</body>
</html>`;

export const homePage = () =>
  layout(
    'RepLog',
    `
    <h1>RepLog</h1>
    <p>Search exercises, track workouts, and get AI help at every step &mdash; entirely on your device.</p>
    <p><a href="/privacy">Privacy Policy</a></p>
  `,
  );

export const privacyPage = () =>
  layout(
    'Privacy Policy - RepLog',
    `
    <h1>Privacy Policy</h1>
    <p>RepLog does not require an account and does not store your workout data on any server. Your workouts, sets and history live on your device. The only data that leaves it is what is sent when you use the AI coach, described below.</p>
    <h2>AI coach</h2>
    <p>When you send a message to the coach, the following is sent to our server, which runs on Cloudflare: your messages and the recent conversation, your name (if you set one), your units, goal and today&rsquo;s date, and the workout details the coach looks up on your phone to answer you (for example your recent workouts, routines or one exercise&rsquo;s history). Cloudflare Workers AI processes this to generate the reply. We do not store it after the request is complete, and we do not use it for advertising or tracking. Cloudflare states that it does not use content processed by Workers AI to train AI models. Your conversations are saved only on your device, and you can delete them there.</p>
    <p>The first time you use the coach, the app tells you this before anything is sent. If you never use the coach, none of this is sent.</p>
    <h2>Apple Health</h2>
    <p>If you turn on Apple Health, RepLog saves your workouts to Health and shows your body weight from Health. Apple Health data stays on your device. It is never sent to our server or to the AI coach.</p>
    <h2>Contact</h2>
    <p>Questions: contact@nandan.fyi</p>
  `,
  );
