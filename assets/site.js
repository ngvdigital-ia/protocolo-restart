(() => {
  const params = new URLSearchParams(window.location.search);
  const review = params.get('preview') === 'offer';

  if (review) {
    document.documentElement.classList.add('preview-offer');
    document.querySelectorAll('.esconder').forEach((element) => {
      element.classList.remove('esconder');
    });
  }

  const postPitchTimes = {
    'vid-6a70aeed9fc79f7cf8cb1795': 1254,
    'vid-6a72439d0cbcf5f08f9d0533': 1301,
  };
  const playerSelector = Object.keys(postPitchTimes).map((id) => `#${id}`).join(',');
  let revealScheduled = false;

  const schedulePostPitchReveal = (candidate) => {
    const player = candidate || document.querySelector(playerSelector);
    const configId = (player && player.config && player.config.id) || (player && player.id);
    const normalizedId = typeof configId === 'string'
      ? `vid-${configId.replace(/^vid-/, '')}`
      : '';

    const postPitchTime = postPitchTimes[normalizedId];
    if (!postPitchTime || revealScheduled || typeof player.displayHiddenElements !== 'function') return false;

    try {
      player.displayHiddenElements(postPitchTime, ['.esconder'], { persist: true });
      revealScheduled = true;
      return true;
    } catch (_) {
      // The custom element can expose its API before VTurb finishes its setup.
      // Keep polling until the player accepts the post-pitch registration.
      return false;
    }
  };

  document.addEventListener('player:ready', (event) => {
    const detail = event.detail || {};
    schedulePostPitchReveal(detail.player);
  });

  // The VTurb embed is asynchronous and can become ready before this final script runs.
  // Retry briefly so the reveal is always registered, including on cached/fast loads.
  const revealRetry = window.setInterval(() => {
    if (schedulePostPitchReveal()) window.clearInterval(revealRetry);
  }, 100);
  window.setTimeout(() => window.clearInterval(revealRetry), 15000);

  const utmKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
  document.querySelectorAll('[data-checkout]').forEach((link) => {
    const destination = new URL(link.href);
    utmKeys.forEach((key) => {
      if (params.has(key)) destination.searchParams.set(key, params.get(key));
    });
    link.href = destination.toString();
  });

  const postPitchFramePaths = ['/EN/post-pitch-vturb.html', '/FR/post-pitch-vturb.html'];
  const productionOrigin = 'https://protocolorestart.online';
  const vslOrigin = /^https?:$/.test(window.location.protocol) && window.location.origin !== productionOrigin
    ? window.location.origin
    : productionOrigin;

  // kiss: rewrite the known post-pitch iframe in place instead of changing the VTurb embed.
  const syncPostPitchFrame = (frame) => {
    if (!frame || frame.tagName !== 'IFRAME') return;
    let source;
    try {
      source = new URL(frame.getAttribute('src') || '', window.location.href);
    } catch (_) {
      return;
    }
    if (!postPitchFramePaths.includes(source.pathname)) return;
    if (source.origin !== productionOrigin && source.origin !== vslOrigin) return;

    const destination = new URL(`${source.pathname}${source.search}${source.hash}`, vslOrigin);
    utmKeys.forEach((key) => {
      if (params.has(key)) destination.searchParams.set(key, params.get(key));
    });

    const currentHref = new URL(frame.src, window.location.href).href;
    if (currentHref === destination.href) return;
    frame.src = destination.href;
  };

  const syncPostPitchFrames = () => {
    document.querySelectorAll('iframe').forEach(syncPostPitchFrame);
  };

  syncPostPitchFrames();
  const frameObserver = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.type === 'attributes') {
        syncPostPitchFrame(mutation.target);
        return;
      }
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType !== 1) return;
        if (node.tagName === 'IFRAME') syncPostPitchFrame(node);
        node.querySelectorAll('iframe').forEach(syncPostPitchFrame);
      });
    });
  });
  frameObserver.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['src'],
  });
})();
