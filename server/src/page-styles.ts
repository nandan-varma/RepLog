export const pageStyles = `
  :root {
    color-scheme: dark;
    --bg: #060607;
    --text: #f2f2f2;
    --muted: #9a9aa2;
    --accent: #ff6b35;
    --line: #242428;
    --panel: #101012;
    font-family: -apple-system, "SF Pro Text", Inter, system-ui, sans-serif;
    line-height: 1.5;
    background: var(--bg);
    color: var(--text);
  }
  * { box-sizing: border-box; }
  body { margin: 0; }
  h1, h2, h3, p { margin: 0; }
  img { display: block; max-width: 100%; height: auto; }
  a { color: inherit; text-underline-offset: .24em; }
  a:hover { color: var(--accent); }
  :focus-visible { outline: 2px solid var(--accent); outline-offset: 4px; }
  .wrap { width: min(100% - 48px, 1200px); margin-inline: auto; }
  .skip { position: fixed; z-index: 2; top: 12px; left: 12px; padding: 8px 12px; background: var(--text); color: var(--bg); }
  .skip:not(:focus) { transform: translateY(-200%); }
  .site-header { border-bottom: 1px solid var(--line); }
  .nav { display: flex; align-items: center; gap: clamp(16px, 4vw, 32px); min-height: 68px; }
  .nav a { display: inline-flex; align-items: center; min-height: 44px; text-decoration: none; font-size: 14px; }
  .nav .wordmark { margin-right: auto; font-size: 20px; }
  .wordmark { font-weight: 750; letter-spacing: -.045em; }

  .hero { display: grid; grid-template-columns: .84fr 1.16fr; gap: 34px; align-items: center; padding-block: 64px 80px; }
  .app-icon { border-radius: 24%; box-shadow: 0 8px 28px #0008; }
  .hero h1 { margin: 14px 0 12px; font-size: clamp(72px, 8.6vw, 130px); line-height: .97; letter-spacing: -.065em; font-weight: 760; }
  .pitch { max-width: 16ch; font-size: clamp(25px, 3.2vw, 41px); font-weight: 640; line-height: 1.1; letter-spacing: -.045em; text-wrap: balance; }
  .hero-detail { max-width: 33ch; margin-top: 17px; color: var(--muted); font-size: 17px; }
  .stores { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 12px; margin-top: 28px; }
  .store-link { display: grid; justify-items: center; gap: 6px; min-height: 44px; border-radius: 6px; text-decoration: none; }
  .store-link img { width: auto; height: clamp(40px, 12vw, 44px); }
  .store-link small { color: var(--muted); font-size: 12px; }
  .store-link:hover small { text-decoration: underline; }

  .hero-stage {
    position: relative; overflow: clip; isolation: isolate; border-radius: 28px; border: 1px solid var(--line);
    background:
      radial-gradient(ellipse at 52% 58%, #ff6b353b 0%, #ff6b350d 42%, transparent 72%),
      repeating-linear-gradient(0deg, transparent 0 39px, #ffffff07 39px 40px),
      repeating-linear-gradient(90deg, transparent 0 39px, #ffffff07 39px 40px),
      #0e0e10;
  }
  .devices { display: flex; align-items: start; justify-content: center; padding: 30px 7% 43px; }
  .phone {
    position: relative; width: 100%; padding: 4px; background: #19191c; border: 1px solid #505057;
    border-radius: 13% / 6%; box-shadow: 0 20px 44px -14px #000e; overflow: hidden;
  }
  .phone img { width: 100%; border-radius: 12.2% / 5.6%; background: #111; }
  .devices .phone { width: 44%; max-width: 230px; }
  .phone-today { z-index: 1; translate: 4% 0; }
  .phone-workout { margin-top: 12%; translate: -4% 0; }
  .stage-caption {
    display: flex; justify-content: space-between; gap: 12px; position: absolute; inset: auto 18px 12px;
    color: var(--muted); font-size: 10px; font-weight: 650; letter-spacing: .09em; text-transform: uppercase;
  }
  @keyframes drift { from { transform: translateY(var(--drift)); } to { transform: translateY(calc(-1 * var(--drift))); } }
  @supports (animation-timeline: view()) {
    @media (prefers-reduced-motion: no-preference) {
      .phone-today { --drift: 19px; }
      .phone-workout { --drift: -14px; }
      .devices .phone { animation: drift 1s linear both; animation-timeline: view(); }
    }
  }

  .features { padding-block: 48px 72px; border-top: 1px solid var(--line); }
  .section-intro { margin-bottom: 27px; }
  .eyebrow { color: var(--accent); font-size: 12px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
  h2 { margin-top: 9px; font-size: clamp(34px, 5vw, 58px); font-weight: 720; line-height: 1.06; letter-spacing: -.055em; text-wrap: balance; }
  .feature-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  .feature {
    display: grid; grid-template-rows: 1fr auto; overflow: hidden; border: 1px solid var(--line);
    border-radius: 23px; background: radial-gradient(ellipse at 60% 110%, #ff6b3518, transparent 70%), var(--panel);
  }
  .feature-copy { padding: clamp(20px, 3vw, 34px); }
  .feature h3 { margin-top: 8px; font-size: clamp(26px, 3.2vw, 35px); line-height: 1.13; letter-spacing: -.045em; }
  .feature-copy > p:last-child { max-width: 39ch; margin-top: 9px; color: var(--muted); font-size: 16px; }
  .feature-visual { display: grid; justify-items: center; height: 238px; overflow: hidden; }
  .feature-visual .phone { width: min(65%, 245px); align-self: start; }

  .privacy {
    display: flex; align-items: flex-start; gap: clamp(14px, 3vw, 32px);
    border: 1px solid var(--line); border-radius: 23px; background: var(--panel); padding: clamp(20px, 5vw, 54px);
  }
  .privacy svg { width: 32px; flex: none; color: var(--accent); }
  .privacy h2 { font-size: clamp(29px, 4vw, 43px); }
  .privacy p:not(.eyebrow) { margin-top: 13px; color: var(--muted); max-width: 58ch; }
  .privacy a { display: inline-flex; align-items: center; gap: .45em; min-height: 44px; margin-top: 5px; }
  .download { display: grid; justify-items: center; padding-block: 80px; text-align: center; }
  .download h2 { margin-top: 16px; }
  .download .stores { justify-content: center; }
  .footer { border-top: 1px solid var(--line); padding-block: 18px 32px; font-size: 13px; color: var(--muted); }
  .footer-links { display: flex; flex-wrap: wrap; align-items: center; gap: 0 24px; margin-bottom: 7px; }
  .footer-links a { display: inline-flex; align-items: center; gap: .45em; min-height: 44px; }
  .footer .wordmark { color: var(--text); font-size: 19px; text-decoration: none; }
  .policy { max-width: 680px; padding-block: 56px; }
  .policy h1 { font-size: clamp(34px, 6vw, 56px); line-height: 1.06; letter-spacing: -.05em; }
  .policy h2 { margin-top: 32px; font-size: 22px; }
  .policy p { margin-top: 14px; color: var(--muted); }
  .steps { margin-top: 28px; padding-left: 1.3em; display: grid; gap: 22px; }
  .steps li { color: var(--muted); padding-left: 4px; }
  .steps li::marker { color: var(--accent); font-weight: 700; }
  .steps strong { color: var(--text); }
  .steps .button { display: block; width: fit-content; margin-top: 10px; padding: 10px 16px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--accent) 60%, transparent); color: var(--text); text-decoration: none; font-weight: 600; }
  .steps .button:hover, .steps .button:focus-visible { background: color-mix(in srgb, var(--accent) 16%, transparent); }

  @media (max-width: 840px) {
    .hero { grid-template-columns: 1fr; gap: 32px; padding-block: 43px 54px; }
    .hero-copy { display: grid; justify-items: center; text-align: center; }
    .hero h1 { margin-top: 12px; }
    .devices { padding-inline: 4%; }
    .phone-workout { margin-top: 8%; }
  }
  @media (max-width: 560px) {
    .wrap { width: calc(100% - 36px); }
    .nav { min-height: 60px; }
    .hero .app-icon { width: 60px; }
    .hero-detail { font-size: 16px; }
    .hero-stage { border-radius: 20px; }
    .devices { padding: 23px 4% 32px; }
    .devices .phone { padding: 3px; }
    .phone-today { --drift: 8px; }
    .phone-workout { --drift: -7px; }
    .stage-caption { inset: auto 12px 7px; font-size: 9px; }
    .features { padding-block: 34px 47px; }
    .feature-grid { grid-template-columns: 1fr; gap: 12px; }
    .feature-visual { height: 206px; }
    .privacy { flex-direction: column; gap: 10px; }
    .privacy svg { width: 25px; }
    .download { padding-block: 58px; }
  }
`;
