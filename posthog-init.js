(() => {
  const config = window.__POSTHOG_CONFIG__ || {};
  const missing = !config.token ? 'POSTHOG_PROJECT_TOKEN' : !config.host ? 'POSTHOG_HOST' : null;

  if (missing) {
    if (!config.isProduction) {
      throw new Error(`${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`);
    }
    return;
  }

  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  // Official PostHog array.js host: eu.i.posthog.com → eu-assets.i.posthog.com
  script.src = `${String(config.host).replace('.i.posthog.com', '-assets.i.posthog.com')}/static/array.js`;
  script.onload = () => {
    window.posthog.init(config.token, {
      api_host: config.host,
      person_profiles: 'identified_only',
      defaults: '2025-05-24',
      capture_exceptions: true,
      logs: {
        serviceName: 'iamdexter-web',
        environment: config.isProduction ? 'production' : 'development',
      },
    });
    window.posthogLog = {
      info(message, attributes) {
        window.posthog?.logger?.info?.(message, attributes);
      },
    };
    window.posthogLog.info('posthog_logs_initialized');
  };
  script.onerror = () => {
    if (!config.isProduction) console.error('PostHog failed to load.');
  };
  document.head.appendChild(script);
})();
