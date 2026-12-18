function renderFormattedText(element, text, format) {
  element.style.fontSize = '';
  element.replaceChildren();
  const step = format?.step;
  if (Number.isInteger(step) && step >= -4 && step <= 6 && step !== 0) {
    element.style.fontSize = Number.parseFloat(getComputedStyle(element).fontSize) * (1 + step * 0.12) + 'px';
  }
  let cursor = 0;
  for (const range of Array.isArray(format?.highlights) ? format.highlights : []) {
    if (!Array.isArray(range)) continue;
    const [start, end] = range;
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < cursor || end <= start || end > text.length) continue;
    const mark = document.createElement('mark');
    mark.style.backgroundColor = '#fff08a';
    mark.style.color = '#172536';
    mark.textContent = text.slice(start, end);
    element.append(text.slice(cursor, start), mark);
    cursor = end;
  }
  element.append(text.slice(cursor));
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
    return Boolean(format?.step || format?.highlights?.length);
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
