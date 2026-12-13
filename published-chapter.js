(async () => {
  const chapter = Number(document.body.dataset.chapter);
  const api = 'https://business-student-publishing-888352.adthalwn.chatgpt.site/api/chapters/';
  try {
    const [source, published] = await Promise.all([
      fetch('baseline/chapter-' + chapter + '.html').then(response => {
        if (!response.ok) throw Error('Chapter unavailable');
        return response.text();
      }),
      fetch(api + chapter, {cache: 'no-store', signal: AbortSignal.timeout(6000)})
        .then(response => response.ok ? response.json() : null)
        .catch(() => null),
    ]);
    let html = source;
    if (/^[a-f0-9-]{36}$/.test(published?.revision) && Array.isArray(published.slides) && published.slides.length) {
      const data = JSON.stringify(published.slides).replace(/</g, '\\u003c');
      html = source
        .replace(/(<script id="source" type="application\/json">)[\s\S]*?(<\/script>)/, (_, open, close) => open + data + close)
        .replace(/const storageKey = '[^']+';/, () => "const storageKey = '888352-chapter-" + chapter + "-published-" + published.revision + "';");
    }
    document.open();
    document.write(html);
    document.close();
  } catch {
    document.getElementById('loading').textContent = 'Unable to load this chapter. Please refresh to try again.';
  }
})();
