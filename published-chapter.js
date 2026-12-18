function renderFormattedText(element, text, format) {
  const base = Number.isInteger(format?.step) && format.step >= -4 && format.step <= 6 ? format.step : 0;
  element.style.fontSize = '';
  if (base) element.style.fontSize = Number.parseFloat(getComputedStyle(element).fontSize) * (1 + base * 0.12) + 'px';
  element.replaceChildren();
  const valid = range => Array.isArray(range) && Number.isInteger(range[0]) &&
    Number.isInteger(range[1]) && range[0] >= 0 && range[1] > range[0] && range[1] <= text.length;
  const highlights = Array.isArray(format?.highlights) ? format.highlights.filter(valid) : [];
  const sizes = Array.isArray(format?.sizes) ? format.sizes.filter(range =>
    valid(range) && Number.isInteger(range[2]) && range[2] >= -4 && range[2] <= 6) : [];
  const breaks = [...new Set([0, text.length, ...[...highlights, ...sizes].flatMap(range => range.slice(0,2))])].sort((a,b) => a-b);
  for (let i = 1; i < breaks.length; i++) {
    const start = breaks[i-1];
    const value = text.slice(start, breaks[i]);
    const marked = highlights.some(([a,b]) => a <= start && start < b);
    const step = sizes.find(([a,b]) => a <= start && start < b)?.[2] ?? base;
    if (!marked && step === base) {
      element.append(value);
      continue;
    }
    const span = document.createElement(marked ? 'mark' : 'span');
    if (marked) {
      span.style.backgroundColor = '#fff08a';
      span.style.color = '#172536';
    }
    if (step !== base) span.style.fontSize = (1 + step * 0.12) / (1 + base * 0.12) * 100 + '%';
    span.textContent = value;
    element.append(span);
  }
}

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
    // The baseline chapter renderer also handles revisions saved before formatting was added.
    html = html.replace('function render(slide) {', () => renderFormattedText.toString() + '\nfunction render(slide) {');
    for (const field of ['title', 'body', 'example']) {
      const expression = field === 'title' ? "slide.title || 'Untitled slide'" : 'slide.' + field;
      const id = "byId('" + field + "Text')";
      html = html.replace(id + '.textContent = ' + expression + ';',
        () => 'renderFormattedText(' + id + ', (' + expression + ') || "", slide.textFormat?.' + field + ');');
    }
    const originalLayout = /const original = slide\.images\.some\(image => image\.original\);\s*byId\('titleText'\)[\s\S]*?classList\.toggle\('original', original && !draft\);/;
    html = html.replace(originalLayout, layout => layout
      .replace('const original = slide.images.some(image => image.original);', `const original = slide.images.some(image => image.original);
  const showEditableText = Boolean(draft) || ['title', 'body'].some(field => {
    const format = slide.textFormat?.[field];
    return Boolean(format?.step || format?.highlights?.length || format?.sizes?.length);
  });`)
      .replaceAll('original && !draft', 'original && !showEditableText')
      .replace('(!original || draft)', '(!original || showEditableText)'));
    document.open();
    document.write(html);
    document.close();
  } catch {
    document.getElementById('loading').textContent = 'Unable to load this chapter. Please refresh to try again.';
  }
})();
